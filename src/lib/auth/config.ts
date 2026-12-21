// Shared by server actions and proxy.ts. Keep dependency-free (no db, no next/headers).

const isProd = process.env.NODE_ENV === "production";

// `__Host-` prefix: browser enforces Secure + Path=/ + no Domain, so the cookie can't be
// overwritten by a sibling subdomain. Not usable on plain-http localhost, hence dev name.
export const SESSION_COOKIE = isProd ? "__Host-cf_session" : "cf_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const DEV_FALLBACK_SECRET = "dev-only-insecure-session-secret-do-not-use-in-production";

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (isProd) {
    throw new Error("SESSION_SECRET must be set to at least 32 random characters in production. See .env.example.");
  }
  // Deterministic in dev so proxy.ts and server actions agree across module instances.
  return DEV_FALLBACK_SECRET;
}
