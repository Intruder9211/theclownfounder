/**
 * Turns an unexpected server error into a message that is safe and useful to show in a form.
 * The full error is always logged server-side. In production we never reveal setup details.
 */
export function friendlyServerError(e: unknown, isProd: boolean = process.env.NODE_ENV === "production"): string {
  const msg = e instanceof Error ? e.message : String(e);
  const name = e instanceof Error ? e.name : "";
  const code = (e as { code?: string } | null)?.code ?? "";

  const isConfig = msg.startsWith("Invalid environment configuration");
  const isDbDown =
    name === "PrismaClientInitializationError" ||
    ["P1000", "P1001", "P1002", "P1008", "P1017", "ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "ECONNRESET"].includes(code) ||
    /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET|connection terminated|Can't reach database/i.test(msg);
  const isMissingTable = code === "P2021" || code === "P2022" || /relation ".+" does not exist/i.test(msg);

  if (isProd) return "The service is temporarily unavailable. Please try again in a few minutes.";
  if (isConfig) return "Server is not configured: DATABASE_URL is missing. Copy .env.example to .env, fill it in, and restart the dev server.";
  if (isMissingTable) return "The database has no tables yet. Run `npm run db:migrate` against your database, then try again.";
  if (isDbDown) return "Can't reach the database. Check DATABASE_URL in your .env and that the database is running.";
  return "Something went wrong on the server. Please try again. If it keeps happening, check the dev server logs.";
}
