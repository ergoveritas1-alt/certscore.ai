import { z } from "zod";

export const MAX_PAGE_ALLOWANCE = 2_147_483_647;

export const pageAllowanceChangeSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("save"),
    allowance: z.string().trim().regex(/^\d+$/).transform(Number)
      .pipe(z.number().int().min(0).max(MAX_PAGE_ALLOWANCE))
  }),
  z.object({ intent: z.literal("reset") })
]).transform((change) => change.intent === "reset" ? null : change.allowance);
