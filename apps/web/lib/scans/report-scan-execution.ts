export function reportScanExecution(scan: { scanConfigJson?: unknown; localStartingPageEgressVerified?: true }) {
  const config = scan.scanConfigJson as {
    execution?: { v2DagLambda?: { simulatedLocalLambda?: boolean }; localV2Dag?: { localOnly?: boolean } };
  } | null | undefined;
  return config?.execution?.v2DagLambda?.simulatedLocalLambda === true || config?.execution?.localV2Dag?.localOnly === true
    ? { mode: "local", egressVerification: scan.localStartingPageEgressVerified ? "verified_starting_page" : "unverified" } as const
    : undefined;
}

export const LOCAL_SCAN_ORIGIN = "Local capture · egress unverified";

export function localScanOrigin(execution: ReturnType<typeof reportScanExecution>, regionLabel: string) {
  return execution?.egressVerification === "verified_starting_page"
    ? `${regionLabel} egress verified · starting page`
    : LOCAL_SCAN_ORIGIN;
}
