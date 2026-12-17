"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { samplePhotoUrl, SAMPLE_STRIPS } from "@/content/sampleStrips";
import type { FrameTheme } from "@/lib/frames";
import { getLayout, type LayoutDef } from "@/lib/layouts";
import { PACK_PRICE, PACKS, packFrames, packLayouts, type StripPack } from "@/lib/packs";
import { normalizeSettings } from "@/lib/settings";
import { adminApi } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { useToast } from "./Providers";
import { SkeletonList } from "./Skeleton";
import { StripViewer } from "./StripViewer";

type Status = "pending" | "live" | "hidden";

const STATUS_LABEL: Record<Status, string> = { pending: "Waiting for approval", live: "Live", hidden: "Hidden" };

/** A pack frame on a real sample strip (the pack's own layout when it has one), drawn by the booth's renderer. */
async function renderPackStrip(frame: FrameTheme, layout: LayoutDef, caption: string, ppi: number): Promise<HTMLCanvasElement> {
  const { renderStripCanvas } = await import("./booth/exportStrip");
  const sample = SAMPLE_STRIPS.find((s) => s.photos.length >= 4) ?? SAMPLE_STRIPS[0];
  return renderStripCanvas(
    {
      layoutId: layout.id,
      settings: normalizeSettings({ frameId: frame.id, filter: frame.suggestedFilter, caption }, layout),
      slots: layout.cells.map((_, i) => {
        const p = sample.photos[i % sample.photos.length];
        return { url: samplePhotoUrl(p), crop: { x: p.focus?.x ?? 0.5, y: p.focus?.y ?? 0.5, zoom: 1 } };
      }),
    },
    { ppi, watermark: false, date: new Date() },
  );
}

interface Shown {
  src: string;
  alt: string;
  caption: string;
}

/** Small preview; clicking it opens the strip full size. */
function PackPreview({ frame, layout, caption, onOpen }: { frame: FrameTheme; layout: LayoutDef; caption: string; onOpen: (shown: Shown) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    let cancelled = false;
    renderPackStrip(frame, layout, caption, 60)
      .then((canvas) => {
        const el = ref.current;
        if (cancelled || !el) return;
        el.width = canvas.width;
        el.height = canvas.height;
        el.getContext("2d")?.drawImage(canvas, 0, 0);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [frame, layout, caption]);

  async function open() {
    if (opening) return;
    setOpening(true);
    try {
      const canvas = await renderPackStrip(frame, layout, caption, 200);
      onOpen({ src: canvas.toDataURL("image/jpeg", 0.9), alt: `${frame.name} frame, ${layout.name} layout`, caption: `${frame.name}: ${frame.mood}` });
    } finally {
      setOpening(false);
    }
  }

  return (
    <button type="button" className="admin-pack-preview" onClick={() => void open()} aria-label={`Preview the ${frame.name} frame full size`} title={`${frame.name}: ${frame.mood}. Click to see it full size.`}>
      <canvas ref={ref} aria-hidden="true" />
      <span>{opening ? "Opening…" : frame.name}</span>
    </button>
  );
}

function PackCard({ pack, status, sold, onSet, onOpen }: { pack: StripPack; status: Status; sold: number; onSet: (s: Status) => void; onOpen: (shown: Shown) => void }) {
  const layouts = packLayouts(pack.id);
  const layout = layouts[0] ?? getLayout("classic-strip");
  return (
    <article className="admin-pack">
      <div className="admin-pack-head">
        <div>
          <h3>{pack.name}</h3>
          <p className="muted" style={{ margin: "0.15rem 0 0", fontSize: "0.88rem" }}>
            {pack.price === "free" ? "Free for everyone" : `${PACK_PRICE.label}, or included with Pro`}
            {pack.price === "paid" ? ` · ${sold} sold` : ""}
          </p>
        </div>
        <span className={`admin-pack-status ${status}`}>{STATUS_LABEL[status]}</span>
      </div>
      <p style={{ margin: 0, fontSize: "0.9rem" }}>{pack.tagline}</p>
      <p className="muted" style={{ margin: 0, fontSize: "0.82rem" }}>
        Why this week: {pack.topic} Click a strip to see it full size.
      </p>
      <div className="admin-pack-previews">
        {packFrames(pack.id).map((f) => (
          <PackPreview key={f.id} frame={f} layout={layout} caption={pack.caption ?? ""} onOpen={onOpen} />
        ))}
      </div>
      <p className="muted" style={{ margin: 0, fontSize: "0.82rem" }}>
        {packFrames(pack.id).length} frames{layouts.length ? ` + ${layouts.map((l) => `the ${l.name} layout`).join(", ")}` : ""}
        {packFrames(pack.id).some((f) => f.animation) ? ". Frames with art animate on screen in the booth (embers, pulse, scanline); prints stay still." : ""}
      </p>
      <div className="admin-pack-actions">
        {status !== "live" && (
          <button type="button" className="btn btn-small btn-primary" onClick={() => onSet("live")}>
            Approve and put live
          </button>
        )}
        {status === "live" && (
          <button type="button" className="btn btn-small" onClick={() => onSet("hidden")}>
            Hide from the booth
          </button>
        )}
        {status === "hidden" && (
          <button type="button" className="btn btn-small btn-quiet" onClick={() => onSet("pending")}>
            Back to waiting
          </button>
        )}
      </div>
    </article>
  );
}

/**
 * Strip packs: each week's themed packs, waiting for approval until an admin puts them live.
 * Hiding a pack takes it out of the booth; people who bought it keep it, and can use it again if it comes back.
 */
export function AdminPacks() {
  const [data, setData] = useState<{ status: Record<string, Status>; sold: Record<string, number> } | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      setData(await adminApi.packs());
    } catch (e) {
      toast(errorText(e, "The packs couldn't load."), "error");
    }
  }, [toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function set(pack: StripPack, status: Status) {
    try {
      await adminApi.setPack(pack.id, status);
      setData((d) => (d ? { ...d, status: { ...d.status, [pack.id]: status } } : d));
      toast(status === "live" ? `${pack.name} is live in the booth.` : status === "hidden" ? `${pack.name} is hidden.` : `${pack.name} is waiting again.`, "success");
    } catch (e) {
      toast(errorText(e, "That didn't work."), "error");
    }
  }

  if (!data) return <SkeletonList rows={3} label="Loading packs…" />;
  const weeks = [...new Set(PACKS.map((p) => p.week))].sort((a, b) => b.localeCompare(a));
  const waiting = PACKS.filter((p) => (data.status[p.id] ?? "pending") === "pending").length;

  return (
    <div>
      <p className="muted" style={{ marginTop: 0 }}>
        Each week brings packs built around what&apos;s popular. A pack shows in the booth only after you approve it. Free packs are for everyone; paid packs
        cost {PACK_PRICE.label} each and come with Pro. {waiting > 0 ? `${waiting} waiting for approval.` : "Nothing waiting."}
      </p>
      {weeks.map((week) => (
        <section key={week}>
          <h2 className="admin-packs-week">
            Week of {new Date(`${week}T12:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}
          </h2>
          <div className="admin-packs">
            {PACKS.filter((p) => p.week === week).map((p) => (
              <PackCard key={p.id} pack={p} status={data.status[p.id] ?? "pending"} sold={data.sold[p.id] ?? 0} onSet={(s) => void set(p, s)} onOpen={setShown} />
            ))}
          </div>
        </section>
      ))}
      <StripViewer open={shown !== null} onClose={() => setShown(null)} src={shown?.src ?? null} alt={shown?.alt ?? ""} caption={shown?.caption} />
    </div>
  );
}
