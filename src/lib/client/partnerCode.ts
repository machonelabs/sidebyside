const KEY = "sbs-partner-code";

/** Codes are kept on this device only, for 30 days, so checkout can apply the right launch code. */
export function rememberPartnerCode(code: string): void {
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,40}$/.test(clean)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: clean, at: Date.now() }));
  } catch {
    /* storage blocked */
  }
}

export function partnerCode(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { code, at } = JSON.parse(raw) as { code: string; at: number };
    return Date.now() - at < 30 * 24 * 60 * 60 * 1000 ? code : null;
  } catch {
    return null;
  }
}
