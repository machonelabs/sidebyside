import { z } from "zod";
import { getPack } from "@/lib/packs";
import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/auth";
import { guardMutation, handle, HttpError, json, readBody } from "@/server/http";
import { getKV } from "@/server/kv";
import { packSales, packStatuses, setPackStatus } from "@/server/packs";
import { LIMITS } from "@/server/ratelimit";

/** Every strip pack with its status (pending, live, hidden) and how many were sold. */
export const GET = handle(async (req: Request) => {
  await requireAdmin(req);
  const kv = getKV();
  const [status, sold] = await Promise.all([packStatuses(kv), packSales(kv)]);
  return json({ status, sold });
});

const bodySchema = z.object({ packId: z.string().max(60), status: z.enum(["pending", "live", "hidden"]) });

/** Puts a pack live (approve), hides it, or sends it back to pending. */
export const POST = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.mutate);
  await requireAdmin(req);
  const { packId, status } = await readBody(req, bodySchema, "That change isn't valid.");
  if (!getPack(packId)) throw new HttpError(404, "Unknown pack.");
  const kv = getKV();
  await setPackStatus(kv, packId, status);
  await audit(kv, { category: "admin", action: `pack.${status}`, actor: "admin", target: packId });
  return json({ ok: true });
});
