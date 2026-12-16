"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adminApi, type AdminEmail, type EmailText } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { useToast } from "./Providers";
import { SkeletonList } from "./Skeleton";

type StatusFilter = "all" | "on" | "off" | "edited" | "unsaved";
type View = "desktop" | "mobile" | "text";
type Field = "subject" | "body" | "buttonLabel" | "after";

const CATEGORIES = ["All", "Account", "Payments", "Gallery"] as const;
const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "on", label: "On" },
  { id: "off", label: "Off" },
  { id: "edited", label: "Edited" },
  { id: "unsaved", label: "Unsaved" },
];
const TEST_TO_KEY = "sbs-admin-test-email";

const plain = (t: EmailText): EmailText => ({ enabled: t.enabled, subject: t.subject, body: t.body, after: t.after, buttonLabel: t.buttonLabel });
const same = (a: EmailText, b: EmailText) =>
  a.enabled === b.enabled && a.subject === b.subject && a.body === b.body && a.after === b.after && a.buttonLabel === b.buttonLabel;

function ago(t: number | null): string {
  if (!t) return "never";
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * Every email the app sends customers, as one accordion, all open by default.
 * Search, filter by category and status, expand or collapse everything, and edit with a live preview.
 */
export function AdminEmails() {
  const toast = useToast();
  const [items, setItems] = useState<AdminEmail[] | null>(null);
  const [sending, setSending] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [open, setOpen] = useState<Set<string> | null>(null);
  const [drafts, setDrafts] = useState<Record<string, EmailText>>({});
  const [testTo, setTestTo] = useState("");

  const load = useCallback(async (resetKeys?: string[]) => {
    try {
      const r = await adminApi.emails();
      setItems(r.items);
      setSending(r.sendingEnabled);
      setError(null);
      setOpen((o) => o ?? new Set(r.items.map((i) => i.key)));
      setDrafts((d) => {
        const next = { ...d };
        for (const it of r.items) if (!next[it.key] || resetKeys?.includes(it.key)) next[it.key] = plain(it.text);
        return next;
      });
    } catch (e) {
      setError(errorText(e, "Emails couldn't load."));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    try {
      setTestTo(localStorage.getItem(TEST_TO_KEY) ?? "");
    } catch {
      /* storage blocked */
    }
  }, [load]);

  const rememberTestTo = (v: string) => {
    setTestTo(v);
    try {
      localStorage.setItem(TEST_TO_KEY, v);
    } catch {
      /* storage blocked */
    }
  };

  const dirty = useCallback((it: AdminEmail) => Boolean(drafts[it.key] && !same(drafts[it.key], plain(it.text))), [drafts]);

  const shown = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      const d = drafts[it.key] ?? plain(it.text);
      if (category !== "All" && it.category !== category) return false;
      if (status === "on" && !d.enabled) return false;
      if (status === "off" && d.enabled) return false;
      if (status === "edited" && !it.text.custom) return false;
      if (status === "unsaved" && !dirty(it)) return false;
      if (!q) return true;
      return [it.label, it.when, it.category, d.subject, d.body, d.after, d.buttonLabel].some((s) => s.toLowerCase().includes(q));
    });
  }, [items, drafts, query, category, status, dirty]);

  const openSet = open ?? new Set<string>();
  const unsaved = items?.filter(dirty) ?? [];
  const allOpen = shown.length > 0 && shown.every((it) => openSet.has(it.key));
  const filtered = query.trim() !== "" || category !== "All" || status !== "all";

  useEffect(() => {
    if (!unsaved.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved.length]);

  const toggleOpen = (key: string) =>
    setOpen((o) => {
      const n = new Set(o ?? []);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  function expandCollapseAll() {
    const keys = shown.map((s) => s.key);
    setOpen((o) => {
      const n = new Set(o ?? []);
      for (const k of keys) {
        if (allOpen) n.delete(k);
        else n.add(k);
      }
      return n;
    });
  }

  async function saveAll() {
    try {
      await Promise.all(unsaved.map((it) => adminApi.saveEmail(it.key, drafts[it.key])));
      await load(unsaved.map((u) => u.key));
      toast(`Saved ${unsaved.length} email${unsaved.length === 1 ? "" : "s"}.`, "success");
    } catch (e) {
      toast(errorText(e, "Some changes didn't save."), "error");
    }
  }

  return (
    <section className="mail-admin" aria-labelledby="emails-title">
      <header className="mail-admin-head">
        <div>
          <h2 id="emails-title">Emails</h2>
          <p className="muted">
            What customers receive at each step. Greeting, sign-off, logo and footer are added for you. Leave a blank line between paragraphs.
          </p>
        </div>
        {items && (
          <p className="mail-admin-summary">
            {items.length} emails · {items.filter((i) => (drafts[i.key] ?? i.text).enabled).length} on · {items.filter((i) => i.text.custom).length} edited
            {unsaved.length > 0 && <strong> · {unsaved.length} unsaved</strong>}
          </p>
        )}
      </header>

      {!sending && (
        <p className="mail-admin-warning" role="status">
          Sending is off: RESEND_API_KEY isn&apos;t set, so no emails go out.
        </p>
      )}

      <div className="mail-toolbar" role="toolbar" aria-label="Find and arrange emails">
        <label className="mail-search">
          <span className="visually-hidden">Search emails</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16">
            <path d="M8.5 3a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Zm0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm4.9 8.3 3.6 3.6-1.1 1.1-3.6-3.6 1.1-1.1Z" fill="currentColor" />
          </svg>
          <input type="search" placeholder="Search subject, text or name" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label className="mail-select">
          <span>Category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className="mail-segments" role="radiogroup" aria-label="Status">
          {STATUSES.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={status === s.id} onClick={() => setStatus(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="mail-toolbar-end">
          {filtered && (
            <button
              type="button"
              className="btn btn-small btn-quiet"
              onClick={() => {
                setQuery("");
                setCategory("All");
                setStatus("all");
              }}
            >
              Clear
            </button>
          )}
          {unsaved.length > 0 && (
            <button type="button" className="btn btn-primary btn-small" onClick={saveAll}>
              Save all ({unsaved.length})
            </button>
          )}
          <button type="button" className="btn btn-small" disabled={!shown.length} onClick={expandCollapseAll}>
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>
      </div>

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {!items && !error && <SkeletonList rows={6} label="Loading emails…" />}
      {items && filtered && <p className="mail-count-line">Showing {shown.length} of {items.length}</p>}
      {items && shown.length === 0 && <p className="mail-empty">No emails match these filters.</p>}

      <div className="mail-accordion">
        {shown.map((it) => (
          <EmailRow
            key={it.key}
            item={it}
            draft={drafts[it.key] ?? plain(it.text)}
            setDraft={(t) => setDrafts((d) => ({ ...d, [it.key]: t }))}
            dirty={dirty(it)}
            open={openSet.has(it.key)}
            onToggleOpen={() => toggleOpen(it.key)}
            onSaved={(reset) => load(reset ? [it.key] : undefined)}
            testTo={testTo}
            setTestTo={rememberTestTo}
            highlight={query.trim()}
          />
        ))}
      </div>
    </section>
  );
}

function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function EmailRow({
  item,
  draft,
  setDraft,
  dirty,
  open,
  onToggleOpen,
  onSaved,
  testTo,
  setTestTo,
  highlight,
}: {
  item: AdminEmail;
  draft: EmailText;
  setDraft: (t: EmailText) => void;
  dirty: boolean;
  open: boolean;
  onToggleOpen: () => void;
  onSaved: (resetDraft: boolean) => Promise<void>;
  testTo: string;
  setTestTo: (v: string) => void;
  highlight: string;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>("desktop");
  const [preview, setPreview] = useState<{ subject: string; html: string; text: string } | null>(null);
  const lastField = useRef<Field>("body");
  const refs = useRef<Partial<Record<Field, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const id = (f: string) => `mail-${item.key}-${f}`;
  const set = <K extends keyof EmailText>(k: K, v: EmailText[K]) => setDraft({ ...draft, [k]: v });

  // Live preview, shortly after typing stops.
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      adminApi
        .previewEmail(item.key, { ...draft, subject: draft.subject.trim() || "(no subject)", body: draft.body.trim() || "…" })
        .then(setPreview)
        .catch(() => undefined);
    }, 350);
    return () => clearTimeout(t);
  }, [draft, item.key, open]);

  async function run(fn: () => Promise<unknown>, ok?: string) {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok, "success");
    } catch (e) {
      toast(errorText(e, "That didn't work."), "error");
    } finally {
      setBusy(false);
    }
  }

  const save = () => run(async () => (await adminApi.saveEmail(item.key, draft), await onSaved(true)), `Saved “${item.label}”.`);

  // The switch saves straight away and keeps any other unsaved edits as a draft.
  const toggleEnabled = (enabled: boolean) => {
    setDraft({ ...draft, enabled });
    void run(
      async () => (await adminApi.saveEmail(item.key, { ...plain(item.text), enabled }), await onSaved(false)),
      enabled ? `“${item.label}” is on.` : `“${item.label}” is off.`,
    );
  };

  function insert(token: string) {
    const f = lastField.current;
    const el = refs.current[f];
    const value = draft[f];
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    set(f, value.slice(0, start) + token + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  const bind = (f: Field) => ({
    id: id(f),
    value: draft[f],
    ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => {
      refs.current[f] = el;
    },
    onFocus: () => {
      lastField.current = f;
    },
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(f, e.target.value),
  });

  const paragraphs = draft.body.split(/\n\s*\n/).filter((p) => p.trim()).length;

  return (
    <article className={`mail-item${open ? " is-open" : ""}${draft.enabled ? "" : " is-off"}`} aria-labelledby={id("title")}>
      <div className="mail-item-head">
        <button type="button" className="mail-item-toggle" aria-expanded={open} aria-controls={id("panel")} onClick={onToggleOpen}>
          <svg className="mail-chevron" aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
            <path d="M5.5 3.5 10 8l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="mail-item-title">
            <span id={id("title")} className="mail-item-name">
              <Mark text={item.label} q={highlight} />
            </span>
            <span className="mail-item-when">{item.when}</span>
          </span>
        </button>
        <span className="mail-item-meta">
          <span className="mail-tag">{item.category}</span>
          {dirty && <span className="mail-badge mail-badge-unsaved">Unsaved</span>}
          {item.text.custom && <span className="mail-badge">Edited</span>}
          <span className="mail-stats" title={item.stats.lastSentAt ? new Date(item.stats.lastSentAt).toLocaleString() : "Not sent yet"}>
            <strong>{item.stats.sent30}</strong> sent · 30 days · last {ago(item.stats.lastSentAt)}
          </span>
        </span>
        <label className="switch mail-switch">
          <span className="visually-hidden">Send “{item.label}”</span>
          <input type="checkbox" checked={draft.enabled} disabled={busy} onChange={(e) => toggleEnabled(e.target.checked)} />
        </label>
      </div>

      {open && (
        <div
          id={id("panel")}
          className="mail-item-panel"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
              e.preventDefault();
              if (dirty && !busy) void save();
            }
          }}
        >
          <div className="mail-editor">
            <div className="mail-field">
              <div className="mail-field-label">
                <label htmlFor={id("subject")}>Subject</label>
                <span className={draft.subject.length > 70 ? "mail-count is-long" : "mail-count"}>
                  {draft.subject.length}/70{draft.subject.length > 70 ? " · may be cut off in inboxes" : ""}
                </span>
              </div>
              <input {...bind("subject")} maxLength={200} />
            </div>

            <div className="mail-field">
              <div className="mail-field-label">
                <label htmlFor={id("body")}>Message{item.hasCode ? " · before the restore code" : item.hasButton ? " · before the button" : ""}</label>
                <span className="mail-count">
                  {paragraphs} paragraph{paragraphs === 1 ? "" : "s"}
                </span>
              </div>
              <textarea {...bind("body")} rows={8} maxLength={4000} />
            </div>

            {item.hasButton && (
              <div className="mail-field">
                <div className="mail-field-label">
                  <label htmlFor={id("buttonLabel")}>Button</label>
                  <span className="mail-count">Leave empty to hide it</span>
                </div>
                <input {...bind("buttonLabel")} maxLength={60} />
              </div>
            )}

            <div className="mail-field">
              <div className="mail-field-label">
                <label htmlFor={id("after")}>After {item.hasCode ? "the code" : item.hasButton ? "the button" : "the message"}</label>
                <span className="mail-count">Optional</span>
              </div>
              <textarea {...bind("after")} rows={3} maxLength={2000} />
            </div>

            <div className="mail-vars">
              <span>Insert</span>
              {item.vars.map((v) => (
                <button key={v} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(`{${v}}`)}>
                  {`{${v}}`}
                </button>
              ))}
            </div>

            <div className="mail-actions">
              <button type="button" className="btn btn-primary btn-small" disabled={!dirty || busy} onClick={save}>
                Save
              </button>
              <button type="button" className="btn btn-small" disabled={!dirty || busy} onClick={() => setDraft(plain(item.text))}>
                Discard changes
              </button>
              <button
                type="button"
                className="btn btn-small btn-quiet"
                disabled={busy || !item.text.custom}
                onClick={() =>
                  run(async () => {
                    await adminApi.resetEmail(item.key);
                    await onSaved(true);
                  }, "Back to the original wording.")
                }
              >
                Reset to default
              </button>
              <span className="mail-meta">
                {item.text.updatedAt ? `Edited ${new Date(item.text.updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}` : "Original wording"}
                {dirty && " · ⌘S to save"}
              </span>
            </div>
          </div>

          <div className="mail-preview">
            <div className="mail-preview-bar">
              <div className="mail-segments" role="radiogroup" aria-label="Preview">
                {(["desktop", "mobile", "text"] as View[]).map((v) => (
                  <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)}>
                    {v === "desktop" ? "Desktop" : v === "mobile" ? "Mobile" : "Plain text"}
                  </button>
                ))}
              </div>
              <span className="mail-meta">Live preview · example values</span>
            </div>
            <div className="mail-inbox">
              <span className="mail-inbox-from">Side by Side Booth</span>
              <span className="mail-inbox-subject">{preview?.subject ?? draft.subject}</span>
            </div>
            {view === "text" ? (
              <pre className="mail-plain">{preview?.text ?? ""}</pre>
            ) : (
              <div className={`mail-frame mail-frame-${view}`}>
                {preview ? <iframe title={`Preview of ${item.label}`} srcDoc={preview.html} sandbox="allow-same-origin" /> : <div className="mail-frame-empty">Loading preview…</div>}
              </div>
            )}
            <form
              className="mail-test"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => adminApi.testEmail(item.key, draft, testTo.trim()), `Test sent to ${testTo.trim()}.`);
              }}
            >
              <label htmlFor={id("test")}>Send this version as a test</label>
              <div className="mail-test-row">
                <input id={id("test")} type="email" required placeholder="you@machonelabs.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
                <button type="submit" className="btn btn-small" disabled={busy}>
                  Send test
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}
