/**
 * Cookie consent for Google Analytics (Quebec Law 25, GDPR, Google Consent Mode v2).
 * Nothing loads and nothing is measured until the visitor accepts; the choice lives in a first-party cookie.
 */
export const CONSENT_COOKIE = "sbs_consent";
const MAX_AGE = 60 * 60 * 24 * 365; // one year
export type Consent = "granted" | "denied";
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "";

export function readConsent(): Consent | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=(granted|denied)`));
  return (m?.[1] as Consent | undefined) ?? null;
}

export function saveConsent(value: Consent): void {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${value}; Max-Age=${MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  window.dispatchEvent(new CustomEvent<Consent>("consent:change", { detail: value }));
}

/** Opens the banner again, from the footer's "Cookie settings". */
export const openConsent = () => window.dispatchEvent(new Event("consent:open"));
