import "server-only";
import { contactOf } from "./contact";
import { sendTemplate, type EmailKey } from "./emails";
import type { GalleryEntry } from "./gallery";
import type { KV } from "./kv";

/** Emails everyone signed in who offered or agreed to a gallery strip. Once per strip and step. */
export async function mailGalleryOwners(kv: KV, entry: Pick<GalleryEntry, "id" | "owners">, key: EmailKey): Promise<void> {
  await Promise.all(
    (entry.owners ?? []).map(async (userId) => {
      const { email, name } = await contactOf(kv, userId);
      await sendTemplate(kv, key, { to: email, name, vars: { id: entry.id }, onceKey: `${key}:${entry.id}:${userId}` });
    }),
  );
}
