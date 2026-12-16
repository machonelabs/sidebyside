"use client";

import { celebrate } from "@/lib/client/feel";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { SessionGalleryView } from "@/lib/api-types";
import type { Role } from "@/lib/layouts";
import { manageLink, saveReceipt } from "@/lib/receipts";
import { useCopy } from "@/hooks/useCopy";
import { useToast } from "../Providers";
import { galleryApi, sessionApi } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { loadBooth, saveBooth } from "./boothStore";
import { canvasToBlob, renderStripCanvas } from "./exportStrip";
import type { BoothState } from "./state";

interface Remote {
  id: string;
  token: string;
  role: Role;
  gallery: SessionGalleryView | null;
  refresh: () => void;
}

/** Gallery strips are uploaded at a gentler resolution than prints. */
const GALLERY_PPI = 160;

async function stripJpeg(state: BoothState, watermark: boolean) {
  return canvasToBlob(await renderStripCanvas(state, { ppi: GALLERY_PPI, watermark }), "image/jpeg", 0.86);
}

function Receipt({ entryId, token }: { entryId: string; token: string }) {
  const copy = useCopy();
  const link = manageLink(window.location.origin, entryId, token);
  return (
    <div className="note" style={{ display: "grid", gap: "0.5rem" }}>
      <p>
        <strong>Sent for review.</strong> A moderator checks every strip before it appears. We&apos;ve saved a private link on this device so you can take it
        down any time from <Link href="/gallery/mine">My gallery strips</Link>.
      </p>
      <button type="button" className="btn btn-small" onClick={() => copy(link, "Private link copied. Keep it somewhere safe.")}>
        Copy my private take-down link
      </button>
    </div>
  );
}

export function GalleryOptIn({ state, remote, complete, watermark }: { state: BoothState; remote: Remote | null; complete: boolean; watermark: boolean }) {
  const toast = useToast();
  const [agree, setAgree] = useState(false);
  const [understand, setUnderstand] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<{ entryId: string; token: string } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const g = remote?.gallery ?? null;
  const myConsent = remote && g ? g.consent[remote.role] : false;
  const theyAsked = Boolean(remote && g && g.status === "awaiting" && !myConsent);

  // In a shared booth, show the other person exactly which strip they're being asked about.
  useEffect(() => {
    if (!remote || !theyAsked) return;
    let url: string | null = null;
    let cancelled = false;
    sessionApi
      .galleryPreview(remote.id, remote.token)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [remote, theyAsked]);

  async function submit() {
    setBusy(true);
    try {
      const jpeg = await stripJpeg(state, watermark);
      const r = remote ? await sessionApi.gallerySubmit(remote.id, remote.token, jpeg) : await galleryApi.submit(jpeg, state.settings.caption);
      saveReceipt({ entryId: r.entryId, manageToken: r.manageToken });
      if (remote) {
        const stored = loadBooth(remote.id);
        if (stored) saveBooth(remote.id, { ...stored, galleryToken: r.manageToken });
        remote.refresh();
      }
      setReceipt({ entryId: r.entryId, token: r.manageToken });
      toast(remote ? "Offered to the gallery. Your partner will be asked too." : "Sent for review.", "success");
      void celebrate(null);
    } catch (e) {
      toast(errorText(e, "Couldn't send it. Try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  async function consent(yes: boolean) {
    if (!remote) return;
    setBusy(true);
    try {
      if (yes) {
        const r = await sessionApi.galleryConsent(remote.id, remote.token);
        saveReceipt({ entryId: r.entryId, manageToken: r.manageToken });
        setReceipt({ entryId: r.entryId, token: r.manageToken });
        toast(r.status === "pending" ? "Thanks! It's with a moderator now." : "Your yes is saved.", "success");
      } else {
        await sessionApi.galleryDecline(remote.id, remote.token);
        toast("Okay. The strip won't be shared, and its copy was deleted.");
      }
      remote.refresh();
    } catch (e) {
      toast(errorText(e, "Something went wrong."), "error");
    } finally {
      setBusy(false);
    }
  }

  if (receipt) return <Receipt entryId={receipt.entryId} token={receipt.token} />;

  if (remote && g) {
    if (theyAsked) {
      return (
        <div className="note" style={{ display: "grid", gap: "0.75rem" }}>
          <p>
            <strong>Your booth partner would like to add this strip to the public gallery.</strong> It only goes up if you say yes too, and a moderator reviews
            it first. You can take it down later.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && <img src={preview} alt="The strip you're being asked to share" style={{ maxHeight: 260, width: "auto", margin: "0 auto" }} />}
          <div className="btn-row">
            <button type="button" className="btn btn-primary btn-small" onClick={() => consent(true)} disabled={busy}>
              Yes, share it
            </button>
            <button type="button" className="btn btn-small" onClick={() => consent(false)} disabled={busy}>
              No thanks
            </button>
          </div>
        </div>
      );
    }
    const label =
      g.status === "awaiting"
        ? "Waiting for the other person to agree."
        : g.status === "pending"
          ? "Both of you agreed. Waiting for a moderator."
          : "It's in the gallery!";
    return (
      <div className="note" style={{ display: "grid", gap: "0.6rem" }}>
        <p>
          <strong>Gallery:</strong> {label}
        </p>
        <button type="button" className="btn btn-small" onClick={() => consent(false)} disabled={busy}>
          Take it back
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <p className="muted" style={{ margin: 0 }}>
        Proud of this one? You can offer it to the public gallery. It&apos;s completely optional.
      </p>
      <label className="check">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>
          {remote
            ? "I'm happy for this strip to be public. (Your booth partner will be asked too, and nothing goes up without their yes.)"
            : "Everyone in this strip is happy for it to be shown publicly."}
        </span>
      </label>
      <label className="check">
        <input type="checkbox" checked={understand} onChange={(e) => setUnderstand(e.target.checked)} />
        <span>I understand a Side by Side Booth moderator will look at it before it appears, and that I can take it down whenever I like.</span>
      </label>
      <button type="button" className="btn btn-small" onClick={submit} disabled={!agree || !understand || busy || !complete}>
        {busy ? "Sending…" : "Offer to the gallery"}
      </button>
      {!complete && <p className="status">Fill every square first.</p>}
    </div>
  );
}
