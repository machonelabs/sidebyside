"use client";

import { useEffect, useRef, useState } from "react";
import { samplePhotoUrl, type SampleStrip } from "@/content/sampleStrips";
import type { FilterId } from "@/lib/filters";
import { getLayout } from "@/lib/layouts";
import { normalizeSettings } from "@/lib/settings";

const SAMPLE_PPI = 180;

export interface SampleLook {
  frameId?: string;
  filter?: FilterId;
  /** The "made with Side by Side Booth" line that free strips carry. */
  watermark?: boolean;
}

async function renderSample(sample: SampleStrip, look: SampleLook): Promise<string> {
  const { canvasToBlob, renderStripCanvas } = await import("./booth/exportStrip");
  const layout = getLayout(sample.layoutId);
  const canvas = await renderStripCanvas(
    {
      layoutId: layout.id,
      settings: normalizeSettings({ frameId: look.frameId ?? sample.frameId, filter: look.filter ?? sample.filter, caption: sample.caption }, layout),
      slots: layout.cells.map((_, i) => {
        const p = sample.photos[i];
        return p ? { url: samplePhotoUrl(p), crop: { x: p.focus?.x ?? 0.5, y: p.focus?.y ?? 0.5, zoom: 1 } } : null;
      }),
    },
    { ppi: SAMPLE_PPI, watermark: Boolean(look.watermark), date: new Date(`${sample.date}T12:00:00`) },
  );
  return URL.createObjectURL(await canvasToBlob(canvas, "image/jpeg", 0.88));
}

/** Draws a sample strip with the booth's own renderer once it scrolls near the screen. */
export function useSampleImage<T extends HTMLElement = HTMLButtonElement>(sample: SampleStrip, look: SampleLook = {}) {
  const ref = useRef<T>(null);
  const [src, setSrc] = useState<string | null>(null);
  const { frameId, filter, watermark } = look;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let url: string | null = null;
    let cancelled = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        renderSample(sample, { frameId, filter, watermark })
          .then((u) => {
            url = u;
            if (!cancelled) setSrc(u);
          })
          .catch(() => undefined);
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [sample, frameId, filter, watermark]);
  return { ref, src };
}
