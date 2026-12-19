import "dotenv/config";
import { defineConfig } from "prisma/config";

// `prisma generate` and `migrate diff` don't connect to the DB, so a missing
// DATABASE_URL must not break `npm install` (postinstall) or CI builds.
// Commands that really need a database (`migrate deploy`, `db push`) fail on
// their own with a clear connection error when the URL is absent.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env.DATABASE_URL ?? "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  },
});
