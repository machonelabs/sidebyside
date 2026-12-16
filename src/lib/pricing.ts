/**
 * Pro price. The label shown on the site is also what checkout charges.
 *
 * NEXT_PUBLIC_PRO_PRICE_LABEL          e.g. "$4.99", "€4.99", "£4.99" or "4.99 CAD"  (what people pay)
 * NEXT_PUBLIC_PRO_REGULAR_PRICE_LABEL  e.g. "$7.99"  (optional launch-price anchor)
 *
 * Only set the regular price if you genuinely plan to charge it later.
 * Showing a "regular" price you never charge is misleading, and illegal in some countries.
 */
export const PRO_PRICE = process.env.NEXT_PUBLIC_PRO_PRICE_LABEL || "$4.99";
export const PRO_REGULAR_PRICE = process.env.NEXT_PUBLIC_PRO_REGULAR_PRICE_LABEL || null;
/** Launch discount from Stripe ("20"), and when it ends (ISO date). Empty when there's no discount. */
export const PRO_SALE_PERCENT = Number(process.env.NEXT_PUBLIC_PRO_SALE_PERCENT || 0) || null;
export const PRO_SALE_ENDS = process.env.NEXT_PUBLIC_PRO_SALE_ENDS ? new Date(process.env.NEXT_PUBLIC_PRO_SALE_ENDS) : null;
export const PRO_SALE_ENDS_LABEL = PRO_SALE_ENDS
  ? PRO_SALE_ENDS.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Toronto" })
  : null;

/** Strips a signed-in free account keeps in its album. Pro keeps any number. */
export const FREE_ALBUM_STRIPS = 3;

const SYMBOLS: Record<string, string> = { $: "usd", "€": "eur", "£": "gbp" };

export function parsePriceLabel(label: string): { currency: string; cents: number } | null {
  const m = label.trim().match(/^([$€£])?\s*(\d+(?:\.\d{1,2})?)\s*([A-Za-z]{3})?$/);
  if (!m) return null;
  const currency = m[3]?.toLowerCase() ?? (m[1] ? SYMBOLS[m[1]] : undefined);
  const cents = Math.round(Number(m[2]) * 100);
  if (!currency || cents <= 0) return null;
  return { currency, cents };
}
