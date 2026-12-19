"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireFounder } from "@/lib/auth/guards";
import { sendEmail } from "@/lib/email";
import { idSchema, proposalDraftSchema, rejectionSchema } from "@/lib/validation";
import { logActivity } from "@/server/activity";

const iso = <T extends { createdAt: Date; updatedAt: Date }>(p: T) => ({
  ...p,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
  sentAt: (p as { sentAt?: Date | null }).sentAt?.toISOString() ?? null,
});

export async function getProposals() {
  const { workspaceId } = await requireFounder();
  const list = await db.proposal.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" }, take: 500 });
  return list.map(iso);
}

export async function updateProposalDraft(id: string, text: string) {
  const { workspaceId } = await requireFounder();
  const data = proposalDraftSchema.parse({ id, text });
  // Only drafts still awaiting a decision can be edited: an already-sent email must not change.
  const res = await db.proposal.updateMany({
    where: { id: data.id, workspaceId, status: "PENDING" },
    data: { draftReply: data.text },
  });
  if (res.count !== 1) throw new Error("Proposal not found or already processed.");
  revalidatePath("/dashboard");
  return { success: true };
}

export type ApproveResult = { success: true; emailSent: boolean; message: string } | { success: false; error: string };

/**
 * Approving means "send this reply". The proposal is claimed atomically (PENDING -> APPROVED) so a
 * double-click or a second tab cannot send twice. If delivery fails, it is released back to PENDING
 * so nothing is ever marked sent that wasn't.
 */
export async function approveProposal(id: string): Promise<ApproveResult> {
  const { workspaceId, isDemo } = await requireFounder();
  const proposalId = idSchema.parse(id);

  const proposal = await db.proposal.findFirst({ where: { id: proposalId, workspaceId } });
  if (!proposal) return { success: false, error: "Proposal not found." };
  if (proposal.status !== "PENDING") return { success: false, error: "This proposal was already processed." };

  const claim = await db.proposal.updateMany({
    where: { id: proposalId, workspaceId, status: "PENDING" },
    data: { status: "APPROVED" },
  });
  if (claim.count !== 1) return { success: false, error: "This proposal was already processed." };

  if (isDemo) {
    await logActivity(workspaceId, "support", "Approved (demo)", `Demo approval for "${proposal.subject}". No email is sent from the demo workspace.`);
    revalidatePath("/dashboard");
    return { success: true, emailSent: false, message: "Approved. Demo workspace: no email was sent." };
  }

  const sent = await sendEmail({
    to: proposal.senderEmail,
    subject: proposal.subject.toLowerCase().startsWith("re:") ? proposal.subject : `Re: ${proposal.subject}`,
    text: proposal.draftReply,
    idempotencyKey: `proposal-${proposal.id}`,
  });

  if (!sent.ok) {
    await db.proposal.updateMany({
      where: { id: proposalId, workspaceId },
      data: { status: "PENDING", sendError: sent.error },
    });
    await logActivity(workspaceId, "support", "Send failed", `Reply to ${proposal.senderEmail} was NOT sent: ${sent.error}`);
    revalidatePath("/dashboard");
    return { success: false, error: sent.error };
  }

  await db.proposal.updateMany({ where: { id: proposalId, workspaceId }, data: { sentAt: new Date(), sendError: null } });
  await logActivity(workspaceId, "support", "Reply sent", `Email sent to ${proposal.senderEmail} regarding: '${proposal.subject}'.`);
  revalidatePath("/dashboard");
  return { success: true, emailSent: true, message: `Email sent to ${proposal.senderEmail}.` };
}

export async function rejectProposal(id: string, feedback: string) {
  const { workspaceId } = await requireFounder();
  const data = rejectionSchema.parse({ id, feedback });
  const proposal = await db.proposal.findFirst({ where: { id: data.id, workspaceId, status: "PENDING" } });
  if (!proposal) throw new Error("Proposal not found or already processed.");

  await db.proposal.updateMany({ where: { id: data.id, workspaceId, status: "PENDING" }, data: { status: "REJECTED" } });
  await logActivity(workspaceId, "support", "Draft rejected", `Rejected reply for ${proposal.senderEmail}. Feedback: "${data.feedback || "none given"}".`);
  revalidatePath("/dashboard");
  return { success: true };
}

const leadDecisionSchema = z.object({
  proposalId: idSchema,
  actionType: z.enum(["CREATE", "IGNORE", "MERGE"]),
  targetClientId: idSchema.optional(),
});

/** Founder decides what to do with an inbound sender the system doesn't recognise. */
export async function approveNewClientProposal(proposalId: string, actionType: "CREATE" | "IGNORE" | "MERGE", targetClientId?: string) {
  const { workspaceId } = await requireFounder();
  const d = leadDecisionSchema.parse({ proposalId, actionType, targetClientId });

  const proposal = await db.proposal.findFirst({ where: { id: d.proposalId, workspaceId } });
  if (!proposal) throw new Error("Proposal not found.");
  const sender = proposal.senderEmail.toLowerCase().trim();

  if (d.actionType === "CREATE") {
    const name = proposal.detectedContact || proposal.senderName || sender.split("@")[0];
    const client = await db.client.upsert({
      where: { workspaceId_email: { workspaceId, email: sender } },
      update: {},
      create: {
        workspaceId,
        name,
        email: sender,
        company: proposal.detectedCompany || "Inbound Lead",
        type: proposal.suggestedType === "LEAD" ? "LEAD" : "CLIENT",
        source: "Inbound Email",
        contractType: "Standard Inbound Retainer",
      },
    });
    // Linking only: the founder still decides, per proposal, whether to approve and send a reply.
    await db.proposal.updateMany({ where: { workspaceId, senderEmail: sender }, data: { clientId: client.id, isNewClientLead: false } });
    await logActivity(workspaceId, "sales", "Client profile created", `Created client profile for ${name} from inbound email ${sender}.`);
  } else if (d.actionType === "MERGE") {
    if (!d.targetClientId) throw new Error("A target client is required to merge.");
    const target = await db.client.findFirst({ where: { id: d.targetClientId, workspaceId }, select: { id: true } });
    if (!target) throw new Error("Target client not found.");
    await db.proposal.updateMany({ where: { workspaceId, senderEmail: sender }, data: { clientId: target.id, isNewClientLead: false } });
    await logActivity(workspaceId, "sales", "Proposal merged into client", `Linked emails from ${sender} to existing client ${target.id}.`);
  } else {
    await db.proposal.updateMany({ where: { id: d.proposalId, workspaceId }, data: { status: "IGNORED", isNewClientLead: false } });
  }

  revalidatePath("/dashboard");
  return { success: true };
}

/** Demo-only simulator for incoming emails. Real workspaces receive real proposals, never simulated ones. */
export async function triggerMockProposal(template: string) {
  const { workspaceId, isDemo } = await requireFounder();
  if (!isDemo) throw new Error("Simulated emails are only available in the demo workspace.");
  const t = z.enum(["new-lead", "sales-lead", "refund", "invoice", "ssl"]).catch("ssl").parse(template);
  const n = Date.now().toString().slice(-4);

  const variants = {
    "new-lead": {
      senderEmail: "alex.rivera@hypergrowth.example",
      senderName: "Alex Rivera (CEO @ HyperGrowth)",
      subject: "Enterprise Retainer & AI Integration Inquiry",
      bodyText: "Hi team,\n\nWe'd like to retain your agency for custom AI integrations next month. Can we schedule an onboarding call?",
      draftReply: "Hi Alex,\n\nThanks for reaching out! We'd love to learn more. Here are a few times for an intro call.\n\nBest regards,\nSales AI",
      isNewClientLead: true,
      detectedCompany: "HyperGrowth Labs",
      detectedContact: "Alex Rivera",
      suggestedType: "CLIENT",
    },
    refund: {
      senderEmail: `alice.${n}@example.com`,
      senderName: "Alice Johnson",
      subject: `Refund request #${n}`,
      bodyText: "Hey,\n\nI was charged twice. Can you look into this refund?",
      draftReply: "Hi Alice,\n\nWe're sorry about the duplicate charge. We're reviewing it now and will confirm the refund shortly.\n\nBest regards,\nSupport AI",
    },
    invoice: {
      senderEmail: `bob.${n}@example.com`,
      senderName: "Bob Smith",
      subject: `Corporate invoice #${n}`,
      bodyText: "Finance requires an invoice with our corporate Tax ID.",
      draftReply: "Hi Bob,\n\nWe'll prepare a corporate invoice with your Tax ID. Please reply with the exact legal entity name.\n\nBest regards,\nFinance AI",
    },
    ssl: {
      senderEmail: `charlie.${n}@example.com`,
      senderName: "Charlie Brown",
      subject: `Domain SSL error #${n}`,
      bodyText: "Domain verification fails behind the Cloudflare proxy.",
      draftReply: "Hi Charlie,\n\nPlease switch the Cloudflare DNS record to DNS-only (gray cloud) while we verify, then re-enable the proxy.\n\nBest regards,\nSupport AI",
    },
  } as const;
  const data = variants[t === "sales-lead" ? "new-lead" : t === "new-lead" ? "new-lead" : t];

  const created = await db.proposal.create({ data: { workspaceId, ...data } });
  revalidatePath("/dashboard");
  return iso(created);
}
