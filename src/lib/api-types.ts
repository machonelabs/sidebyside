import type { FilterId } from "./filters";
import type { Crop } from "./geometry";
import type { Role } from "./layouts";
import type { PhotoLabel, TextSettings } from "./text";

export interface StripSettings {
  frameId: string;
  filter: FilterId;
  caption: string;
  showDate: boolean;
  text: TextSettings;
  /** One optional label per square, same order as the layout's cells. */
  labels: (PhotoLabel | null)[];
}

export const CAPTION_MAX = 40;

export interface SlotInfo {
  index: number;
  owner: Role;
  /** Changes whenever the photo changes; null when the square is empty. */
  version: string | null;
  crop: Crop;
}

export type GalleryStatus = "awaiting" | "pending" | "approved";

export interface SessionGalleryView {
  entryId: string;
  status: GalleryStatus;
  consent: { a: boolean; b: boolean | null };
}

export interface SessionView {
  id: string;
  layoutId: string;
  settings: StripSettings;
  role: Role;
  createdAt: number;
  expiresAt: number;
  slots: SlotInfo[];
  gallery: SessionGalleryView | null;
  /** Someone in this booth has Pro, so Pro features are unlocked for both people here. */
  boothPro: boolean;
  /** A free strip that was printed, downloaded or shared, so it can't change unless someone gets Pro. */
  finished: boolean;
}

export interface CreateSessionResponse {
  id: string;
  creatorToken: string;
  guestToken: string;
  expiresAt: number;
}

export interface GalleryCard {
  id: string;
  caption: string;
  approvedAt: number;
}

export interface GalleryManageView {
  id: string;
  status: GalleryStatus;
  caption: string;
  createdAt: number;
  consent: { a: boolean; b: boolean | null };
}

export interface GalleryReceipt {
  entryId: string;
  manageToken: string;
  status: GalleryStatus;
}

export interface ProStatus {
  pro: boolean;
  code: string | null;
}

export interface PoseGuideStatus {
  pro: boolean;
  remaining: number | null;
}

export interface SetupCheck {
  label: string;
  state: "ok" | "warn" | "missing";
  detail: string;
}

export interface InsightCount {
  id: string;
  label: string;
  count: number;
}

export interface InsightTotals {
  visits: number;
  boothOpens: number;
  strips: number;
  sharedBooths: number;
  proViews: number;
  checkouts: number;
  sales: number;
  signups: number;
  gallerySubmits: number;
}

export interface Insights {
  days: number;
  /** Anonymous usage counts start on the first day anything was recorded; older days show as zero. */
  daily: { day: string; visits: number; strips: number; sales: number }[];
  totals: InsightTotals;
  /** The same totals for the period just before, when it's within what we keep. */
  previous: InsightTotals | null;
  revenue: { currency: string; amount: number }[];
  funnel: InsightCount[];
  stripWays: InsightCount[];
  modes: InsightCount[];
  layouts: InsightCount[];
  frames: InsightCount[];
  filters: InsightCount[];
  pages: InsightCount[];
  feedback: { count: number; average: number | null; distribution: number[]; loved: InsightCount[]; fix: InsightCount[] };
  gallery: { pending: number; approved: number };
  albumSaves: number;
}

export interface FeedbackItem {
  rating: number;
  message: string;
  email: string | null;
  /** Quick-tap topics; missing on feedback sent before topics existed. */
  topics?: string[];
  page: string;
  createdAt: number;
}

/** GET /api/packs: live strip packs, packs this account bought, and whether it has Pro. */
export interface PacksStatus {
  live: string[];
  owned: string[];
  pro: boolean;
}
