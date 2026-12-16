"use client";

import { haptic } from "@/lib/client/feel";
import { blurBackground, loadPortrait, startPortraitPreview } from "@/lib/client/portrait";
import { countdownTick, shutterSound, unlockSound } from "@/lib/client/sound";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useModalDialog } from "@/hooks/useModalDialog";
import { useSwipe } from "@/hooks/useSwipe";
import { FILTERS, filterCss, type FilterId } from "@/lib/filters";
import { captureVideoFrame, type PreparedPhoto } from "@/lib/image";
import { POSE_PHOTOS } from "@/content/posePhotos";
import { Icon } from "../Icon";
import { DEFAULT_FIT, PoseOverlay, PoseOverlayTools, type OverlayFit } from "./PoseOverlay";
import { useToast } from "../Providers";
import { isFreeGuide, POSE_GROUPS, POSE_SEQUENCES, POSES, randomPoses, type Pose } from "@/lib/poses";
import { poseGuideApi } from "@/lib/client/api";
import { ApiError, errorText } from "@/lib/client/request";

interface Props {
  open: boolean;
  targets: number[];
  onCapture: (index: number, photo: PreparedPhoto) => void | Promise<void>;
  onClose: () => void;
  filter: FilterId;
  onFilter?: (id: FilterId) => void;
  isPro: boolean;
  onNeedPro: (reason: string) => void;
  start?: CameraStart | null;
}

export interface CameraStart {
  poseId: string | null;
  storyId: string | null;
}

type Facing = "user" | "environment";
type ShootMode = "one" | "all";

const TIMERS = [0, 3, 5, 10];
/** With the countdown off, shots in a row still leave a moment to change pose. */
const GAP_WITHOUT_COUNTDOWN = 2;
const RING_TONES = [
  { id: "cool", name: "Cool", rgb: "226 236 255" },
  { id: "day", name: "Daylight", rgb: "255 255 255" },
  { id: "warm", name: "Warm", rgb: "255 228 190" },
] as const;
type RingTone = (typeof RING_TONES)[number]["id"];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cameraErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Camera access was blocked. Allow the camera in your browser's site settings, or upload photos instead.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "We couldn't find a camera on this device. You can upload photos instead.";
  if (name === "NotReadableError") return "Your camera is busy in another app. Close it there and try again.";
  return "The camera couldn't start. You can upload photos instead.";
}

export function CameraDialog({ open, targets, onCapture, onClose, filter, onFilter, isPro, onNeedPro, start }: Props) {
  const dialogRef = useModalDialog(open);
  const toast = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef(false);

  const [facing, setFacing] = useState<Facing>("user");
  const [mirror, setMirror] = useState(true);
  const [timer, setTimer] = useState(3);
  const [mode, setMode] = useState<ShootMode>("all");
  const [flash, setFlash] = useState(false);
  const [torch, setTorch] = useState(false);
  const [grid, setGrid] = useState(false);
  const [portrait, setPortrait] = useState<"off" | "loading" | "on">("off");
  const portraitRef = useRef<HTMLCanvasElement>(null);
  const [ring, setRing] = useState(false);
  const [ringTone, setRingTone] = useState<RingTone>("day");
  const [ringLevel, setRingLevel] = useState(100);
  const [prompts, setPrompts] = useState<"off" | "random" | string>("random");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [shutterKey, setShutterKey] = useState(0);
  const [screenFlash, setScreenFlash] = useState(false);
  const [shooting, setShooting] = useState(false);
  const [shot, setShot] = useState(0);
  const [total, setTotal] = useState(0);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [more, setMore] = useState(false);
  const [guidePose, setGuidePoseState] = useState<Pose | null>(null);
  const [fit, setFit] = useState<OverlayFit>(DEFAULT_FIT);
  /** Each new pose starts centred and full size; the fade they picked carries over. */
  const setGuidePose = (pose: Pose | null) => {
    setGuidePoseState(pose);
    setFit((f) => ({ ...DEFAULT_FIT, opacity: f.opacity }));
  };
  const [picker, setPicker] = useState(false);
  const [poseTipDismissed, setPoseTipDismissed] = useState(false);
  const [triesLeft, setTriesLeft] = useState<number | null>(null);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const unlockedRef = useRef(new Set<string>());
  const [modeHint, setModeHint] = useState<{
    text: string;
    key: number;
  } | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showModeHint = useCallback(
    (m: ShootMode, seconds: number) => {
      if (targets.length === 0) return;
      if (hintTimer.current) clearTimeout(hintTimer.current);
      const all = m === "all" && targets.length > 1;
      const text = all
        ? seconds
          ? `Takes all ${targets.length}, with a ${seconds}s countdown before each`
          : `Takes all ${targets.length}, ${GAP_WITHOUT_COUNTDOWN}s apart`
        : seconds
          ? `Takes one photo after a ${seconds}s countdown`
          : "Takes one photo right away";
      setModeHint({ text, key: Date.now() });
      hintTimer.current = setTimeout(() => setModeHint(null), 2200);
    },
    [targets.length],
  );

  useEffect(() => {
    if (!ready) return;
    // A reminder of the shooting mode each time the camera is ready.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    showModeHint(mode, timer);
    // Only when the camera becomes ready, not on every setting change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );

  const filtersRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    filtersRef.current?.querySelector(".filter-pill.on")?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: "smooth",
    });
  }, [open, filter]);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setError(null);
      setReady(false);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          window.isSecureContext
            ? "This browser can't use the camera. You can upload photos instead."
            : "The camera only works over a secure (https) connection.",
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: facing,
            width: { ideal: 3840 },
            height: { ideal: 2880 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        const caps = stream.getVideoTracks()[0]?.getCapabilities?.() as { torch?: boolean } | undefined;
        setTorch(Boolean(caps?.torch));
        const v = videoRef.current;
        if (v) {
          v.srcObject = stream;
          await v.play().catch(() => undefined);
          setReady(true);
        }
      } catch (err) {
        if (!cancelled) setError(cameraErrorMessage(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, facing]);

  useEffect(() => {
    if (!open) stop();
    return stop;
  }, [open, stop]);

  useEffect(() => {
    if (!open || !ready || portrait === "off") return;
    let stopPreview: (() => void) | null = null;
    let cancelled = false;
    loadPortrait()
      .then(({ video: segmenter }) => {
        const video = videoRef.current;
        const canvas = portraitRef.current;
        if (cancelled || !video || !canvas) return;
        stopPreview = startPortraitPreview(video, canvas, segmenter);
        setPortrait("on");
      })
      .catch(() => {
        if (cancelled) return;
        setPortrait("off");
        toast("Portrait mode couldn't start on this device.", "error");
      });
    return () => {
      cancelled = true;
      stopPreview?.();
    };
    // Restarts only when the camera or the on/off choice changes, not when loading finishes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ready, facing, portrait === "off"]);

  async function openPicker() {
    setPicker((p) => !p);
    setMore(false);
    setGuideError(null);
    if (isPro) return;
    try {
      const status = await poseGuideApi.status();
      setTriesLeft(status.pro ? null : status.remaining);
    } catch {
      setTriesLeft(null);
    }
  }

  async function chooseGuide(pose: Pose): Promise<boolean> {
    setGuideError(null);
    if (isPro || isFreeGuide(pose.id) || unlockedRef.current.has(pose.id)) {
      setGuidePose(pose);
      setPicker(false);
      return true;
    }
    setUnlocking(true);
    try {
      const status = await poseGuideApi.unlock(pose.id);
      unlockedRef.current.add(pose.id);
      setTriesLeft(status.remaining);
      setGuidePose(pose);
      setPicker(false);
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) setTriesLeft(0);
      setGuideError(errorText(err, "That didn't work. Try again."));
      return false;
    } finally {
      setUnlocking(false);
    }
  }

  const applyStart = useEffectEvent((s: CameraStart) => {
    if (s.storyId && POSE_SEQUENCES.some((seq) => seq.id === s.storyId)) setPrompts(s.storyId);
    const pose = POSES.find((p) => p.id === s.poseId);
    if (pose) void chooseGuide(pose).then((ok) => !ok && setPicker(true));
  });
  useEffect(() => {
    // Runs once per "Try it" link, which arrives from the URL after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open && start) applyStart(start);
  }, [open, start]);

  function poseList(n: number): string[] {
    if (guidePose) return Array.from({ length: n }, () => guidePose.title);
    if (prompts === "off") return [];
    if (prompts === "random") return randomPoses(n).map((p) => p.title);
    const seq = POSE_SEQUENCES.find((s) => s.id === prompts);
    return seq ? Array.from({ length: n }, (_, i) => seq.frames[i % 4]) : [];
  }

  async function setTorchOn(on: boolean) {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({
        advanced: [{ torch: on } as MediaTrackConstraintSet],
      });
    } catch {
      setTorch(false);
    }
  }

  async function takeOne(video: HTMLVideoElement): Promise<PreparedPhoto> {
    const mirrored = facing === "user" && mirror;
    const step = portrait === "on" ? blurBackground : undefined;
    if (flash && torch) {
      await setTorchOn(true);
      await wait(350);
      shutterSound();
      // A sensor still can reset the camera light, so the lit video frame is used here.
      const photo = await captureVideoFrame(video, { mirror: mirrored, step });
      void setTorchOn(false);
      return photo;
    }
    if (flash) {
      setScreenFlash(true);
      await wait(220);
      shutterSound();
      const photo = await captureVideoFrame(video, { mirror: mirrored, track: streamRef.current?.getVideoTracks()[0], step });
      setScreenFlash(false);
      return photo;
    }
    setShutterKey((k) => k + 1);
    haptic("shutter");
    shutterSound();
    return captureVideoFrame(video, { mirror: mirrored, track: streamRef.current?.getVideoTracks()[0], step });
  }

  /** `seconds` overrides the countdown, e.g. the pose panel's "Start timer" when the countdown is off. */
  async function shoot(seconds = timer) {
    const video = videoRef.current;
    if (!video || !ready || shooting) return;
    const queue = mode === "all" ? targets : targets.slice(0, 1);
    if (queue.length === 0) return;
    abortRef.current = false;
    unlockSound();
    setShooting(true);
    setTotal(queue.length);
    const poses = poseList(queue.length);
    try {
      for (let s = 0; s < queue.length; s++) {
        setShot(s + 1);
        setPrompt(poses[s] ?? null);
        setAnnounce(`Photo ${s + 1} of ${queue.length}${poses[s] ? `. Pose: ${poses[s]}` : ""}`);
        const countFrom = s === 0 || seconds ? seconds : GAP_WITHOUT_COUNTDOWN;
        for (let c = countFrom; c > 0; c--) {
          if (abortRef.current) return;
          setCount(c);
          haptic("select");
          countdownTick(c);
          await wait(1000);
        }
        if (abortRef.current) return;
        setCount(null);
        await onCapture(queue[s], await takeOne(video));
      }
      setAnnounce("All done!");
      toast(queue.length > 1 ? `${queue.length} photos added to your strip.` : "Photo added to your strip.", "success");
      await wait(500);
      onClose();
    } catch {
      setError("That shot didn't work. Try again.");
    } finally {
      setCount(null);
      setPrompt(null);
      setShooting(false);
      setShot(0);
      setScreenFlash(false);
    }
  }

  function cancel() {
    abortRef.current = true;
    setReady(false);
    onClose();
  }

  const left = targets.length;
  const filterSwipe = useSwipe((direction) => {
    if (!onFilter || shooting || (direction !== "left" && direction !== "right")) return;
    const i = FILTERS.findIndex((f) => f.id === filter);
    const next = FILTERS[(i + (direction === "left" ? 1 : -1) + FILTERS.length) % FILTERS.length];
    onFilter(next.id);
    setAnnounce(`Look: ${next.name}`);
  });

  return (
    <dialog
      ref={dialogRef}
      className="capture"
      aria-labelledby="capture-title"
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <div className={`capture-shell${screenFlash ? " lit" : ""}`}>
        <header className="capture-top">
          <button type="button" className="icon-btn" onClick={cancel} aria-label="Close camera">
            <Icon name="close" size={24} />
          </button>
          <h2 id="capture-title" className="capture-title">
            {shooting ? `Photo ${shot} of ${total}` : left ? `${left} square${left > 1 ? "s" : ""} to fill` : "Retake this square"}
          </h2>
          <div className="capture-tools">
            <button
              type="button"
              className={`icon-btn guide-btn${guidePose || picker ? " on" : ""}`}
              aria-pressed={picker}
              aria-controls="guide-picker"
              onClick={openPicker}
              disabled={shooting}
              title="Pose guide"
            >
              <Icon name="guide" />
              <span className="visually-hidden">Pose guide</span>
            </button>
            <button
              type="button"
              className={`icon-btn${flash ? " on" : ""}`}
              aria-pressed={flash}
              onClick={() => setFlash((f) => !f)}
              disabled={shooting}
              title={torch ? "Flash: uses your camera light" : "Flash: lights you up with the screen"}
            >
              <Icon name={flash ? "flash" : "flashOff"} />
              <span className="visually-hidden">Flash</span>
            </button>
            <button
              type="button"
              className={`icon-btn${ring ? " on" : ""}`}
              aria-pressed={ring}
              onClick={() => {
                setRing((r) => !r);
                setPicker(false);
                setMore(!ring);
              }}
              title="Ring light: a soft glow around the preview. Turn your screen brightness up for the best light."
            >
              <Icon name="ring" />
              <span className="visually-hidden">Ring light</span>
            </button>
            <button
              type="button"
              className={`icon-btn${portrait !== "off" ? " on" : ""}`}
              aria-pressed={portrait !== "off"}
              onClick={() => setPortrait((p) => (p === "off" ? "loading" : "off"))}
              disabled={shooting || !ready}
              title="Portrait: keeps you sharp and softly blurs the background"
            >
              <Icon name="portrait" />
              <span className="visually-hidden">Portrait mode</span>
            </button>
            <button type="button" className={`icon-btn${grid ? " on" : ""}`} aria-pressed={grid} onClick={() => setGrid((g) => !g)} title="Grid lines">
              <Icon name="grid" />
              <span className="visually-hidden">Grid</span>
            </button>
            {facing === "user" && (
              <button
                type="button"
                className={`icon-btn${mirror ? " on" : ""}`}
                aria-pressed={mirror}
                onClick={() => setMirror((m) => !m)}
                disabled={shooting}
                title={mirror ? "Mirror: on. Photos look like a mirror." : "Mirror: off. Photos look the way others see you."}
              >
                <Icon name="mirror" />
                <span className="visually-hidden">Mirror photos</span>
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
              disabled={shooting}
              title="Switch camera"
            >
              <Icon name="flip" />
              <span className="visually-hidden">Switch camera</span>
            </button>
          </div>
        </header>

        <div
          className={`capture-stage${ring ? " ring" : ""}`}
          style={
            ring
              ? ({
                  "--ring": `rgb(${RING_TONES.find((t) => t.id === ringTone)!.rgb} / ${ringLevel / 100})`,
                } as React.CSSProperties)
              : undefined
          }
        >
          {error ? (
            <p className="capture-error" role="alert">
              {error}
            </p>
          ) : (
            <div className="capture-view" {...(picker || more || guidePose ? {} : filterSwipe)}>
              <video
                ref={videoRef}
                playsInline
                muted
                className={facing === "user" && mirror ? "mirror" : ""}
                style={{ filter: filterCss(filter) }}
                aria-label={onFilter ? "Camera preview. Swipe sideways to change the look." : "Camera preview"}
              />
              {portrait !== "off" && (
                <canvas
                  ref={portraitRef}
                  className={`portrait-preview${facing === "user" && mirror ? " mirror" : ""}${portrait === "on" ? " is-on" : ""}`}
                  style={{ filter: filterCss(filter) }}
                  aria-hidden="true"
                />
              )}
              {portrait === "loading" && <div className="guide-chip portrait-chip">Getting portrait mode ready…</div>}
              {grid && <div className="capture-grid" aria-hidden="true" />}
              {guidePose && <PoseOverlay poseId={guidePose.id} fit={fit} onFit={setFit} adjustable={!shooting && !picker} />}
              {guidePose && !shooting && !picker && (
                <div className="guide-chip pose-panel">
                  <div className="pose-panel-head">
                    <span>
                      <strong>{guidePose.title}</strong> {guidePose.how}
                    </span>
                    <button type="button" className="btn-link" onClick={() => setGuidePose(null)}>
                      Hide
                    </button>
                  </div>
                  <p className="pose-panel-hint">Drag the photo to line it up with you. Pinch or scroll to resize.</p>
                  <PoseOverlayTools fit={fit} onFit={setFit} />
                  <button
                    type="button"
                    className="btn btn-primary btn-small pose-panel-start"
                    onClick={() => {
                      const seconds = timer || 3;
                      setTimer(seconds);
                      void shoot(seconds);
                    }}
                    disabled={!ready || targets.length === 0}
                  >
                    Start {timer || 3}s timer
                  </button>
                </div>
              )}
              {ready && !guidePose && !picker && !shooting && !more && !poseTipDismissed && (
                <div className="guide-chip pose-tip">
                  <button type="button" className="btn-link" onClick={openPicker}>
                    <Icon name="guide" size={16} />
                    Not sure how to pose? Try a pose guide
                  </button>
                  <button type="button" className="icon-btn" onClick={() => setPoseTipDismissed(true)} aria-label="Hide pose tip">
                    <Icon name="close" size={14} />
                  </button>
                </div>
              )}
              {count !== null && (
                <div key={`count-${count}`} className="countdown" aria-hidden="true">
                  {count}
                </div>
              )}
              <div key={`flash-${shutterKey}`} className={`flash${shutterKey ? " on" : ""}`} aria-hidden="true" />
              {prompt && <div className="pose-prompt">{prompt}</div>}
              {!ready && !error && <div className="capture-loading">Starting camera…</div>}
              {more && ring && (
                <div id="capture-options" className="capture-options" role="group" aria-label="Ring light settings">
                  {ring && (
                    <div className="ring-options">
                      <span className="ring-options-label">Ring light</span>
                      <div className="seg" role="radiogroup" aria-label="Ring light tone">
                        {RING_TONES.map((t) => (
                          <label key={t.id} className={ringTone === t.id ? "on" : undefined}>
                            <input type="radio" name="ring-tone" checked={ringTone === t.id} onChange={() => setRingTone(t.id)} />
                            {t.name}
                          </label>
                        ))}
                      </div>
                      <label className="range-field">
                        <span>
                          Brightness <strong>{ringLevel}%</strong>
                        </span>
                        <input type="range" min={30} max={100} step={5} value={ringLevel} onChange={(e) => setRingLevel(Number(e.target.value))} />
                      </label>
                    </div>
                  )}
                </div>
              )}
              {picker && (
                <div id="guide-picker" className="guide-picker" role="dialog" aria-label="Choose a pose guide">
                  <div className="guide-picker-head">
                    <div>
                      <h3>Pose guide</h3>
                      <p>
                        Pick a pose and copy the photo. You can move, resize and fade it.
                        {!isPro && (
                          <>
                            {" "}
                            Booth classics are free; the rest are Pro.
                            {triesLeft !== null && (
                              <>
                                {" "}
                                <strong>{triesLeft > 0 ? `${triesLeft} free Pro tr${triesLeft === 1 ? "y" : "ies"} left.` : "Free Pro tries used."}</strong>
                              </>
                            )}
                          </>
                        )}
                      </p>
                    </div>
                    <button type="button" className="icon-btn" onClick={() => setPicker(false)} aria-label="Close pose guide">
                      <Icon name="close" size={20} />
                    </button>
                  </div>
                  {guideError && (
                    <div className="guide-upsell" role="alert">
                      <p>{guideError}</p>
                      {triesLeft === 0 && (
                        <button
                          type="button"
                          className="btn btn-small btn-primary"
                          onClick={() => {
                            cancel();
                            onNeedPro("Pose guides are part of Pro.");
                          }}
                        >
                          Get Pro
                        </button>
                      )}
                    </div>
                  )}
                  <div className="guide-groups">
                    {POSE_GROUPS.map((g) => (
                      <section key={g.id}>
                        <h4>{g.name}</h4>
                        <div className="guide-list">
                          {POSES.filter((p) => p.group === g.id && POSE_PHOTOS[p.id]).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className={`guide-option${guidePose?.id === p.id ? " on" : ""}`}
                              onClick={() => chooseGuide(p)}
                              disabled={unlocking}
                            >
                              <PoseThumb poseId={p.id} />
                              <span>{p.title}</span>
                              {!isPro && !isFreeGuide(p.id) && <span className="guide-pro">Pro</span>}
                            </button>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <p className="visually-hidden" aria-live="assertive">
            {announce}
          </p>
        </div>

        <div ref={filtersRef} className="capture-filters" role="radiogroup" aria-label="Photo look">
          {FILTERS.map((f) => (
            <label key={f.id} className={`filter-pill${filter === f.id ? " on" : ""}`}>
              <input type="radio" name="capture-filter" checked={filter === f.id} onChange={() => onFilter?.(f.id)} disabled={!onFilter || shooting} />
              <span className="filter-dot" style={{ filter: f.css }} aria-hidden="true" />
              {f.name}
              {f.pro && !isPro && <span className="pill-pro">Pro</span>}
            </label>
          ))}
        </div>

        <footer className="capture-controls">
          {modeHint && !shooting && (
            <span key={modeHint.key} className="mode-hint" aria-hidden="true">
              {modeHint.text}
            </span>
          )}
          <div className="seg" role="radiogroup" aria-label="Countdown before each photo">
            {TIMERS.map((s) => (
              <label key={s} className={timer === s ? "on" : undefined}>
                <input
                  type="radio"
                  name="timer"
                  checked={timer === s}
                  onChange={() => {
                    setTimer(s);
                    showModeHint(mode, s);
                  }}
                  disabled={shooting}
                />
                {s ? `${s}s` : "Off"}
              </label>
            ))}
          </div>

          <button
            type="button"
            className="shutter"
            onClick={() => shoot()}
            disabled={!ready || shooting || targets.length === 0}
            aria-label={mode === "all" ? `Take ${targets.length} photos in a row` : "Take one photo"}
          >
            {shooting && <span className="shutter-ring" />}
          </button>

          <div className="seg" role="radiogroup" aria-label="How many photos">
            <label className={mode === "one" ? "on" : undefined}>
              <input
                type="radio"
                name="shoot-mode"
                checked={mode === "one"}
                onChange={() => {
                  setMode("one");
                  showModeHint("one", timer);
                }}
                disabled={shooting}
              />
              One
            </label>
            <label className={mode === "all" ? "on" : undefined}>
              <input
                type="radio"
                name="shoot-mode"
                checked={mode === "all"}
                onChange={() => {
                  setMode("all");
                  showModeHint("all", timer);
                }}
                disabled={shooting || targets.length < 2}
              />
              All{targets.length > 1 ? ` ${targets.length}` : ""}
            </label>
          </div>
        </footer>

        {ring && (
          <div className="capture-more">
            <button
              type="button"
              className="btn-link"
              aria-expanded={more}
              aria-controls="capture-options"
              onClick={() => {
                setMore((m) => !m);
                setPicker(false);
              }}
            >
              {more ? "Hide ring light settings" : "Ring light settings"}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}

function PoseThumb({ poseId }: { poseId: string }) {
  return (
    <span className="guide-thumb" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- static file in /public, already sized */}
      <img src={`/photos/poses/${poseId}.jpg`} alt="" width={720} height={540} loading="lazy" decoding="async" />
    </span>
  );
}
