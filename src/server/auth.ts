import "server-only";
import { cookies } from "next/headers";
import { audit, emailOf } from "./audit";
import { safeEqual, sha256Hex, signPayload, verifyPayload } from "./crypto";
import { env, licenseSecret } from "./env";
import { enforceLimit, HttpError } from "./http";
import { getKV } from "./kv";
import { activeLicenseFromCookie, codeForEmail, getLicense, licenseForUser, linkLicenseToUser, PRO_COOKIE, type LicenseRecord } from "./license";
import { LIMITS } from "./ratelimit";
import { currentUserId } from "./user";

export const ADMIN_COOKIE = "sbs_admin";
const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;

/** Pro from this browser's cookie, or from the signed-in account. Either one links to the other. */
export async function currentLicense(): Promise<LicenseRecord | null> {
  const jar = await cookies();
  const kv = getKV();
  const fromCookie = await activeLicenseFromCookie(kv, jar.get(PRO_COOKIE)?.value);
  const userId = await currentUserId();
  if (fromCookie) {
    if (userId && (await linkLicenseToUser(kv, userId, fromCookie.code))) {
      await audit(kv, { category: "account", action: "pro.linked", user: userId, target: fromCookie.checkoutSessionId, detail: { via: "browser" } });
    }
    return fromCookie;
  }
  if (!userId) return null;
  const owned = await licenseForUser(kv, userId);
  if (owned) return owned;
  // Bought on another device, signed out, with the same email this account uses: attach it.
  const email = await emailOf(kv, userId);
  const code = email ? await codeForEmail(kv, email) : null;
  const byEmail = code ? await getLicense(kv, code) : null;
  if (byEmail?.status === "active" && (await linkLicenseToUser(kv, userId, byEmail.code))) {
    await audit(kv, { category: "account", action: "pro.linked", user: userId, target: byEmail.checkoutSessionId, detail: { via: "email" } });
    return byEmail;
  }
  return null;
}

export async function isProRequest(): Promise<boolean> {
  return (await currentLicense()) !== null;
}

export function checkAdminPassword(password: string): boolean {
  if (!env.adminPassword) return false;
  // Compare hashes so lengths always match and timing stays flat.
  return safeEqual(sha256Hex(password), sha256Hex(env.adminPassword));
}

export function adminCookieValue(): string {
  return signPayload({ role: "admin", exp: Date.now() + ADMIN_SESSION_MS }, licenseSecret());
}

export const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: ADMIN_SESSION_MS / 1000,
};

export async function isAdminRequest(): Promise<boolean> {
  if (!env.adminPassword) return false;
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!value) return false;
  const payload = verifyPayload<{ role?: unknown }>(value, licenseSecret());
  return payload?.role === "admin";
}

export async function requireAdmin(req: Request): Promise<void> {
  await enforceLimit(req, LIMITS.admin);
  if (!(await isAdminRequest())) throw new HttpError(401, "Please sign in.");
}
