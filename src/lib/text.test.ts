import { describe, expect, it } from "vitest";
import { getLayout } from "./layouts";
import { mergeLabels, normalizeSettings, settingsUsePro } from "./settings";
import { cleanText, DEFAULT_TEXT, formatStripDate, spotAnchor, textUsesPro, type PhotoLabel } from "./text";

const label = (text: string): PhotoLabel => ({ text, style: "bubble", spot: 1, size: "md" });

describe("formatStripDate", () => {
  const d = new Date(2026, 11, 5);
  it("formats the three styles", () => {
    expect(formatStripDate(d)).toBe("05 · 12 · 26");
    expect(formatStripDate(d, "long")).toBe("5 December 2026");
    expect(formatStripDate(d, "custom", "  summer '26 ")).toBe("summer '26");
  });
});

describe("spotAnchor", () => {
  it("maps the 3x3 grid to corners, edges and centre", () => {
    expect(spotAnchor(0)).toMatchObject({ alignX: -1, alignY: -1 });
    expect(spotAnchor(4)).toMatchObject({ x: 0.5, y: 0.5, alignX: 0, alignY: 0 });
    expect(spotAnchor(8)).toMatchObject({ alignX: 1, alignY: 1 });
  });
});

describe("Pro rules for text", () => {
  it("keeps the basics free", () => {
    expect(textUsesPro(DEFAULT_TEXT, [])).toBe(false);
    expect(textUsesPro({ ...DEFAULT_TEXT, font: "hand", subtitle: "Lisbon", size: "lg", dateStyle: "long" }, [])).toBe(false);
  });
  it("makes extra fonts, colours and photo labels Pro", () => {
    expect(textUsesPro({ ...DEFAULT_TEXT, font: "marker" }, [])).toBe(true);
    expect(textUsesPro({ ...DEFAULT_TEXT, color: "#c8452f" }, [])).toBe(true);
    expect(textUsesPro(DEFAULT_TEXT, [null, label("hi")])).toBe(true);
    expect(textUsesPro(DEFAULT_TEXT, [label("   ")])).toBe(false);
  });
  it("feeds into the whole-strip Pro check", () => {
    const s = normalizeSettings({ frameId: "milk", filter: "none" }, getLayout("classic-strip"));
    expect(settingsUsePro(s, "classic-strip")).toBe(false);
    expect(settingsUsePro({ ...s, text: { ...s.text, font: "script" } }, "classic-strip")).toBe(true);
  });
});

describe("normalizeSettings", () => {
  it("fills defaults for old saved booths and sizes labels to the layout", () => {
    const s = normalizeSettings({ frameId: "milk", filter: "none" }, getLayout("side-by-side"));
    expect(s.text).toEqual(DEFAULT_TEXT);
    expect(s.labels).toHaveLength(8);
    const shorter = normalizeSettings({ ...s, labels: [label("a"), label("b"), label("c")] }, getLayout("split-duo"));
    expect(shorter.labels.map((l) => l?.text)).toEqual(["a", "b"]);
  });
});

describe("mergeLabels", () => {
  it("only takes a person's labels for their own squares", () => {
    const layout = getLayout("side-by-side"); // a, b, a, b...
    const current = [label("A0"), label("B1"), null, null, null, null, null, null];
    const fromGuest = [label("hacked"), label("B1 new"), label("hacked"), label("B3"), null, null, null, null];
    const merged = mergeLabels(layout, current, fromGuest, "b");
    expect(merged.map((l) => l?.text ?? null)).toEqual(["A0", "B1 new", null, "B3", null, null, null, null]);
  });
});

describe("cleanText", () => {
  it("removes control characters and caps length", () => {
    expect(cleanText("hi\u0000\nthere", 40)).toBe("hithere");
    expect(cleanText("x".repeat(50), 24)).toHaveLength(24);
  });
});

describe("new layouts and frames", () => {
  it("every layout lets both people take part and has a valid shape", async () => {
    const { LAYOUTS } = await import("./layouts");
    for (const l of LAYOUTS) {
      expect(l.owners.includes("a") && l.owners.includes("b"), l.id).toBe(true);
      expect(["rect", "arch", "circle", "tv", undefined]).toContain(l.shape);
    }
    expect(LAYOUTS.length).toBeGreaterThanOrEqual(14);
  });
  it("the current drop has frames and marks them new", async () => {
    const { CURRENT_DROP, framesInDrop, isNewFrame } = await import("./drops");
    const frames = framesInDrop(CURRENT_DROP.id);
    expect(frames.length).toBeGreaterThan(0);
    expect(frames.every(isNewFrame)).toBe(true);
  });
});
