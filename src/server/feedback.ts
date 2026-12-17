import "server-only";
import { Resend } from "resend";
import type { FeedbackItem } from "@/lib/api-types";
import { topicLabel } from "@/lib/feedbackTopics";
import type { KV } from "./kv";

/** Where feedback is emailed. Override with FEEDBACK_TO_EMAIL. */
export const FEEDBACK_TO = process.env.FEEDBACK_TO_EMAIL?.trim() || "feedback.sidebysidebooth@machonelabs.com";
/**
 * Resend's shared test sender works without a verified domain, but only to the
 * email address that owns the Resend account. Once you verify your domain, set
 * FEEDBACK_FROM_EMAIL (e.g. "Side by Side Booth <feedback@yourdomain.com>").
 */
const FEEDBACK_FROM = process.env.FEEDBACK_FROM_EMAIL?.trim() || "Side by Side Booth <onboarding@resend.dev>";
const LIST = "sbs:feedback";

export type Feedback = FeedbackItem;

const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

export function feedbackEmail(f: Feedback) {
  const when = new Date(f.createdAt).toUTCString();
  return {
    subject: `${stars(f.rating)} Side by Side Booth feedback`,
    text: [
      `Rating: ${stars(f.rating)} (${f.rating}/5)`,
      `Page: ${f.page}`,
      `When: ${when}`,
      `Reply to: ${f.email ?? "(no email given)"}`,
      `Topics: ${f.topics?.length ? f.topics.map(topicLabel).join(", ") : "(none)"}`,
      "",
      f.message || "(no message)",
    ].join("\n"),
  };
}

/**
 * Keeps a copy (newest 500) so nothing is lost if email isn't set up yet,
 * then emails it. Returns whether the email was sent.
 */
export async function recordFeedback(kv: KV, f: Feedback): Promise<{ emailed: boolean }> {
  await kv.lpushTrim(LIST, JSON.stringify(f), 500);
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { emailed: false };
  try {
    const { subject, text } = feedbackEmail(f);
    const res = await new Resend(apiKey).emails.send({
      from: FEEDBACK_FROM,
      to: FEEDBACK_TO,
      subject,
      text,
      ...(f.email ? { replyTo: f.email } : {}),
    });
    if (res.error) {
      console.error("[feedback] email failed", res.error.message);
      return { emailed: false };
    }
    return { emailed: true };
  } catch (err) {
    console.error("[feedback] email failed", err instanceof Error ? err.message : err);
    return { emailed: false };
  }
}

export async function recentFeedback(kv: KV, limit = 100): Promise<Feedback[]> {
  return (await kv.lrange(LIST, 0, limit - 1)).map((s) => JSON.parse(s) as Feedback);
}
