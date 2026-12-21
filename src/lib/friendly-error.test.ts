import { describe, expect, it } from "vitest";
import { friendlyServerError } from "./friendly-error";

describe("friendlyServerError", () => {
  it("explains a missing env file in development", () => {
    const m = friendlyServerError(new Error("Invalid environment configuration:\n  - DATABASE_URL: required"), false);
    expect(m).toContain("DATABASE_URL is missing");
  });
  it("explains an unreachable database in development", () => {
    expect(friendlyServerError(Object.assign(new Error("boom"), { code: "ECONNREFUSED" }), false)).toContain("Can't reach the database");
    const init = new Error("x");
    init.name = "PrismaClientInitializationError";
    expect(friendlyServerError(init, false)).toContain("Can't reach the database");
  });
  it("explains missing tables in development", () => {
    expect(friendlyServerError(Object.assign(new Error("x"), { code: "P2021" }), false)).toContain("db:migrate");
  });
  it("falls back to a generic message", () => {
    expect(friendlyServerError(new Error("weird"), false)).toContain("Something went wrong on the server");
  });
  it("never reveals setup details in production", () => {
    const m = friendlyServerError(new Error("Invalid environment configuration: DATABASE_URL"), true);
    expect(m).not.toMatch(/DATABASE_URL|\.env|migrate/);
    expect(m).toContain("temporarily unavailable");
  });
});
