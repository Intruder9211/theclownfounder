import type { Prisma } from "@/generated/prisma/client";
import { DEFAULT_AGENTS } from "@/server/roster";

type Tx = Prisma.TransactionClient;

/** Gives a workspace its AI roster. Idempotent: safe to call again. */
export async function seedAgentsFor(tx: Tx, workspaceId: string): Promise<void> {
  await tx.agent.createMany({
    data: DEFAULT_AGENTS.map((a) => ({ ...a, workspaceId })),
    skipDuplicates: true,
  });
}

export const DEMO_WORKSPACE_ID = "demo-workspace";
export const DEMO_USER_EMAIL = "demo@demo.clownfounder.invalid"; // .invalid is reserved: can never receive mail

/** Sample content for the shared, clearly-labelled demo workspace. Never used for real workspaces. */
export async function seedDemoContent(tx: Tx, workspaceId: string): Promise<void> {
  await tx.workspace.update({
    where: { id: workspaceId },
    data: {
      brainContent:
        "# Acme Software Studio Guidelines\n\n## Retainer Rules\n- Sprint deliverables include bug fixes and standard updates.\n- Out-of-scope requests generate $1,200 Change Orders.",
    },
  });

  const sarah = await tx.client.create({
    data: {
      workspaceId,
      name: "Sarah Jenkins",
      email: "sarah@acme-corp.example",
      company: "Acme Corp",
      contractType: "Enterprise Retainer ($2,500/mo)",
      notes: "Sample client for the demo workspace.",
      source: "Demo",
    },
  });
  await tx.project.create({
    data: {
      workspaceId,
      clientId: sarah.id,
      name: "Checkout Flow Redesign & Multi-Currency",
      developerNotes: "Sample project.",
    },
  });

  await tx.proposal.createMany({
    data: [
      {
        workspaceId,
        clientId: sarah.id,
        senderEmail: "sarah@acme-corp.example",
        senderName: "Sarah Jenkins (VP Prod @ Acme)",
        subject: "Urgent: Checkout flow redesign & multi-currency Stripe webhooks",
        bodyText:
          "Hey team,\n\nWe need EUR and GBP billing on the checkout page before Friday's launch. Can we also redesign the payment step to match our new brand guidelines?\n\nThanks,\nSarah",
        draftReply:
          "Hi Sarah,\n\nI reviewed your request against our active agreement.\n\n1. Multi-currency webhooks: in scope.\n2. Checkout redesign: out of scope. I've prepared a $1,200 change order for it.\n\nLet us know if you'd like us to issue the change order.\n\nBest regards,\nProject Coordinator AI",
      },
      {
        workspaceId,
        senderEmail: "david@fintech-labs.example",
        senderName: "David Vance (CTO @ FinTech Labs)",
        subject: "Mobile nav alignment bug on iOS Safari",
        bodyText:
          "Hey dev team,\n\nA beta tester noticed the top navigation overlaps the status bar on iPhone 15 Pro. Can someone fix this regression?\n\nDavid",
        draftReply:
          "Hi David,\n\nThanks for flagging this. Bug fixes for core navigation are covered by your retainer. We've logged it and will share a patch for review shortly.\n\nBest regards,\nProject Coordinator AI",
        isNewClientLead: true,
        detectedCompany: "FinTech Labs",
        detectedContact: "David Vance",
        suggestedType: "CLIENT",
      },
    ],
  });

  await tx.log.create({
    data: {
      workspaceId,
      agentId: "project-coordinator",
      action: "Demo data loaded",
      details: "This is a shared sample workspace. Nothing here is real, and no emails are sent from it.",
    },
  });
}
