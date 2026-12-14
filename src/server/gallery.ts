import "server-only";
import type { GalleryCard, GalleryManageView, GalleryReceipt, GalleryStatus, SessionGalleryView } from "@/lib/api-types";
import { randomId } from "@/lib/ids";
import { looksLikeJpeg, MAX_UPLOAD_BYTES } from "@/lib/image";
import type { Role } from "@/lib/layouts";
import { sha256Hex, tokenMatchesHash } from "./crypto";
import { HttpError } from "./http";
import { setGalleryId, type Deps, type SessionContext } from "./sessions";

/**
 * Public gallery, strictly opt-in.
 * - "awaiting": one person in a two-person strip said yes; waiting on the other.
 * - "pending": everyone agreed; waiting for a human moderator.
 * - "approved": visible on /gallery.
 * Rejected or withdrawn entries are deleted outright, photo included.
 */
export const GALLERY_PENDING_TTL_DAYS = 30;
const PENDING = "sbs:gal:pending";
const APPROVED = "sbs:gal:approved";
const key = (id: string) => `sbs:gal:${id}`;

export interface GalleryEntry {
  id: string;
  status: GalleryStatus;
  caption: string;
  createdAt: number;
  reviewedAt: number | null;
  pathname: string;
  consent: { a: boolean; b: boolean | null };
  manage: { a: string | null; b: string | null };
  sessionId: string | null;
  /** Signed-in accounts that offered or agreed to this strip, for review emails. */
  owners?: string[];
}

/** Unapproved records expire alongside their photo; approved ones stay until withdrawn. */
async function save(deps: Deps, entry: GalleryEntry) {
  const ttlSeconds = entry.status === "approved" ? undefined : GALLERY_PENDING_TTL_DAYS * 24 * 60 * 60;
  await deps.kv.set(key(entry.id), JSON.stringify(entry), ttlSeconds ? { ttlSeconds } : undefined);
}

export async function getEntry(deps: Deps, id: string): Promise<GalleryEntry | null> {
  const raw = await deps.kv.get(key(id));
  return raw ? (JSON.parse(raw) as GalleryEntry) : null;
}

function validateImage(bytes: Uint8Array) {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new HttpError(413, "That image is too large.");
  if (!looksLikeJpeg(bytes)) throw new HttpError(415, "The strip must be sent as JPEG.");
}

async function storeImage(deps: Deps, id: string, bytes: Uint8Array): Promise<string> {
  const pathname = `gallery/${id}.jpg`;
  await deps.blob.put(pathname, bytes, { ttlDays: GALLERY_PENDING_TTL_DAYS });
  return pathname;
}

/** Strip made on one device: the submitter confirms everyone pictured agreed. */
export async function submitTogether(deps: Deps, bytes: Uint8Array, caption: string, ownerId: string | null = null): Promise<GalleryReceipt> {
  validateImage(bytes);
  const id = randomId(16);
  const manageToken = randomId(24);
  const entry: GalleryEntry = {
    id,
    status: "pending",
    caption,
    createdAt: (deps.now ?? Date.now)(),
    reviewedAt: null,
    pathname: await storeImage(deps, id, bytes),
    consent: { a: true, b: null },
    manage: { a: sha256Hex(manageToken), b: null },
    sessionId: null,
    owners: ownerId ? [ownerId] : [],
  };
  await save(deps, entry);
  await deps.kv.zadd(PENDING, entry.createdAt, id);
  return { entryId: id, manageToken, status: entry.status };
}

/** First person in a shared booth proposes the finished strip for the gallery. */
export async function submitFromSession(deps: Deps, ctx: SessionContext, bytes: Uint8Array): Promise<GalleryReceipt> {
  validateImage(bytes);
  if (ctx.meta.galleryId && (await getEntry(deps, ctx.meta.galleryId))) {
    throw new HttpError(409, "This strip has already been offered to the gallery.");
  }
  const id = randomId(16);
  const manageToken = randomId(24);
  const other: Role = ctx.role === "a" ? "b" : "a";
  const entry: GalleryEntry = {
    id,
    status: "awaiting",
    caption: ctx.meta.settings.caption,
    createdAt: (deps.now ?? Date.now)(),
    reviewedAt: null,
    pathname: await storeImage(deps, id, bytes),
    consent: { [ctx.role]: true, [other]: false } as GalleryEntry["consent"],
    manage: { [ctx.role]: sha256Hex(manageToken), [other]: null } as GalleryEntry["manage"],
    sessionId: ctx.meta.id,
    owners: [ctx.meta.users?.a, ctx.meta.users?.b].filter((u): u is string => Boolean(u)),
  };
  await save(deps, entry);
  await setGalleryId(deps, ctx, id);
  return { entryId: id, manageToken, status: entry.status };
}

/** The second person agrees. Only once both agree does it go to the moderator. */
export async function consentFromSession(deps: Deps, ctx: SessionContext): Promise<GalleryReceipt> {
  const entry = ctx.meta.galleryId ? await getEntry(deps, ctx.meta.galleryId) : null;
  if (!entry) throw new HttpError(404, "There's nothing waiting for your OK.");
  const manageToken = randomId(24);
  entry.consent[ctx.role] = true;
  entry.manage[ctx.role] = sha256Hex(manageToken);
  const everyoneAgreed = entry.consent.a && entry.consent.b !== false;
  if (entry.status === "awaiting" && everyoneAgreed) {
    entry.status = "pending";
    await deps.kv.zadd(PENDING, (deps.now ?? Date.now)(), entry.id);
  }
  await save(deps, entry);
  return { entryId: entry.id, manageToken, status: entry.status };
}

/** Either person saying no (or changing their mind) removes the strip completely. */
export async function removeEntry(deps: Deps, entry: GalleryEntry): Promise<void> {
  await deps.blob.del([entry.pathname]);
  await deps.kv.del(key(entry.id));
  await deps.kv.zrem(PENDING, entry.id);
  await deps.kv.zrem(APPROVED, entry.id);
}

export async function declineFromSession(deps: Deps, ctx: SessionContext): Promise<void> {
  const entry = ctx.meta.galleryId ? await getEntry(deps, ctx.meta.galleryId) : null;
  if (entry) await removeEntry(deps, entry);
  await setGalleryId(deps, ctx, null);
}

export function manageRole(entry: GalleryEntry, token: string | null): Role | null {
  if (tokenMatchesHash(token, entry.manage.a)) return "a";
  if (tokenMatchesHash(token, entry.manage.b)) return "b";
  return null;
}

export async function requireManaged(deps: Deps, id: string, token: string | null): Promise<GalleryEntry> {
  const entry = await getEntry(deps, id);
  if (!entry || !manageRole(entry, token)) throw new HttpError(404, "We couldn't find that strip. It may already be removed.");
  return entry;
}

export function toManageView(e: GalleryEntry): GalleryManageView {
  return { id: e.id, status: e.status, caption: e.caption, createdAt: e.createdAt, consent: e.consent };
}

export function toSessionView(e: GalleryEntry): SessionGalleryView {
  return { entryId: e.id, status: e.status, consent: e.consent };
}

export async function review(deps: Deps, id: string, decision: "approve" | "reject"): Promise<GalleryEntry> {
  const entry = await getEntry(deps, id);
  if (!entry) throw new HttpError(404, "Already gone.");
  if (entry.status !== "pending") throw new HttpError(409, "This strip isn't waiting for review.");
  if (decision === "reject") {
    await removeEntry(deps, entry);
    return entry;
  }
  const now = (deps.now ?? Date.now)();
  entry.status = "approved";
  entry.reviewedAt = now;
  await deps.blob.setTtl(entry.pathname, null);
  await save(deps, entry);
  await deps.kv.zrem(PENDING, id);
  await deps.kv.zadd(APPROVED, now, id);
  return entry;
}

async function entriesFrom(deps: Deps, ids: string[]): Promise<GalleryEntry[]> {
  const entries = await Promise.all(ids.map((id) => getEntry(deps, id)));
  return entries.filter((e): e is GalleryEntry => e !== null);
}

export async function listApproved(deps: Deps, offset: number, limit: number): Promise<{ items: GalleryCard[]; total: number }> {
  const ids = await deps.kv.zrevrange(APPROVED, offset, offset + limit - 1);
  const entries = await entriesFrom(deps, ids);
  return {
    items: entries
      .filter((e) => e.status === "approved")
      .map((e) => ({ id: e.id, caption: e.caption, approvedAt: e.reviewedAt ?? e.createdAt })),
    total: await deps.kv.zcard(APPROVED),
  };
}

export async function listPending(deps: Deps, limit = 50): Promise<GalleryManageView[]> {
  const ids = await deps.kv.zrevrange(PENDING, 0, limit - 1);
  return (await entriesFrom(deps, ids)).filter((e) => e.status === "pending").map(toManageView);
}
