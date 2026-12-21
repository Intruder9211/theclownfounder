/**
 * Integration tests against a REAL Postgres engine (PGlite, in-process) with the real migration SQL
 * and the real server actions. Only Next's request plumbing (cookies/headers/revalidate) is faked.
 * Each "attack" test encodes something the original app allowed.
 */
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const mocks = vi.hoisted(() => ({ jar: new Map<string, string>(), ip: { current: "10.0.0.1" } }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (mocks.jar.has(k) ? { name: k, value: mocks.jar.get(k)! } : undefined),
    set: (k: string, v: string) => void mocks.jar.set(k, v),
    delete: (k: string) => void mocks.jar.delete(k),
  }),
  headers: async () => new Headers({ "x-forwarded-for": mocks.ip.current }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { db } from "@/lib/db";
import { resetEnvCacheForTests } from "@/lib/env";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import * as auth from "@/app/actions/auth";
import * as proposals from "@/app/actions/proposals";
import * as clients from "@/app/actions/clients";
import * as portal from "@/app/actions/portal";
import * as meetings from "@/app/actions/meetings";
import * as agents from "@/app/actions/agents";

let pg: PGlite;
let server: PGLiteSocketServer;
let ipCounter = 100;
let seq = 0;
const PASSWORD = "correct-horse-battery";

const nextIp = () => (mocks.ip.current = `10.9.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`);
const signOutLocal = () => mocks.jar.clear();

async function newFounder(label: string) {
  nextIp();
  signOutLocal();
  const email = `${label}-${++seq}@founder.test`.toLowerCase(); // sign-up normalises case; so must the fixture
  const res = await auth.signUp({ email, password: PASSWORD, company: `${label} Inc` });
  expect(res).toEqual({ ok: true, redirectTo: "/dashboard" });
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  return { email, userId: user.id, workspaceId: user.workspaceId };
}

async function loginAs(email: string) {
  nextIp();
  signOutLocal();
  const res = await auth.signIn({ email, password: PASSWORD });
  expect(res.ok).toBe(true);
}

async function addProposal(workspaceId: string, over: Record<string, unknown> = {}) {
  return db.proposal.create({
    data: {
      workspaceId,
      senderEmail: "customer@example.com",
      senderName: "Customer",
      subject: "Hello",
      bodyText: "body",
      draftReply: "reply",
      ...over,
    },
  });
}

beforeAll(async () => {
  pg = await PGlite.create();
  const sql = fs.readFileSync(path.resolve(import.meta.dirname, "../../prisma/migrations/20261219000000_init/migration.sql"), "utf8");
  await pg.exec(sql);
  server = new PGLiteSocketServer({ db: pg, port: 54329, host: "127.0.0.1", maxConnections: 1 });
  await server.start();

  process.env.DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:54329/postgres";
  process.env.DB_POOL_MAX = "1"; // PGlite serves one connection
  process.env.SESSION_SECRET = "integration-test-secret-at-least-32-characters-long";
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  delete process.env.GEMINI_API_KEY;
  resetEnvCacheForTests();
});

afterAll(async () => {
  await server?.stop();
  await pg?.close();
});

beforeEach(() => {
  signOutLocal();
  vi.unstubAllGlobals();
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  resetEnvCacheForTests();
});

describe("the migration itself", () => {
  it("applies cleanly and creates every table", async () => {
    const r = await pg.query<{ n: number }>(`SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public' AND table_name <> '_prisma_migrations'`);
    expect(r.rows[0].n).toBe(13);
  });
});

describe("authentication", () => {
  it("sign-up creates a workspace, a founder, and the 14-agent roster, and starts a session", async () => {
    const f = await newFounder("alice");
    expect(await db.agent.count({ where: { workspaceId: f.workspaceId } })).toBe(14);
    expect((await db.user.findUniqueOrThrow({ where: { id: f.userId } })).passwordHash).toMatch(/^scrypt\$/);
    expect(mocks.jar.size).toBe(1);
  });

  it("never stores the password in plaintext", async () => {
    const f = await newFounder("hash");
    const u = await db.user.findUniqueOrThrow({ where: { id: f.userId } });
    expect(u.passwordHash).not.toContain(PASSWORD);
  });

  it("rejects duplicate email and weak passwords", async () => {
    const f = await newFounder("dupe");
    nextIp();
    expect((await auth.signUp({ email: f.email, password: PASSWORD, company: "X" })).ok).toBe(false);
    expect((await auth.signUp({ email: "weak@x.test", password: "short", company: "X" })).ok).toBe(false);
  });

  it("wrong password and unknown email give the same generic error (no user enumeration)", async () => {
    const f = await newFounder("enum");
    nextIp();
    const wrong = await auth.signIn({ email: f.email, password: "nope-nope-nope" });
    const unknown = await auth.signIn({ email: "ghost@nowhere.test", password: "nope-nope-nope" });
    expect(wrong).toEqual({ ok: false, error: "Invalid email or password." });
    expect(unknown).toEqual(wrong);
  });

  it("sign-out clears the session so protected actions fail", async () => {
    await newFounder("out");
    await expect(proposals.getProposals()).resolves.toEqual([]);
    await auth.signOut();
    await expect(proposals.getProposals()).rejects.toThrow("Unauthorized");
  });

  it("brute force: the 9th wrong password for one account is rate-limited", async () => {
    const f = await newFounder("brute");
    let last: Awaited<ReturnType<typeof auth.signIn>> | undefined;
    for (let i = 0; i < 9; i++) {
      nextIp(); // different IPs: the per-ACCOUNT limit must still hold
      last = await auth.signIn({ email: f.email, password: `wrong-password-${i}` });
    }
    expect(last).toMatchObject({ ok: false });
    expect((last as { error: string }).error).toMatch(/Too many attempts/);
    // ...and even the correct password is refused while locked out.
    nextIp();
    const right = await auth.signIn({ email: f.email, password: PASSWORD });
    expect(right.ok).toBe(false);
  });

  it("a deleted user's still-valid cookie stops working immediately", async () => {
    const f = await newFounder("revoked");
    await expect(proposals.getProposals()).resolves.toBeDefined();
    await db.user.delete({ where: { id: f.userId } });
    await expect(proposals.getProposals()).rejects.toThrow("Unauthorized");
  });
});

describe("rate limiter (real SQL)", () => {
  it("allows `limit` calls then blocks, atomically", async () => {
    const key = `test:${Date.now()}`;
    await rateLimit(key, 2, 60);
    await rateLimit(key, 2, 60);
    await expect(rateLimit(key, 2, 60)).rejects.toBeInstanceOf(RateLimitError);
  });

  it("starts a fresh window once the old one has expired", async () => {
    const key = `test:expire:${Date.now()}`;
    await rateLimit(key, 1, 60);
    await expect(rateLimit(key, 1, 60)).rejects.toBeInstanceOf(RateLimitError);
    await db.$executeRaw`UPDATE "RateLimit" SET "windowStart" = NOW() - INTERVAL '2 minutes' WHERE "key" = ${key}`;
    await expect(rateLimit(key, 1, 60)).resolves.toBeUndefined();
  });
});

describe("tenant isolation (the original app had NO workspace scoping)", () => {
  it("founder B cannot see or touch founder A's data", async () => {
    const a = await newFounder("tenantA");
    const b = await newFounder("tenantB");

    const aProposal = await addProposal(a.workspaceId, { subject: "A secret" });
    const aClient = await db.client.create({ data: { workspaceId: a.workspaceId, name: "A's client", email: "c@a.test" } });
    const aProject = await db.project.create({ data: { workspaceId: a.workspaceId, clientId: aClient.id, name: "A project" } });

    await loginAs(b.email);

    // reads are scoped
    expect(await proposals.getProposals()).toEqual([]);
    expect(await clients.getClients()).toEqual([]);

    // writes by guessed/leaked id are refused
    expect(await proposals.approveProposal(aProposal.id)).toMatchObject({ success: false });
    await expect(proposals.updateProposalDraft(aProposal.id, "pwned")).rejects.toThrow();
    await expect(proposals.rejectProposal(aProposal.id, "x")).rejects.toThrow();
    await expect(clients.updateClientNotes(aClient.id, "pwned")).rejects.toThrow();
    await expect(clients.addProjectToClient(aClient.id, "injected")).rejects.toThrow();
    await expect(clients.updateProjectTaskProgress(aProject.id, "pwned", true)).rejects.toThrow();
    await expect(auth.createClientInvite(aClient.id)).resolves.toMatchObject({ ok: false });
    await expect(agents.toggleAgentActive("sales", false)).resolves.toBeDefined(); // B's OWN sales agent...
    expect((await db.agent.findUniqueOrThrow({ where: { workspaceId_id: { workspaceId: a.workspaceId, id: "sales" } } })).isActive).toBe(true); // ...A's is untouched

    // nothing of A's changed
    const after = await db.proposal.findUniqueOrThrow({ where: { id: aProposal.id } });
    expect(after).toMatchObject({ status: "PENDING", draftReply: "reply" });
    expect((await db.client.findUniqueOrThrow({ where: { id: aClient.id } })).notes).toBeNull();
  });

  it("a meeting can only reference agents from the caller's own workspace", async () => {
    const a = await newFounder("meetA");
    await db.agent.create({ data: { workspaceId: a.workspaceId, id: "agent-private", name: "Private", role: "r", description: "d", directives: "x" } });
    await newFounder("meetB");
    await expect(meetings.createMeeting("t", "one-on-one", "agent-private")).rejects.toThrow();
  });

  it("unauthenticated callers are refused by every founder action", async () => {
    const f = await newFounder("anon");
    const p = await addProposal(f.workspaceId);
    signOutLocal();
    await expect(proposals.getProposals()).rejects.toThrow("Unauthorized");
    await expect(proposals.approveProposal(p.id)).rejects.toThrow("Unauthorized");
    await expect(clients.getClients()).rejects.toThrow("Unauthorized");
    await expect(agents.getAgents()).rejects.toThrow("Unauthorized");
    await expect(meetings.getMeetings()).rejects.toThrow("Unauthorized");
    await expect(portal.getClientPortalData()).rejects.toThrow("Unauthorized");
  });
});

describe("approving = actually sending (and only once)", () => {
  async function setup() {
    const f = await newFounder("send");
    const p = await addProposal(f.workspaceId, { senderEmail: "buyer@example.com", subject: "Quote", draftReply: "Here is your quote." });
    return { f, p };
  }

  it("refuses to mark anything sent when no email provider is configured", async () => {
    const { p } = await setup();
    const res = await proposals.approveProposal(p.id);
    expect(res).toMatchObject({ success: false });
    expect((await db.proposal.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("PENDING");
  });

  it("sends via the provider, records sentAt, and a second approve cannot re-send", async () => {
    const { p } = await setup();
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "Co <hi@co.test>";
    resetEnvCacheForTests();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "email_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await proposals.approveProposal(p.id)).toMatchObject({ success: true, emailSent: true });
    expect(await proposals.approveProposal(p.id)).toMatchObject({ success: false }); // double-click / second tab

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe(`proposal-${p.id}`);
    expect(JSON.parse(init.body as string)).toMatchObject({ to: ["buyer@example.com"], subject: "Re: Quote", text: "Here is your quote." });

    const row = await db.proposal.findUniqueOrThrow({ where: { id: p.id } });
    expect(row.status).toBe("APPROVED");
    expect(row.sentAt).not.toBeNull();
  });

  it("releases the proposal back to PENDING when the provider fails", async () => {
    const { p } = await setup();
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "Co <hi@co.test>";
    resetEnvCacheForTests();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));

    expect(await proposals.approveProposal(p.id)).toMatchObject({ success: false });
    const row = await db.proposal.findUniqueOrThrow({ where: { id: p.id } });
    expect(row.status).toBe("PENDING");
    expect(row.sentAt).toBeNull();
    expect(row.sendError).toMatch(/500/);
  });

  it("an already-approved draft can no longer be edited", async () => {
    const { p } = await setup();
    await db.proposal.update({ where: { id: p.id }, data: { status: "APPROVED" } });
    await expect(proposals.updateProposalDraft(p.id, "changed after sending")).rejects.toThrow();
  });
});

describe("client portal (the original trusted an email typed in the browser)", () => {
  async function twoClients() {
    const f = await newFounder("agency");
    const n = ++seq; // User.email is globally unique, so every scenario needs its own client addresses
    const c1 = await db.client.create({ data: { workspaceId: f.workspaceId, name: "One", email: `one-${n}@client.test`, company: "One Co" } });
    const c2 = await db.client.create({ data: { workspaceId: f.workspaceId, name: "Two", email: `two-${n}@client.test`, company: "Two Co" } });
    const p1 = await addProposal(f.workspaceId, { clientId: c1.id, senderEmail: c1.email, subject: "For one", status: "APPROVED" });
    const p2 = await addProposal(f.workspaceId, { clientId: c2.id, senderEmail: c2.email, subject: "For two (secret)", status: "APPROVED" });
    const pending1 = await addProposal(f.workspaceId, { clientId: c1.id, senderEmail: c1.email, subject: "Still in founder queue" });

    const inv = await auth.createClientInvite(c1.id);
    expect(inv.ok).toBe(true);
    const token = (inv as { path: string }).path.replace("/invite/", "");
    signOutLocal();
    nextIp();
    const accepted = await auth.acceptInvite({ token, password: PASSWORD });
    expect(accepted).toEqual({ ok: true, redirectTo: "/client" });
    return { f, c1, c2, p1, p2, pending1, token };
  }

  it("a client sees only their own data, only what the founder has sent them, and cannot choose whose", async () => {
    const { c1, c2, p1, p2, pending1 } = await twoClients();
    const data = await portal.getClientPortalData();
    expect(data.client.email).toBe(c1.email);
    const ids = data.proposals.map((p) => p.id);
    expect(ids).toContain(p1.id);
    expect(ids).not.toContain(p2.id); // other client's
    expect(ids).not.toContain(pending1.id); // founder hasn't sent it yet
    expect(JSON.stringify(data)).not.toContain(c2.email);
    expect(data.files).toEqual([]); // nothing fabricated
  });

  it("a client cannot act on another client's proposal or on the founder's queue", async () => {
    const { p1, p2, pending1 } = await twoClients();
    await expect(portal.clientRespondToProposal(p2.id, "APPROVED")).rejects.toThrow();
    await expect(portal.clientRespondToProposal(pending1.id, "APPROVED")).rejects.toThrow(); // not yet sent to them
    expect((await db.proposal.findUniqueOrThrow({ where: { id: p2.id } })).clientDecision).toBe("NONE");

    // their own sent proposal: allowed once, and it never touches the founder's triage status
    await expect(portal.clientRespondToProposal(p1.id, "APPROVED", "ok")).resolves.toEqual({ success: true });
    const row = await db.proposal.findUniqueOrThrow({ where: { id: p1.id } });
    expect(row).toMatchObject({ clientDecision: "APPROVED", clientComment: "ok", status: "APPROVED" });
    await expect(portal.clientRespondToProposal(p1.id, "REJECTED")).rejects.toThrow(); // can't flip-flop
  });

  it("role separation: a client cannot call founder actions, and a founder cannot call portal actions", async () => {
    const { f } = await twoClients();
    await expect(proposals.getProposals()).rejects.toThrow("Unauthorized");
    await expect(clients.getClients()).rejects.toThrow("Unauthorized");
    await expect(proposals.approveProposal("whatever")).rejects.toThrow("Unauthorized");
    await loginAs(f.email);
    await expect(portal.getClientPortalData()).rejects.toThrow("Unauthorized");
  });

  it("invite links are single-use and unknown tokens are invalid", async () => {
    const { token } = await twoClients();
    signOutLocal();
    nextIp();
    expect((await auth.acceptInvite({ token, password: PASSWORD })).ok).toBe(false); // already used
    expect((await auth.getInviteInfo(token)).valid).toBe(false);
    expect((await auth.getInviteInfo("x".repeat(43))).valid).toBe(false);
  });

  it("expired invites are refused", async () => {
    const f = await newFounder("expiry");
    const c = await db.client.create({ data: { workspaceId: f.workspaceId, name: "E", email: "e@client.test" } });
    const inv = (await auth.createClientInvite(c.id)) as { ok: true; path: string };
    await db.invite.updateMany({ where: { clientId: c.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    signOutLocal();
    nextIp();
    const res = await auth.acceptInvite({ token: inv.path.replace("/invite/", ""), password: PASSWORD });
    expect(res.ok).toBe(false);
  });

  it("stored XSS: a client cannot save a javascript: website", async () => {
    await twoClients();
    await expect(portal.updateClientProfileDetails({ name: "One", website: "javascript:alert(document.cookie)" })).rejects.toThrow();
    await expect(portal.updateClientProfileDetails({ name: "One", website: "acme.com" })).resolves.toEqual({ success: true });
  });

  it("support chat is stored in the database and non-answerable requests are escalated to the founder", async () => {
    const { f } = await twoClients();
    await portal.sendClientSupportChatMessage("What is the price of a new feature?");
    const chat = (await portal.getClientPortalData()).supportChat;
    expect(chat.some((m) => m.sender === "client" && m.body.includes("price"))).toBe(true);
    expect(chat.some((m) => m.sender === "support-ai")).toBe(true);
    expect(await db.proposal.count({ where: { workspaceId: f.workspaceId, subject: { startsWith: "Portal request" } } })).toBe(1);
  });
});

describe("AI huddles", () => {
  it("the server writes the opening line and ignores who the browser claims is speaking", async () => {
    await newFounder("huddle");
    const m = await meetings.createMeeting("Sync", "one-on-one", "sales");
    expect(m.messages).toHaveLength(1);
    expect(m.messages[0].senderId).toBe("sales"); // written by the server, not posted from the browser

    const transcript = await meetings.sendHuddleMessageAndGetResponse(m.id, "Hello team");
    const mine = transcript.find((x) => x.bodyText === "Hello team")!;
    expect(mine).toMatchObject({ senderId: "founder", senderName: "Founder" });
    // no AI configured -> an honest system notice, not an invented agent answer
    expect(transcript.at(-1)).toMatchObject({ senderId: "system" });
    expect(transcript.at(-1)!.bodyText).toMatch(/AI provider/i);
  });

  it("agent 'task runs' without an AI provider say so instead of inventing results", async () => {
    await newFounder("task");
    const logs = await agents.runAgentAutonomousTask("qa", "run the tests");
    expect(logs[0].details).toMatch(/no action taken/i);
    expect(logs[0].details).not.toMatch(/\d+ (tests|Playwright)/i);
  });
});

describe("demo workspace", () => {
  it("is a shared sandbox: simulator and approvals work but never send mail or invite clients", async () => {
    signOutLocal();
    nextIp();
    expect(await auth.startDemo()).toEqual({ ok: true, redirectTo: "/dashboard" });
    const sim = await proposals.triggerMockProposal("refund");
    const res = await proposals.approveProposal(sim.id);
    expect(res).toMatchObject({ success: true, emailSent: false });
    const c = await db.client.findFirstOrThrow({ where: { workspace: { isDemo: true } } });
    expect(await auth.createClientInvite(c.id)).toMatchObject({ ok: false });
  });

  it("real workspaces cannot use the email simulator", async () => {
    await newFounder("real");
    await expect(proposals.triggerMockProposal("refund")).rejects.toThrow();
  });

  it("the demo account password is unguessable: nobody can sign in to it directly", async () => {
    nextIp();
    const r = await auth.signIn({ email: "demo@demo.clownfounder.invalid", password: PASSWORD });
    expect(r.ok).toBe(false);
  });
});
