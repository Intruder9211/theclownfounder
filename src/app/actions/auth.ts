"use server";

import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { createSession, destroySession, getSession } from "@/lib/auth/session";
import { requireFounder } from "@/lib/auth/guards";
import { dummyVerify, hashPassword, verifyPassword } from "@/lib/auth/password";
import { getClientIp, rateLimit, RateLimitError } from "@/lib/rate-limit";
import { acceptInviteSchema, idSchema, signInSchema, signUpSchema } from "@/lib/validation";
import { friendlyServerError } from "@/lib/friendly-error";
import { DEMO_USER_EMAIL, DEMO_WORKSPACE_ID, seedAgentsFor, seedDemoContent } from "@/server/workspace-setup";

export type AuthResult = { ok: true; redirectTo: string } | { ok: false; error: string };

const GENERIC_LOGIN_ERROR = "Invalid email or password.";
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** Runs an auth action; unexpected failures are logged and returned as a readable message instead of a crash. */
async function guarded(label: string, fn: () => Promise<AuthResult>): Promise<AuthResult> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[auth] ${label} failed:`, e);
    return { ok: false, error: friendlyServerError(e) };
  }
}

function limited(e: unknown): AuthResult | null {
  return e instanceof RateLimitError ? { ok: false, error: `Too many attempts. Try again in ${e.retryAfterSec}s.` } : null;
}

export async function signUp(input: unknown): Promise<AuthResult> {
  return guarded("signUp", () => signUpImpl(input));
}

async function signUpImpl(input: unknown): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const { email, password, company, name } = parsed.data;

  try {
    await rateLimit(`signup:ip:${await getClientIp()}`, 5, 3600);
  } catch (e) {
    const r = limited(e);
    if (r) return r;
    throw e;
  }

  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    return { ok: false, error: "An account with this email already exists. Please sign in." };
  }

  const passwordHash = await hashPassword(password);
  try {
    const user = await db.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({ data: { name: company } });
      await seedAgentsFor(tx, workspace.id);
      return tx.user.create({
        data: { email, passwordHash, name, role: "FOUNDER", workspaceId: workspace.id },
      });
    });
    await createSession(user);
    return { ok: true, redirectTo: "/dashboard" };
  } catch (e) {
    // Unique violation from a concurrent signup with the same email.
    if ((e as { code?: string }).code === "P2002") {
      return { ok: false, error: "An account with this email already exists. Please sign in." };
    }
    throw e;
  }
}

export async function signIn(input: unknown): Promise<AuthResult> {
  return guarded("signIn", () => signInImpl(input));
}

async function signInImpl(input: unknown): Promise<AuthResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_LOGIN_ERROR };
  const { email, password } = parsed.data;

  try {
    // Per-IP stops one source spraying many accounts; per-email stops many sources hammering one account.
    await rateLimit(`login:ip:${await getClientIp()}`, 30, 900);
    await rateLimit(`login:email:${email}`, 8, 900);
  } catch (e) {
    const r = limited(e);
    if (r) return r;
    throw e;
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    await dummyVerify(password); // same cost as a real check, so response time doesn't reveal which emails exist
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }
  if (!(await verifyPassword(password, user.passwordHash))) return { ok: false, error: GENERIC_LOGIN_ERROR };

  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user);
  return { ok: true, redirectTo: user.role === "CLIENT" ? "/client" : "/dashboard" };
}

export async function signOut(): Promise<void> {
  await destroySession();
}

/** Shared, clearly-labelled sample workspace. Contains no real data and never sends email. */
export async function startDemo(): Promise<AuthResult> {
  return guarded("startDemo", startDemoImpl);
}

async function startDemoImpl(): Promise<AuthResult> {
  try {
    await rateLimit(`demo:ip:${await getClientIp()}`, 20, 3600);
  } catch (e) {
    const r = limited(e);
    if (r) return r;
    throw e;
  }

  const ensure = async () => {
    const existing = await db.user.findUnique({ where: { email: DEMO_USER_EMAIL } });
    if (existing) return existing;
    return db.$transaction(async (tx) => {
      const ws = await tx.workspace.create({
        data: { id: DEMO_WORKSPACE_ID, name: "Acme Software Studio (Demo)", isDemo: true, onboardingCompleted: true },
      });
      await seedAgentsFor(tx, ws.id);
      await seedDemoContent(tx, ws.id);
      // Random, never-disclosed password: nobody can sign in to the demo account directly.
      return tx.user.create({
        data: {
          email: DEMO_USER_EMAIL,
          passwordHash: await hashPassword(randomBytes(32).toString("hex")),
          name: "Demo Founder",
          role: "FOUNDER",
          workspaceId: ws.id,
        },
      });
    });
  };

  let user;
  try {
    user = await ensure();
  } catch (e) {
    if ((e as { code?: string }).code !== "P2002") throw e;
    user = await ensure(); // another visitor created it first
  }
  await createSession(user);
  return { ok: true, redirectTo: "/dashboard" };
}

export async function getCurrentUser() {
  const s = await getSession();
  if (!s) return null;
  const ws = await db.workspace.findUnique({ where: { id: s.workspaceId }, select: { name: true } });
  return { email: s.email, role: s.role, workspaceName: ws?.name ?? "", isDemo: s.isDemo };
}

// ---- Client portal invitations -------------------------------------------------------------

/** Founder generates a one-time link for a client to set their portal password. */
export async function createClientInvite(clientId: string): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const { workspaceId, isDemo } = await requireFounder();
  if (isDemo) return { ok: false, error: "Client invites are disabled in the demo workspace." };
  const id = idSchema.parse(clientId);

  const client = await db.client.findFirst({ where: { id, workspaceId }, include: { user: { select: { id: true } } } });
  if (!client) return { ok: false, error: "Client not found." };
  if (client.user) return { ok: false, error: "This client already has portal access." };

  const token = randomBytes(32).toString("base64url");
  await db.$transaction([
    db.invite.deleteMany({ where: { clientId: id, usedAt: null } }), // only the newest link works
    db.invite.create({
      data: { tokenHash: sha256(token), workspaceId, clientId: id, expiresAt: new Date(Date.now() + INVITE_TTL_MS) },
    }),
  ]);
  return { ok: true, path: `/invite/${token}` };
}

export async function getInviteInfo(token: string): Promise<{ valid: boolean; clientName?: string; companyName?: string }> {
  if (typeof token !== "string" || token.length < 20 || token.length > 200) return { valid: false };
  const invite = await db.invite.findUnique({
    where: { tokenHash: sha256(token) },
    include: { client: { select: { name: true } }, workspace: { select: { name: true } } },
  });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) return { valid: false };
  return { valid: true, clientName: invite.client.name, companyName: invite.workspace.name };
}

export async function acceptInvite(input: unknown): Promise<AuthResult> {
  return guarded("acceptInvite", () => acceptInviteImpl(input));
}

async function acceptInviteImpl(input: unknown): Promise<AuthResult> {
  const parsed = acceptInviteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const { token, password, name } = parsed.data;

  try {
    await rateLimit(`invite:ip:${await getClientIp()}`, 10, 900);
  } catch (e) {
    const r = limited(e);
    if (r) return r;
    throw e;
  }

  const invite = await db.invite.findUnique({
    where: { tokenHash: sha256(token) },
    include: { client: true },
  });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    return { ok: false, error: "This invitation link is invalid or has expired. Ask your account manager for a new one." };
  }

  const email = invite.client.email.toLowerCase();
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    return { ok: false, error: "An account already exists for this email. Please sign in." };
  }

  const passwordHash = await hashPassword(password);
  const user = await db.$transaction(async (tx) => {
    // Atomic claim: only one concurrent request can flip usedAt from null.
    const claimed = await tx.invite.updateMany({
      where: { id: invite.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new Error("INVITE_ALREADY_USED");
    return tx.user.create({
      data: {
        email,
        passwordHash,
        name: name ?? invite.client.name,
        role: "CLIENT",
        workspaceId: invite.workspaceId,
        clientId: invite.clientId,
      },
    });
  }).catch((e: unknown) => {
    if (e instanceof Error && e.message === "INVITE_ALREADY_USED") return null;
    throw e;
  });

  if (!user) return { ok: false, error: "This invitation link has already been used." };
  await createSession(user);
  return { ok: true, redirectTo: "/client" };
}
