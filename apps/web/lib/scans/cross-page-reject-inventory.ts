import type { FullSiteCrossPageReject } from "@certscore/contracts";
import type { CrawlOccurrence } from "@website-signal-risk-scanner/shared";
import { rejectJourneyReturnItems } from "./cross-page-reject-summary";
import { buildSinglePageResourceInventory } from "./single-page-resource-inventory";

export function projectCrossPageRejectInventory(journey: FullSiteCrossPageReject) {
  if (journey.result.status !== "observed" || !journey.result.evidence.returned) return;
  const { evidence } = journey.result;
  const { items } = rejectJourneyReturnItems(evidence);
  const domain = new URL(evidence.auditedUrl).hostname;
  const entries = items.map(item => {
    const request = item.kind === "request" ? item.request : null;
    const occurrence: CrawlOccurrence = {
      id: item.id,
      identity: item.id,
      kind: item.kind,
      label: item.label,
      domain,
      vendor: null,
      serviceId: null,
      purpose: item.id === "replay" ? "session_replay" : "analytics",
      resourceType: request ? "fetch" : "local_storage",
      relationship: "first_party",
      confidence: "unknown",
      assessment: "Not assessed",
      eventCount: 1,
      firstSeenMs: request?.startedAtMs ?? null,
      evidenceRefs: [],
      details: request ? { path: request.path, method: request.method, httpStatus: request.status, completion: request.completion }
        : { key: item.kind === "storage" ? item.name : "", observation: "present_on_return" },
    };
    return { occurrence, evidence: "Non-essential" };
  });
  return buildSinglePageResourceInventory(journey.scanId, [], null, [], entries, "choice");
}
