"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireFounder } from "@/lib/auth/guards";
import {
  assignedAgentsSchema,
  clientInputSchema,
  clientNotesSchema,
  emailSchema,
  extractEmail,
  newProjectSchema,
  projectProgressSchema,
} from "@/lib/validation";
import { logActivity } from "@/server/activity";

const serializeProject = <P extends { createdAt: Date }>(p: P) => ({ ...p, createdAt: p.createdAt.toISOString() });
const serializeProposal = <P extends { createdAt: Date; updatedAt: Date; sentAt: Date | null }>(p: P) => ({
  ...p,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
  sentAt: p.sentAt?.toISOString() ?? null,
});

export async function getClients() {
  const { workspaceId } = await requireFounder();
  const clients = await db.client.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: {
      projects: { orderBy: { createdAt: "desc" } },
      proposals: { orderBy: { createdAt: "desc" }, take: 50 },
      user: { select: { id: true } },
    },
  });
  return clients.map(({ user, projects, proposals, ...c }) => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
    hasPortalAccess: Boolean(user),
    projects: projects.map(serializeProject),
    proposals: proposals.map(serializeProposal),
  }));
}

export async function createClient(input: unknown) {
  const { workspaceId } = await requireFounder();
  const data = clientInputSchema.parse(input);
  const email = emailSchema.parse(extractEmail(data.email));

  const existing = await db.client.findUnique({ where: { workspaceId_email: { workspaceId, email } }, select: { id: true } });
  if (existing) throw new Error("A client with this email already exists.");

  const client = await db.$transaction(async (tx) => {
    const created = await tx.client.create({
      data: {
        workspaceId,
        name: data.name,
        email,
        company: data.company ?? null,
        phone: data.phone ?? null,
        website: data.website ?? null,
        contractType: data.contractType ?? "Monthly Retainer",
        notes: data.notes ?? null,
        type: data.type ?? "CLIENT",
        source: data.source ?? "Manual",
      },
    });
    if (data.project) {
      await tx.project.create({ data: { workspaceId, clientId: created.id, name: data.project } });
    }
    // Exact (case-insensitive) sender match only. The old substring match could link
    // "xa@b.com" to "a@b.com" and attach someone else's emails to this client.
    await tx.proposal.updateMany({
      where: { workspaceId, clientId: null, senderEmail: { equals: email, mode: "insensitive" } },
      data: { clientId: created.id, isNewClientLead: false },
    });
    return created;
  });

  await logActivity(workspaceId, "sales", "Client profile created", `Created client profile for ${data.name} (${data.company ?? "Independent"}).`);
  revalidatePath("/dashboard");
  return { ...client, createdAt: client.createdAt.toISOString() };
}

export async function updateClientAssignedAgents(clientId: string, agentIds: string[]) {
  const { workspaceId } = await requireFounder();
  const d = assignedAgentsSchema.parse({ clientId, agentIds });
  const valid = await db.agent.count({ where: { workspaceId, id: { in: d.agentIds } } });
  if (valid !== new Set(d.agentIds).size) throw new Error("Unknown agent.");

  const res = await db.client.updateMany({ where: { id: d.clientId, workspaceId }, data: { assignedAgents: JSON.stringify(d.agentIds) } });
  if (res.count !== 1) throw new Error("Client not found.");
  await logActivity(workspaceId, "project-coordinator", "AI team assigned to client", `Updated AI team for client ${d.clientId}: ${d.agentIds.join(", ") || "none"}.`);
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateClientNotes(clientId: string, notes: string) {
  const { workspaceId } = await requireFounder();
  const d = clientNotesSchema.parse({ clientId, notes });
  const res = await db.client.updateMany({ where: { id: d.clientId, workspaceId }, data: { notes: d.notes } });
  if (res.count !== 1) throw new Error("Client not found.");
  await logActivity(workspaceId, "project-coordinator", "Client notes saved", `Updated notes for client ${d.clientId}.`);
  revalidatePath("/dashboard");
  return { success: true };
}

export async function addProjectToClient(clientId: string, name: string) {
  const { workspaceId } = await requireFounder();
  const d = newProjectSchema.parse({ clientId, name });
  const client = await db.client.findFirst({ where: { id: d.clientId, workspaceId }, select: { id: true } });
  if (!client) throw new Error("Client not found.");

  const project = await db.project.create({ data: { workspaceId, clientId: client.id, name: d.name } });
  await logActivity(workspaceId, "project-coordinator", "Project created", `Founder created "${d.name}" for client ${client.id}.`);
  revalidatePath("/dashboard");
  return serializeProject(project);
}

export async function updateProjectTaskProgress(projectId: string, devNotes: string, isCompleted: boolean) {
  const { workspaceId } = await requireFounder();
  const d = projectProgressSchema.parse({ projectId, devNotes, isCompleted });

  const project = await db.project.findFirst({ where: { id: d.projectId, workspaceId }, include: { client: true } });
  if (!project) throw new Error("Project not found.");
  const wasCompleted = project.isCompleted;

  await db.project.update({
    where: { id: project.id },
    data: { developerNotes: d.devNotes, isCompleted: d.isCompleted, status: d.isCompleted ? "COMPLETED" : "ACTIVE" },
  });
  await logActivity(workspaceId, "developer", d.isCompleted ? "Project marked done" : "Project progress updated", `Project "${project.name}": ${d.devNotes || "no notes"}`);

  // Queue a delivery notice for the founder to review, exactly once (not on every later edit).
  if (d.isCompleted && !wasCompleted && project.client) {
    const name = project.client.name;
    await db.proposal.create({
      data: {
        workspaceId,
        clientId: project.client.id,
        senderEmail: project.client.email,
        senderName: name,
        subject: `Project delivered: ${project.name}`,
        bodyText: `Project "${project.name}" was marked complete.\n\nNotes:\n${d.devNotes || "(none)"}`,
        draftReply: `Hi ${name},\n\n"${project.name}" is now complete. ${d.devNotes ? `Summary of the delivery:\n${d.devNotes}\n\n` : ""}Please let us know if you have any questions.\n\nBest regards`,
      },
    });
    await logActivity(workspaceId, "operations", "Delivery notice queued", `Queued a completion email for ${name} for your review.`);
  }

  revalidatePath("/dashboard");
  return { success: true };
}
