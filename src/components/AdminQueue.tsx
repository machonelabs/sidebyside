"use client";

import { useCallback, useEffect, useState } from "react";
import type { GalleryManageView } from "@/lib/api-types";
import { adminApi } from "@/lib/client/api";
import { ApiError, errorText } from "@/lib/client/request";
import { useToast } from "./Providers";
import { AdminAudit } from "./AdminAudit";
import { AdminEmails } from "./AdminEmails";
import { AdminFeedback } from "./AdminFeedback";
import { AdminInsights } from "./AdminInsights";
import { AdminPacks } from "./AdminPacks";
import { SetupCheckList } from "./SetupCheckList";
import { SkeletonList } from "./Skeleton";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "moderation", label: "Moderation" },
  { id: "packs", label: "Strip packs" },
  { id: "feedback", label: "Feedback" },
  { id: "emails", label: "Emails" },
  { id: "audit", label: "Audit log" },
  { id: "setup", label: "Setup" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const tabFromHash = (): Tab => {
  const h = typeof window === "undefined" ? "" : window.location.hash.slice(1);
  return TABS.some((t) => t.id === h) ? (h as Tab) : "overview";
};

/** Sign-in, then the admin tabs. The open tab is kept in the address, so a reload or link lands on it. */
export function AdminQueue() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [items, setItems] = useState<GalleryManageView[]>([]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      setItems((await adminApi.queue()).items);
      setAuthed(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return setAuthed(false);
      toast(errorText(e, "The queue couldn't load."), "error");
    }
  }, [toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    const sync = () => setTab(tabFromHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  function open(next: Tab) {
    setTab(next);
    history.replaceState(null, "", next === "overview" ? window.location.pathname : `#${next}`);
  }

  function onTabKey(e: React.KeyboardEvent, i: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(i + step + TABS.length) % TABS.length].id;
    open(next);
    document.getElementById(`admin-tab-${next}`)?.focus();
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await adminApi.login(password);
    } catch (err) {
      return setError(errorText(err, "Sign-in failed."));
    }
    setPassword("");
    toast("Signed in.", "success");
    await load();
  }

  async function decide(id: string, decision: "approve" | "reject") {
    try {
      await adminApi.review(id, decision);
      setItems((xs) => xs.filter((x) => x.id !== id));
      toast(decision === "approve" ? "Approved. It's live in the gallery." : "Rejected and deleted.", "success");
    } catch (e) {
      toast(errorText(e, "That didn't work."), "error");
    }
  }

  if (authed === null) return <SkeletonList rows={4} label="Loading…" />;
  if (!authed)
    return (
      <form onSubmit={login} className="card glass" style={{ maxWidth: 420 }}>
        <div className="field">
          <label htmlFor="admin-pw">Admin password</label>
          <input id="admin-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary" type="submit">
          Sign in
        </button>
      </form>
    );

  return (
    <>
      <div className="admin-bar">
        <div className="admin-tabs" role="tablist" aria-label="Admin sections">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              id={`admin-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls="admin-panel"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => open(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              {t.label}
              {t.id === "moderation" && items.length > 0 && <span className="admin-badge">{items.length}</span>}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-small btn-quiet"
          onClick={async () => {
            await adminApi.logout().catch(() => undefined);
            setAuthed(false);
            toast("Signed out.");
          }}
        >
          Sign out
        </button>
      </div>

      <div id="admin-panel" role="tabpanel" aria-labelledby={`admin-tab-${tab}`} className="admin-panel">
        {tab === "overview" && <AdminInsights />}
        {tab === "moderation" && <Moderation items={items} onRefresh={load} onDecide={decide} />}
        {tab === "packs" && <AdminPacks />}
        {tab === "feedback" && <AdminFeedback />}
        {tab === "emails" && <AdminEmails />}
        {tab === "audit" && <AdminAudit />}
        {tab === "setup" && <SetupCheckList />}
      </div>
    </>
  );
}

function Moderation({
  items,
  onRefresh,
  onDecide,
}: {
  items: GalleryManageView[];
  onRefresh: () => void;
  onDecide: (id: string, decision: "approve" | "reject") => void;
}) {
  return (
    <section aria-labelledby="mod-title">
      <div className="admin-feedback-head">
        <h2 id="mod-title">Gallery moderation</h2>
        <span className="status">{items.length} waiting</span>
        <button type="button" className="btn btn-small" onClick={onRefresh}>
          Refresh
        </button>
      </div>
      <p className="muted">
        Only strips that everyone pictured agreed to share arrive here. Approve to publish, or reject to delete it permanently. Unreviewed
        submissions delete themselves after 30 days.
      </p>
      {items.length === 0 ? (
        <p className="empty">Nothing to review. Lovely.</p>
      ) : (
        <div className="grid-3">
          {items.map((it) => (
            <article key={it.id} className="card glass" style={{ display: "grid", gap: "0.75rem" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/gallery/${it.id}/image`} alt={`Submission ${it.caption}`} style={{ maxHeight: 360, width: "auto", margin: "0 auto" }} />
              <p style={{ margin: 0 }}>
                <strong>{it.caption || "No caption"}</strong>
                <br />
                <small className="muted">
                  {new Date(it.createdAt).toLocaleString()} · consent: {it.consent.b === null ? "one device" : "both people"}
                </small>
              </p>
              <div className="btn-row">
                <button type="button" className="btn btn-small btn-primary" onClick={() => onDecide(it.id, "approve")}>
                  Approve
                </button>
                <button type="button" className="btn btn-small" onClick={() => onDecide(it.id, "reject")}>
                  Reject &amp; delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
