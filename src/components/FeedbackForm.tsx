"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useAccount } from "./Account";
import { feedbackApi } from "@/lib/client/api";
import { celebrate, haptic } from "@/lib/client/feel";
import { errorText } from "@/lib/client/request";
import { storage } from "@/lib/client/storage";
import { STAR_WORDS, topicsFor } from "@/lib/feedbackTopics";

const RATED_KEY = "sbs-rated";
const EMAIL_KEY = "sbs-feedback-email";
export const RATED_EVENT = "sbs:rated";

/** True once this device has sent a rating, so we stop asking for one. */
export const hasRated = () => storage.read(RATED_KEY) === "1";

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
const starName = (n: number) => `${n} star${n > 1 ? "s" : ""}, ${STAR_WORDS[n - 1]}`;

type Step = "rate" | "details" | "sending" | "thanks";

interface Props {
  variant: "panel" | "page";
  /** A rating picked elsewhere, like after saving a strip: starts on the second step. */
  initialRating?: number;
  nudge?: boolean;
  onClose?: () => void;
  onSent?: () => void;
}

/** Two short steps: tap a star, then optionally say why. Shared by the docked panel and the /feedback page. */
export function FeedbackForm({ variant, initialRating = 0, nudge, onClose, onSent }: Props) {
  const pathname = usePathname();
  const account = useAccount();
  const [step, setStep] = useState<Step>(initialRating ? "details" : "rate");
  const [rating, setRating] = useState(initialRating);
  const [hover, setHover] = useState(0);
  const [topics, setTopics] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [saved] = useState(() => storage.read(EMAIL_KEY) ?? "");
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const known = looksLikeEmail(saved) ? saved : (account.email ?? "");
  const email = draft ?? known;
  const editEmail = draft !== null || !looksLikeEmail(known);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const checkRef = useRef<HTMLSpanElement>(null);
  const advance = useRef<number | undefined>(undefined);
  const focusOnStep = useRef(variant === "panel");
  const ids = useId();

  useEffect(() => {
    if (focusOnStep.current) headingRef.current?.focus();
    focusOnStep.current = true;
  }, [step]);

  useEffect(() => () => window.clearTimeout(advance.current), []);

  const shown = hover || rating;
  const happy = rating >= 4;

  function pick(n: number) {
    haptic("select");
    if (n >= 4 !== rating >= 4) setTopics([]);
    setRating(n);
    setError(null);
    if (step !== "rate") return;
    window.clearTimeout(advance.current);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    advance.current = window.setTimeout(() => setStep("details"), reduced ? 0 : 320);
  }

  function toggle(id: string) {
    haptic("tap");
    setTopics((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!looksLikeEmail(email)) {
      setDraft(email);
      setError(email.trim() ? "That email doesn't look right." : "Add your email so we can reply.");
      requestAnimationFrame(() => emailRef.current?.focus());
      return;
    }
    setStep("sending");
    setError(null);
    try {
      await feedbackApi.send({ rating, message, email: email.trim(), topics, page: pathname || "/", website: "" });
      storage.write(RATED_KEY, "1");
      storage.write(EMAIL_KEY, email.trim());
      window.dispatchEvent(new Event(RATED_EVENT));
      haptic("success");
      setStep("thanks");
      if (happy) requestAnimationFrame(() => void celebrate(checkRef.current));
      onSent?.();
    } catch (err) {
      setError(errorText(err, "Couldn't send. Try again."));
      setStep("details");
    }
  }

  function back() {
    setRating(0);
    setHover(0);
    setTopics([]);
    setError(null);
    setStep("rate");
  }

  function reset() {
    back();
    setMessage("");
  }

  const close = onClose && (
    <button type="button" className="fb-close" onClick={onClose} aria-label="Close feedback">
      ×
    </button>
  );

  if (step === "thanks")
    return (
      <div className={`fb fb-${variant} fb-step`} role="status">
        <div className="fb-head">
          <span ref={checkRef} className="fb-check" aria-hidden="true">
            ✓
          </span>
          {close}
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="fb-title">
          {happy ? "Thank you! That made our day." : "Thanks for telling us."}
        </h2>
        <p className="fb-sub">
          {happy ? "A real person reads every note." : `A real person reads every note, and we'll reply to ${email.trim()} if we need more.`}
        </p>
        {variant === "page" && (
          <div className="fb-actions">
            <Link href="/booth" className="btn btn-primary">
              Back to the booth
            </Link>
            <button type="button" className="btn" onClick={reset}>
              Send another
            </button>
          </div>
        )}
      </div>
    );

  if (step === "rate")
    return (
      <div className={`fb fb-${variant} fb-step`}>
        <div className="fb-head">
          <h2 ref={headingRef} tabIndex={-1} className="fb-title" id={`${ids}-q`}>
            {nudge ? "How did your strip turn out?" : "How's Side by Side Booth for you?"}
          </h2>
          {close}
        </div>
        <div className="fb-stars" role="group" aria-labelledby={`${ids}-q`} onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={`fb-star${n <= shown ? " on" : ""}${n === rating ? " picked" : ""}`}
              aria-label={starName(n)}
              aria-pressed={rating === n}
              onMouseEnter={() => setHover(n)}
              onFocus={() => setHover(n)}
              onBlur={() => setHover(0)}
              onClick={() => pick(n)}
            >
              ★
            </button>
          ))}
        </div>
        <p className={`fb-word${shown ? " is-set" : ""}`} aria-hidden="true">
          {shown ? STAR_WORDS[shown - 1] : "Tap a star"}
        </p>
      </div>
    );

  const options = topicsFor(rating);
  const sending = step === "sending";

  return (
    <form className={`fb fb-${variant} fb-step`} onSubmit={send} noValidate>
      <div className="fb-head">
        <div className="fb-mini" role="group" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={`fb-star${n <= shown ? " on" : ""}`}
              aria-label={starName(n)}
              aria-pressed={rating === n}
              onMouseEnter={() => setHover(n)}
              onClick={() => pick(n)}
            >
              ★
            </button>
          ))}
          <span className="fb-mini-word" aria-hidden="true">
            {STAR_WORDS[shown - 1]}
          </span>
        </div>
        {close}
      </div>

      <h2 ref={headingRef} tabIndex={-1} className="fb-title" id={`${ids}-t`}>
        {happy ? "Nice! What did you like?" : rating === 3 ? "What would make it better?" : "Sorry about that. What went wrong?"}
      </h2>
      <div className="fb-topics" role="group" aria-labelledby={`${ids}-t`}>
        {options.map((t) => (
          <button key={t.id} type="button" className="fb-topic" aria-pressed={topics.includes(t.id)} onClick={() => toggle(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <label className="visually-hidden" htmlFor={`${ids}-m`}>
        Anything else
      </label>
      <textarea
        id={`${ids}-m`}
        rows={variant === "page" ? 4 : 3}
        maxLength={2000}
        placeholder={happy ? "Anything else? (optional)" : "What happened? Details help us fix it faster. (optional)"}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />

      {editEmail ? (
        <div className="fb-email">
          <label htmlFor={`${ids}-e`}>Your email</label>
          <input
            ref={emailRef}
            id={`${ids}-e`}
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setDraft(e.target.value)}
            aria-describedby={`${ids}-eh`}
            aria-invalid={Boolean(error) && !looksLikeEmail(email)}
          />
          <span id={`${ids}-eh`} className="fb-hint">
            Only used to reply to you. No mailing lists.
          </span>
        </div>
      ) : (
        <p className="fb-replyto">
          We&apos;ll reply to <strong>{email}</strong>
          <button
            type="button"
            className="btn-link fb-change"
            onClick={() => {
              setDraft(email);
              requestAnimationFrame(() => emailRef.current?.focus());
            }}
          >
            Change
          </button>
        </p>
      )}

      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <div className="fb-actions">
        <button type="button" className="btn btn-ghost btn-small" onClick={back} disabled={sending}>
          Back
        </button>
        <button type="submit" className="btn btn-primary btn-small" disabled={sending}>
          {sending ? "Sending…" : "Send feedback"}
        </button>
      </div>
    </form>
  );
}
