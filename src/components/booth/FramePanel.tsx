"use client";

import { useEffect, useRef } from "react";
import type { StripSettings } from "@/lib/api-types";
import { FILTERS } from "@/lib/filters";
import { FRAMES, getFrame, type FrameTheme } from "@/lib/frames";
import { renderStrip } from "@/lib/render";
import { isNewFrame } from "@/lib/drops";
import { LAYOUTS } from "@/lib/layouts";
import { livePacks, PACK_PRICE, packFrames, packLayouts, packUnlocked, type StripPack } from "@/lib/packs";
import type { PacksState } from "./usePacks";

/** New free frames, then free, then new Pro, then Pro. */
const frameRank = (f: FrameTheme) => (f.pro ? 2 : 0) + (isNewFrame(f) ? 0 : 1);
const FRAMES_SORTED = [...FRAMES].sort((a, b) => frameRank(a) - frameRank(b));

/** Tiny live render of a frame so the swatch shows the real pattern. */
export function FrameSwatch({ frame }: { frame: FrameTheme }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const layout = LAYOUTS[0];
    const ppi = 64;
    canvas.width = Math.round(layout.widthIn * ppi);
    canvas.height = Math.round(layout.heightIn * ppi * 0.7);
    renderStrip(ctx, {
      // Smaller windows with wide borders, so the frame's own paper and pattern are what you see.
      layout: {
        ...layout,
        heightIn: layout.heightIn * 0.7,
        marginIn: 0.26,
        footerIn: 0.35,
        cells: [0, 1, 2].map((i) => ({ x: 0.1, w: 0.8, y: 0.04 + i * 0.33, h: 0.25 })),
      },
      frame,
      filter: "none",
      caption: "",
      dateText: null,
      photos: [null, null, null],
      pixelsPerInch: ppi,
      fonts: { display: "serif", hand: "cursive", mono: "monospace", body: "sans-serif", marker: "cursive", script: "cursive" },
    });
  }, [frame]);
  return (
    <span className="frame-swatch" aria-hidden="true">
      <canvas ref={ref} />
      {frame.animation && <span className={`frame-anim frame-anim-${frame.animation}`} />}
    </span>
  );
}

interface Props {
  settings: StripSettings;
  onChange: (patch: Partial<StripSettings>) => void;
  isPro: boolean;
  readOnly?: boolean;
  packs: PacksState;
  /** The pack being browsed, or null for every frame. */
  pack: string | null;
  onPack: (id: string | null) => void;
  onBuyPack: (id: string) => void;
  onGetPro: () => void;
  layoutId: string;
  /** Switch to a pack's own layout. Missing when the layout can't change (a shared booth). */
  onUseLayout?: (layoutId: string) => void;
}

function packBadge(p: StripPack, unlocked: boolean, isPro: boolean): string {
  if (p.price === "free") return "Free";
  if (isPro) return "With Pro";
  return unlocked ? "Yours" : PACK_PRICE.label;
}

export function FramePanel({ settings, onChange, isPro, readOnly, packs, pack, onPack, onBuyPack, onGetPro, layoutId, onUseLayout }: Props) {
  const live = packs.loaded ? livePacks(packs.access.live) : [];
  const selected = live.find((p) => p.id === pack) ?? null;
  const liveFrames = live.flatMap((p) => packFrames(p.id));
  const frames = selected ? packFrames(selected.id) : [...liveFrames, ...FRAMES_SORTED];
  const unlocked = (p: StripPack) => packUnlocked(p, packs.access);
  const frameLockedBy = (f: FrameTheme) => {
    const p = f.pack ? live.find((x) => x.id === f.pack) : undefined;
    return p && !unlocked(p) ? p : null;
  };
  const selectedLayouts = selected ? packLayouts(selected.id) : [];

  return (
    <fieldset className="groups" disabled={readOnly}>
      {readOnly && (
        <p className="note">
          <span>The person who started this booth picks the frame. You&apos;ll see their changes here.</span>
        </p>
      )}
      {live.length > 0 && (
        <div className="group">
          <h3 id="pack-label">Strip packs</h3>
          <div className="pack-row" role="radiogroup" aria-labelledby="pack-label">
            <label className="pack-chip">
              <input type="radio" name="pack" checked={selected === null} onChange={() => onPack(null)} />
              <span className="pack-chip-name">All frames</span>
            </label>
            {live.map((p) => (
              <label key={p.id} className="pack-chip">
                <input type="radio" name="pack" checked={selected?.id === p.id} onChange={() => onPack(p.id)} />
                <FrameSwatch frame={packFrames(p.id)[0]} />
                <span className="pack-chip-name">{p.name}</span>
                <span className={`pack-chip-price${p.price === "paid" && !unlocked(p) ? " locked" : ""}`}>{packBadge(p, unlocked(p), packs.access.pro)}</span>
              </label>
            ))}
          </div>
          {selected && (
            <div className="pack-card">
              <div>
                <strong>{selected.name}</strong>
                <p className="muted">{selected.tagline}</p>
              </div>
              <div className="pack-card-actions">
                {selected.price === "paid" && !unlocked(selected) && (
                  <>
                    <button type="button" className="btn btn-small btn-primary" onClick={() => onBuyPack(selected.id)}>
                      Get this pack · {PACK_PRICE.label}
                    </button>
                    <button type="button" className="btn btn-small btn-quiet" onClick={onGetPro}>
                      Or get Pro: every pack included
                    </button>
                  </>
                )}
                {selectedLayouts.map((l) =>
                  onUseLayout ? (
                    <button key={l.id} type="button" className="btn btn-small btn-secondary" disabled={layoutId === l.id} onClick={() => onUseLayout(l.id)}>
                      {layoutId === l.id ? `Using the ${l.name} layout` : `Use the ${l.name} layout`}
                    </button>
                  ) : null,
                )}
                {selected.caption && settings.caption !== selected.caption && (
                  <button type="button" className="btn btn-small btn-quiet" onClick={() => onChange({ caption: selected.caption })}>
                    Caption: &ldquo;{selected.caption}&rdquo;
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <div className="group">
        <h3 id="frame-label" className="sr-mobile">
          Frame
        </h3>
        <div className="option-grid" role="radiogroup" aria-labelledby="frame-label">
          {frames.map((f) => {
            const lockedBy = frameLockedBy(f);
            return (
              <label key={f.id} className="option">
                <input
                  type="radio"
                  name="frame"
                  value={f.id}
                  checked={settings.frameId === f.id}
                  onChange={() => onChange({ frameId: f.id, filter: getFrame(f.id).suggestedFilter })}
                />
                {f.pro && !isPro && <span className="badge badge-pro">Pro</span>}
                {lockedBy && <span className="badge badge-pro">{PACK_PRICE.label}</span>}
                <FrameSwatch frame={f} />
                <span>
                  {f.name}
                  {(isNewFrame(f) || (f.pack && !selected)) && <span className="new-tag"> (New)</span>}
                  <br />
                  <small>{f.pack && !selected ? `${live.find((p) => p.id === f.pack)?.name ?? ""} pack` : f.mood}</small>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="group">
        <h3 id="filter-label">Photo look</h3>
        <div className="chips" role="radiogroup" aria-labelledby="filter-label">
          {FILTERS.map((f) => (
            <label key={f.id} className="chip">
              <input type="radio" name="filter" value={f.id} checked={settings.filter === f.id} onChange={() => onChange({ filter: f.id })} />
              <span>
                {f.name}
                {f.pro && !isPro && <em className="chip-pro">Pro</em>}
              </span>
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
