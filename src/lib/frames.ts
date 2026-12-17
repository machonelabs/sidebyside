import type { FilterId } from "./filters";
import { PACK_FRAMES } from "./packCatalog";

/** Background decorations, drawn procedurally so prints stay sharp at any size. */
export type PatternId =
  | "none"
  | "grain"
  | "film"
  | "dots"
  | "gingham"
  | "stars"
  | "petals"
  | "hearts"
  | "checker"
  | "leaves"
  | "snow"
  | "stripes"
  | "confetti"
  | "halftone"
  | "plaid"
  | "marquee"
  | "hazard"
  | "scanlines"
  | "aurora"
  | "knit"
  | "bubbles"
  | "comic"
  | "cracked";

export type CaptionFont = "display" | "hand" | "mono" | "script";

export interface FrameTheme {
  id: string;
  name: string;
  /** Short mood line shown under the swatch. */
  mood: string;
  pro: boolean;
  paper: string;
  /** Second colour used by patterns. */
  pattern2: string;
  ink: string;
  pattern: PatternId;
  /** White mat around each photo, as a fraction of an inch. 0 for none. */
  matIn: number;
  matColor: string;
  radiusIn: number;
  captionFont: CaptionFont;
  /** Suggested look for the photos; people can still change it. */
  suggestedFilter: FilterId;
  /** Month the frame was released ("2026-12"), used for "New" badges and monthly drops. */
  drop?: string;
  /** The strip pack this frame comes in (packs.ts). Core frames have none. */
  pack?: string;
  /** Artwork drawn over the pattern, behind the photos (titles, characters). */
  decor?: "doom-cover" | "doom-villain" | "doom-heroes";
  /** Motion shown over the on-screen preview only; prints and downloads stay still. */
  animation?: "doom";
}

export const FRAMES: readonly FrameTheme[] = [
  {
    id: "milk",
    name: "Fresh milk",
    mood: "Clean, white, timeless",
    pro: false,
    paper: "#fbf8f2",
    pattern2: "#efe7da",
    ink: "#2b2420",
    pattern: "none",
    matIn: 0,
    matColor: "#ffffff",
    radiusIn: 0.02,
    captionFont: "display",
    suggestedFilter: "none",
  },
  {
    id: "film-noir",
    name: "Film noir",
    mood: "Sprocket holes and silver",
    pro: false,
    paper: "#141210",
    pattern2: "#f2ede4",
    ink: "#f2ede4",
    pattern: "film",
    matIn: 0,
    matColor: "#000000",
    radiusIn: 0.01,
    captionFont: "mono",
    suggestedFilter: "mono",
  },
  {
    id: "kraft",
    name: "Kraft paper",
    mood: "Brown paper, warm and handmade",
    pro: false,
    paper: "#c9a77c",
    pattern2: "#b48f62",
    ink: "#3a2a1a",
    pattern: "grain",
    matIn: 0.04,
    matColor: "#f6efe3",
    radiusIn: 0,
    captionFont: "hand",
    suggestedFilter: "warm",
  },
  {
    id: "polka",
    name: "Butter polka",
    mood: "Sunny yellow with cream dots",
    pro: false,
    paper: "#f6d67a",
    pattern2: "#fcefc4",
    ink: "#4a3410",
    pattern: "dots",
    matIn: 0.035,
    matColor: "#fffaf0",
    radiusIn: 0.03,
    captionFont: "hand",
    suggestedFilter: "warm",
  },
  {
    id: "cherry-blossom",
    name: "Cherry blossom",
    mood: "Soft pink, falling petals",
    pro: true,
    paper: "#f9dfe3",
    pattern2: "#ef9fb0",
    ink: "#6b2b3a",
    pattern: "petals",
    matIn: 0.04,
    matColor: "#fffafa",
    radiusIn: 0.05,
    captionFont: "hand",
    suggestedFilter: "none",
  },
  {
    id: "picnic",
    name: "Picnic gingham",
    mood: "Red check, lemonade, summer",
    pro: true,
    paper: "#fbf3ea",
    pattern2: "#d9463d",
    ink: "#7a1f1a",
    pattern: "gingham",
    matIn: 0.04,
    matColor: "#ffffff",
    radiusIn: 0.02,
    captionFont: "display",
    suggestedFilter: "warm",
  },
  {
    id: "midnight",
    name: "Midnight",
    mood: "Navy sky full of little stars",
    pro: true,
    paper: "#1c2340",
    pattern2: "#f4e3a4",
    ink: "#f4e3a4",
    pattern: "stars",
    matIn: 0.03,
    matColor: "#f4efe3",
    radiusIn: 0.02,
    captionFont: "display",
    suggestedFilter: "cool",
  },
  {
    id: "love-letter",
    name: "Love letter",
    mood: "Cream paper and tiny red hearts",
    pro: true,
    paper: "#f7eee2",
    pattern2: "#c8323c",
    ink: "#8d1f2b",
    pattern: "hearts",
    matIn: 0.035,
    matColor: "#ffffff",
    radiusIn: 0.03,
    captionFont: "hand",
    suggestedFilter: "sepia",
  },
  {
    id: "y2k",
    name: "Y2K lilac",
    mood: "Checkerboard, glitter-pen energy",
    pro: true,
    paper: "#cfc2f2",
    pattern2: "#b3a1ea",
    ink: "#3b2a7a",
    pattern: "checker",
    matIn: 0.035,
    matColor: "#ffffff",
    radiusIn: 0.06,
    captionFont: "mono",
    suggestedFilter: "faded",
  },
  {
    id: "greenhouse",
    name: "Greenhouse",
    mood: "Sage green and scattered leaves",
    pro: true,
    paper: "#dfe7d3",
    pattern2: "#8fa77b",
    ink: "#2f4227",
    pattern: "leaves",
    matIn: 0.035,
    matColor: "#fbfaf4",
    radiusIn: 0.03,
    captionFont: "display",
    suggestedFilter: "none",
  },
  {
    id: "snow-day",
    name: "Snow day",
    mood: "Wintry blue, flakes drifting down",
    pro: true,
    paper: "#cfe0ee",
    pattern2: "#ffffff",
    ink: "#21415c",
    pattern: "snow",
    matIn: 0.035,
    matColor: "#ffffff",
    radiusIn: 0.03,
    captionFont: "display",
    suggestedFilter: "cool",
  },
  {
    id: "seventies",
    name: "Seventies den",
    mood: "Rust, mustard and brown stripes",
    pro: true,
    paper: "#f1e2c6",
    pattern2: "#c8692c",
    ink: "#4a2a12",
    pattern: "stripes",
    matIn: 0.035,
    matColor: "#fbf6ea",
    radiusIn: 0.04,
    captionFont: "display",
    suggestedFilter: "faded",
  },
  {
    id: "newsprint",
    name: "Newsprint",
    mood: "Halftone dots, morning paper",
    pro: false,
    paper: "#efece4",
    pattern2: "#b9b4a8",
    ink: "#1d1b18",
    pattern: "halftone",
    matIn: 0,
    matColor: "#ffffff",
    radiusIn: 0,
    captionFont: "mono",
    suggestedFilter: "mono",
    drop: "2026-12",
  },
  {
    id: "marquee",
    name: "Marquee",
    mood: "Black lacquer and warm bulbs",
    pro: true,
    paper: "#141110",
    pattern2: "#ffc95c",
    ink: "#ffd98a",
    pattern: "marquee",
    matIn: 0.03,
    matColor: "#f4ead6",
    radiusIn: 0.02,
    captionFont: "display",
    suggestedFilter: "warm",
    drop: "2026-12",
  },
  {
    id: "velvet",
    name: "Velvet curtain",
    mood: "Deep red, gold piping",
    pro: true,
    paper: "#6e121a",
    pattern2: "#e8b04b",
    ink: "#f6dca3",
    pattern: "marquee",
    matIn: 0.03,
    matColor: "#e8b04b",
    radiusIn: 0.01,
    captionFont: "hand",
    suggestedFilter: "warm",
    drop: "2026-12",
  },
  {
    id: "mistletoe",
    name: "Mistletoe tartan",
    mood: "Holiday plaid, cocoa weather",
    pro: true,
    paper: "#1f4a32",
    pattern2: "#b8262e",
    ink: "#fbf3e4",
    pattern: "plaid",
    matIn: 0.035,
    matColor: "#fbf3e4",
    radiusIn: 0.02,
    captionFont: "hand",
    suggestedFilter: "warm",
    drop: "2026-12",
  },
  {
    id: "tinsel",
    name: "Tinsel night",
    mood: "Gold confetti on black",
    pro: true,
    paper: "#0f0e12",
    pattern2: "#d9b25a",
    ink: "#f3e2b5",
    pattern: "confetti",
    matIn: 0.03,
    matColor: "#f7f1e6",
    radiusIn: 0.02,
    captionFont: "script",
    suggestedFilter: "none",
    drop: "2026-12",
  },
  {
    id: "birthday",
    name: "Birthday confetti",
    mood: "Sprinkles, candles, cake",
    pro: true,
    paper: "#fff6ea",
    pattern2: "#ff6b6b",
    ink: "#3d2a5c",
    pattern: "confetti",
    matIn: 0.035,
    matColor: "#ffffff",
    radiusIn: 0.04,
    captionFont: "hand",
    suggestedFilter: "none",
  },
  {
    id: "riso",
    name: "Riso pink",
    mood: "Fluorescent pink zine",
    pro: true,
    paper: "#fbe3ea",
    pattern2: "#ff48b0",
    ink: "#0b3d91",
    pattern: "halftone",
    matIn: 0.03,
    matColor: "#ffffff",
    radiusIn: 0,
    captionFont: "mono",
    suggestedFilter: "faded",
  },
  {
    id: "school-plaid",
    name: "School plaid",
    mood: "Navy and mustard, yearbook day",
    pro: true,
    paper: "#1f2a4a",
    pattern2: "#d9a441",
    ink: "#f5ecd9",
    pattern: "plaid",
    matIn: 0.035,
    matColor: "#f5ecd9",
    radiusIn: 0.02,
    captionFont: "display",
    suggestedFilter: "none",
  },
];

export const DEFAULT_FRAME_ID = "milk";

/** Core frames plus every frame that comes in a strip pack. */
export const ALL_FRAMES: readonly FrameTheme[] = [...FRAMES, ...PACK_FRAMES];

export function getFrame(id: string | null | undefined): FrameTheme {
  return ALL_FRAMES.find((f) => f.id === id) ?? FRAMES[0];
}

export function isFrameId(id: unknown): id is string {
  return typeof id === "string" && ALL_FRAMES.some((f) => f.id === id);
}

/**
 * Small deterministic random number generator (mulberry32). Seeding it from the
 * frame id means both people in a shared booth see the same petals in the
 * same places.
 */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
