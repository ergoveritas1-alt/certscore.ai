import type { CanonicalEvidenceBundle } from "../../packages/certscore-contracts/src/index.js";
import { assessGoogleConsentModeRequest } from "../../packages/certscore-contracts/src/google-consent-mode.js";
import { beaconEndpoint, readBeaconFields } from "../../packages/certscore-scan-core/src/gpc-beacon-fields.js";
import { localRequestCmpReader } from "../../packages/certscore-scan-core/src/gpc-request-evidence.js";
import { gpcDocumentHash } from "../../packages/certscore-scan-core/src/gpc-signal-capture.js";

/** Local spreadsheet input. Preserve network observations even when the bounded graph omits a request.
 * The caller may attach graph/CMP facts only by an exact scan, visit and evidence ID join. */
export function localGpcNetworkInventory(bundle: CanonicalEvidenceBundle, includeAllHttp = false) {
  const responses = new Map<string, (typeof bundle.networkResponseEvents)[number] | null>();
  for (const response of bundle.networkResponseEvents) {
    if (!response.requestId) continue;
    responses.set(response.requestId, responses.has(response.requestId) ? null : response);
  }
  const sessionRows = new Map(bundle.gpcObservationSession?.requests.map(row => [row.eventId, row]));
  const requests = new Set<string>();
  const duplicates = new Set<string>();
  for (const event of bundle.networkEvents) {
    if (requests.has(event.requestId)) duplicates.add(event.requestId);
    requests.add(event.requestId);
  }
  const vendors = new Map<string, Set<string>>();
  for (const vendor of bundle.normalizedVendorObservations) {
    if (!vendor.registryAttribution?.entityId || vendor.confidence < 0.9 ||
        !["advertising","analytics","session_replay"].includes(vendor.purpose)) continue;
    for (const id of vendor.matchedEvidenceIds) {
      const names = vendors.get(id) ?? new Set<string>();
      names.add(vendor.entity);
      vendors.set(id, names);
    }
  }
  const readCmp=localRequestCmpReader(bundle);
  return bundle.networkEvents.flatMap(event => {
    if (!URL.canParse(event.requestUrl)) return [];
    const url = new URL(event.requestUrl);
    const endpoint = beaconEndpoint(url, true);
    const consent = event.googleConsentMode && assessGoogleConsentModeRequest({
      observation:event.googleConsentMode, requestId:event.requestId, timestampMs:event.timestampMs, requestUrl:event.requestUrl,
    });
    const names = vendors.get(event.eventId);
    const vendorInventory=!!(endpoint || event.localVendorPost || event.metaPixel || event.localChildMetaPixel || event.localBodyGpp || consent || names?.size);
    if (!vendorInventory && !(includeAllHttp && ["https:","http:"].includes(url.protocol))) return [];
    const candidate = responses.get(event.requestId);
    const response = !duplicates.has(event.requestId) && candidate?.responseUrl === event.requestUrl &&
      candidate.timestampMs >= event.timestampMs ? candidate : undefined;
    const session = sessionRows.get(event.eventId);
    const verified = session && session.timestampMs === event.timestampMs && session.urlSha256 === gpcDocumentHash(event.requestUrl);
    const readback = verified && session.headerSource === "all_headers_readback";
    const header = readback ? session.secGpc : event.requestHeaders?.secGpc;
    const secGpc = header === "1" ? "1" : header != null ? "unrecognized" :
      readback || (event.requestHeaders && !(verified && ["readback_failed","readback_pending"].includes(session.headerSource))) ? "absent" : "unknown";
    // Retained UET URLs preserve only enumerated asc/evt. Do not interpret the redacted click ID.
    const uet = endpoint === "microsoft_uet" ? readBeaconFields(event.requestUrl) : undefined;
    const wire = event.localHttpOutcome;
    const conflict = response?.status != null && wire?.status != null && response.status !== wire.status;
    const status = conflict ? null : response?.status ?? wire?.status ?? null;
    const responseCoverage = conflict ? "response_status_conflict" : response ? "joined" : wire?.status != null ? "native_redirect_hop" : wire?.failure ? "browser_"+wire.failure : duplicates.has(event.requestId) ? "duplicate_request_id" :
      candidate === null ? "multiple_responses" : !candidate ? "no_retained_response" :
      candidate.responseUrl !== event.requestUrl ? "response_url_mismatch" : "response_precedes_request";
    return [{...readCmp(event), vendorInventory, vendorPost:event.localVendorPost, responseCoverage, httpFailure:wire?.failure, httpSource:wire?.source, httpHopRef:wire?.hopRef, bodyGpp:event.localBodyGpp,
      ...(event.localPublisherClock && !event.isMainFrame ? {publisherCmp:readCmp(event,true),publisherRequestStartMs:event.localPublisherClock.atMs} : {}), requestStartMs:event.localCmpRequestStart?.atMs ?? null, networkEvidenceId:event.eventId, sharedRequestId:event.sharedRequestId ?? null,
      responseEvidenceId:response?.eventId ?? null, httpStatus:status,
      requestAtMs:event.timestampMs, mainFrame:event.isMainFrame, destination:url.hostname, resource:event.resourceType,
      method:event.method, secGpc, vendors:[...(names ?? [])].sort(), endpoint, meta:event.metaPixel ?? event.localChildMetaPixel,
      googleFlags:event.googleRemarketingFlags, uet:uet?.endpoint === "microsoft_uet" && uet.query ?
        {eventType:uet.query.eventType, adStorage:uet.query.adStorage} : undefined,
      googleConsent:consent ? {gcs:consent.observation.gcs, gcdPresent:consent.observation.gcdPresent,
        storage:consent.storageDeclaration, npa:consent.observation.nonPersonalizedAds} : undefined}];
  });
}
