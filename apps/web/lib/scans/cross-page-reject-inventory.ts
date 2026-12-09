import type { FullSiteCrossPageReject } from "@certscore/contracts";
import type { CrawlOccurrence } from "@website-signal-risk-scanner/shared";
import { resolveCanonicalVendor, resolveCanonicalVendorLabel } from "@certscore/vendor-resolver";
import { rejectJourneyReturnItems } from "./cross-page-reject-summary";
import { readVerifiedCrossPageRejectActivity } from "./california-cross-page-reject-policy";
import { serviceIntegrationGroup } from "./service-integration-group";
import { buildSinglePageResourceInventory } from "./single-page-resource-inventory";

export function projectCrossPageRejectServices(journey: FullSiteCrossPageReject) {
  const activity = readVerifiedCrossPageRejectActivity({ receipt: journey, url: journey.auditedUrl }, journey.scanId);
  if (!activity) return [];
  const services = new Set<string>();
  for (const request of activity.retained.requests) {
    if (!request.nonEssential) continue;
    const identity = resolveCanonicalVendor({ type: "request", url: request.sanitizedUrl, matchSource: "network_request" }).observation
      ?? resolveCanonicalVendorLabel(request.vendor);
    if (identity) services.add(serviceIntegrationGroup(identity).name);
  }
  for (const cookie of activity.retained.cookies) {
    if (!cookie.nonEssential) continue;
    const identity = resolveCanonicalVendor({ type: "cookie", cookieName: cookie.name, hostname: cookie.hostname, matchSource: "cookie_name" }).observation;
    if (identity) services.add(serviceIntegrationGroup(identity).name);
  }
  return [...services].sort((a, b) => a.localeCompare(b));
}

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
