import { z } from "zod";
import { PACK_PRICE, getPack } from "@/lib/packs";
import { audit } from "@/server/audit";
import { currentLicense } from "@/server/auth";
import { contactOf } from "@/server/contact";
import { appOrigin, guardMutation, handle, HttpError, json, readBody } from "@/server/http";
import { getKV } from "@/server/kv";
import { livePackIds, ownedPacks, PACK_PRODUCT_TAG, packProductId } from "@/server/packs";
import { LIMITS } from "@/server/ratelimit";
import { APP_TAG, getStripe } from "@/server/stripe";
import { ACCOUNTS_ON, currentUserId } from "@/server/user";

const MANAGED = process.env.STRIPE_MANAGED_PAYMENTS !== "false";
const bodySchema = z.object({ packId: z.string().max(60) });

/** Starts a Stripe Checkout for one paid strip pack. The pack then belongs to the signed-in account. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.checkout);
  const { packId } = await readBody(req, bodySchema, "That pack isn't valid.");
  const pack = getPack(packId);
  const kv = getKV();
  if (!pack || !(await livePackIds(kv)).has(pack.id)) throw new HttpError(404, "That strip pack isn't available.");
  if (pack.price === "free") throw new HttpError(400, "That pack is free. There's nothing to buy.");
  const buyer = await currentUserId();
  if (!ACCOUNTS_ON || !buyer) throw new HttpError(401, "Sign in to buy a pack. It's then yours on every device you sign in on.");
  if (await currentLicense()) throw new HttpError(409, "Pro already includes every pack.");
  if ((await ownedPacks(kv, buyer)).has(pack.id)) throw new HttpError(409, "You already have this pack.");

  const buyerEmail = (await contactOf(kv, buyer)).email;
  const origin = appOrigin(req);
  const metadata = { app: APP_TAG, product: PACK_PRODUCT_TAG, pack: pack.id };
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    line_items: [{ price_data: { currency: PACK_PRICE.currency, unit_amount: PACK_PRICE.cents, product: await packProductId(pack) }, quantity: 1 }],
    ...(MANAGED ? {} : { automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX === "true" } }),
    client_reference_id: buyer,
    ...(buyerEmail ? { customer_email: buyerEmail } : {}),
    metadata,
    payment_intent_data: { metadata },
    success_url: `${origin}/api/packs/claim?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/booth?tab=frame&pack=${pack.id}`,
  });
  if (!session.url) throw new HttpError(502, "Stripe didn't return a checkout page.");
  await audit(kv, { category: "payment", action: "pack.checkout.started", user: buyer, target: session.id, detail: { pack: pack.id } });
  return json({ url: session.url });
});
