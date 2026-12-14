import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_TEXT } from "@/lib/text";
import type { StripSettings } from "@/lib/api-types";
import { MemoryBlobStore } from "./blob";
import { getLayout, slotsForRole } from "@/lib/layouts";
import { HttpError } from "./http";
import { MemoryKV } from "./kv";
import {
  clearSlot,
  createSession,
  destroySession,
  finishStrip,
  markPro,
  putSlotPhoto,
  readSlot,
  renewGuestKey,
  requireSession,
  SESSION_TTL_SECONDS,
  setSlotCrop,
  toView,
  updateSettings,
  type Deps,
} from "./sessions";

const settings: StripSettings = { frameId: "milk", filter: "none", caption: "hi", showDate: true, text: DEFAULT_TEXT, labels: [] };
const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

let clock = 1_000_000;
let deps: Deps & { kv: MemoryKV; blob: MemoryBlobStore };

beforeEach(() => {
  clock = 1_000_000;
  deps = { kv: new MemoryKV(() => clock), blob: new MemoryBlobStore(), now: () => clock };
});

async function setup(layoutId = "side-by-side") {
  const created = await createSession(deps, { layoutId, settings }, false);
  const a = await requireSession(deps, created.id, created.creatorToken);
  const b = await requireSession(deps, created.id, created.guestToken);
  return { created, a, b };
}

const expectHttp = async (p: Promise<unknown>, status: number) => {
  await expect(p).rejects.toBeInstanceOf(HttpError);
  await p.catch((e: HttpError) => expect(e.status).toBe(status));
};

describe("shared sessions", () => {
  it("give the creator role a and the guest role b", async () => {
    const { a, b } = await setup();
    expect(a.role).toBe("a");
    expect(b.role).toBe("b");
  });

  it("never store the raw tokens", async () => {
    const { created } = await setup();
    const raw = JSON.stringify(await deps.kv.hgetall(`sbs:sess:${created.id}`));
    expect(raw).not.toContain(created.creatorToken);
    expect(raw).not.toContain(created.guestToken);
  });

  it("answer 404 for a wrong token, same as a missing booth", async () => {
    const { created } = await setup();
    await expectHttp(requireSession(deps, created.id, "wrong"), 404);
    await expectHttp(requireSession(deps, created.id, null), 404);
    await expectHttp(requireSession(deps, "A".repeat(22), created.creatorToken), 404);
  });

  it("refuse Pro layouts and frames without Pro", async () => {
    await expectHttp(createSession(deps, { layoutId: "grid-2x3", settings }, false), 402);
    await expectHttp(createSession(deps, { layoutId: "classic-strip", settings: { ...settings, frameId: "midnight" } }, false), 402);
    await expect(createSession(deps, { layoutId: "grid-2x3", settings }, true)).resolves.toBeTruthy();
  });

  it("only let each person fill their own squares", async () => {
    const { a, b } = await setup();
    await putSlotPhoto(deps, a, 0, jpeg());
    await putSlotPhoto(deps, b, 1, jpeg());
    await expectHttp(putSlotPhoto(deps, a, 1, jpeg()), 403);
    await expectHttp(putSlotPhoto(deps, b, 0, jpeg()), 403);
    await expectHttp(clearSlot(deps, b, 0), 403);
  });

  it("reject anything that isn't a JPEG", async () => {
    const { a } = await setup();
    await expectHttp(putSlotPhoto(deps, a, 0, new Uint8Array([0x89, 0x50, 0x4e, 0x47])), 415);
  });

  it("stores photos privately with the one-day auto-delete, and replaces old files", async () => {
    const { a } = await setup();
    const first = await putSlotPhoto(deps, a, 0, jpeg());
    expect(deps.blob.files.get(first.pathname)?.ttlDays).toBe(1);
    const second = await putSlotPhoto(deps, a, 0, jpeg());
    expect(deps.blob.files.has(first.pathname)).toBe(false);
    expect(deps.blob.files.has(second.pathname)).toBe(true);
    const file = await readSlot(deps, a, 0);
    expect(file.version).toBe(second.version);
  });

  it("let both people read every square, and update crops", async () => {
    const { created, a } = await setup();
    await putSlotPhoto(deps, a, 0, jpeg());
    await setSlotCrop(deps, a, 0, { x: 0.2, y: 0.8, zoom: 2 });
    const asGuest = await requireSession(deps, created.id, created.guestToken);
    const view = toView(asGuest, null);
    expect(view.slots[0].version).not.toBeNull();
    expect(view.slots[0].crop).toEqual({ x: 0.2, y: 0.8, zoom: 2 });
    expect(view.slots[1].version).toBeNull();
    await expect(readSlot(deps, asGuest, 0)).resolves.toBeTruthy();
  });

  it("only let the creator change settings or delete the booth", async () => {
    const { a, b } = await setup();
    await expectHttp(updateSettings(deps, b, { caption: "x" }, false), 403);
    await updateSettings(deps, a, { caption: "new" }, false);
    expect(a.meta.settings.caption).toBe("new");
    await expectHttp(updateSettings(deps, a, { frameId: "midnight" }, false), 402);
    await expectHttp(destroySession(deps, b), 403);
  });

  it("deleting the booth removes every photo and the record", async () => {
    const { created, a, b } = await setup();
    await putSlotPhoto(deps, a, 0, jpeg());
    await putSlotPhoto(deps, b, 1, jpeg());
    await destroySession(deps, a);
    expect(deps.blob.files.size).toBe(0);
    await expectHttp(requireSession(deps, created.id, created.creatorToken), 404);
  });

  it("expire after 24 hours", async () => {
    const { created } = await setup();
    clock += SESSION_TTL_SECONDS * 1000 - 1000;
    await expect(requireSession(deps, created.id, created.creatorToken)).resolves.toBeTruthy();
    clock += 2000;
    await expectHttp(requireSession(deps, created.id, created.creatorToken), 404);
  });
});

describe("renewing the invite link", () => {
  it("gives the creator a new link and retires the old one", async () => {
    const { created, a } = await setup();
    const fresh = await renewGuestKey(deps, a);
    expect(fresh).not.toBe(created.guestToken);
    expect((await requireSession(deps, created.id, fresh)).role).toBe("b");
    await expectHttp(requireSession(deps, created.id, created.guestToken), 404);
  });

  it("is only for the creator, and only while the other half is empty", async () => {
    const { created, b } = await setup();
    await expectHttp(renewGuestKey(deps, b), 403);
    const layout = getLayout("side-by-side");
    for (const i of slotsForRole(layout, "b")) await putSlotPhoto(deps, b, i, jpeg());
    const a = await requireSession(deps, created.id, created.creatorToken);
    await expectHttp(renewGuestKey(deps, a), 409);
  });
});

describe("free apart strips", () => {
  const on = (userId: string) => ({ userId, accountsOn: true });

  it("gives each free account one apart strip, and unlimited with Pro", async () => {
    await createSession(deps, { layoutId: "side-by-side", settings }, false, on("free_1"));
    await expectHttp(createSession(deps, { layoutId: "side-by-side", settings }, false, on("free_1")), 402);
    await expect(createSession(deps, { layoutId: "side-by-side", settings }, true, on("free_1"))).resolves.toBeTruthy();
    await expect(createSession(deps, { layoutId: "side-by-side", settings }, false, on("free_2"))).resolves.toBeTruthy();
  });

  it("locks a free strip once it's finished, until someone in the booth has Pro", async () => {
    const { a } = await setup();
    await putSlotPhoto(deps, a, 0, jpeg());
    await finishStrip(deps, a, false);
    expect(toView(a, null).finished).toBe(true);
    await expectHttp(putSlotPhoto(deps, a, 0, jpeg()), 423);
    await expectHttp(clearSlot(deps, a, 0), 423);
    await expectHttp(updateSettings(deps, a, { caption: "changed" }, false), 423);
    await markPro(deps, a);
    expect(toView(a, null).finished).toBe(false);
    await expect(putSlotPhoto(deps, a, 0, jpeg())).resolves.toBeTruthy();
  });

  it("doesn't lock a strip finished with Pro", async () => {
    const { a } = await setup();
    await finishStrip(deps, a, true);
    expect(toView(a, null).finished).toBe(false);
    await expect(updateSettings(deps, a, { caption: "still editable" }, false)).resolves.toBeUndefined();
  });
});
