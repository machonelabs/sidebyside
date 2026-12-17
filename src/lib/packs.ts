import type { StripSettings } from "./api-types";
import { ALL_FRAMES, getFrame, type FrameTheme } from "./frames";
import { ALL_LAYOUTS, getLayout, type LayoutDef } from "./layouts";

/**
 * Strip packs: a small set of frames (and sometimes a layout) built around one popular theme of the week.
 *
 * - A pack stays hidden until an admin puts it live on the admin page (Strip packs tab).
 * - Free packs are for everyone. Paid packs are included with Pro, or bought one at a time.
 * - To add next week's pack: add its frames/layout to packCatalog.ts (with `pack: "<id>"`),
 *   add an entry at the TOP of PACKS, deploy, then approve it in admin.
 */
export interface StripPack {
  id: string;
  name: string;
  /** One line for the booth card. */
  tagline: string;
  /** Monday of the week the theme was popular, e.g. "2026-12-14". Newest weeks show first. */
  week: string;
  /** Why it's the theme of the week, for the admin page. */
  topic: string;
  price: "free" | "paid";
  /** A caption idea people can tap to use. */
  caption?: string;
}

/** Price of one paid pack. Stripe charges this; the label is what people see. */
export const PACK_PRICE = { cents: 99, currency: "cad", label: "CA$0.99" } as const;

export const PACKS: readonly StripPack[] = [
  {
    id: "doomsday",
    name: "Doomsday",
    tagline: "Comic-book covers, an original villain and heroes, animated on screen.",
    week: "2026-12-14",
    topic: "End-of-the-world blockbuster season: doomsday is everywhere on TikTok and Instagram this week.",
    price: "paid",
    caption: "Last photo before the end",
  },
  {
    id: "year-rewind",
    name: "Year rewind",
    tagline: "Bold colours for your 2026 highlights.",
    week: "2026-12-14",
    topic: "Year-in-review season: music recaps and Year in Search are trending.",
    price: "free",
    caption: "2026, rewound",
  },
  {
    id: "aqua-nostalgia",
    name: "Aqua nostalgia",
    tagline: "A vintage winter in icy mint and teal.",
    week: "2026-12-14",
    topic: "Pinterest's theme of the week: aqua nostalgia, a vintage winter fantasy.",
    price: "free",
    caption: "Snowed in together",
  },
  {
    id: "ugly-sweater",
    name: "Ugly sweater",
    tagline: "Knitted frames for the sweater party.",
    week: "2026-12-14",
    topic: "Holiday party week: ugly sweater parties peak before Christmas.",
    price: "free",
    caption: "Ugly sweater squad",
  },
  {
    id: "midnight-2027",
    name: "Midnight 2027",
    tagline: "Gold confetti and champagne for New Year's Eve.",
    week: "2026-12-14",
    topic: "New Year's Eve planning starts now: parties, outfits and countdowns.",
    price: "free",
    caption: "Hello 2027",
  },
  {
    id: "cocoa-cabin",
    name: "Cocoa & cabin",
    tagline: "Cozy snow-day frames: cocoa, plaid and a warm fire.",
    week: "2026-12-14",
    topic: "Winter weather forecasts are trending; snow days and cozy nights in.",
    price: "free",
    caption: "Snow day",
  },
];

export function getPack(id: string | null | undefined): StripPack | null {
  return PACKS.find((p) => p.id === id) ?? null;
}

export function isPackId(id: unknown): id is string {
  return typeof id === "string" && PACKS.some((p) => p.id === id);
}

export const packFrames = (packId: string): FrameTheme[] => ALL_FRAMES.filter((f) => f.pack === packId);
export const packLayouts = (packId: string): LayoutDef[] => ALL_LAYOUTS.filter((l) => l.pack === packId);

/** What this person may use: Pro, the paid packs they bought, and which packs are live. */
export interface PackAccess {
  pro: boolean;
  owned: ReadonlySet<string>;
  live: ReadonlySet<string>;
}

export function packUnlocked(pack: StripPack, access: Pick<PackAccess, "pro" | "owned">): boolean {
  return pack.price === "free" || access.pro || access.owned.has(pack.id);
}

/** The packs this strip's frame and layout come from. */
export function packsUsed(settings: Pick<StripSettings, "frameId">, layoutId: string): StripPack[] {
  const ids = new Set([getFrame(settings.frameId).pack, getLayout(layoutId).pack].filter((x): x is string => Boolean(x)));
  return PACKS.filter((p) => ids.has(p.id));
}

/** Packs this strip uses that this person can't use: not live yet, or paid and not theirs. */
export function lockedPacksUsed(settings: Pick<StripSettings, "frameId">, layoutId: string, access: PackAccess): StripPack[] {
  return packsUsed(settings, layoutId).filter((p) => !access.live.has(p.id) || !packUnlocked(p, access));
}

/** Live packs, newest week first, in the order PACKS lists them within a week (the theme of the week leads). */
export function livePacks(live: ReadonlySet<string>): StripPack[] {
  return PACKS.filter((p) => live.has(p.id)).sort((a, b) => b.week.localeCompare(a.week));
}
