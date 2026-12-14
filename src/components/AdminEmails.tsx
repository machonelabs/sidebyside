"use client";

import { useEffect, useState } from "react";
import { adminApi, type AdminEmail, type EmailText } from "@/lib/client/api";
import { errorText } from "@/lib/client/request";
import { useToast } from "./Providers";
import { SkeletonList } from "./Skeleton";

/** Every email the app sends customers: switch each on or off, edit its words, preview and send a test. */
export function AdminEmails() {
  const [items, setItems] = useState<AdminEmail[] | null>(null);
  const [sending, setSending] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = () =>
    adminApi
      .emails()
      .then((r) => {
        setItems(r.items);
        setSending(r.sendingEnabled);
        setError(null);
      })
      .catch((e) => setError(errorText(e, "Emails couldn't load.")));

  useEffect(() => {
    void load();
  }, []);

  return (
    <section className="admin-emails" aria-labelledby="emails-title">
      <div className="admin-feedback-head">
        <h2 id="emails-title">Emails</h2>
      </div>
      <p className="muted">
        The emails customers get at each step. Use placeholders in curly brackets, like {"{name}"} or {"{code}"}. Leave a blank line between
        paragraphs. Greeting, sign-off, logo and footer are added for you.
      </p>
      {!sending && (
        <p className="error-text" role="status">
          Sending is off: RESEND_API_KEY isn&apos;t set, so no emails go out.
        </p>
      )}
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {!items && !error && <SkeletonList rows={6} label="Loading emails…" />}
      {items && (
        <ul className="admin-email-list">
          {items.map((it) => (
            <li key={it.key} className="admin-email card glass">
              <button type="button" className="admin-email-row" aria-expanded={open === it.key} onClick={() => setOpen(open === it.key ? null : it.key)}>
                <span className="admin-email-name">
                  <strong>{it.label}</strong>
                  <span className="muted">{it.when}</span>
                </span>
                <span className={`status ${it.text.enabled ? "" : "status-off"}`}>
                  {it.text.enabled ? "On" : "Off"}
                  {it.text.custom ? " · edited" : ""}
                </span>
              </button>
              {open === it.key && <EmailEditor item={it} onSaved={load} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EmailEditor({ item, onSaved }: { item: AdminEmail; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [text, setText] = useState<EmailText>({
    enabled: item.text.enabled,
    subject: item.text.subject,
    body: item.text.body,
    after: item.text.after,
    buttonLabel: item.text.buttonLabel,
  });
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [testTo, setTestTo] = useState("");
  const [busy, setBusy] = useState(false);
  const id = (f: string) => `email-${item.key}-${f}`;
  const set = <K extends keyof EmailText>(k: K, v: EmailText[K]) => setText((t) => ({ ...t, [k]: v }));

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

  return (
    <div className="admin-email-editor">
      <label className="admin-email-toggle">
        <input type="checkbox" checked={text.enabled} onChange={(e) => set("enabled", e.target.checked)} /> Send this email
      </label>
      <div className="field">
        <label htmlFor={id("subject")}>Subject</label>
        <input id={id("subject")} value={text.subject} maxLength={200} onChange={(e) => set("subject", e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={id("body")}>Text{item.hasCode || item.hasButton ? ` (before the ${item.hasCode ? "restore code" : "button"})` : ""}</label>
        <textarea id={id("body")} rows={7} value={text.body} maxLength={4000} onChange={(e) => set("body", e.target.value)} />
      </div>
      {item.hasButton && (
        <div className="field">
          <label htmlFor={id("button")}>Button text (leave empty for no button)</label>
          <input id={id("button")} value={text.buttonLabel} maxLength={60} onChange={(e) => set("buttonLabel", e.target.value)} />
        </div>
      )}
      <div className="field">
        <label htmlFor={id("after")}>Text after{item.hasCode || item.hasButton ? ` the ${item.hasCode ? "code" : "button"}` : ""} (optional)</label>
        <textarea id={id("after")} rows={3} value={text.after} maxLength={2000} onChange={(e) => set("after", e.target.value)} />
      </div>
      <p className="muted admin-email-vars">
        Placeholders:{" "}
        {item.vars.map((v) => (
          <code key={v}>{`{${v}}`}</code>
        ))}
      </p>
      <div className="admin-email-actions">
        <button
          type="button"
          className="btn btn-primary btn-small"
          disabled={busy}
          onClick={() => run(async () => (await adminApi.saveEmail(item.key, text), await onSaved()), "Saved.")}
        >
          Save
        </button>
        <button type="button" className="btn btn-small" disabled={busy} onClick={() => run(async () => setPreview(await adminApi.previewEmail(item.key, text)))}>
          Preview
        </button>
        <button
          type="button"
          className="btn btn-small btn-quiet"
          disabled={busy || !item.text.custom}
          onClick={() =>
            run(async () => {
              await adminApi.resetEmail(item.key);
              setText({ ...item.defaults });
              await onSaved();
            }, "Back to the original wording.")
          }
        >
          Reset to default
        </button>
      </div>
      <form
        className="admin-email-test"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => adminApi.testEmail(item.key, text, testTo.trim()), `Test sent to ${testTo.trim()}.`);
        }}
      >
        <label htmlFor={id("test")}>Send a test to</label>
        <input id={id("test")} type="email" required placeholder="you@machonelabs.com" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
        <button type="submit" className="btn btn-small" disabled={busy}>
          Send test
        </button>
      </form>
      {preview && (
        <figure className="admin-email-preview">
          <figcaption>
            <strong>Subject:</strong> {preview.subject}
          </figcaption>
          <iframe title={`Preview of ${item.label}`} srcDoc={preview.html} sandbox="allow-same-origin" />
        </figure>
      )}
    </div>
  );
}
