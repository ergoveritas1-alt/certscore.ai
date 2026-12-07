import type { LocalRejectReturn } from "@certscore/contracts";
import type { CrawlOccurrence } from "@website-signal-risk-scanner/shared";
import { buildSinglePageResourceInventory, type SinglePageResourceInventory } from "./single-page-resource-inventory";
import { serviceIntegrationPurposes } from "./service-integration-group";

export function laterReturnInventory(pageId: string, receipt: LocalRejectReturn) {
  if (receipt.status !== "completed") return undefined;
  const domain = new URL(receipt.url).hostname;
  const resources = receipt.requests.map(request => {
    const identity = JSON.stringify([request.method, request.resource]);
    const occurrence: CrawlOccurrence = {
      id: identity, identity, kind: "request", label: request.resource, domain,
      vendor: null, serviceId: null, purpose: request.resource.includes("replay") ? "session_replay" : "analytics",
      resourceType: "fetch", relationship: "first_party", confidence: "unknown", assessment: "Not assessed",
      eventCount: 1, firstSeenMs: request.startedAtMs, evidenceRefs: [],
      details: { method: request.method, httpStatus: request.httpStatus },
    };
    return { occurrence, evidence: "Non-essential" };
  });
  return buildSinglePageResourceInventory(pageId, [], null, [], resources, "choice");
}

/** Preserve each page's resource details and group the same service across pages. */
export function mergeJourneyPageInventories(pages: ReadonlyArray<{ pageId: string; inventory?: SinglePageResourceInventory }>): SinglePageResourceInventory {
  const resources: SinglePageResourceInventory["resources"] = [];
  const services = new Map<string, SinglePageResourceInventory["services"][number]>();
  const mix: SinglePageResourceInventory["mix"] = { type: [], evidence: [], purpose: [], relationship: [] };
  for (const { pageId, inventory } of pages) {
    if (!inventory) continue;
    const byKey = new Map<string, SinglePageResourceInventory["resources"][number]>(inventory.resources.map(row => [row.key, {
      ...row, key: JSON.stringify([pageId, row.key]), pageIds: [pageId],
    }]));
    resources.push(...byKey.values());
    for (const service of inventory.services) {
      const members = service.resources.flatMap(row => {
        const member = byKey.get(row.key);
        return member ? [member] : [];
      });
      const existing = services.get(service.key);
      if (existing) {
        if (!existing.pageIds.includes(pageId)) existing.pageIds.push(pageId);
        existing.resources.push(...members);
      } else {
        services.set(service.key, { ...service, pageIds: [pageId], resources: members });
      }
    }
    for (const field of ["type", "evidence", "purpose", "relationship"] as const) {
      for (const { label, count } of inventory.mix[field]) {
        const existing = mix[field].find(row => row.label === label);
        if (existing) existing.count += count;
        else mix[field].push({ label, count });
      }
    }
  }
  for (const service of services.values()) service.purposes = serviceIntegrationPurposes(service.resources);
  return { resources, services: [...services.values()], mix };
}
