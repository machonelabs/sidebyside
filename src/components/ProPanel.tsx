"use client";

import { useEffect, useState } from "react";
import { proApi, startCheckout } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { PRO_PRICE } from "@/lib/pricing";
import { useCopy } from "@/hooks/useCopy";
import { SignOutButton, useAccount } from "./Account";
import { usePro, useToast } from "./Providers";
import { QrCode } from "./QrCode";
import { SkeletonButton } from "./Skeleton";

export function BuyButton() {
  const { pro, loaded } = usePro();
  const account = useAccount();
  const needsSignIn = account.enabled && account.loaded && !account.signedIn;
  const [busy, setBusy] = useState(false);
  // Coming Back from Stripe restores this page from the browser cache with the button still "opening".
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => e.persisted && setBusy(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const [error, setError] = useState<string | null>(null);
  if (!loaded)
    return (
      <div className="buy-button">
        <SkeletonButton className="btn btn-primary" width={190} />
      </div>
    );
  if (pro) return <p className="note">Pro is already unlocked here. Thank you!</p>;
  return (
    <div className="buy-button">
      <button
        type="button"
        className="btn btn-primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            // Sign-in opened instead of checkout: the page stays, so the button must too.
            if ((await startCheckout()) === "signin") setBusy(false);
          } catch (e) {
            setError(errorText(e, "Checkout couldn't start."));
            setBusy(false);
          }
        }}
      >
        {busy ? "Opening secure checkout…" : needsSignIn ? `Sign in to unlock Pro for ${PRO_PRICE}` : `Unlock Pro for ${PRO_PRICE}`}
      </button>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function RestoreForm() {
  const { refresh } = usePro();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A restore QR opens /pro#code=..., so fill the code in for them (and tidy the address bar).
  useEffect(() => {
    const m = /code=([^&]+)/.exec(window.location.hash);
    if (m) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCode(decodeURIComponent(m[1]));
      history.replaceState(null, "", window.location.pathname + "#restore");
      document.getElementById("restore")?.scrollIntoView();
    }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await proApi.restore(code);
      await refresh();
      toast("Pro is unlocked here.", "success");
      setCode("");
    } catch (err) {
      setError(errorText(err, "That code didn't work."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="restore-code">Restore code</label>
        <input
          id="restore-code"
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="SBS-XXXX-XXXX-XXXX"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-describedby={error ? "restore-error" : "restore-hint"}
          aria-invalid={error ? true : undefined}
        />
        <span id="restore-hint" className="field-hint">
          You got it right after paying. It&apos;s also on the Pro page of any device that already has Pro.
        </span>
        {error && (
          <span id="restore-error" className="error-text" role="alert">
            {error}
          </span>
        )}
      </div>
      <button type="submit" className="btn" disabled={busy || code.trim().length < 8}>
        {busy ? "Checking…" : "Unlock Pro here"}
      </button>
    </form>
  );
}

export function MyCode() {
  const { pro, code, refresh } = usePro();
  const account = useAccount();
  const signedIn = account.enabled && account.loaded && account.signedIn;
  const toast = useToast();
  const copy = useCopy();
  const [removing, setRemoving] = useState(false);
  if (!pro || !code) return null;

  async function removeHere() {
    setRemoving(true);
    try {
      await proApi.forget();
      await refresh();
      toast("Pro is removed from this browser. Your code still works anywhere.");
    } catch (e) {
      toast(errorText(e, "Couldn't remove Pro. Try again."), "error");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section className="pro-code" aria-labelledby="pro-code-title">
      <h2 id="pro-code-title">Your restore code</h2>
      <div className="pro-code-row">
        <QrCode
          value={`${typeof window === "undefined" ? "" : window.location.origin}/pro#code=${encodeURIComponent(code)}`}
          size={112}
          label="QR code that unlocks Pro on your phone"
        />
        <div className="pro-code-text">
          <p className="mono pro-code-value">{code}</p>
          <p className="status">Scan it with your phone to unlock Pro there.</p>
        </div>
      </div>
      <p className="muted">
        Keep it somewhere safe as a backup. Pro follows your account, so signing in with your email is all you need on another device.
      </p>
      <div className="btn-row">
        <button type="button" className="btn btn-small" onClick={() => copy(code, "Code copied.")}>
          Copy code
        </button>
        {signedIn ? (
          <SignOutButton
            className="btn btn-small btn-quiet"
            before={() => proApi.forget().then(() => undefined)}
            after={async () => {
              await refresh();
              toast("Signed out. Pro is removed from this browser. Your code still works anywhere.");
            }}
          >
            Sign out and remove Pro from this browser
          </SignOutButton>
        ) : (
          <button type="button" className="btn btn-small btn-quiet" onClick={() => void removeHere()} disabled={removing}>
            {removing ? "Removing…" : "Remove Pro from this browser"}
          </button>
        )}
      </div>
      {signedIn && <p className="status">Pro is saved to your account, so it stays in this browser while you&apos;re signed in.</p>}
    </section>
  );
}
