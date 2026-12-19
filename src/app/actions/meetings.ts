"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireFounder } from "@/lib/auth/guards";
import { generateText, parseModelJson, untrusted } from "@/lib/ai";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import { huddleMessageSchema, idSchema, meetingSchema } from "@/lib/validation";

type MessageRow = { id: string; meetingId: string; senderId: string; senderName: string; bodyText: string; createdAt: Date };
const serializeMessage = (m: MessageRow) => ({ ...m, createdAt: m.createdAt.toISOString() });

const meetingInclude = { messages: { orderBy: { createdAt: "asc" as const }, take: 500 } };
const serializeMeeting = <M extends { createdAt: Date; messages: MessageRow[] }>(m: M) => ({
  ...m,
  createdAt: m.createdAt.toISOString(),
  messages: m.messages.map(serializeMessage),
});

export async function getMeetings() {
  const { workspaceId } = await requireFounder();
  const list = await db.meeting.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 100, include: meetingInclude });
  return list.map(serializeMeeting);
}

export async function createMeeting(title: string, type: string, agentId?: string, participantIds?: string) {
  const { workspaceId } = await requireFounder();
  const data = meetingSchema.parse({ title, type, agentId, participantIds });

  // Every referenced agent must belong to THIS workspace.
  const refIds = [...(data.agentId ? [data.agentId] : []), ...(data.participantIds ? data.participantIds.split(",").map((s) => s.trim()) : [])];
  if (refIds.length) {
    const found = await db.agent.count({ where: { workspaceId, id: { in: refIds } } });
    if (found !== new Set(refIds).size) throw new Error("Unknown agent in meeting.");
  }

  const first = data.agentId
    ? await db.agent.findUnique({ where: { workspaceId_id: { workspaceId, id: data.agentId } } })
    : null;

  const meeting = await db.meeting.create({
    data: {
      workspaceId,
      title: data.title,
      type: data.type,
      agentId: data.agentId,
      participantIds: data.participantIds,
      // The opening line is written by the server, not accepted from the browser, so a client can never
      // post words into an AI employee's mouth.
      messages: {
        create: {
          senderId: first?.id ?? "system",
          senderName: first?.name ?? "System",
          bodyText: first
            ? `Connected. I'm ${first.name} (${first.role}). What would you like to go over?`
            : "Huddle started. Mention an AI employee by name to bring them into the conversation.",
        },
      },
    },
    include: meetingInclude,
  });
  revalidatePath("/dashboard");
  return serializeMeeting(meeting);
}

export async function completeMeeting(meetingId: string) {
  const { workspaceId } = await requireFounder();
  const id = idSchema.parse(meetingId);
  const res = await db.meeting.updateMany({ where: { id, workspaceId }, data: { status: "COMPLETED" } });
  if (res.count !== 1) throw new Error("Meeting not found.");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function getOrCreateDirectChat(agentId: string) {
  const { workspaceId } = await requireFounder();
  const id = idSchema.parse(agentId);
  const agent = await db.agent.findUnique({ where: { workspaceId_id: { workspaceId, id } } });
  if (!agent) throw new Error("Agent not found.");

  let meeting = await db.meeting.findFirst({ where: { workspaceId, type: "one-on-one", agentId: id }, include: meetingInclude });
  if (!meeting) {
    meeting = await db.meeting.create({
      data: {
        workspaceId,
        title: `Direct Sync: ${agent.name}`,
        type: "one-on-one",
        agentId: id,
        messages: {
          create: { senderId: id, senderName: agent.name, bodyText: `Hi, I'm ${agent.name} (${agent.role}). Ask me anything within my remit.` },
        },
      },
      include: meetingInclude,
    });
  }
  return serializeMeeting(meeting);
}

const replySchema = z
  .array(z.object({ senderId: z.string().max(64), bodyText: z.string().min(1).max(1500) }))
  .max(2);

/** Persists the founder's message, then the AI replies. Returns the full, updated transcript. */
export async function sendHuddleMessageAndGetResponse(meetingId: string, bodyText: string) {
  const { workspaceId, userId } = await requireFounder();
  const data = huddleMessageSchema.parse({ meetingId, bodyText });

  try {
    await rateLimit(`ai:user:${userId}`, 40, 3600);
  } catch (e) {
    if (e instanceof RateLimitError) throw new Error(e.message);
    throw e;
  }

  const meeting = await db.meeting.findFirst({ where: { id: data.meetingId, workspaceId } });
  if (!meeting) throw new Error("Meeting not found.");
  if (meeting.status === "COMPLETED") throw new Error("This huddle has ended.");

  // senderId/senderName are fixed by the server: the browser cannot choose who is "speaking".
  await db.meetingMessage.create({
    data: { meetingId: meeting.id, senderId: "founder", senderName: "Founder", bodyText: data.bodyText },
  });

  const allAgents = await db.agent.findMany({ where: { workspaceId, isActive: true }, select: { id: true, name: true, role: true } });
  const participantIds = meeting.type === "one-on-one" && meeting.agentId
    ? [meeting.agentId]
    : meeting.type === "custom" && meeting.participantIds
      ? meeting.participantIds.split(",").map((s) => s.trim())
      : allAgents.map((a) => a.id);
  const participants = allAgents.filter((a) => participantIds.includes(a.id));

  const [ws, pending, approved, rejected, history] = await Promise.all([
    db.workspace.findUnique({ where: { id: workspaceId }, select: { brainContent: true, name: true } }),
    db.proposal.count({ where: { workspaceId, status: "PENDING" } }),
    db.proposal.count({ where: { workspaceId, status: "APPROVED" } }),
    db.proposal.count({ where: { workspaceId, status: "REJECTED" } }),
    db.meetingMessage.findMany({ where: { meetingId: meeting.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  const transcript = history.reverse().map((m) => `${m.senderName}: ${m.bodyText}`).join("\n");
  const raw = participants.length
    ? await generateText({
        system:
          `You are AI employees at ${ws?.name ?? "a company"}, chatting with the founder. Reply as at most two of the listed participants, whichever are most relevant. ` +
          `Be concise and practical. Use ONLY the facts provided below; if something isn't provided, say you don't have that data. Never invent metrics, customers, or completed work. ` +
          `Output a JSON array of {"senderId": <participant id>, "bodyText": <reply>}.`,
        prompt:
          `Participants (id: name, role):\n${participants.map((p) => `${p.id}: ${p.name}, ${p.role}`).join("\n")}\n\n` +
          `Facts: proposals pending=${pending}, approved=${approved}, rejected=${rejected}.\n` +
          `Company guidelines:\n${untrusted("company-brain", ws?.brainContent ?? "(none provided)", 4000)}\n\n` +
          `Conversation so far:\n${untrusted("transcript", transcript, 6000)}`,
        json: true,
        maxOutputTokens: 700,
      })
    : null;

  const replies = parseModelJson(raw, replySchema)
    // Only real participants may "speak": the model cannot impersonate an agent that isn't in the room.
    ?.map((r) => ({ r, agent: participants.find((p) => p.id === r.senderId) }))
    .filter((x): x is { r: { senderId: string; bodyText: string }; agent: (typeof participants)[number] } => Boolean(x.agent));

  if (replies && replies.length) {
    await db.meetingMessage.createMany({
      data: replies.map(({ r, agent }) => ({ meetingId: meeting.id, senderId: agent.id, senderName: agent.name, bodyText: r.bodyText })),
    });
  } else {
    await db.meetingMessage.create({
      data: {
        meetingId: meeting.id,
        senderId: "system",
        senderName: "System",
        bodyText: raw === null
          ? "No AI reply: the AI provider isn't configured or didn't respond. Your message was saved."
          : "The AI reply couldn't be understood, so it was discarded. Please try again.",
      },
    });
  }

  const list = await db.meetingMessage.findMany({ where: { meetingId: meeting.id }, orderBy: { createdAt: "asc" }, take: 500 });
  revalidatePath("/dashboard");
  return list.map(serializeMessage);
}
