"use client";

import { LAYOUTS, type LayoutDef } from "@/lib/layouts";
import { getPack, livePacks, PACK_PRICE, packLayouts, packUnlocked } from "@/lib/packs";
import type { PacksState } from "./usePacks";

export function LayoutThumb({ layout, height: maxHeight = 64, maxWidth = 92 }: { layout: LayoutDef; height?: number; maxWidth?: number }) {
  // Wide layouts (like the 6×2 film roll) are capped so they fit inside the picker card.
  const height = Math.min(maxHeight, (maxWidth * layout.heightIn) / layout.widthIn);
  const width = (height * layout.widthIn) / layout.heightIn;
  const pad = (layout.marginIn / layout.widthIn) * 100;
  const areaH = ((layout.heightIn - layout.marginIn * 2 - layout.footerIn) / layout.heightIn) * 100;
  const padY = (layout.marginIn / layout.heightIn) * 100;
  return (
    <span className={`layout-thumb shape-${layout.shape ?? "rect"}`} style={{ width, height }} aria-hidden="true">
      {layout.cells.map((c, i) => (
        <span
          key={i}
          className={layout.owners[i]}
          style={{
            left: `${pad + c.x * (100 - pad * 2)}%`,
            width: `${c.w * (100 - pad * 2)}%`,
            top: `${padY + c.y * areaH}%`,
            height: `${c.h * areaH}%`,
          }}
        />
      ))}
    </span>
  );
}

interface Props {
  value: string;
  onChange: (id: string) => void;
  isPro: boolean;
  disabled?: boolean;
  /** Live strip packs; their layouts are listed first. */
  packs?: PacksState;
}

export function LayoutPicker({ value, onChange, isPro, disabled, packs }: Props) {
  const packItems = packs?.loaded ? livePacks(packs.access.live).flatMap((p) => packLayouts(p.id)) : [];
  return (
    <fieldset className="layout-picker" disabled={disabled} style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="visually-hidden">Strip layout</legend>
      <div className="option-grid">
        {[...packItems, ...LAYOUTS].map((l) => {
          const pack = l.pack ? getPack(l.pack) : null;
          const packLocked = Boolean(pack && packs && !packUnlocked(pack, packs.access));
          return (
          <label key={l.id} className="option" title={l.blurb}>
            <input type="radio" name="layout" value={l.id} checked={value === l.id} onChange={() => onChange(l.id)} />
            {l.pro && !isPro && <span className="badge badge-pro">Pro</span>}
            {packLocked && <span className="badge badge-pro">{PACK_PRICE.label}</span>}
            <LayoutThumb layout={l} />
            <span>
              {l.name}
              <br />
              <small>
                {pack ? `${pack.name} pack · ` : ""}
                {l.cells.length} photos · {l.widthIn}×{l.heightIn}&Prime;
              </small>
            </span>
          </label>
          );
        })}
      </div>
    </fieldset>
  );
}
