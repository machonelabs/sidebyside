"use client";

import { useRef } from "react";
import { POSE_PHOTOS } from "@/content/posePhotos";
import { Icon } from "../Icon";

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

/** Small line icons for the bar that the shared icon set doesn't have. */
const FadeIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" />
  </svg>
);
const TimerIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M12 13.5V9.5M9.5 2.75h5M18.5 6.5l1.25-1.25" />
  </svg>
);

/**
 * One thin row across the top of the camera: the pose name, size and fade sliders,
 * flip, reset, the timer and hide. Every control is an icon with a tooltip.
 */
export function PoseBar({
  title,
  how,
  fit,
  onFit,
  seconds,
  onStart,
  canStart,
  onHide,
}: {
  title: string;
  how: string;
  fit: OverlayFit;
  onFit: (f: OverlayFit) => void;
  seconds: number;
  onStart: () => void;
  canStart: boolean;
  onHide: () => void;
}) {
  return (
    <div className="pose-bar" role="toolbar" aria-label={`Pose: ${title}`}>
      <span className="pose-bar-name tip" data-tip={`${how} Drag the photo to line it up; pinch or scroll to resize.`} tabIndex={0}>
        {title}
      </span>
      <label className="pose-bar-range tip" data-tip="Size">
        <Icon name="expand" size={16} />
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
      <label className="pose-bar-range tip" data-tip="Fade">
        <FadeIcon />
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
      <button
        type="button"
        className={`pose-bar-btn tip${fit.flip ? " on" : ""}`}
        data-tip="Flip photo"
        aria-label="Flip pose photo"
        aria-pressed={fit.flip}
        onClick={() => onFit({ ...fit, flip: !fit.flip })}
      >
        <Icon name="mirror" size={18} />
      </button>
      <button
        type="button"
        className="pose-bar-btn tip"
        data-tip="Reset size and position"
        aria-label="Reset pose photo size and position"
        onClick={() => onFit({ ...DEFAULT_FIT, opacity: fit.opacity })}
      >
        <Icon name="recenter" size={18} />
      </button>
      <button
        type="button"
        className="pose-bar-btn pose-bar-start tip"
        data-tip={`Take one photo after a ${seconds}s countdown`}
        aria-label={`Start ${seconds} second timer`}
        onClick={onStart}
        disabled={!canStart}
      >
        <TimerIcon />
        <span>{seconds}s</span>
      </button>
      <button type="button" className="pose-bar-btn tip" data-tip="Hide pose" aria-label="Hide pose photo" onClick={onHide}>
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
