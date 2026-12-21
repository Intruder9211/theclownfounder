import { getSession } from "@/lib/auth/session";

export class AuthError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "AuthError";
  }
}

export interface FounderContext {
  userId: string;
  workspaceId: string;
  isDemo: boolean;
}

export interface ClientContext {
  userId: string;
  workspaceId: string;
  clientId: string;
  email: string;
}

/**
 * Every founder-side server action starts here. The workspace id comes from the verified
 * session, never from an argument, so a caller cannot address another tenant's data.
 */
export async function requireFounder(): Promise<FounderContext> {
  const s = await getSession();
  if (!s || s.role !== "FOUNDER") throw new AuthError();
  return { userId: s.userId, workspaceId: s.workspaceId, isDemo: s.isDemo };
}

/** Client-portal actions. `clientId` is fixed by the session: it cannot be chosen by the caller. */
export async function requireClient(): Promise<ClientContext> {
  const s = await getSession();
  if (!s || s.role !== "CLIENT" || !s.clientId) throw new AuthError();
  return { userId: s.userId, workspaceId: s.workspaceId, clientId: s.clientId, email: s.email };
}
