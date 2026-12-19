# clownfounder

An AI "executive team" for solo founders: AI employees draft replies and plans, and the founder approves, edits, or rejects. Clients get a separate portal.

Stack: Next.js 16 (App Router, Server Actions), TypeScript, Prisma 7 + PostgreSQL, Gemini (optional), Resend (optional).

> This is **not** a monorepo: one Next.js app, one `package.json`.

## Quick start

```bash
cp .env.example .env        # then fill in DATABASE_URL (and SESSION_SECRET for production)
npm install                 # also runs `prisma generate`
npm run db:migrate          # applies prisma/migrations to the database in DATABASE_URL
npm run dev
```

Open http://localhost:3000. Click **Explore Live UI Demo** for a sample workspace, or sign up to create your own.

In development a fixed, insecure session secret is used if `SESSION_SECRET` is unset. **Production refuses to run without a real one.**

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string (use a pooled URL on serverless) |
| `SESSION_SECRET` | prod | Signs session cookies, ≥32 chars. Rotating it signs everyone out |
| `GEMINI_API_KEY` | no | Enables AI replies/huddles. Without it, AI features say they are unavailable |
| `RESEND_API_KEY` + `EMAIL_FROM` | no | Enables real delivery. Without them, approving a reply is **refused** (nothing is marked sent that wasn't) |
| `DB_POOL_MAX` | no | Connections per instance (default 5) |

API keys live **only** in server environment variables. They are never entered in or stored by the browser.

## Scripts

| | |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Unit + integration tests (integration runs on in-process Postgres, no setup needed) |
| `npm run db:migrate` | `prisma migrate deploy` (production-safe) |
| `npm run db:migrate:dev` | `prisma migrate dev` (creates new migrations) |

`GET /api/health` returns `200 {"status":"ok"}` when the database is reachable, `503` otherwise.

## How access control works

1. **`src/proxy.ts`** (Next 16's replacement for middleware) rejects requests to `/dashboard` and `/client` without a valid signed session cookie, and keeps founders and clients in their own portal. This is only a first gate.
2. **Every server action re-checks** (`requireFounder()` / `requireClient()` in `src/lib/auth/guards.ts`), because server actions are public HTTP endpoints. The workspace id and client id come from the verified session, **never from arguments**, and every query is filtered by them.
3. The session is an HMAC-signed, `httpOnly`, `SameSite=Lax` cookie (`__Host-` prefixed and `Secure` in production). The user is re-loaded from the database on every request, so deleting a user takes effect immediately.
4. Passwords are hashed with scrypt. Login is rate-limited per IP **and** per account, and gives identical errors for unknown email vs wrong password.
5. Clients can't self-register. A founder generates a one-time, 7-day invite link (only its SHA-256 is stored) and sends it to the client.

See `src/server/integration.test.ts`: each test there encodes an attack (cross-tenant access, client IDOR, forged speaker, double-send, brute force, stored XSS).

## Behaviour worth knowing

- **Approve = send.** Approving a reply emails it via Resend. The proposal is claimed atomically first so a double-click can't send twice, and is released back to *Pending* if delivery fails.
- **Clients never close the founder's queue.** A client's answer is stored separately (`clientDecision`).
- **No invented data.** Without an AI provider, agents say "no action taken". Finance figures show "—" because no billing provider is connected. The client portal's files/timeline come from real records.
- **Demo workspace** is a shared sample sandbox: no emails, no client invites, never mixed with real data.

## Deploying

1. Provision Postgres; set `DATABASE_URL`, `SESSION_SECRET` (and optionally the AI/email keys).
2. Run `npm run db:migrate` once per release (CI/CD step or release command), **before** starting the new version.
3. `npm run build && npm start` (or deploy to Vercel; `postinstall` generates the Prisma client).
4. Behind a reverse proxy/CDN, make sure it sets `X-Forwarded-For` honestly: rate limiting trusts the first hop.

The first migration assumes an **empty** database. If you already have tables created by an older `prisma db push`, back up and reset them, or baseline with `prisma migrate resolve`.

## Known limitations / hardening roadmap

- No email verification, password reset, or MFA yet.
- No inbound-email ingestion (Gmail etc.): proposals are created from client-portal messages, project completions, and the demo simulator.
- The CSP still allows `'unsafe-inline'` scripts (needed by Next's bootstrap); per-request nonces would remove it.
- A person's email can belong to only one workspace (`User.email` is globally unique).
- The demo workspace is shared and is not auto-reset.
- LLM prompt injection is mitigated (untrusted content is fenced; model output is length-capped, schema-validated, and never triggers side effects) but cannot be eliminated.
