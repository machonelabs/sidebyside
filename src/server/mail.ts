import "server-only";
import { Resend } from "resend";
import { env } from "./env";
import type { KV } from "./kv";

/**
 * Every email the app sends goes through here, so they all share one look:
 * logo, greeting, short paragraphs, an optional button or code, and the same footer.
 *
 * Addresses follow the Mach One Labs convention, one pair per app:
 *   communications.<app>@machonelabs.com  sends to customers
 *   feedback.<app>@machonelabs.com        receives feedback
 */
export const APP_NAME = "Side by Side Booth";
const COMPANY = "Mach One Labs";

export const MAIL_FROM = () =>
  process.env.NOTIFY_FROM_EMAIL?.trim() ||
  process.env.FEEDBACK_FROM_EMAIL?.trim() ||
  `${APP_NAME} <communications.sidebysidebooth@machonelabs.com>`;

export const siteUrl = () => env.appUrl ?? "https://sidebysidebooth.machonelabs.com";
const abs = (path: string) => new URL(path, siteUrl()).href;

export interface Email {
  to: string;
  subject: string;
  /** First name for the greeting. Without one the email opens with "Hello,". */
  name?: string | null;
  /** Short paragraphs, plain text. */
  paragraphs: string[];
  /** A highlighted code, e.g. a restore code. */
  code?: { label: string; value: string };
  /** One main button. Path on this site or a full URL. */
  button?: { label: string; href: string };
  /** Paragraphs after the button or code. */
  after?: string[];
  /** Why they got this email, shown small in the footer. */
  reason: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hrefOf = (href: string) => (/^https?:\/\//.test(href) ? href : abs(href));

export function renderEmail(e: Email): { subject: string; html: string; text: string } {
  const hello = e.name?.trim() ? `Hi ${e.name.trim()},` : "Hello,";
  const p = (t: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#2b2b2b">${esc(t)}</p>`;
  const button = e.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="border-radius:999px;background:#1c1c1c">
<a href="${esc(hrefOf(e.button.href))}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px">${esc(e.button.label)}</a>
</td></tr></table>`
    : "";
  const code = e.code
    ? `<div style="margin:8px 0 24px;padding:16px 18px;border:1px solid #e4e0d8;border-radius:12px;background:#faf8f4">
<div style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#7a756c;margin-bottom:6px">${esc(e.code.label)}</div>
<div style="font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:20px;font-weight:600;letter-spacing:.06em;color:#1c1c1c">${esc(e.code.value)}</div>
</div>`
    : "";
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(e.subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f1ec">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f1ec"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<tr><td style="padding:28px 32px 8px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td><img src="${esc(abs("/email-logo.png"))}" width="36" height="36" alt="" style="display:block;border:0;border-radius:8px"></td>
<td style="padding-left:10px;font-size:16px;font-weight:600;color:#1c1c1c">${APP_NAME}</td>
</tr></table>
</td></tr>
<tr><td style="padding:16px 32px 8px">
${p(hello)}
${e.paragraphs.map(p).join("\n")}
${code}${button}
${(e.after ?? []).map(p).join("\n")}
${p(`Thanks,`).replace("margin:0 0 16px", "margin:0")}
${p(`The ${APP_NAME} team`)}
</td></tr>
<tr><td style="padding:20px 32px 28px;border-top:1px solid #eeebe4">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle"><img src="${esc(abs("/email-logo.png"))}" width="24" height="24" alt="${APP_NAME}" style="display:block;border:0;border-radius:6px"></td>
<td style="padding-left:8px;font-size:12px;color:#7a756c;vertical-align:middle">${APP_NAME} by ${COMPANY}</td>
</tr></table>
<p style="margin:12px 0 0;font-size:12px;line-height:1.5;color:#8a857c">${esc(e.reason)}</p>
<p style="margin:8px 0 0;font-size:12px;line-height:1.5;color:#8a857c">
<a href="${esc(siteUrl())}" style="color:#8a857c">${esc(new URL(siteUrl()).host)}</a> &middot;
<a href="${esc(abs("/privacy"))}" style="color:#8a857c">Privacy</a> &middot;
<a href="${esc(abs("/terms"))}" style="color:#8a857c">Terms</a> &middot;
<a href="${esc(abs("/feedback"))}" style="color:#8a857c">Contact us</a>
</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    hello,
    "",
    ...e.paragraphs.flatMap((t) => [t, ""]),
    ...(e.code ? [`${e.code.label}: ${e.code.value}`, ""] : []),
    ...(e.button ? [`${e.button.label}: ${hrefOf(e.button.href)}`, ""] : []),
    ...(e.after ?? []).flatMap((t) => [t, ""]),
    "Thanks,",
    `The ${APP_NAME} team`,
    "",
    "--",
    `${APP_NAME} by ${COMPANY}`,
    e.reason,
    `${siteUrl()} | Privacy: ${abs("/privacy")} | Terms: ${abs("/terms")}`,
  ].join("\n");

  return { subject: e.subject, html, text };
}

/** Sends one email. Never throws: a failed email must not break a payment, a sign-up or a deletion. */
export async function sendEmail(e: Email): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || !e.to) return false;
  try {
    const res = await new Resend(apiKey).emails.send({ from: MAIL_FROM(), to: e.to, ...renderEmail(e) });
    if (res.error) {
      console.error("[mail] send failed", res.error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[mail] send failed", err instanceof Error ? err.message : err);
    return false;
  }
}

/** Sends at most once per key, so webhooks and redirects that race don't double-send. */
export async function sendOnce(kv: KV, key: string, e: Email): Promise<boolean> {
  const first = await kv.set(`sbs:mail:${key}`, "1", { nx: true, ttlSeconds: 90 * 24 * 60 * 60 });
  if (!first) return false;
  return sendEmail(e);
}
