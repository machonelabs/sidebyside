/** The small credit line printed on free strips. Pro removes it. */
export function watermarkText(): string {
  const host = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
  return host && !host.startsWith("localhost") ? `made with Side by Side Booth · ${host}` : "made with Side by Side Booth";
}
