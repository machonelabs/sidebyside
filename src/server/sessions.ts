import "server-only";
import type { CreateSessionResponse, SessionGalleryView, SessionView, SlotInfo, StripSettings } from "@/lib/api-types";
import { getFrame } from "@/lib/frames";
import { DEFAULT_CROP, normalizeCrop, type Crop } from "@/lib/geometry";
import { randomId } from "@/lib/ids";
import { looksLikeJpeg, MAX_UPLOAD_BYTES } from "@/lib/image";
import { canEditSlot, getLayout, type Role } from "@/lib/layouts";
import { mergeLabels, normalizeSettings, settingsUsePro } from "@/lib/settings";
import { textUsesPro } from "@/lib/text";
import type { BlobStore } from "./blob";
import { sha256Hex, tokenMatchesHash } from "./crypto";
import { HttpError } from "./http";
import type { KV } from "./kv";

/** Shared booths live for exactly one day. */
export const SESSION_TTL_SECONDS = 24 * 60 * 60;
/** Vercel Blob's shortest auto-delete period, as a backstop to our own clean-up. */
export const SESSION_BLOB_TTL_DAYS = 1;

export interface Deps {
  kv: KV;
  blob: BlobStore;
  now?: () => number;
}

export interface StoredMeta {
  id: string;
  layoutId: string;
  settings: StripSettings;
  createdAt: number;
  expiresAt: number;
  creatorHash: string;
  guestHash: string;
  galleryId: string | null;
  /** Who in this booth has Pro. If anyone does, the whole booth gets Pro features. */
  pro?: { a?: boolean; b?: boolean };
  /** The signed-in account behind each half. Kept in its own hash field (user:a, user:b) so meta rewrites can't lose it. */
  users?: { a?: string; b?: string };
  /** Pro has been passed between the two accounts (or there was nothing to pass). */
  proShared?: boolean;
  /** A free strip that was printed, downloaded or shared. It stays as it is unless someone in the booth has Pro. */
  finished?: boolean;
}

export interface StoredSlot {
  pathname: string;
  version: string;
  crop: Crop;
}

export interface SessionContext {
  meta: StoredMeta;
  slots: Map<number, StoredSlot>;
  role: Role;
  /** This request was the first time the account opened its half. */
  joined?: boolean;
}

/** Who is asking. With accounts on, every booth half belongs to exactly one signed-in account. */
export interface Viewer {
  userId: string | null;
  accountsOn: boolean;
}

export const otherRole = (role: Role): Role => (role === "a" ? "b" : "a");

const key = (id: string) => `sbs:sess:${id}`;
/** Set once an account has started its one free apart strip. */
const freeApartKey = (userId: string) => `sbs:free:apart:${userId}`;

/** Whether this account has used its free apart strip. */
export async function usedFreeApart(kv: KV, userId: string): Promise<boolean> {
  return (await kv.get(freeApartKey(userId))) !== null;
}

/** A finished free strip can't change until someone in the booth has Pro. */
function assertNotFinished(ctx: SessionContext, callerIsPro = false) {
  if (ctx.meta.finished && !callerIsPro && !boothHasPro(ctx.meta)) {
    throw new HttpError(423, "This free strip is finished, so it can't change any more. Get Pro to keep editing it and make more.");
  }
}

/**
 * Called when a strip is printed, downloaded or shared. Free strips are then set for good;
 * with Pro in the booth nothing is locked.
 */
export async function finishStrip(deps: Deps, ctx: SessionContext, callerIsPro: boolean): Promise<void> {
  if (ctx.meta.finished || callerIsPro || boothHasPro(ctx.meta)) return;
  ctx.meta = { ...ctx.meta, finished: true };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
}
const slotField = (i: number) => `slot:${i}`;
const userField = (r: Role) => `user:${r}`;

export async function createSession(
  deps: Deps,
  input: { layoutId: string; settings: StripSettings },
  isPro: boolean,
  viewer?: Viewer,
): Promise<CreateSessionResponse> {
  if (viewer?.accountsOn && !viewer.userId) throw new HttpError(401, "Sign in to make a shared link.");
  const layout = getLayout(input.layoutId);
  const settings = normalizeSettings(input.settings, layout);
  if (settingsUsePro(settings, layout.id) && !isPro) {
    throw new HttpError(402, "That setup uses Pro layouts, frames or text styles.");
  }
  // Each free account gets one apart strip. More need Pro.
  if (!isPro && viewer?.userId && !(await deps.kv.set(freeApartKey(viewer.userId), String((deps.now ?? Date.now)()), { nx: true }))) {
    throw new HttpError(402, "Your free apart strip is already used. Get Pro to make as many as you like.");
  }
  const now = (deps.now ?? Date.now)();
  const id = randomId(16);
  const creatorToken = randomId(24);
  const guestToken = randomId(24);
  const meta: StoredMeta = {
    id,
    layoutId: layout.id,
    settings,
    createdAt: now,
    expiresAt: now + SESSION_TTL_SECONDS * 1000,
    creatorHash: sha256Hex(creatorToken),
    guestHash: sha256Hex(guestToken),
    galleryId: null,
    pro: isPro ? { a: true } : undefined,
  };
  await deps.kv.hset(key(id), { meta: JSON.stringify(meta), ...(viewer?.userId ? { [userField("a")]: viewer.userId } : {}) });
  await deps.kv.expire(key(id), SESSION_TTL_SECONDS);
  return { id, creatorToken, guestToken, expiresAt: meta.expiresAt };
}

export async function loadSession(deps: Deps, id: string): Promise<{ meta: StoredMeta; slots: Map<number, StoredSlot> } | null> {
  const raw = await deps.kv.hgetall(key(id));
  if (!raw?.meta) return null;
  const stored = JSON.parse(raw.meta) as StoredMeta;
  // Older booths were saved before text styling existed; fill in defaults.
  const users = { ...(raw[userField("a")] ? { a: raw[userField("a")] } : {}), ...(raw[userField("b")] ? { b: raw[userField("b")] } : {}) };
  const meta: StoredMeta = { ...stored, settings: normalizeSettings(stored.settings, getLayout(stored.layoutId)), users };
  // Redis expiry is the real guard; this covers clock edges and the in-memory store.
  if (meta.expiresAt <= (deps.now ?? Date.now)()) return null;
  const slots = new Map<number, StoredSlot>();
  for (const [field, value] of Object.entries(raw)) {
    if (field.startsWith("slot:")) slots.set(Number(field.slice(5)), JSON.parse(value) as StoredSlot);
  }
  return { meta, slots };
}

export function roleForToken(meta: StoredMeta, token: string | null): Role | null {
  if (tokenMatchesHash(token, meta.creatorHash)) return "a";
  if (tokenMatchesHash(token, meta.guestHash)) return "b";
  return null;
}

function roleForUser(meta: StoredMeta, userId: string | null): Role | null {
  if (!userId) return null;
  if (meta.users?.a === userId) return "a";
  if (meta.users?.b === userId) return "b";
  return null;
}

/**
 * Loads a session for the bearer token, or for the signed-in account already tied to it.
 * Same 404 for "missing" and "wrong token" so ids can't be probed.
 * With accounts on, the first account to open a half keeps it; nobody else can use that link.
 */
export async function requireSession(deps: Deps, id: string, token: string | null, viewer?: Viewer): Promise<SessionContext> {
  const loaded = await loadSession(deps, id);
  const role = loaded ? (roleForToken(loaded.meta, token) ?? roleForUser(loaded.meta, viewer?.userId ?? null)) : null;
  if (!loaded || !role) throw new HttpError(404, "This booth has closed or the link is incomplete.");
  const ctx: SessionContext = { ...loaded, role };
  if (!viewer?.accountsOn) return ctx;

  if (!viewer.userId) throw new HttpError(401, role === "b" ? "Sign in to add your photos." : "Sign in to open your booth.");
  const owner = ctx.meta.users?.[role];
  if (owner === viewer.userId) return ctx;
  if (owner)
    throw new HttpError(
      403,
      role === "b" ? "Someone else already opened this link. Ask your person for a new booth." : "This booth belongs to another account.",
    );
  if (ctx.meta.users?.[otherRole(role)] === viewer.userId) throw new HttpError(409, "That's your own booth. Send this link to your person instead.");

  if (!(await deps.kv.hsetnx(key(ctx.meta.id), userField(role), viewer.userId))) {
    // Someone else opened the same half a moment earlier.
    if ((await deps.kv.hget(key(ctx.meta.id), userField(role))) !== viewer.userId)
      throw new HttpError(403, "Someone else already opened this link. Ask your person for a new booth.");
    return { ...ctx, meta: { ...ctx.meta, users: { ...ctx.meta.users, [role]: viewer.userId } } };
  }
  ctx.meta = { ...ctx.meta, users: { ...ctx.meta.users, [role]: viewer.userId } };
  return { ...ctx, joined: true };
}

/** Every square for this person has a photo. */
export function halfDone(meta: StoredMeta, slots: Map<number, StoredSlot>, role: Role): boolean {
  const layout = getLayout(meta.layoutId);
  return layout.owners.every((owner, i) => owner !== role || slots.has(i));
}

/** Whether this account started the booth and it's still open. */
export async function isBoothCreator(deps: Deps, id: string, userId: string): Promise<boolean> {
  const loaded = await loadSession(deps, id);
  return loaded?.meta.users?.a === userId;
}

/** The creator's booth is open and the other person hasn't filled their half yet. */
export async function waitingOnGuest(deps: Deps, id: string, userId: string): Promise<boolean> {
  const loaded = await loadSession(deps, id);
  return loaded?.meta.users?.a === userId && !halfDone(loaded.meta, loaded.slots, "b");
}

/**
 * Makes a fresh invite link for the creator, for when the old one isn't on this device.
 * Only a hash is stored, so the old link can't be rebuilt; it stops working.
 */
export async function renewGuestKey(deps: Deps, ctx: SessionContext): Promise<string> {
  if (ctx.role !== "a") throw new HttpError(403, "Only the person who started the booth can make a new link.");
  if (halfDone(ctx.meta, ctx.slots, "b")) throw new HttpError(409, "Your person has already added their photos.");
  const guestToken = randomId(24);
  ctx.meta = { ...ctx.meta, guestHash: sha256Hex(guestToken) };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
  return guestToken;
}

export async function markProShared(deps: Deps, ctx: SessionContext) {
  ctx.meta = { ...ctx.meta, proShared: true };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
}

export function toView(ctx: SessionContext, gallery: SessionGalleryView | null): SessionView {
  const layout = getLayout(ctx.meta.layoutId);
  const slots: SlotInfo[] = layout.owners.map((owner, index) => {
    const s = ctx.slots.get(index);
    return { index, owner, version: s?.version ?? null, crop: s ? normalizeCrop(s.crop) : DEFAULT_CROP };
  });
  return {
    id: ctx.meta.id,
    layoutId: ctx.meta.layoutId,
    settings: ctx.meta.settings,
    role: ctx.role,
    createdAt: ctx.meta.createdAt,
    expiresAt: ctx.meta.expiresAt,
    slots,
    gallery,
    boothPro: boothHasPro(ctx.meta),
    finished: Boolean(ctx.meta.finished) && !boothHasPro(ctx.meta),
  };
}

/**
 * Re-applies the booth's expiry after a write. If the booth was deleted while
 * an upload was in flight, this makes the stray record expire on schedule too.
 */
async function keepExpiry(deps: Deps, ctx: SessionContext) {
  const seconds = Math.max(1, Math.ceil((ctx.meta.expiresAt - (deps.now ?? Date.now)()) / 1000));
  await deps.kv.expire(key(ctx.meta.id), seconds);
}

function assertCanEdit(ctx: SessionContext, index: number) {
  const layout = getLayout(ctx.meta.layoutId);
  if (!canEditSlot(layout, index, ctx.role)) {
    throw new HttpError(403, "That square belongs to the other person.");
  }
}

export async function putSlotPhoto(deps: Deps, ctx: SessionContext, index: number, bytes: Uint8Array, crop: Crop = DEFAULT_CROP) {
  assertNotFinished(ctx);
  assertCanEdit(ctx, index);
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new HttpError(413, "That photo is too large.");
  if (!looksLikeJpeg(bytes)) throw new HttpError(415, "Photos must be sent as JPEG.");

  const version = randomId(8);
  const pathname = `sessions/${ctx.meta.id}/${index}-${version}.jpg`;
  await deps.blob.put(pathname, bytes, { ttlDays: SESSION_BLOB_TTL_DAYS });
  const previous = ctx.slots.get(index);
  const slot: StoredSlot = { pathname, version, crop: normalizeCrop(crop) };
  await deps.kv.hset(key(ctx.meta.id), { [slotField(index)]: JSON.stringify(slot) });
  await keepExpiry(deps, ctx);
  ctx.slots.set(index, slot);
  if (previous) await deps.blob.del([previous.pathname]).catch(() => undefined);
  return slot;
}

export async function setSlotCrop(deps: Deps, ctx: SessionContext, index: number, crop: Crop) {
  assertNotFinished(ctx);
  assertCanEdit(ctx, index);
  const slot = ctx.slots.get(index);
  if (!slot) throw new HttpError(404, "That square is empty.");
  const next = { ...slot, crop: normalizeCrop(crop) };
  await deps.kv.hset(key(ctx.meta.id), { [slotField(index)]: JSON.stringify(next) });
  await keepExpiry(deps, ctx);
  ctx.slots.set(index, next);
}

export async function clearSlot(deps: Deps, ctx: SessionContext, index: number) {
  assertNotFinished(ctx);
  assertCanEdit(ctx, index);
  const slot = ctx.slots.get(index);
  if (!slot) return;
  await deps.kv.hdel(key(ctx.meta.id), slotField(index));
  ctx.slots.delete(index);
  await deps.blob.del([slot.pathname]);
}

/**
 * The creator controls the frame, filter and caption. Each person controls the
 * words on their own squares. Pro is checked only for what this caller changes,
 * so a guest isn't blocked by a Pro font the creator picked.
 */
export async function updateSettings(deps: Deps, ctx: SessionContext, patch: Partial<StripSettings>, callerIsPro: boolean) {
  assertNotFinished(ctx, callerIsPro);
  const isPro = callerIsPro || boothHasPro(ctx.meta);
  const layout = getLayout(ctx.meta.layoutId);
  const { labels: labelPatch, ...rest } = patch;
  const touchesStrip = Object.keys(rest).length > 0;
  if (touchesStrip && ctx.role !== "a") {
    throw new HttpError(403, "Only the person who started the booth can change the frame and caption.");
  }
  if (!isPro) {
    if (rest.frameId && getFrame(rest.frameId).pro) throw new HttpError(402, "That frame is part of Pro.");
    if (rest.text && textUsesPro(rest.text, [])) throw new HttpError(402, "That font or colour is part of Pro.");
  }

  const current = ctx.meta.settings;
  let labels = current.labels;
  if (labelPatch) {
    labels = mergeLabels(layout, current.labels, labelPatch, ctx.role);
    const mine = labels.filter((_, i) => layout.owners[i] === ctx.role);
    if (!isPro && mine.some(Boolean)) throw new HttpError(402, "Words on photos are part of Pro.");
  }
  const next = normalizeSettings({ ...current, ...rest, labels }, layout);
  ctx.meta = { ...ctx.meta, settings: next };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
}

export function boothHasPro(meta: StoredMeta): boolean {
  return Boolean(meta.pro?.a || meta.pro?.b);
}

/** Records that this person has Pro, which unlocks Pro features for everyone in the booth. */
export async function markPro(deps: Deps, ctx: SessionContext) {
  if (ctx.meta.pro?.[ctx.role]) return;
  ctx.meta = { ...ctx.meta, pro: { ...ctx.meta.pro, [ctx.role]: true } };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
}

export async function setGalleryId(deps: Deps, ctx: SessionContext, galleryId: string | null) {
  ctx.meta = { ...ctx.meta, galleryId };
  await deps.kv.hset(key(ctx.meta.id), { meta: JSON.stringify(ctx.meta) });
}

export async function readSlot(deps: Deps, ctx: SessionContext, index: number) {
  const slot = ctx.slots.get(index);
  if (!slot) throw new HttpError(404, "That square is empty.");
  const file = await deps.blob.read(slot.pathname);
  if (!file) throw new HttpError(404, "That photo has already been deleted.");
  return { ...file, version: slot.version };
}

/** Deletes every photo and the session record right away. Only the creator can do this. */
export async function destroySession(deps: Deps, ctx: SessionContext) {
  if (ctx.role !== "a") throw new HttpError(403, "Only the person who started the booth can delete it.");
  // Re-read so photos the other person added after this request began are deleted too.
  const fresh = await loadSession(deps, ctx.meta.id);
  const slots = new Map([...ctx.slots, ...(fresh?.slots ?? [])]);
  await deps.kv.del(key(ctx.meta.id));
  await deps.blob.del([...slots.values()].map((s) => s.pathname));
}
