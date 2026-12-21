import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { getEnv } from "@/lib/env";

// Survives dev hot-reloads so we don't leak connection pools.
const globalForDb = globalThis as unknown as { __prisma?: PrismaClient; __pool?: Pool };

function createClient(): PrismaClient {
  const { DATABASE_URL, NODE_ENV, DB_POOL_MAX } = getEnv();
  const pool =
    globalForDb.__pool ??
    new Pool({
      connectionString: DATABASE_URL,
      // Small pool: serverless instances multiply this number; use a pooled (pgbouncer) URL in prod.
      max: DB_POOL_MAX,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
  const client = globalForDb.__prisma ?? new PrismaClient({ adapter: new PrismaPg(pool) });
  if (NODE_ENV !== "production") {
    globalForDb.__pool = pool;
    globalForDb.__prisma = client;
  }
  return client;
}

let instance: PrismaClient | null = null;

/** Lazy so importing this module never touches the environment (build/test safe). */
export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    instance ??= createClient();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
