import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth/password";
import { safeHttpUrl } from "@/lib/url";

// Every server action is a public HTTP endpoint: all input is validated and length-capped here.

export const idSchema = z.string().trim().min(1).max(64);
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Password must be at least ${PASSWORD_MIN} characters.`)
  .max(PASSWORD_MAX);
const text = (max: number) => z.string().trim().min(1).max(max);
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Optional website: blank is fine; anything else must be a real http(s) URL (blocks javascript: etc.). */
const optUrl = z
  .string()
  .trim()
  .max(300)
  .optional()
  .transform((v, ctx) => {
    if (!v) return undefined;
    const safe = safeHttpUrl(v);
    if (!safe) {
      ctx.addIssue({ code: "custom", message: "Website must be a valid http(s) URL." });
      return z.NEVER;
    }
    return safe;
  });

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  company: text(100),
  name: optText(100),
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
  name: optText(100),
});

export const onboardingSchema = z.object({
  companyName: text(100),
  companyType: optText(60),
  website: optUrl,
  timezone: optText(60),
  workingHours: optText(60),
  currency: optText(10),
  brainContent: optText(20_000),
  clientName: optText(100),
  clientEmail: z.union([emailSchema, z.literal("")]).optional(),
});

export const tourSettingsSchema = z.object({
  tourCompleted: z.boolean().optional(),
  showContextualHelp: z.boolean().optional(),
});

export const proposalDraftSchema = z.object({ id: idSchema, text: text(20_000) });
export const rejectionSchema = z.object({ id: idSchema, feedback: z.string().trim().max(2000) });

export const directivesSchema = z.object({ id: idSchema, directives: text(5000) });
export const agentTaskSchema = z.object({ id: idSchema, instruction: optText(1000) });
export const customAgentSchema = z.object({
  name: text(80),
  role: text(120),
  description: optText(500),
  directives: optText(5000),
});

export const meetingSchema = z.object({
  title: text(120),
  type: z.enum(["one-on-one", "all-hands", "custom"]),
  agentId: idSchema.optional(),
  participantIds: z.string().trim().max(1000).optional(),
});
export const huddleMessageSchema = z.object({ meetingId: idSchema, bodyText: text(4000) });

export const clientInputSchema = z.object({
  name: text(100),
  email: z.string().trim().min(3).max(300), // may contain "Name - mail@x.com"; the address is extracted then re-validated
  company: optText(100),
  phone: optText(40),
  website: optUrl,
  project: optText(150),
  contractType: optText(100),
  notes: optText(5000),
  type: z.enum(["CLIENT", "LEAD"]).optional(),
  source: optText(40),
});

export const assignedAgentsSchema = z.object({ clientId: idSchema, agentIds: z.array(idSchema).max(50) });
export const projectProgressSchema = z.object({
  projectId: idSchema,
  devNotes: z.string().trim().max(5000),
  isCompleted: z.boolean(),
});
export const clientNotesSchema = z.object({ clientId: idSchema, notes: z.string().trim().max(5000) });
export const newProjectSchema = z.object({ clientId: idSchema, name: text(150) });

export const clientProposalResponseSchema = z.object({
  proposalId: idSchema,
  decision: z.enum(["APPROVED", "REJECTED"]),
  comment: optText(2000),
});
export const clientChatSchema = z.object({ message: text(2000) });
export const clientProfileSchema = z.object({
  name: text(100),
  phone: optText(40),
  website: optUrl,
});

/** Extracts the first e-mail-looking token from messy input like "sarah - sarah@acme.com". */
export function extractEmail(raw: string): string {
  const m = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return (m ? m[0] : raw).trim().toLowerCase();
}
