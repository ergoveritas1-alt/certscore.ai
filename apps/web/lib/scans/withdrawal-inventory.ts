import type { WithdrawalPage } from "@certscore/api-contracts";
import type { CrawlOccurrence } from "@website-signal-risk-scanner/shared";
import type { ReviewedPolicy } from "./full-site-resource-context";
import { formatReportSeconds } from "./report-time";
import { buildSinglePageResourceInventory } from "./single-page-resource-inventory";

export function projectWithdrawalInventory(page: WithdrawalPage, reviewedPolicies: ReviewedPolicy[] = []) {
  const audited = new URL(page.auditedUrl);
  const groups = new Map<string, WithdrawalPage["requests"]>();
  for (const request of page.requests) {
    if (request.phase !== "confirmed_withdrawal") continue;
    const key = JSON.stringify([request.method, request.resource, request.purpose]);
    const group = groups.get(key) ?? [];
    group.push(request);
    groups.set(key, group);
  }
  const entries = [...groups].flatMap(([identity, requests]) => {
    const request = requests[0]!;
    if (!URL.canParse(request.resource, audited)) return [];
    const url = new URL(request.resource, audited);
    if (url.protocol !== "http:" && url.protocol !== "https:") return [];
    const times = requests.flatMap(row => row.startedAtMs === undefined ? [] : [row.startedAtMs]);
    const sameOrigin = url.origin === audited.origin;
    const occurrence: CrawlOccurrence = {
      id: identity, identity, kind: "request", label: url.href, domain: url.hostname,
      vendor: null, serviceId: null, purpose: request.purpose,
      resourceType: "request", relationship: sameOrigin ? "first_party" : "unknown",
      confidence: "unknown", assessment: "Not assessed", eventCount: requests.length,
      firstSeenMs: times.length ? Math.min(...times) : null, evidenceRefs: [],
      details: {
        method: request.method,
        ...(request.purpose === "analytics" || request.purpose === "advertising" ? { choiceRequestRole: request.purpose } : {}),
        withdrawalObservations: requests.map(row => {
          const status = row.httpStatus !== undefined ? `HTTP ${row.httpStatus}` : row.awaitingResponseAtEnd ? "Response pending" : "Status unavailable";
          const time = row.startedAtMs === undefined ? "Time unavailable" : formatReportSeconds(row.startedAtMs);
          return `${time} · ${status}`;
        }).join(", "),
      },
    };
    return [{ occurrence, evidence: "Non-essential" }];
  });
  return buildSinglePageResourceInventory(page.pageId, [], null, reviewedPolicies, entries, "choice");
}
