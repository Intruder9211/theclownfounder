import { describe, expect, it } from "vitest";
import { signToken, verifyToken, type SessionClaims } from "@/lib/auth/token";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { ipFromHeaders } from "@/lib/ip";

const SECRET = "a-test-secret-that-is-at-least-32-characters-long";
const claims = (over: Partial<SessionClaims> = {}): SessionClaims => ({
  sub: "user-1",
  wid: "ws-1",
  role: "FOUNDER",
  exp: Math.floor(Date.now() / 1000) + 600,
  ...over,
});

describe("session token", () => {
  it("round-trips valid claims", async () => {
    const token = await signToken(claims(), SECRET);
    expect(await verifyToken(token, SECRET)).toMatchObject({ sub: "user-1", wid: "ws-1", role: "FOUNDER" });
  });

  it("rejects a token signed with a different secret", async () => {
    const token = await signToken(claims(), SECRET);
    expect(await verifyToken(token, "another-secret-that-is-also-32-chars-long!!")).toBeNull();
  });

  it("rejects a tampered payload (role escalation attempt)", async () => {
    const token = await signToken(claims({ role: "CLIENT" }), SECRET);
    const [, sig] = token.split(".");
    const forgedBody = btoa(JSON.stringify(claims({ role: "FOUNDER" })))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    expect(await verifyToken(`${forgedBody}.${sig}`, SECRET)).toBeNull();
  });

  it("rejects a tampered signature", async () => {
    const token = await signToken(claims(), SECRET);
    const flipped = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
    expect(await verifyToken(flipped, SECRET)).toBeNull();
  });

  it("rejects expired tokens", async () => {
    const token = await signToken(claims({ exp: Math.floor(Date.now() / 1000) - 1 }), SECRET);
    expect(await verifyToken(token, SECRET)).toBeNull();
  });

  it("rejects malformed input without throwing", async () => {
    for (const bad of [undefined, null, "", "abc", "a.b.c", ".", "x".repeat(5000)]) {
      expect(await verifyToken(bad, SECRET)).toBeNull();
    }
  });

  it("rejects a validly signed token with an unknown role", async () => {
    const token = await signToken({ ...claims(), role: "ADMIN" as never }, SECRET);
    expect(await verifyToken(token, SECRET)).toBeNull();
  });
});

describe("password hashing", () => {
  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("wrong horse battery", hash)).toBe(false);
  });

  it("salts: same password hashes differently each time", async () => {
    expect(await hashPassword("same-password-123")).not.toBe(await hashPassword("same-password-123"));
  });

  it("never stores the plaintext", async () => {
    expect(await hashPassword("plaintext-secret-1")).not.toContain("plaintext-secret-1");
  });

  it("returns false for garbage stored values instead of throwing", async () => {
    for (const bad of ["", "plain", "scrypt$1$2", "bcrypt$a$b$c$d$e"]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });
});

describe("client ip", () => {
  const h = (m: Record<string, string>) => ({ get: (k: string) => m[k] ?? null });
  it("uses the first forwarded hop", () => {
    expect(ipFromHeaders(h({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
  });
  it("falls back to x-real-ip then unknown", () => {
    expect(ipFromHeaders(h({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(ipFromHeaders(h({}))).toBe("unknown");
  });
});
