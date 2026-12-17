import "server-only";
import type Stripe from "stripe";
import type { StripSettings } from "@/lib/api-types";
import { getPack, lockedPacksUsed, PACKS, type StripPack } from "@/lib/packs";
import { HttpError } from "./http";
import type { KV } from "./kv";
import { APP_TAG, getStripe, proPriceId } from "./stripe";

/**
 * Strip packs on the server: which packs an admin has put live, who bought which pack, and checkout.
 * A pack someone bought belongs to their account, like Pro. A refund takes it back.
 */
export type PackStatus = "pending" | "live" | "hidden";

const STATUS = "sbs:packs:status";
const SOLD = "sbs:packs:sold";
const owned = (userId: string) => `sbs:packs:owned:${userId}`;
const bySession = (sid: string) => `sbs:packs:sid:${sid}`;
const byPayment = (pi: string) => `sbs:packs:pi:${pi}`;
const TEN_YEARS = 10 * 365 * 24 * 60 * 60;

/** Marks pack checkouts so the webhook can tell them from Pro. */
export const PACK_PRODUCT_TAG = "sbs_strip_pack";

export async function packStatuses(kv: KV): Promise<Record<string, PackStatus>> {
  const raw = (await kv.hgetall(STATUS)) ?? {};
  return Object.fromEntries(PACKS.map((p) => [p.id, (raw[p.id] as PackStatus | undefined) ?? "pending"]));
}

export async function livePackIds(kv: KV): Promise<Set<string>> {
  const s = await packStatuses(kv);
  return new Set(Object.entries(s).flatMap(([id, st]) => (st === "live" ? [id] : [])));
}

export async function setPackStatus(kv: KV, packId: string, status: PackStatus): Promise<void> {
  if (status === "pending") await kv.hdel(STATUS, packId);
  else await kv.hset(STATUS, { [packId]: status });
}

export async function packSales(kv: KV): Promise<Record<string, number>> {
  const raw = (await kv.hgetall(SOLD)) ?? {};
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Number(v) || 0]));
}

export async function ownedPacks(kv: KV, userId: string | null): Promise<Set<string>> {
  if (!userId) return new Set();
  return new Set(Object.keys((await kv.hgetall(owned(userId))) ?? {}));
}

export function isPaidPackCheckout(session: Stripe.Checkout.Session): boolean {
  return session.metadata?.product === PACK_PRODUCT_TAG && session.payment_status === "paid";
}

/**
 * Gives the buyer their pack for a paid checkout. Safe to call from both the webhook and the
 * redirect, in any order: only the first call records the sale. Returns the pack id.
 */
export async function grantPack(kv: KV, session: Stripe.Checkout.Session): Promise<{ packId: string; userId: string; first: boolean } | null> {
  const packId = session.metadata?.pack;
  const userId = session.client_reference_id;
  if (!packId || !getPack(packId) || !userId) return null;
  const pi = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  const first = await kv.set(bySession(session.id), packId, { nx: true });
  await kv.hset(owned(userId), { [packId]: session.id });
  if (first) {
    if (pi) await kv.set(byPayment(pi), JSON.stringify({ userId, packId }));
    await kv.hincrMany(SOLD, { [packId]: 1 }, TEN_YEARS);
  }
  return { packId, userId, first };
}

/** A refunded pack purchase stops unlocking that pack. Returns what was taken back, if this payment was a pack. */
export async function revokePackByPayment(kv: KV, paymentIntentId: string): Promise<{ userId: string; packId: string } | null> {
  const raw = await kv.get(byPayment(paymentIntentId));
  if (!raw) return null;
  const rec = JSON.parse(raw) as { userId: string; packId: string };
  await kv.hdel(owned(rec.userId), rec.packId);
  return rec;
}

/** Deleting an account forgets the packs it bought. */
export async function forgetPacks(kv: KV, userId: string): Promise<void> {
  await kv.del(owned(userId));
}

/**
 * Refuses a booth setup that uses a pack this person can't use.
 * `isPro` covers Pro from either person in a shared booth; packs bought count for the caller.
 */
export async function assertPacksAllowed(
  kv: KV,
  settings: Pick<StripSettings, "frameId">,
  layoutId: string,
  isPro: boolean,
  userId: string | null,
): Promise<void> {
  const access = { pro: isPro, owned: await ownedPacks(kv, userId), live: await livePackIds(kv) };
  const locked = lockedPacksUsed(settings, layoutId, access);
  if (!locked.length) return;
  const p = locked[0];
  if (!access.live.has(p.id)) throw new HttpError(404, "That strip pack isn't available.");
  throw new HttpError(402, `That's part of the ${p.name} pack. Get the pack or Pro to use it.`);
}

/* ---------- Stripe ---------- */

const productCache = new Map<string, string>();
let taxCode: { code: string | null; at: number } | null = null;

/** The tax category Pro uses, so packs are taxed the same way (falls back to "electronically supplied services"). */
async function proTaxCode(): Promise<string> {
  if (taxCode && Date.now() - taxCode.at < 60 * 60_000) return taxCode.code ?? "txcd_10000000";
  let code: string | null = null;
  try {
    const priceId = await proPriceId();
    if (priceId) {
      const price = await getStripe().prices.retrieve(priceId, { expand: ["product"] });
      const product = price.product as Stripe.Product | string;
      const tc = typeof product === "object" && "tax_code" in product ? product.tax_code : null;
      code = typeof tc === "string" ? tc : (tc?.id ?? null);
    }
  } catch {
    code = null;
  }
  taxCode = { code, at: Date.now() };
  return code ?? "txcd_10000000";
}

/**
 * One Stripe product per pack, with a fixed id (sbs_pack_<id>), made the first time someone buys it.
 * The buyer sees the pack's name at checkout, and the catalogue stays tidy: no throwaway products.
 */
export async function packProductId(pack: StripPack): Promise<string> {
  const id = `sbs_pack_${pack.id.replace(/[^a-z0-9]/g, "_")}`;
  if (productCache.has(id)) return id;
  const stripe = getStripe();
  try {
    await stripe.products.retrieve(id);
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode !== 404) throw e;
    try {
      await stripe.products.create({
        id,
        name: `Side by Side Booth strip pack: ${pack.name}`,
        description: pack.tagline,
        tax_code: await proTaxCode(),
        metadata: { app: APP_TAG, kind: "strip_pack", pack: pack.id },
      });
    } catch (err) {
      // Another checkout made it at the same moment.
      if ((err as { code?: string }).code !== "resource_already_exists") throw err;
    }
  }
  productCache.set(id, pack.id);
  return id;
}
