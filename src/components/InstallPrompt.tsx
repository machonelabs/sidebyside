"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { celebrate, haptic } from "@/lib/client/feel";
import { installNow, isHandheld, mayOffer, onOfferInstall, rememberDismissal, useInstallWay } from "@/lib/client/install";
import { Icon } from "./Icon";
import { useToast } from "./Providers";

const DELAY_MS = 30_000;

function ShareGlyph() {
  return (
    <svg className="install-share" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label="Share">
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" strokeLinecap="round" />
    </svg>
  );
}

/** A small card on phones and tablets inviting people to keep the booth on their home screen. */
export function InstallPrompt() {
  const way = useInstallWay();
  const pathname = usePathname();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const hidden = pathname.startsWith("/admin");

  useEffect(() => {
    if (!way || hidden) return;
    const show = (force: boolean) => {
      if (force || (isHandheld() && mayOffer())) setOpen(true);
    };
    const timer = window.setTimeout(() => show(false), DELAY_MS);
    const off = onOfferInstall(show);
    return () => {
      window.clearTimeout(timer);
      off();
    };
  }, [way, hidden]);

  if (!open || !way || hidden) return null;

  const dismiss = () => {
    rememberDismissal();
    setOpen(false);
  };

  async function install() {
    haptic("tap");
    const yes = await installNow();
    setOpen(false);
    if (yes) {
      haptic("success");
      void celebrate(null);
      toast("Side by Side Booth is on your home screen.", "success");
    }
  }

  return (
    <aside className="install-card" role="dialog" aria-labelledby="install-title" aria-describedby="install-body">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="install-icon" src="/pwa-icon/192" alt="" width={44} height={44} />
      <div className="install-text">
        <h2 id="install-title">Keep the booth on your home screen</h2>
        {way === "native" ? (
          <p id="install-body">Opens full screen, in one tap, and works offline.</p>
        ) : (
          <p id="install-body">
            Tap <ShareGlyph /> Share (or <strong>•••</strong> then Share), then <strong>Add to Home Screen</strong>.
          </p>
        )}
        <div className="install-actions">
          {way === "native" && (
            <button type="button" className="btn btn-primary btn-small" onClick={install}>
              <Icon name="download" size={16} />
              Install
            </button>
          )}
          <button type="button" className="btn btn-small" onClick={dismiss}>
            {way === "native" ? "Not now" : "Got it"}
          </button>
        </div>
      </div>
      <button type="button" className="icon-btn install-close" onClick={dismiss} aria-label="Close">
        <Icon name="close" size={18} />
      </button>
    </aside>
  );
}
