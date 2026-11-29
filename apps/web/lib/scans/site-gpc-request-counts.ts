import type { GpcResponseAssessment } from "@certscore/contracts";

export function siteGpcRequestCounts(assessment?: GpcResponseAssessment | null) {
  if (assessment?.contractVersion !== "certscore.gpc-response-assessment.v3") return;
  const observation = assessment.observation;
  if (observation.status === "unavailable" || !observation.sourceSha256 || !observation.sessionSha256 || !observation.documentUrlSha256 ||
      !observation.delivery.httpHeaderRetained || !observation.delivery.mainNavigatorReadbackRetained) return;
  const requests = observation.requests;
  const partial = observation.status !== "complete" || !requests.complete || requests.samplesTruncated;
  if (partial && !requests.classifiedCount) return;
  // Both counters refer to the same delivered GPC visit. Collection is a subset
  // of tracking-purpose requests. The remaining attributed requests need review.
  return { count: requests.classifiedCount, partial,
    breakdown: { nonEssential: requests.collectionCount, review: requests.classifiedCount - requests.collectionCount } };
}
