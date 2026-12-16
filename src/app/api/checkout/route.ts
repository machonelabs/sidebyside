import { audit } from "@/server/audit";
import { getKV } from "@/server/kv";
import { currentLicense } from "@/server/auth";
import { parsePriceLabel, PRO_PRICE } from "@/lib/pricing";
import { contactOf } from "@/server/contact";
import { ACCOUNTS_ON, currentUserId } from "@/server/user";
import { appOrigin, guardMutation, handle, HttpError, json } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { APP_TAG, getStripe, promotionCodeId, proPriceId, PRO_PRODUCT_TAG, SALE_PROMO_CODE } from "@/server/stripe";

/** Set STRIPE_MANAGED_PAYMENTS=false if Managed Payments is turned off in Stripe. */
const MANAGED = process.env.STRIPE_MANAGED_PAYMENTS !== "false";

/** Starts a Stripe Checkout for the one-time Pro unlock. Card details never touch our servers. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.checkout);
  // One Pro purchase per account: an account that already owns Pro can't be charged again.
  const buyer = await currentUserId();
  // Pro always belongs to an account and its email, so buying needs sign-in.
  if (ACCOUNTS_ON && !buyer) throw new HttpError(401, "Sign in to buy Pro. It's then yours on every device you sign in on.");
  const buyerEmail = buyer ? (await contactOf(getKV(), buyer)).email : null;
  const owned = buyer ? await currentLicense() : null;
  if (owned && !owned.gifted) throw new HttpError(409, "This account already has Pro. There's nothing more to buy.");
  // Charge the price that lives in Stripe (lookup key). The label fallback only applies before a Stripe price exists.
  const priceId = await proPriceId();
  const fallback = priceId ? null : parsePriceLabel(PRO_PRICE);
  if (!priceId && !fallback) throw new HttpError(503, "Payments aren't set up yet. Please check back soon.");
  const origin = appOrigin(req);
  // Launch discount: a partner code from the visitor's link (e.g. ?code=PRODUCTHUNT) if it's valid,
  // otherwise the site-wide launch code. All give the same discount; the code records where buyers came from.
  const asked = await req
    .json()
    .then((b: unknown) => (b && typeof b === "object" && "code" in b && typeof b.code === "string" ? b.code : null))
    .catch(() => null);
  const askedId = asked ? await promotionCodeId(asked) : null;
  const promo = askedId ?? (SALE_PROMO_CODE ? await promotionCodeId(SALE_PROMO_CODE) : null);
  const promoCode = askedId ? asked!.trim().toUpperCase() : promo ? SALE_PROMO_CODE.toUpperCase() : null;
  const metadata = { app: APP_TAG, product: PRO_PRODUCT_TAG, ...(promoCode ? { promo: promoCode } : {}) };
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    line_items: [
      priceId
        ? { price: priceId, quantity: 1 }
        : {
            price_data: { currency: fallback!.currency, unit_amount: fallback!.cents, product_data: { name: "Side by Side Booth Pro" } },
            quantity: 1,
          },
    ],
    // Stripe allows either a pre-applied discount or a code box, not both.
    ...(promo ? { discounts: [{ promotion_code: promo }] } : { allow_promotion_codes: true }),
    // Managed Payments (Stripe as seller of record, handles tax) is on by default. It manages tax and the
    // checkout text itself, so those options are only sent when it's turned off.
    ...(MANAGED
      ? {}
      : {
          automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX === "true" },
          custom_text: { submit: { message: "One-time payment. All sales are final and there are no refunds." } },
        }),
    client_reference_id: buyer ?? undefined,
    // The receipt and restore code go to the account's email, the same one Pro belongs to.
    ...(buyerEmail ? { customer_email: buyerEmail } : {}),
    metadata,
    payment_intent_data: MANAGED ? { metadata } : { metadata, statement_descriptor_suffix: "SIDEBYSIDE" },
    success_url: `${origin}/api/pro/claim?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pro?cancelled=1`,
  });
  if (!session.url) throw new HttpError(502, "Stripe didn't return a checkout page.");
  await audit(getKV(), { category: "payment", action: "checkout.started", user: buyer, target: session.id });
  return json({ url: session.url });
});
