import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/auth";
import { deps, requireId } from "@/server/deps";
import { review } from "@/server/gallery";
import { mailGalleryOwners } from "@/server/galleryMail";
import { assertSameOrigin, handle, json, readBody } from "@/server/http";
import { reviewSchema } from "@/server/validation";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (req: Request, { params }: Ctx) => {
  assertSameOrigin(req);
  await requireAdmin(req);
  const { decision } = await readBody(req, reviewSchema, "Choose approve or reject.");
  const d = deps();
  const id = requireId((await params).id);
  const entry = await review(d, id, decision);
  await audit(d.kv, { category: "admin", action: decision === "approve" ? "gallery.approved" : "gallery.rejected", actor: "admin", target: id });
  await mailGalleryOwners(d.kv, entry, decision === "approve" ? "galleryApproved" : "galleryRejected");
  return json({ ok: true });
});
