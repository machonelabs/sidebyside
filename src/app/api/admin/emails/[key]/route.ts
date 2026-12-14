import { z } from "zod";
import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/auth";
import { buildEmail, EMAIL_KEYS, resetEmailText, SAMPLE_VARS, saveEmailText, type EmailKey } from "@/server/emails";
import { assertSameOrigin, handle, HttpError, json, readBody } from "@/server/http";
import { getKV } from "@/server/kv";
import { renderEmail, sendEmail } from "@/server/mail";

type Ctx = { params: Promise<{ key: string }> };

const textSchema = z.object({
  enabled: z.boolean(),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(4000),
  after: z.string().max(2000),
  buttonLabel: z.string().max(60),
});

const actionSchema = z.object({
  action: z.enum(["preview", "test"]),
  text: textSchema,
  to: z.email().max(254).optional(),
});

const keyOf = async (params: Ctx["params"]): Promise<EmailKey> => {
  const key = (await params).key as EmailKey;
  if (!EMAIL_KEYS.includes(key)) throw new HttpError(404, "No such email.");
  return key;
};

/** Saves the admin's wording for one email. */
export const PUT = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  await requireAdmin(req);
  const key = await keyOf(params);
  const text = await readBody(req, textSchema, "Fill in the subject and the text.");
  await saveEmailText(getKV(), key, text);
  await audit(getKV(), { category: "admin", action: "email.template_saved", actor: "admin", target: key, detail: { enabled: text.enabled } });
  return json({ ok: true });
});

/** Goes back to the built-in wording. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  await requireAdmin(req);
  const key = await keyOf(params);
  await resetEmailText(getKV(), key);
  await audit(getKV(), { category: "admin", action: "email.template_reset", actor: "admin", target: key });
  return json({ ok: true });
});

/** Previews a draft, or sends it to one address as a test, with example values. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  await requireAdmin(req);
  const key = await keyOf(params);
  const { action, text, to } = await readBody(req, actionSchema, "Check the email text.");
  if (action === "preview") {
    const { subject, html, text: plain } = renderEmail(buildEmail(key, text, "preview@example.com", "Alex", SAMPLE_VARS));
    return json({ subject, html, text: plain });
  }
  if (!to) throw new HttpError(400, "Enter an address to send the test to.");
  const email = buildEmail(key, text, to, "Alex", SAMPLE_VARS);
  const ok = await sendEmail({ ...email, subject: `[Test] ${email.subject}` });
  if (!ok) throw new HttpError(502, "The test email couldn't be sent. Check the Resend setup.");
  await audit(getKV(), { category: "admin", action: "email.test_sent", actor: "admin", target: key });
  return json({ ok: true });
});
