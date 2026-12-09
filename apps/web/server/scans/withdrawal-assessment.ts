import { createHash } from "node:crypto";
import { withdrawalPageSchema, type WithdrawalPage } from "@certscore/api-contracts";
import { isErgoVeritasKlaroChoiceCanaryPage, isKlaroLoopbackCanaryPage, isKlaroLoopbackHomepage, KLARO_LOOPBACK_CANARY_PATH, postAcceptEvidencePacketSchema,
  type PostAcceptEvidencePacket } from "@certscore/contracts";
import type { CrawlObservation } from "@website-signal-risk-scanner/shared";
import { readFullSiteChoiceEvidence } from "@website-signal-risk-scanner/shared/dist/full-site-privacy-artifact";
import { z } from "zod";
import { projectVerifiedActionResourceInventory } from "../../lib/scans/action-resource-inventory";

const time = z.number().nonnegative();
const replayedFullStoryEndpoint = "https://rs.fullstory.com/rec/page?fixture=withdrawal";
const state = z.object({ cookie: z.boolean().nullable(), manager: z.boolean().nullable(), analyticsKeyPresent: z.boolean().optional() });
const capture = z.object({
  version: z.literal("local_klaro_withdrawal.v1"),
  url: z.string().url(), status: z.enum(["completed", "incomplete", "unavailable"]), reason: z.string().optional(),
  startedAtMs: time.optional(), saveAtMs: time.optional(), confirmedAtMs: time.optional(), endedAtMs: time.optional(),
  observedMs: time.optional(), extended: z.boolean().default(false),
  captureScope: z.string().optional(),
  extensionReason: z.enum(["late_activity", "awaiting_response"]).optional(),
  before: state.optional(), readback: state.optional(), end: state.optional(),
  requests: z.array(z.object({
    resource: z.enum(["analytics.json", "replay.json", "dirty-replay.json", replayedFullStoryEndpoint]),
    method: z.enum(["GET", "POST"]),
    httpStatus: z.number().int().min(100).max(599).optional(),
    startedAtMs: time.optional(), responseObservedAtMs: time.optional(),
    decisionAtInitiation: z.enum(["denied", "unknown", "undecided", "accepted"]).optional(),
    phase: z.enum(["save_transition", "confirmed_withdrawal", "unverified_initiation"]),
    awaitingResponseAtEnd: z.boolean(),
  })).max(24).default([]),
});

export function projectWithdrawalPage(pagePrivacy: unknown, visit: CrawlObservation, acceptProjection: unknown): WithdrawalPage | undefined {
  const url = visit.finalUrl;
  if (!url || visit.status !== "completed") return;
  const raw = readFullSiteChoiceEvidence(pagePrivacy) as Record<string, unknown> | null;
  if (!raw || raw.parentScanId !== visit.parentScanId || raw.pageId !== visit.pageJobId || raw.attemptId !== visit.attemptId ||
      raw.configurationHash !== visit.configurationHash || raw.finalUrl !== url) return;
  const accept = postAcceptEvidencePacketSchema.safeParse(raw.accept).data;
  if (accept?.withdrawal) return projectStandardWithdrawal(accept, visit.attemptId, visit.pageJobId, url, acceptProjection);
  if (url !== visit.requestedUrl || (!isKlaroLoopbackCanaryPage(url) && !isErgoVeritasKlaroChoiceCanaryPage(url))) return;
  const receipt = capture.safeParse(raw.withdrawal).data;
  if (!receipt || receipt.url !== url) return;
  const acceptRecipe = accept?.resolver.recipeId;
  const dirtyFixture = isKlaroLoopbackCanaryPage(url) && new URL(url).pathname === `${KLARO_LOOPBACK_CANARY_PATH}dirty.html`;
  const matchedRecipe = acceptRecipe === "local-klaro-withdrawal-accept-v1" ||
    (acceptRecipe === "local-klaro-dirty-cookie-controls-accept-v1" && dirtyFixture);
  const accepted = accept?.parentScanId === visit.attemptId && accept.targetUrl === url &&
    matchedRecipe && accept.acceptanceRegistration.status === "confirmed" &&
    accept.interactionDiagnostics?.click.outcome === "completed";
  const acceptRequests = accepted ? projectAcceptRequests(visit.pageJobId, acceptProjection) : undefined;
  const { before, readback, end, startedAtMs, saveAtMs, confirmedAtMs, endedAtMs, observedMs } = receipt;
  const origin = startedAtMs ?? 0;
  const verified = accepted && before?.cookie === true && before.manager === true && readback?.cookie === false && readback.manager === false &&
    startedAtMs !== undefined && startedAtMs >= Date.parse(accept!.completedAt) && saveAtMs !== undefined && confirmedAtMs !== undefined &&
    endedAtMs !== undefined && origin <= saveAtMs && saveAtMs <= confirmedAtMs && confirmedAtMs <= endedAtMs;
  const expectedWindow = receipt.extended ? 10_000 : 8_000;
  const complete = verified && receipt.status === "completed" && observedMs === expectedWindow &&
    Math.abs(endedAtMs! - confirmedAtMs! - expectedWindow) < 1 && end?.cookie === false && end.manager === false;
  const requests = receipt.requests.flatMap(row => {
    const at = row.startedAtMs;
    const response = row.responseObservedAtMs;
    if (at !== undefined && (saveAtMs === undefined || endedAtMs === undefined || at < saveAtMs || at > endedAtMs)) return [];
    const purpose = row.resource === "analytics.json" ? "analytics" : "session_replay";
    const phase = at === undefined ? "unverified_initiation" : verified && at >= confirmedAtMs! &&
      row.phase === "confirmed_withdrawal" && row.decisionAtInitiation === "denied" ? "confirmed_withdrawal" :
      (confirmedAtMs === undefined || at < confirmedAtMs) ? "save_transition" : "unverified_initiation";
    const status = at !== undefined && response !== undefined && response + 1 >= at && endedAtMs !== undefined && response <= endedAtMs
      ? row.httpStatus : undefined;
    if (row.resource === replayedFullStoryEndpoint &&
        (!dirtyFixture || !url.startsWith("https:") || receipt.captureScope !== "fixture_fetches_with_replayed_fullstory_and_analytics_storage" ||
         row.method !== "GET" || phase !== "confirmed_withdrawal" || status !== 204)) return [];
    return [{ label: purpose === "analytics" ? "Simulated analytics" : "Synthetic session replay",
      resource: row.resource, purpose, method: row.method, httpStatus: status, startedAtMs: at !== undefined ? Math.round(at - origin) : undefined,
      phase, awaitingResponseAtEnd: row.awaitingResponseAtEnd }];
  });
  const reportedState = (value: typeof before) => value && { cookie: value.cookie, manager: value.manager };
  return withdrawalPageSchema.parse({
    pageId: visit.pageJobId, auditedUrl: url, status: complete ? "completed" : receipt.status === "unavailable" ? "unavailable" : "incomplete",
    reason: complete ? undefined : receipt.reason ?? "verification_incomplete",
    accepted: accepted ? reportedState(before) : undefined, readback: verified ? reportedState(readback) : undefined,
    terminalReadback: verified ? reportedState(end) : undefined,
    readbackLabel: verified ? receipt.reason === "withdrawal_changed" && (end?.cookie === true || end?.manager === true)
      ? "Accept read back after verified withdrawal" : "Withdrawal read back as denied" : "Withdrawal unverified",
    savedAtMs: saveAtMs === undefined ? undefined : Math.round(saveAtMs - origin),
    confirmedAtMs: verified ? Math.round(confirmedAtMs! - origin) : undefined,
    windowMs: verified && observedMs !== undefined ? Math.round(observedMs) : null,
    extended: receipt.extended, extensionReason: receipt.extensionReason,
    acceptRequestCount: acceptRequests?.reduce((total, row) => total + row.observations, 0) ?? null,
    acceptRequests,
    itemCount: complete ? requests.filter(row => row.phase === "confirmed_withdrawal").length : null, requests,
    analyticsStorage: before || end ? { key: "optional-analytics", presentBefore: before?.analyticsKeyPresent, presentAtEnd: end?.analyticsKeyPresent } : undefined,
  });
}

function projectAcceptRequests(pageId: string, projection: unknown) {
  const inventory = projectVerifiedActionResourceInventory({ pageId, action: "accept", projection });
  if (inventory?.measurement?.requestCoverage !== "complete" || !inventory.measurement.execution.consentConfirmed) return;
  return inventory.inventory.resources.filter(row => row.kind === "request").map(row => ({
    resource: row.name,
    method: typeof row.occurrence.details.method === "string" ? row.occurrence.details.method : null,
    httpStatus: typeof row.occurrence.details.httpStatus === "number" ? row.occurrence.details.httpStatus : null,
    firstSeenMs: row.occurrence.firstSeenMs, observations: row.eventCount,
  }));
}

export function projectStandardWithdrawal(accept: PostAcceptEvidencePacket, scanId: string, pageId: string,
  auditedUrl: string, acceptProjection: unknown): WithdrawalPage | undefined {
  const receipt = accept.withdrawal;
  if (!receipt || accept.parentScanId !== scanId) return;
  const url = new URL(auditedUrl);
  url.hash = "";
  const targetHash = createHash("sha256").update(url.href).digest("hex");
  url.search = "";
  if (accept.targetUrl !== url.href || (accept.exactTargetSha256
    ? accept.exactTargetSha256 !== targetHash : url.href !== auditedUrl)) return;
  const verifiedAccept = accept.acceptanceRegistration.status === "confirmed" &&
    accept.acceptanceRegistration.acceptanceExercised && accept.interactionDiagnostics?.click.outcome === "completed";
  if (!verifiedAccept && receipt.reason !== "accept_not_verified") return;
  if (receipt.startedAtMs !== undefined && receipt.startedAtMs < Date.parse(accept.completedAt)) return;
  const acceptRequests = verifiedAccept ? projectAcceptRequests(pageId, acceptProjection) : undefined;
  const origin = receipt.startedAtMs ?? 0;
  const confirmed = receipt.confirmedAtMs !== undefined;
  const terminal = receipt.terminalDecision === undefined ? null : receipt.terminalDecision !== "denied";
  const fixture = receipt.fixtureAnalyticsReadback;
  if (fixture && (accept.resolver.recipeId !== "local-klaro-starter-accept-v1" ||
      url.protocol !== "https:" || !isKlaroLoopbackHomepage(auditedUrl))) return;
  const requests = fixture ? receipt.requests.filter(row => row.purpose === "analytics") : receipt.requests;
  const label = { advertising: "Advertising", analytics: "Analytics", session_replay: "Session replay" } as const;
  return withdrawalPageSchema.parse({
    pageId, auditedUrl, status: receipt.status, reason: receipt.reason,
    accepted: fixture?.accepted ?? (receipt.savedAtMs === undefined ? undefined : { cookie: true, manager: null }),
    readback: fixture?.saved ?? (confirmed ? { cookie: false, manager: null } : undefined),
    terminalReadback: fixture?.terminal ?? (confirmed && receipt.terminalDecision ? { cookie: terminal, manager: null } : undefined),
    readbackLabel: fixture && terminal === false ? "Both Analytics services read back as off"
      : confirmed && receipt.terminalDecision === "mixed" ? "One or more optional services switched back on after verified withdrawal"
      : confirmed ? terminal === true ? "Accept read back after verified withdrawal" : "Withdrawal read back as denied"
      : "Withdrawal unverified",
    savedAtMs: receipt.savedAtMs === undefined ? undefined : receipt.savedAtMs - origin,
    confirmedAtMs: receipt.confirmedAtMs === undefined ? undefined : receipt.confirmedAtMs - origin,
    windowMs: receipt.windowMs ?? null, extended: !!receipt.extensionReason, extensionReason: receipt.extensionReason,
    acceptRequests, acceptRequestCount: acceptRequests?.reduce((total, row) => total + row.observations, 0) ?? null,
    unclassifiedJsonRequests: receipt.unclassifiedJsonRequests,
    unclassifiedJsonResources: receipt.unclassifiedJsonResources,
    itemCount: receipt.status === "completed" ? requests.length : null,
    requests: requests.map(row => ({ ...row, label: row.simulated ? `Simulated ${label[row.purpose].toLowerCase()}` : label[row.purpose],
      startedAtMs: row.startedAtMs - origin, phase: "confirmed_withdrawal" })),
  });
}
