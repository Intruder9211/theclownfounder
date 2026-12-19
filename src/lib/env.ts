import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (Postgres connection string)"),
  // Connections per server instance. Keep small on serverless (many instances x this number).
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  APP_URL: z.string().url().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-2.5-flash"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

/**
 * Validated server environment. Parsed lazily (not at import time) so `next build`
 * and `prisma generate` work without secrets, but the first real request fails loudly
 * with a readable message instead of a cryptic connection error.
 */
export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}\nSee .env.example.`);
  }
  cached = parsed.data;
  return cached;
}

/** Test helper: lets a test change process.env and have getEnv() re-read it. */
export function resetEnvCacheForTests(): void {
  cached = null;
}

export const isEmailConfigured = () => {
  const e = getEnv();
  return Boolean(e.RESEND_API_KEY && e.EMAIL_FROM);
};

export const isAiConfigured = () => Boolean(getEnv().GEMINI_API_KEY?.trim());
