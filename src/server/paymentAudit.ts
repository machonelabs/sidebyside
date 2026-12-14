import "server-only";
import type Stripe from "stripe";
import { audit } from "./audit";
import type { KV } from "./kv";
import { contactOf } from "./contact";
import { PRO_PRICE } from "@/lib/pricing";
import { money, sendTemplate } from "./emails";
import { setBuyerEmail, type LicenseRecord } from "./license";

export function paymentCompleted(kv: KV, session: Stripe.Checkout.Session, userId: string | null, via: "webhook" | "redirect") {
  return async (record: LicenseRecord) => {
    await audit(kv, {
      category: "payment",
      action: "payment.completed",
      ...(userId ? { user: userId } : { actor: "stripe" }),
      target: session.id,
      detail: {
        paymentIntent: record.paymentIntentId,
        amount: session.amount_total,
        currency: session.currency,
        buyerEmail: session.customer_details?.email ?? null,
        country: session.customer_details?.address?.country ?? null,
        via,
      },
    });
    // One restore code per purchase, emailed once to the address used at checkout (or the account's).
    const account = userId ? await contactOf(kv, userId) : { email: null, name: null };
    const to = session.customer_details?.email ?? account.email;
    if (!to) return;
    await setBuyerEmail(kv, record.code, to);
    const name = account.name ?? session.customer_details?.name?.split(" ")[0] ?? null;
    await sendTemplate(kv, "proPurchased", {
      to,
      name,
      vars: { code: record.code, amount: money(session.amount_total, session.currency) || PRO_PRICE },
      onceKey: `pro-code:${record.code}`,
    });
  };
}
