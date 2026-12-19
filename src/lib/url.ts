/**
 * Returns a normalised http(s) URL, or undefined if the input is not one.
 * `javascript:`, `data:`, `vbscript:` etc. are rejected: a stored value like
 * "javascript:..." rendered into <a href> would run script in the viewer's session.
 * Bare domains ("acme.com") are accepted and upgraded to https.
 */
export function safeHttpUrl(input: string | null | undefined): string | undefined {
  const raw = (input ?? "").trim();
  if (!raw || raw.length > 300) return undefined;
  // Any explicit scheme must be http/https; otherwise treat it as a bare host.
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw);
  if (hasScheme && !/^https?:\/\//i.test(raw)) return undefined;
  try {
    const url = new URL(hasScheme ? raw : `https://${raw}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (!url.hostname.includes(".")) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}
