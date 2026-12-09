import { z } from "zod";

const readback = z.object({ cookie: z.boolean().nullable(), manager: z.boolean().nullable() }).strict();
export const withdrawalPageSchema = z.object({
  pageId: z.string().uuid(),
  auditedUrl: z.string().url(),
  status: z.enum(["completed", "incomplete", "unavailable"]),
  reason: z.string().optional(),
  accepted: readback.optional(),
  readback: readback.optional(),
  terminalReadback: readback.optional(),
  readbackLabel: z.string(),
  savedAtMs: z.number().nonnegative().optional(),
  confirmedAtMs: z.number().nonnegative().optional(),
  windowMs: z.number().nonnegative().nullable(),
  extended: z.boolean(),
  extensionReason: z.enum(["late_activity", "awaiting_response"]).optional(),
  acceptRequestCount: z.number().int().nonnegative().nullable().optional(),
  unclassifiedJsonRequests: z.number().int().positive().max(24).optional(),
  unclassifiedJsonResources: z.array(z.string().regex(/^[a-z][a-z_-]{0,47}\.json$/i)).max(24).optional(),
  acceptRequests: z.array(z.object({
    resource: z.string(),
    method: z.string().nullable(),
    httpStatus: z.number().int().min(100).max(599).nullable(),
    firstSeenMs: z.number().int().nonnegative().nullable(),
    observations: z.number().int().positive(),
  }).strict()).optional(),
  itemCount: z.number().int().nonnegative().nullable(),
  requests: z.array(z.object({
    label: z.string(),
    resource: z.string(),
    purpose: z.enum(["advertising", "analytics", "session_replay"]),
    method: z.string(),
    httpStatus: z.number().int().min(100).max(599).optional(),
    startedAtMs: z.number().nonnegative().optional(),
    phase: z.enum(["save_transition", "confirmed_withdrawal", "unverified_initiation"]),
    simulated: z.literal(true).optional(),
    awaitingResponseAtEnd: z.boolean(),
  }).strict()).max(24),
  analyticsStorage: z.object({
    key: z.literal("optional-analytics"),
    presentBefore: z.boolean().optional(),
    presentAtEnd: z.boolean().optional(),
  }).strict().optional(),
}).strict();

export type WithdrawalPage = z.infer<typeof withdrawalPageSchema>;
const withdrawalAssessmentObject = z.object({
  itemCount: z.number().int().nonnegative().nullable(),
  measuredPages: z.number().int().nonnegative(),
  incompletePages: z.number().int().nonnegative(),
  pages: z.array(withdrawalPageSchema),
}).strict();
export type WithdrawalAssessment = z.infer<typeof withdrawalAssessmentObject>;
export const withdrawalAssessmentSchema: z.ZodType<WithdrawalAssessment> = withdrawalAssessmentObject;
