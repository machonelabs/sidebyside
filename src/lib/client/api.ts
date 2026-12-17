import type {
  CreateSessionResponse,
  FeedbackItem,
  Insights,
  GalleryCard,
  GalleryManageView,
  GalleryReceipt,
  PacksStatus,
  PoseGuideStatus,
  ProStatus,
  SessionView,
  SetupCheck,
  StripSettings,
} from "@/lib/api-types";
import type { Crop } from "@/lib/geometry";
import { partnerCode } from "./partnerCode";
import { ApiError, jpegBody, jsonBody, request } from "./request";

export interface StripMeta {
  id: string;
  caption: string;
  createdAt: number;
  expiresAt: number | null;
  saved: boolean;
}

export interface AlbumStrip extends StripMeta {
  /** A shared booth still waiting for the other person's photos. */
  booth?: string;
}

export interface HostedStripResponse extends StripMeta {
  deleteKey: string | null;
  /** A free account's album was full, so this copy is kept for 24 hours instead. */
  albumFull: boolean;
}

export interface GalleryPage {
  items: GalleryCard[];
  total: number;
  offset: number;
  pageSize: number;
}

const DELETE: RequestInit = { method: "DELETE" };
const deleteKeyHeader = (key: string | null) => ({ "x-delete-key": key ?? "" });
const captionHeader = (caption: string) => ({ "x-caption": encodeURIComponent(caption) });

export const sessionApi = {
  create: (layoutId: string, settings: StripSettings) => request<CreateSessionResponse>("/api/sessions", jsonBody("POST", { layoutId, settings })),
  get: (id: string, token: string) => request<SessionView>(`/api/sessions/${id}`, { token }),
  updateSettings: (id: string, token: string, patch: Partial<StripSettings>) =>
    request<SessionView>(`/api/sessions/${id}`, { ...jsonBody("PATCH", patch), token }),
  renewInvite: (id: string, token: string) => request<{ guestToken: string }>(`/api/sessions/${id}/invite`, { method: "POST", token }),
  destroy: (id: string, token: string) => request<{ deleted: boolean }>(`/api/sessions/${id}`, { ...DELETE, token }),
  finish: (id: string, token: string) => request<SessionView>(`/api/sessions/${id}/finish`, { method: "POST", token }),
  upload: (id: string, token: string, index: number, blob: Blob) =>
    request<{ version: string; crop: Crop }>(`/api/sessions/${id}/slots/${index}`, { ...jpegBody("PUT", blob), token }),
  setCrop: (id: string, token: string, index: number, crop: Crop) =>
    request<{ ok: true }>(`/api/sessions/${id}/slots/${index}`, { ...jsonBody("PATCH", crop), token }),
  clear: (id: string, token: string, index: number) => request<{ ok: true }>(`/api/sessions/${id}/slots/${index}`, { ...DELETE, token }),
  photo: (id: string, token: string, index: number) => request<Blob>(`/api/sessions/${id}/slots/${index}`, { token }),
  galleryPreview: (id: string, token: string) => request<Blob>(`/api/sessions/${id}/gallery`, { token }),
  gallerySubmit: (id: string, token: string, jpeg: Blob) =>
    request<GalleryReceipt>(`/api/sessions/${id}/gallery`, { ...jpegBody("POST", jpeg, { "x-gallery-consent": "i-agree" }), token }),
  galleryConsent: (id: string, token: string) =>
    request<GalleryReceipt>(`/api/sessions/${id}/gallery`, { method: "PUT", token, headers: { "x-gallery-consent": "i-agree" } }),
  galleryDecline: (id: string, token: string) => request<{ removed: true }>(`/api/sessions/${id}/gallery`, { ...DELETE, token }),
};

export const galleryApi = {
  list: (offset: number) => request<GalleryPage>(`/api/gallery?offset=${offset}`),
  submit: (jpeg: Blob, caption: string) =>
    request<GalleryReceipt>("/api/gallery", jpegBody("POST", jpeg, { "x-gallery-consent": "everyone-agreed", ...captionHeader(caption) })),
  manage: (entryId: string, token: string) => request<GalleryManageView>(`/api/gallery/${entryId}`, { token }),
  image: (entryId: string, token: string) => request<Blob>(`/api/gallery/${entryId}/image`, { token }),
  withdraw: (entryId: string, token: string) => request<{ removed: true }>(`/api/gallery/${entryId}`, { ...DELETE, token }),
};

export const stripApi = {
  host: (jpeg: Blob, caption: string, opts: { replaces?: { id: string; deleteKey: string | null }; source?: string; booth?: string } = {}) =>
    request<HostedStripResponse>(
      "/api/strips",
      jpegBody("POST", jpeg, {
        ...captionHeader(caption),
        ...(opts.replaces ? { "x-replaces": opts.replaces.id, ...deleteKeyHeader(opts.replaces.deleteKey) } : {}),
        ...(opts.source ? { "x-source": opts.source } : {}),
        ...(opts.booth ? { "x-booth": opts.booth } : {}),
      }),
    ),
  get: (id: string) => request<StripMeta & { mine: boolean }>(`/api/strips/${id}`),
  image: (id: string) => request<Blob>(`/api/strips/${id}/image`),
  claim: (id: string, deleteKey: string | null) => request<StripMeta>(`/api/strips/${id}/claim`, { method: "POST", headers: deleteKeyHeader(deleteKey) }),
  remove: (id: string, deleteKey: string | null = null) => request<{ deleted: true }>(`/api/strips/${id}`, { ...DELETE, headers: deleteKeyHeader(deleteKey) }),
  album: () => request<{ items: AlbumStrip[] }>("/api/album"),
};

export const proApi = {
  status: () => request<ProStatus>("/api/pro/status"),
  restore: (code: string) => request<{ pro: true }>("/api/pro/restore", jsonBody("POST", { code })),
  forget: () => request<{ pro: false }>("/api/pro/restore", DELETE),
  checkout: (code: string | null) => request<{ url: string }>("/api/checkout", jsonBody("POST", { code })),
};

export interface MyData {
  strips: number;
  devices: number;
  pro: "own" | "shared" | null;
  code: string | null;
}

export const myDataApi = {
  get: () => request<MyData>("/api/me/data"),
  remove: () => request<{ deleted: true; strips: number }>("/api/me/data", DELETE),
};

const CHECKOUT_AFTER_SIGN_IN = "sbs-checkout-after-signin";
/** Added to the address a Pro button's sign-in returns to. */
export const CHECKOUT_PARAM = "checkout";
/** How long a "buy after signing in" intent lasts, so a later, unrelated sign-in doesn't open checkout. */
const CHECKOUT_INTENT_MS = 15 * 60 * 1000;

/** Remembers, in this tab only, that sign-in was opened by a Pro button. */
function markCheckoutAfterSignIn(): void {
  try {
    sessionStorage.setItem(CHECKOUT_AFTER_SIGN_IN, String(Date.now()));
  } catch {
    /* storage blocked: they'll just land back on the page and tap again */
  }
}

/** True once (and clears it) if this tab asked to buy Pro before signing in, within the last 15 minutes. */
export function takeCheckoutAfterSignIn(): boolean {
  try {
    const at = Number(sessionStorage.getItem(CHECKOUT_AFTER_SIGN_IN));
    sessionStorage.removeItem(CHECKOUT_AFTER_SIGN_IN);
    return at > 0 && Date.now() - at < CHECKOUT_INTENT_MS;
  } catch {
    return false;
  }
}

/**
 * Sends the buyer to Stripe Checkout. Resolves "redirect" when the browser is leaving for checkout,
 * or "signin" when it opened the sign-in window instead, so the caller can put its button back.
 */
export async function startCheckout(): Promise<"redirect" | "signin"> {
  try {
    window.location.assign((await proApi.checkout(partnerCode())).url);
    return "redirect";
  } catch (e) {
    // Buying needs an account: open sign-in, and come back to the same page afterwards.
    const clerk = (window as unknown as { Clerk?: { openSignIn: (o: Record<string, unknown>) => void } }).Clerk;
    if (e instanceof ApiError && e.status === 401 && clerk) {
      // Only this sign-in comes back with ?checkout=1, so signing in from the header never opens checkout.
      markCheckoutAfterSignIn();
      const back = new URL(window.location.href);
      back.searchParams.set(CHECKOUT_PARAM, "1");
      clerk.openSignIn({ forceRedirectUrl: back.href, signUpForceRedirectUrl: back.href });
      return "signin";
    }
    throw e;
  }
}

export const packsApi = {
  status: () => request<PacksStatus>("/api/packs"),
  checkout: (packId: string) => request<{ url: string }>("/api/packs/checkout", jsonBody("POST", { packId })),
};

/** The booth reads this after sign-in to carry on buying the pack that opened it. */
export const BUY_PACK_PARAM = "buypack";
const PACK_AFTER_SIGN_IN = "sbs-pack-after-signin";

/** Sends the buyer to Stripe Checkout for one pack, or opens sign-in first (then the booth carries on). */
export async function startPackCheckout(packId: string): Promise<"redirect" | "signin"> {
  try {
    window.location.assign((await packsApi.checkout(packId)).url);
    return "redirect";
  } catch (e) {
    const clerk = (window as unknown as { Clerk?: { openSignIn: (o: Record<string, unknown>) => void } }).Clerk;
    if (e instanceof ApiError && e.status === 401 && clerk) {
      try {
        sessionStorage.setItem(PACK_AFTER_SIGN_IN, JSON.stringify({ packId, at: Date.now() }));
      } catch {
        /* storage blocked: they'll land back on the pack and tap again */
      }
      const back = new URL(window.location.href);
      back.searchParams.set(BUY_PACK_PARAM, packId);
      clerk.openSignIn({ forceRedirectUrl: back.href, signUpForceRedirectUrl: back.href });
      return "signin";
    }
    throw e;
  }
}

/** True once (and clears it) if this tab asked to buy this pack before signing in, within the last 15 minutes. */
export function takePackAfterSignIn(packId: string): boolean {
  try {
    const raw = sessionStorage.getItem(PACK_AFTER_SIGN_IN);
    sessionStorage.removeItem(PACK_AFTER_SIGN_IN);
    const v = raw ? (JSON.parse(raw) as { packId?: string; at?: number }) : null;
    return Boolean(v && v.packId === packId && typeof v.at === "number" && Date.now() - v.at < CHECKOUT_INTENT_MS);
  } catch {
    return false;
  }
}

export const poseGuideApi = {
  status: () => request<PoseGuideStatus>("/api/pose-guide"),
  unlock: (poseId: string) => request<PoseGuideStatus>("/api/pose-guide", jsonBody("POST", { poseId })),
};

export const feedbackApi = {
  send: (body: { rating: number; message: string; email: string; topics: string[]; page: string; website: string }) =>
    request<{ ok: true; emailed: boolean }>("/api/feedback", jsonBody("POST", body)),
};

export const adminApi = {
  queue: () => request<{ items: GalleryManageView[] }>("/api/admin/queue"),
  login: (password: string) => request<{ ok: true }>("/api/admin/login", jsonBody("POST", { password })),
  logout: () => request<{ ok: true }>("/api/admin/login", DELETE),
  review: (id: string, decision: "approve" | "reject") => request<{ ok: true }>(`/api/admin/gallery/${id}`, jsonBody("POST", { decision })),
  setup: () => request<{ checks: SetupCheck[] }>("/api/admin/setup"),
  feedback: () => request<{ items: FeedbackItem[] }>("/api/admin/feedback"),
  insights: (days: number) => request<Insights>(`/api/admin/insights?days=${days}`),
  emails: () => request<{ items: AdminEmail[]; sendingEnabled: boolean }>("/api/admin/emails"),
  packs: () => request<{ status: Record<string, "pending" | "live" | "hidden">; sold: Record<string, number> }>("/api/admin/packs"),
  setPack: (packId: string, status: "pending" | "live" | "hidden") => request<{ ok: true }>("/api/admin/packs", jsonBody("POST", { packId, status })),
  saveEmail: (key: string, text: EmailText) => request<{ ok: true }>(`/api/admin/emails/${key}`, jsonBody("PUT", text)),
  resetEmail: (key: string) => request<{ ok: true }>(`/api/admin/emails/${key}`, DELETE),
  previewEmail: (key: string, text: EmailText) => request<{ subject: string; html: string; text: string }>(`/api/admin/emails/${key}`, jsonBody("POST", { action: "preview", text })),
  testEmail: (key: string, text: EmailText, to: string) => request<{ ok: true }>(`/api/admin/emails/${key}`, jsonBody("POST", { action: "test", text, to })),
  audit: (q: AuditQuery) => request<{ items: AuditEntry[]; actor: string | null }>(`/api/admin/audit?${auditParams(q)}`),
};

export interface EmailText {
  enabled: boolean;
  subject: string;
  body: string;
  after: string;
  buttonLabel: string;
}

export interface AdminEmail {
  key: string;
  label: string;
  category: "Account" | "Payments" | "Gallery";
  stats: { sent30: number; lastSentAt: number | null };
  when: string;
  vars: string[];
  hasButton: boolean;
  hasCode: boolean;
  text: EmailText & { custom: boolean; updatedAt: number | null };
  defaults: EmailText;
}

export interface AuditEntry {
  at: number;
  category: "payment" | "account" | "content" | "admin";
  action: string;
  actor: string;
  email?: string | null;
  target?: string;
  detail?: Record<string, string | number | boolean | null>;
}

export interface AuditQuery {
  category: string;
  days: number;
  user: string;
}

export function auditParams(q: AuditQuery, format?: "csv"): string {
  const p = new URLSearchParams({ days: String(q.days) });
  if (q.category) p.set("category", q.category);
  if (q.user.trim()) p.set("user", q.user.trim());
  if (format) p.set("format", format);
  return p.toString();
}
