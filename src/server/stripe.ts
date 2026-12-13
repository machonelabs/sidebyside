import "server-only";
import Stripe from "stripe";
import { env } from "./env";
import { HttpError } from "./http";

let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (!env.stripeSecretKey) {
    throw new HttpError(503, "Payments aren't set up yet. Please check back soon.");
  }
  client ??= new Stripe(env.stripeSecretKey, { appInfo: { name: "Side by Side" } });
  return client;
}

/**
 * Which app a Stripe object belongs to. One Mach One Labs Stripe account serves several apps,
 * so every product, price, checkout and payment carries metadata.app = APP_TAG.
 */
export const APP_TAG = "sidebyside";

/** Lookup key of the Pro price in Stripe. Change prices in Stripe, not in code. */
export const PRO_PRICE_LOOKUP_KEY = process.env.STRIPE_PRO_PRICE_LOOKUP_KEY || "sidebyside_pro";

let cachedPrice: { id: string | null; at: number } | null = null;

/** The active Stripe price for Pro, cached for 5 minutes. Null if none exists yet. */
export async function proPriceId(): Promise<string | null> {
  if (cachedPrice && Date.now() - cachedPrice.at < 5 * 60_000) return cachedPrice.id;
  const { data } = await getStripe().prices.list({ lookup_keys: [PRO_PRICE_LOOKUP_KEY], active: true, limit: 1 });
  cachedPrice = { id: data[0]?.id ?? null, at: Date.now() };
  return cachedPrice.id;
}

/** Marks our checkouts so the webhook ignores anything else on the Stripe account. */
export const PRO_PRODUCT_TAG = "sbs_pro_unlock";

export function isPaidProCheckout(session: Stripe.Checkout.Session): boolean {
  return session.metadata?.product === PRO_PRODUCT_TAG && session.payment_status === "paid";
}

export function paymentIntentId(session: Stripe.Checkout.Session): string | null {
  const pi = session.payment_intent;
  if (!pi) return null;
  return typeof pi === "string" ? pi : pi.id;
}
