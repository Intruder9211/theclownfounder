/**
 * Best-effort client IP. x-forwarded-for is only trustworthy behind a proxy you control
 * (Vercel, Cloudflare, nginx). Takes the first hop; falls back to a shared bucket.
 */
export function ipFromHeaders(h: { get(name: string): string | null }): string {
  const fwd = h.get("x-forwarded-for");
  const first = fwd?.split(",")[0]?.trim();
  return first || h.get("x-real-ip")?.trim() || "unknown";
}
