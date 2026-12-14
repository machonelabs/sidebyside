import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryBlobStore } from "./blob";
import { audit, readAudit, rememberEmail, userRef } from "./audit";
import { MemoryKV } from "./kv";
import { codeForEmail, ensureLicense, licenseForUser, licenseOwner, linkLicenseToUser, setBuyerEmail, unlinkUser } from "./license";
import { createStrip, listAlbum } from "./strips";
import { deleteUserData } from "./userData";

const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 7, 7]);
let kv: MemoryKV;

beforeEach(() => {
  kv = new MemoryKV();
});

describe("audit log", () => {
  it("keeps entries newest first, filtered by category and person", async () => {
    const now = Date.UTC(2026, 11, 6, 12);
    await audit(kv, { category: "payment", action: "payment.completed", actor: "stripe", target: "cs_1", at: now - 2 * 86_400_000 });
    await audit(kv, { category: "content", action: "strip.saved", actor: userRef("user_1"), target: "s1", at: now - 1000 });
    await audit(kv, { category: "content", action: "strip.saved", actor: userRef("user_2"), target: "s2", at: now });

    expect((await readAudit(kv, { now })).map((e) => e.target)).toEqual(["s2", "s1", "cs_1"]);
    expect((await readAudit(kv, { now, days: 1 })).map((e) => e.target)).toEqual(["s2", "s1"]);
    expect((await readAudit(kv, { now, categories: ["payment"] })).map((e) => e.action)).toEqual(["payment.completed"]);
    expect((await readAudit(kv, { now, actor: userRef("user_1") })).map((e) => e.target)).toEqual(["s1"]);
  });

  it("refers to people by a stable reference that isn't their account id", () => {
    expect(userRef("user_1")).toBe(userRef("user_1"));
    expect(userRef("user_1")).not.toBe(userRef("user_2"));
    expect(userRef("user_1")).toMatch(/^u_[a-f0-9]{24}$/);
    expect(userRef("user_1")).not.toContain("user_1");
  });

  it("records the account's email, and can be searched by it", async () => {
    await rememberEmail(kv, "user_mail", "Sam@Example.com");
    await audit(kv, { category: "account", action: "pro.restored", user: "user_mail" });
    await audit(kv, { category: "content", action: "strip.saved", user: null });
    const [entry] = await readAudit(kv, { email: "sam@example.com" });
    expect(entry).toMatchObject({ action: "pro.restored", actor: userRef("user_mail"), email: "Sam@Example.com" });
    expect((await readAudit(kv, { categories: ["content"] }))[0]).toMatchObject({ actor: "guest" });
  });

  it("never breaks the action it's logging when the store fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(kv, "lpushTrim").mockRejectedValueOnce(new Error("down"));
    await expect(audit(kv, { category: "account", action: "x", actor: "guest" })).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("logs a purchase once, however many times the licence is ensured", async () => {
    const onCreate = vi.fn(async () => undefined);
    await ensureLicense(kv, "cs_9", "pi_9", onCreate);
    await ensureLicense(kv, "cs_9", "pi_9", onCreate);
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("reports whether linking Pro to an account changed anything", async () => {
    const lic = await ensureLicense(kv, "cs_1", "pi_1");
    expect(await linkLicenseToUser(kv, "user_1", lic.code)).toBe(true);
    expect(await linkLicenseToUser(kv, "user_1", lic.code)).toBe(false);
  });

  it("lets only one account own a purchase, and frees it when that account is deleted", async () => {
    const lic = await ensureLicense(kv, "cs_2", "pi_2");
    expect(await linkLicenseToUser(kv, "user_a", lic.code)).toBe(true);
    expect(await linkLicenseToUser(kv, "user_b", lic.code)).toBe(false);
    expect(await licenseForUser(kv, "user_b")).toBeNull();
    expect(await licenseOwner(kv, lic.code)).toBe("user_a");
    await unlinkUser(kv, "user_a");
    expect(await licenseOwner(kv, lic.code)).toBeNull();
    expect(await linkLicenseToUser(kv, "user_b", lic.code)).toBe(true);
  });

  it("finds a purchase by the checkout email, case-insensitively", async () => {
    const lic = await ensureLicense(kv, "cs_3", "pi_3");
    await setBuyerEmail(kv, lic.code, "Buyer@Example.com");
    expect(await codeForEmail(kv, "buyer@example.com")).toBe(lic.code);
  });
});

describe("deleting an account's data", () => {
  it("removes the album and Pro link but keeps the payment record and an audit entry with the email", async () => {
    const deps = { kv, blob: new MemoryBlobStore() };
    await createStrip(deps, jpeg(), { owner: "user_1", caption: "a" });
    const lic = await ensureLicense(kv, "cs_1", "pi_1");
    await linkLicenseToUser(kv, "user_1", lic.code);
    await rememberEmail(kv, "user_1", "gone@example.com");

    expect(await deleteUserData(deps, "user_1", "account-deleted")).toEqual({ strips: 1 });
    expect(await listAlbum(deps, "user_1")).toEqual([]);
    expect(deps.blob.files.size).toBe(0);
    expect(await licenseForUser(kv, "user_1")).toBeNull();
    expect((await ensureLicense(kv, "cs_1", "pi_1")).code).toBe(lic.code);

    const [entry] = await readAudit(kv, { categories: ["account"] });
    expect(entry).toMatchObject({
      action: "account.deleted",
      actor: "clerk",
      target: userRef("user_1"),
      email: "gone@example.com",
      detail: { strips: 1, devices: 0 },
    });
    expect(JSON.stringify(entry)).not.toContain("user_1");
  });
});
