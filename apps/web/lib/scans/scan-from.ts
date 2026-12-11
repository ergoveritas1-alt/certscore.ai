import { formatScanFromLabel, normalizeScanFrom, readFixedScannerTargetFromScanConfig, SCANNER_ORIGIN_LOCATIONS, verifiedScannerRouteMatchesJob, verifiedScannerRouteSchema, type ScanFrom } from "@website-signal-risk-scanner/shared";

export type ScanFromDisplay = {
  label: string;
  value: ScanFrom;
};

export function getScanFromDisplay(scanConfig: Record<string, unknown> | null | undefined): ScanFromDisplay {
  const value = normalizeScanFrom(scanConfig?.scanFrom);
  return {
    label: formatScanFromLabel(value),
    value
  };
}

export type VerifiedScanLocation = {
  outboundLocation: string;
  executionRegion: "eu-west-1";
};

export function getVerifiedScanLocation(scanConfig: unknown): VerifiedScanLocation | undefined {
  if (!scanConfig || typeof scanConfig !== "object") return;
  const config = scanConfig as Record<string, unknown> & {
    execution?: { v2DagLambda?: { dispatchState?: unknown; runtimeProvenance?: { verifiedRoute?: unknown } } };
  };
  const intent = config.execution?.v2DagLambda;
  if (intent?.dispatchState !== "completed") return;
  const proof = verifiedScannerRouteSchema.safeParse(intent.runtimeProvenance?.verifiedRoute).data;
  if (!proof) return;
  try {
    const target = readFixedScannerTargetFromScanConfig(config);
    if (target && verifiedScannerRouteMatchesJob(proof, target.route)) {
      return { outboundLocation: SCANNER_ORIGIN_LOCATIONS[proof.origin].label, executionRegion: proof.executionRegion };
    }
  } catch {
    return;
  }
}
