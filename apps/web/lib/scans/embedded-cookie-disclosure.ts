import { z } from "zod";

export const embeddedCookieDisclosureSchema = z.object({
  observationId: z.string().min(1),
  sourceUrl: z.string().url().regex(/^https?:\/\//i),
  heading: z.string().min(1).max(120).optional(),
  excerpt: z.string().min(1).max(360),
});
export type EmbeddedCookieDisclosure = z.infer<typeof embeddedCookieDisclosureSchema>;

export { findEmbeddedCookieDisclosure } from "@certscore/contracts";
