"use client";

import { useRef } from "react";
import { POSE_PHOTOS } from "@/content/posePhotos";

/** Where the pose photo sits over the camera: offsets are % of the view, scale 1 fills it. */
export interface OverlayFit {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  flip: boolean;
}

export const DEFAULT_FIT: OverlayFit = { x: 0, y: 0, scale: 1, opacity: 0.45, flip: false };
export const MIN_SCALE = 0.4;
export const MAX_SCALE = 3;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const clampFit = (f: OverlayFit): OverlayFit => ({
  ...f,
  scale: clamp(f.scale, MIN_SCALE, MAX_SCALE),
  x: clamp(f.x, -100, 100),
  y: clamp(f.y, -100, 100),
  opacity: clamp(f.opacity, 0.1, 0.9),
});

/**
 * The pose's real photo, faded over the camera preview so you can copy it.
 * Drag to move it, pinch or scroll to resize. It's only on screen: photos are taken from the camera alone.
 */
export function PoseOverlay({
  poseId,
  fit,
  onFit,
  adjustable,
}: {
  poseId: string;
  fit: OverlayFit;
  onFit: (f: OverlayFit) => void;
  adjustable: boolean;
}) {
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ fit: OverlayFit; dist: number; mid: { x: number; y: number } } | null>(null);
  const photo = POSE_PHOTOS[poseId];
  if (!photo) return null;

  const centre = () => {
    const pts = [...pointers.current.values()];
    const mid = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
    const dist = pts.length > 1 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
    return { mid, dist };
  };
  // A new finger restarts the gesture from the current fit, so moving and pinching blend smoothly.
  const restart = () => {
    start.current = pointers.current.size ? { fit, ...centre() } : null;
  };

  return (
    <div className="pose-overlay">
      {/* eslint-disable-next-line @next/next/no-img-element -- static file in /public, already sized */}
      <img
        src={`/photos/poses/${poseId}.jpg`}
        alt=""
        draggable={false}
        style={{
          opacity: fit.opacity,
          transform: `translate(${fit.x}%, ${fit.y}%) scale(${fit.scale}) scaleX(${fit.flip ? -1 : 1})`,
        }}
      />
      {adjustable && (
        <div
          className="pose-overlay-handle"
          data-no-swipe
          aria-hidden="true"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            restart();
          }}
          onPointerMove={(e) => {
            if (!pointers.current.has(e.pointerId) || !start.current) return;
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            const box = e.currentTarget.getBoundingClientRect();
            const s = start.current;
            const now = centre();
            const scale = s.dist && now.dist ? s.fit.scale * (now.dist / s.dist) : s.fit.scale;
            onFit(
              clampFit({
                ...s.fit,
                scale,
                x: s.fit.x + ((now.mid.x - s.mid.x) / box.width) * 100,
                y: s.fit.y + ((now.mid.y - s.mid.y) / box.height) * 100,
              }),
            );
          }}
          onPointerUp={(e) => {
            pointers.current.delete(e.pointerId);
            restart();
          }}
          onPointerCancel={(e) => {
            pointers.current.delete(e.pointerId);
            restart();
          }}
          onWheel={(e) => onFit(clampFit({ ...fit, scale: fit.scale * (e.deltaY < 0 ? 1.06 : 1 / 1.06) }))}
        />
      )}
    </div>
  );
}

/** Sliders and buttons for the overlay, shown in the camera's pose panel. */
export function PoseOverlayTools({ fit, onFit }: { fit: OverlayFit; onFit: (f: OverlayFit) => void }) {
  return (
    <div className="pose-overlay-tools">
      <label className="range-field">
        <span>Size</span>
        <input
          type="range"
          min={MIN_SCALE * 100}
          max={MAX_SCALE * 100}
          step={5}
          value={Math.round(fit.scale * 100)}
          onChange={(e) => onFit(clampFit({ ...fit, scale: Number(e.target.value) / 100 }))}
          aria-label="Pose photo size"
        />
      </label>
      <label className="range-field">
        <span>Fade</span>
        <input
          type="range"
          min={10}
          max={90}
          step={5}
          value={Math.round(fit.opacity * 100)}
          onChange={(e) => onFit(clampFit({ ...fit, opacity: Number(e.target.value) / 100 }))}
          aria-label="Pose photo visibility"
        />
      </label>
      <button type="button" className={`btn-link${fit.flip ? " on" : ""}`} aria-pressed={fit.flip} onClick={() => onFit({ ...fit, flip: !fit.flip })}>
        Flip
      </button>
      <button type="button" className="btn-link" onClick={() => onFit({ ...DEFAULT_FIT, opacity: fit.opacity })}>
        Reset
      </button>
    </div>
  );
}
