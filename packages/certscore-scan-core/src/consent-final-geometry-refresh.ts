import {mkdtemp, writeFile} from "node:fs/promises";
import {renameSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {hasUnresolvedConsentDecision, UNRESOLVED_CONSENT_DECISION, verifyConsentControlInspection, type ConsentCaptureDiagnostic, type ConsentUiObservation, type ScreenshotArtifact} from "@certscore/contracts";
import {hasMatchingOsanoControlEvidence, osanoPairControls, verifiedInteractiveOsanoPair} from "./consent-geometry-inventory-coverage.js";
import type {ConsentControlGeometryArtifact} from "./consent-control-geometry";
import type {ConsentGeometryAccessDiagnostic, ConsentGeometryEgressDiagnostic} from "./consent-geometry-access";
import {sameDocumentCaptureBinding, type DocumentCaptureBinding} from "./document-bound-capture";
import {reconcileConsentGeometryInventoryCoverage} from "./consent-geometry-inventory-coverage";
import {CONSENT_GEOMETRY_FRAME_LIMIT, DRUPAL_OVERFLOW_FRAME_LIMIT, drupalOverflowObservationMatches,
  hasVerifiedDrupalOverflowGeometry} from "./drupal-consent-overflow-geometry.js";

export const FINAL_CONSENT_GEOMETRY_REFRESH_POLICY = "final_consent_geometry_refresh.v3";
export const FINAL_CONSENT_GEOMETRY_REFRESH_MS = 1500;
export const FINAL_CONSENT_GEOMETRY_READ_MS = 1100;
const CLEANUP_RESERVE_MS = 250;
const MIN_EXACT_CONTROL_REFRESH_READ_MS = 400;
const DOCUMENT_LOAD_WAIT_MS = 650;
const OSANO_PAIRED_DOCUMENT_LOAD_WAIT_MS = 8_000;

type State = DocumentCaptureBinding & {frameRevision: number; frames: readonly unknown[]};
export type PreparedConsentGeometry = {commitIfCurrent: (current: () => boolean) => string | undefined; dispose: () => void};
export type FinalConsentGeometryRefreshResult = {
  policyVersion: typeof FINAL_CONSENT_GEOMETRY_REFRESH_POLICY;
  attempted: boolean;
  outcome: "retained" | "already_considered" | "ineligible" | "budget_unavailable" | "cancelled" | "timed_out" | "invalid_capture" | "no_positive_control" | "document_changed" | "retention_failed";
  elapsedMs: number;
  eligibilityBlocker?: EligibilityBlocker;
  captureDetail?: string;
  limitedPositiveOnly?: true;
  geometry?: ConsentControlGeometryArtifact;
  inventory?: ConsentUiObservation;
  artifactPath?: string;
};

/** A private temporary file is never inside the uploaded artifact tree. The
 * asynchronous write cannot replace canonical evidence after a timeout. Only
 * a guarded synchronous atomic rename commits it; EXDEV fails closed. */
export async function prepareFinalConsentGeometryArtifact(target: string, geometry: ConsentControlGeometryArtifact, reusedContext?: {
  access: ConsentGeometryAccessDiagnostic;
  egress: ConsentGeometryEgressDiagnostic;
  domObservedAtMs: number;
  previousGeometryCapturedAt: string;
  accessSource?: "fresh_same_loader_geometry_access";
}): Promise<PreparedConsentGeometry> {
  const directory = await mkdtemp(join(tmpdir(), "certscore-consent-refresh-"));
  const temporary = join(directory, "geometry.json");
  const dispose = () => {try {rmSync(directory, {recursive: true, force: true});} catch { /* Private temporary cleanup is best effort. */ }};
  try {await writeFile(temporary, JSON.stringify({...geometry,
    ...(reusedContext ? {access: reusedContext.access, egress: reusedContext.egress,
      refresh: {policyVersion: FINAL_CONSENT_GEOMETRY_REFRESH_POLICY, accessSource: reusedContext.accessSource ?? "previous_same_loader_geometry_access", domSource: "retained_same_loader_dom_inventory",
        domObservedAtMs: reusedContext.domObservedAtMs, previousGeometryCapturedAt: reusedContext.previousGeometryCapturedAt}} : {}),
    artifactOnly: true, productionFindingIntegration: false}, null, 2) + "\n");}
  catch (error) {dispose(); throw error;}
  return {dispose, commitIfCurrent(current) {
    if (!current()) return undefined;
    renameSync(temporary, target);
    return target;
  }};
}

function sameState(a: State, b: State) {
  return sameDocumentCaptureBinding(a, b) && a.frameRevision === b.frameRevision &&
    a.frames.length === b.frames.length && a.frames.every(frame => b.frames.includes(frame));
}

/** Scheduling only: old evidence never becomes complete here. A successful
 * fresh read must independently prove a complete, stable inventory of every
 * current frame. Semantic uncertainty remains in the canonical finalizer. */
type EligibilityBlocker = NonNullable<ConsentCaptureDiagnostic["eligibilityBlocker"]>;
type RefreshInput = {observation: ConsentUiObservation; geometry?: ConsentControlGeometryArtifact; scanStartedAtMs: number};
type Eligibility = {reason: "stale_geometry" | "limited_geometry" | "stale_drupal_overflow_geometry"} | {blocker: EligibilityBlocker};

function hasSettledExactNativeControl(o: ConsentUiObservation, g: ConsentControlGeometryArtifact): boolean {
  return o.documentReadyState === "complete" && o.captureStatus === "observed" &&
    o.basis.includes("settled_control_inventory_completed") && g.candidates.some(candidate =>
      candidate.layer === "first_layer" && candidate.decisionStatus === "confirmed_visible" &&
      candidate.frameContext.frameKind === "main_frame" && candidate.frameContext.frameUrl === o.documentUrl &&
      candidate.consentContextConfirmed && candidate.tagName === "button" && candidate.selectorHint &&
      ((candidate.actionType === "accept_all" && candidate.exactNativeAcceptSelectorVerified === true) ||
       (candidate.actionType === "reject_all" && candidate.exactNativeRejectSelectorVerified === true)) &&
      o.controls.some(control => control.visible && control.tagName === "button" &&
        control.actionType === candidate.actionType && control.selectorHint === candidate.selectorHint &&
        control.label === (candidate.ariaLabel ?? candidate.label)));
}

function canRefreshOsanoControls(o: ConsentUiObservation, g: ConsentControlGeometryArtifact): boolean {
  const inspection = g.controlInspection;
  return inspection?.structuralCoverage === "limited" && inspection.captureCoverage.capturedFrameCount > 0 &&
    (hasMatchingOsanoControlEvidence(o, g, "accept_all") || hasMatchingOsanoControlEvidence(o, g, "reject_all"));
}

/** An unavailable browser read can schedule one fresh access/geometry pair.
 * HTTP status and old partial geometry cannot supply access or action proof. */
export function canRefreshIncompleteFrameAccess(access: ConsentGeometryAccessDiagnostic | undefined,
  geometry: ConsentControlGeometryArtifact | undefined): boolean {
  if (!geometry) return false;
  const coverage = geometry.controlInspection?.captureCoverage;
  return access?.status === "unknown" && access.reasonCodes.length === 1 &&
    access.reasonCodes[0] === "main_document_access_read_unavailable" &&
    access.httpStatus !== undefined && access.httpStatus >= 200 && access.httpStatus < 300 &&
    !!coverage && coverage.mainFrameAvailable && !coverage.inventoryTruncated &&
    coverage.frameCount <= CONSENT_GEOMETRY_FRAME_LIMIT && coverage.capturedFrameCount > 0 &&
    coverage.capturedFrameCount < coverage.frameCount && geometry.candidates.some(c =>
      c.frameContext.frameKind === "main_frame" && c.frameContext.frameUrl === geometry.pageUrl &&
      c.layer === "first_layer" && c.decisionStatus === "confirmed_visible" && c.consentContextConfirmed &&
      c.tagName === "button" && ((c.actionType === "accept_all" && c.exactNativeAcceptSelectorVerified) ||
        (c.actionType === "reject_all" && c.exactNativeRejectSelectorVerified)));
}

export function finalConsentGeometryRefreshReason(input: RefreshInput) {
  const eligibility = evaluateFinalConsentGeometryEligibility(input);
  return "reason" in eligibility ? eligibility.reason : null;
}

export function evaluateFinalConsentGeometryEligibility(input: RefreshInput): Eligibility {
  const {observation: o, geometry: g} = input;
  if (!g) return {blocker: "geometry_missing"};
  if (o.boundedSameSessionRecoveryOutcome !== undefined || o.basis.some(b =>
    b.startsWith("recovery:bounded_same_session_consent_packet_") || b === "recovery:bounded_same_session_inventory_completed"))
    return {blocker: "recovery_already_used"};
  if (o.layerInspected !== "first_layer") return {blocker: "first_layer_not_inspected"};
  if (!sameDocumentCaptureBinding({url: o.documentUrl ?? "", documentIdentity: o.documentIdentity},
    {url: g.pageUrl, documentIdentity: g.documentIdentity})) return {blocker: "geometry_document_mismatch"};
  if (o.captureStatus === "incomplete") return {blocker: "inventory_incomplete"};
  if (!["interactive", "complete"].includes(o.documentReadyState ?? "")) return {blocker: "inventory_document_not_ready"};
  if (!o.captureDiagnostics?.completedChannels.includes("dom_inventory")) return {blocker: "dom_inventory_unavailable"};
  if (o.captureDiagnostics.timedOutChannels.length || o.captureDiagnostics.failedChannels.length)
    return {blocker: "inventory_channels_failed"};
  if ((o.inventoryDiagnostics?.blockingInaccessibleFrameCount ?? 0) > 0) return {blocker: "blocking_frame_inaccessible"};
  const inspection = verifyConsentControlInspection(g.controlInspection, g.candidates);
  if (!inspection) return {blocker: "geometry_inspection_unverified"};
  const c = inspection.captureCoverage;
  if (c.frameCount > CONSENT_GEOMETRY_FRAME_LIMIT) {
    const capturedAt = Date.parse(g.capturedAt);
    return c.frameCount <= DRUPAL_OVERFLOW_FRAME_LIMIT && c.mainFrameAvailable && !c.inventoryTruncated &&
      c.documentReadyState !== "loading" && c.capturedFrameCount > 0 &&
      capturedAt >= input.scanStartedAtMs && capturedAt < input.scanStartedAtMs + o.observedAtMs &&
      (drupalOverflowObservationMatches(o, g) || drupalOverflowObservationMatches(o, g, "reject"))
      ? {reason: "stale_drupal_overflow_geometry"} : {blocker: "geometry_frame_cap_exceeded"};
  }
  if (c.inventoryTruncated || !c.mainFrameAvailable || c.frameCount < 1 ||
      c.capturedFrameCount > c.frameCount || c.documentReadyState === "loading")
    return {blocker: "geometry_coverage_incomplete"};
  // A later settled DOM read can still name the native button seen while the
  // document was interactive. Only schedule a fresh read within the existing
  // allowance. The old geometry cannot authorize a dispatch.
  const settledExactControl = c.frameCount > 1 && c.capturedFrameCount === c.frameCount &&
    hasSettledExactNativeControl(o, g);
  const readinessOnlyPartial = o.inventoryOutcome === "partial" && inspection.structuralCoverage === "limited" &&
    c.documentReadyState === "interactive" && c.documentAndFramesStable && ((c.frameCount === 1 && c.capturedFrameCount === 1) || settledExactControl);
  const semanticOnlyPartial = o.inventoryOutcome === "partial" && o.documentReadyState === "complete" &&
    inspection.structuralCoverage === "complete" && o.basis.includes("inventory:bounded_semantic_partial_channels") &&
    hasUnresolvedConsentDecision(g);
  // A settled DOM inventory can retain semantic uncertainty while an interactive
  // multi-frame geometry checkpoint is structurally limited. It may schedule the
  // same single read; neither its partial state nor its unresolved controls are
  // repaired by eligibility. Retention still requires fresh, complete frame proof.
  const multiFrameSemanticPartial = o.inventoryOutcome === "partial" && o.documentReadyState === "interactive" &&
    o.basis.includes("settled_control_inventory_completed") && o.basis.includes(UNRESOLVED_CONSENT_DECISION) &&
    inspection.structuralCoverage === "limited" && c.documentReadyState === "interactive" &&
    c.frameCount > 1 && c.capturedFrameCount > 0 && hasUnresolvedConsentDecision(g);
  if (!["complete_empty", "complete_with_controls"].includes(o.inventoryOutcome ?? "") &&
      !readinessOnlyPartial && !semanticOnlyPartial && !multiFrameSemanticPartial &&
      !(o.inventoryOutcome === "partial" && canRefreshOsanoControls(o, g)))
    return {blocker: "inventory_outcome_unsupported"};
  const capturedAt = Date.parse(g.capturedAt);
  if (!Number.isFinite(capturedAt) || capturedAt < input.scanStartedAtMs) return {blocker: "geometry_timestamp_invalid"};
  if (reconcileConsentGeometryInventoryCoverage(input) !== o) return {reason: "stale_geometry"};
  return inspection.structuralCoverage === "limited" &&
    (c.documentReadyState === "interactive" || !c.documentAndFramesStable || c.capturedFrameCount < c.frameCount)
    ? {reason: "limited_geometry"} : {blocker: "geometry_current"};
}

async function beforeDeadline<T>(operation: Promise<T>, deadline: number, now: () => number, signal?: AbortSignal): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: (() => void) | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      abort = () => reject(new Error("cancelled"));
      if (signal?.aborted) return abort();
      signal?.addEventListener("abort", abort, {once: true});
      timer = setTimeout(() => reject(new Error("timed_out")), Math.max(0, deadline - now()));
    })]);
  } finally {
    if (timer) clearTimeout(timer);
    if (abort) signal?.removeEventListener("abort", abort);
  }
}

/** One invocation-local refresh. Exact CookieScript or Osano controls captured
 * before load may use part of the existing geometry allowance for readiness.
 * Only a fresh complete geometry read can repair an interactive source. */
export function createFinalConsentGeometryRefresh(dependencies: {
  scanStartedAtMs: number;
  moduleDeadlineAtMs: number;
  signal?: AbortSignal;
  now?: () => number;
  readState: () => State;
  allowLimitedPositiveRefresh?: boolean;
  waitForDocumentComplete?: (timeoutMs: number) => Promise<unknown>;
  waitForOsanoFramesToSettle?: (timeoutMs: number) => Promise<boolean>;
  readFreshInventory?: (timeoutMs: number) => Promise<ConsentUiObservation>;
  capture: (options: {timeoutMs: number; screenshotArtifactRef: string; documentIdentity: NonNullable<State["documentIdentity"]>;
    verifyDrupalOverflow?: true}) => Promise<ConsentControlGeometryArtifact>;
  readFreshAccess?: (timeoutMs: number) => Promise<ConsentGeometryAccessDiagnostic>;
  prepare: (geometry: ConsentControlGeometryArtifact, freshAccess?: ConsentGeometryAccessDiagnostic, inventory?: ConsentUiObservation) => Promise<PreparedConsentGeometry>;
}) {
  let considered = false;
  const now = dependencies.now ?? Date.now;
  return async (input: {observation: ConsentUiObservation; geometry?: ConsentControlGeometryArtifact; screenshot?: ScreenshotArtifact}): Promise<FinalConsentGeometryRefreshResult> => {
    const started = now();
    let captureDetail: string | undefined;
    let returned: FinalConsentGeometryRefreshResult | undefined;
    const result = (outcome: FinalConsentGeometryRefreshResult["outcome"], attempted = false): FinalConsentGeometryRefreshResult =>
      (returned = {policyVersion: FINAL_CONSENT_GEOMETRY_REFRESH_POLICY, attempted, outcome, ...(outcome === "invalid_capture" && captureDetail ? {captureDetail} : {}), elapsedMs: Math.max(0, now() - started)});
    if (considered) return result("already_considered");
    considered = true;
    if (dependencies.signal?.aborted) return result("cancelled");
    const o = input.observation, image = input.screenshot;
    const ineligible = (eligibilityBlocker: EligibilityBlocker): FinalConsentGeometryRefreshResult =>
      ({...result("ineligible"), eligibilityBlocker});
    const eligibility = evaluateFinalConsentGeometryEligibility({...input, scanStartedAtMs: dependencies.scanStartedAtMs});
    const drupalOverflowRefresh = "reason" in eligibility && eligibility.reason === "stale_drupal_overflow_geometry";
    const priorGeometry = input.geometry;
    const priorCoverage = priorGeometry?.controlInspection?.captureCoverage;
    const limitedPositiveOnly = dependencies.allowLimitedPositiveRefresh === true &&
      "blocker" in eligibility && eligibility.blocker === "geometry_frame_cap_exceeded" &&
      priorCoverage?.capturedFrameCount === 12 && priorCoverage.mainFrameAvailable &&
      priorCoverage.documentReadyState === "complete" && !priorCoverage.inventoryTruncated &&
      o.documentReadyState === "complete" && o.controls.length === 0 &&
      priorGeometry?.candidates.every(candidate => candidate.decisionStatus !== "confirmed_visible") === true &&
      reconcileConsentGeometryInventoryCoverage({...input, scanStartedAtMs: dependencies.scanStartedAtMs}) !== o;
    if ("blocker" in eligibility && !limitedPositiveOnly) return ineligible(eligibility.blocker);
    if (!priorGeometry) return ineligible("geometry_missing");
    const snapshot = dependencies.readState();
    const copyState = (value: State): State => ({...value,
      documentIdentity: value.documentIdentity ? {...value.documentIdentity} : undefined, frames: [...value.frames]});
    const state = copyState(snapshot);
    const observedBinding = {url: o.documentUrl ?? "", documentIdentity: o.documentIdentity};
    if (!image || !image.path) return ineligible("screenshot_missing");
    if (image.consentStateAtTime !== "pre_consent" || image.retentionStatus === "withheld" ||
        image.displayStatus === "withheld" || !["primary_full_page", "primary_viewport_fallback"].includes(image.captureMethod ?? ""))
      return ineligible("screenshot_unusable");
    if (!Number.isFinite(image.capturedAtMs) || image.capturedAtMs < 0 || image.capturedAtMs > now() - dependencies.scanStartedAtMs)
      return ineligible("screenshot_timestamp_invalid");
    if (!sameDocumentCaptureBinding(state, observedBinding)) return ineligible("live_document_mismatch");
    if (!sameDocumentCaptureBinding(state, {url: image.url, documentIdentity: image.documentIdentity}))
      return ineligible("screenshot_document_mismatch");
    if (!/^https?:\/\//.test(state.url) || state.documentIdentity?.source !== "cdp_loader_id")
      return ineligible("live_document_unsupported");
    if (!Number.isFinite(o.observedAtMs) || o.observedAtMs < 0 || o.observedAtMs > started - dependencies.scanStartedAtMs ||
        Date.parse(priorGeometry.capturedAt) > started) return ineligible("checkpoint_timestamp_invalid");
    if (state.frames.length === 0) return ineligible("live_frames_missing");
    if (limitedPositiveOnly && image.capturedAtMs < o.observedAtMs) return ineligible("screenshot_timestamp_invalid");
    if (state.frames.length > CONSENT_GEOMETRY_FRAME_LIMIT && !limitedPositiveOnly &&
        !(drupalOverflowRefresh && state.frames.length <= DRUPAL_OVERFLOW_FRAME_LIMIT)) return ineligible("live_frame_cap_exceeded");
    const remaining = dependencies.moduleDeadlineAtMs - started;
    const osanoRefresh = !drupalOverflowRefresh && !limitedPositiveOnly &&
      canRefreshOsanoControls(o, priorGeometry);
    const inventoryReserveMs = osanoRefresh && dependencies.readFreshInventory ? 100 : 0;
    const minimumReadMs = MIN_EXACT_CONTROL_REFRESH_READ_MS + inventoryReserveMs;
    const shortExactRefresh = !drupalOverflowRefresh && !limitedPositiveOnly &&
      remaining >= minimumReadMs + CLEANUP_RESERVE_MS &&
      (hasSettledExactNativeControl(o, priorGeometry) || osanoRefresh);
    if (remaining < FINAL_CONSENT_GEOMETRY_REFRESH_MS && !shortExactRefresh) return result("budget_unavailable");
    // Reserve a bounded readiness window for a verified pair. Frame changes are
    // allowed during the wait and invalidate the packet once the fresh read starts.
    const osanoFrameChurn = osanoRefresh && priorCoverage?.documentAndFramesStable === false;
    const waitForOsanoPair = osanoRefresh &&
      (priorCoverage?.documentReadyState === "interactive" || osanoFrameChurn) &&
      hasMatchingOsanoControlEvidence(o, priorGeometry, "accept_all") && hasMatchingOsanoControlEvidence(o, priorGeometry, "reject_all");
    const refreshWindowMs = waitForOsanoPair
      ? OSANO_PAIRED_DOCUMENT_LOAD_WAIT_MS + FINAL_CONSENT_GEOMETRY_READ_MS + CLEANUP_RESERVE_MS
      : FINAL_CONSENT_GEOMETRY_REFRESH_MS;
    const deadline = Math.min(dependencies.moduleDeadlineAtMs, started + refreshWindowMs);
    const commitDeadline = deadline - CLEANUP_RESERVE_MS;
    let captureState = state;
    const current = () => !dependencies.signal?.aborted && now() < commitDeadline && sameState(captureState, dependencies.readState());
    let prepared: PreparedConsentGeometry | undefined;
    try {
      let readDeadline = Math.min(started + FINAL_CONSENT_GEOMETRY_READ_MS, commitDeadline);
      const cookieScriptRefresh = priorGeometry.cmp.detections?.some(cmp => cmp.canonicalName === "CookieScript") &&
        priorGeometry.candidates.some(candidate => candidate.layer === "first_layer" &&
          candidate.decisionStatus === "confirmed_visible" && candidate.frameContext.frameKind === "main_frame" &&
          candidate.frameContext.frameUrl === state.url &&
          ((candidate.actionType === "accept_all" && candidate.exactCookieScriptAcceptVerified) ||
           (candidate.actionType === "reject_all" && candidate.exactCookieScriptRejectVerified)));
      const waitForLoad = dependencies.waitForDocumentComplete && priorCoverage?.documentReadyState === "interactive" &&
        (osanoRefresh || (cookieScriptRefresh && priorCoverage.documentAndFramesStable &&
          priorCoverage.frameCount === priorCoverage.capturedFrameCount));
      if (waitForLoad || (osanoFrameChurn && dependencies.waitForOsanoFramesToSettle)) {
        const waitDeadline = waitForOsanoPair
          ? Math.min(started + OSANO_PAIRED_DOCUMENT_LOAD_WAIT_MS, commitDeadline - minimumReadMs)
          : Math.min(started + DOCUMENT_LOAD_WAIT_MS, readDeadline - minimumReadMs);
        if (waitForLoad && waitDeadline > now()) await beforeDeadline(
          dependencies.waitForDocumentComplete!(waitDeadline - now()),
          waitDeadline, now, dependencies.signal,
        ).catch(() => undefined);
        if (osanoFrameChurn && dependencies.waitForOsanoFramesToSettle && waitDeadline > now()) {
          const settled = await beforeDeadline(dependencies.waitForOsanoFramesToSettle(waitDeadline - now()),
            waitDeadline, now, dependencies.signal).catch(() => false);
          if (!settled) return result(dependencies.signal?.aborted ? "cancelled" : "timed_out", true);
        }
        const readyState = copyState(dependencies.readState());
        if (osanoRefresh && sameDocumentCaptureBinding(state, readyState) &&
            readyState.frames.length > 0 && readyState.frames.length <= CONSENT_GEOMETRY_FRAME_LIMIT) captureState = readyState;
        if (!current()) return result(dependencies.signal?.aborted ? "cancelled" :
          now() >= commitDeadline ? "timed_out" : "document_changed", true);
        if (waitForOsanoPair) readDeadline = Math.min(now() + FINAL_CONSENT_GEOMETRY_READ_MS, commitDeadline);
      }
      let inventory: ConsentUiObservation | undefined;
      if (osanoRefresh && dependencies.readFreshInventory) {
        for (let attempt = 0; attempt < 2; attempt++) {
          const inventoryBudget = Math.min(450, readDeadline - now() - MIN_EXACT_CONTROL_REFRESH_READ_MS);
          if (inventoryBudget < 100) return result("budget_unavailable", true);
          inventory = await beforeDeadline(dependencies.readFreshInventory(inventoryBudget),
            readDeadline - MIN_EXACT_CONTROL_REFRESH_READ_MS, now, dependencies.signal);
          if (current()) break;
          const nextState = copyState(dependencies.readState());
          if (attempt > 0 || dependencies.signal?.aborted || now() >= commitDeadline ||
              !sameDocumentCaptureBinding(state, nextState) ||
              nextState.frames.length === 0 || nextState.frames.length > CONSENT_GEOMETRY_FRAME_LIMIT) {
            return result(dependencies.signal?.aborted ? "cancelled" :
              now() >= commitDeadline ? "timed_out" : "document_changed", true);
          }
          // Frame churn invalidates the first inventory. Read the replacement
          // frame set from scratch under the same loader and original deadline.
          captureState = nextState;
        }
        if (!inventory) return result("invalid_capture", true);
        captureDetail = `inventory state=${inventory.documentReadyState} status=${inventory.captureStatus} layer=${inventory.layerInspected} channels=${inventory.captureDiagnostics?.completedChannels.join(",")}`;
        if (!sameDocumentCaptureBinding(captureState, {url: inventory.documentUrl ?? "", documentIdentity: inventory.documentIdentity}) ||
            (inventory.documentReadyState !== "complete" && !(waitForOsanoPair && inventory.documentReadyState === "interactive")) || inventory.layerInspected !== "first_layer" ||
            !inventory.captureDiagnostics?.completedChannels.includes("dom_inventory") ||
            inventory.captureDiagnostics.timedOutChannels.length || inventory.captureDiagnostics.failedChannels.length ||
            (inventory.inventoryDiagnostics?.blockingInaccessibleFrameCount ?? 0) > 0 ||
            !Number.isFinite(inventory.observedAtMs) || inventory.observedAtMs < started - dependencies.scanStartedAtMs ||
            inventory.observedAtMs > now() - dependencies.scanStartedAtMs) return result("invalid_capture", true);
      }
      const readBudget = readDeadline - now();
      if (readBudget <= 0) return result("timed_out", true);
      const [geometry, freshAccess] = await beforeDeadline(Promise.all([dependencies.capture({timeoutMs: readBudget,
        screenshotArtifactRef: image.path, documentIdentity: captureState.documentIdentity!,
        ...(drupalOverflowRefresh ? {verifyDrupalOverflow:true} : {})}), dependencies.readFreshAccess?.(readBudget)]),
      readDeadline, now, dependencies.signal);
      if (now() >= readDeadline) return result("timed_out", true);
      if (!current()) return result(dependencies.signal?.aborted ? "cancelled" : now() >= commitDeadline ? "timed_out" : "document_changed", true);
      const capturedAt = Date.parse(geometry.capturedAt);
      const inspection = verifyConsentControlInspection(geometry.controlInspection, geometry.candidates);
      if (!sameDocumentCaptureBinding(state, {url: geometry.pageUrl, documentIdentity: geometry.documentIdentity}) ||
        !Number.isFinite(capturedAt) || capturedAt < started || capturedAt > now() ||
        capturedAt < dependencies.scanStartedAtMs + (inventory ?? o).observedAtMs ||
        geometry.screenshotArtifactRef !== image.path || geometry.summary.confidence <= 0 ||
        geometry.viewport.width <= 0 || geometry.viewport.height <= 0 || !inspection ||
        inspection.captureCoverage.frameCount !== captureState.frames.length) return result("invalid_capture", true);
      if (osanoRefresh && inspection) {
        const c = inspection.captureCoverage;
        captureDetail = `geometry state=${c.documentReadyState} stable=${c.documentAndFramesStable} frames=${c.capturedFrameCount}/${c.frameCount} priorPair=${!!osanoPairControls(o, priorGeometry)} freshPair=${!!inventory && !!osanoPairControls(inventory, geometry)}`;
      }
      let interactivePair = false;
      if (waitForOsanoPair && inventory && inspection.structuralCoverage === "limited" && !dependencies.readFreshAccess) {
        const controls = osanoPairControls(o, priorGeometry);
        if (controls) {
          geometry.osanoInteractivePair = {version: "osano_interactive_pair.v1", controls,
            previousCapturedAt: priorGeometry.capturedAt, documentToken: captureState.documentIdentity!.token,
            inventoryObservedAtMs: inventory.observedAtMs};
          interactivePair = verifiedInteractiveOsanoPair(inventory, geometry, dependencies.scanStartedAtMs, now());
          if (!interactivePair) delete geometry.osanoInteractivePair;
        }
      }
      if (limitedPositiveOnly) {
        const coverage = inspection.captureCoverage;
        if (inspection.structuralCoverage !== "limited" || coverage.frameCount <= 12 ||
            coverage.capturedFrameCount !== 12 || coverage.documentReadyState !== "complete" ||
            !coverage.mainFrameAvailable || coverage.inventoryTruncated) return result("invalid_capture", true);
        if (!geometry.summary.firstLayerAccept && !geometry.summary.firstLayerReject && !geometry.summary.firstLayerOptions)
          return result("no_positive_control", true);
      } else if (inspection.structuralCoverage !== "complete" && !interactivePair &&
          !(drupalOverflowRefresh && (["accept", "reject"] as const).some(action =>
            hasVerifiedDrupalOverflowGeometry(geometry, action) && drupalOverflowObservationMatches(o, geometry, action)))) {
        return result("invalid_capture", true);
      }
      if (osanoRefresh && !hasMatchingOsanoControlEvidence(inventory ?? o, geometry, "accept_all") &&
          !hasMatchingOsanoControlEvidence(inventory ?? o, geometry, "reject_all")) return result("invalid_capture", true);
      if (dependencies.readFreshAccess && (freshAccess?.status !== "loaded" || freshAccess.reasonCodes.length ||
          inspection.structuralCoverage !== "complete")) return result("invalid_capture", true);
      const staging = dependencies.prepare(geometry, freshAccess, inventory);
      // A stage finishing after the caller exits may only clean up its private file.
      void staging.then(value => {if (!current()) value.dispose();}, () => undefined);
      prepared = await beforeDeadline(staging, commitDeadline, now, dependencies.signal);
      if (!current()) return result(dependencies.signal?.aborted ? "cancelled" : now() >= commitDeadline ? "timed_out" : "document_changed", true);
      const artifactPath = prepared.commitIfCurrent(current);
      if (!artifactPath) return result("retention_failed", true);
      const retained = result("retained", true);
      if (limitedPositiveOnly || interactivePair || drupalOverflowRefresh && inspection.structuralCoverage === "limited") retained.limitedPositiveOnly = true;
      retained.geometry = geometry;
      if (inventory) retained.inventory = inventory;
      retained.artifactPath = artifactPath;
      return retained;
    } catch (error) {
      return result(dependencies.signal?.aborted ? "cancelled" : error instanceof Error && error.message === "timed_out" ? "timed_out" : "retention_failed", true);
    } finally {
      prepared?.dispose();
      if (returned) returned.elapsedMs = Math.max(0, now() - started);
    }
  };
}
