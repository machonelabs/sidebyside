import { describe, expect, it } from "vitest";
import { configChecks } from "./setupCheck";

const host = "sidebysidebooth.machonelabs.com";
const full = {
  NEXT_PUBLIC_APP_URL: `https://${host}`,
  BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_x",
  KV_REST_API_URL: "https://x.upstash.io",
  KV_REST_API_TOKEN: "t",
  STRIPE_SECRET_KEY: "sk_test_x",
  STRIPE_WEBHOOK_SECRET: "whsec_x",
  LICENSE_SECRET: "x".repeat(40),
  CRON_SECRET: "c",
};

const state = (checks: ReturnType<typeof configChecks>, label: string) => checks.find((c) => c.label === label)?.state;

describe("setup check", () => {
  it("passes a complete setup on the right address", () => {
    const checks = configChecks(full, host);
    for (const label of ["Site address", "Photo storage (Blob)", "Database (Upstash Redis)", "Stripe key", "Pro price","License secret"])
      expect(state(checks, label), label).toBe("ok");
    expect(checks.find((c) => c.label === "Stripe key")?.detail).toBe("Test mode");
  });

  it("flags a site address that doesn't match the domain in use", () => {
    expect(state(configChecks({ ...full, NEXT_PUBLIC_APP_URL: "https://old.vercel.app" }, host), "Site address")).toBe("warn");
    expect(state(configChecks({ ...full, NEXT_PUBLIC_APP_URL: `https://${host}/` }, host), "Site address")).toBe("warn");
    expect(state(configChecks({ ...full, NEXT_PUBLIC_APP_URL: undefined }, host), "Site address")).toBe("missing");
  });

  it("spots Clerk keys added with an integration prefix", () => {
    const checks = configChecks({ ...full, NEXT_PUBLIC_AUTHENTICATION_CLERK_PUBLISHABLE_KEY: "pk_test_x", AUTHENTICATION_CLERK_SECRET_KEY: "sk_test_y" }, host);
    const clerk = checks.find((c) => c.label === "Accounts (Clerk)");
    expect(clerk?.state).toBe("missing");
    expect(clerk?.detail).toContain("prefix");
    expect(clerk?.detail).not.toContain("pk_test_x");
  });

  it("never echoes secret values", () => {
    const text = JSON.stringify(configChecks(full, host));
    for (const secret of ["vercel_blob_rw_x", "sk_test_x", "whsec_x", "x".repeat(40)]) expect(text).not.toContain(secret);
  });
});
