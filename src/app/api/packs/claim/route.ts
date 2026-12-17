import { audit } from "@/server/audit";
import { appOrigin, enforceLimit, handle } from "@/server/http";
import { getKV } from "@/server/kv";
import { grantPack, isPaidPackCheckout } from "@/server/packs";
import { LIMITS } from "@/server/ratelimit";
import { getStripe } from "@/server/stripe";

/** Stripe sends buyers here after paying for a pack. We ask Stripe whether it was paid, then open the booth on that pack. */
export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.restore);
  const origin = appOrigin(req);
  const sessionId = new URL(req.url).searchParams.get("session_id") ?? "";
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return Response.redirect(`${origin}/booth?tab=frame`, 303);
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (!isPaidPackCheckout(session)) return Response.redirect(`${origin}/booth?tab=frame&packerror=unpaid`, 303);
  const kv = getKV();
  const granted = await grantPack(kv, session);
  if (!granted) return Response.redirect(`${origin}/booth?tab=frame&packerror=unpaid`, 303);
  if (granted.first) {
    await audit(kv, {
      category: "payment",
      action: "pack.purchased",
      user: granted.userId,
      target: session.id,
      detail: { pack: granted.packId, amount: session.amount_total ?? null, currency: session.currency ?? null, via: "redirect" },
    });
  }
  return Response.redirect(`${origin}/booth?tab=frame&pack=${granted.packId}&bought=1`, 303);
});
