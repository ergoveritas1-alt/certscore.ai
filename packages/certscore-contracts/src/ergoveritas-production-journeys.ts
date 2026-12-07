import { z } from "zod";
import {
  ERGOVERITAS_HOMEPAGE,
  ERGOVERITAS_HOMEPAGE_REJECT_PAGE,
  ERGOVERITAS_KLARO_CANARY_ROOT,
  KLARO_LOOPBACK_CANARY_PAGES,
  ergoVeritasKlaroRejectTarget,
} from "./cross-page-reject";

export const ergoVeritasProductionPages = [
  ERGOVERITAS_HOMEPAGE,
  ...KLARO_LOOPBACK_CANARY_PAGES.map(page => ERGOVERITAS_KLARO_CANARY_ROOT + page),
] as const;

export const ergoVeritasProductionLaterReturns = {
  reject: ERGOVERITAS_KLARO_CANARY_ROOT + "clean.html",
  withdrawal: ERGOVERITAS_KLARO_CANARY_ROOT + "dirty.html",
} as const;

export type ErgoVeritasLaterReturnPath = keyof typeof ergoVeritasProductionLaterReturns;

export function ergoVeritasProductionRejectTarget(url: string) {
  return url === ERGOVERITAS_HOMEPAGE ? ERGOVERITAS_HOMEPAGE_REJECT_PAGE : ergoVeritasKlaroRejectTarget(url);
}

// The reserved UUID prefix keeps ordinary full-site scans off the operator grant lookup path.
export function isErgoVeritasProductionScanId(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("e6201206-") && z.string().uuid().safeParse(value).success;
}

export const ergoVeritasProductionGrantSchema = z.object({
  version: z.literal("certscore.ergoveritas-production-journeys.v1"),
  scanId: z.string().uuid().refine(isErgoVeritasProductionScanId),
  organizationId: z.string().uuid(),
  userId: z.string().min(1).max(128),
  region: z.enum(["us-west-1", "eu-west-1", "eu-central-1"]),
  issuedAtMs: z.number().int().positive(),
  expiresAtMs: z.number().int().positive(),
}).strict().refine(grant => grant.expiresAtMs > grant.issuedAtMs &&
  grant.expiresAtMs - grant.issuedAtMs <= 60 * 60 * 1000);

export type ErgoVeritasProductionGrant = z.infer<typeof ergoVeritasProductionGrantSchema>;

export function readErgoVeritasProductionGrant(raw: unknown, scanId: string, region: string, now = Date.now()) {
  const grant = ergoVeritasProductionGrantSchema.safeParse(raw).data;
  if (grant?.scanId === scanId && grant.region === region && grant.issuedAtMs <= now && now < grant.expiresAtMs) return grant;
}

export function ergoVeritasProductionGrantKey(prefix: string, scanId: string) {
  return `${prefix.replace(/\/$/, "")}/full-site-privacy/${z.string().uuid().parse(scanId)}/ergoveritas-production-grant.json`;
}
