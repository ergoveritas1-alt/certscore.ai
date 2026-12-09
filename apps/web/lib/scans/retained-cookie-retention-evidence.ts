import {
  readCookieClassification,
  resolveRuntimeEvidenceClock,
  sanitizeEvidenceRequestUrl,
  type CanonicalEvidenceBundle,
  type CookieEvent,
} from "@certscore/contracts";
import { COOKIE_RETENTION_THRESHOLDS } from "./cookie-retention-review";

export const RETAINED_COOKIE_RETENTION_VERSION = "retained_cookie_retention.v1";
export const MAX_RETAINED_COOKIE_RETENTION_ROWS = 12;
const SECONDS_PER_DAY = 86400;
const domainKey = (domain: string | undefined) => domain?.replace(/^\./, "").toLowerCase() ?? "";
const bundleRef = (path: string) => `CanonicalEvidenceBundle.json#${path}`;

function storedCookieExpiries(bundle: CanonicalEvidenceBundle, documentUrl: string) {
  const clock = resolveRuntimeEvidenceClock(bundle);
  const index = new Map<string, { seconds: number; ref: string }>();
  if (!clock) return index;
  for (const [snapshotIndex, snapshot] of bundle.cookieSnapshots.entries()) {
    const coverage = snapshot.captureCoverage;
    if (snapshot.consentStateAtTime !== "pre_consent" || snapshot.capturedAtMs > clock.durationMs) continue;
    if (coverage && (coverage.targetUrl !== bundle.url || coverage.documentUrl !== documentUrl ||
        coverage.completedAtMs > snapshot.capturedAtMs || !bundle.runtimeMetadataSnapshots?.some(document =>
          document.url === documentUrl && document.consentStateAtTime === "pre_consent" &&
          document.documentIdentity?.source === "cdp_loader_id" && document.documentIdentity.token === coverage.documentToken))) continue;
    for (const [cookieIndex, cookie] of snapshot.cookies.entries()) {
      if (!cookie.path || typeof cookie.expires !== "number" || !Number.isFinite(cookie.expires) || cookie.expires <= 0) continue;
      const expiresAtMs = Math.trunc(cookie.expires * 1000);
      const seconds = cookie.expires - (clock.startMs + snapshot.capturedAtMs) / 1000;
      if (seconds < COOKIE_RETENTION_THRESHOLDS.moderateReviewDays * SECONDS_PER_DAY) continue;
      const key = JSON.stringify([cookie.name, domainKey(cookie.domain), cookie.path, cookie.partitionKey ?? null, snapshot.capturedAtMs, expiresAtMs]);
      if (!index.has(key)) index.set(key, { seconds, ref: bundleRef(`cookieSnapshots.${snapshotIndex}.cookies.${cookieIndex}`) });
    }
  }
  return index;
}

type CookieDuration = {
  seconds: number;
  refs: string[];
  source: "max_age" | "expires" | "browser_expiry";
  sourceRequestUrl?: string;
};

function responseDurations(bundle: CanonicalEvidenceBundle) {
  const responses = new Map<string, { response: CanonicalEvidenceBundle["networkResponseEvents"][number]; index: number } | null>();
  for (const [index, response] of bundle.networkResponseEvents.entries()) {
    responses.set(response.eventId, responses.has(response.eventId) ? null : { response, index });
  }
  return (event: CookieEvent, documentUrl: string): CookieDuration | undefined => {
    const source = event.lifespanSource;
    if (event.operation !== "set_cookie_header" || (source !== "max_age" && source !== "expires") ||
        !event.sourceResponseEventId || !event.sourceRequestId || !event.evidenceRefs.some(ref => ref.eventId === event.sourceResponseEventId)) return;
    const entry = responses.get(event.sourceResponseEventId);
    if (!entry) return;
    const { response, index } = entry;
    if (response.requestId !== event.sourceRequestId || response.responseUrl !== event.url ||
        response.directVsInferred !== "direct" || response.consentStateAtTime !== "pre_consent" ||
        response.topLevelUrl !== documentUrl || response.timestampMs > event.timestampMs) return;
    const matching = response.setCookieMetadata.filter(cookie => cookie.name === event.cookieName &&
      domainKey(cookie.domain) === domainKey(event.cookieDomain) && (cookie.path ?? null) === (event.cookiePath ?? null));
    const [metadata] = matching;
    if (matching.length !== 1 || !metadata || metadata.maxAge !== event.maxAge || metadata.expires !== event.expires) return;
    const seconds = event.lifespanSeconds;
    if (seconds === undefined || !Number.isSafeInteger(seconds)) return;
    if (source === "max_age" ? !event.maxAge || !/^\d+$/.test(event.maxAge) || Number(event.maxAge) !== seconds
      : event.maxAge !== undefined || !event.expires || !Number.isFinite(Date.parse(event.expires))) return;
    return { seconds, refs: [bundleRef(`networkResponseEvents.${index}`)], source,
      sourceRequestUrl: sanitizeEvidenceRequestUrl(response.responseUrl, { query: "omit" }) ?? undefined };
  };
}

/** A read-only projection over already verified, starting-page runtime evidence. */
export function projectRetainedCookieRetention(bundle: CanonicalEvidenceBundle, documentUrl: string | null | undefined) {
  if (bundle.scanNoGoAssessment?.decision === "no_go" || bundle.runtimeCoverage?.coverageStatus !== "usable" ||
      !documentUrl || !bundle.runtimeMetadataSnapshots?.some(document =>
        document.url === documentUrl && document.consentStateAtTime === "pre_consent")) return;
  const pageUrl = sanitizeEvidenceRequestUrl(documentUrl, { query: "omit" });
  if (!pageUrl) return;
  let readResponseDuration: ReturnType<typeof responseDurations> | undefined;
  let snapshots: ReturnType<typeof storedCookieExpiries> | undefined;
  const distinct = new Map<string, {
    name: string; domain: string; path?: string; pageUrl: string;
    classification: string; vendor?: string; party: CookieEvent["cookieParty"];
    durationDays: number; maxAgeSeconds?: number; lifespanSeconds: number; lifespanSource: CookieDuration["source"];
    expiresAt?: string; setAtMs?: number; setMethod: CookieEvent["operation"]; sourceRequestUrl?: string; sourceRefs: string[];
  }>();
  for (const [eventIndex, event] of bundle.cookieEvents.entries()) {
    const domain = domainKey(event.cookieDomain);
    if (!event.cookieName || !domain || event.directVsInferred !== "direct" ||
        (event.scenario && event.scenario !== "fresh_pre_consent") ||
        event.consentStateAtTime !== "pre_consent" || event.topLevelUrl !== documentUrl || event.timestampMs < 0 ||
        (event.lifespanSeconds ?? 0) < COOKIE_RETENTION_THRESHOLDS.moderateReviewDays * SECONDS_PER_DAY) continue;
    const purpose = readCookieClassification(event.cookieClassification, event.cookieName, domain);
    if (!purpose || purpose.essentiality !== "non_essential" ||
        !["analytics", "advertising", "marketing"].includes(purpose.category)) continue;
    let duration: CookieDuration | undefined;
    if (event.operation === "browser_snapshot") {
      if (event.lifespanSource !== "browser_expiry" || event.url !== documentUrl) continue;
      snapshots ??= storedCookieExpiries(bundle, documentUrl);
      const key = JSON.stringify([event.cookieName, domain, event.cookiePath, event.partitionKey ?? null, event.timestampMs, Date.parse(event.expires ?? "")]);
      const snapshot = snapshots.get(key);
      if (snapshot) duration = { seconds: snapshot.seconds, refs: [snapshot.ref], source: "browser_expiry" };
    } else {
      readResponseDuration ??= responseDurations(bundle);
      duration = readResponseDuration(event, documentUrl);
    }
    if (!duration || duration.seconds < COOKIE_RETENTION_THRESHOLDS.moderateReviewDays * SECONDS_PER_DAY) continue;
    const identity = JSON.stringify([event.cookieName, domain, event.cookiePath ?? null, event.partitionKey ?? null]);
    // Choose one observation per exact cookie identity. Do not turn a response
    // setting into a browser write or manufacture two moderate-threshold cookies.
    if ((distinct.get(identity)?.lifespanSeconds ?? 0) >= duration.seconds) continue;
    distinct.set(identity, {
      name: event.cookieName, domain, path: event.cookiePath, pageUrl, classification: purpose.category,
      vendor: purpose.provider?.vendor, party: event.cookieParty, durationDays: duration.seconds / SECONDS_PER_DAY,
      ...(duration.source === "max_age" ? { maxAgeSeconds: duration.seconds } : {}),
      lifespanSeconds: duration.seconds, lifespanSource: duration.source, expiresAt: event.expires,
      setAtMs: event.operation === "set_cookie_header" ? event.timestampMs : undefined, setMethod: event.operation,
      sourceRequestUrl: duration.sourceRequestUrl, sourceRefs: [bundleRef(`cookieEvents.${eventIndex}`), ...duration.refs],
    });
  }
  const rows = [...distinct.values()].sort((left, right) => right.durationDays - left.durationDays).slice(0, MAX_RETAINED_COOKIE_RETENTION_ROWS);
  if (rows.length) return { version: RETAINED_COOKIE_RETENTION_VERSION, scanId: bundle.scanId, rows };
}
