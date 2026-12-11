import { z } from "zod";
import { IRELAND_SCANNER_REGION, normalizeScanFrom, SCANNER_ORIGIN_LOCATIONS, SERVER_SCAN_FROM_VALUES } from "./scan-location";

const sha256 = z.string().regex(/^sha256:[a-f0-9]{64}$/);
export const fixedScannerRouteSchema = z.object({
  version: z.literal("certscore.fixed-scanner-route.v1"),
  origin: z.enum(SERVER_SCAN_FROM_VALUES),
  executionRegion: z.literal(IRELAND_SCANNER_REGION),
  proxyId: z.string().regex(/^[a-z0-9_-]{1,80}$/),
  proxyUrlSha256: sha256,
  expectedPublicIpHash: sha256,
  locale: z.string(),
  acceptLanguage: z.string(),
  timeZone: z.string(),
}).strict().refine(route => {
  const location = SCANNER_ORIGIN_LOCATIONS[route.origin];
  return route.locale === location.locale && route.acceptLanguage === location.acceptLanguage && route.timeZone === location.timeZone;
}, "Scanner localization must match the selected outbound location.");

export type FixedScannerRoute = z.infer<typeof fixedScannerRouteSchema>;

function irelandQueueUrl(value: string) {
  const url = URL.parse(value);
  return url !== null && url.protocol === "https:" && url.hostname === "sqs.eu-west-1.amazonaws.com" &&
    !url.username && !url.password && !url.port && !url.search && !url.hash && /^\/[0-9]{12}\/[-_a-zA-Z0-9.]+$/.test(url.pathname);
}

const routeTarget = z.object({
  route: fixedScannerRouteSchema,
  functionName: z.string().regex(/^[a-zA-Z0-9_-]{1,54}$/),
  dispatchQueueUrl: z.string().url().refine(irelandQueueUrl).refine(url => url.endsWith(".fifo")),
  resultQueueUrl: z.string().url().refine(irelandQueueUrl),
}).strict();

export const fixedScannerTargetsSchema = z.array(routeTarget).length(SERVER_SCAN_FROM_VALUES.length).refine(targets =>
  new Set(targets.map(target => target.route.origin)).size === targets.length &&
  new Set(targets.map(target => target.route.proxyId)).size === targets.length &&
  new Set(targets.map(target => target.route.proxyUrlSha256)).size === targets.length &&
  new Set(targets.map(target => target.route.expectedPublicIpHash)).size === targets.length &&
  new Set(targets.map(target => target.functionName)).size === targets.length &&
  new Set(targets.map(target => target.dispatchQueueUrl)).size === targets.length &&
  new Set(targets.map(target => target.resultQueueUrl)).size === 1);

export type FixedScannerTarget = z.infer<typeof routeTarget>;

export function readFixedScannerTargetConfig(raw: string | undefined) {
  if (!raw || raw.length > 32_768) return;
  try { return fixedScannerTargetsSchema.parse(JSON.parse(raw)); }
  catch { return; }
}

export function sameFixedScannerRoute(left: FixedScannerRoute | undefined, right: FixedScannerRoute | undefined) {
  if (!left || !right) return left === right;
  return left.version === right.version && left.origin === right.origin && left.executionRegion === right.executionRegion &&
    left.proxyId === right.proxyId && left.proxyUrlSha256 === right.proxyUrlSha256 &&
    left.expectedPublicIpHash === right.expectedPublicIpHash && left.locale === right.locale &&
    left.acceptLanguage === right.acceptLanguage && left.timeZone === right.timeZone;
}

export const verifiedScannerRouteSchema = z.object({
  version: z.literal("certscore.verified-scanner-route.v1"),
  origin: z.enum(SERVER_SCAN_FROM_VALUES),
  executionRegion: z.literal(IRELAND_SCANNER_REGION),
  proxyId: z.string().regex(/^[a-z0-9_-]{1,80}$/),
  publicIpHash: sha256,
}).strict();

export type VerifiedScannerRoute = z.infer<typeof verifiedScannerRouteSchema>;

export function verifiedScannerRouteMatchesJob(proof: VerifiedScannerRoute | undefined, route: FixedScannerRoute) {
  return proof?.origin === route.origin && proof.executionRegion === route.executionRegion &&
    proof.proxyId === route.proxyId && proof.publicIpHash === route.expectedPublicIpHash;
}

export function fixedScannerOriginForJob(value: unknown) {
  const selected = normalizeScanFrom(value);
  return selected === "default" ? "eu_ie" : selected;
}

export function readFixedScannerJobTarget(input: {
  scanFrom: unknown;
  intent: Record<string, unknown>;
}) {
  if (input.intent.fixedScannerTarget === undefined) return;
  const target = routeTarget.parse(input.intent.fixedScannerTarget);
  if (target.route.origin !== fixedScannerOriginForJob(input.scanFrom) ||
      input.intent.awsRegion !== target.route.executionRegion ||
      input.intent.functionName !== target.functionName ||
      input.intent.resultQueueUrl !== target.resultQueueUrl || input.intent.vpcMode !== "vpc") {
    throw new Error("Persisted fixed scanner route does not match the scan origin and execution intent.");
  }
  return target;
}

export function readFixedScannerTargetFromScanConfig(scanConfig: Record<string, unknown> | null | undefined) {
  const execution = scanConfig?.execution as { v2DagLambda?: Record<string, unknown> } | undefined;
  return readFixedScannerJobTarget({ scanFrom: scanConfig?.scanFrom, intent: execution?.v2DagLambda ?? {} });
}
