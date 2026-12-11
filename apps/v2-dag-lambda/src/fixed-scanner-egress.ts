import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { fixedScannerRouteSchema, type FixedScannerRoute, type VerifiedScannerRoute } from "@website-signal-risk-scanner/shared";

export const FIXED_SCANNER_EGRESS_FAILED = "fixed_scanner_egress_unverified";

const digest = (value: string) => `sha256:${createHash("sha256").update(value).digest("hex")}`;

export function requireFixedScannerProxy(route: FixedScannerRoute | undefined, env: NodeJS.ProcessEnv = process.env) {
  if (!route && env.CERTSCORE_FIXED_SCANNER_ORIGIN === undefined) return;
  const binding = fixedScannerRouteSchema.safeParse(route).data;
  const proxy = env.CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER?.trim();
  const proxyUrl = proxy ? URL.parse(proxy) : null;
  if (!binding || binding.origin !== env.CERTSCORE_FIXED_SCANNER_ORIGIN ||
      env.AWS_REGION !== binding.executionRegion || env.CERTSCORE_V2_DAG_LAMBDA_VPC_MODE !== "vpc" ||
      env.SCAN_PROXY_ENABLED !== "1" || !proxy || !proxyUrl ||
      !["http:", "https:"].includes(proxyUrl.protocol) || proxyUrl.username || proxyUrl.password ||
      proxyUrl.pathname !== "/" || proxyUrl.search || proxyUrl.hash ||
      digest(proxy) !== binding.proxyUrlSha256 ||
      env.CERTSCORE_V2_DAG_LAMBDA_EGRESS_ID !== binding.proxyId ||
      env.CERTSCORE_V2_DAG_LAMBDA_EGRESS_PUBLIC_IP_HASH !== binding.expectedPublicIpHash ||
      env.CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_LOCALE !== binding.locale ||
      env.CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_ACCEPT_LANGUAGE !== binding.acceptLanguage ||
      env.CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_TIMEZONE_ID !== binding.timeZone) {
    throw new Error(FIXED_SCANNER_EGRESS_FAILED);
  }
  return proxy;
}

export async function verifyFixedScannerEgress(
  route: FixedScannerRoute | undefined,
  probe: (proxy: string) => Promise<{ status: number; text: string }>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<VerifiedScannerRoute | undefined> {
  const proxy = requireFixedScannerProxy(route, env);
  if (!proxy || !route) return;
  try {
    const answer = await probe(proxy);
    const ip = answer.text.trim();
    if (answer.status !== 200 || !isIP(ip) || digest(ip) !== route.expectedPublicIpHash) {
      throw new Error(FIXED_SCANNER_EGRESS_FAILED);
    }
    return {
      version: "certscore.verified-scanner-route.v1",
      origin: route.origin,
      executionRegion: route.executionRegion,
      proxyId: route.proxyId,
      publicIpHash: digest(ip),
    };
  } catch {
    throw new Error(FIXED_SCANNER_EGRESS_FAILED);
  }
}
