import type { GdprEprivacyCoverageSourceSignalGap } from "./gdpr-eprivacy-coverage-policy";

export function cookiePolicyInspectionGaps(
  inspection: Record<string, unknown> | null | undefined,
): GdprEprivacyCoverageSourceSignalGap[] {
  if (!inspection) return [{
    source: "scanner",
    field: "runtimeArtifacts.policySurfaceInspection",
    expected: "retained",
    actual: "missing",
    whyNeeded: "The saved scan has no policy inspection record.",
  }];

  const completed = [inspection.inspectionCompleted, inspection.inspection_completed]
    .find(value => typeof value === "boolean");
  const status = (...values: unknown[]) => values
    .find((value): value is string => typeof value === "string" && Boolean(value.trim()))?.trim();
  const discovery = status(inspection.linkDiscoveryCoverageStatus, inspection.link_discovery_coverage_status);
  const coverage = status(inspection.coverageStatus, inspection.coverage_status);
  const retrieval = status(inspection.documentRetrievalCoverageStatus, inspection.document_retrieval_coverage_status);
  const limitations = [inspection.limitationKeys, inspection.limitation_keys]
    .flat()
    .filter((value): value is string => typeof value === "string" && Boolean(value.trim()));
  const checks = [
    ["inspectionCompleted", true, completed, "The policy inspection did not finish."],
    ["linkDiscoveryCoverageStatus", "complete", discovery, "The scan did not complete policy link discovery."],
    ["coverageStatus", "complete", coverage, retrieval === "insufficient"
      ? "The scan could not verify a usable privacy-policy document."
      : "The scan retained incomplete policy-surface evidence."],
  ] as const;
  const gaps: GdprEprivacyCoverageSourceSignalGap[] = checks
    .filter(([, expected, actual]) => actual !== expected)
    .map(([field, expected, actual, whyNeeded]) => ({
      source: "scanner",
      field: `runtimeArtifacts.policySurfaceInspection.${field}`,
      expected,
      actual: actual ?? "missing",
      whyNeeded,
    }));
  if (!gaps.length && limitations.length > 0) {
    gaps.push({
      source: "scanner",
      field: "runtimeArtifacts.policySurfaceInspection.limitationKeys",
      expected: "none",
      actual: limitations,
      whyNeeded: "The policy inspection retained unresolved coverage limitations.",
    });
  }
  return gaps;
}

export function cookieDisclosureCoverageRationale(gaps: readonly GdprEprivacyCoverageSourceSignalGap[]) {
  const reasons = [...new Set(gaps.map(gap => gap.whyNeeded))].slice(0, 2);
  return reasons.length
    ? `Cookie disclosure availability could not be assessed. ${reasons.join(" ")}`
    : "The saved scan did not retain enough evidence to assess cookie disclosure availability.";
}
