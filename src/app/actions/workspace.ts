"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireFounder } from "@/lib/auth/guards";
import { isAiConfigured, isEmailConfigured } from "@/lib/env";
import { onboardingSchema, tourSettingsSchema } from "@/lib/validation";
import { z } from "zod";

export async function getWorkspaceState() {
  const { workspaceId, isDemo } = await requireFounder();
  const ws = await db.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
  return {
    name: ws.name,
    isDemo,
    onboardingCompleted: ws.onboardingCompleted,
    tourCompleted: ws.tourCompleted,
    showContextualHelp: ws.showContextualHelp,
    brainContent: ws.brainContent ?? "",
    // Which server-side integrations are actually configured (keys live in server env, never in the browser).
    integrations: { ai: isAiConfigured(), email: isEmailConfigured() },
  };
}

export async function completeOnboarding(input: unknown) {
  const { workspaceId, isDemo } = await requireFounder();
  if (isDemo) throw new Error("Not available in the demo workspace.");
  const data = onboardingSchema.parse(input);

  await db.$transaction(async (tx) => {
    await tx.workspace.update({
      where: { id: workspaceId },
      data: {
        name: data.companyName,
        companyType: data.companyType ?? "Software Agency",
        website: data.website ?? "",
        timezone: data.timezone ?? "UTC",
        workingHours: data.workingHours ?? "9am - 5pm",
        currency: data.currency ?? "USD",
        brainContent: data.brainContent ?? "",
        onboardingCompleted: true,
      },
    });
    if (data.clientName && data.clientEmail) {
      await tx.client.upsert({
        where: { workspaceId_email: { workspaceId, email: data.clientEmail } },
        update: {},
        create: { workspaceId, name: data.clientName, email: data.clientEmail },
      });
    }
  });
  revalidatePath("/dashboard");
  return { success: true };
}

export async function saveBrainContent(content: string) {
  const { workspaceId, isDemo } = await requireFounder();
  if (isDemo) return { success: true }; // demo edits stay local to the page
  const brainContent = z.string().max(50_000).parse(content);
  await db.workspace.update({ where: { id: workspaceId }, data: { brainContent } });
  return { success: true };
}

export async function updateTourSettings(input: unknown) {
  const { workspaceId } = await requireFounder();
  const data = tourSettingsSchema.parse(input);
  await db.workspace.update({
    where: { id: workspaceId },
    data: {
      ...(data.tourCompleted !== undefined ? { tourCompleted: data.tourCompleted } : {}),
      ...(data.showContextualHelp !== undefined ? { showContextualHelp: data.showContextualHelp } : {}),
    },
  });
  return { success: true };
}

export async function resetOnboardingProgress() {
  const { workspaceId, isDemo } = await requireFounder();
  if (isDemo) return { success: true };
  await db.workspace.update({
    where: { id: workspaceId },
    data: { onboardingCompleted: false, tourCompleted: false, showContextualHelp: true },
  });
  revalidatePath("/dashboard");
  return { success: true };
}
