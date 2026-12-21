import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, getSessionSecret } from "@/lib/auth/config";
import { signToken, verifyToken, type SessionRole } from "@/lib/auth/token";

export interface Session {
  userId: string;
  workspaceId: string;
  role: SessionRole;
  clientId: string | null;
  email: string;
  isDemo: boolean;
}

export async function createSession(user: { id: string; workspaceId: string; role: SessionRole }): Promise<void> {
  const token = await signToken(
    {
      sub: user.id,
      wid: user.workspaceId,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    },
    getSessionSecret(),
  );
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, // not readable by page JS, so XSS can't steal it
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/**
 * The signature only proves the cookie was issued by us. We also re-load the user on every
 * request, so deleting a user or moving them between workspaces takes effect immediately.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  const claims = await verifyToken(jar.get(SESSION_COOKIE)?.value, getSessionSecret());
  if (!claims) return null;

  const user = await db.user.findUnique({
    where: { id: claims.sub },
    select: {
      id: true,
      email: true,
      role: true,
      workspaceId: true,
      clientId: true,
      workspace: { select: { isDemo: true } },
    },
  });
  if (!user || user.workspaceId !== claims.wid || user.role !== claims.role) return null;

  return {
    userId: user.id,
    workspaceId: user.workspaceId,
    role: user.role,
    clientId: user.clientId,
    email: user.email,
    isDemo: user.workspace.isDemo,
  };
});
