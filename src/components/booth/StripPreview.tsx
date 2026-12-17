"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getFrame } from "@/lib/frames";
import { clamp, computePageGeometry } from "@/lib/geometry";
import { canEditSlot, getLayout, type Role } from "@/lib/layouts";
import { ensureFontsLoaded, readFontSet, renderStrip, type RenderPhoto } from "@/lib/render";
import { watermarkText } from "@/lib/watermark";
import { dateTextFor } from "./exportStrip";
import type { BoothState } from "./state";

interface Props {
  state: BoothState;
  role: Role | null;
  onSelect: (index: number) => void;
  onPan: (index: number, crop: { x: number; y: number }) => void;
  onDropFile: (index: number, file: File) => void;
  /** Show the free-tier credit line, exactly as it will print. */
  watermark: boolean;
  /** How far the preview is zoomed in, so the canvas can be drawn sharp enough for it. */
  zoom?: number;
}

/**
 * Live preview. The canvas is redrawn at the screen's real pixel density so it
 * stays crisp, and clickable squares sit on top for choosing, dragging and dropping.
 */
export function StripPreview({ state, role, onSelect, onPan, onDropFile, watermark, zoom = 1 }: Props) {
  const sharpness = Math.min(3, Math.ceil(zoom));
  const layout = getLayout(state.layoutId);
  const frame = getFrame(state.settings.frameId);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const images = useRef(new Map<string, HTMLImageElement>());
  const [cssWidth, setCssWidth] = useState(0);
  const [loadTick, setLoadTick] = useState(0);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const drag = useRef<{
    index: number;
    startX: number;
    startY: number;
    crop: { x: number; y: number };
    w: number;
    h: number;
    moved: boolean;
  } | null>(null);

  // Percent positions for the overlay buttons; independent of resolution.
  const geometry = useMemo(() => computePageGeometry(layout, 100), [layout]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setCssWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Decode any new photos, then trigger a redraw.
  useEffect(() => {
    let cancelled = false;
    const wanted = new Set(state.slots.filter(Boolean).map((s) => s!.url));
    for (const url of images.current.keys()) if (!wanted.has(url)) images.current.delete(url);
    for (const url of wanted) {
      if (images.current.has(url)) continue;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => !cancelled && setLoadTick((t) => t + 1);
      img.src = url;
      images.current.set(url, img);
    }
    return () => {
      cancelled = true;
    };
  }, [state.slots]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || cssWidth === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const ppi = (cssWidth * dpr * sharpness) / layout.widthIn;
    const g = computePageGeometry(layout, ppi);
    canvas.width = g.width;
    canvas.height = g.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const fonts = readFontSet();
    const photos: (RenderPhoto | null)[] = state.slots.map((s) => {
      if (!s) return null;
      const img = images.current.get(s.url);
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      return {
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        crop: s.crop,
      };
    });
    const draw = () =>
      renderStrip(ctx, {
        layout,
        frame,
        filter: state.settings.filter,
        caption: state.settings.caption || (state.slots.some(Boolean) ? "" : "your caption here"),
        dateText: dateTextFor(state.settings),
        text: state.settings.text,
        labels: state.settings.labels,
        watermark: watermark ? watermarkText() : null,
        photos,
        pixelsPerInch: ppi,
        fonts,
        showPlaceholders: true,
      });
    draw();
    // Redraw once web fonts are ready so the caption uses the right typeface.
    let alive = true;
    void ensureFontsLoaded(fonts).then(() => alive && draw());
    return () => {
      alive = false;
    };
  }, [cssWidth, sharpness, layout, frame, state.settings, state.slots, loadTick, watermark]);

  const aspect = layout.widthIn / layout.heightIn;
  const filled = state.slots.filter(Boolean).length;

  return (
    <div
      ref={wrapRef}
      className="strip-wrap"
      style={{
        width: `min(100%, calc(var(--strip-max-h) * ${aspect}))`,
        aspectRatio: `${layout.widthIn} / ${layout.heightIn}`,
      }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Preview of your ${layout.name.toLowerCase()} in the ${frame.name} frame. ${filled} of ${state.slots.length} squares filled.`}
      />
      {frame.animation && <div className={`frame-anim frame-anim-${frame.animation}`} aria-hidden="true" />}
      {geometry.slots.map((cell, i) => {
        // Round windows: the clickable area is the circle's square, not the whole cell.
        const d = Math.min(cell.w, cell.h);
        const r =
          layout.shape === "circle"
            ? {
                x: cell.x + (cell.w - d) / 2,
                y: cell.y + (cell.h - d) / 2,
                w: d,
                h: d,
              }
            : cell;
        const editable = canEditSlot(layout, i, role);
        const photo = state.slots[i];
        const theirs = role !== null && !editable;
        const label = `Square ${i + 1}${theirs ? ", the other person's" : ""}, ${photo ? "has a photo" : "empty"}`;
        return (
          <button
            key={i}
            type="button"
            className={`slot-btn${theirs ? " locked" : ""}${dragOver === i ? " dragover" : ""}${photo && editable && state.active === i ? " pannable" : ""}`}
            aria-pressed={state.active === i}
            data-no-pan={photo && editable && state.active === i ? "" : undefined}
            aria-label={label}
            style={{
              left: `${(r.x / geometry.width) * 100}%`,
              top: `${(r.y / geometry.height) * 100}%`,
              width: `${(r.w / geometry.width) * 100}%`,
              height: `${(r.h / geometry.height) * 100}%`,
              borderRadius: layout.shape === "circle" ? "50%" : layout.shape === "arch" ? "999px 999px 4px 4px" : layout.shape === "tv" ? "16% / 22%" : undefined,
            }}
            onClick={() => {
              if (drag.current?.moved) return;
              onSelect(i);
            }}
            onPointerDown={(e) => {
              if (!photo || !editable || state.active !== i) return;
              const rect = e.currentTarget.getBoundingClientRect();
              drag.current = {
                index: i,
                startX: e.clientX,
                startY: e.clientY,
                crop: { x: photo.crop.x, y: photo.crop.y },
                w: rect.width,
                h: rect.height,
                moved: false,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.index !== i) return;
              const dx = e.clientX - d.startX;
              const dy = e.clientY - d.startY;
              if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
              // Dragging the photo right reveals more of its left side.
              onPan(i, {
                x: clamp(d.crop.x - dx / d.w, 0, 1),
                y: clamp(d.crop.y - dy / d.h, 0, 1),
              });
            }}
            onPointerUp={() => {
              setTimeout(() => (drag.current = null), 0);
            }}
            onDragOver={(e) => {
              if (!editable) return;
              e.preventDefault();
              setDragOver(i);
            }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(null);
              const file = e.dataTransfer.files?.[0];
              if (file && editable) onDropFile(i, file);
            }}
          >
            {role !== null && <span className={`slot-tag${theirs ? " theirs" : ""}`}>{theirs ? "theirs" : "yours"}</span>}
            {photo?.uploading && <span className="slot-uploading">Sending…</span>}
          </button>
        );
      })}
    </div>
  );
}
