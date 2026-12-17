import { describe, expect, it } from "vitest";
import { applyFilter, FILTERS, isProFilter } from "./filters";
import { isFreeGuide, POSES } from "./poses";
import { POSE_PHOTOS } from "@/content/posePhotos";
import { settingsUsePro } from "./settings";
import { DEFAULT_TEXT } from "./text";

const base = { frameId: "milk", caption: "", showDate: true, text: DEFAULT_TEXT, labels: [] };

describe("filters", () => {
  it("has unique ids and a mix of free and Pro looks", () => {
    expect(new Set(FILTERS.map((f) => f.id)).size).toBe(FILTERS.length);
    expect(FILTERS.some((f) => f.pro)).toBe(true);
    expect(isProFilter("none")).toBe(false);
    expect(isProFilter("digicam")).toBe(true);
  });

  it("changes pixels for every look except Natural and stays in range", () => {
    for (const f of FILTERS) {
      const data = new Uint8ClampedArray(4 * 16).map((_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256));
      const before = data.slice();
      applyFilter(data, f.id, 4);
      if (f.id === "none") expect(data).toEqual(before);
      else expect(data).not.toEqual(before);
    }
  });

  it("marks a strip as Pro when it uses a Pro filter", () => {
    const layoutId = "classic-strip";
    expect(settingsUsePro({ ...base, filter: "none" }, layoutId)).toBe(false);
    expect(settingsUsePro({ ...base, filter: "disposable" }, layoutId)).toBe(true);
  });
});

describe("pose guides", () => {
  it("has a photo to copy for every pose", () => {
    for (const p of POSES) expect(POSE_PHOTOS[p.id], p.id).toBeDefined();
  });

  it("makes the booth classics free and keeps the rest Pro", () => {
    expect(isFreeGuide("finger-heart")).toBe(true);
    expect(isFreeGuide("cheek-squish")).toBe(true);
    expect(isFreeGuide("forehead")).toBe(false);
    expect(isFreeGuide("not-a-pose")).toBe(false);
    const free = POSES.filter((p) => isFreeGuide(p.id));
    expect(free.length).toBeGreaterThan(0);
    expect(free.length).toBeLessThan(POSES.length);
  });
});

describe("pro items", async () => {
  const { proItemsUsed, freeSettingsPatch, freeLayoutFor } = await import("./proItems");
  const { getLayout } = await import("./layouts");
  it("lists each Pro thing and its free fix clears it", () => {
    let settings = { ...base, filter: "digicam" as const, frameId: "milk", text: { ...DEFAULT_TEXT, color: "rose" } };
    const items = proItemsUsed("classic-strip", settings);
    expect(items.map((i) => i.kind)).toEqual(["filter", "color"]);
    for (const it of items) if (it.kind !== "layout" && it.kind !== "packLayout") settings = { ...settings, ...freeSettingsPatch(it.kind, settings) } as typeof settings;
    expect(proItemsUsed("classic-strip", settings)).toEqual([]);
    expect(settingsUsePro(settings, "classic-strip")).toBe(false);
  });
  it("finds a free layout to fall back to", () => {
    expect(getLayout(freeLayoutFor("classic-strip")).pro).toBe(false);
  });
});
