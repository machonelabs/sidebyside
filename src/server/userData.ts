import "server-only";
import { audit } from "./audit";
import { unlinkUser } from "./license";
import { forgetPacks } from "./packs";
import { forgetPushDevices, pushDeviceCount } from "./notify";
import type { Deps } from "./sessions";
import { deleteAlbum } from "./strips";

/**
 * Removes what we keep for an account: album strips and images, alert devices, and the account's link to Pro.
 * Payment records (licences) and the audit log, with the account's email, stay for as long as accounting and audits need them.
 */
export async function deleteUserData(deps: Deps, userId: string, via: "button" | "account-deleted"): Promise<{ strips: number }> {
  const devices = await pushDeviceCount(deps.kv, userId);
  const strips = await deleteAlbum(deps, userId);
  await Promise.all([forgetPushDevices(deps.kv, userId), unlinkUser(deps.kv, userId)]);
  // Packs bought stay with the account until the account itself is deleted (they can't be restored by code like Pro).
  if (via === "account-deleted") await forgetPacks(deps.kv, userId);
  await audit(deps.kv, {
    category: "account",
    action: via === "button" ? "data.deleted" : "account.deleted",
    user: userId,
    ...(via === "account-deleted" ? { actor: "clerk" } : {}),
    detail: { strips, devices },
  });
  return { strips };
}
