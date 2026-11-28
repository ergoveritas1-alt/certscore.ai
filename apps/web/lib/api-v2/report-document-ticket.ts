import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { reportDocumentFormatSchema, reportReviewFocusSchema } from "@certscore/api-contracts";

const lifetimeSeconds = 300;
const scopeSchema = z.object({
  scanId: z.string().uuid(),
  organizationId: z.string().uuid(),
  userId: z.string().uuid(),
  format: reportDocumentFormatSchema,
  reviewFocus: reportReviewFocusSchema,
  timeZone: z.string().max(100),
  generation: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();
type Scope = z.infer<typeof scopeSchema>;
const ticketSchema = scopeSchema.extend({ expires: z.number().int() });
const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(`certscore.report-document.v1:${payload}`).digest();

export function issueReportDocumentTicket(scope: Scope, secret: string, now = Date.now()) {
  if (!secret) throw new Error("Report document signing is unavailable");
  const expires = Math.floor(now / 1_000) + lifetimeSeconds;
  const payload = Buffer.from(JSON.stringify({ ...scopeSchema.parse(scope), expires })).toString("base64url");
  return { ticket: `${payload}.${sign(payload, secret).toString("base64url")}`, expiresAt: new Date(expires * 1_000).toISOString() };
}

export function verifyReportDocumentTicket(ticket: string, scanId: string, secret: string, now = Date.now()) {
  if (!secret || ticket.length > 1_024 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(ticket)) return null;
  const [payload, signature] = ticket.split(".") as [string, string];
  const expected = sign(payload, secret);
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const parsed = ticketSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    const seconds = Math.floor(now / 1_000);
    if (!parsed.success || parsed.data.scanId !== scanId || parsed.data.expires <= seconds || parsed.data.expires > seconds + lifetimeSeconds) return null;
    return parsed.data;
  } catch {
    return null;
  }
}
