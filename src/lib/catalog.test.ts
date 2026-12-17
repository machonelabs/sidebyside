import { describe, expect, it } from "vitest";
import { applyFilter, FILTERS, isFilterId } from "./filters";
import { FRAMES, getFrame, isFrameId, seededRandom } from "./frames";
import { canEditSlot, getLayout, isLayoutId, isStrip, LAYOUTS, slotsForRole } from "./layouts";
import { POSE_GROUPS, POSE_SEQUENCES, POSES, posesInGroup, randomPoses } from "./poses";

describe("layouts", () => {
  it("have unique ids, one owner per cell, and both people get at least one square", () => {
    expect(new Set(LAYOUTS.map((l) => l.id)).size).toBe(LAYOUTS.length);
    for (const l of LAYOUTS) {
      expect(l.owners).toHaveLength(l.cells.length);
      expect(slotsForRole(l, "a").length).toBeGreaterThan(0);
      expect(slotsForRole(l, "b").length).toBeGreaterThan(0);
    }
  });
  it("include free options, with the classic strip free", () => {
    expect(LAYOUTS.filter((l) => !l.pro).length).toBeGreaterThanOrEqual(2);
    expect(getLayout("classic-strip").pro).toBe(false);
  });
  it("fall back to the default for unknown ids", () => {
    expect(getLayout("nope").id).toBe(LAYOUTS[0].id);
    expect(isLayoutId("nope")).toBe(false);
    expect(isLayoutId("side-by-side")).toBe(true);
  });
  it("only let each person edit their own squares in a shared booth", () => {
    const l = getLayout("side-by-side");
    expect(canEditSlot(l, 0, "a")).toBe(true);
    expect(canEditSlot(l, 1, "a")).toBe(false);
    expect(canEditSlot(l, 1, "b")).toBe(true);
    expect(canEditSlot(l, 1, null)).toBe(true);
    expect(canEditSlot(l, 99, null)).toBe(false);
    expect(canEditSlot(l, 1.5, null)).toBe(false);
  });
  it("know which layouts are 2x6 strips", () => {
    expect(isStrip(getLayout("classic-strip"))).toBe(true);
    expect(isStrip(getLayout("grid-2x2"))).toBe(false);
  });
});

describe("frames", () => {
  it("have unique ids and some free choices", () => {
    expect(new Set(FRAMES.map((f) => f.id)).size).toBe(FRAMES.length);
    expect(FRAMES.filter((f) => !f.pro).length).toBeGreaterThanOrEqual(3);
    expect(isFrameId("milk")).toBe(true);
    expect(getFrame("missing").id).toBe(FRAMES[0].id);
  });
  it("suggest only real filters", () => {
    for (const f of FRAMES) expect(isFilterId(f.suggestedFilter)).toBe(true);
  });
  it("seed patterns deterministically so both people see the same strip", () => {
    const a = seededRandom("cherry-blossom");
    const b = seededRandom("cherry-blossom");
    const c = seededRandom("midnight");
    const seqA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(seqA);
    expect([c(), c(), c()]).not.toEqual(seqA);
    for (const v of seqA) expect(v).toBeGreaterThanOrEqual(0);
  });
});

describe("filters", () => {
  const pixel = () => new Uint8ClampedArray([200, 100, 50, 255]);
  it("leave pixels alone for 'none'", () => {
    const d = pixel();
    applyFilter(d, "none");
    expect([...d]).toEqual([200, 100, 50, 255]);
  });
  it("make mono pixels grey and keep alpha", () => {
    const d = pixel();
    applyFilter(d, "mono");
    expect(d[0]).toBe(d[1]);
    expect(d[1]).toBe(d[2]);
    expect(d[3]).toBe(255);
  });
  it("warm up and cool down in the expected direction", () => {
    const warm = pixel();
    applyFilter(warm, "warm");
    expect(warm[0]).toBeGreaterThan(200);
    expect(warm[2]).toBeLessThan(50);
    const cool = pixel();
    applyFilter(cool, "cool");
    expect(cool[2]).toBeGreaterThan(50);
  });
  it("never produce out-of-range values", () => {
    for (const f of FILTERS) {
      const d = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]);
      applyFilter(d, f.id);
      for (const v of d) expect(v >= 0 && v <= 255).toBe(true);
    }
  });
});

describe("poses", () => {
  it("have unique ids and every group has poses", () => {
    expect(new Set(POSES.map((p) => p.id)).size).toBe(POSES.length);
    for (const g of POSE_GROUPS) expect(posesInGroup(g.id).length).toBeGreaterThanOrEqual(4);
  });
  it("sequences have exactly four frames", () => {
    for (const s of POSE_SEQUENCES) expect(s.frames).toHaveLength(4);
  });
  it("randomPoses returns distinct poses and respects the count", () => {
    let seed = 0.1;
    const rand = () => (seed = (seed * 9301 + 0.49297) % 1);
    const picked = randomPoses(4, rand);
    expect(picked).toHaveLength(4);
    expect(new Set(picked.map((p) => p.id)).size).toBe(4);
    expect(randomPoses(999)).toHaveLength(POSES.length);
    expect(randomPoses(-1)).toHaveLength(0);
  });
});

describe("strip packs", () => {
  it("every pack item belongs to a known pack and every pack has frames", async () => {
    const { PACKS, packFrames, isPackId } = await import("./packs");
    const { PACK_FRAMES, PACK_LAYOUTS } = await import("./packCatalog");
    for (const f of [...PACK_FRAMES, ...PACK_LAYOUTS]) expect(isPackId(f.pack)).toBe(true);
    for (const p of PACKS) expect(packFrames(p.id).length).toBeGreaterThan(0);
    for (const f of PACK_FRAMES) expect(isFilterId(f.suggestedFilter)).toBe(true);
  });
  it("pack items have unique ids and are found by id", async () => {
    const { ALL_FRAMES } = await import("./frames");
    const { ALL_LAYOUTS } = await import("./layouts");
    expect(new Set(ALL_FRAMES.map((f) => f.id)).size).toBe(ALL_FRAMES.length);
    expect(new Set(ALL_LAYOUTS.map((l) => l.id)).size).toBe(ALL_LAYOUTS.length);
    expect(getFrame("doom-hazard").pack).toBe("doomsday");
    expect(getLayout("doom-monitors").pack).toBe("doomsday");
    expect(isFrameId("doom-hazard")).toBe(true);
    expect(isLayoutId("doom-monitors")).toBe(true);
  });
  it("locks paid packs unless Pro or bought, and hides packs that aren't live", async () => {
    const { lockedPacksUsed } = await import("./packs");
    const s = { frameId: "doom-hazard" };
    const live = new Set(["doomsday"]);
    expect(lockedPacksUsed(s, "classic-strip", { pro: false, owned: new Set(), live }).map((p) => p.id)).toEqual(["doomsday"]);
    expect(lockedPacksUsed(s, "classic-strip", { pro: true, owned: new Set(), live })).toEqual([]);
    expect(lockedPacksUsed(s, "classic-strip", { pro: false, owned: new Set(["doomsday"]), live })).toEqual([]);
    expect(lockedPacksUsed({ frameId: "sweater-red" }, "classic-strip", { pro: false, owned: new Set(), live }).map((p) => p.id)).toEqual(["ugly-sweater"]);
  });
});

