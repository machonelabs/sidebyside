import "server-only";
import type { KV } from "./kv";
import { APP_NAME, sendEmail, sendOnce, type Email } from "./mail";

/**
 * Every customer email, as editable templates. The defaults live here; the admin page can
 * turn each one off or change its subject, wording and button text (stored in Redis).
 * Placeholders like {name} or {code} are filled in when the email is sent.
 * Paragraphs are separated by a blank line.
 */

export type EmailKey =
  | "welcome"
  | "accountDeleted"
  | "dataDeleted"
  | "proPurchased"
  | "proRefunded"
  | "gallerySubmitted"
  | "galleryApproved"
  | "galleryRejected";

export interface EmailText {
  enabled: boolean;
  subject: string;
  /** Paragraphs before the code or button. */
  body: string;
  /** Paragraphs after the code or button. */
  after: string;
  /** Text of the main button, when the email has one. */
  buttonLabel: string;
}

export type EmailCategory = "Account" | "Payments" | "Gallery";

interface Template {
  label: string;
  category: EmailCategory;
  /** When it's sent, for the admin page. */
  when: string;
  /** Placeholders this email can use, besides {app}. */
  vars: string[];
  reason: string;
  /** Where the button goes; no button when absent. */
  button?: (v: Vars) => string;
  /** Shows a highlighted restore code. */
  code?: boolean;
  defaults: EmailText;
}

type Vars = Record<string, string>;

const T = (t: Omit<Template, "defaults"> & { defaults: Omit<EmailText, "enabled" | "after" | "buttonLabel"> & Partial<EmailText> }): Template => ({
  ...t,
  defaults: { enabled: true, after: "", buttonLabel: "", ...t.defaults },
});

export const TEMPLATES: Record<EmailKey, Template> = {
  welcome: T({
    category: "Account",
    label: "Welcome",
    when: "Right after someone creates an account.",
    vars: [],
    reason: "You're receiving this because an account was created with this email address on {app}.",
    button: () => "/booth",
    defaults: {
      subject: "Welcome to {app}",
      body: "Thanks for creating a {app} account. You can now make photo strips together, in the same room or far apart, and keep them in your album.\n\nTo start, open the booth and invite someone, or take a strip on your own device.",
      buttonLabel: "Open the booth",
      after: "If you didn't create this account, reply to this email and we'll look into it.",
    },
  }),
  accountDeleted: T({
    category: "Account",
    label: "Account deleted",
    when: "After someone deletes their account.",
    vars: [],
    reason: "You're receiving this because the {app} account for this email address was deleted.",
    defaults: {
      subject: "Your {app} account has been deleted",
      body: "Your {app} account has been deleted. We removed your album, your saved strips, your notification devices and your account's link to Pro.\n\nPayment records are kept only as long as accounting and tax rules require. They are not linked to an active account.\n\nIf you bought Pro, your restore code still works in any browser. You can also create a new account at any time.",
      after: "If you didn't delete your account, reply to this email right away.",
    },
  }),
  dataDeleted: T({
    category: "Account",
    label: "Data deleted",
    when: "After someone uses Delete my data. Their account stays.",
    vars: ["strips"],
    reason: "You're receiving this because data was deleted from the {app} account for this email address.",
    button: () => "/pro#restore",
    defaults: {
      subject: "Your {app} data has been deleted",
      body: "As you requested, we deleted the data kept for your {app} account.\n\nThat includes {strips}, your notification devices and your account's link to Pro. Your account itself is still active.\n\nIf you bought Pro, your restore code still works. Enter it on the Pro page to unlock Pro again.",
      buttonLabel: "Go to the Pro page",
      after: "If you didn't ask for this, reply to this email right away.",
    },
  }),
  proPurchased: T({
    category: "Payments",
    label: "Pro purchased (restore code)",
    when: "Once per purchase, right after payment. Sent to the checkout email.",
    vars: ["code", "amount"],
    reason: "You're receiving this because you bought {app} Pro with this email address.",
    code: true,
    button: () => "/pro#restore",
    defaults: {
      subject: "Your {app} Pro restore code",
      body: "Thank you for buying {app} Pro ({amount}, paid once). Every layout, frame and font is now unlocked in the browser you paid in.\n\nKeep the restore code below. It's yours alone and works for this one purchase. Use it to unlock Pro in another browser or on another device.",
      buttonLabel: "Restore Pro on another device",
      after: "If you sign in, Pro also follows your account to every device you sign in on.\n\nYour payment receipt is sent separately by our payment provider, Stripe.",
    },
  }),
  proRefunded: T({
    category: "Payments",
    label: "Pro refunded",
    when: "After a full refund switches Pro off.",
    vars: ["code"],
    reason: "You're receiving this because a {app} Pro payment made with this email address was refunded.",
    defaults: {
      subject: "Your {app} Pro refund",
      body: "Your {app} Pro payment has been refunded. The refund usually appears on your statement within 5 to 10 business days.\n\nPro is now switched off, and restore code {code} no longer works. Your strips and free features are not affected.",
      after: "If you didn't expect this refund, reply to this email and we'll help.",
    },
  }),
  gallerySubmitted: T({
    category: "Gallery",
    label: "Gallery submission received",
    when: "When a strip enters the review queue (after everyone pictured agreed).",
    vars: [],
    reason: "You're receiving this because you submitted a strip to the {app} gallery.",
    button: () => "/gallery/mine",
    defaults: {
      subject: "We received your {app} gallery submission",
      body: "Thanks for offering your strip to the public gallery. A person on our team reviews every submission before it appears.\n\nWe'll email you as soon as it's been reviewed. Unreviewed submissions are deleted after 30 days.",
      buttonLabel: "See my gallery strips",
      after: "Changed your mind? You can withdraw it at any time from your gallery page.",
    },
  }),
  galleryApproved: T({
    category: "Gallery",
    label: "Gallery approved",
    when: "When you approve a strip in Moderation.",
    vars: [],
    reason: "You're receiving this because you submitted a strip to the {app} gallery.",
    button: (v) => `/gallery#${v.id ?? ""}`,
    defaults: {
      subject: "Your strip is now in the {app} gallery",
      body: "Good news: your strip has been approved and is now visible in the {app} public gallery.\n\nYou can remove it from the gallery at any time, and it will be deleted straight away.",
      buttonLabel: "View it in the gallery",
    },
  }),
  galleryRejected: T({
    category: "Gallery",
    label: "Gallery not approved",
    when: "When you reject a strip in Moderation.",
    vars: [],
    reason: "You're receiving this because you submitted a strip to the {app} gallery.",
    defaults: {
      subject: "About your {app} gallery submission",
      body: "Thanks for offering your strip to the public gallery. After review, we decided not to publish this one.\n\nThe copy you sent has been deleted. Your own strips and album are not affected, and you're welcome to submit another strip.",
    },
  }),
};

export const EMAIL_KEYS = Object.keys(TEMPLATES) as EmailKey[];
const overrideKey = (k: EmailKey) => `sbs:mailtpl:${k}`;

/** The text in use: the admin's saved version, or the default. */
export async function emailText(kv: KV, key: EmailKey): Promise<EmailText & { custom: boolean; updatedAt: number | null }> {
  const raw = await kv.get(overrideKey(key));
  if (!raw) return { ...TEMPLATES[key].defaults, custom: false, updatedAt: null };
  try {
    const saved = JSON.parse(raw) as Partial<EmailText> & { updatedAt?: number };
    const { updatedAt, ...text } = saved;
    return { ...TEMPLATES[key].defaults, ...text, custom: true, updatedAt: updatedAt ?? null };
  } catch {
    return { ...TEMPLATES[key].defaults, custom: false, updatedAt: null };
  }
}

export async function saveEmailText(kv: KV, key: EmailKey, text: EmailText): Promise<void> {
  const { enabled, subject, body, after, buttonLabel } = text;
  await kv.set(overrideKey(key), JSON.stringify({ enabled, subject, body, after, buttonLabel, updatedAt: Date.now() }));
}

/* Send counts per email: one hash per day (kept 40 days), plus when each was last sent. */
const dayKey = (t: number) => `sbs:mailstat:d:${new Date(t).toISOString().slice(0, 10)}`;
const LAST_SENT = "sbs:mailstat:last";

async function recordSent(kv: KV, key: EmailKey): Promise<void> {
  const now = Date.now();
  try {
    await Promise.all([kv.hincrMany(dayKey(now), { [key]: 1 }, 40 * 24 * 60 * 60), kv.hset(LAST_SENT, { [key]: String(now) })]);
  } catch (err) {
    console.error("[mail] stats failed", err instanceof Error ? err.message : err);
  }
}

export interface EmailStats {
  sent30: number;
  lastSentAt: number | null;
}

/** How often each email went out in the last 30 days, and when it last did. */
export async function emailStats(kv: KV): Promise<Record<EmailKey, EmailStats>> {
  const now = Date.now();
  const days = await Promise.all(Array.from({ length: 30 }, (_, i) => kv.hgetall(dayKey(now - i * 86_400_000))));
  const last = (await kv.hgetall(LAST_SENT)) ?? {};
  return Object.fromEntries(
    EMAIL_KEYS.map((k) => [k, { sent30: days.reduce((n, d) => n + Number(d?.[k] ?? 0), 0), lastSentAt: last[k] ? Number(last[k]) : null }]),
  ) as Record<EmailKey, EmailStats>;
}

export async function resetEmailText(kv: KV, key: EmailKey): Promise<void> {
  await kv.del(overrideKey(key));
}

const fill = (s: string, v: Vars) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? v[k] : m));
const paras = (s: string, v: Vars) =>
  fill(s, v)
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);

/** Example values for previews and test emails. */
export const SAMPLE_VARS: Vars = { code: "SBS-7K2Q-M9XD-4TRA", amount: "$9.99", strips: "3 saved strips", id: "example" };

export function buildEmail(key: EmailKey, text: EmailText, to: string, name: string | null, vars: Vars): Email {
  const t = TEMPLATES[key];
  const v: Vars = { app: APP_NAME, ...vars };
  return {
    to,
    name,
    subject: fill(text.subject, v),
    paragraphs: paras(text.body, v),
    after: paras(text.after, v),
    ...(t.code && v.code ? { code: { label: "Restore code", value: v.code } } : {}),
    ...(t.button && text.buttonLabel.trim() ? { button: { label: fill(text.buttonLabel, v), href: t.button(v) } } : {}),
    reason: fill(t.reason, v),
  };
}

/**
 * Sends a template email unless the admin turned it off.
 * With onceKey, it goes out at most once for that key (safe against racing webhooks).
 */
export async function sendTemplate(
  kv: KV,
  key: EmailKey,
  opts: { to: string | null | undefined; name?: string | null; vars?: Vars; onceKey?: string },
): Promise<boolean> {
  if (!opts.to) return false;
  const text = await emailText(kv, key);
  if (!text.enabled) return false;
  const email = buildEmail(key, text, opts.to, opts.name ?? null, opts.vars ?? {});
  const sent = opts.onceKey ? await sendOnce(kv, opts.onceKey, email) : await sendEmail(email);
  if (sent) await recordSent(kv, key);
  return sent;
}

export const money = (cents: number | null | undefined, currency: string | null | undefined) =>
  cents == null || !currency ? "" : new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
