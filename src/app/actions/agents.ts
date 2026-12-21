"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireFounder } from "@/lib/auth/guards";
import { generateText, untrusted } from "@/lib/ai";
import { isAiConfigured } from "@/lib/env";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import { relativeTime } from "@/lib/time";
import { agentTaskSchema, customAgentSchema, directivesSchema, idSchema } from "@/lib/validation";
import { logActivity } from "@/server/activity";

type LogRow = { id: string; agentId: string; action: string; details: string; status: string; createdAt: Date };

const serializeLog = (l: LogRow) => ({
  id: l.id,
  agentId: l.agentId,
  action: l.action,
  details: l.details,
  status: l.status,
  timestamp: relativeTime(l.createdAt), // computed from the real time; the old code stored "Just now" forever
  createdAt: l.createdAt.toISOString(),
});

export async function getAgents() {
  const { workspaceId } = await requireFounder();
  const list = await db.agent.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "asc" },
    include: { logs: { orderBy: { createdAt: "desc" }, take: 50 } },
  });
  return list.map((a) => ({
    id: a.id,
    name: a.name,
    role: a.role,
    description: a.description,
    directives: a.directives,
    isActive: a.isActive,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    logs: a.logs.map(serializeLog),
  }));
}

export async function toggleAgentActive(id: string, isActive: boolean) {
  const { workspaceId } = await requireFounder();
  const agentId = idSchema.parse(id);
  const res = await db.agent.updateMany({ where: { workspaceId, id: agentId }, data: { isActive: Boolean(isActive) } });
  if (res.count !== 1) throw new Error("Agent not found.");
  await logActivity(workspaceId, agentId, isActive ? "Agent activated" : "Agent paused", "Status changed by the founder.");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function saveAgentDirectives(id: string, directives: string) {
  const { workspaceId } = await requireFounder();
  const d = directivesSchema.parse({ id, directives });
  const res = await db.agent.updateMany({ where: { workspaceId, id: d.id }, data: { directives: d.directives } });
  if (res.count !== 1) throw new Error("Agent not found.");
  await logActivity(workspaceId, d.id, "Directives saved", "Guidelines were updated by the founder.");
  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * Asks the model to plan how this agent would act on an instruction. The agents have no tools, so the
 * result is recorded as a *plan*, never as work that was executed. If no AI provider is configured the
 * log says so, instead of inventing results like the old canned "ran 24 tests" messages.
 */
export async function runAgentAutonomousTask(id: string, customInstruction?: string) {
  const { workspaceId, userId } = await requireFounder();
  const d = agentTaskSchema.parse({ id, instruction: customInstruction });

  try {
    await rateLimit(`ai:user:${userId}`, 40, 3600);
  } catch (e) {
    if (e instanceof RateLimitError) throw new Error(e.message);
    throw e;
  }

  const agent = await db.agent.findUnique({ where: { workspaceId_id: { workspaceId, id: d.id } } });
  if (!agent) throw new Error("Agent not found.");
  if (!agent.isActive) await db.agent.update({ where: { workspaceId_id: { workspaceId, id: d.id } }, data: { isActive: true } });

  const title = d.instruction ? `Directive: "${d.instruction.slice(0, 40)}${d.instruction.length > 40 ? "…" : ""}"` : "Operational review";

  if (!isAiConfigured()) {
    await logActivity(workspaceId, d.id, title, "No action taken: no AI provider is configured on the server (set GEMINI_API_KEY).", "paused");
  } else {
    const text = await generateText({
      system: `You are ${agent.name}, an AI employee (${agent.role}). You cannot execute code, send messages, or access external systems. Respond with a short plan: what you would check or do, in 2-3 sentences. Never claim to have completed an action or invent metrics, counts, or results.`,
      prompt: `Standing directives:\n${untrusted("directives", agent.directives, 3000)}\n\nFounder instruction:\n${untrusted("instruction", d.instruction ?? "Perform a standard operational review.", 1000)}`,
      maxOutputTokens: 300,
    });
    await logActivity(
      workspaceId,
      d.id,
      title,
      text ? `Plan (AI-generated, not executed): ${text.slice(0, 1500)}` : "The AI provider did not return a response. Nothing was done.",
      text ? "success" : "paused",
    );
  }

  revalidatePath("/dashboard");
  const logs = await db.log.findMany({ where: { workspaceId, agentId: d.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return logs.map(serializeLog);
}

export async function createCustomAgent(input: unknown) {
  const { workspaceId } = await requireFounder();
  const data = customAgentSchema.parse(input);
  const slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "agent";
  const id = `agent-${slug}-${randomBytes(3).toString("hex")}`;

  const created = await db.agent.create({
    data: {
      workspaceId,
      id,
      name: data.name,
      role: data.role,
      description: data.description ?? `Custom ${data.name} unit`,
      directives: data.directives ?? `Maintain operational directives for ${data.name}.`,
    },
  });
  await logActivity(workspaceId, created.id, "Custom AI unit created", `Created "${data.name}" (${data.role}).`);
  revalidatePath("/dashboard");
  return {
    id: created.id,
    name: created.name,
    role: created.role,
    description: created.description,
    directives: created.directives,
    isActive: created.isActive,
    logs: [],
  };
}
