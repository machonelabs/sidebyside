import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { Resend } from "resend";
import { MAIL_FROM, renderEmail } from "./mail";
import webpush, { type PushSubscription } from "web-push";
import { sha256Hex } from "./crypto";
import { env } from "./env";
import type { KV } from "./kv";

export interface Message {
  title: string;
  body: string;
  /** Path on this site, e.g. /s/abc?step=finish. Also the notification's tag, so the same news replaces itself. */
  path: string;
  /** Button text in the email. */
  action: string;
}

export type Sender = (userIds: (string | undefined)[], msg: Message) => Promise<void>;

const MAX_DEVICES = 10;
const pushKey = (userId: string) => `sbs:push:${userId}`;
const PUSH_KEEP_SECONDS = 180 * 24 * 60 * 60;

const vapid = () => {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  const subject = process.env.VAPID_SUBJECT?.trim() || env.appUrl || "mailto:hello@example.com";
  return { publicKey, privateKey, subject };
};

export const pushPublicKey = () => vapid()?.publicKey ?? null;

export async function savePushSubscription(kv: KV, userId: string, sub: PushSubscription) {
  const field = sha256Hex(sub.endpoint).slice(0, 32);
  const existing = (await kv.hgetall(pushKey(userId))) ?? {};
  const fields = Object.keys(existing);
  if (!(field in existing) && fields.length >= MAX_DEVICES) await kv.hdel(pushKey(userId), fields[0]);
  await kv.hset(pushKey(userId), { [field]: JSON.stringify(sub) });
  await kv.expire(pushKey(userId), PUSH_KEEP_SECONDS);
}

export async function removePushSubscription(kv: KV, userId: string, endpoint: string) {
  await kv.hdel(pushKey(userId), sha256Hex(endpoint).slice(0, 32));
}

export async function pushDeviceCount(kv: KV, userId: string): Promise<number> {
  return Object.keys((await kv.hgetall(pushKey(userId))) ?? {}).length;
}

export async function forgetPushDevices(kv: KV, userId: string): Promise<void> {
  await kv.del(pushKey(userId));
}

async function pushTo(kv: KV, userId: string, msg: Message) {
  const keys = vapid();
  if (!keys) return;
  const subs = await kv.hgetall(pushKey(userId));
  if (!subs) return;
  const payload = JSON.stringify({ title: msg.title, body: msg.body, url: msg.path });
  await Promise.all(
    Object.entries(subs).map(async ([field, raw]) => {
      try {
        await webpush.sendNotification(JSON.parse(raw) as PushSubscription, payload, {
          vapidDetails: keys,
          TTL: 24 * 60 * 60,
          urgency: "high",
        });
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await kv.hdel(pushKey(userId), field);
        else console.error("[notify] push failed", status ?? (err instanceof Error ? err.message : err));
      }
    }),
  );
}

/** Booth news emails, in the same layout as every other email the app sends. */
export function emailFor(msg: Message, origin: string, firstName: string | null) {
  return renderEmail({
    to: "",
    name: firstName,
    subject: msg.title,
    paragraphs: [msg.body],
    button: { label: msg.action, href: new URL(msg.path, origin).href },
    reason: "You're receiving this because you're in a shared booth on Side by Side Booth.",
  });
}

async function emailTo(userId: string, msg: Message, origin: string) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return;
  const user = await (await clerkClient()).users.getUser(userId);
  const to = user.primaryEmailAddress?.emailAddress;
  if (!to) return;
  const res = await new Resend(apiKey).emails.send({ from: MAIL_FROM(), to, ...emailFor(msg, origin, user.firstName) });
  if (res.error) console.error("[notify] email failed", res.error.message);
}

/** Push to every device the person allowed, and email them. Failures are logged, never thrown. */
export function deliver(kv: KV, origin: string): Sender {
  return async (userIds, msg) => {
    const ids = [...new Set(userIds.filter((u): u is string => Boolean(u)))];
    const results = await Promise.allSettled(ids.flatMap((id) => [pushTo(kv, id, msg), emailTo(id, msg, origin)]));
    for (const r of results) if (r.status === "rejected") console.error("[notify]", r.reason instanceof Error ? r.reason.message : r.reason);
  };
}

export function siteOrigin(req: Request): string {
  return env.appUrl ?? new URL(req.url).origin;
}
