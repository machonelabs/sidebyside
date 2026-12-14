import { PRO_PRICE, PRO_REGULAR_PRICE, PRO_SALE_ENDS_LABEL, PRO_SALE_PERCENT } from "@/lib/pricing";

/** Price, with the regular price crossed out and the discount while the launch offer runs. */
export function PriceTag({ size = "md" }: { size?: "md" | "lg" }) {
  const onSale = Boolean(PRO_REGULAR_PRICE && PRO_SALE_PERCENT);
  return (
    <span className={`price-tag price-tag-${size}`}>
      {onSale && (
        <s className="price-was">
          <span className="visually-hidden">Regular price </span>
          {PRO_REGULAR_PRICE}
        </s>
      )}
      <span className="price-now">
        {onSale && <span className="visually-hidden">Launch price </span>}
        {PRO_PRICE}
      </span>
      {onSale && <span className="price-off">{PRO_SALE_PERCENT}% off</span>}
      <span className="price-note">{onSale ? `launch offer${PRO_SALE_ENDS_LABEL ? ` until ${PRO_SALE_ENDS_LABEL}` : ""} · pay once` : "once, forever"}</span>
    </span>
  );
}
