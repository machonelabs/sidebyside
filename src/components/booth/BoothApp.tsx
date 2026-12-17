"use client";

import { celebrate, haptic } from "@/lib/client/feel";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { SessionView, StripSettings } from "@/lib/api-types";
import { getFrame, isFrameId } from "@/lib/frames";
import { isFilterId } from "@/lib/filters";
import { freeLayoutFor, freeSettingsPatch, packItemsUsed, proItemsUsed, type ProItemKind } from "@/lib/proItems";
import { getPack } from "@/lib/packs";
import { DEFAULT_CROP, type Crop } from "@/lib/geometry";
import { PhotoError, prepareImageFile, type PreparedPhoto } from "@/lib/image";
import { canEditSlot, getLayout, isLayoutId, slotsForRole, type Role } from "@/lib/layouts";
import { mergeLabels, normalizeSettings } from "@/lib/settings";
import { getTextFont, TEXT_FONTS, type PhotoLabel, type TextSettings } from "@/lib/text";
import { useSwipe } from "@/hooks/useSwipe";
import { useZoomPan } from "@/hooks/useZoomPan";
import { TextPanel } from "./TextPanel";
import { SignInToKeep, useAccount } from "../Account";
import { Icon } from "../Icon";
import { ProDialog } from "../ProDialog";
import { StripViewer } from "../StripViewer";
import { usePro, useToast } from "../Providers";
import { BUY_PACK_PARAM, sessionApi, startPackCheckout, takePackAfterSignIn } from "@/lib/client/api";
import { ApiError, errorText } from "@/lib/client/request";
import { saveBooth } from "./boothStore";
import { CameraDialog, type CameraStart } from "./CameraDialog";
import { canvasToBlob, renderStripCanvas } from "./exportStrip";
import { FinishPanel, type HostedCopy } from "./FinishPanel";
import { FramePanel } from "./FramePanel";
import { LayoutPicker } from "./LayoutPicker";
import { PhotoPanel } from "./PhotoPanel";
import { forgetHandoff, keepForSignIn, takeHandoff } from "./handoff";
import { rememberSelection, takeSelectionToRestore } from "./selection";
import { ProItemsList } from "./ProItemsList";
import { SharePanel } from "./SharePanel";
import { boothReducer, filledCount, initialBoothState, usesPro, type BoothState } from "./state";
import { StripPreview } from "./StripPreview";
import { usePacks } from "./usePacks";
import { track } from "@/lib/client/usage";

export interface RemoteBooth {
  id: string;
  token: string;
  role: Role;
  guestToken?: string;
  initial: SessionView;
  onClosed: () => void;
  /** Which step to open on, from ?step= in the link. */
  startTab?: string | null;
}

type Tab = "layout" | "frame" | "photos" | "text" | "finish";
const isTab = (t: string | null | undefined): t is Tab => t === "layout" || t === "frame" || t === "photos" || t === "text" || t === "finish";
const STEPS: { id: Tab; label: string; title: string }[] = [
  { id: "layout", label: "Layout", title: "Choose a layout" },
  { id: "photos", label: "Photos", title: "Take your photos" },
  { id: "frame", label: "Frame", title: "Pick a frame" },
  { id: "text", label: "Text", title: "Add your words" },
  { id: "finish", label: "Print", title: "Save or print" },
];

const POLL_MS = 4000;
const VIEWER_PPI = 220;
const ZOOM_STEP = 1.5;

async function dimensionsOf(blob: Blob) {
  const bmp = await createImageBitmap(blob);
  const dims = { width: bmp.width, height: bmp.height };
  bmp.close();
  return dims;
}

function initialFor(remote?: RemoteBooth): BoothState {
  if (!remote) return initialBoothState();
  const base = initialBoothState(remote.initial.layoutId);
  return {
    ...base,
    settings: normalizeSettings(remote.initial.settings, getLayout(remote.initial.layoutId)),
    active: slotsForRole(getLayout(remote.initial.layoutId), remote.role)[0] ?? 0,
  };
}

export function BoothApp({ remote }: { remote?: RemoteBooth }) {
  const router = useRouter();
  const toast = useToast();
  const { pro: ownPro } = usePro();
  const [state, dispatch] = useReducer(boothReducer, remote, initialFor);
  const [tab, setTab] = useState<Tab>(() => (isTab(remote?.startTab) ? remote.startTab : remote?.role === "b" ? "photos" : "layout"));
  const [mode, setMode] = useState<"together" | "apart">("together");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [proReason, setProReason] = useState<string | null>(null);
  const [stripGate, setStripGate] = useState(false);
  const [view, setView] = useState<SessionView | null>(remote?.initial ?? null);
  const [starting, setStarting] = useState(false);
  const startingRef = useRef(false);
  /** Photos still being resized on this device; sharing waits for them so none are left behind. */
  const [processing, setProcessing] = useState(0);
  const [proPreview, setProPreview] = useState<string | null>(null);
  const [hosted, setHosted] = useState<HostedCopy | null>(null);
  const [committed, setCommitted] = useState(false);
  // Free apart strips are set for good once printed, downloaded or shared (the server enforces it too).
  const finishedFree = Boolean(remote && view?.finished && !(ownPro || view?.boothPro));
  const finishedFreeRef = useRef(finishedFree);
  useEffect(() => {
    finishedFreeRef.current = finishedFree;
  }, [finishedFree]);
  const photosLocked = (committed && !remote) || finishedFree;
  const photosLockedRef = useRef(photosLocked);
  useEffect(() => track("booth"), []);
  useEffect(() => {
    photosLockedRef.current = photosLocked;
  }, [photosLocked]);
  // In a shared booth, Pro from either person unlocks Pro for both.
  const pro = ownPro || Boolean(view?.boothPro);
  const proFromFriend = !ownPro && Boolean(view?.boothPro);

  const layout = getLayout(state.layoutId);
  // In local Apart mode we preview the split as the creator ("a").
  const role: Role | null = remote ? remote.role : mode === "apart" ? "a" : null;
  const packs = usePacks(pro);
  const packItems = useMemo(() => (packs.loaded ? packItemsUsed(state.layoutId, state.settings, packs.access) : []), [packs.loaded, packs.access, state.layoutId, state.settings]);
  const locked = (usesPro(state) && !pro) || packItems.length > 0;
  /** The strip pack open in the Frame step (null shows every frame). */
  const [packView, setPackView] = useState<string | null>(null);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /* ---------- Show people their own strip, Pro-style, when they hit a Pro feature ---------- */
  useEffect(() => {
    if (proReason === null) return;
    let cancelled = false;
    renderStripCanvas(stateRef.current, { ppi: 70, watermark: false })
      .then((c) => !cancelled && setProPreview(c.toDataURL("image/jpeg", 0.8)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [proReason]);

  /* ---------- "Try it" links: /booth#try=<pose>, #story=<sequence>, #layout=<id>, #frame=<id>, #filter=<id> or #font=<id> ---------- */
  const [cameraStart, setCameraStart] = useState<CameraStart | null>(null);
  useEffect(() => {
    if (remote) return;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const poseId = params.get("try");
    const storyId = params.get("story");
    const layoutId = params.get("layout");
    const frameId = params.get("frame");
    const fontId = params.get("font");
    const filterId = params.get("filter");
    if (!poseId && !storyId && !layoutId && !frameId && !fontId && !filterId) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (!poseId && !storyId) {
      if (isLayoutId(layoutId)) dispatch({ type: "layout", layoutId });
      if (isFrameId(frameId)) dispatch({ type: "settings", patch: { frameId, filter: getFrame(frameId).suggestedFilter } });
      if (isFilterId(filterId)) dispatch({ type: "settings", patch: { filter: filterId } });
      const font = TEXT_FONTS.find((f) => f.id === fontId);
      if (font) dispatch({ type: "text", patch: { font: font.id } });
      // The link lives in the URL, which only the browser can read.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTab(font ? "text" : isFrameId(frameId) || isFilterId(filterId) ? "frame" : "layout");
      return;
    }
    setCameraStart({ poseId, storyId });
    setTab("photos");
    setCameraOpen(true);
  }, [remote]);

  /* ---------- Remember the strip choices; bring them back after signing out ---------- */
  useEffect(() => {
    if (remote) return;
    const saved = takeSelectionToRestore();
    if (!saved) return;
    dispatch({ type: "layout", layoutId: saved.layoutId });
    dispatch({ type: "settings", patch: saved.settings });
    // The saved choices live in this browser's storage, which only exists on the client.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(saved.mode);
  }, [remote]);

  /* ---------- Bring back a strip kept while signing in on another site ---------- */
  useEffect(() => {
    if (remote) return;
    let cancelled = false;
    const q = new URLSearchParams(window.location.search);
    const fromPack = q.has("pack") || q.has(BUY_PACK_PARAM) || q.has("packerror");
    void takeHandoff().then((kept) => {
      if (cancelled || !kept) return;
      dispatch({ type: "replace", state: kept });
      if (fromPack) return setTab("frame");
      setMode("apart");
      setTab("finish");
    });
    return () => {
      cancelled = true;
    };
  }, [remote]);

  const leavingForSignIn = useRef(false);
  const keepBeforeSignIn = useCallback(async () => {
    if (await keepForSignIn(stateRef.current)) leavingForSignIn.current = true;
  }, []);
  const signedInHere = useCallback(() => {
    if (!leavingForSignIn.current) return;
    leavingForSignIn.current = false;
    void forgetHandoff();
  }, []);

  useEffect(() => {
    if (remote) return;
    rememberSelection({
      layoutId: state.layoutId,
      settings: state.settings,
      mode,
    });
  }, [remote, state.layoutId, state.settings, mode]);

  /* ---------- Free object URLs that are no longer shown ---------- */
  const liveUrls = useRef(new Set<string>());
  useEffect(() => {
    const now = new Set(state.slots.filter(Boolean).map((s) => s!.url));
    for (const url of liveUrls.current) if (!now.has(url)) URL.revokeObjectURL(url);
    liveUrls.current = now;
  }, [state.slots]);

  /* ---------- Warn before leaving with unsaved local photos ---------- */
  useEffect(() => {
    if (remote) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (leavingForSignIn.current) return;
      if (stateRef.current.slots.some(Boolean)) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [remote]);

  /* ---------- Shared booth: pull the other person's photos ---------- */
  const inflight = useRef(new Set<string>());
  const syncFromView = useCallback(
    async (v: SessionView, initial: boolean) => {
      if (!remote) return;
      // Settings: the creator owns them; labels are owned per square, so merge those.
      const layoutNow = getLayout(v.layoutId);
      const local = stateRef.current.settings;
      const labels = initial ? v.settings.labels : mergeLabels(layoutNow, v.settings.labels, local.labels, remote.role);
      if (initial || remote.role === "b") dispatch({ type: "settings", patch: { ...v.settings, labels } });
      else dispatch({ type: "settings", patch: { labels } });
      await Promise.all(
        v.slots.map(async (info) => {
          // Our own squares are edited here; the server only seeds them on first load.
          if (!initial && info.owner === remote.role) return;
          const local = stateRef.current.slots[info.index];
          if (info.version === null) {
            if (local && !local.uploading) dispatch({ type: "photo", index: info.index, photo: null });
            return;
          }
          if (local?.version === info.version) {
            const c = local.crop;
            if (c.x !== info.crop.x || c.y !== info.crop.y || c.zoom !== info.crop.zoom) dispatch({ type: "crop", index: info.index, crop: info.crop });
            return;
          }
          const key = `${info.index}:${info.version}`;
          if (inflight.current.has(key)) return;
          inflight.current.add(key);
          try {
            const blob = await sessionApi.photo(remote.id, remote.token, info.index);
            const dims = await dimensionsOf(blob);
            dispatch({
              type: "photo",
              index: info.index,
              photo: {
                url: URL.createObjectURL(blob),
                ...dims,
                crop: info.crop,
                version: info.version,
                blob,
              },
            });
            if (!initial) toast(`Your person added a photo to square ${info.index + 1}.`);
          } catch {
            // Try again on the next poll.
          } finally {
            inflight.current.delete(key);
          }
        }),
      );
    },
    [remote, toast],
  );

  useEffect(() => {
    if (!remote) return;
    void syncFromView(remote.initial, true);
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const v = await sessionApi.get(remote.id, remote.token);
        setView(v);
        await syncFromView(v, false);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          clearInterval(timer);
          remote.onClosed();
        }
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [remote, syncFromView]);

  const refreshView = useCallback(async () => {
    if (!remote) return;
    try {
      setView(await sessionApi.get(remote.id, remote.token));
    } catch {
      // next poll will catch up
    }
  }, [remote]);

  /* ---------- Editing ---------- */

  const placePhoto = useCallback(
    async (index: number, prepared: PreparedPhoto) => {
      const url = URL.createObjectURL(prepared.blob);
      dispatch({
        type: "photo",
        index,
        photo: {
          url,
          width: prepared.width,
          height: prepared.height,
          crop: DEFAULT_CROP,
          version: null,
          blob: prepared.blob,
          uploading: Boolean(remote),
        },
      });
      if (!remote) return;
      try {
        const res = await sessionApi.upload(remote.id, remote.token, index, prepared.blob);
        dispatch({
          type: "uploading",
          index,
          uploading: false,
          version: res.version,
        });
      } catch (e) {
        dispatch({ type: "photo", index, photo: null });
        toast(errorText(e, "Upload failed."), "error");
      }
    },
    [remote, toast],
  );

  const tellLocked = useCallback(() => {
    if (finishedFreeRef.current) {
      setProReason("This free strip is finished, so it stays as it is. Get Pro to keep editing it and to make as many apart strips as you like.");
      return;
    }
    toast("This strip's photos are set, because you've already saved or shared it. Start a new strip to use different photos.");
  }, [toast]);

  const handleFiles = useCallback(
    async (startIndex: number, files: File[]) => {
      if (photosLockedRef.current) return tellLocked();
      const s = stateRef.current;
      const editable = s.slots.map((_, i) => canEditSlot(layout, i, role));
      // First file goes where they asked; the rest fill the next empty squares.
      const order = [startIndex, ...s.slots.map((_, i) => (startIndex + 1 + i) % s.slots.length).filter((i) => i !== startIndex && !s.slots[i])];
      const targets = order.filter((i) => editable[i]).slice(0, files.length);
      setProcessing((n) => n + targets.length);
      let added = 0;
      for (let k = 0; k < targets.length; k++) {
        try {
          await placePhoto(targets[k], await prepareImageFile(files[k]));
          added++;
        } catch (e) {
          toast(e instanceof PhotoError ? e.message : "That photo couldn't be used.", "error");
        } finally {
          setProcessing((n) => n - 1);
        }
      }
      if (added) toast(added > 1 ? `${added} photos added.` : "Photo added.", "success");
      if (files.length > targets.length) toast("There weren't enough empty squares for every photo.");
    },
    [layout, role, placePhoto, toast, tellLocked],
  );

  const cropTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const changeCrop = useCallback(
    (index: number, crop: Partial<Crop>) => {
      dispatch({ type: "crop", index, crop });
      if (!remote) return;
      clearTimeout(cropTimers.current.get(index));
      cropTimers.current.set(
        index,
        setTimeout(() => {
          const c = stateRef.current.slots[index]?.crop;
          if (c) sessionApi.setCrop(remote.id, remote.token, index, c).catch(() => undefined);
        }, 600),
      );
    },
    [remote],
  );

  const clearPhoto = useCallback(
    (index: number) => {
      if (photosLockedRef.current) return tellLocked();
      dispatch({ type: "photo", index, photo: null });
      if (remote) sessionApi.clear(remote.id, remote.token, index).catch((e) => toast(errorText(e, "Couldn't remove it."), "error"));
    },
    [remote, toast, tellLocked],
  );

  const startNewStrip = useCallback(() => {
    photosLockedRef.current = false;
    setCommitted(false);
    setHosted(null);
    stateRef.current.slots.forEach((s, i) => s && dispatch({ type: "photo", index: i, photo: null }));
    dispatch({ type: "active", index: 0 });
    setTab("photos");
    toast("New strip. Your frame and text are kept; add new photos.");
  }, [toast]);

  const openCamera = useCallback(() => {
    if (photosLockedRef.current) return tellLocked();
    setCameraOpen(true);
  }, [tellLocked]);

  const retakeAll = useCallback(() => {
    if (photosLockedRef.current) return tellLocked();
    stateRef.current.slots.forEach((s, i) => {
      if (s && canEditSlot(layout, i, role)) clearPhoto(i);
    });
    dispatch({ type: "active", index: 0 });
    toast("Cleared. Shoot them again.");
    setCameraOpen(true);
  }, [layout, role, clearPhoto, toast, tellLocked]);

  /**
   * Sends settings to a shared booth, debounced. The creator sends everything;
   * the guest only sends labels (the server keeps only those for their own squares).
   */
  const settingsTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pushSettings = useCallback(() => {
    if (!remote) return;
    clearTimeout(settingsTimer.current);
    settingsTimer.current = setTimeout(() => {
      const s = stateRef.current.settings;
      const body = remote.role === "a" ? s : { labels: s.labels };
      sessionApi.updateSettings(remote.id, remote.token, body).catch((e) => toast(errorText(e, "Couldn't save that change."), "error"));
    }, 500);
  }, [remote, toast]);

  /** Shared booths enforce Pro on the server, so stop Pro choices early with a friendly prompt. */
  const blockedInSharedBooth = useCallback(
    (needsPro: boolean, what: string) => {
      if (finishedFreeRef.current) {
        setProReason("This free strip is finished, so it stays as it is. Get Pro to keep editing it and to make as many apart strips as you like.");
        return true;
      }
      if (remote && needsPro && !pro) {
        setProReason(`${what} ${what.endsWith("s") ? "are" : "is"} part of Pro. In a shared booth they unlock once you have Pro.`);
        return true;
      }
      return false;
    },
    [remote, pro],
  );

  const changeSettings = useCallback(
    (patch: Partial<StripSettings>) => {
      if (blockedInSharedBooth(Boolean(patch.frameId && getFrame(patch.frameId).pro), "That frame")) return;
      dispatch({ type: "settings", patch });
      if (remote?.role === "a") pushSettings();
    },
    [remote, blockedInSharedBooth, pushSettings],
  );

  const changeText = useCallback(
    (patch: Partial<TextSettings>) => {
      const proFont = Boolean(patch.font && getTextFont(patch.font).pro);
      const proColor = Boolean(patch.color && patch.color !== "auto");
      if (blockedInSharedBooth(proFont || proColor, proFont ? "Extra fonts" : "Text colours")) return;
      dispatch({ type: "text", patch });
      if (remote?.role === "a") pushSettings();
    },
    [remote, blockedInSharedBooth, pushSettings],
  );

  const changeLabel = useCallback(
    (index: number, label: PhotoLabel | null) => {
      if (blockedInSharedBooth(Boolean(label), "Words on photos")) return;
      dispatch({ type: "label", index, label });
      pushSettings();
    },
    [blockedInSharedBooth, pushSettings],
  );

  /** Buys one strip pack: sign-in first if needed, then Stripe. Photos already taken are kept for the return trip. */
  const buyPack = useCallback(
    async (packId: string) => {
      try {
        if (!remote && filledCount(stateRef.current) > 0) await keepBeforeSignIn();
        await startPackCheckout(packId);
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          await packs.refresh();
          toast(errorText(e, "You can already use this pack."), "success");
          return;
        }
        toast(errorText(e, "Checkout couldn't start. Please try again."), "error");
      }
    },
    [remote, keepBeforeSignIn, packs, toast],
  );

  /* ---------- Coming back from a pack checkout (?pack=…&bought=1), or from signing in to buy one (?buypack=…) ---------- */
  const account = useAccount();
  const packParams = useRef<URLSearchParams | null>(null);
  useEffect(() => {
    if (remote || packParams.current) return;
    const q = new URLSearchParams(window.location.search);
    packParams.current = q;
    const packId = q.get("pack") ?? q.get(BUY_PACK_PARAM);
    if (!packId && !q.has("packerror")) return;
    // Tidy the address so a refresh or a copied link doesn't repeat any of this.
    const rest = new URLSearchParams(q);
    ["pack", "bought", "packerror", "tab", BUY_PACK_PARAM].forEach((k) => rest.delete(k));
    window.history.replaceState(null, "", window.location.pathname + (rest.size ? `?${rest}` : "") + window.location.hash);
    // The pack to open comes from the address, which only the browser can read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab("frame");
    const pack = getPack(packId);
    if (pack) setPackView(pack.id);
    if (q.get("bought") === "1" && pack) {
      void packs.refresh();
      toast(`The ${pack.name} pack is yours. Pick a frame from it.`, "success");
      void celebrate(null);
    } else if (q.has("packerror")) {
      toast("That payment didn't go through, so nothing was charged.", "error");
    }
  }, [remote, packs, toast]);
  const buyAfterSignIn = useRef(false);
  useEffect(() => {
    const packId = packParams.current?.get(BUY_PACK_PARAM);
    if (!packId || buyAfterSignIn.current || !account.loaded || !account.signedIn) return;
    buyAfterSignIn.current = true;
    if (!takePackAfterSignIn(packId)) return;
    toast("Signed in. Taking you to secure checkout…");
    void buyPack(packId);
  }, [account.loaded, account.signedIn, buyPack, toast]);

  const proItems = useMemo(() => [...(pro ? [] : proItemsUsed(state.layoutId, state.settings)), ...packItems], [pro, state.layoutId, state.settings, packItems]);

  const canFixPro = useCallback(
    (kind: ProItemKind) => {
      if (kind === "layout" || kind === "packLayout") return !remote;
      if (remote?.role === "b") return kind === "labels";
      return true;
    },
    [remote],
  );

  const fixPro = useCallback(
    (kind: ProItemKind) => {
      const s = stateRef.current;
      if (kind === "layout" || kind === "packLayout") {
        dispatch({ type: "layout", layoutId: freeLayoutFor(s.layoutId) });
        return;
      }
      if (kind === "labels" && remote?.role === "b") {
        s.settings.labels.forEach((l, i) => l && canEditSlot(layout, i, role) && changeLabel(i, null));
        return;
      }
      dispatch({
        type: "settings",
        patch: freeSettingsPatch(kind, s.settings),
      });
      pushSettings();
    },
    [remote, layout, role, changeLabel, pushSettings],
  );

  const fixAllPro = useCallback(() => {
    proItems.filter((i) => canFixPro(i.kind)).forEach((i) => fixPro(i.kind));
  }, [proItems, canFixPro, fixPro]);

  const proItemsList = (
    <ProItemsList
      items={proItems}
      canFix={canFixPro}
      onFix={fixPro}
      onFixAll={() => {
        fixAllPro();
        setProReason(null);
      }}
      onChange={(stepId) => {
        setProReason(null);
        goTo(stepId);
      }}
      onBuyPack={(id) => void buyPack(id)}
    />
  );

  /* ---------- Local → shared ---------- */

  async function startShared() {
    if (startingRef.current) return;
    if (locked) {
      setStripGate(true);
      setProReason("This setup uses Pro things. Unlock Pro, or switch them to free options to share.");
      return;
    }
    startingRef.current = true;
    setStarting(true);
    try {
      // This render's state, not stateRef: a strip brought back after sign-in starts its link before the ref catches up.
      const s = state;
      const created = await sessionApi.create(s.layoutId, s.settings);
      saveBooth(created.id, {
        token: created.creatorToken,
        role: "a",
        guestToken: created.guestToken,
        theirsDone: false,
        ready: false,
      });
      // Send over anything already taken in the creator's half.
      for (const i of slotsForRole(layout, "a")) {
        const p = s.slots[i];
        if (p) {
          await sessionApi.upload(created.id, created.creatorToken, i, p.blob);
          if (p.crop.zoom !== 1 || p.crop.x !== 0.5 || p.crop.y !== 0.5) await sessionApi.setCrop(created.id, created.creatorToken, i, p.crop);
        }
      }
      router.replace(`/s/${created.id}?step=finish`);
    } catch (e) {
      // The free apart strip is used: show Pro instead of an error.
      if (e instanceof ApiError && e.status === 402) setProReason(errorText(e, "Get Pro to make more apart strips."));
      else toast(errorText(e, "Couldn't start the shared booth."), "error");
      startingRef.current = false;
      setStarting(false);
    }
  }

  /* ---------- Derived ---------- */

  const emptyEditable = useMemo(() => {
    const order = state.slots.map((_, k) => (state.active + k) % state.slots.length);
    return order.filter((i) => !state.slots[i] && canEditSlot(layout, i, role));
  }, [state.slots, state.active, layout, role]);
  const cameraTargets = emptyEditable.length ? emptyEditable : canEditSlot(layout, state.active, role) ? [state.active] : [];

  function selectSlot(i: number) {
    dispatch({ type: "active", index: i });
    if (tab !== "photos" && tab !== "text") goTo("photos");
  }

  const stepIndex = STEPS.findIndex((st) => st.id === tab);
  const step = STEPS[stepIndex];
  const [direction, setDirection] = useState<1 | -1>(1);
  function goTo(id: Tab) {
    const next = STEPS.findIndex((st) => st.id === id);
    setDirection(next >= stepIndex ? 1 : -1);
    setTab(id);
    haptic("tap");
  }

  const otherRole: Role = role === "a" ? "b" : "a";
  const filled = filledCount(state);
  const prevFilled = useRef(filled);
  useEffect(() => {
    const total = state.slots.length;
    if (filled === total && prevFilled.current < total && prevFilled.current > 0) void celebrate(document.querySelector(".stage-zoom"));
    prevFilled.current = filled;
  }, [filled, state.slots.length]);

  const stepSwipe = useSwipe((d) => {
    if (d === "left" && stepIndex < STEPS.length - 1) goTo(STEPS[stepIndex + 1].id);
    if (d === "right" && stepIndex > 0) goTo(STEPS[stepIndex - 1].id);
  });

  const stageZoom = useZoomPan({ inline: true });
  const { reset: resetZoom } = stageZoom;
  const zoomed = stageZoom.view.scale > 1;
  useEffect(() => resetZoom(), [state.layoutId, resetZoom]);

  const [actionSlot, setActionSlot] = useState<HTMLDivElement | null>(null);
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  async function openViewer() {
    try {
      const blob = await canvasToBlob(
        await renderStripCanvas(stateRef.current, {
          ppi: VIEWER_PPI,
          watermark: !pro,
        }),
        "image/jpeg",
        0.9,
      );
      setViewerSrc(URL.createObjectURL(blob));
    } catch {
      toast("Couldn't open the full-screen view.", "error");
    }
  }
  function closeViewer() {
    if (viewerSrc) URL.revokeObjectURL(viewerSrc);
    setViewerSrc(null);
  }

  return (
    <div className="booth-shell">
      <div className="booth-stage">
        <div className={`stage-zoom${zoomed ? " zoomed" : ""}`} {...stageZoom.handlers}>
          <div
            className="stage-zoom-content"
            style={{
              transform: `translate3d(${stageZoom.view.x}px, ${stageZoom.view.y}px, 0) scale(${stageZoom.view.scale})`,
            }}
          >
            <StripPreview
              state={state}
              role={role}
              onSelect={selectSlot}
              onPan={(i, c) => changeCrop(i, c)}
              onDropFile={(i, f) => void handleFiles(i, [f])}
              watermark={!pro}
              zoom={stageZoom.view.scale}
            />
          </div>
        </div>
        <p className="stage-hint">
          {zoomed ? (
            "Drag to look around"
          ) : (
            <>
              <span className="hint-touch">{tab === "photos" ? "Tap a square to fill it · pinch to zoom" : "Your strip · pinch to zoom"}</span>
              <span className="hint-mouse">{tab === "photos" ? "Click a square to fill it · scroll to zoom" : "Your strip · scroll to zoom"}</span>
            </>
          )}
          {role && !zoomed ? ` · you fill the ${layout.splitLabel[role]}` : ""}
        </p>
        <div className="stage-tools" role="toolbar" aria-label="Preview zoom">
          <button type="button" className="icon-btn" onClick={() => stageZoom.zoomBy(1 / ZOOM_STEP)} disabled={!zoomed} aria-label="Zoom out">
            <Icon name="minus" />
          </button>
          <button type="button" className="icon-btn" onClick={() => stageZoom.zoomBy(ZOOM_STEP)} aria-label="Zoom in">
            <Icon name="plus" />
          </button>
          <button type="button" className="icon-btn" onClick={resetZoom} disabled={!zoomed} aria-label="Reset zoom and recenter">
            <Icon name="recenter" />
          </button>
          <button type="button" className="icon-btn" onClick={openViewer} aria-label="View your strip full screen">
            <Icon name="expand" />
          </button>
        </div>
      </div>

      <section className="wizard" aria-labelledby={remote && step.id === "layout" ? "share-title" : "step-title"}>
        <nav className="stepper" aria-label="Booth steps">
          <ol>
            {STEPS.map((st, i) => (
              <li key={st.id} className={i <= stepIndex ? "reached" : undefined}>
                <button
                  type="button"
                  className={i < stepIndex ? "done" : undefined}
                  aria-current={tab === st.id ? "step" : undefined}
                  onClick={() => goTo(st.id)}
                >
                  <span className="step-dot">{i < stepIndex ? "✓" : i + 1}</span>
                  <span className="step-label">{remote && st.id === "layout" ? "Invite" : st.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div key={tab} className={`wizard-body ${direction > 0 ? "fwd" : "back"}`} data-step={tab} {...stepSwipe}>
          {!(remote && step.id === "layout") && (
            <div className="step-head">
              <h1 id="step-title" className="step-title">
                {step.title}
              </h1>
              {tab === "layout" && (
                <div className="mode-switch" role="group" aria-label="Who's in the booth">
                  <button
                    type="button"
                    aria-pressed={mode === "together"}
                    onClick={() => {
                      haptic("select");
                      setMode("together");
                    }}
                  >
                    <Icon name="users" size={16} />
                    Together<span className="label-long"> here</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "apart"}
                    onClick={() => {
                      haptic("select");
                      setMode("apart");
                    }}
                  >
                    <Icon name="pin" size={16} />
                    <span className="label-long">In different places</span>
                    <span className="label-short">Apart</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === "layout" && (
            <>
              {remote && view ? (
                <SharePanel
                  id={remote.id}
                  role={remote.role}
                  token={remote.token}
                  guestToken={remote.guestToken}
                  layout={layout}
                  view={view}
                  expiresAt={view.expiresAt}
                  filled={filled}
                  total={state.slots.length}
                  onClosed={remote.onClosed}
                  onRemoveMine={() => slotsForRole(layout, remote.role).forEach((i) => state.slots[i] && clearPhoto(i))}
                />
              ) : (
                <div className="layout-step">
                  {photosLocked &&
                    (finishedFree ? (
                      <FinishedFreeNote onGetPro={() => setProReason("Get Pro to keep editing this strip and to make as many apart strips as you like.")} />
                    ) : (
                      <StripLockedNote onNew={startNewStrip} />
                    ))}
                  <LayoutPicker
                    value={state.layoutId}
                    isPro={pro}
                    packs={packs}
                    onChange={(id) => (photosLocked ? tellLocked() : dispatch({ type: "layout", layoutId: id }))}
                  />
                  <p className="status layout-blurb">{layout.blurb}</p>
                </div>
              )}
            </>
          )}
          {tab === "photos" && (
            <>
              {proFromFriend && <p className="note">Your booth partner has Pro, so Pro layouts, frames and fonts are unlocked for you in this booth.</p>}
              {photosLocked &&
                    (finishedFree ? (
                      <FinishedFreeNote onGetPro={() => setProReason("Get Pro to keep editing this strip and to make as many apart strips as you like.")} />
                    ) : (
                      <StripLockedNote onNew={startNewStrip} />
                    ))}
              <PhotoPanel
                state={state}
                role={role}
                onSelect={(i) => dispatch({ type: "active", index: i })}
                onFiles={(i, f) => void handleFiles(i, f)}
                onCrop={changeCrop}
                onClear={clearPhoto}
                onOpenCamera={openCamera}
                onRetakeAll={retakeAll}
                emptyEditable={emptyEditable}
                locked={photosLocked}
              />
              {role && (
                <p className="status">
                  Need ideas? <Link href="/poses#apart">Poses for different places</Link>. The other person fills the {layout.splitLabel[otherRole]}.
                </p>
              )}
            </>
          )}
          {tab === "frame" && (
            <FramePanel
              settings={state.settings}
              onChange={changeSettings}
              isPro={pro}
              readOnly={remote?.role === "b"}
              packs={packs}
              pack={packView}
              onPack={setPackView}
              onBuyPack={(id) => void buyPack(id)}
              onGetPro={() => setProReason("Pro includes every strip pack, including each new theme of the week, plus every Pro layout, frame and font.")}
              layoutId={state.layoutId}
              onUseLayout={remote ? undefined : (id) => (photosLocked ? tellLocked() : dispatch({ type: "layout", layoutId: id }))}
            />
          )}
          {tab === "text" && (
            <TextPanel
              state={state}
              role={role}
              isPro={pro}
              stripReadOnly={remote?.role === "b"}
              onSettings={changeSettings}
              onText={changeText}
              onLabel={changeLabel}
              onSelect={(i) => dispatch({ type: "active", index: i })}
            />
          )}
          {tab === "finish" && mode === "apart" && !remote && <ApartLink
              starting={starting}
              busy={processing > 0}
              locked={locked}
              onStart={startShared}
              onBeforeSignIn={keepBeforeSignIn}
              onSignedIn={signedInHere}
            />}
          {tab === "finish" && remote && view && (
            <SharePanel
              compact
              id={remote.id}
              role={remote.role}
              token={remote.token}
              guestToken={remote.guestToken}
              layout={layout}
              view={view}
              expiresAt={view.expiresAt}
              filled={filled}
              total={state.slots.length}
              onClosed={remote.onClosed}
              onRemoveMine={() => slotsForRole(layout, remote.role).forEach((i) => state.slots[i] && clearPhoto(i))}
            />
          )}
          {tab === "finish" && (
            <FinishPanel
              state={state}
              locked={locked}
              pro={pro}
              onNeedPro={() => {
                setStripGate(true);
                setProReason("This strip uses some Pro things.");
              }}
              onGetPro={() => setProReason("Pro removes the credit line and unlocks every layout, frame and font.")}
              proItems={locked ? proItemsList : null}
              actionSlot={actionSlot}
              hosted={hosted}
              onHosted={setHosted}
              onCommit={() => {
                setCommitted(true);
                // A free apart strip is final from here; Pro booths stay editable.
                if (remote && !pro) {
                  sessionApi
                    .finish(remote.id, remote.token)
                    .then(setView)
                    .catch(() => undefined);
                }
              }}
              remote={
                remote && view
                  ? {
                      id: remote.id,
                      token: remote.token,
                      role: remote.role,
                      gallery: view.gallery,
                      refresh: refreshView,
                    }
                  : null
              }
            />
          )}
        </div>

        <div className="wizard-nav">
          <button type="button" className="btn" onClick={() => goTo(STEPS[stepIndex - 1].id)} disabled={stepIndex === 0}>
            Back
          </button>
          <span className="wizard-count">
            Step {stepIndex + 1} of {STEPS.length}
          </span>
          {stepIndex < STEPS.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={() => goTo(STEPS[stepIndex + 1].id)} aria-label={`Next: ${STEPS[stepIndex + 1].label}`}>
              <span>
                Next<span className="label-roomy">: {STEPS[stepIndex + 1].label}</span>
              </span>
            </button>
          ) : (
            <div className="wizard-action" ref={setActionSlot} />
          )}
        </div>
      </section>

      <CameraDialog
        open={cameraOpen}
        targets={cameraTargets}
        onCapture={(i, p) => placePhoto(i, p)}
        onClose={() => {
          setCameraOpen(false);
          setCameraStart(null);
        }}
        start={cameraStart}
        filter={state.settings.filter}
        onFilter={remote?.role === "b" ? undefined : (filter) => changeSettings({ filter })}
        isPro={pro}
        onNeedPro={(reason) => setProReason(reason)}
      />
      <StripViewer
        open={viewerSrc !== null}
        onClose={closeViewer}
        src={viewerSrc}
        alt={`Your ${layout.name.toLowerCase()}, ${filled} of ${state.slots.length} squares filled`}
      />
      <ProDialog
        open={proReason !== null}
        reason={proReason ?? undefined}
        preview={proPreview}
        onClose={() => {
          setProReason(null);
          setProPreview(null);
          setStripGate(false);
        }}
      >
        {stripGate ? proItemsList : null}
      </ProDialog>
    </div>
  );
}

/** Apart mode on the last step: makes the private link once, then the shared booth takes over. */
function ApartLink({
  starting,
  busy,
  locked,
  onStart,
  onBeforeSignIn,
  onSignedIn,
}: {
  starting: boolean;
  busy: boolean;
  locked: boolean;
  onStart: () => void;
  onBeforeSignIn: () => Promise<void>;
  onSignedIn: () => void;
}) {
  const [asked, setAsked] = useState(false);
  const account = useAccount();
  const needsSignIn = account.enabled && (!account.loaded || !account.signedIn);
  useEffect(() => {
    // Signed in without leaving the page, so the copy kept for the trip isn't needed.
    if (account.signedIn) onSignedIn();
  }, [account.signedIn, onSignedIn]);
  useEffect(() => {
    if (asked || locked || busy || needsSignIn) return;
    // Starting the shared booth is a one-off side effect of reaching this step.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAsked(true);
    onStart();
  }, [asked, locked, busy, needsSignIn, onStart]);
  if (account.enabled && account.loaded && !account.signedIn) {
    return (
      <div className="apart-signin">
        <h3>Sign in to get your link</h3>
        <p>Your link opens this strip for one person. Signing in is how we keep it that way:</p>
        <ul>
          <li>Your half and theirs each belong to one account, so a forwarded link can&apos;t let anyone else in.</li>
          <li>We let you know when your person has added their photos.</li>
          <li>If either of you has Pro, the other gets it too.</li>
        </ul>
        <p className="apart-signin-safe">
          <Icon name="lock" size={16} />
          <span>
            Your photos stay private between you two. We never look at, scan or sell them, and the booth and its photos are deleted after 24 hours. We
            only keep your account id and email. <Link href="/privacy#accounts">Privacy details</Link>
          </span>
        </p>
        <SignInToKeep className="btn btn-primary" onBeforeSignIn={onBeforeSignIn}>
          Sign in and get my link
        </SignInToKeep>
      </div>
    );
  }
  return (
    <div className="apart-link" role="status">
      <Icon name="link" size={20} />
      {locked ? (
        <button type="button" className="btn btn-small" onClick={onStart}>
          Unlock Pro to share this strip
        </button>
      ) : (
        <span>{busy ? "Adding your photos…" : starting || !asked ? "Making your private link…" : "Opening your shared strip…"}</span>
      )}
    </div>
  );
}

function FinishedFreeNote({ onGetPro }: { onGetPro: () => void }) {
  return (
    <div className="strip-locked" role="status">
      <Icon name="check" size={18} />
      <p>
        <strong>Strip finished.</strong> Your free apart strip has been printed, downloaded or shared, so it stays as it is. You can still download
        and print it again.
      </p>
      <button type="button" className="btn btn-small btn-primary" onClick={onGetPro}>
        Get Pro to edit
      </button>
    </div>
  );
}

function StripLockedNote({ onNew }: { onNew: () => void }) {
  return (
    <div className="strip-locked" role="status">
      <Icon name="check" size={18} />
      <p>
        <strong>Photos set.</strong> You&apos;ve saved or shared this strip, so its photos and layout stay as they are. Frame, filter and text changes update
        the same strip.
      </p>
      <button type="button" className="btn btn-small" onClick={onNew}>
        Start a new strip
      </button>
    </div>
  );
}
