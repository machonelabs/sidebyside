import { requireAdmin } from "@/server/auth";
import { EMAIL_KEYS, emailStats, emailText, TEMPLATES } from "@/server/emails";
import { handle, json } from "@/server/http";
import { getKV } from "@/server/kv";

/** Every customer email with the text in use, for the admin Emails tab. */
export const GET = handle(async (req: Request) => {
  await requireAdmin(req);
  const kv = getKV();
  const stats = await emailStats(kv);
  const items = await Promise.all(
    EMAIL_KEYS.map(async (key) => {
      const t = TEMPLATES[key];
      return { key, label: t.label, category: t.category, stats: stats[key], when: t.when, vars: ["app", "name", ...t.vars], hasButton: Boolean(t.button), hasCode: Boolean(t.code), text: await emailText(kv, key), defaults: t.defaults };
    }),
  );
  return json({ items, sendingEnabled: Boolean(process.env.RESEND_API_KEY?.trim()) });
});
