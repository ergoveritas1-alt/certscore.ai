function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

/** URLs backed by a complete, verified, owned policy document in the persisted projection. */
export function verifiedPolicyDocumentUrls(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
): string[] | null {
  const summary = record(runtimeArtifacts?.policyDisclosureSummary ?? runtimeArtifacts?.policy_disclosure_summary);
  const projection = record(summary?.policyTextEvidenceProjection ?? summary?.policy_text_evidence_projection);
  if (!projection || !Array.isArray(projection.documents)) return null;
  const documents = projection.documents;
  const urls = documents.flatMap((value) => {
    const document = record(value);
    if (
      document?.extractionStatus !== "complete" ||
      document.artifactVerificationStatus !== "verified" ||
      document.documentRole !== "policy_document" ||
      !["target_controller", "first_party_brand"].includes(String(document.targetRelationship))
    ) return [];
    const url = document.finalUrl ?? document.requestedUrl;
    if (typeof url !== "string") return [];
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" || parsed.protocol === "http:"
        ? [parsed.href]
        : [];
    } catch {
      return [];
    }
  });
  return [...new Set(urls)];
}

export function projectPolicySurfaceStatus(
  verifiedUrls: readonly string[],
  linkObserved?: boolean,
  coverage?: "complete" | "limited" | "unavailable",
) {
  if (verifiedUrls.length > 0) return { label: `${verifiedUrls.length} found`, detail: null };
  if (linkObserved) {
    return {
      label: "Policy link detected",
      detail: "The scan detected a policy link but did not retain a verified policy URL.",
    };
  }
  if (coverage === "complete") {
    return { label: "0 found", detail: "No verified policy URL was retained within the scanned scope." };
  }
  if (coverage === "limited") {
    return { label: "Coverage limited", detail: "Policy discovery or document retrieval was incomplete; no verified policy URL was retained." };
  }
  return { label: "Unavailable", detail: "Policy-surface coverage was unavailable for this scan." };
}
