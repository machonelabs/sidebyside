"use client";

import { useAccount } from "./Account";
import Link from "next/link";
import { useEffect, useState } from "react";
import { errorText } from "@/lib/client/request";
import { useModalDialog } from "@/hooks/useModalDialog";
import { FRAMES } from "@/lib/frames";
import { LAYOUTS } from "@/lib/layouts";
import { PRO_PRICE } from "@/lib/pricing";
import { startCheckout } from "@/lib/client/api";
import { track } from "@/lib/client/usage";
import { PriceTag } from "./PriceTag";

interface Props {
  open: boolean;
  onClose: () => void;
  reason?: string;
  /** The person's own strip rendered without the watermark: "this is yours with Pro". */
  preview?: string | null;
  children?: React.ReactNode;
}

const proLayouts = LAYOUTS.filter((l) => l.pro).length;
const proFrames = FRAMES.filter((f) => f.pro).length;

export function ProDialog({ open, onClose, reason, preview, children }: Props) {
  const ref = useModalDialog(open);
  const [busy, setBusy] = useState(false);
  // Coming Back from Stripe restores this page from the browser cache with the button still "opening".
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => e.persisted && setBusy(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const [error, setError] = useState<string | null>(null);
  const account = useAccount();
  const needsSignIn = account.enabled && account.loaded && !account.signedIn;
  useEffect(() => {
    if (open) track("pro");
  }, [open]);

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      // Sign-in opened instead of checkout: the page stays, so the button must too.
      if ((await startCheckout()) === "signin") setBusy(false);
    } catch (e) {
      setError(errorText(e, "Checkout couldn't start."));
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="sheet pro-sheet" aria-labelledby="pro-title" onClose={onClose}>
      <div className="sheet-head">
        <h2 id="pro-title">Unlock Pro</h2>
        <button type="button" className="btn btn-small" onClick={onClose}>
          Not now
        </button>
      </div>
      <div className="sheet-body pro-sheet-body">
        {preview && (
          <figure className="pro-preview">
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered locally from their own strip */}
            <img src={preview} alt="Your strip as it will look with Pro" />
            <figcaption>Your strip, with Pro</figcaption>
          </figure>
        )}
        <div>
          {reason && <p className="note">{reason}</p>}
          {children}
          <PriceTag size="lg" />
          <ul className="ticks">
            <li>
              <strong>No credit line</strong> on downloads and prints
            </li>
            <li>
              <strong>+{proLayouts} layouts:</strong> arches, bubbles, film roll, contact sheet…
            </li>
            <li>
              <strong>+{proFrames} frames,</strong> including every monthly drop
            </li>
            <li>
              <strong>Every strip pack,</strong> including each new theme of the week
            </li>
            <li>
              <strong>Fonts, colours and words</strong> on your photos
            </li>
            <li>
              <strong>Shared booths:</strong> your partner gets Pro in booths with you
            </li>
          </ul>
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={buy} disabled={busy}>
              {busy ? "Opening checkout…" : needsSignIn ? `Sign in to unlock for ${PRO_PRICE}` : `Unlock for ${PRO_PRICE}`}
            </button>
            <Link href="/pro#restore" className="btn btn-quiet" onClick={onClose}>
              I already paid
            </Link>
          </div>
          <p className="muted" style={{ fontSize: "0.85rem", marginTop: "1rem" }}>
            One payment, no subscription. Pro is saved to your account. Checkout by Stripe; we never see your card.
          </p>
        </div>
      </div>
    </dialog>
  );
}
