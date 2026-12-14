import { MAX_UPLOAD_BYTES } from "@/lib/image";
import { audit } from "@/server/audit";
import { deps } from "@/server/deps";
import { currentUserId } from "@/server/user";
import { listApproved, submitTogether } from "@/server/gallery";
import { mailGalleryOwners } from "@/server/galleryMail";
import { captionHeader, enforceLimit, guardMutation, handle, HttpError, json, readBytes } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { captionSchema } from "@/server/validation";

const PAGE_SIZE = 24;

export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  const offset = Math.max(0, Math.min(10_000, Math.floor(Number(new URL(req.url).searchParams.get("offset"))) || 0));
  const page = await listApproved(deps(), offset, PAGE_SIZE);
  return json({ ...page, offset, pageSize: PAGE_SIZE });
});

/**
 * Submits a strip made on one device. The submitter must tick that everyone
 * pictured agreed; that arrives as an explicit header rather than a default.
 */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.gallerySubmit);
  if (req.headers.get("x-gallery-consent") !== "everyone-agreed") throw new HttpError(400, "Consent is required.");
  const caption = captionHeader(req, captionSchema);
  const d = deps();
  const userId = await currentUserId();
  const receipt = await submitTogether(d, await readBytes(req, MAX_UPLOAD_BYTES), caption, userId);
  await audit(d.kv, { category: "content", action: "gallery.submitted", user: userId, target: receipt.entryId });
  if (userId) await mailGalleryOwners(d.kv, { id: receipt.entryId, owners: [userId] }, "gallerySubmitted");
  return json(receipt, { status: 201 });
});
