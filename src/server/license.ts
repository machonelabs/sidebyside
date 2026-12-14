import "server-only";
import { normalizeRestoreCode, restoreCode } from "@/lib/ids";
import { signPayload, verifyPayload } from "./crypto";
import { licenseSecret } from "./env";
import type { KV } from "./kv";

/**
 * Pro is a one-time unlock, no account needed.
 * - Each paid Stripe Checkout gets a restore code (SBS-XXXX-XXXX-XXXX).
 * - The browser keeps a signed, httpOnly cookie holding that code.
 * - On a new device, typing the code sets the cookie again.
 * - A refund marks the code revoked, which switches Pro off everywhere.
 */
export const PRO_COOKIE = "sbs_pro";
export const PRO_COOKIE_MAX_AGE = 400 * 24 * 60 * 60; // the most browsers allow

export interface LicenseRecord {
  code: string;
  checkoutSessionId: string;
  paymentIntentId: string | null;
  createdAt: number;
  status: "active" | "revoked";
  /** Shared by the person who bought it. Works like Pro but can't be passed on, and the code stays private. */
  gifted?: boolean;
}

const byCode = (code: string) => `sbs:lic:code:${code}`;
const bySession = (sid: string) => `sbs:lic:sid:${sid}`;
const byPayment = (pi: string) => `sbs:lic:pi:${pi}`;

/**
 * Creates the licence for a paid checkout, or returns the existing one.
 * Safe to call from both the redirect and the webhook, in any order.
 */
export async function ensureLicense(
  kv: KV,
  checkoutSessionId: string,
  paymentIntentId: string | null,
  onCreate?: (record: LicenseRecord) => Promise<void>,
): Promise<LicenseRecord> {
  const existingCode = await kv.get(bySession(checkoutSessionId));
  if (existingCode) {
    const rec = await getLicense(kv, existingCode);
    if (rec) return rec;
  }
  // SET NX makes the first caller win if the webhook and redirect race;
  // the loser adopts the winner's code so there is only ever one per payment.
  const candidate = restoreCode();
  const won = await kv.set(bySession(checkoutSessionId), candidate, { nx: true });
  const code = won ? candidate : ((await kv.get(bySession(checkoutSessionId))) ?? candidate);
  if (!won) {
    const rec = await getLicense(kv, code);
    if (rec) return rec;
  }
  const record: LicenseRecord = {
    code,
    checkoutSessionId,
    paymentIntentId,
    createdAt: Date.now(),
    status: "active",
  };
  const created = await kv.set(byCode(code), JSON.stringify(record), { nx: true });
  if (paymentIntentId) await kv.set(byPayment(paymentIntentId), code);
  if (created && onCreate) await onCreate(record);
  return record;
}

const buyerEmailKey = (code: string) => `sbs:lic:email:${code}`;

const codeByEmail = (email: string) => `sbs:lic:byemail:${email.trim().toLowerCase()}`;

/** Where to send news about this purchase (restore code, refund). Also lets an account with the same email pick it up. */
export async function setBuyerEmail(kv: KV, code: string, email: string): Promise<void> {
  await kv.set(buyerEmailKey(code), email);
  await kv.set(codeByEmail(email), code);
}

/** The most recent purchase made with this email at checkout, if any. */
export async function codeForEmail(kv: KV, email: string): Promise<string | null> {
  return kv.get(codeByEmail(email));
}

export async function buyerEmail(kv: KV, code: string): Promise<string | null> {
  return kv.get(buyerEmailKey(code));
}

export async function codeForPayment(kv: KV, paymentIntentId: string): Promise<string | null> {
  return kv.get(byPayment(paymentIntentId));
}

export async function getLicense(kv: KV, code: string): Promise<LicenseRecord | null> {
  const normalized = normalizeRestoreCode(code);
  if (!normalized) return null;
  const raw = await kv.get(byCode(normalized));
  return raw ? (JSON.parse(raw) as LicenseRecord) : null;
}

export async function revokeByPaymentIntent(kv: KV, paymentIntentId: string): Promise<boolean> {
  const code = await kv.get(byPayment(paymentIntentId));
  if (!code) return false;
  const rec = await getLicense(kv, code);
  if (!rec) return false;
  await kv.set(byCode(code), JSON.stringify({ ...rec, status: "revoked" }));
  return true;
}

const byUser = (userId: string) => `sbs:lic:user:${userId}`;

const ownerOf = (code: string) => `sbs:lic:owner:${code}`;

/** The one account a purchase belongs to, once someone has claimed it. */
export async function licenseOwner(kv: KV, code: string): Promise<string | null> {
  return kv.get(ownerOf(code));
}

/**
 * Remembers a signed-in person's Pro, so it follows them to every device they sign in on.
 * One purchase belongs to one account: the first account to claim a code owns it, and other
 * accounts can't attach it (they can still share Pro with one person through a booth).
 * Returns true only when the code was newly attached to this account.
 */
export async function linkLicenseToUser(kv: KV, userId: string, code: string): Promise<boolean> {
  if ((await kv.get(byUser(userId))) === code) return false;
  const won = await kv.set(ownerOf(code), userId, { nx: true });
  if (!won && (await kv.get(ownerOf(code))) !== userId) return false;
  await kv.set(byUser(userId), code);
  return true;
}

export async function licenseForUser(kv: KV, userId: string): Promise<LicenseRecord | null> {
  const own = await kv.get(byUser(userId));
  const ownRec = own ? await getLicense(kv, own) : null;
  if (ownRec?.status === "active") return ownRec;
  const giftCode = await kv.get(giftedTo(userId));
  const gift = giftCode ? await getLicense(kv, giftCode) : null;
  return gift?.status === "active" ? { ...gift, gifted: true } : null;
}

const giftOf = (code: string) => `sbs:lic:gift:${code}`;
const giftedTo = (userId: string) => `sbs:lic:gifted:${userId}`;

/**
 * Each Pro purchase can be shared with exactly one other account, for good.
 * Returns "gifted" the first time, "same" if that person already has it from this code, "used" if it went to someone else.
 */
export async function shareLicense(kv: KV, code: string, toUserId: string): Promise<"gifted" | "same" | "used"> {
  const won = await kv.set(giftOf(code), toUserId, { nx: true });
  if (!won) return (await kv.get(giftOf(code))) === toUserId ? "same" : "used";
  await kv.set(giftedTo(toUserId), code);
  return "gifted";
}

export async function unlinkUser(kv: KV, userId: string): Promise<void> {
  const giftCode = await kv.get(giftedTo(userId));
  if (giftCode && (await kv.get(giftOf(giftCode))) === userId) await kv.set(giftOf(giftCode), "deleted-account");
  const own = await kv.get(byUser(userId));
  // A deleted account frees its purchase, so the buyer can attach it to a new account with the restore code.
  if (own && (await kv.get(ownerOf(own))) === userId) await kv.del(ownerOf(own));
  await kv.del(byUser(userId), giftedTo(userId));
}

/** The account this purchase was shared with, if any. */
export async function sharedWith(kv: KV, code: string): Promise<string | null> {
  return kv.get(giftOf(code));
}

export function signLicenseCookie(code: string): string {
  return signPayload({ code, iat: Date.now() }, licenseSecret());
}

export function readLicenseCookie(value: string | undefined): string | null {
  if (!value) return null;
  const payload = verifyPayload<{ code?: unknown }>(value, licenseSecret());
  return payload && typeof payload.code === "string" ? payload.code : null;
}

/** Signature checks out AND the licence is still active (not refunded). */
export async function activeLicenseFromCookie(kv: KV, cookieValue: string | undefined): Promise<LicenseRecord | null> {
  const code = readLicenseCookie(cookieValue);
  if (!code) return null;
  const rec = await getLicense(kv, code);
  return rec?.status === "active" ? rec : null;
}

export const proCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: PRO_COOKIE_MAX_AGE,
};
