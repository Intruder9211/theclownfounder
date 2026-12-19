import { headers } from "next/headers";
import { db } from "@/lib/db";
import { ipFromHeaders } from "@/lib/ip";

export class RateLimitError extends Error {
  constructor(public retryAfterSec: number) {
    super(`Too many requests. Try again in ${retryAfterSec}s.`);
    this.name = "RateLimitError";
  }
}

export async function getClientIp(): Promise<string> {
  return ipFromHeaders(await headers());
}

/**
 * Fixed-window counter stored in Postgres, so the limit holds across serverless instances
 * (an in-memory Map would reset on every cold start and differ per instance).
 * The upsert is a single atomic statement: concurrent requests cannot both read the same count.
 */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<void> {
  const rows = await db.$queryRaw<{ count: number; elapsed: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart")
    VALUES (${key}, 1, NOW())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimit"."windowStart" < NOW() - make_interval(secs => ${windowSec}::int) THEN 1
        ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE
        WHEN "RateLimit"."windowStart" < NOW() - make_interval(secs => ${windowSec}::int) THEN NOW()
        ELSE "RateLimit"."windowStart" END
    RETURNING "count", EXTRACT(EPOCH FROM (NOW() - "windowStart"))::float AS elapsed`;

  const row = rows[0];
  if (row && row.count > limit) {
    throw new RateLimitError(Math.max(1, Math.ceil(windowSec - row.elapsed)));
  }

  // Opportunistic cleanup so the table doesn't grow forever (~1% of calls).
  if (Math.random() < 0.01) {
    void db.$executeRaw`DELETE FROM "RateLimit" WHERE "windowStart" < NOW() - INTERVAL '1 day'`.catch(() => {});
  }
}
