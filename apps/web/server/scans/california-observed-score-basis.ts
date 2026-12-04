import type { CrawlObservation } from "@website-signal-risk-scanner/shared";
import { californiaObservedScoreBasisSchema, getUsableRuntimeVisitSnapshot, SITS_OCT08_SCORE_SOURCE_SHA256, type CanonicalEvidenceBundle, type DomSnapshotArtifact } from "@certscore/contracts";
import { parse } from "tldts";
import { createHash } from "node:crypto";

function documentUrl(value:string) {
  try {
    const url=new URL(value);
    if(!["http:","https:"].includes(url.protocol) || url.username || url.password)return null;
    return url.toString();
  } catch {return null;}
}

/** Exact HTTPS homepages of one ICANN registrable domain; no tenant suffix,
 * alternate path, port, credentials, query or fragment grants identity. */
function apexWwwPair(left: string, right: string) {
  try {
    const a = new URL(left), b = new URL(right);
    if (a.href !== left || b.href !== right || [a,b].some(url => url.protocol !== "https:" ||
        url.port || url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
        url.hostname.length > 253 || url.hostname.split(".").some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))) return false;
    const domain = parse(a.hostname, { allowPrivateDomains: true });
    return domain.isIcann && !domain.isPrivate && !domain.isIp && Boolean(domain.domain) &&
      ((a.hostname === domain.domain && b.hostname === `www.${domain.domain}`) ||
       (b.hostname === domain.domain && a.hostname === `www.${domain.domain}`));
  } catch { return false; }
}

/** An initial navigation may fail before the original runtime document settles.
 * Require its own native main-document request/response and loader-bound
 * metadata; a subresource, another lane, a later response or URL alone cannot
 * replace positive navigation proof. No new capture or request is performed. */
function runtimeDocumentResponse(bundle: CanonicalEvidenceBundle, snapshot: DomSnapshotArtifact) {
  const technology = snapshot.siteMetadata?.technology;
  const id = technology?.responseRequestId;
  if (!id || technology.responseDocumentToken !== snapshot.documentIdentity?.token) return undefined;
  const requests = bundle.networkEvents.filter(row => row.requestId === id);
  const responses = bundle.networkResponseEvents.filter(row => row.requestId === id);
  if (requests.length !== 1 || responses.length !== 1) return undefined;
  const request = requests[0]!, response = responses[0]!;
  const sameDocument = (value: string | undefined) => value !== undefined && documentUrl(value) === documentUrl(snapshot.url);
  if (request.resourceType !== "document" || request.isMainFrame !== true || request.frameContext?.isMainFrame !== true ||
      request.isSubFrame === true || request.frameContext?.isSubFrame === true ||
      request.sourceScanner !== "pre_consent_runtime" || response.sourceScanner !== "pre_consent_runtime" ||
      request.scenario !== "fresh_pre_consent" || response.scenario !== "fresh_pre_consent" ||
      request.consentStateAtTime !== "pre_consent" || response.consentStateAtTime !== "pre_consent" ||
      !sameDocument(request.url) || !sameDocument(response.responseUrl) || !sameDocument(response.url) ||
      response.metadataCapture !== "complete" || response.directVsInferred !== "direct" ||
      typeof response.status !== "number" || !Number.isInteger(response.status) || response.status < 200 || response.status >= 300 ||
      response.networkConnection?.source !== "response_request_binding" ||
      response.networkConnection.status !== "server_observed" || response.networkConnection.requestId !== id ||
      response.networkConnection.fromServiceWorker !== false ||
      !Number.isFinite(request.timestampMs) || !Number.isFinite(response.timestampMs) ||
      request.timestampMs < 0 || response.timestampMs < request.timestampMs || response.timestampMs > snapshot.capturedAtMs) return undefined;
  return id;
}

/** Uses only retained runtime-lane evidence after canonical bundle verification.
 * It does not borrow consent/policy completeness or invent missing observations. */
export function projectCaliforniaObservedScoreBasis(bundle:CanonicalEvidenceBundle,
  source:{sha256?:string;verificationStatus?:string}|undefined, finalUrl:string) {
  if(source?.verificationStatus!=="verified" || !/^[a-f0-9]{64}$/.test(source.sha256??""))return undefined;
  const exactFinalUrl=documentUrl(finalUrl);
  if(!exactFinalUrl)return undefined;
  const snapshots=bundle.runtimeMetadataSnapshots ?? [];
  const exactSnapshot=getUsableRuntimeVisitSnapshot(bundle,snapshots,exactFinalUrl);
  const snapshot=exactSnapshot ?? getUsableRuntimeVisitSnapshot(bundle,snapshots);
  // The verified bundle must retain representative runtime content. The
  // consent-lane DOM remains independent even when it uses the same URL.
  if(!snapshot)return undefined;
  let apexWwwRecovery = false;
  let responseRequestId: string | undefined;
  if (!exactSnapshot) {
    const runtimeUrl=documentUrl(snapshot.url);
    const lane=bundle.scanLaneRuns?.find(row=>row.laneId==="runtime_evidence");
    // This is two independently retained visits, never a changed document in
    // one visit. Preserve exact parent binding and require positive navigation
    // plus the report's own retained URL; unrelated destinations stay unknown.
    const startingPage = documentUrl(bundle.normalizedUrl);
    apexWwwRecovery = Boolean(runtimeUrl && startingPage === exactFinalUrl &&
      apexWwwPair(exactFinalUrl, runtimeUrl) && documentUrl(bundle.url) === startingPage &&
      lane?.navigationAttempts?.some(attempt => attempt.mode === "https_apex_www_recovery" &&
        attempt.outcome === "success" && typeof attempt.httpStatus === "number" && attempt.httpStatus >= 200 && attempt.httpStatus < 300 &&
        attempt.effectiveUrl === runtimeUrl && lane.navigationAttempts!.some(initial =>
          initial.sequence < attempt.sequence && initial.mode === "initial_https_navigation" && initial.effectiveUrl === startingPage)));
    const successfulNavigation = lane?.navigationAttempts?.some(attempt=>attempt.outcome==="success" &&
      typeof attempt.httpStatus==="number" && attempt.httpStatus>=200 && attempt.httpStatus<300);
    if (!successfulNavigation && !apexWwwRecovery) responseRequestId = runtimeDocumentResponse(bundle, snapshot);
    if (!runtimeUrl || (!apexWwwRecovery && new URL(runtimeUrl).origin !== new URL(exactFinalUrl).origin) ||
        !bundle.domSnapshots.some(row=>documentUrl(row.url)===exactFinalUrl &&
          (!apexWwwRecovery || row.documentIdentity?.source === "cdp_loader_id" && Boolean(row.documentIdentity.token) && row.documentIdentity.token !== snapshot.documentIdentity!.token && Boolean(row.artifactId) && Boolean(row.path))) ||
        (!successfulNavigation && !responseRequestId)) return undefined;
  }
  const parsed=californiaObservedScoreBasisSchema.safeParse({policyVersion:exactSnapshot ? "usable_starting_page_score.v1" : responseRequestId ? "usable_starting_page_score.v4-document-response" : apexWwwRecovery ? "usable_starting_page_score.v3-apex-www-recovery" : "usable_starting_page_score.v2-independent-visit",
    ...(responseRequestId ? {responseRequestId,routeEvidence:"runtime_document_response.v1"} : {}),
    ...(apexWwwRecovery ? {startingPageUrlSha256:createHash("sha256").update(bundle.normalizedUrl).digest("hex"),routeEvidence:"retained_https_apex_www_recovery.v1"} : {}),
    ...(!exactSnapshot ? {runtimeDocumentUrlSha256:createHash("sha256").update(snapshot.url).digest("hex")} : {}),
    scanId:bundle.scanId,documentUrl:finalUrl,sourceHash:source.sha256,
    documentToken:snapshot.documentIdentity!.token,domArtifactId:snapshot.artifactId,
    sourceLane:"runtime_evidence",accessOutcome:"representative_page",
    evidenceRef:"CanonicalEvidenceBundle.json#runtimeMetadataSnapshots"});
  return parsed.success?parsed.data:undefined;
}

/** Authorize the one historical visit using the retained identity tuple's digest. */
export function projectSitsOct08ObservedScoreBasis(bundle: CanonicalEvidenceBundle,
  source: { sha256?: string; verificationStatus?: string } | undefined, finalUrl: string) {
  if (source?.sha256 !== SITS_OCT08_SCORE_SOURCE_SHA256) return undefined;
  const basis = projectCaliforniaObservedScoreBasis(bundle, source, finalUrl);
  if (basis?.policyVersion !== "usable_starting_page_score.v1") return undefined;
  const identity = JSON.stringify([basis.scanId, basis.documentUrl, basis.sourceHash, basis.documentToken, basis.domArtifactId]);
  const digest = createHash("sha256").update(identity).digest("hex");
  return digest === "4642afcf1e58bc66cd8d92a34763726b641c4ed9b4c6805eb42404954b1846c6" ? basis : undefined;
}

/** The checksum-verified crawl baseline contains only its own passive runtime DOM. */
export function projectCrawlObservedScoreBasis(bundle: CanonicalEvidenceBundle,
  visit: Pick<CrawlObservation, "status" | "attemptId" | "configurationHash" | "requestedUrl" | "finalUrl">, sourceHash: string) {
  const inventory = bundle.resourceInventoryContext;
  const url = visit.finalUrl ?? visit.requestedUrl;
  if (visit.status !== "completed" || bundle.scanId !== visit.attemptId || bundle.url !== visit.requestedUrl ||
      !inventory || inventory.configurationHash !== visit.configurationHash || inventory.finalUrl !== url ||
      inventory.configuration.observationProtocol !== "passive_runtime.v1" ||
      inventory.configuration.consentAction !== false || inventory.configuration.globalPrivacyControl !== false ||
      bundle.scanLaneRuns.length !== 1 || bundle.scanLaneRuns[0]?.laneId !== "runtime_evidence") return;
  const snapshot = getUsableRuntimeVisitSnapshot(bundle, bundle.domSnapshots, url);
  if (!snapshot) return;
  return californiaObservedScoreBasisSchema.safeParse({
    policyVersion: "usable_starting_page_score.v6-crawl-baseline", scanId: visit.attemptId, documentUrl: url, sourceHash,
    documentToken: snapshot.documentIdentity?.token, domArtifactId: snapshot.artifactId,
    sourceLane: "runtime_evidence", accessOutcome: "representative_page", evidenceRef: "CanonicalEvidenceBundle.json#domSnapshots",
  }).data;
}
