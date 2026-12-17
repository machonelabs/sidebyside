import { after } from "next/server";
import { isProRequest } from "@/server/auth";
import { announceJoined, sharePro } from "@/server/boothNews";
import { audit } from "@/server/audit";
import { deps, requireId, viewer } from "@/server/deps";
import { getEntry, toSessionView } from "@/server/gallery";
import { accessKey, enforceLimit, guardMutation, handle, json, readBody } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { assertPacksAllowed } from "@/server/packs";
import { boothHasPro, destroySession, markPro, requireSession, toView, updateSettings } from "@/server/sessions";
import { deliver, siteOrigin } from "@/server/notify";
import { settingsPatchSchema } from "@/server/validation";

type Ctx = { params: Promise<{ id: string }> };

async function load(req: Request, params: Ctx["params"]) {
  const d = deps();
  return { d, session: await requireSession(d, requireId((await params).id), accessKey(req), await viewer()) };
}

export const GET = handle(async (req: Request, { params }: Ctx) => {
  await enforceLimit(req, LIMITS.read);
  const { d, session } = await load(req, params);
  if (await isProRequest()) await markPro(d, session);
  const send = deliver(d.kv, siteOrigin(req));
  after(async () => {
    await announceJoined(d, session, send);
    await sharePro(d, session, send);
  });
  const entry = session.meta.galleryId ? await getEntry(d, session.meta.galleryId) : null;
  return json(toView(session, entry ? toSessionView(entry) : null));
});

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  await guardMutation(req, LIMITS.upload);
  const { d, session } = await load(req, params);
  const patch = await readBody(req, settingsPatchSchema, "Those settings aren't valid.");
  const isPro = await isProRequest();
  // A new frame from a strip pack needs that pack (or Pro from either person in the booth).
  if (patch.frameId) await assertPacksAllowed(d.kv, { frameId: patch.frameId }, session.meta.layoutId, isPro || boothHasPro(session.meta), (await viewer()).userId);
  await updateSettings(d, session, patch, isPro);
  return json(toView(session, null));
});

/** Deletes every photo in the booth immediately. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  await guardMutation(req, LIMITS.mutate);
  const { d, session } = await load(req, params);
  await destroySession(d, session);
  await audit(d.kv, { category: "content", action: "booth.deleted", user: (await viewer()).userId, target: session.meta.id });
  return json({ deleted: true });
});
