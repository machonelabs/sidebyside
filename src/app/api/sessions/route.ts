import { isProRequest } from "@/server/auth";
import { audit } from "@/server/audit";
import { deps, viewer } from "@/server/deps";
import { guardMutation, handle, json, readBody } from "@/server/http";
import { LIMITS } from "@/server/ratelimit";
import { assertPacksAllowed } from "@/server/packs";
import { createSession } from "@/server/sessions";
import { createSessionSchema } from "@/server/validation";

/** Opens a shared booth. Returns two secret tokens: one for the creator, one for the friend's link. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.createSession);
  const input = await readBody(req, createSessionSchema, "That booth setup isn't valid.");
  const d = deps();
  const who = await viewer();
  const isPro = await isProRequest();
  await assertPacksAllowed(d.kv, input.settings, input.layoutId, isPro, who.userId);
  const created = await createSession(d, input, isPro, who);
  await audit(d.kv, { category: "content", action: "booth.created", user: who.userId, target: created.id, detail: { layout: input.layoutId } });
  return json(created, { status: 201 });
});
