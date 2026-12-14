import { cookies } from "next/headers";
import { currentLicense } from "@/server/auth";
import { deps } from "@/server/deps";
import { enforceLimit, guardMutation, handle, json } from "@/server/http";
import { getKV } from "@/server/kv";
import { PRO_COOKIE } from "@/server/license";
import { pushDeviceCount } from "@/server/notify";
import { LIMITS } from "@/server/ratelimit";
import { albumSize } from "@/server/strips";
import { deleteUserData } from "@/server/userData";
import { contactOf } from "@/server/contact";
import { sendTemplate } from "@/server/emails";
import { requireUserId } from "@/server/user";

const SIGN_IN = "Sign in to see what we keep for your account.";

export const GET = handle(async (req: Request) => {
  await enforceLimit(req, LIMITS.read);
  const userId = await requireUserId(SIGN_IN);
  const kv = getKV();
  const [strips, devices, license] = await Promise.all([albumSize(deps(), userId), pushDeviceCount(kv, userId), currentLicense()]);
  return json({
    strips,
    devices,
    pro: license ? (license.gifted ? "shared" : "own") : null,
    code: license && !license.gifted ? license.code : null,
  });
});

export const DELETE = handle(async (req: Request) => {
  await guardMutation(req, LIMITS.mutate);
  const userId = await requireUserId(SIGN_IN);
  const d = deps();
  const contact = await contactOf(d.kv, userId);
  const { strips } = await deleteUserData(d, userId, "button");
  await sendTemplate(d.kv, "dataDeleted", { to: contact.email, name: contact.name, vars: { strips: strips === 1 ? "1 saved strip" : `${strips} saved strips` } });
  (await cookies()).delete(PRO_COOKIE);
  return json({ deleted: true, strips });
});
