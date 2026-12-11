import "server-only";

import { createHash } from "node:crypto";
import { notFound } from "next/navigation";
import { z } from "zod";
import { fixedScannerTargetsSchema } from "@website-signal-risk-scanner/shared";
import { requirePlatformAdminContext } from "../admin/platform-admin";
import { getBetterAuthSessionUser } from "../better-auth/session";

const canarySchema = z.object({
  batch: z.string().uuid(),
  expiresAt: z.number().int().positive(),
  fixture: z.string().regex(/^https:\/\/[a-z0-9]+\.lambda-url\.eu-west-1\.on\.aws\/$/),
  operator: z.string().email(),
  targets: fixedScannerTargetsSchema,
}).strict();

export async function requireIrelandScannerCanary() {
  const raw = process.env.CERTSCORE_IRELAND_SCANNER_CANARY;
  if (!raw || raw.length > 32768) notFound();
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    notFound();
  }
  const canary = canarySchema.safeParse(value).data;
  const now = Date.now();
  if (!canary || canary.expiresAt <= now || canary.expiresAt > now + 86400000) notFound();

  const context = await requirePlatformAdminContext();
  const session = await getBetterAuthSessionUser({ disableCookieCache: true, requireVerifiedEmail: true });
  if (!session || session.id !== context.user.id || session.email.toLowerCase() !== canary.operator.toLowerCase()) notFound();
  return { canary, context };
}

export function irelandScannerCanaryScanId(batch: string, origin: string) {
  const bytes = createHash("sha256").update(batch).update(":").update(origin).digest().subarray(0, 16);
  bytes[6] = (bytes[6]! & 15) | 80;
  bytes[8] = (bytes[8]! & 63) | 128;
  const hex = bytes.toString("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
