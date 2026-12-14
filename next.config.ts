import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/** Clerk's sign-in widget loads from its own domains; they're only allowed when Clerk is configured. */
const clerkOn = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
const appHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL ?? "").host;
  } catch {
    return "";
  }
})();
/** Google Analytics hosts, only when a measurement ID is set. It loads only after cookie consent. */
const gaOn = Boolean(process.env.NEXT_PUBLIC_GA_ID);
const gaHosts = {
  script: gaOn ? " https://www.googletagmanager.com" : "",
  connect: gaOn ? " https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com" : "",
};

/** The publishable key encodes Clerk's Frontend API host (e.g. clerk.machonelabs.com) as base64. */
const clerkFrontendHost = (() => {
  try {
    const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
    const encoded = key.split("_").slice(2).join("_");
    const host = Buffer.from(encoded, "base64").toString("utf8").replace(/\$$/, "");
    return /^[a-z0-9.-]+$/i.test(host) ? host : "";
  } catch {
    return "";
  }
})();
const clerkCustomHosts = [clerkFrontendHost, appHost ? `clerk.${appHost}` : ""]
  .filter((h, i, all) => h && !h.endsWith(".clerk.accounts.dev") && all.indexOf(h) === i)
  .map((h) => ` https://${h}`)
  .join("");
const clerkHosts = clerkOn ? ` https://*.clerk.accounts.dev https://*.protect.clerk.com${clerkCustomHosts}` : "";
/** Clerk's bot protection checks the connection on a few extra ports of its own domain. */
const clerkProbe = clerkOn ? " https://*.protect.clerk.com:*" : "";

/**
 * Content Security Policy.
 * - No third-party scripts. Stripe Checkout is a full-page redirect, so it needs no script.
 * - Images come from our own origin, blob: (local object URLs) and data: (paper grain textures).
 * - Camera access is limited to our own origin through Permissions-Policy below.
 * - 'wasm-unsafe-eval' lets portrait mode run its on-device person detection (WebAssembly served from /mediapipe).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}${clerkHosts}${clerkOn ? " https://challenges.cloudflare.com" : ""}${gaHosts.script}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data:${clerkOn ? " https://img.clerk.com" : ""}${gaHosts.connect}`,
  "media-src 'self' blob: mediastream:",
  "font-src 'self'",
  `connect-src 'self'${clerkHosts}${clerkProbe}${gaHosts.connect}`,
  ...(clerkOn ? ["frame-src https://challenges.cloudflare.com"] : []),
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Origin-Agent-Cluster", value: "?1" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

/**
 * The Pro price comes from Stripe, read once per build:
 * - the list price: the active price with lookup key STRIPE_PRO_PRICE_LOOKUP_KEY (default "sidebyside_pro")
 * - an optional launch discount: the active promotion code STRIPE_SALE_PROMO_CODE (default "LAUNCH20"),
 *   which checkout applies automatically until it expires.
 * With a discount, the site shows the list price crossed out, the sale price and "x% off".
 * Changing either in Stripe triggers a redeploy (Stripe webhook → Vercel deploy hook).
 * If Stripe can't be reached, NEXT_PUBLIC_PRO_PRICE_LABEL is used as a fallback.
 */
interface PriceInfo {
  label: string;
  regular: string | null;
  percent: number | null;
  endsAt: number | null;
}

async function stripePricing(): Promise<PriceInfo | null> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  const lookup = process.env.STRIPE_PRO_PRICE_LOOKUP_KEY || "sidebyside_pro";
  const saleCode = process.env.STRIPE_SALE_PROMO_CODE ?? "LAUNCH20";
  const get = async <T,>(path: string): Promise<T> => {
    const res = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Stripe ${res.status} on ${path.split("?")[0]}`);
    return (await res.json()) as T;
  };
  const fmt = (cents: number, currency: string) => {
    const symbol: Record<string, string> = { usd: "$", eur: "€", gbp: "£" };
    const amount = (cents / 100).toFixed(2);
    const cur = currency.toLowerCase();
    return symbol[cur] ? `${symbol[cur]}${amount}` : `${amount} ${cur.toUpperCase()}`;
  };
  try {
    const prices = await get<{ data?: { unit_amount: number | null; currency: string }[] }>(
      `prices?active=true&limit=1&lookup_keys[]=${encodeURIComponent(lookup)}`,
    );
    const price = prices.data?.[0];
    if (!price?.unit_amount) throw new Error(`no active price with lookup key "${lookup}"`);
    const list = { label: fmt(price.unit_amount, price.currency), regular: null, percent: null, endsAt: null };
    if (!saleCode) return list;
    try {
      const codes = await get<{ data?: { expires_at: number | null; promotion?: { coupon?: string | null }; coupon?: { id: string } }[] }>(
        `promotion_codes?active=true&limit=1&code=${encodeURIComponent(saleCode)}`,
      );
      const promo = codes.data?.[0];
      const couponId = promo?.promotion?.coupon ?? promo?.coupon?.id;
      if (!promo || !couponId || (promo.expires_at && promo.expires_at * 1000 < Date.now())) return list;
      const coupon = await get<{ percent_off: number | null; amount_off: number | null; valid: boolean }>(`coupons/${encodeURIComponent(couponId)}`);
      if (!coupon.valid) return list;
      const off = coupon.percent_off ? Math.round(price.unit_amount * (coupon.percent_off / 100)) : (coupon.amount_off ?? 0);
      if (off <= 0) return list;
      const sale = price.unit_amount - off;
      return {
        label: fmt(sale, price.currency),
        regular: list.label,
        percent: Math.round((off / price.unit_amount) * 100),
        endsAt: promo.expires_at ? promo.expires_at * 1000 : null,
      };
    } catch (err) {
      console.warn(`[pricing] Couldn't read the launch discount "${saleCode}": ${(err as Error).message}`);
      return list;
    }
  } catch (err) {
    console.warn(`[pricing] Couldn't read the Pro price from Stripe, using NEXT_PUBLIC_PRO_PRICE_LABEL instead: ${(err as Error).message}`);
    return null;
  }
}

const baseConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      // API routes set their own Cache-Control: JSON is no-store, photos are private, approved gallery images cache briefly.
      { source: "/(.*)", headers: securityHeaders },
      {
        source: "/mediapipe/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default async function config(): Promise<NextConfig> {
  const info = await stripePricing();
  const values: Record<string, string> = {};
  const label = info?.label ?? process.env.NEXT_PUBLIC_PRO_PRICE_LABEL;
  if (label) values.NEXT_PUBLIC_PRO_PRICE_LABEL = label;
  if (info) {
    // Stripe decides: an expired or removed discount clears the crossed-out price.
    values.NEXT_PUBLIC_PRO_REGULAR_PRICE_LABEL = info.regular ?? "";
    values.NEXT_PUBLIC_PRO_SALE_PERCENT = info.percent ? String(info.percent) : "";
    values.NEXT_PUBLIC_PRO_SALE_ENDS = info.endsAt ? new Date(info.endsAt).toISOString() : "";
  }
  Object.assign(process.env, values);
  return { ...baseConfig, env: { ...baseConfig.env, ...values } };
}
