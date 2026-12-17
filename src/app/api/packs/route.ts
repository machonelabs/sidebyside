import type { PacksStatus } from "@/lib/api-types";
import { currentLicense } from "@/server/auth";
import { enforceLimit, handle, json } from "@/server/http";
import { getKV } from "@/server/kv";
import { livePackIds, ownedPacks } from "@/server/packs";
import { LIMITS } from "@/server/ratelimit";
import { currentUserId } from "@/server/user";

/** Which strip packs are live, and which paid ones this person can use. */
export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  const kv = getKV();
  const [live, userId, license] = await Promise.all([livePackIds(kv), currentUserId(), currentLicense()]);
  const body: PacksStatus = { live: [...live], owned: [...(await ownedPacks(kv, userId))], pro: license !== null };
  return json(body, { headers: { "cache-control": "no-store" } });
});
