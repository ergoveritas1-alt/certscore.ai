import { readFixedScannerTargetConfig, SERVER_SCAN_FROM_VALUES, type ServerScanFrom } from "@website-signal-risk-scanner/shared";
import { LEGACY_SCAN_ORIGINS } from "../../lib/scans/legacy-scan-origins";

export function availableScanOrigins(env: Record<string, string | undefined> = process.env): readonly ServerScanFrom[] {
  const manifest = env.CERTSCORE_FIXED_SCANNER_TARGETS;
  if (manifest === undefined) return LEGACY_SCAN_ORIGINS;
  return readFixedScannerTargetConfig(manifest) ? SERVER_SCAN_FROM_VALUES : [];
}
