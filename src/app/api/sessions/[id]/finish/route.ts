import { isProRequest } from "@/server/auth";
import { audit } from "@/server/audit";
import { deps, requireId, viewer } from "@/server/deps";
import { accessKey, guardMutation, handle, json } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { finishStrip, requireSession, toView } from "@/server/sessions";

type Ctx = { params: Promise<{ id: string }> };

/** The strip was printed, downloaded or shared. A free strip is set for good from here. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  await guardMutation(req, LIMITS.mutate);
  const d = deps();
  const who = await viewer();
  const session = await requireSession(d, requireId((await params).id), accessKey(req), who);
  const wasFinished = Boolean(session.meta.finished);
  await finishStrip(d, session, await isProRequest());
  if (!wasFinished && session.meta.finished) await audit(d.kv, { category: "content", action: "booth.finished", user: who.userId, target: session.meta.id });
  return json(toView(session, null));
});
