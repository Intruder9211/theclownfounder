import { db } from "@/lib/db";

/**
 * Writes an entry to an agent's activity timeline for a workspace. If the agent slug doesn't
 * exist in that workspace it falls back to the first agent, so logging can never break the
 * action that triggered it (the old code relied on a hard FK and threw).
 */
export async function logActivity(
  workspaceId: string,
  agentId: string,
  action: string,
  details: string,
  status: "success" | "running" | "paused" = "success",
): Promise<void> {
  try {
    let target = agentId;
    const exists = await db.agent.findUnique({ where: { workspaceId_id: { workspaceId, id: agentId } }, select: { id: true } });
    if (!exists) {
      const fallback = await db.agent.findFirst({ where: { workspaceId }, select: { id: true } });
      if (!fallback) return;
      target = fallback.id;
    }
    await db.log.create({
      data: { workspaceId, agentId: target, action: action.slice(0, 200), details: details.slice(0, 2000), status },
    });
  } catch (err) {
    console.error("[activity] failed to write log", err instanceof Error ? err.name : "unknown");
  }
}
