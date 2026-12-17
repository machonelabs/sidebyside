import "server-only";
import type { SetupCheck } from "@/lib/api-types";
import { parsePriceLabel } from "@/lib/pricing";
import { getBlobStore } from "./blob";
import { getKV } from "./kv";
import { getStripe } from "./stripe";

type Env = Record<string, string | undefined>;

const val = (e: Env, k: string) => e[k]?.trim() || undefined;

export function configChecks(e: Env, requestHost: string): SetupCheck[] {
  const out: SetupCheck[] = [];
  const add = (label: string, state: SetupCheck["state"], detail: string) => out.push({ label, state, detail });

  const appUrl = val(e, "NEXT_PUBLIC_APP_URL");
  let appHost = "";
  try {
    appHost = appUrl ? new URL(appUrl).host : "";
  } catch {}
  if (!appUrl) add("Site address", "missing", "Set NEXT_PUBLIC_APP_URL to https://sidebysidebooth.machonelabs.com");
  else if (!appHost || appUrl.endsWith("/") || !(appUrl.startsWith("https://") || appHost.startsWith("localhost")))
    add("Site address", "warn", `NEXT_PUBLIC_APP_URL is "${appUrl}". Use https:// and no / at the end.`);
  else if (appHost !== requestHost)
    add("Site address", "warn", `NEXT_PUBLIC_APP_URL is ${appHost}, but you opened ${requestHost}. Links, Stripe and the strip credit use ${appHost}.`);
  else add("Site address", "ok", appUrl);

  add(
    "Photo storage (Blob)",
    val(e, "BLOB_READ_WRITE_TOKEN") ? "ok" : "missing",
    val(e, "BLOB_READ_WRITE_TOKEN") ? "Token set" : "Connect a Blob store to the project",
  );

  const redis = (val(e, "UPSTASH_REDIS_REST_URL") ?? val(e, "KV_REST_API_URL")) && (val(e, "UPSTASH_REDIS_REST_TOKEN") ?? val(e, "KV_REST_API_TOKEN"));
  add("Database (Upstash Redis)", redis ? "ok" : "missing", redis ? "URL and token set" : "Connect Upstash Redis to the project");

  const sk = val(e, "STRIPE_SECRET_KEY");
  if (!sk) add("Stripe key", "missing", "Set STRIPE_SECRET_KEY");
  else add("Stripe key", "ok", sk.startsWith("sk_live_") || sk.startsWith("rk_live_") ? "Live mode" : "Test mode");
  const label = val(e, "NEXT_PUBLIC_PRO_PRICE_LABEL") ?? "$4.99";
  const price = parsePriceLabel(label);
  if (!price) add("Pro price", "missing", `NEXT_PUBLIC_PRO_PRICE_LABEL is "${label}". Use a form like $4.99, €4.99 or 4.99 CAD.`);
  else add("Pro price", "ok", `${(price.cents / 100).toFixed(2)} ${price.currency.toUpperCase()}`);
  add("Stripe webhook secret", val(e, "STRIPE_WEBHOOK_SECRET") ? "ok" : "missing", val(e, "STRIPE_WEBHOOK_SECRET") ? "Set" : "Set STRIPE_WEBHOOK_SECRET");

  const ls = val(e, "LICENSE_SECRET");
  add("License secret", ls && ls.length >= 32 ? "ok" : "missing", ls && ls.length >= 32 ? "Set" : "Set LICENSE_SECRET (32+ characters)");
  add("Cron secret", val(e, "CRON_SECRET") ? "ok" : "missing", val(e, "CRON_SECRET") ? "Set" : "Set CRON_SECRET so the nightly clean-up runs");

  const pk = val(e, "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
  const ck = val(e, "CLERK_SECRET_KEY");
  const prefixed = Object.keys(e).find((k) => /^(NEXT_PUBLIC_)?[A-Z0-9]+_CLERK_(PUBLISHABLE|SECRET)_KEY$/.test(k) && val(e, k));
  if ((!pk || !ck) && prefixed)
    add(
      "Accounts (Clerk)",
      "missing",
      `Clerk keys are only under a prefixed name (${prefixed}). Copy the keys from Clerk → API keys into NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY.`,
    );
  else if (!pk && !ck) add("Accounts (Clerk)", "warn", "Off. The site works without sign-in.");
  else if (!pk || !ck) add("Accounts (Clerk)", "missing", "Only one of the two Clerk keys is set");
  else add("Accounts (Clerk)", "ok", pk.startsWith("pk_live_") ? "Production keys" : "Development keys. Switch to production before launch.");
  if (pk && ck)
    add(
      "Clerk webhook secret",
      val(e, "CLERK_WEBHOOK_SIGNING_SECRET") ? "ok" : "missing",
      val(e, "CLERK_WEBHOOK_SIGNING_SECRET")
        ? "Set"
        : "Set CLERK_WEBHOOK_SIGNING_SECRET (Clerk → Webhooks, endpoint /api/clerk/webhook, events user.created, user.updated and user.deleted) so deleted accounts' data is removed",
    );

  const from = val(e, "FEEDBACK_FROM_EMAIL");
  if (!val(e, "RESEND_API_KEY")) add("Feedback emails (Resend)", "warn", "Off. Feedback is still saved and shown here.");
  else if (!from) add("Feedback emails (Resend)", "warn", "Key set, but sending from Resend's test address. Verify your domain and set FEEDBACK_FROM_EMAIL.");
  else add("Feedback emails (Resend)", "ok", `Sending from ${from}`);

  const vapidPub = val(e, "VAPID_PUBLIC_KEY");
  const vapidPriv = val(e, "VAPID_PRIVATE_KEY");
  if (!vapidPub && !vapidPriv) add("Push notifications", "warn", "Off. Run npx web-push generate-vapid-keys and set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.");
  else if (!vapidPub || !vapidPriv) add("Push notifications", "missing", "Only one of the two VAPID keys is set");
  else add("Push notifications", "ok", "On");

  const notifyFrom = val(e, "NOTIFY_FROM_EMAIL") ?? from;
  if (!val(e, "RESEND_API_KEY")) add("Booth emails", "warn", "Off. Set RESEND_API_KEY to email people when their shared strip is ready.");
  else if (!notifyFrom) add("Booth emails", "warn", "Sending from Resend's test address, which only reaches the Resend account owner. Set NOTIFY_FROM_EMAIL.");
  else add("Booth emails", "ok", `Sending from ${notifyFrom}`);

  return out;
}

async function probe(label: string, fn: () => Promise<string>): Promise<SetupCheck> {
  try {
    return { label, state: "ok", detail: await fn() };
  } catch (err) {
    return { label, state: "missing", detail: err instanceof Error ? err.message.slice(0, 160) : "Failed" };
  }
}

export async function liveChecks(e: Env): Promise<SetupCheck[]> {
  const out: SetupCheck[] = [];
  out.push(
    await probe("Database answers", async () => {
      const kv = getKV();
      const key = `sbs:setup-check:${Date.now()}`;
      await kv.set(key, "ok", { ttlSeconds: 60 });
      const back = await kv.get(key);
      await kv.del(key);
      if (back !== "ok") throw new Error("Wrote a test value but couldn't read it back");
      return "Read and write work";
    }),
  );
  out.push(
    await probe("Photo storage answers", async () => {
      await getBlobStore().listOlder("setup-check/", new Date(0));
      return "Listing works";
    }),
  );
  if (val(e, "STRIPE_SECRET_KEY")) {
    const appUrl = val(e, "NEXT_PUBLIC_APP_URL")?.replace(/\/$/, "");
    if (appUrl) {
      const want = `${appUrl}/api/stripe/webhook`;
      try {
        const hooks = await getStripe().webhookEndpoints.list({ limit: 100 });
        const match = hooks.data.find((h) => h.url === want);
        if (!match) out.push({ label: "Stripe webhook address", state: "missing", detail: `No webhook points to ${want}. Add one in Stripe.` });
        else if (match.status !== "enabled") out.push({ label: "Stripe webhook address", state: "warn", detail: `${want} is ${match.status}` });
        else out.push({ label: "Stripe webhook address", state: "ok", detail: want });
      } catch (err) {
        out.push({
          label: "Stripe webhook address",
          state: "warn",
          detail: `Couldn't list webhooks: ${err instanceof Error ? err.message.slice(0, 120) : "error"}`,
        });
      }
    }
  }
  return out;
}
