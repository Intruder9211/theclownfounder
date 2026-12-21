"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireFounder } from "@/lib/auth/guards";

// Department dashboards are persisted per workspace in one table (kind + JSON payload).
// They used to live in module-level arrays, which reset on every deploy/cold start and were
// shared between every user of the server.

const short = (n: number) => z.string().trim().min(1).max(n);
const opt = (n: number) => z.string().trim().max(n).optional();

const schemas = {
  salesLead: z.object({ company: short(120), contact: short(120), email: short(254), service: short(200), status: opt(40), fitScore: opt(10) }),
  marketingPost: z.object({ platform: short(60), content: short(3000) }),
  analyticsInsight: z.object({ title: short(150), impact: short(100), detail: short(2000) }),
  legalAuditLog: z.object({ client: short(120), request: short(300), status: opt(60), compliance: opt(100) }),
  researchNote: z.object({ topic: short(200), impact: opt(100), summary: short(2000) }),
  chiefMemo: z.object({ title: short(200), priority: opt(20) }),
  projectMilestone: z.object({ name: short(150), client: short(120) }),
  supportFaq: z.object({ question: short(300), answer: short(3000) }),
  developerCommit: z.object({ commitMsg: short(300), prNumber: opt(30) }),
} as const;
type Kind = keyof typeof schemas;

async function add<K extends Kind>(kind: K, input: unknown, defaults: Record<string, unknown> = {}) {
  const { workspaceId } = await requireFounder();
  const data = { ...defaults, ...schemas[kind].parse(input) };
  const rec = await db.departmentRecord.create({ data: { workspaceId, kind, data: data as object } });
  revalidatePath("/dashboard");
  return { id: rec.id, ...data };
}

export async function addSalesLead(d: z.input<typeof schemas.salesLead>) {
  return add("salesLead", d, { status: "Qualified" });
}
export async function addMarketingPost(d: z.input<typeof schemas.marketingPost>) {
  return add("marketingPost", d, { status: "QUEUED" });
}
export async function addAnalyticsInsight(d: z.input<typeof schemas.analyticsInsight>) {
  return add("analyticsInsight", d);
}
export async function addLegalAuditLog(d: z.input<typeof schemas.legalAuditLog>) {
  return add("legalAuditLog", d, { status: "PENDING_REVIEW" });
}
export async function addResearchNote(d: z.input<typeof schemas.researchNote>) {
  return add("researchNote", d);
}
export async function addChiefMemo(d: z.input<typeof schemas.chiefMemo>) {
  return add("chiefMemo", d, { priority: "NORMAL", date: new Date().toISOString().slice(0, 10) });
}
export async function addProjectMilestone(d: z.input<typeof schemas.projectMilestone>) {
  return add("projectMilestone", d, { status: "In Progress" });
}
export async function addSupportFaq(d: z.input<typeof schemas.supportFaq>) {
  return add("supportFaq", d);
}
export async function addDeveloperCommit(d: z.input<typeof schemas.developerCommit>) {
  return add("developerCommit", d, { status: "LOGGED_BY_HUMAN" });
}

export async function getExecutiveDashboardsData() {
  const { workspaceId } = await requireFounder();

  const [records, activeClients, agents, logCounts] = await Promise.all([
    db.departmentRecord.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 500 }),
    db.client.count({ where: { workspaceId, type: "CLIENT", status: "ACTIVE" } }),
    db.agent.findMany({ where: { workspaceId }, select: { id: true, name: true } }),
    db.log.groupBy({ by: ["agentId"], where: { workspaceId }, _count: { _all: true } }),
  ]);

  const of = (kind: Kind) =>
    records.filter((r) => r.kind === kind).map((r) => ({ id: r.id, ...(r.data as Record<string, unknown>) }));

  const counts = new Map(logCounts.map((c) => [c.agentId, c._count._all]));

  return {
    salesLeads: of("salesLead"),
    marketingPosts: of("marketingPost"),
    analyticsInsights: of("analyticsInsight"),
    legalAuditLogs: of("legalAuditLog"),
    researchNotes: of("researchNote"),
    chiefMemos: of("chiefMemo"),
    projectMilestones: of("projectMilestone"),
    supportFaqs: of("supportFaq"),
    developerCommits: of("developerCommit"),
    // No payment provider is connected, so money figures are shown as unavailable instead of made up.
    financeMetrics: {
      monthlyARR: "—",
      monthlyMRR: "—",
      expenses: "—",
      netProfit: "—",
      profitMargin: "—",
      activeRetainers: activeClients,
      avgLTV: "—",
    },
    financeTransactions: [] as { id: string; type: string; category: string; amount: string; client: string }[],
    // Derived from the real activity log, not hard-coded accuracy percentages.
    hrMetrics: agents.map((a) => {
      const n = counts.get(a.id) ?? 0;
      return { agent: a.name, accuracy: "—", completedTasks: n, load: n > 20 ? "High" : n > 5 ? "Medium" : "Low" };
    }),
  };
}
