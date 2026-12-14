import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { emailOf } from "./audit";
import type { KV } from "./kv";
import { ACCOUNTS_ON } from "./user";

/** Email and first name for an account, for emails. The email survives account deletion (see emailOf). */
export async function contactOf(kv: KV, userId: string): Promise<{ email: string | null; name: string | null }> {
  const email = await emailOf(kv, userId);
  let name: string | null = null;
  if (ACCOUNTS_ON) {
    try {
      name = (await (await clerkClient()).users.getUser(userId)).firstName ?? null;
    } catch {
      name = null;
    }
  }
  return { email, name };
}
