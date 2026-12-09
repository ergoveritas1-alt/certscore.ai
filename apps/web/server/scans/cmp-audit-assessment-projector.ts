import { projectCmpServiceComparison } from "./cmp-service-comparison";
import { projectScoredPostRefusalEvidence } from "./reject-identifier-projection";
import { resolveRuntimeEvidenceClock } from "@certscore/contracts";
import { hasBoundCmpPreferenceDocument } from "@certscore/contracts";
import { ZodError } from "zod";
import { projectVisibleCmpInventory, projectLoadedCmpInventory, completeConfiguredCmpNames, sanitizeEvidenceRequestUrl, verifiedMainFrameVisualCapture } from "@certscore/contracts";
import { createHash } from "node:crypto";
import { possibleCmpCookieTemplate, cmpBasicEvidenceSchema, type CmpBasicEvidence, type CmpPreferencesEvidence, verifyConsentControlInspection, projectPostAcceptEvidenceForReport, postAcceptEvidencePacketSchema, postRefusalEvidencePacketSchema, cmpAuditAssessmentSchema, cmpCookieExpiryEvidenceSchema, cmpAuditCriterionSchema, cmpPreferencesEvidenceSchema, type CanonicalEvidenceBundle, type CmpAuditAssessment, type ExtendedCmpCriterion } from "@certscore/contracts";
import { resolveCanonicalCookieKnowledge, resolveCanonicalVendorLabel } from "@certscore/vendor-resolver";
import { KNOWN_CMP_REGISTRY, isKnownCmpCookieName } from "@website-signal-risk-scanner/shared";

/** Materialize only from the coordinator's verified canonical bundle. Browser
 * observations stay distinct from product capability and legal adequacy. */
function derivePreferenceAuditAssessment(bundle: CanonicalEvidenceBundle, geometry: Record<string, unknown> | null | undefined, observations: ReturnType<typeof retainedChoiceCaptures>): CmpAuditAssessment | undefined {
  const parsed = cmpPreferencesEvidenceSchema.safeParse(bundle.cmpPreferencesEvidence);
  if (!parsed.success) {
    const outcome = bundle.cmpPreferenceLaneOutcome;
    if (!outcome || outcome.status !== "limited" || !outcome.limitationCode) return undefined;
    // Coordinator outcomes are coverage telemetry, never substituted browser evidence.
    const fallback = cmpAuditAssessmentSchema.parse({ version: "cmp_audit_assessment.v6", scanId: bundle.scanId,
      sourceSha256: createHash("sha256").update(JSON.stringify({ version: "cmp_audit_assessment.v6", inventoryEvidencePolicy: "cmp_inventory_tables.v11", scanId: bundle.scanId, url: bundle.url, outcome, accept: bundle.postAcceptEvidence, reject: bundle.postRefusalEvidence })).digest("hex"),
      support: { state: "unknown", provider: null, recipeVersion: null, reason: outcome.limitationCode },
      rows: ([...cmpAuditCriterionSchema.options, "implementation", "prominence"] as const).map(id => ({ id, status: "not_assessed", detail: independentAuditDetails(bundle)[id] ?? (id === "duration" ? "No verified CMP cookie expiry was retained." : "Preference evidence was not retained; this criterion could not be assessed."), evidenceRefs: [] })) });
    const expiries = applyClientFacts(bundle, (id, status, detail, refs = []) => Object.assign(fallback.rows.find(row => row.id === id)!, { status, detail: detail.slice(0, 500), evidenceRefs: refs }), fallback.rows, observations);
    if (expiries.length) fallback.rows.find(row => row.id === "duration")!.inventory = { expiries };
    applyChoiceActivity(bundle, (id, status, detail, refs = []) => Object.assign(fallback.rows.find(row => row.id === id)!, { status, detail, evidenceRefs: refs }), fallback.rows, observations.filter(capture => capture.networkCompleted));
    for (const row of fallback.rows) if (["categories", "services", "privacy_access", "declared_not_found", "found_not_declared", "cookie_information"].includes(row.id) && row.status === "not_assessed")
      Object.assign(row, { status: "incomplete", detail: "This check depends on the incomplete preference inspection.", evidenceRefs: ["CanonicalEvidenceBundle.json"], limitation: { group: "preferences", code: outcome.limitationCode } });
    applyActionLimitations(bundle, fallback.rows);
    applyVisualLimitations(bundle, fallback.rows, geometry);
    fallback.sourceSha256 = createHash("sha256").update(JSON.stringify({ version: fallback.version, targetUrl: bundle.url, startedAt: bundle.startedAt, runtimeEvidenceClock: bundle.runtimeEvidenceClock,
      outcome, cookies: bundle.cookieEvents, snapshots: bundle.cookieSnapshots, coverage: bundle.runtimeCoverage,
      accept: bundle.postAcceptEvidence, reject: bundle.postRefusalEvidence, actionOutcomes: [bundle.postAcceptLaneOutcome, bundle.postRefusalLaneOutcome], rows: fallback.rows })).digest("hex");
    return cmpAuditAssessmentSchema.parse(fallback);
  }
  if (parsed.data.scanId !== bundle.scanId || parsed.data.targetUrl !== bundle.url) return undefined;
  const evidence = parsed.data;
  const rows: CmpAuditAssessment["rows"] = ([...cmpAuditCriterionSchema.options, "implementation", "prominence"] as const).map(id => ({ id, status: "not_assessed", detail: "", evidenceRefs: [] }));
  const set = (id: ExtendedCmpCriterion, status: CmpAuditAssessment["rows"][number]["status"], detail: string, refs: string[] = ["CmpPreferencesEvidencePacket.json"]) => Object.assign(rows.find(row => row.id === id)!, { status, detail: detail.slice(0, 500), evidenceRefs: refs });
  const bound = Boolean(hasBoundCmpPreferenceDocument(evidence) && !evidence.limitations.includes("preference_document_changed"));
  const usable = bound && evidence.status === "completed";
  const checkpoint = evidence.checkpoints;
  const partial = bound && evidence.status === "limited" && checkpoint?.version === "cmp_partial_capture.v1" && checkpoint.documentToken === evidence.documentToken;
  const controlsUsable = usable || (partial && checkpoint?.controls);
  const declarationsUsable = usable || (partial && checkpoint?.declarations);
  const privacyUsable = usable || (partial && checkpoint?.privacyLinks);
  const timeout = evidence.limitations.some(reason => reason === "preference_budget_exhausted" || reason === "preference_operation_timed_out");
  set("categories", "not_assessed", timeout ? "Inspection timed out before selectable category controls could be verified." : "Selectable category controls were not verified in the inspected surface.", []);
  set("services", "not_assessed", timeout && !declarationsUsable && !controlsUsable ? "Preference inspection timed out before individual-service information could be retained." : evidence.limitations.includes("deeper_preference_sections_not_opened") ? "Service names were not captured; deeper preference sections were not inspected." : "No individual service names were retained by this CMP inspection.", []);
  set("privacy_access", "not_assessed", timeout && !privacyUsable ? "Preference inspection timed out before pre-choice privacy-link reachability could be verified." : "A privacy-policy link was not verified as reachable before consent interaction.", []);
  set("consent_record", "not_assessed", "No browser consent record was retained after a completed choice check.", []);
  set("duration", "not_assessed", "A bound consent-cookie expiry was not captured.", []);
  set("declared_not_found", "not_assessed", "Comparison requires retained declarations and a usable pre-consent cookie capture.", []);
  set("found_not_declared", "not_assessed", "The configured CMP cookie inventory could not be verified as complete; missing declarations cannot be inferred from a partial list.", []);
  set("cookie_information", "not_assessed", timeout ? "Inspection timed out before cookie purpose and duration information could be verified." : "Cookie purpose and duration information was not retained.", []);

  const accept = bundle.postAcceptEvidence;
  const reject = bundle.postRefusalEvidence;
  const accepted = accept?.parentScanId === bundle.scanId && accept.normalizedUrl === evidence.targetUrl && accept.productionProjectable && accept.acceptanceRegistration.status === "confirmed";
  for (const [id, detail] of Object.entries(independentAuditDetails(bundle))) set(id as ExtendedCmpCriterion, "not_assessed", detail, ["CanonicalEvidenceBundle.json"]);
  const expiries = applyClientFacts(bundle, set, rows, observations, bound ? configuredCookieNames(evidence.support.provider, evidence.configuredConsentCookies) : []);
  if (expiries.length) rows.find(row => row.id === "duration")!.inventory = { expiries };
  applyChoiceActivity(bundle, set, rows, observations.filter(capture => capture.networkCompleted));
  applyInventoryFacts(bundle, evidence, { controlsUsable, declarationsUsable, privacyUsable, usable }, rows, set, observations,
    { url: evidence.finalUrl, token: evidence.documentToken, ref: "CanonicalEvidenceBundle.json#cmpPreferencesEvidence" });
  if (bound) applyCategoryEvidence(rows, set, evidence, { controlsUsable, declarationsUsable },
    evidence.finalUrl, "cmpPreferencesEvidence", evidence.action.opened ? "after_opening_preferences"
      : evidence.action.count === 0 ? "before_choice" : "unknown");
  applyActionLimitations(bundle, rows);
  applyVisualLimitations(bundle, rows, geometry);
  const failedPreference = evidence.status !== "completed" && evidence.support.state !== "unsupported" && evidence.support.reason !== "bounded_visible_preference_inspection";
  if (failedPreference) for (const row of rows) {
    const checkpointMissing = row.id === "categories" ? !controlsUsable : row.id === "privacy_access" ? !privacyUsable
      : ["services", "declared_not_found", "found_not_declared", "cookie_information"].includes(row.id) ? !declarationsUsable && !controlsUsable : false;
    if (row.status === "not_assessed" && checkpointMissing) Object.assign(row, { status: "incomplete",
      detail: preferenceInspectionDetail(evidence), evidenceRefs: ["CmpPreferencesEvidencePacket.json"],
      limitation: { group: "preferences", code: evidence.support.reason } });
  }
  const services = rows.find(row => row.id === "services")!;
  if (bound && evidence.finalUrl && evidence.support.provider && !evidence.linkedPreferenceNavigation && services.inventory?.services?.length) {
    const comparison = projectCmpServiceComparison(bundle, services, {
      page: evidence.finalUrl, cmp: evidence.support.provider, packet: "cmpPreferencesEvidence", names: evidence.serviceNames ?? [], controls: evidence.controls,
    });
    if (comparison) services.serviceComparison = comparison;
  }
  const version = rows.some(row => row.cookieComparison?.unnamedCookieRefs?.length) ? "cmp_audit_assessment.v7" : "cmp_audit_assessment.v6";
  return cmpAuditAssessmentSchema.parse({ version, scanId: bundle.scanId,
    sourceSha256: createHash("sha256").update(JSON.stringify({ version, cookieComparisonPolicy: "cookie_name_comparison_details.v4", inventoryEvidencePolicy: "cmp_inventory_tables.v14", targetUrl: bundle.url, startedAt: bundle.startedAt, runtimeEvidenceClock: bundle.runtimeEvidenceClock, actionOutcomes: [bundle.postAcceptLaneOutcome, bundle.postRefusalLaneOutcome], rows, evidence, accept, reject, cookies: bundle.cookieEvents, snapshots: bundle.cookieSnapshots, coverage: bundle.runtimeCoverage, policies: bundle.policySurfaceObservations })).digest("hex"), support: evidence.limitations.includes("preference_budget_exhausted")
      ? { ...evidence.support, reason: "preference_budget_exhausted" } : evidence.support, rows });
}

function preferenceInspectionDetail(evidence: CmpPreferencesEvidence): string {
  if (evidence.support.reason === "preference_page_access_limited") {
    const status = evidence.inspectionDiagnostic?.navigationHttpStatus;
    return `The preference visit received${status ? ` HTTP ${status}` : " an access error"}; CMP preferences could not be inspected.`;
  }
  const diagnostic = evidence.inspectionDiagnostic?.optionsResolution;
  if (evidence.support.reason !== "unique_actionable_options_not_resolved" || !diagnostic || diagnostic.overflow)
    return "This check depends on the incomplete preference inspection.";
  const counts = diagnostic.counts;
  if (counts.actionable > 1) return "More than one actionable Options control was found; no preference control was clicked.";
  if (counts.unavailable) return "Options-control inspection did not complete; deeper preferences were not inspected.";
  const states = Object.entries(counts).filter(([, count]) => count > 0).map(([state]) => state);
  if (!states.length) return "No Options control was identified in the inspected CMP view; deeper preferences were not inspected.";
  if (states.length !== 1 || counts.actionable) return "Options controls were identified but none was uniquely actionable; their inspection states are retained in supporting evidence.";
  const reasons: Record<string,string> = { hidden: "was hidden", disabled: "was inactive", outside_viewport: "was outside the viewport", covered: "was covered by another element" };
  return `The CMP's Options control ${reasons[states[0]!]}; deeper preferences were not inspected.`;
}

function boundedCookieNames(names: string[]): string[] {
  const retained: string[] = [];
  let length = 0;
  for (const name of names.slice(0, 100)) {
    if (length + name.length > 500) break;
    retained.push(name); length += name.length;
  }
  return retained;
}

function comparableCookiePattern(pattern: string): boolean {
  return pattern.length > 0 && pattern.length <= 160 && !/[\[\]]/.test(pattern) && pattern !== "*";
}
function matchesCookieDeclaration(pattern: string, name: string): boolean {
  if (!comparableCookiePattern(pattern) || name.length > 160) return false;
  // Linear glob matching; no regex interpretation or unbounded backtracking.
  let p = 0, n = 0, star = -1, retry = 0;
  while (n < name.length) {
    if (pattern[p] === name[n]) { p++; n++; }
    else if (pattern[p] === "*") { star = p++; retry = n; }
    else if (star >= 0) { p = star + 1; n = ++retry; }
    else return false;
  }
  while (pattern[p] === "*") p++;
  return p === pattern.length;
}

/** These are bounded client observations, never an upgrade to audit adequacy or
 * semantic registration. They remain useful when the preference worker fails. */
function independentAuditDetails(bundle: CanonicalEvidenceBundle): Partial<Record<ExtendedCmpCriterion, string>> {
  const details: Partial<Record<ExtendedCmpCriterion, string>> = {};
  const actions = [
    { label: "Accept", packet: bundle.postAcceptEvidence, registration: bundle.postAcceptEvidence?.acceptanceRegistration.status },
    { label: "Reject", packet: bundle.postRefusalEvidence, registration: bundle.postRefusalEvidence?.refusalRegistration.status },
  ].filter(({ packet }) => packet?.parentScanId === bundle.scanId && packet.normalizedUrl === bundle.url);
  if (actions.length) details.consent_record = "No browser consent record was retained after a completed choice check.";
  const lifetimes = actions.flatMap(({ label, packet }) => packet!.storage.postAction
    .filter(item => item.storageType === "cookie" && isKnownCmpCookieName(item.name) && item.expiresAtEpochSeconds !== undefined && item.expiresAtEpochSeconds > 0 && item.capturedAtEpochSeconds !== undefined)
    .slice(0, 2).map(item => `${label} visit: ${item.name}, approximately ${Math.max(0, Math.round((item.expiresAtEpochSeconds! - item.capturedAtEpochSeconds!) / 86400))} days`));
  if (lifetimes.length) details.duration = `${lifetimes.join("; ")}. These are captured cookie expiries; confirmed choice lifetimes and appropriateness are not established.`.slice(0, 500);
  return details;
}

/** Verified browser facts only. These observed rows make no audit-adequacy,
 * enforcement, future persistence or duration-appropriateness claim. */
function configuredCookieNames(provider: string | null, cookies?: CmpPreferencesEvidence["configuredConsentCookies"]): string[] {
  const definition = KNOWN_CMP_REGISTRY.find(entry => entry.canonicalName === provider);
  return (cookies ?? []).filter(cookie => cookie.version === "cmp_configured_cookie_identity.v1" &&
    definition?.configuredConsentCookiePath === cookie.configurationPath).map(cookie => cookie.name);
}

function applyClientFacts(bundle: CanonicalEvidenceBundle, set: AuditSet, rows: CmpAuditAssessment["rows"], observations: ReturnType<typeof retainedChoiceCaptures>, configuredNames: string[] = []) {
  const knownCookie = (name: string) => isKnownCmpCookieName(name) || configuredNames.includes(name);
  const records = observations.flatMap(({ action, packet }) => packet.storage.postAction.filter(item => item.storageType === "cookie" &&
    knownCookie(item.name) && item.identityHash && item.valueHash).slice(0, 4).map(item => ({
      visit: action === "accept" ? "Accept" as const : "Reject" as const, name: item.name,
      change: packet.storage.preAction.some(before => before.storageType === item.storageType && before.identityHash === item.identityHash && before.name === item.name && before.valueHash && before.valueHash !== item.valueHash) ? "updated" as const : "stored" as const,
    })));
  if (records.length) {
    const visits = [...new Set(records.map(item => item.visit))];
    set("consent_record", "observed", `Browser consent records were stored or updated after ${visits.join(" and ")}.`, ["CanonicalEvidenceBundle.json"]);
    rows.find(row => row.id === "consent_record")!.inventory = { consentStorage: records };
  }
  const expiryCookies = observations.flatMap(({ action, packet }) => packet.storage.postAction.filter(item => item.storageType === "cookie" &&
    knownCookie(item.name) && item.identityHash && item.valueHash && Number.isFinite(item.expiresAtEpochSeconds) && item.expiresAtEpochSeconds! > 0 && Number.isFinite(item.capturedAtEpochSeconds))
    .slice(0, 2).map(item => ({ visit: action === "accept" ? "Accept" as const : "Reject" as const, item })));
  const runtimeClock = resolveRuntimeEvidenceClock(bundle);
  const runtimeStart = bundle.runtimeEvidenceClock === undefined ? Date.parse(bundle.startedAt) : runtimeClock?.startMs ?? NaN;
  const baseline = bundle.runtimeCoverage?.coverageStatus === "usable" && Number.isFinite(runtimeStart)
    ? bundle.cookieSnapshots?.filter(snapshot => snapshot.consentStateAtTime === "pre_consent" && Number.isFinite(snapshot.capturedAtMs) && snapshot.capturedAtMs >= 0 &&
      (bundle.runtimeEvidenceClock === undefined || snapshot.capturedAtMs <= runtimeClock!.durationMs))
      .reduce<NonNullable<CanonicalEvidenceBundle["cookieSnapshots"]>[number] | undefined>((latest, snapshot) => !latest || snapshot.capturedAtMs > latest.capturedAtMs ? snapshot : latest, undefined) : undefined;
  const capture = baseline?.captureCoverage;
  const end=resolveRuntimeEvidenceClock(bundle)?.durationMs ?? NaN;
  const boundFinalDocument=capture?.version==="bound_cookie_snapshot.v1" && capture.status==="completed" && capture.targetUrl===bundle.url &&
    (capture.documentUrl===capture.targetUrl || capture.documentBindingPolicy==="passive_final_document.v1") &&
    capture.startedAtMs>=0 && capture.completedAtMs>=capture.startedAtMs && capture.completedAtMs<=baseline!.capturedAtMs && baseline!.capturedAtMs<=end &&
    bundle.scanNoGoAssessment?.decision!=="no_go" && bundle.runtimeMetadataSnapshots?.some(document=>
      document.url===capture.documentUrl && document.documentIdentity?.source==="cdp_loader_id" && document.documentIdentity.token===capture.documentToken &&
      document.consentStateAtTime==="pre_consent" && document.capturedAtMs>=0 && document.capturedAtMs<=end);
  // Cookie scope follows the verified loaded document across redirects. A
  // malformed new proof cannot fall back to an original-target host match.
  const host = (() => { try { return capture && !boundFinalDocument ? "" : new URL(boundFinalDocument?capture!.documentUrl:bundle.url).hostname.toLowerCase(); } catch { return ""; } })();
  const baselineExpiries = (baseline?.cookies ?? []).flatMap(cookie => {
    if (!knownCookie(cookie.name) || typeof cookie.domain !== "string" || typeof cookie.path !== "string" || typeof cookie.expires !== "number" || !Number.isFinite(cookie.expires)) return [];
    const domain = cookie.domain.replace(/^\./, "").toLowerCase();
    if (!domain || !host || !(host === domain || host.endsWith(`.${domain}`)) || !cookie.path.startsWith("/")) return [];
    const capturedAtEpochSeconds = (runtimeStart + baseline!.capturedAtMs) / 1000;
    const parsed = cmpCookieExpiryEvidenceSchema.safeParse({ visit: "Before choice", name: cookie.name, domain: cookie.domain, path: cookie.path,
      capturedAtEpochSeconds, expiresAtEpochSeconds: cookie.expires, remainingSeconds: cookie.expires - capturedAtEpochSeconds });
    return parsed.success ? [parsed.data] : [];
  }).slice(0, 2);
  // Exact table evidence requires valid timestamp arithmetic and never asserts
  // the original configured life. Historical materializations are not rewritten.
  const afterChoiceExpiries = expiryCookies.flatMap(({ visit, item }) => {
    const parsed = cmpCookieExpiryEvidenceSchema.safeParse({ visit, name: item.name,
      capturedAtEpochSeconds: item.capturedAtEpochSeconds, expiresAtEpochSeconds: item.expiresAtEpochSeconds,
      remainingSeconds: item.expiresAtEpochSeconds! - item.capturedAtEpochSeconds! });
    return parsed.success ? [parsed.data] : [];
  });
  const expiries = [...baselineExpiries, ...afterChoiceExpiries].slice(0, 4);
  if (expiries.length) set("duration", "observed", "CMP cookie expiry was captured. This describes the stored cookie, not how long a consent choice remains effective.", ["CanonicalEvidenceBundle.json"]);
  return expiries;
}

/** Validated, source-bound path completion is independent of registration.
 * Legacy v1 after-click capture supports facts, never v2 Reject scoring. */
function retainedChoiceCaptures(bundle: CanonicalEvidenceBundle) {
  return (["accept", "reject"] as const).flatMap(action => {
    const packet = action === "accept" ? bundle.postAcceptEvidence : bundle.postRefusalEvidence;
    if (!packet || packet.parentScanId !== bundle.scanId || packet.normalizedUrl !== bundle.url || packet.cancellation?.requested) return [];
    try {
      const packetSha256 = createHash("sha256").update(JSON.stringify(packet)).digest("hex");
      const projection = action === "accept" ? projectPostAcceptEvidenceForReport({ packet: bundle.postAcceptEvidence!, packetSha256 })
        : projectScoredPostRefusalEvidence({ packet: bundle.postRefusalEvidence!, packetSha256 });
      if (!projection.execution?.clickCompleted) return [];
      const after = projection.afterActionCapture, registered = projection.registeredObservationCompletion;
      const clickAt = after?.actionDispatchedAtMs ?? ("scoringEvidence" in projection ? projection.scoringEvidence?.actionDispatchedAtMs : undefined) ?? projection.retainedActionTiming?.actionDispatchedAtMs;
      const start = clickAt ?? registered?.startedAtMs;
      const clockOrigin = clickAt !== undefined ? "action_click" as const : "consent_confirmation" as const;
      const end = after?.captureEndedAtMs ?? registered?.completedAtMs;
      const windowMs = start !== undefined && end !== undefined ? end - start : undefined;
      if (start === undefined || end === undefined || windowMs === undefined) return [];
      const requests = after ? projection.afterActionRequests ?? [] : packet.network.requests.filter(row => row.startedAtMs >= start && row.startedAtMs <= end);
      // A verified terminal snapshot is independent of network retention loss.
      // The validated projection binds dispatch, document, snapshot and end time.
      const storageCompleted = after ? after.activationStatus === "completed" && after.stopReason === "window_elapsed" && after.storageSnapshotRetained
        : projection.execution.observationCompleted;
      return [{ action, packet, windowMs, requests, start, clockOrigin, storageCompleted, networkCompleted: projection.execution.observationCompleted }];
    } catch { return []; }
  });
}

/** These rows describe capture and classified requests within its window;
 * they do not assert effective refusal or complete storage instrumentation. */
function applyChoiceActivity(bundle: CanonicalEvidenceBundle, set: AuditSet, rows: CmpAuditAssessment["rows"], observations: ReturnType<typeof retainedChoiceCaptures>) {
  const count = observations.length;
  const reject = observations.find(item => item.action === "reject");
  const rejectRequests = reject?.requests.filter(item => item.nonEssential).length ?? 0;
  const description = reject ? rejectRequests
    ? `${rejectRequests} requests classified as non-essential were captured during the ${reject.windowMs / 1000}-second check after Reject.`
    : `No requests classified as non-essential were observed during the ${reject.windowMs / 1000}-second check after Reject.` : "";
  set("implementation", count === 2 ? "observed" : count === 1 ? "partially_assessed" : "not_assessed",
    count ? `${observations.map(item => `${item.action === "accept" ? "Accept" : "Reject"}: ${item.windowMs / 1000}-second activity check completed`).join(". ")}. ${description}`.trim()
      : "No completed activity check was retained after Accept or Reject.", count ? ["CanonicalEvidenceBundle.json"] : []);
  if (count) rows.find(row => row.id === "implementation")!.inventory = { choiceActivity: observations.map(({ action, requests, windowMs, start, clockOrigin }) => ({
    action, clockOrigin, windowMs, requestCount: requests.length, nonEssentialRequestCount: requests.filter(item => item.nonEssential).length,
    requests: requests.slice(0, 100).map(request => ({ hostname: request.hostname ?? new URL(request.sanitizedUrl).hostname, path: new URL(request.sanitizedUrl).pathname.slice(0, 2048),
      vendor: request.vendor ?? "Unidentified", purpose: request.purpose ?? "unknown", nonEssential: request.nonEssential, msAfterClick: request.startedAtMs - start })),
  })) };
}

function applyActionLimitations(bundle: CanonicalEvidenceBundle, rows: CmpAuditAssessment["rows"]) {
  const failures: Array<{ action: string; detail: string; code: string }> = [];
  for (const action of ["Accept", "Reject"] as const) {
    const parsed = action === "Accept" ? postAcceptEvidencePacketSchema.safeParse(bundle.postAcceptEvidence) : postRefusalEvidencePacketSchema.safeParse(bundle.postRefusalEvidence);
    if (!parsed.success || parsed.data.parentScanId !== bundle.scanId || parsed.data.normalizedUrl !== bundle.url) continue;
    const packet = parsed.data, click = packet.interactionDiagnostics?.click;
    if (!click || !["not_attempted", "failed_before_dispatch"].includes(click.outcome)) continue;
    const registration = "acceptanceRegistration" in packet ? packet.acceptanceRegistration : packet.refusalRegistration;
    if (registration.status === "unsupported") continue;
    const reason = registration.reason ?? "";
    const scopeExclusion = click.outcome === "not_attempted" ? packet.interactionDiagnostics?.resolver?.snapshots
      .filter(row => row.state === "scope_not_interactive" && row.scopeExclusion).at(-1)?.scopeExclusion : undefined;
    const scopeDetails = {
      aria_hidden: "a checked control scope was marked aria-hidden; the scan did not click it",
      inert: "a checked control scope was marked inert; the scan did not click it",
      hidden: "a checked control scope was hidden; the scan did not click it",
      transparent: "a checked control scope was transparent; the scan did not click it",
      unavailable: "a checked control scope could not be verified; the scan did not click it",
    };
    const detail = scopeExclusion ? scopeDetails[scopeExclusion.reason]
      : reason === "transparent_consent_scope_not_ready" ? "the banner did not become ready for interaction"
      : click.failureClass === "intercepted" ? "another element blocked the control"
      : click.failureClass === "actionability_timeout" ? "the control did not become actionable before the deadline"
      : reason.includes("multiple_deterministic") ? "more than one matching control was found"
      : reason.includes("control_not_found") ? "a usable control was not found"
      : reason.includes("abort") ? "the check was cancelled before the click"
      : reason === "redirect_target_not_authorized" ? "the loaded page did not match the authorized target"
      : "the control could not be verified for a safe click";
    failures.push({ action, detail, code: `${action.toLowerCase()}_${click.failureClass ?? (reason || "control_unverified")}`.slice(0, 120) });
  }
  if (failures.length) {
    const activity = failures.map(failure => `${failure.action}: ${failure.detail}.`).join(" ");
    const hasStorageCapture = retainedChoiceCaptures(bundle).some(capture => capture.storageCompleted);
    for (const row of rows) if (row.status === "not_assessed" && (row.id === "implementation" ||
      (!hasStorageCapture && ["consent_record", "duration"].includes(row.id)))) Object.assign(row, { status: "incomplete",
        detail: row.id === "implementation" ? activity : row.id === "duration"
          ? "No CMP cookie expiry was captured; the choice checks did not complete."
          : "No post-choice consent record was captured; the choice checks did not complete.",
        evidenceRefs: ["CanonicalEvidenceBundle.json"], limitation: { group: "actions", code: failures[0]!.code } });
  }
  const implementation = rows.find(row => row.id === "implementation");
  const failed = [bundle.postRefusalLaneOutcome, bundle.postAcceptLaneOutcome].find(outcome => outcome && ["timed_out", "failed", "unverifiable"].includes(outcome.status));
  if (implementation?.status === "not_assessed" && failed) Object.assign(implementation, { status: "incomplete",
    detail: "The action observation could not complete; post-action behavior remains unverified.", evidenceRefs: ["CanonicalEvidenceBundle.json"],
    limitation: { group: "actions", code: failed.limitationCode ?? "action_observation_incomplete" } });
}

/** Coverage of the already-retained paired image, independent of global image
 * availability. Called only during canonical materialization, never by UI. */
function applyVisualLimitations(bundle: CanonicalEvidenceBundle, rows: CmpAuditAssessment["rows"], geometry?: Record<string, unknown> | null) {
  const row = rows.find(row => row.id === "prominence");
  if (!row) return;
  if (row.status === "not_assessed" && !row.detail) row.detail = "A same-capture Accept/Reject pair with verified visual measurements was not retained; relative prominence could not be assessed.";
  if (!geometry || geometry.artifactVersion !== "consent_control_geometry.v1" || geometry.sourceScanner !== "consent_control_geometry_diagnostic" || geometry.pageUrl !== bundle.url) return;
  if (verifyConsentControlInspection(geometry.controlInspection, geometry.candidates)?.structuralCoverage !== "complete" && !verifiedMainFrameVisualCapture(geometry)) return;
  const identity = geometry.documentIdentity as { source?: string; token?: string } | undefined;
  // The coordinator mirrors lane files into the parent artifact prefix. Match
  // the unique retained file identity together with loader and capture time;
  // a basename alone is never sufficient proof of the paired image.
  const fileName = (value: unknown) => typeof value === "string" ? value.replace(/\\/g, "/").split("/").pop() : undefined;
  const observedAtMs = typeof geometry.capturedAt === "string" ? Date.parse(geometry.capturedAt) - Date.parse(bundle.startedAt) : NaN;
  const images = bundle.screenshots?.filter(image => fileName(image.path) === fileName(geometry.screenshotArtifactRef) && image.url === bundle.url &&
    Number.isFinite(observedAtMs) && Math.abs(image.capturedAtMs - observedAtMs) <= 500 &&
    image.documentIdentity?.token === identity?.token && image.documentIdentity?.source === identity?.source && image.consentStateAtTime === "pre_consent");
  const image = images?.length === 1 ? images[0] : undefined;
  if (identity?.source !== "cdp_loader_id" || !identity.token || !image || !bundle.consentUiObservations?.some(observation => observation.documentUrl === bundle.url && observation.documentIdentity?.source === identity.source && observation.documentIdentity?.token === identity.token)) return;
  const candidates = Array.isArray(geometry.candidates) ? geometry.candidates as Record<string, unknown>[] : [];
  const usableCandidates = candidates.filter(candidate => {
    const frame = candidate.frameContext as Record<string, unknown> | undefined;
    const bounds = candidate.boundingBox as Record<string, unknown> | undefined;
    return ["accept_all", "reject_all"].includes(String(candidate.actionType)) && candidate.layer === "first_layer" && ["confirmed_visible", "covered"].includes(String(candidate.decisionStatus)) &&
      candidate.enabled === true && candidate.screenshotArtifactRef === geometry.screenshotArtifactRef && frame?.frameKind === "main_frame" && frame.frameUrl === bundle.url &&
      typeof bounds?.width === "number" && Number.isFinite(bounds.width) && bounds.width > 0 && typeof bounds.height === "number" && Number.isFinite(bounds.height) && bounds.height > 0;
  });
  if (!["accept_all", "reject_all"].every(action => usableCandidates.filter(candidate => candidate.actionType === action).length === 1)) return;
  const occludedPair = usableCandidates.some(candidate => candidate.decisionStatus === "covered");
  const withheld = image.retentionStatus === "withheld" || image.displayStatus === "withheld";
  let comparisonFailure: { detail: string; code: string } | undefined;
  for (const module of bundle.modulesRun ?? []) for (const timing of module.timingBreakdown ?? []) {
    if (module.moduleName !== "preConsentRuntimeScanner" || timing.label !== "consent pixel comparison" || !timing.detail) continue;
    try {
      const diagnostic = JSON.parse(timing.detail);
      if (diagnostic.artifactId !== image.artifactId || !["deferred", "not_eligible", "no_budget", "timed_out", "unavailable"].includes(diagnostic.status)) continue;
      const details: Record<string, string> = { capture_frames_changed: "Frames changed during the geometry/screenshot capture; the comparison was skipped.",
        pair_occluded: "Another element covered an Accept or Reject control in the paired capture; prominence could not be compared.",
        pair_not_unique: "A unique Accept/Reject pair could not be selected for pixel comparison.", image_binding_incomplete: "The screenshot and button geometry could not be verified as one paired capture.",
        not_eligible: "The screenshot was retained, but pixel comparison was skipped because capture eligibility checks did not pass.",
        deferred: "Pixel comparison was deferred for this interim capture; no verified terminal comparison was retained.",
        no_budget: "The pixel-comparison allowance was exhausted before this capture.", timed_out: "Pixel comparison did not finish within its capture allowance.", unavailable: "The retained image could not produce verified pixel-comparison measurements." };
      const key = diagnostic.status === "not_eligible" && diagnostic.reason !== undefined ? diagnostic.reason : diagnostic.status;
      if (typeof key === "string" && Object.hasOwn(details, key)) comparisonFailure = { detail: details[key]!, code: `pixel_comparison_${key}` };
    } catch { /* Malformed diagnostics cannot establish a capture failure. */ }
  }
  if (withheld || geometry.visualComparison === undefined) Object.assign(row, { status: "incomplete",
    detail: withheld ? "The paired screenshot did not complete safety review." : occludedPair ? "Another element covered an Accept or Reject control in the paired capture; prominence could not be compared." : comparisonFailure?.detail ?? "Pixel-comparison measurements were not retained for the paired screenshot.",
    evidenceRefs: ["ConsentControlGeometryEvidence.json", "CanonicalEvidenceBundle.json"],
    limitation: { group: "visual", code: withheld ? image.safetyFailureCode ?? "visual_evidence_withheld" : occludedPair ? "pixel_comparison_pair_occluded" : comparisonFailure?.code ?? "visual_measurement_unavailable" } });
}

type AuditSet = (id: ExtendedCmpCriterion, status: CmpAuditAssessment["rows"][number]["status"], detail: string, refs?: string[]) => void;
type InventoryFacts = Pick<CmpPreferencesEvidence, "controls" | "controlInventoryComplete" | "privacyLinks" | "declarations" | "declarationInventoryComplete" | "serviceNames" | "serviceDisclosures" | "declarationCoverage" | "checkpoints" | "visibleInventory" | "loadedInventory" | "inventoryManifest" | "linkedPreferenceNavigation">;
type DeclarationDocument = { url: string | null; token?: string | null; ref: string };
type CookieComparisonItem = NonNullable<NonNullable<CmpAuditAssessment["rows"][number]["inventory"]>["cookies"]>[number];

function retainedDeclarationItems(evidence: InventoryFacts, ref: string) {
  // Use the source records here. The inventory table intentionally collapses
  // identical name/purpose/duration text, which can hide distinct providers.
  const loaded = evidence.loadedInventory?.records.flatMap((row, index) => row.storageType === "cookie"
    ? [{ name: row.name, purpose: row.purpose, duration: row.duration, provider: row.provider,
      source: "cmp_loaded_inventory" as const, ref: `${ref}.loadedInventory.records.${index}` }] : []) ?? [];
  const visible = evidence.visibleInventory?.records.flatMap((row, index) => {
    const value = (column: typeof row.fields[number]["column"]) => row.fields.find(field => field.column === column)?.value.trim() ?? "";
    const name = value("cookieName");
    if (!evidence.declarations.some(item => item.name === name && item.source === "cmp_visible_inventory")) return [];
    return [{ name, purpose: value("purpose"), duration: value("duration"), provider: value("provider") || null,
      source: "cmp_visible_inventory" as const, ref: `${ref}.visibleInventory.records.${index}` }];
  }) ?? [];
  const plain = evidence.declarations.flatMap((row, index) =>
    row.source === "cmp_loaded_inventory" && evidence.loadedInventory || row.source === "cmp_visible_inventory" && evidence.visibleInventory
      ? [] : [{ ...row, provider: null, ref: `${ref}.declarations.${index}` }]);
  return [...loaded, ...visible, ...plain];
}

function itemDeclarationMatch(
  bundle: CanonicalEvidenceBundle,
  name: string,
  patterns: string[],
  declarations: ReturnType<typeof retainedDeclarationItems>,
  document: DeclarationDocument,
  snapshots: ReturnType<typeof boundCookieSnapshot>,
): CookieComparisonItem["declarationMatch"] {
  if (!patterns.length || !snapshots?.length) return undefined;
  const matchingSnapshots = snapshots.filter(snapshot => snapshot.captureCoverage?.documentUrl === document.url);
  const observed = matchingSnapshots.flatMap(snapshot => snapshot.cookies.flatMap((cookie, index) =>
    cookie.name === name ? [{ cookie, snapshot, index }] : []));
  const pageUrl = sanitizeEvidenceRequestUrl(document.url, { query: "omit" });
  if (!observed.length || !pageUrl) return { status: "scope_unverified" };
  const normalizeDomain = (domain: string | undefined) => domain?.replace(/^\./, "").toLowerCase() ?? "";
  const events = (bundle.cookieEvents ?? []).filter(cookie => cookie.cookieName === name &&
    cookie.consentStateAtTime === "pre_consent" && cookie.url === document.url);
  const identities = new Set([
    ...observed.map(({ cookie }) => JSON.stringify([normalizeDomain(cookie.domain), cookie.path ?? "/", cookie.partitionKey ?? ""])),
    ...events.filter(cookie => cookie.cookieDomain).map(cookie => JSON.stringify([normalizeDomain(cookie.cookieDomain!), cookie.cookiePath ?? "/", cookie.partitionKey ?? ""])),
  ]);
  if (identities.size > 1) return { status: "ambiguous_cookie" };
  const candidates = declarations.filter(row => patterns.includes(row.name));
  if (patterns.length > 1 || candidates.length > 1) return { status: "ambiguous_declaration" };
  const declaration = candidates[0];
  if (!declaration) return { status: "declaration_details_unavailable" };

  const { cookie, snapshot, index } = observed[0]!;
  const observedDomain = normalizeDomain(cookie.domain);
  if (!/^[a-z0-9.-]{1,255}$/.test(observedDomain)) return { status: "scope_unverified" };
  const owners = events.flatMap(event => event.cookieClassification?.provider ? [event.cookieClassification.provider] : []);
  if (new Set(owners.map(owner => owner.entity)).size > 1) return { status: "ambiguous_cookie" };
  let providerBasis: "exact_domain" | "retained_vendor" | "canonical_vendor" | undefined;
  if (declaration.provider) {
    const provider = declaration.provider.trim();
    const owner = owners[0];
    if (provider.toLowerCase() === observedDomain) providerBasis = "exact_domain";
    else if (owner?.vendor.toLowerCase() === provider.toLowerCase()) providerBasis = "retained_vendor";
    else if (owner && resolveCanonicalVendorLabel(provider)?.entity === owner.entity) providerBasis = "canonical_vendor";
    else return { status: "provider_unresolved" };
  }
  return { status: "matched", basis: declaration.name === name ? "exact_name" : "wildcard_pattern",
    ...(providerBasis ? { providerBasis } : {}), observedDomain, pageUrl,
    observationRef: `CanonicalEvidenceBundle.json#cookieSnapshots.${bundle.cookieSnapshots.indexOf(snapshot)}.cookies.${index}`,
    visitRelation: snapshot.captureCoverage?.documentToken === document.token ? "same_document" : "separate_visits",
    declaration };
}

/** A document-settling limitation does not erase an already retained cookie
 * snapshot. It permits a partial name comparison only, never complete coverage,
 * a missing-declaration finding or a score effect. Other failures stay closed. */
function partialCookieSnapshot(bundle: CanonicalEvidenceBundle) {
  const coverage=bundle.runtimeCoverage, lane=bundle.scanLaneRuns?.find(run=>run.laneId==="runtime_evidence");
  if (coverage?.coverageStatus!=="limited_partial" ||
      !coverage.limitationKeys.includes("runtime_page_inventory_document_unsettled") ||
      coverage.limitationKeys.some(key=>!["pre_consent_runtime_partial","runtime_page_inventory_document_unsettled"].includes(key)) ||
      lane?.accessOutcome!=="representative_page" || lane.challengeDetected ||
      !["success","degraded"].includes(lane.executionOutcome) || lane.firstEffectiveUrl!==bundle.url ||
      typeof lane.firstHttpStatus!=="number" || lane.firstHttpStatus>=400 || lane.firstHttpStatus<200) return undefined;
  const end=resolveRuntimeEvidenceClock(bundle)?.durationMs ?? NaN;
  const snapshots=(bundle.cookieSnapshots??[]).filter(snapshot=>snapshot.consentStateAtTime==="pre_consent" &&
    Number.isFinite(snapshot.capturedAtMs) && snapshot.capturedAtMs>=0 && snapshot.capturedAtMs<=end);
  return snapshots.length ? snapshots : undefined;
}
/** New source-specific proof supports a point-in-time cookie comparison even
 * when unrelated DOM loading is unfinished. It never establishes a quiet
 * network window, storage-write coverage, consent or a full-page negative. */
function boundCookieSnapshot(bundle:CanonicalEvidenceBundle) {
  if(bundle.scanNoGoAssessment?.decision==="no_go") return undefined;
  const lane=bundle.scanLaneRuns?.find(run=>run.laneId==="runtime_evidence");
  const diagnosticVisit=bundle.scanNoGoAssessment?.decision==="continue_with_diagnostics" &&
    bundle.scanNoGoAssessment.supportingSignals.blockingFrameChallengeObserved===false &&
    lane?.accessOutcome==="bot_challenge" && lane.challengeType==="potential_security_challenge" && lane.executionOutcome==="success";
  if((lane?.accessOutcome!=="representative_page" || lane.challengeDetected) && !diagnosticVisit || !lane ||
      !["success","degraded"].includes(lane.executionOutcome) || lane.firstEffectiveUrl!==bundle.url ||
      typeof lane.firstHttpStatus!=="number" || lane.firstHttpStatus<200 || lane.firstHttpStatus>=400) return undefined;
  const duration=resolveRuntimeEvidenceClock(bundle)?.durationMs ?? NaN;
  return bundle.cookieSnapshots?.filter(snapshot=>{
    const proof=snapshot.captureCoverage;
    return proof?.version==="bound_cookie_snapshot.v1" && proof.status==="completed" && proof.scope==="browser_context_point_in_time" &&
      proof.startedAtMs>=0 && proof.completedAtMs>=proof.startedAtMs && proof.targetUrl===bundle.url &&
      (proof.documentUrl===bundle.url || proof.documentBindingPolicy==="passive_final_document.v1" && /^https?:$/.test(new URL(proof.documentUrl).protocol)) &&
      snapshot.consentStateAtTime==="pre_consent" && Number.isFinite(duration) &&
      proof.completedAtMs<=snapshot.capturedAtMs && snapshot.capturedAtMs<=duration &&
      bundle.runtimeMetadataSnapshots?.some(document=>document.url===proof.documentUrl &&
        document.documentIdentity?.source==="cdp_loader_id" && document.documentIdentity.token===proof.documentToken && document.consentStateAtTime==="pre_consent" &&
        document.capturedAtMs<=duration && document.capturedAtMs>=0);
  });
}

// Only typed, document-bound inspection reasons explain failure. A hit-test
// miss does not identify what covered the link or establish vendor support.
function privacyLinkAccessDetail(links: NonNullable<CanonicalEvidenceBundle["cmpPreferencesEvidence"]>["privacyLinks"]): string {
  if (!links.length) return "No privacy-policy link was captured in this inspection.";
  const outcomes = [...new Set(links.map(link => link.access?.outcome))];
  if (outcomes.includes(undefined)) return "The privacy-policy link was captured. Pre-consent link accessibility remains unverified. This saved scan did not record why.";
  const reasons = {
    outside_viewport: "The link was outside the captured viewport, so pre-consent click access was not verified.",
    not_rendered: "The link was not rendered in the captured view.",
    hidden: "The link was marked hidden when inspected.",
    transparent: "The link was transparent when inspected.",
    inactive: "The link was in an inactive part of the page.",
    pointer_disabled: "The link did not accept pointer interaction when inspected.",
    hit_target_missed: "The link was on-screen, but the click-target check could not reach it.",
    inspection_incomplete: "Link accessibility inspection did not complete.",
    reachable: "Pre-consent link accessibility was verified.",
  };
  const details = [...new Set(links.map(link => link.access?.exclusion?.reason === "aria_hidden"
    ? "A policy link or its ancestor was marked aria-hidden; pre-consent access was excluded by the safety check."
    : reasons[link.access!.outcome]))];
  if (details.length > 1) return `Privacy-policy links were found, but none was verified as reachable before consent. ${details.slice(0,3).join(" ")}`;
  return details[0]!;
}

/** Add the source of a retained link to the existing access detail. A policy
 * lane fetch joins by the requested URL and says nothing about banner navigation. */
function describePassivePrivacyLink(bundle: CanonicalEvidenceBundle, basic: CmpBasicEvidence, row: CmpAuditAssessment["rows"][number]) {
  if (basic.captureProgress?.privacyLinksAtMs === undefined) return;
  const provider = KNOWN_CMP_REGISTRY.find(entry => entry.canonicalName === basic.provider);
  if (!provider || (provider.passivePrivacyLinkInspection && !basic.privacyLinkInspection)) return;
  const reachableIndex = basic.privacyLinks.findIndex(link => link.hitTargetBeforeAction && link.access?.outcome === "reachable");
  const index = row.status === "observed" ? reachableIndex : basic.privacyLinks.length === 1 ? 0 : -1;
  const link = basic.privacyLinks[index];
  const page = sanitizeEvidenceRequestUrl(basic.documentUrl, { query: "omit" });
  const target = sanitizeEvidenceRequestUrl(link?.url, { query: "omit" });
  if (!link?.access || !page || !target) return;

  const origin = basic.privacyLinkInspection
    ? `Privacy link captured on ${page}.`
    : `Privacy link captured in the ${basic.provider} on ${page}.`;
  const access = link.hitTargetBeforeAction
    ? link.access.scroll
      ? "The click target was unobstructed before consent after scrolling. The viewport was restored."
      : "The click target was unobstructed before consent."
    : privacyLinkAccessDetail([link]);
  const destinations = new Map<string, number>();
  bundle.policySurfaceObservations?.forEach((surface, position) => {
    if (surface.surfaceType === "privacy_policy" && surface.status === "fetched" &&
        surface.documentFetchState === "fetched" && surface.documentEvaluationState === "usable" &&
        surface.documentRole === "policy_document" && (surface.normalizedUrl ?? surface.url) === link.url && surface.finalUrl) {
      destinations.set(surface.finalUrl, position);
    }
  });
  const fetched = destinations.size === 1 ? destinations.entries().next().value : undefined;
  const destination = sanitizeEvidenceRequestUrl(fetched?.[0], { query: "omit" });
  const destinationDetail = destination
    ? `${fetched?.[0] === link.url ? "" : `Link target ${target}. `}Independent fetch reached the privacy notice at ${destination}.`
    : `Link target ${target}. Privacy notice destination remains unverified.`;
  const detail = `${origin} ${access} ${destinationDetail} Opening the link from the captured surface remains unverified.`;
  if (detail.length > 500) return;

  row.detail = detail;
  row.evidenceRefs.push(`CanonicalEvidenceBundle.json#cmpBasicEvidence.privacyLinks[${index}]`);
  if (destination && fetched) row.evidenceRefs.push(`CanonicalEvidenceBundle.json#policySurfaceObservations[${fetched[1]}]`);
}

type CategoryCapture = NonNullable<NonNullable<CmpAuditAssessment["rows"][number]["inventory"]>["categoryEvidence"]>[number];

function applyCategoryEvidence(
  rows: CmpAuditAssessment["rows"],
  set: AuditSet,
  evidence: Pick<CmpPreferencesEvidence, "controls" | "configuredCategories">,
  coverage: { controlsUsable: boolean | undefined; declarationsUsable: boolean | undefined },
  url: string | null,
  packet: "cmpBasicEvidence" | "cmpPreferencesEvidence",
  phase: CategoryCapture["phase"],
) {
  const page = sanitizeEvidenceRequestUrl(url, { query: "omit" });
  if (!page) return;
  const visit = packet === "cmpBasicEvidence" ? "initial_visit" : "separate_preference_visit";
  const names = coverage.declarationsUsable ? evidence.configuredCategories : undefined;
  const controls = coverage.controlsUsable ? evidence.controls
    .filter(control => control.kind === "category" && control.label.trim())
    .map(({ label, enabled, checked }) => ({ name: label.trim(), enabled, checked })) : [];
  const captures: CategoryCapture[] = [];
  if (names?.length) captures.push({ kind: "configured", page, visit, phase, names,
    sourceRef: `CanonicalEvidenceBundle.json#${packet}.configuredCategories` });
  if (controls.length) captures.push({ kind: "visible_controls", page, visit, phase, controls,
    sourceRef: `CanonicalEvidenceBundle.json#${packet}.controls` });
  if (!captures.length) return;

  const row = rows.find(item => item.id === "categories")!;
  const refs = [...new Set([...row.evidenceRefs, ...captures.map(capture => capture.sourceRef)])];
  if (row.status === "observed") {
    row.evidenceRefs = refs;
  } else if (controls.length) {
    set("categories", "partially_assessed", "Visible category controls were captured. No enabled category control was verified.", refs);
  } else if (names?.length) {
    set("categories", "partially_assessed", `${names.length} categories named in the CMP configuration. Selectable category controls were not verified.`, refs);
    row.inventory = { ...row.inventory, categories: names.map(name => ({ name, checked: null })) };
  }
  row.inventory = { ...row.inventory, categoryEvidence: captures };
}

function applyInventoryFacts(bundle: CanonicalEvidenceBundle, evidence: InventoryFacts,
  { controlsUsable, declarationsUsable, privacyUsable, usable }: { controlsUsable: boolean; declarationsUsable: boolean; privacyUsable: boolean; usable: boolean },
  rows: CmpAuditAssessment["rows"], set: AuditSet, observations: ReturnType<typeof retainedChoiceCaptures>, document: DeclarationDocument) {
  const accept = bundle.postAcceptEvidence;
  const accepted = accept?.parentScanId === bundle.scanId && accept.normalizedUrl === bundle.url && accept.productionProjectable && accept.acceptanceRegistration.status === "confirmed";
  const acceptCapture = observations.find(observation => observation.action === "accept");
  const observedCookies = acceptCapture?.packet.storage.postAction.filter(item => item.storageType === "cookie") ?? [];
  // A name-only table cannot choose between multiple cookie identities. Use an
  // expiry only when the completed retained snapshot contains one exact name.
  const observedExpiry = (name: string) => {
    const candidates = observedCookies.filter(item => item.name === name);
    if (candidates.length !== 1 || !candidates[0]!.identityHash || !candidates[0]!.valueHash) return undefined;
    const item = candidates[0]!;
    const parsed = cmpCookieExpiryEvidenceSchema.safeParse({ visit: "Accept", name,
      capturedAtEpochSeconds: item.capturedAtEpochSeconds, expiresAtEpochSeconds: item.expiresAtEpochSeconds,
      remainingSeconds: item.expiresAtEpochSeconds! - item.capturedAtEpochSeconds! });
    return parsed.success ? parsed.data : undefined;
  };
  if (controlsUsable) {
    const categories = evidence.controls.filter(control => control.kind === "category" && control.enabled && control.label.trim());
    const services = new Set(evidence.controls.filter(control => control.kind === "service" && control.label.trim()).map(control => control.label.trim()));
    if (categories.length) set("categories", "observed", `${categories.length} selectable categories observed in the inspected consent surface: ${categories.map(control => control.label).join("; ")}.`);
    if (categories.length) rows.find(row => row.id === "categories")!.inventory = { categories: categories.map(control => ({ name: control.label.trim(), checked: control.checked })) };
    if (!categories.length && usable && evidence.controlInventoryComplete) set("categories", "not_observed", "No selectable category controls were observed in the inspected preference panel.");
    if (services.size) set("services", "observed", `${services.size} individual ${services.size === 1 ? "service was" : "services were"} identified by labelled controls in the inspected CMP view. Control functionality was not tested.`);
  }
  if (controlsUsable && evidence.linkedPreferenceNavigation && evidence.controls.length) {
    set("categories", "partially_assessed", `${evidence.controls.length} labelled privacy choices were observed on the linked privacy-settings page. Captured settings are shown below; cookie category coverage is separate.`);
    rows.find(row=>row.id==="categories")!.inventory={privacyChoices:evidence.controls.map(({label,enabled,checked})=>({label,enabled,checked}))};
  }
  // v3 describes identified services, not separate choice controls. Use the
  // retained, document-bound API source accounting; cookie counts, category
  // names and CMP recognition alone cannot establish service identities.
  const serviceCoverage = evidence.declarationCoverage;
  const retainedNames = declarationsUsable && evidence.checkpoints?.declarations && serviceCoverage?.scope === "configured_services" &&
    serviceCoverage.resolved > 0 && serviceCoverage.resolved + serviceCoverage.unresolved === serviceCoverage.configured && evidence.serviceNames?.length && evidence.serviceNames.length <= serviceCoverage.resolved
    ? [...new Set(evidence.serviceNames.map(name => name.trim()).filter(Boolean))] : [];
  if (retainedNames.length) {
    const complete = serviceCoverage!.configured === serviceCoverage!.resolved && retainedNames.length === serviceCoverage!.resolved && !serviceCoverage!.unresolved && !serviceCoverage!.truncated;
    set("services", "observed", `${retainedNames.length} services identified in the CMP.${complete ? "" : " Additional services may be outside the captured inventory."} Individual service controls were not tested.`);
  }
  // Supplemental evidence follows the same document/checkpoint eligibility as
  // the assessment. Historical counts never manufacture missing service names.
  if (rows.find(row => row.id === "services")!.status === "observed") {
    const names = retainedNames;
    const labelled = controlsUsable ? [...new Set(evidence.controls.filter(control => control.kind === "service" && control.label.trim()).map(control => control.label.trim()))] : [];
    const services = names?.length ? names.map(name => ({ name, source: "cmp_api_inventory" as const }))
      : labelled.map(name => ({ name, source: "labelled_control" as const }));
    if (services.length) rows.find(row => row.id === "services")!.inventory = { services };
  }
  const visibleInventory = declarationsUsable && evidence.visibleInventory ? projectVisibleCmpInventory(evidence.visibleInventory) : undefined;
  const visibleServices = visibleInventory?.serviceDisclosures.length
    ? visibleInventory.serviceDisclosures.map(({ name, sourceRef }) => ({ name, sourceRef, source: "cmp_visible_inventory" as const }))
    : visibleInventory?.services ?? [];
  if (visibleServices.length) {
    const row = rows.find(row => row.id === "services")!;
    const services = [...(row.inventory?.services ?? [])];
    for (const service of visibleServices) if (!services.some(existing => existing.name === service.name) && services.length < 100) services.push(service);
    set("services", "observed", `${services.length} services were explicitly named in the inspected CMP inventory. This is a bounded sample; service controls and complete inventory coverage were not tested.`);
    row.inventory = {...row.inventory, services};
  }
  const disclosed = declarationsUsable ? [...new Set(evidence.serviceDisclosures?.flatMap(disclosure => disclosure.names) ?? [])] : [];
  const loadedServices = declarationsUsable && evidence.loadedInventory ? projectLoadedCmpInventory(evidence.loadedInventory).services : [];
  if (loadedServices.length) {
    const row = rows.find(row => row.id === "services")!;
    const services = [...(row.inventory?.services ?? [])];
    for (const service of loadedServices) if (!services.some(existing => existing.name === service.name) && services.length < 100) services.push(service);
    const source = evidence.loadedInventory!.version === "consentmanager_loaded_declarations.v1" ? "table" : "cards";
    const visibility = source === "table" ? "This table may be hidden;" : "These cards may be collapsed;";
    set("services", "observed", `${services.length} services explicitly named in the CMP's already-loaded declaration ${source}. ${visibility} this bounded sample does not establish visible disclosure, service controls or complete inventory coverage.`);
    row.inventory = {...row.inventory, services};
  }
  if (disclosed.length) {
    const row = rows.find(row => row.id === "services")!;
    const services = [...(row.inventory?.services ?? [])];
    for (const name of disclosed) if (!services.some(service => service.name === name) && services.length < 100)
      services.push({ name, source: "cmp_named_disclosure" });
    set("services", "observed", `${services.length} services named in the inspected CMP. This includes its explicit partner disclosure; it is not a complete service inventory. Individual service controls were not tested.`);
    row.inventory = { services, serviceDisclosures: evidence.serviceDisclosures };
  }
  if (privacyUsable) {
    const reachable = evidence.privacyLinks.some(link => link.hitTargetBeforeAction);
    set("privacy_access", reachable ? "observed" : "not_assessed", reachable
      ? evidence.privacyLinks.some(link => link.hitTargetBeforeAction && link.access?.scroll)
        ? "A privacy-policy link had an unobstructed click target after scrolling, before consent interaction. The original viewport was restored. Retrieval of the linked document is outside this criterion."
        : "A privacy-policy link had an unobstructed click target before consent interaction. Retrieval of the linked document is outside this criterion."
      : privacyLinkAccessDetail(evidence.privacyLinks), ["CmpPreferencesEvidencePacket.json"]);
  }
  if (declarationsUsable) {
    const entries = evidence.declarations.length;
    const detailed = evidence.declarations.filter(row => row.purpose.trim() && row.duration.trim()).length;
    if (entries) set("cookie_information", detailed === entries ? "observed" : "partially_assessed",
      detailed === entries ? `${entries} captured cookie entries included names, purposes and storage durations.`
        : `${entries} cookie names captured; ${evidence.declarations.filter(row => row.purpose.trim()).length} purposes and ${evidence.declarations.filter(row => row.duration.trim()).length} storage ${evidence.declarations.filter(row => row.duration.trim()).length === 1 ? "duration" : "durations"} retained. Inferred purposes are shown separately.`);
  }
  if (declarationsUsable && (evidence.declarations.length || evidence.inventoryManifest?.names.length)) {
    rows.find(row => row.id === "cookie_information")!.inventory = { declarations: evidence.declarations.map(declaration => {
      const knowledge = resolveCanonicalCookieKnowledge(declaration.name);
      const expiry = observedExpiry(declaration.name);
      return { ...declaration, ...(knowledge.category !== "unknown" ? { inferredPurpose: { category: knowledge.category, basis: "canonical_cookie_registry.v1" as const } } : {}), ...(expiry ? { observedExpiry: expiry } : {}) };
    }) };
  }
  if (declarationsUsable && (evidence.declarations.length || evidence.inventoryManifest?.names.length)) {
    // This v2 row describes bounded pre-consent overlap, never obsolete
    // declarations or a missing post-Accept service. Wildcards remain patterns.
    const retainedPatterns=[...new Set([...(evidence.inventoryManifest?.names??[]),...evidence.declarations.map(row=>row.name)])];
    const comparablePatterns=retainedPatterns.filter(comparableCookiePattern).map(name=>({name}));
    const complete=(completeConfiguredCmpNames(evidence.inventoryManifest) && evidence.declarations.every(row=>evidence.inventoryManifest!.names.includes(row.name)) || evidence.declarationInventoryComplete && !evidence.inventoryManifest) &&
      comparablePatterns.length===retainedPatterns.length;
    // Partial-list comparisons may include completed after-click facts without
    // registration. Complete-inventory Review eligibility remains unchanged.
    const acceptedCookies = !complete ? observedCookies.filter(cookie => cookie.name.length > 0 && cookie.name.length <= 160) : (accepted && accept ? accept.storage.postAction.filter(item => item.storageType === "cookie") : []);
    const omittedAfterAcceptCookieCount = !complete ? observedCookies.length - acceptedCookies.length : 0;
    const unnamedCookieRefs = [
      ...(bundle.cookieEvents ?? []).flatMap((cookie, index) => cookie.cookieName === "" ? [`CanonicalEvidenceBundle.json#cookieEvents.${index}`] : []),
      ...observedCookies.flatMap(cookie => {
        if (cookie.name !== "" || !cookie.identityHash) return [];
        const index = accept?.storage.postAction.findIndex(item => item.storageType === "cookie" && item.name === "" && item.identityHash === cookie.identityHash) ?? -1;
        return index >= 0 ? [`CanonicalEvidenceBundle.json#postAcceptEvidence.storage.postAction.${index}`] : [];
      }),
    ].slice(0, 100);
    const captured = new Set([...(bundle.cookieEvents ?? []).map(cookie => cookie.cookieName), ...acceptedCookies.map(item => item.name)].filter(name => name.length > 0 && name.length <= 160));
    const comparable = comparablePatterns.length > 0;
    const snapshots = bundle.cookieSnapshots?.filter(snapshot => snapshot.consentStateAtTime === "pre_consent");
    const independentlyBoundSnapshots=boundCookieSnapshot(bundle);
    const declarationItems = retainedDeclarationItems(evidence, document.ref);
    const compareName = (name: string) => {
      const patterns = comparablePatterns.filter(row => matchesCookieDeclaration(row.name, name)).map(row => row.name);
      return { name, patterns, matchedPattern: patterns[0] ?? null };
    };
    const beforeChoiceDetail = (name: string, patterns: string[]) => {
      const declarationMatch = itemDeclarationMatch(bundle, name, patterns, declarationItems, document, independentlyBoundSnapshots);
      return declarationMatch ? { declarationMatch } : {};
    };
    const annotatedSnapshot=snapshots?.some(snapshot=>snapshot.captureCoverage!==undefined)??false;
    const cookieCaptureUsable=bundle.runtimeCoverage?.coverageStatus==="usable" && (!annotatedSnapshot ||
      Boolean(independentlyBoundSnapshots?.length) && bundle.scanLaneRuns?.some(lane=>lane.laneId==="runtime_evidence" && lane.accessOutcome==="representative_page" && !lane.challengeDetected));
    const partialSnapshots=independentlyBoundSnapshots?.length ? independentlyBoundSnapshots : annotatedSnapshot ? undefined : partialCookieSnapshot(bundle);
    if (comparable && partialSnapshots) {
      const names=[...new Set(partialSnapshots.flatMap(snapshot=>snapshot.cookies.map(cookie=>cookie.name)).filter(name=>name.length > 0 && name.length <= 160))];
      const patterns=[...new Set(comparablePatterns.map(row=>row.name))];
      const matched=patterns.filter(pattern=>names.some(name=>matchesCookieDeclaration(pattern,name)));
      set("declared_not_found","partially_assessed",`${matched.length} of ${patterns.length} retained declaration patterns matched the saved pre-consent cookie snapshot. Page loading did not settle; a complete comparison was not assessed.`,["CmpPreferencesEvidencePacket.json","CanonicalEvidenceBundle.json"]);
      if (names.length) {
        set("found_not_declared","partially_assessed",independentlyBoundSnapshots?.length ? "Captured cookie names were compared with retained CMP name patterns. A complete missing-declaration assessment was not established by this bounded snapshot comparison." : "Captured cookie names were compared with the retained declaration sample. Page loading did not settle; this does not establish missing declarations.",["CmpPreferencesEvidencePacket.json","CanonicalEvidenceBundle.json"]);
        rows.find(row=>row.id==="found_not_declared")!.inventory={cookies:names.slice(0,100).map(name => {
          const { matchedPattern, patterns } = compareName(name);
          return { name, matchedPattern, ...beforeChoiceDetail(name, patterns), observedIn: ["before_choice"] };
        })};
      }
    }
    if (comparable && ((independentlyBoundSnapshots?.length ?? 0)>0 || snapshots?.length && cookieCaptureUsable)) {
      const before = new Set((independentlyBoundSnapshots?.length ? independentlyBoundSnapshots : snapshots!).flatMap(snapshot => snapshot.cookies.map(cookie => cookie.name)));
      const patterns = [...new Set(comparablePatterns.map(row => row.name))];
      const matched = patterns.filter(pattern => [...before].some(name => matchesCookieDeclaration(pattern, name)));
      set("declared_not_found", "observed", independentlyBoundSnapshots?.length
        ? `${matched.length} of ${patterns.length} retained CMP cookie name patterns matched the completed pre-consent cookie snapshot. This is a point-in-time comparison; page loading and later activity are separate coverage limits. Unmatched patterns do not establish a declaration defect.`
        : `${matched.length} of ${patterns.length} retained CMP cookie declaration patterns matched the pre-consent cookie capture; ${patterns.length - matched.length} were not observed in that window. Unobserved cookies may require consent or another page; this is not a declaration defect.`, ["CmpPreferencesEvidencePacket.json", "CanonicalEvidenceBundle.json"]);
    }
    // Reuse the existing comparison work for table evidence; do not run a
    // second matcher just to decorate the report.
    const cookieMatches = [...captured].map(name => {
      const comparison = compareName(name);
      const template = comparison.matchedPattern === null ? comparablePatterns.find(row => possibleCmpCookieTemplate(row.name, name))?.name : undefined;
      const expiry = acceptedCookies.some(cookie => cookie.name === name) ? observedExpiry(name) : undefined;
      return { ...comparison, ...(template ? { possibleTemplateMatch: { pattern: template, basis: "ga4_placeholder.v1" as const } } : {}), ...(expiry ? { observedExpiry: expiry } : {}) };
    });
    const missing = cookieMatches.filter(row => row.matchedPattern === null).map(row => row.name);
    if (comparable && (captured.size > 0 || unnamedCookieRefs.length > 0) && cookieCaptureUsable) {
      const possible = cookieMatches.filter(row => row.possibleTemplateMatch).length;
      set("found_not_declared", !complete || (!missing.length && unnamedCookieRefs.length) ? "partially_assessed" : missing.length ? "review" : "not_observed",
        !complete ? `${cookieMatches.length - missing.length} of ${captured.size} cookie names matched captured declarations; ${possible ? `${possible} possible template match${possible === 1 ? "" : "es"}; ` : ""}${missing.length - possible} had no match in this partial list.${omittedAfterAcceptCookieCount ? ` ${omittedAfterAcceptCookieCount} after-click cookie entries had no comparable saved name.` : ""}`
          : missing.length ? `${missing.length} observed cookie names did not match ${new Set(evidence.declarations.map(row => row.name)).size} retained CMP declaration patterns.`
          : "All captured cookie names matched the complete configured CMP declarations.", ["CmpPreferencesEvidencePacket.json", "CanonicalEvidenceBundle.json"]);
      const baselineNames = new Set((bundle.cookieEvents ?? []).map(cookie => cookie.cookieName));
      const acceptedNames = new Set(acceptedCookies.map(item => item.name));
      const row = rows.find(row => row.id === "found_not_declared")!;
      row.inventory = { cookies: cookieMatches.slice(0, 100).map(({ patterns, ...item }) => ({ ...item,
        ...(baselineNames.has(item.name) ? beforeChoiceDetail(item.name, patterns) : {}),
        observedIn: [...(baselineNames.has(item.name) ? ["before_choice" as const] : []), ...(acceptedNames.has(item.name) ? ["after_accept" as const] : [])] })) };
      row.cookieComparison = { declarationPatternCount: new Set(comparablePatterns.map(row => row.name)).size,
        observedCookieNameCount: captured.size, unmatchedNameCount: missing.length, ...(possible ? { possibleTemplateNameCount: possible } : {}), ...(omittedAfterAcceptCookieCount ? { omittedAfterAcceptCookieCount } : {}), unmatchedNames: boundedCookieNames(missing),
        allUnmatchedOnlyAfterAccept: missing.length > 0 && missing.every(name => acceptedNames.has(name) && !baselineNames.has(name)),
        declarationInventoryComplete: complete, ...(unnamedCookieRefs.length ? { unnamedCookieRefs } : {}) };
      if (unnamedCookieRefs.length) row.detail += " Unnamed cookie observations were retained separately from cookie-name matching.";
    }
  }

}

/** Basic first-layer facts have their own typed producer contract and loader
 * binding. They may fill missing checks, never overwrite a deeper assessment or
 * manufacture completeness from an optional worker outcome. */
function missingCmpAuditDetail(id: string): string {
  return id === "privacy_access"
    ? "No completed, document-bound pre-consent privacy-link accessibility inspection was retained."
    : "Evidence was not retained for this check.";
}

export function deriveCmpAuditAssessment(bundle: CanonicalEvidenceBundle, geometry?: Record<string, unknown> | null): CmpAuditAssessment | undefined {
  try {
    return deriveVerifiedCmpAuditAssessment(bundle, geometry);
  } catch (error) {
    if (!(error instanceof ZodError)) throw error;
    // Optional detail must not prevent the independently verified consent,
    // runtime, policy and action evidence from reaching one terminal result.
    const issues = error.issues.slice(0, 8).map(issue => ({ code: issue.code, path: issue.path.join(".").slice(0, 240) }));
    console.warn(JSON.stringify({ event: "cmp_audit.projection_limited", scanId: bundle.scanId, issues }));
    return cmpAuditAssessmentSchema.parse({ version: "cmp_audit_assessment.v6", scanId: bundle.scanId,
      sourceSha256: createHash("sha256").update(JSON.stringify({ policy: "cmp_optional_projection_isolation.v1", bundle, geometry, issues })).digest("hex"),
      support: { state: "unknown", provider: null, recipeVersion: null, reason: "cmp_audit_projection_invalid" },
      rows: [...cmpAuditCriterionSchema.options, "implementation", "prominence"].map(id => ({ id, status: "not_assessed", detail: missingCmpAuditDetail(id), evidenceRefs: [] })),
    });
  }
}

/** Core facts do not depend on an optional preference packet or lane outcome. */
function deriveIndependentAuditAssessment(bundle: CanonicalEvidenceBundle, geometry: Record<string, unknown> | null | undefined, captures: ReturnType<typeof retainedChoiceCaptures>): CmpAuditAssessment | undefined {
  const rows: CmpAuditAssessment["rows"] = ([...cmpAuditCriterionSchema.options, "implementation", "prominence"] as const)
    .map(id => ({ id, status: "not_assessed", detail: missingCmpAuditDetail(id), evidenceRefs: [] }));
  const set: AuditSet = (id, status, detail, evidenceRefs = []) => Object.assign(rows.find(row => row.id === id)!, { status, detail: detail.slice(0, 500), evidenceRefs });
  const expiries = applyClientFacts(bundle, set, rows, captures.filter(capture => capture.storageCompleted));
  if (expiries.length) rows.find(row => row.id === "duration")!.inventory = { expiries };
  applyChoiceActivity(bundle, set, rows, captures.filter(capture => capture.networkCompleted));
  applyActionLimitations(bundle, rows);
  applyVisualLimitations(bundle, rows, geometry);
  // Missing optional work is not a failed inspection or evidence of absence.
  if (!rows.some(row => row.evidenceRefs.length)) return undefined;
  return cmpAuditAssessmentSchema.parse({ version: "cmp_audit_assessment.v6", scanId: bundle.scanId,
    support: { state: "partial", provider: null, recipeVersion: null, reason: "independent_core_facts" }, rows,
    sourceSha256: createHash("sha256").update(JSON.stringify({ policy: "independent_cmp_core_facts.v1", scanId: bundle.scanId,
      targetUrl: bundle.url, startedAt: bundle.startedAt, runtimeEvidenceClock: bundle.runtimeEvidenceClock, completedAt: bundle.completedAt, cookies: bundle.cookieSnapshots,
      coverage: bundle.runtimeCoverage, accept: bundle.postAcceptEvidence, reject: bundle.postRefusalEvidence, rows })).digest("hex") });
}

function deriveVerifiedCmpAuditAssessment(bundle: CanonicalEvidenceBundle, geometry?: Record<string, unknown> | null): CmpAuditAssessment | undefined {
  // Validate action completion once and reuse it across both retained CMP sources.
  const captures = retainedChoiceCaptures(bundle);
  const observations = captures.filter(capture => capture.storageCompleted);
  const original = derivePreferenceAuditAssessment(bundle, geometry, observations);
  const independent = () => original ?? deriveIndependentAuditAssessment(bundle, geometry, captures);
  const parsed = cmpBasicEvidenceSchema.safeParse(bundle.cmpBasicEvidence);
  if (!parsed.success || parsed.data.scanId !== bundle.scanId || parsed.data.targetUrl !== bundle.url) return independent();
  const basic = parsed.data;
  const duration = Date.parse(bundle.completedAt) - Date.parse(bundle.startedAt);
  const consent = bundle.consentUiObservations?.at(-1);
  const retainedPrimaryDocument = consent?.documentUrl === basic.documentUrl &&
    consent.documentIdentity?.source === "cdp_loader_id" && consent.documentIdentity.token === basic.documentToken &&
    (bundle.domSnapshots ?? []).some(snapshot => snapshot.artifactId === "dom_text_pre_consent" &&
      snapshot.url === basic.documentUrl && snapshot.documentIdentity?.token === basic.documentToken &&
      consent.evidenceRefs.some(ref => ref.artifactId === snapshot.artifactId && ref.path === snapshot.path));
  // An unsuccessful, independent recovery session is diagnostic only. It must
  // not invalidate the still-canonical primary session's loader-bound facts.
  // All primary snapshots, and any recovery selected by consent, still enforce
  // the existing latest-document guard below.
  const snapshots = (bundle.domSnapshots ?? []).filter(snapshot => snapshot.consentStateAtTime === "pre_consent" && Number.isFinite(snapshot.capturedAtMs))
    .filter(snapshot => !(retainedPrimaryDocument && snapshot.artifactId === "dom_text_pre_consent_recovery" &&
      !consent!.evidenceRefs.some(ref => ref.artifactId === snapshot.artifactId && ref.path === snapshot.path)))
    .sort((left, right) => right.capturedAtMs - left.capturedAtMs);
  const latest = snapshots[0];
  if (!Number.isFinite(duration) || basic.capturedAtMs > duration || !latest || latest.capturedAtMs < 0 || latest.capturedAtMs > duration ||
    latest.url !== basic.documentUrl || latest.documentIdentity?.token !== basic.documentToken ||
    snapshots.some(snapshot => snapshot.capturedAtMs === latest.capturedAtMs && (snapshot.url !== latest.url || snapshot.documentIdentity?.token !== latest.documentIdentity?.token))) return independent();
  const assessment: CmpAuditAssessment = original ?? {
    version: "cmp_audit_assessment.v6" as const, scanId: bundle.scanId, sourceSha256: "0".repeat(64),
    support: { state: "partial" as const, provider: basic.provider, recipeVersion: basic.contractVersion, reason: "passive_first_layer_only" },
    rows: ([...cmpAuditCriterionSchema.options, "implementation", "prominence"] as const).map(id => ({ id, status: "not_assessed" as const, detail: missingCmpAuditDetail(id), evidenceRefs: [] as string[] })),
  };
  if (!assessment.support.provider) assessment.support = { ...assessment.support, state: "partial", provider: basic.provider, recipeVersion: basic.contractVersion };
  const candidates: CmpAuditAssessment["rows"] = assessment.rows.map(row => ({ id: row.id, status: "not_assessed", detail: "", evidenceRefs: [] }));
  const set: AuditSet = (id, status, detail, refs = ["CanonicalEvidenceBundle.json#cmpBasicEvidence"]) => Object.assign(candidates.find(row => row.id === id)!, {
    status, detail: detail.slice(0, 500), evidenceRefs: refs.map(ref => ref === "CmpPreferencesEvidencePacket.json" ? "CanonicalEvidenceBundle.json#cmpBasicEvidence" : ref),
  });
  const basicControlsUsable=!basic.captureProgress || basic.captureProgress.controlsAtMs!==undefined;
  const basicDeclarationsUsable=!basic.captureProgress || basic.captureProgress.declarationsAtMs!==undefined;
  const basicPrivacyUsable=!basic.captureProgress || basic.captureProgress.privacyLinksAtMs!==undefined;
  applyInventoryFacts(bundle, { ...basic, controlInventoryComplete: false, declarationInventoryComplete: false },
    {controlsUsable:basicControlsUsable,declarationsUsable:basicDeclarationsUsable,privacyUsable:basicPrivacyUsable,usable:false}, candidates,set,observations,
    { url: basic.documentUrl, token: basic.documentToken, ref: "CanonicalEvidenceBundle.json#cmpBasicEvidence" });
  describePassivePrivacyLink(bundle, basic, candidates.find(row => row.id === "privacy_access")!);
  applyCategoryEvidence(candidates, set, basic, { controlsUsable: basicControlsUsable, declarationsUsable: basicDeclarationsUsable },
    basic.documentUrl, "cmpBasicEvidence", "before_choice");
  const basicExpiries = applyClientFacts(bundle, set, candidates, observations, configuredCookieNames(basic.provider, basic.configuredConsentCookies));
  if (basicExpiries.length) candidates.find(row => row.id === "duration")!.inventory = { expiries: basicExpiries };
  if (basicDeclarationsUsable && basic.serviceNames.length) {
    const services = [...new Set(basic.serviceNames)].map(name => ({ name, source: "cmp_api_inventory" as const,
      ...(basic.sdkServiceInventory ? {sourceRef: `didomi_required_vendors.v1/record:${basic.sdkServiceInventory.records.findIndex(record => record.name === name)}`} : {}) })) as NonNullable<NonNullable<CmpAuditAssessment["rows"][number]["inventory"]>["services"]>;
    for (const service of candidates.find(row => row.id === "services")!.inventory?.services ?? [])
      if (!services.some(row => row.name === service.name) && services.length < 100) services.push(service);
    set("services", "observed", basic.sdkServiceInventory
      ? `${services.length} services explicitly named in the CMP's already-loaded configuration. This bounded sample does not establish visible disclosure, service controls or complete inventory coverage.`
      : `${services.length} services identified in the inspected CMP.${basic.serviceDisclosures?.length ? " Includes its explicit partner disclosure; the full inventory was not inspected." : ""} Individual service controls were not tested.`);
    const row = candidates.find(row => row.id === "services")!;
    row.inventory = { ...row.inventory, services };
  }
  for (const row of candidates) {
    // A completed typed link inspection can explain an unresolved check,
    // including a registered CMP-scoped read without the public-page marker.
    // It cannot turn a hit-test miss into absence, a gap or a score effect, and
    // must not replace another lane's already-retained inspection diagnostic.
    const passiveLinkDiagnostic=row.id==="privacy_access" && row.status==="not_assessed" && basicPrivacyUsable &&
      basic.captureProgress?.privacyLinksAtMs!==undefined &&
      basic.privacyLinks.every(link=>link.access!==undefined);
    if (["not_assessed", "incomplete"].includes(row.status) && !passiveLinkDiagnostic) continue;
    const previous = assessment.rows.find(item => item.id === row.id)!;
    if (["not_assessed", "incomplete"].includes(previous.status) && (!passiveLinkDiagnostic || previous.evidenceRefs.length === 0)) {
      Object.assign(previous, row, { limitation: undefined });
    } else if (row.id === "categories" && row.inventory?.categoryEvidence) {
      const categoryEvidence = [...(previous.inventory?.categoryEvidence ?? []), ...row.inventory.categoryEvidence];
      if ((row.status === "observed" && !previous.inventory?.privacyChoices) || previous.status === "not_observed") {
        Object.assign(previous, row, { limitation: undefined });
      }
      previous.inventory = { ...previous.inventory, categoryEvidence };
      previous.evidenceRefs = [...new Set([...previous.evidenceRefs, ...categoryEvidence.map(capture => capture.sourceRef)])];
    }
  }
  if (!original) {
    const assign: AuditSet = (id, status, detail, evidenceRefs = []) => Object.assign(assessment.rows.find(row => row.id === id)!, { status, detail, evidenceRefs });
    const expiries = applyClientFacts(bundle, assign, assessment.rows, observations, configuredCookieNames(basic.provider, basic.configuredConsentCookies));
    if (expiries.length) assessment.rows.find(row => row.id === "duration")!.inventory = { expiries };
    applyChoiceActivity(bundle, assign, assessment.rows, observations.filter(capture => capture.networkCompleted)); applyActionLimitations(bundle, assessment.rows); applyVisualLimitations(bundle, assessment.rows, geometry);
  }
  const services = assessment.rows.find(row => row.id === "services")!;
  if (!services.serviceComparison &&
    (!services.inventory?.services?.length || services.evidenceRefs.includes("CanonicalEvidenceBundle.json#cmpBasicEvidence"))) {
    const comparison = projectCmpServiceComparison(bundle, services, {
      page: basic.documentUrl, cmp: basic.provider, packet: "cmpBasicEvidence", names: basic.serviceNames, controls: basic.controls,
    });
    if (comparison) services.serviceComparison = comparison;
  }
  assessment.sourceSha256 = createHash("sha256").update(JSON.stringify({ policy: "independent_cmp_basic_facts.v12-privacy-diagnostics", originalSourceSha256: original?.sourceSha256, basic, rows: assessment.rows })).digest("hex");
  return cmpAuditAssessmentSchema.parse(assessment);
}
