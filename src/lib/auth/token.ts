// HMAC-SHA256 signed session tokens built on Web Crypto, so the same code runs in
// server actions (Node) and in proxy.ts without any dependency.

export type SessionRole = "FOUNDER" | "CLIENT";

export interface SessionClaims {
  sub: string; // user id
  wid: string; // workspace id
  role: SessionRole;
  exp: number; // epoch seconds
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(input: string): Uint8Array {
  const b64 = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signToken(claims: SessionClaims, secret: string): Promise<string> {
  const body = toB64Url(enc.encode(JSON.stringify(claims)));
  const sig = await crypto.subtle.sign("HMAC", await importKey(secret), enc.encode(body));
  return `${body}.${toB64Url(new Uint8Array(sig))}`;
}

export async function verifyToken(
  token: string | undefined | null,
  secret: string,
  nowMs: number = Date.now(),
): Promise<SessionClaims | null> {
  if (!token || token.length > 2048) return null;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return null;
  const body = token.slice(0, dot);
  try {
    // crypto.subtle.verify compares in constant time.
    const ok = await crypto.subtle.verify(
      "HMAC",
      await importKey(secret),
      fromB64Url(token.slice(dot + 1)) as BufferSource,
      enc.encode(body),
    );
    if (!ok) return null;
    const claims = JSON.parse(dec.decode(fromB64Url(body))) as Partial<SessionClaims>;
    if (
      typeof claims.sub !== "string" ||
      typeof claims.wid !== "string" ||
      (claims.role !== "FOUNDER" && claims.role !== "CLIENT") ||
      typeof claims.exp !== "number" ||
      claims.exp * 1000 <= nowMs
    ) {
      return null;
    }
    return claims as SessionClaims;
  } catch {
    return null;
  }
}
