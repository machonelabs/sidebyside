import { audit } from "@/server/audit";
import { MAX_UPLOAD_BYTES } from "@/lib/image";
import { deps, imageResponse, requireId, viewer } from "@/server/deps";
import { consentFromSession, declineFromSession, getEntry, submitFromSession } from "@/server/gallery";
import { mailGalleryOwners } from "@/server/galleryMail";
import { accessKey, enforceLimit, guardMutation, handle, HttpError, json, readBytes } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import type { KV } from "@/server/kv";
import { requireSession } from "@/server/sessions";

type Ctx = { params: Promise<{ id: string }> };

async function load(req: Request, ctx: Ctx) {
  const d = deps();
  const session = await requireSession(d, requireId((await ctx.params).id), accessKey(req), await viewer());
  return { d, session };
}

function requireConsent(req: Request) {
  if (req.headers.get("x-gallery-consent") !== "i-agree") throw new HttpError(400, "Consent is required.");
}

/** Lets the other person see exactly which strip they're being asked to share. */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const { d, session } = await load(req, ctx);
  const entry = session.meta.galleryId ? await getEntry(d, session.meta.galleryId) : null;
  const file = entry ? await d.blob.read(entry.pathname) : null;
  if (!file) throw new HttpError(404, "Nothing has been offered to the gallery.");
  return imageResponse(file.stream, file.size, "private, no-store");
});

/** First person offers the finished strip (JPEG body). Requires an explicit consent header. */
export const POST = handle(async (req: Request, ctx: Ctx) => {
  await guardMutation(req, LIMITS.gallerySubmit);
  requireConsent(req);
  const { d, session } = await load(req, ctx);
  const receipt = await submitFromSession(d, session, await readBytes(req, MAX_UPLOAD_BYTES));
  await galleryLog(d.kv, "gallery.offered", receipt.entryId);
  return json(receipt, { status: 201 });
});

/** Second person agrees. */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  await guardMutation(req, LIMITS.mutate);
  requireConsent(req);
  const { d, session } = await load(req, ctx);
  const receipt = await consentFromSession(d, session);
  await galleryLog(d.kv, "gallery.agreed", receipt.entryId);
  if (receipt.status === "pending") {
    const entry = await getEntry(d, receipt.entryId);
    if (entry) await mailGalleryOwners(d.kv, entry, "gallerySubmitted");
  }
  return json(receipt);
});

/** Either person says no: the strip and its copy are deleted. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  await guardMutation(req, LIMITS.mutate);
  const { d, session } = await load(req, ctx);
  await declineFromSession(d, session);
  await galleryLog(d.kv, "gallery.declined", session.meta.galleryId ?? session.meta.id);
  return json({ removed: true });
});

async function galleryLog(kv: KV, action: string, target: string) {
  await audit(kv, { category: "content", action, user: (await viewer()).userId, target });
}
