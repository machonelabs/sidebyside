"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GA_ID, openConsent, readConsent, saveConsent, type Consent } from "@/lib/consent";

type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };

/** Loads Google Analytics only after the visitor accepts. Turning it off again stops measuring at once. */
function useGoogleAnalytics(consent: Consent | null) {
  useEffect(() => {
    if (!GA_ID || !consent) return;
    const w = window as GtagWindow;
    w.dataLayer = w.dataLayer || [];
    w.gtag = w.gtag || ((...a: unknown[]) => w.dataLayer!.push(a));
    if (consent === "denied") {
      w.gtag("consent", "update", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      return;
    }
    w.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    if (document.getElementById("ga-src")) {
      w.gtag("consent", "update", { analytics_storage: "granted" });
      return;
    }
    w.gtag("js", new Date());
    w.gtag("config", GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    const s = document.createElement("script");
    s.id = "ga-src";
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
    document.head.appendChild(s);
  }, [consent]);
}

/** Opt-in cookie banner. Declining is one click, just like accepting. */
export function Analytics() {
  const [consent, setConsent] = useState<Consent | null>(null);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  useGoogleAnalytics(consent);

  useEffect(() => {
    if (!GA_ID) return;
    const saved = readConsent();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConsent(saved);
    if (!saved) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener("consent:open", reopen);
    return () => window.removeEventListener("consent:open", reopen);
  }, []);

  if (!GA_ID || !open) return null;
  const choose = (v: Consent) => {
    saveConsent(v);
    setConsent(v);
    setOpen(false);
  };
  return (
    <section className="consent" role="dialog" aria-modal="false" aria-labelledby="consent-title" aria-describedby="consent-text">
      <h2 id="consent-title">Cookies</h2>
      <p id="consent-text">
        May we use Google Analytics cookies to see which pages people visit, so we can improve Side by Side Booth? Your photos are never part of this.
      </p>
      {more && (
        <ul id="consent-details" className="consent-details">
          <li>Google Analytics counts visits, pages and the device type. Your IP address isn&apos;t stored.</li>
          <li>No advertising, no ad personalisation and no Google signals.</li>
          <li>If you decline, nothing is loaded or sent. You can change your mind any time with Cookie settings in the footer.</li>
        </ul>
      )}
      <p className="consent-links">
        <button type="button" className="link-button" aria-expanded={more} aria-controls="consent-details" onClick={() => setMore((m) => !m)}>
          {more ? "Less" : "What's measured"}
        </button>
        <Link href="/privacy#other">Privacy</Link>
      </p>
      <div className="consent-actions">
        <button type="button" className="btn btn-small" onClick={() => choose("denied")}>
          Decline
        </button>
        <button type="button" className="btn btn-primary btn-small" onClick={() => choose("granted")}>
          Accept
        </button>
      </div>
    </section>
  );
}

/** Footer link to change the cookie choice. Hidden when analytics isn't set up. */
export function CookieSettings() {
  if (!GA_ID) return null;
  return (
    <li>
      <button type="button" className="link-button" onClick={openConsent}>
        Cookie settings
      </button>
    </li>
  );
}
