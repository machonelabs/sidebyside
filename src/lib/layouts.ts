import { PACK_LAYOUTS } from "./packCatalog";

/**
 * Layouts describe where the photo squares sit on a printed strip.
 * All geometry is expressed in inches so the same data drives the screen
 * preview, the 300 dpi download and the print page.
 */

/** "a" is the person who started the booth, "b" is the friend they invite. */
export type Role = "a" | "b";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutDef {
  id: string;
  name: string;
  blurb: string;
  pro: boolean;
  /** Finished print size in inches. */
  widthIn: number;
  heightIn: number;
  /** Outer margin, gap between photos and the caption band, in inches. */
  marginIn: number;
  gapIn: number;
  footerIn: number;
  /**
   * Cells as fractions (0..1) of the photo area (the page minus margins and footer).
   * Kept explicit rather than generated so unusual layouts stay easy to add.
   */
  cells: Rect[];
  /** Who fills each cell when the booth is shared between two places. */
  owners: Role[];
  /** How the two halves are described to people, e.g. "left column". */
  splitLabel: { a: string; b: string };
  /** Window shape for every photo. Defaults to a (slightly rounded) rectangle. */
  shape?: CellShape;
  /** The strip pack this layout comes in (packs.ts). Core layouts have none. */
  pack?: string;
}

/** "tv" is a rounded old-television screen. */
export type CellShape = "rect" | "arch" | "circle" | "tv";

/** Builds evenly spaced cells for a cols x rows grid, gaps included. */
export function gridCells(cols: number, rows: number, gapFracX = 0.04, gapFracY = 0.03): Rect[] {
  const cells: Rect[] = [];
  const w = (1 - gapFracX * (cols - 1)) / cols;
  const h = (1 - gapFracY * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ x: c * (w + gapFracX), y: r * (h + gapFracY), w, h });
    }
  }
  return cells;
}

export const LAYOUTS: readonly LayoutDef[] = [
  {
    id: "classic-strip",
    name: "Classic strip",
    blurb: "Four frames stacked, the booth strip you keep in your wallet.",
    pro: false,
    widthIn: 2,
    heightIn: 6,
    marginIn: 0.14,
    gapIn: 0.1,
    footerIn: 0.55,
    cells: gridCells(1, 4, 0, 0.025),
    owners: ["a", "a", "b", "b"],
    splitLabel: { a: "top two", b: "bottom two" },
  },
  {
    id: "side-by-side",
    name: "Side by side",
    blurb: "Two columns, one for each of you. Our favourite for long distance.",
    pro: false,
    widthIn: 4,
    heightIn: 6,
    marginIn: 0.2,
    gapIn: 0.12,
    footerIn: 0.7,
    cells: gridCells(2, 4, 0.04, 0.025),
    owners: ["a", "b", "a", "b", "a", "b", "a", "b"],
    splitLabel: { a: "left column", b: "right column" },
  },
  {
    id: "grid-2x2",
    name: "Four square",
    blurb: "A tidy two by two, roomy enough for group shots.",
    pro: false,
    widthIn: 4,
    heightIn: 6,
    marginIn: 0.22,
    gapIn: 0.12,
    footerIn: 1.1,
    cells: gridCells(2, 2, 0.04, 0.03),
    owners: ["a", "b", "a", "b"],
    splitLabel: { a: "left column", b: "right column" },
  },
  {
    id: "duo-strip",
    name: "Duet strip",
    blurb: "Two big frames on a classic strip: one of you, one of them.",
    pro: false,
    widthIn: 2,
    heightIn: 6,
    marginIn: 0.14,
    gapIn: 0.1,
    footerIn: 0.75,
    cells: gridCells(1, 2, 0, 0.03),
    owners: ["a", "b"],
    splitLabel: { a: "top photo", b: "bottom photo" },
  },
  {
    id: "trio-strip",
    name: "Little trio",
    blurb: "Three frames, a slimmer strip with a bigger caption.",
    pro: true,
    widthIn: 2,
    heightIn: 6,
    marginIn: 0.14,
    gapIn: 0.1,
    footerIn: 0.9,
    cells: gridCells(1, 3, 0, 0.03),
    owners: ["a", "a", "b"],
    splitLabel: { a: "top two", b: "bottom one" },
  },
  {
    id: "split-duo",
    name: "Split screen",
    blurb: "One big photo each, facing one another.",
    pro: true,
    widthIn: 6,
    heightIn: 4,
    marginIn: 0.22,
    gapIn: 0.12,
    footerIn: 0.6,
    cells: gridCells(2, 1, 0.03, 0),
    owners: ["a", "b"],
    splitLabel: { a: "left photo", b: "right photo" },
  },
  {
    id: "wide-trio",
    name: "Panorama",
    blurb: "Three frames in a row, like film on a lightbox.",
    pro: true,
    widthIn: 6,
    heightIn: 4,
    marginIn: 0.22,
    gapIn: 0.12,
    footerIn: 0.6,
    cells: gridCells(3, 1, 0.025, 0),
    owners: ["a", "a", "b"],
    splitLabel: { a: "left two", b: "right one" },
  },
  {
    id: "grid-2x3",
    name: "Six pack",
    blurb: "Six frames, for when four just wasn't enough.",
    pro: true,
    widthIn: 4,
    heightIn: 6,
    marginIn: 0.2,
    gapIn: 0.12,
    footerIn: 0.7,
    cells: gridCells(2, 3, 0.04, 0.025),
    owners: ["a", "b", "a", "b", "a", "b"],
    splitLabel: { a: "left column", b: "right column" },
  },
  {
    id: "feature",
    name: "Cover story",
    blurb: "One hero shot up top and three little ones underneath.",
    pro: true,
    widthIn: 4,
    heightIn: 6,
    marginIn: 0.2,
    gapIn: 0.12,
    footerIn: 0.7,
    cells: [
      { x: 0, y: 0, w: 1, h: 0.62 },
      { x: 0, y: 0.65, w: 0.3133, h: 0.35 },
      { x: 0.3433, y: 0.65, w: 0.3133, h: 0.35 },
      { x: 0.6867, y: 0.65, w: 0.3133, h: 0.35 },
    ],
    owners: ["a", "b", "b", "b"],
    splitLabel: { a: "big photo", b: "three small ones" },
  },
  {
    id: "film-roll",
    name: "Film roll",
    blurb: "Four frames in a long row, like a strip of negatives.",
    pro: true,
    widthIn: 6,
    heightIn: 2,
    marginIn: 0.14,
    gapIn: 0.08,
    footerIn: 0.42,
    cells: gridCells(4, 1, 0.02, 0),
    owners: ["a", "a", "b", "b"],
    splitLabel: { a: "left two", b: "right two" },
  },
  {
    id: "postcard",
    name: "Postcard",
    blurb: "A two by two on its side. Pop it in an envelope.",
    pro: true,
    widthIn: 6,
    heightIn: 4,
    marginIn: 0.22,
    gapIn: 0.1,
    footerIn: 0.55,
    cells: gridCells(2, 2, 0.025, 0.04),
    owners: ["a", "b", "a", "b"],
    splitLabel: { a: "left column", b: "right column" },
  },
  {
    id: "arches",
    name: "Arched windows",
    blurb: "Four arch-topped windows, like a little chapel of friends.",
    pro: true,
    widthIn: 4,
    heightIn: 6,
    marginIn: 0.24,
    gapIn: 0.12,
    footerIn: 0.9,
    cells: gridCells(2, 2, 0.06, 0.04),
    owners: ["a", "b", "a", "b"],
    splitLabel: { a: "left windows", b: "right windows" },
    shape: "arch",
  },
  {
    id: "bubbles",
    name: "Bubbles",
    blurb: "Six round portraits, like buttons on a jacket.",
    pro: true,
    widthIn: 4,
    heightIn: 6,
    marginIn: 0.22,
    gapIn: 0.1,
    footerIn: 0.8,
    cells: gridCells(2, 3, 0.04, 0.03),
    owners: ["a", "b", "a", "b", "a", "b"],
    splitLabel: { a: "left circles", b: "right circles" },
    shape: "circle",
  },
  {
    id: "contact-sheet",
    name: "Contact sheet",
    blurb: "Twelve little frames, like a photographer's proof sheet.",
    pro: true,
    widthIn: 4,
    heightIn: 6,
    marginIn: 0.2,
    gapIn: 0.06,
    footerIn: 0.6,
    cells: gridCells(3, 4, 0.03, 0.02),
    owners: ["a", "a", "a", "a", "a", "a", "b", "b", "b", "b", "b", "b"],
    splitLabel: { a: "top half", b: "bottom half" },
  },
];

export const DEFAULT_LAYOUT_ID = "classic-strip";

/** Core layouts plus every layout that comes in a strip pack. */
export const ALL_LAYOUTS: readonly LayoutDef[] = [...LAYOUTS, ...PACK_LAYOUTS];

export function getLayout(id: string | null | undefined): LayoutDef {
  return ALL_LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
}

export function isLayoutId(id: unknown): id is string {
  return typeof id === "string" && ALL_LAYOUTS.some((l) => l.id === id);
}

/** Can this role edit this square? In a booth on one device, everyone can. */
export function canEditSlot(layout: LayoutDef, index: number, role: Role | null): boolean {
  if (index < 0 || index >= layout.cells.length || !Number.isInteger(index)) return false;
  if (role === null) return true;
  return layout.owners[index] === role;
}

export function slotsForRole(layout: LayoutDef, role: Role): number[] {
  return layout.owners.flatMap((owner, i) => (owner === role ? [i] : []));
}

/** Strips (2x6) can be printed two-up on standard 4x6 photo paper and cut in half. */
export function isStrip(layout: LayoutDef): boolean {
  return layout.widthIn === 2 && layout.heightIn === 6;
}
