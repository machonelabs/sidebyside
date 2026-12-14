import { cookies } from "next/headers";
import { audit } from "@/server/audit";
import { getKV } from "@/server/kv";
import { assertSameOrigin, guardMutation, handle, HttpError, json, readBody } from "@/server/http";
import { mayClaim } from "@/server/auth";
import { getLicense, linkLicenseToUser, PRO_COOKIE, proCookieOptions, signLicenseCookie } from "@/server/license";
import { ACCOUNTS_ON, currentUserId } from "@/server/user";
import { LIMITS } from "@/server/ratelimit";
import { restoreSchema } from "@/server/validation";

/** Unlocks Pro on another device using the restore code shown after purchase. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.restore);
  const { code } = await readBody(req, restoreSchema, "Please enter your restore code.");
  const kv = getKV();
  const userId = await currentUserId();
  const license = await getLicense(kv, code);
  if (!license || license.status !== "active") {
    await audit(kv, { category: "account", action: "pro.restore_failed", user: userId, detail: { reason: license ? "revoked" : "unknown-code" } });
    throw new HttpError(404, "We couldn't find an active Pro unlock with that code.");
  }
  // Pro belongs to the account with the email it was bought with. The code is a backup to re-attach it.
  if (ACCOUNTS_ON && !userId) throw new HttpError(401, "Sign in with the email you bought Pro with, then enter your code.");
  if (userId && !(await mayClaim(kv, userId, license.code))) {
    await audit(kv, { category: "account", action: "pro.restore_failed", user: userId, target: license.checkoutSessionId, detail: { reason: "other-account" } });
    throw new HttpError(409, "This code was bought with a different email. Sign in with that email, or contact us if it's yours.");
  }
  (await cookies()).set(PRO_COOKIE, signLicenseCookie(license.code), proCookieOptions);
  const linked = userId ? await linkLicenseToUser(kv, userId, license.code) : false;
  await audit(kv, { category: "account", action: "pro.restored", user: userId, target: license.checkoutSessionId, detail: { linked } });
  return json({ pro: true });
});

/** Removes Pro from this browser only (handy on a shared computer). */
export const DELETE = handle(async (req: Request) => {
  assertSameOrigin(req);
  (await cookies()).delete(PRO_COOKIE);
  await audit(getKV(), { category: "account", action: "pro.removed_from_browser", user: await currentUserId() });
  return json({ pro: false });
});
