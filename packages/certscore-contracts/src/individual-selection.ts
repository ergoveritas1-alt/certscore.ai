import { z } from "zod";

export const individualSelectionResources = {
  "selection-analytics-pageview.json": "analytics",
  "selection-analytics-engagement.json": "analytics",
  "selection-advertising-impression.json": "advertising",
} as const;

const selectionRequest = z.object({
  resource: z.enum(Object.keys(individualSelectionResources) as [keyof typeof individualSelectionResources]),
  httpStatus: z.number().int().min(100).max(599),
  afterVerificationMs: z.number().int().nonnegative(),
});

const base = { version: z.literal("local_individual_selection.v1"), url: z.string().url() };
export const localIndividualSelectionSchema = z.discriminatedUnion("status", [
  z.object({ ...base, status: z.literal("unavailable"), reason: z.string() }),
  z.object({
    ...base,
    status: z.literal("completed"),
    saved: z.object({ analytics: z.literal(true), advertising: z.literal(false) }),
    observationMs: z.number().int().positive(),
    requests: z.array(selectionRequest).max(24),
  }),
]);

export type LocalIndividualSelection = z.infer<typeof localIndividualSelectionSchema>;

export function summarizeIndividualSelection(result: Extract<LocalIndividualSelection, { status: "completed" }>) {
  const successful = result.requests.filter(request => request.httpStatus >= 200 && request.httpStatus < 300);
  return {
    analytics: successful.filter(request => individualSelectionResources[request.resource] === "analytics").length,
    advertising: successful.filter(request => individualSelectionResources[request.resource] === "advertising").length,
  };
}
