import type Stripe from "stripe";
import { audit } from "@/server/audit";
import { env } from "@/server/env";
import { handle, HttpError, json, readText } from "@/server/http";
import { getKV } from "@/server/kv";
import { buyerEmail, codeForPayment, ensureLicense, revokeByPaymentIntent } from "@/server/license";
import { sendTemplate } from "@/server/emails";
import { paymentCompleted } from "@/server/paymentAudit";
import { grantPack, isPaidPackCheckout, revokePackByPayment } from "@/server/packs";
import { getStripe, isPaidProCheckout, paymentIntentId } from "@/server/stripe";

const MAX_EVENT_BYTES = 512 * 1024;

/**
 * Stripe webhook. The signature check needs the exact raw body, so we read
 * text and never JSON-parse before verifying.
 */
export const POST = handle(async (req: Request) => {
  if (!env.stripeWebhookSecret) throw new HttpError(503, "Webhook not configured.");
  const signature = req.headers.get("stripe-signature");
  if (!signature) throw new HttpError(400, "Missing signature.");
  const body = await readText(req, MAX_EVENT_BYTES);

  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(body, signature, env.stripeWebhookSecret);
  } catch {
    throw new HttpError(400, "Invalid signature.");
  }

  const kv = getKV();
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      if (isPaidProCheckout(session)) await ensureLicense(kv, session.id, paymentIntentId(session), paymentCompleted(kv, session, null, "webhook"));
      if (isPaidPackCheckout(session)) {
        const granted = await grantPack(kv, session);
        if (granted?.first) {
          await audit(kv, {
            category: "payment",
            action: "pack.purchased",
            user: granted.userId,
            target: session.id,
            detail: { pack: granted.packId, amount: session.amount_total ?? null, currency: session.currency ?? null, via: "webhook" },
          });
        }
      }
      break;
    }
    case "charge.refunded": {
      const charge = event.data.object;
      const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
      const pack = pi && charge.refunded ? await revokePackByPayment(kv, pi) : null;
      if (pack) {
        await audit(kv, { category: "payment", action: "pack.refunded", actor: "stripe", target: pi!, detail: { pack: pack.packId, charge: charge.id, event: event.id } });
        break;
      }
      if (pi && charge.refunded && (await revokeByPaymentIntent(kv, pi))) {
        await audit(kv, {
          category: "payment",
          action: "payment.refunded",
          actor: "stripe",
          target: pi,
          detail: { charge: charge.id, amountRefunded: charge.amount_refunded, currency: charge.currency, event: event.id },
        });
        const code = await codeForPayment(kv, pi);
        const to = (code && (await buyerEmail(kv, code))) || charge.billing_details?.email || charge.receipt_email;
        if (code) await sendTemplate(kv, "proRefunded", { to, vars: { code }, onceKey: `pro-refund:${code}` });
      }
      break;
    }
    default:
      break;
  }
  return json({ received: true });
});
