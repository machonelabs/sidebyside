"use client";

import { PACK_PRICE } from "@/lib/packs";
import type { ProItem, ProItemKind, ProItemStep } from "@/lib/proItems";

interface Props {
  items: ProItem[];
  canFix: (kind: ProItemKind) => boolean;
  onFix: (kind: ProItemKind) => void;
  onFixAll: () => void;
  onChange: (step: ProItemStep) => void;
  onBuyPack?: (packId: string) => void;
}

const STEP_NAME: Record<ProItemStep, string> = { layout: "Layout", frame: "Frame", text: "Text" };

export function ProItemsList({ items, canFix, onFix, onFixAll, onChange, onBuyPack }: Props) {
  if (items.length === 0) {
    return <p className="note pro-items-done">Your strip only uses free options now, so it downloads without asking.</p>;
  }
  const fixable = items.filter((i) => canFix(i.kind));
  const hasPack = items.some((i) => i.packId);
  const hasPro = items.some((i) => !i.packId);
  return (
    <section className="pro-items" aria-labelledby="pro-items-title">
      <h3 id="pro-items-title">{hasPack && !hasPro ? "Pack things in this strip" : hasPack ? "Pro and pack things in this strip" : "Pro things in this strip"}</h3>
      <p className="muted">{hasPack ? "Keep them with Pro or the pack, or swap them for free options." : "Keep them with Pro, or swap them for free options."}</p>
      <ul>
        {items.map((item) => (
          <li key={`${item.kind}-${item.packId ?? ""}`}>
            <span className="pro-items-name">
              <span className="chip-pro">{item.packId ? "Pack" : "Pro"}</span>
              {item.title}
            </span>
            <span className="pro-items-actions">
              <button type="button" className="btn btn-small btn-quiet" onClick={() => onChange(item.step)}>
                Change in {STEP_NAME[item.step]}
              </button>
              {item.packId && item.buyable && onBuyPack && (
                <button type="button" className="btn btn-small btn-primary" onClick={() => onBuyPack(item.packId!)}>
                  Get the pack · {PACK_PRICE.label}
                </button>
              )}
              {canFix(item.kind) && (
                <button type="button" className="btn btn-small" onClick={() => onFix(item.kind)}>
                  {item.freeLabel}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {fixable.length > 1 && (
        <button type="button" className="btn btn-small btn-secondary" onClick={onFixAll}>
          Switch everything to free
        </button>
      )}
    </section>
  );
}
