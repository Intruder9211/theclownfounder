"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireClient } from "@/lib/auth/guards";
import { generateText, untrusted } from "@/lib/ai";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import { clientChatSchema, clientProfileSchema, clientProposalResponseSchema } from "@/lib/validation";
import { logActivity } from "@/server/activity";

/*
 * Client portal. Every function derives the client from the verified SESSION (requireClient), never
 * from an argument. The previous version took an email from the browser, so changing it exposed
 * any other client's data.
 */

const fmtTime = (d: Date) => d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

export async function getClientPortalData() {
  const { workspaceId, clientId } = await requireClient();

  const client = await db.client.findFirst({
    where: { id: clientId, workspaceId },
    include: { projects: { orderBy: { createdAt: "desc" } } },
  });
  if (!client) throw new Error("Client not found.");

  // The client only sees correspondence the founder has actually approved and sent to them.
  const sent = await db.proposal.findMany({
    where: { workspaceId, clientId, status: "APPROVED" },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  let chat = await db.chatMessage.findMany({ where: { clientId, workspaceId }, orderBy: { createdAt: "asc" }, take: 200 });
  if (chat.length === 0) {
    const welcome = await db.chatMessage.create({
      data: {
        workspaceId,
        clientId,
        sender: "support-ai",
        senderName: "Support AI",
        body: "Welcome to your portal. Ask me about your projects or documents. For pricing, scope changes, or refunds I'll pass your request to the team.",
      },
    });
    chat = [welcome];
  }

  // Timeline is built only from things that really happened.
  const timeline = [
    ...client.projects.map((p) => ({
      id: `p-${p.id}`,
      event: p.isCompleted ? "Project completed" : "Project started",
      detail: p.name,
      date: p.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      at: p.createdAt.getTime(),
      type: "PROJECT",
    })),
    ...sent.map((p) => ({
      id: `r-${p.id}`,
      event: "Message from your team",
      detail: p.subject,
      date: p.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      at: p.createdAt.getTime(),
      type: "PROPOSAL",
    })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 50)
    .map(({ at: _at, ...rest }) => rest);

  return {
    client: { ...client, createdAt: client.createdAt.toISOString(), projects: undefined },
    projects: client.projects.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    proposals: sent.map((p) => ({
      id: p.id,
      subject: p.subject,
      bodyText: p.bodyText,
      draftReply: p.draftReply,
      senderEmail: p.senderEmail,
      senderName: p.senderName,
      clientComment: p.clientComment,
      // Presented in the shape the UI already uses: PENDING = "action required".
      status: p.clientDecision === "NONE" ? "PENDING" : p.clientDecision,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
    files: [] as { id: string; name: string; category: string; size: string; date: string; url: string }[], // no file storage yet; nothing is faked
    timeline,
    supportChat: chat.map((m) => ({
      id: m.id,
      sender: m.sender as "client" | "support-ai",
      senderName: m.senderName,
      body: m.body,
      timestamp: fmtTime(m.createdAt),
    })),
  };
}

/** The client's reply to something the founder sent. It never touches the founder's own triage status. */
export async function clientRespondToProposal(proposalId: string, decision: "APPROVED" | "REJECTED", comment?: string) {
  const { workspaceId, clientId } = await requireClient();
  const d = clientProposalResponseSchema.parse({ proposalId, decision, comment });

  const res = await db.proposal.updateMany({
    // Must belong to THIS client, must have been sent by the founder, and may only be answered once.
    where: { id: d.proposalId, workspaceId, clientId, status: "APPROVED", clientDecision: "NONE" },
    data: { clientDecision: d.decision, clientComment: d.comment ?? null },
  });
  if (res.count !== 1) throw new Error("Proposal not found or already answered.");

  const p = await db.proposal.findUniqueOrThrow({ where: { id: d.proposalId }, select: { subject: true } });
  await logActivity(
    workspaceId,
    "support",
    d.decision === "APPROVED" ? "Client approved" : "Client declined",
    `Client ${d.decision === "APPROVED" ? "approved" : "declined"} "${p.subject}".${d.comment ? ` Comment: ${d.comment}` : ""}`,
  );
  revalidatePath("/client");
  revalidatePath("/dashboard");
  return { success: true };
}

const ESCALATE = /\b(price|pricing|cost|quote|change order|new feature|refund|cancel|contract|invoice)\b/i;

export async function sendClientSupportChatMessage(messageText: string) {
  const { workspaceId, clientId, userId } = await requireClient();
  const { message } = clientChatSchema.parse({ message: messageText });

  try {
    await rateLimit(`chat:user:${userId}`, 20, 3600); // cost + spam guard
  } catch (e) {
    if (e instanceof RateLimitError) throw new Error(e.message);
    throw e;
  }

  const client = await db.client.findFirstOrThrow({ where: { id: clientId, workspaceId }, select: { name: true, email: true } });
  await db.chatMessage.create({ data: { workspaceId, clientId, sender: "client", senderName: client.name, body: message } });

  const escalate = ESCALATE.test(message);
  let reply: string;
  let aiAnswered = false;

  if (escalate) {
    reply = "Thanks. This needs a decision from the team, so I've passed your request to them. You'll hear back in your Proposals tab or by email.";
  } else {
    const ai = await generateText({
      system:
        "You are the support assistant in a client portal for a software agency. Answer in 2-3 polite sentences. You have NO access to project status, timelines, pricing, or invoices, so never state or guess any. If asked about those, say the team will follow up.",
      prompt: `Client message:\n${untrusted("client-message", message, 2000)}`,
      maxOutputTokens: 250,
    });
    aiAnswered = ai !== null;
    reply = ai ?? "Thanks for your message. It has been recorded and the team will get back to you.";
  }

  // Anything the AI can't answer (or couldn't be reached for) goes to a human instead of being dropped.
  if (!aiAnswered) {
    const pending = await db.proposal.count({ where: { workspaceId, clientId, status: "PENDING" } });
    if (pending < 10) {
      // capped so a client cannot flood the founder's inbox
      await db.proposal.create({
        data: {
          workspaceId,
          clientId,
          senderEmail: client.email,
          senderName: client.name,
          subject: `Portal request: ${message.slice(0, 60)}${message.length > 60 ? "…" : ""}`,
          bodyText: message,
          draftReply: `Hi ${client.name},\n\nThanks for your message. `,
        },
      });
      await logActivity(workspaceId, "support", "Client request escalated", `Portal message from ${client.name} needs your review.`);
    }
  }

  await db.chatMessage.create({ data: { workspaceId, clientId, sender: "support-ai", senderName: "Support AI", body: reply } });
  revalidatePath("/client");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateClientProfileDetails(input: unknown) {
  const { workspaceId, clientId } = await requireClient();
  const d = clientProfileSchema.parse(input);
  await db.client.updateMany({
    where: { id: clientId, workspaceId },
    data: { name: d.name, phone: d.phone ?? null, website: d.website ?? null },
  });
  revalidatePath("/client");
  return { success: true };
}
