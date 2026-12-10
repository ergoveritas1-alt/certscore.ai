import { COOKIE_SCRIPT_ACCEPT_ROLE_SELECTOR, COOKIE_SCRIPT_ACCEPT_IDS, COOKIE_SCRIPT_REJECT_ROLE_SELECTOR, COOKIE_SCRIPT_REJECT_IDS } from "./cookiescript-reject-selector.js";
import { exactNativeConsentButtonSelector, exactAcceptSelectorCaptureEnabled, exactRejectSelectorCaptureEnabled } from "./exact-native-consent-button-selector.js";
import type { Frame, Page } from "playwright";
import { AEM_LEGAL_FOOTER_LINK_SELECTOR } from "./consent-footer-opt-out.js";
import { CONSENT_GEOMETRY_FRAME_LIMIT, DRUPAL_ACCEPT_BANNER_SELECTOR, DRUPAL_OVERFLOW_FRAME_LIMIT,
  type DrupalOverflowGeometry } from "./drupal-consent-overflow-geometry.js";
import {
  classifyConsentControlLabel,
  classifyConsentInspectionRole,
  isInitialNecessaryOnlySelection,
  isInitialSelectionSubmit,
  isOneTrustConsentBannerWrapper,
  EXPLICIT_SALE_SHARING_LAUNCHER_LABEL,
  type StandaloneSaleSharingAnchor,
  optOutSettingsNoticeSentence, namesNoticeBoundPrivacyRightsButton, initialOptOutSwitchScope, verifiedInitialOptOutSwitch, type InitialOptOutSwitch,
  type SettingsEntranceNotice,
  isRelevantConsentInspectionCandidate,
  CONTROL_INSPECTION_POLICY,
  DRUPAL_NO_THANKS_REJECT_CONTROL,
  FIRST_LAYER_OPT_OUT_GEOMETRY_SAMPLE_LIMIT,
  firstLayerOptOutGeometryDiagnosticSchema,
  type FirstLayerOptOutGeometryDiagnostic,
  type OptOutGeometryFrameOutcome,
  type ConsentControlInspection,
  type InitialConsentSelection,
  classifyConsentControlLinkDestination,
  type ConsentControlLinkDestination,
  hasUnresolvedConsentDecision,
  UNRESOLVED_CONSENT_DECISION,
  OSANO_STORAGE_PREFERENCES_OBSERVATION_RECIPE,
  consentControlTerms,
  CONSENT_CONTROL_CONTEXT_REGISTRY,
  isProductionCreditworthySupplementalConsentControlClassification,
  isSupportedPrivacyEvidenceLocale,
  PRIVACY_EVIDENCE_LOCALE_REGISTRY,
  type ConsentControlClassifierProfile,
  type BrowserDocumentIdentity,
  type ConsentControlLabelClassification,
  type ConsentControlLabelClassifierInput,
  type ConsentControlVisualComparison,
  type ConsentIframeVisualCapture,
  consentVisualSurround,
  type ConsentMainFrameVisualCapture,
  type SupportedPrivacyEvidenceLocale,
} from "@certscore/contracts";
import {
  KNOWN_CMP_REGISTRY,
  CONSENT_NON_VISITOR_SURFACES,
  knownCmpObservationRecipe,
  detectKnownCmps,
  type KnownCmpDetection,
  type KnownCmpSignal,
} from "@website-signal-risk-scanner/shared";

export type ConsentControlGeometryActionType =
  | "accept_all"
  | "reject_all"
  | "manage_preferences"
  | "save_preferences"
  | "do_not_sell_share"
  | "policy_link"
  | "other";

export type ConsentControlGeometryLayer =
  | "first_layer"
  | "preference_center"
  | "footer"
  | "page_body"
  | "unknown";

export type ConsentControlPresentationType =
  | "dedicated_button"
  | "inline_link"
  | "persistent_link"
  | "unknown";

export type ConsentControlPlacementType =
  | "action_cluster"
  | "first_layer_body"
  | "persistent_surface"
  | "unknown";

export type ConsentControlDecisionStatus =
  | "confirmed_visible"
  | "dom_present_not_visible"
  | "hidden"
  | "disabled"
  | "clipped"
  | "covered"
  | "deeper_layer"
  | "footer_or_policy_link"
  | "ambiguous";

export interface ConsentControlRect {
  x: number;
  y: number;
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ConsentControlGeometryStyle {
  display: string;
  visibility: string;
  opacity: string;
  pointerEvents: string;
  position: string;
  zIndex: string;
}

export interface ConsentControlOcclusionCheck {
  center: boolean;
  topLeft: boolean;
  topRight: boolean;
  bottomLeft: boolean;
  bottomRight: boolean;
  checkedPoints: number;
  hitSelectorHints: string[];
}

export interface ConsentControlContainerEvidence {
  containerId: string;
  selectorHint: string;
  role?: string;
  ariaLabel?: string;
  id?: string;
  classes?: string;
  layer: ConsentControlGeometryLayer;
  textExcerpt: string;
  htmlExcerpt: string;
  boundingBox: ConsentControlRect;
  intersectsViewport: boolean;
}

/** Passive routing proof only. It does not authorize an action or establish a
 * semantic decision; the independent observer must still verify its live proof. */
export interface NamedRejectRoutingEvidence {
  version: "named_reject_routing.v1";
  provider: string;
  policyVersion: string;
  bannerSelector: string;
  controlSelector: string;
}

export interface ConsentControlCandidateEvidence {
  candidateId: string;
  label: string;
  normalizedLabel: string;
  actionType: ConsentControlGeometryActionType;
  presentationType: ConsentControlPresentationType;
  placementType: ConsentControlPlacementType;
  tagName: string;
  semanticallyInteractive?: boolean;
  role?: string;
  ariaLabel?: string;
  title?: string;
  value?: string;
  inputType?: string;
  initialSelection?: InitialConsentSelection;
  namedRejectRouting?: NamedRejectRoutingEvidence;
  settingsEntranceNotice?: SettingsEntranceNotice;
  standaloneSaleSharingAnchor?: StandaloneSaleSharingAnchor;
  initialOptOutSwitch?: InitialOptOutSwitch;
  selectorHint: string;
  exactNativeAcceptSelectorVerified?: true;
  exactCaiaAcceptSelectorVerified?: true;
  exactNativeRejectSelectorVerified?: true;
  exactCookieScriptAcceptVerified?: true;
  exactCookieScriptRejectVerified?: true;
  cookieScriptUppercaseSourceLabel?: string;
  containerSelectorHint?: string;
  containerId?: string;
  layer: ConsentControlGeometryLayer;
  frameContext: {
    frameKind: "main_frame" | "child_frame";
    frameUrl: string;
  };
  enabled: boolean;
  computedStyle: ConsentControlGeometryStyle;
  boundingBox: ConsentControlRect;
  viewport: {
    width: number;
    height: number;
  };
  intersectsViewport: boolean;
  clippedByScrollableAncestor: boolean;
  scrollableAncestor?: {
    selectorHint: string;
    boundingBox: ConsentControlRect;
  };
  occlusion: ConsentControlOcclusionCheck;
  screenshotArtifactRef?: string;
  matchedTerm?: string;
  matchedLocale?: string;
  matchStrength?: string;
  classifierRegistryVersion?: string;
  classifierReasonCodes: string[];
  classifierConfidence: number;
  consentContextConfirmed?: boolean;
  labelBinding?: { version: "adjacent_text_node.v1"; text: string };
  linkDestination?: ConsentControlLinkDestination;
  diagnosticClassifications?: ConsentControlDiagnosticClassification[];
  effectiveVisibility?: "direct" | "visible_via_actionable_proxy";
  actionableControlCandidateId?: string;
  visualProxyCandidateId?: string;
  decisionStatus: ConsentControlDecisionStatus;
  reasons: string[];
}

export interface ConsentControlDiagnosticClassification {
  classifierProfile: ConsentControlClassifierProfile;
  intent: ConsentControlLabelClassification["intent"];
  actionType: ConsentControlGeometryActionType;
  matchedTerm?: string;
  matchedLocale?: string;
  matchStrength?: string;
  classifierRegistryVersion?: string;
  classifierReasonCodes: string[];
  classifierConfidence: number;
  classifierVariant?: string;
  productionCredit: false;
}

export interface ConsentControlCmpEvidence {
  detected: boolean;
  name?: string;
  confidence: number;
  reasonCodes: string[];
  matchedSignals: KnownCmpSignal[];
  detections: KnownCmpDetection[];
}

export interface ConsentControlGeometryArtifact {
  visualComparison?: ConsentControlVisualComparison;
  artifactVersion: "consent_control_geometry.v1";
  sourceScanner: "consent_control_geometry_diagnostic";
  pageUrl: string;
  documentIdentity?: BrowserDocumentIdentity;
  capturedAt: string;
  captureTiming?: {version: "consent_geometry_capture_timing.v1"; mainFrameCompletedAt: string; completedAt: string};
  firstLayerOptOutGeometry?: FirstLayerOptOutGeometryDiagnostic;
  mainFrameVisualCapture?: ConsentMainFrameVisualCapture;
  iframeVisualCapture?: ConsentIframeVisualCapture;
  osanoInteractivePair?: {
    version: "osano_interactive_pair.v1";
    previousCapturedAt: string;
    inventoryObservedAtMs: number;
    documentToken: string;
    controls: { selector: string; label: string }[];
  };
  drupalOverflowGeometry?: DrupalOverflowGeometry;
  drupalOverflowRejectGeometry?: DrupalOverflowGeometry<"reject">;
  viewport: {
    width: number;
    height: number;
  };
  screenshotArtifactRef?: string;
  cmp: ConsentControlCmpEvidence;
  containers: ConsentControlContainerEvidence[];
  candidates: ConsentControlCandidateEvidence[];
  controlInspection?: ConsentControlInspection;
  summary: {
    firstLayerAccept: boolean;
    firstLayerReject: boolean;
    firstLayerOptions: boolean;
    cmpDetected: boolean;
    cmpName?: string;
    confidence: number;
    limitations: string[];
  };
}

interface CaptureConsentControlGeometryOptions {
  visualFrameRevisionBeforeImage?: number;
  readFrameRevision?: () => number;
  documentIdentity?: BrowserDocumentIdentity;
  screenshotArtifactRef?: string;
  candidateLimit?: number;
  containerLimit?: number;
  timeoutMs?: number;
  /** Action-search retries must not queue another read behind a timed-out RPC.
   * A skipped frame stays unavailable; late data is never reused. */
  avoidOverlappingFrameReads?: boolean;
  verifyDrupalOverflow?: boolean;
}

const pendingActionGeometryReads = new WeakSet<Frame>();

interface RawGeometryContainer {
  selectorHint: string;
  role?: string;
  ariaLabel?: string;
  id?: string;
  classes?: string;
  layer: ConsentControlGeometryLayer;
  textExcerpt: string;
  htmlExcerpt: string;
  boundingBox: ConsentControlRect;
  intersectsViewport: boolean;
}

interface RawGeometryCandidate {
  frameUrl: string;
  captureFrameSlot?: number;
  localeHint?: string;
  label: string;
  linkHref?: string;
  osanoStoragePreferencesLink?: boolean;
  tagName: string;
  role?: string;
  ariaLabel?: string;
  title?: string;
  value?: string;
  inputType?: string;
  initialSelection?: InitialConsentSelection;
  namedRejectRouting?: NamedRejectRoutingEvidence;
  settingsNoticeText?: string;
  standaloneSaleSharingAnchor?: StandaloneSaleSharingAnchor;
  initialSwitchRow?: {label:string; bounds:ConsentControlRect};
  selectorHint: string;
  exactNativeButtonSelector?: string;
  exactCookieScriptAcceptVerified?: true;
  exactCookieScriptRejectVerified?: true;
  cookieScriptUppercaseSourceLabel?: string;
  containerSelectorHint?: string;
  containerIndex?: number;
  layer: ConsentControlGeometryLayer;
  enabled: boolean;
  semanticallyInteractive: boolean;
  computedStyle: ConsentControlGeometryStyle;
  boundingBox: ConsentControlRect;
  viewport: {
    width: number;
    height: number;
  };
  intersectsViewport: boolean;
  clippedByScrollableAncestor: boolean;
  scrollableAncestor?: {
    selectorHint: string;
    boundingBox: ConsentControlRect;
  };
  occlusion: ConsentControlOcclusionCheck;
  contextText: string;
  scopeText?: string;
  scopeKind?: "paragraph" | "dialog";
  adjacentText?: string;
}

interface RawGeometryCapture {
  inventoryLimited: boolean;
  drupalNativeAccept?: boolean;
  drupalNativeReject?: boolean;
  documentReadyState: string;
  pageUrl: string;
  viewport: {
    width: number;
    height: number;
  };
  scripts: string[];
  cookieNames: string[];
  globals: string[];
  domSelectors: string[];
  textSnippets: string[];
  containers: RawGeometryContainer[];
  candidates: RawGeometryCandidate[];
}

const DEFAULT_CANDIDATE_LIMIT = 48;
const DEFAULT_CONTAINER_LIMIT = 12;
// Browser-side patterns only broaden candidate/context capture; canonical intent
// classification and production credit still flow through the contracts classifier.
const CONSENT_CONTEXT_PATTERN = canonicalPhrasePattern([
  "cookie", "cookies", "consent", "privacy", "tracking", "analytics", "advertising", "marketing",
  "optanon", "onetrust", "cmp", "trustarc", "didomi", "usercentrics", "cookiebot", "consentmanager",
  "drupal", "eu cookie compliance", "sliding popup",
  ...CONSENT_CONTROL_CONTEXT_REGISTRY.flatMap((entry) => entry.contextHints),
]);
const MULTILINGUAL_DIAGNOSTIC_CONSENT_CONTEXT_PATTERN = CONSENT_CONTEXT_PATTERN;
const MULTILINGUAL_PREFERENCE_CONTEXT_PATTERN = canonicalPhrasePattern([
  ...consentControlTerms
    .filter((term) => term.intent === "options")
    .map((term) => term.phrase),
  ...CONSENT_CONTROL_CONTEXT_REGISTRY.flatMap((entry) => entry.contextHints),
]);
const POLICY_LINK_PATTERN = canonicalPhrasePattern(
  PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap((entry) => [
    ...entry.privacyPolicyLabels,
    ...entry.cookiePolicyLabels,
  ]),
);
const CANDIDATE_ACTION_PRIORITY_PATTERN = canonicalPhrasePattern([
  "accept", "agree", "allow", "continue", "reject", "decline", "deny", "settings", "preferences", "options", "choices", "manage", "necessary", "essential", "required",
  ...PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap((entry) => [
    ...entry.consentControls.accept,
    ...entry.consentControls.reject,
    ...entry.consentControls.options,
    ...entry.consentControls.necessaryOnly,
    ...(entry.contextualConsentControls?.accept ?? []),
    ...(entry.contextualConsentControls?.reject ?? []),
    ...(entry.contextualConsentControls?.options ?? []),
    ...(entry.contextualConsentControls?.necessaryOnly ?? []),
  ]),
]);
const ADDITIONAL_CONTROL_LABEL_PATTERN = canonicalPhrasePattern(consentControlTerms.map((term) => term.phrase));
const STATIC_TEXT_TAG_NAMES = new Set(["p", "span", "strong", "em", "small", "li", "h1", "h2", "h3", "h4", "h5", "h6"]);
const INTERACTIVE_TAG_NAMES = new Set(["a", "button", "input", "select", "textarea"]);
const INTERACTIVE_ROLE_PATTERN = /^(button|link|checkbox|radio|switch|tab|menuitem)$/i;

function canonicalPhrasePattern(phrases: readonly string[]): RegExp {
  const source = [...new Set(phrases)]
    .filter((phrase) => phrase.length >= 2)
    .sort((left, right) => right.length - left.length)
    .map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  return new RegExp(source || "$a", "iu");
}

export async function captureConsentControlGeometry(
  page: Page,
  options: CaptureConsentControlGeometryOptions = {},
  passive = false,
): Promise<ConsentControlGeometryArtifact> {
  const registrySelectors = KNOWN_CMP_REGISTRY.flatMap((entry) => entry.domSelectors ?? []);
  const exactRejectSelectorCapture = passive && exactRejectSelectorCaptureEnabled();
  const exactAcceptSelectorCapture = passive && exactAcceptSelectorCaptureEnabled();
  const frameInput = {
    cookieScriptAccept: exactAcceptSelectorCapture
      ? {selector: COOKIE_SCRIPT_ACCEPT_ROLE_SELECTOR, ids: COOKIE_SCRIPT_ACCEPT_IDS} : undefined,
    cookieScriptReject: exactRejectSelectorCapture
      ? {selector: COOKIE_SCRIPT_REJECT_ROLE_SELECTOR, ids: COOKIE_SCRIPT_REJECT_IDS} : undefined,
    candidateLimit: options.candidateLimit ?? DEFAULT_CANDIDATE_LIMIT,
    containerLimit: options.containerLimit ?? DEFAULT_CONTAINER_LIMIT,
    consentPatternSource: CONSENT_CONTEXT_PATTERN.source,
    controlLabelPatternSource: CANDIDATE_ACTION_PRIORITY_PATTERN.source,
    additionalControlLabelPatternSource: ADDITIONAL_CONTROL_LABEL_PATTERN.source,
    standaloneSaleSharingLabelSource: EXPLICIT_SALE_SHARING_LAUNCHER_LABEL.source,
    registrySelectors,
    // Names only: no property reads, SDK getters or protocol calls. Use the
    // canonical library in this same document snapshot as the control inventory.
    registryGlobals: [...new Set([
      ...KNOWN_CMP_REGISTRY.flatMap(entry => entry.globalNames ?? []),
      "OneTrust", "Optanon", "OptanonWrapper", "__tcfapi", "__cmp", "__cmpapi", "Cookiebot", "Didomi", "UC_UI", "TrustArc",
    ])]
      .filter(name => !name.includes(".")),
    nonVisitorSurfaces: CONSENT_NON_VISITOR_SURFACES,
    namedRejectRecipes: KNOWN_CMP_REGISTRY.flatMap(entry => entry.rejectLabelBoundNecessaryOnly
      ? [{ ...entry.rejectLabelBoundNecessaryOnly, provider: entry.canonicalName }] : []),
    initialOptionalOffCloseRecipes: KNOWN_CMP_REGISTRY.flatMap(entry => entry.initialOptionalOffCloseObservation ? [entry.initialOptionalOffCloseObservation] : []),
    nonFirstLayerSurfaceSelector: KNOWN_CMP_REGISTRY.flatMap(entry => entry.nonFirstLayerSurfaceSelectors ?? []).join(","),
    aemFooterLinkSelector: AEM_LEGAL_FOOTER_LINK_SELECTOR,
    drupalAcceptBannerSelector: options.verifyDrupalOverflow ? DRUPAL_ACCEPT_BANNER_SELECTOR : undefined,
    drupalRejectScope: options.verifyDrupalOverflow ? DRUPAL_NO_THANKS_REJECT_CONTROL : undefined,
  };
  const exactSelectorCapture = exactAcceptSelectorCapture || exactRejectSelectorCapture;
  const geometrySource = exactSelectorCapture
    ? `(input) => { const __name = (fn) => fn; return (${collectConsentGeometryInPage.toString()})(input, (${exactNativeConsentButtonSelector.toString()})); }`
    : undefined;
  const initialPageUrl = page.url();
  const mainFrame = page.mainFrame();
  const initialFrames = page.frames();
  const verifyDrupalOverflow = options.verifyDrupalOverflow && options.timeoutMs &&
    initialFrames.length > CONSENT_GEOMETRY_FRAME_LIMIT && initialFrames.length <= DRUPAL_OVERFLOW_FRAME_LIMIT;
  const childFrames = initialFrames.filter(frame => frame !== mainFrame)
    .map(frame => ({frame, priority: cmpFramePriority(frame.url()) * 2 +
      (verifyDrupalOverflow && /^https?:/.test(frame.url()) ? 1 : 0)}))
    .sort((left, right) => right.priority - left.priority)
    .slice(0, CONSENT_GEOMETRY_FRAME_LIMIT - 1);
  const frames = [mainFrame, ...childFrames.map(({frame}) => frame)];
  const frameOutcomes = frames.map<OptOutGeometryFrameOutcome>(() => "failed");
  // Frame captures run concurrently, so dividing the deadline by the number
  // of frames unnecessarily starves the canonical document on frame-heavy
  // pages. Keep every read bounded by the caller's wall-clock allowance while
  // allowing the main frame and a late-rendering CMP frame the full window.
  const frameTimeoutMs = options.timeoutMs
    ? Math.max(1, options.timeoutMs)
    : undefined;
  const cookieNamesRead = page.context().cookies(page.url())
    .then((cookies) => cookies.map((cookie) => cookie.name))
    .catch(() => undefined);
  // Cookie access is only a CMP routing hint. A stalled read must not consume
  // the whole action lane while every document read already has a deadline.
  const cookieNamesPromise = frameTimeoutMs
    ? promiseWithTimeout(cookieNamesRead, frameTimeoutMs).catch(() => undefined)
    : cookieNamesRead;
  let navigatedDuringCapture = false, mainFrameNavigatedDuringCapture = false;
  const onNavigation = (frame: Frame) => { navigatedDuringCapture = true; if (frame === mainFrame) mainFrameNavigatedDuringCapture = true; };
  page.on("framenavigated", onNavigation);
  const frameRevision = options.readFrameRevision?.();
  const frameReadsStartedAtMs = Date.now();
  const frameReads = Promise.all(frames.map(async (frame, frameIndex) => {
    try {
      if (options.avoidOverlappingFrameReads && pendingActionGeometryReads.has(frame)) {
        frameOutcomes[frameIndex] = "pending_read";
        return undefined;
      }
      if (options.avoidOverlappingFrameReads) pendingActionGeometryReads.add(frame);
      // Hold the slot until the actual browser RPC settles, not until the
      // caller's timeout. Do not share its result with a later capture: the
      // control, document or action state may have changed in the meantime.
      const capture = Promise.resolve().then(() =>
        geometrySource
          ? frame.evaluate<RawGeometryCapture>(`(${geometrySource})(${JSON.stringify(frameInput)})`)
          : frame.evaluate<RawGeometryCapture, typeof frameInput>(collectConsentGeometryInPage, frameInput)
      ).finally(() => {
        if (options.avoidOverlappingFrameReads) pendingActionGeometryReads.delete(frame);
      });
      const result = frameTimeoutMs
        ? await promiseWithTimeout(capture, frameTimeoutMs)
        : await capture;
      frameOutcomes[frameIndex] = result ? result.inventoryLimited ? "truncated" : "captured" :
        frameTimeoutMs ? "timed_out" : "failed";
      return result ? { capture: result, frameIndex, completedAtMs: Date.now(), frameRevision: options.readFrameRevision?.() } : undefined;
    } catch {
      return undefined;
    }
  }));
  const overflowProbe = verifyDrupalOverflow && frameTimeoutMs
    ? frameReads.then(results => {
        const remainingMs = frameTimeoutMs - (Date.now() - frameReadsStartedAtMs);
        if (remainingMs <= 0 || navigatedDuringCapture || results.some(result => !result)) return undefined;
        return promiseWithTimeout(verifyNonRenderedGeometryFrames(initialFrames, frames), remainingMs);
      }) : undefined;
  const [captureResults, retainedCookieNames, nonRenderedFrameCount] = await Promise.all([frameReads, cookieNamesPromise, overflowProbe])
    .finally(() => page.off("framenavigated", onNavigation));
  const successfulCaptures = captureResults.filter(
    (result): result is { capture: RawGeometryCapture; frameIndex: number; completedAtMs: number; frameRevision: number | undefined } => Boolean(result),
  );
  const mainFrameResult = successfulCaptures.find((result) => result.frameIndex === 0);
  const mainFrameCapture = mainFrameResult?.capture;
  const expectedPageUrl = page.url();
  const finalFrames = page.frames();
  const raw = mergeRawGeometryCaptures(successfulCaptures, expectedPageUrl, frameInput);
  const cookieNames = retainedCookieNames ?? raw.cookieNames;
  const cmp = buildCmpEvidence({ ...raw, cookieNames });
  const osanoMainDocument = cmp.name === "Osano" &&
    cmp.matchedSignals.some((signal) => signal.source === "host" && signal.value === "cmp.osano.com") &&
    options.documentIdentity?.source === "cdp_loader_id" && !mainFrameNavigatedDuringCapture &&
    initialPageUrl === expectedPageUrl && mainFrameCapture?.pageUrl === expectedPageUrl;
  const containers = raw.containers.map((container, index): ConsentControlContainerEvidence => ({
    containerId: `container_${index}`,
    ...container,
  }));
  const candidates = raw.candidates.map((candidate, index) =>
    buildCandidateEvidence(candidate, index, expectedPageUrl, options.screenshotArtifactRef, containers,
      exactAcceptSelectorCapture, exactRejectSelectorCapture, cmp.name, osanoMainDocument)
  );
  // Keep both physical nodes. The repeated aria-labelledby ID in this panel cannot distinguish rows.
  for (const [i,candidate] of candidates.entries()) {
    const capture=raw.candidates[i]!, local=capture.initialSwitchRow, scope=initialOptOutSwitchScope(local?.label);
    if (!local || !scope || capture.captureFrameSlot!==0) continue;
    const matches=candidates.filter((node,j)=>node.tagName==="label" && node.label===local.label && raw.candidates[j]?.captureFrameSlot===0 &&
      node.boundingBox.x===local.bounds.x && node.boundingBox.y===local.bounds.y && node.boundingBox.width===local.bounds.width &&
      node.boundingBox.height===local.bounds.height);
    if (matches.length!==1) continue;
    candidate.initialOptOutSwitch={version:"inmobi_choice.initial_opt_out_switch.v1",scope,label:local.label,
      labelCandidateId:matches[0]!.candidateId,frameSlot:0,labelFrameSlot:0,binding:"same_visible_row"};
  }
  const switchGeometry={candidates,containers};
  const verifiedSwitches=candidates.map((c,i)=>c.initialOptOutSwitch && verifiedInitialOptOutSwitch(switchGeometry,i,expectedPageUrl));
  for (const [i,c] of candidates.entries()) if(c.initialOptOutSwitch && !verifiedSwitches[i]) delete c.initialOptOutSwitch;
  reconcileActionableVisualProxies(candidates);
  reconcileConfirmedConsentModalClusters(candidates, containers);
  classifyConsentControlPlacements(candidates, containers);
  // Existing geometry reads supply the inventory proof; no additional capture.
  const structuralComplete = !raw.inventoryLimited && /^https?:\/\//.test(expectedPageUrl) &&
    (mainFrameCapture?.viewport.width ?? 0) > 0 && (mainFrameCapture?.viewport.height ?? 0) > 0 && mainFrameCapture?.documentReadyState === "complete" &&
    initialPageUrl === expectedPageUrl && mainFrameCapture.pageUrl === expectedPageUrl &&
    !navigatedDuringCapture && frames.length === page.frames().length &&
    frames.every(frame => page.frames().includes(frame)) && successfulCaptures.length === frames.length;
  const controlInspection: ConsentControlInspection = {
    version: CONTROL_INSPECTION_POLICY,
    retainedCandidateCount: candidates.length,
    captureCoverage: {
      inventoryTruncated: raw.inventoryLimited,
      documentReadyState: mainFrameCapture?.documentReadyState === "complete" ? "complete" : mainFrameCapture?.documentReadyState === "interactive" ? "interactive" : "loading",
      mainFrameAvailable: /^https?:\/\//.test(expectedPageUrl) && (mainFrameCapture?.viewport.width ?? 0) > 0 && (mainFrameCapture?.viewport.height ?? 0) > 0,
      documentAndFramesStable: !navigatedDuringCapture && initialPageUrl === expectedPageUrl && mainFrameCapture?.pageUrl === expectedPageUrl &&
        frames.length === page.frames().length && frames.every(frame => page.frames().includes(frame)),
      frameCount: page.frames().length,
      capturedFrameCount: successfulCaptures.length,
    },
    structuralCoverage: structuralComplete ? "complete" : "limited",
    reasonCodes: structuralComplete ? [] : ["structural_control_inventory_incomplete"],
    candidates: candidates.filter(c => isRelevantConsentInspectionCandidate(c))
      .slice(0, 160).map(c => ({ candidateId: c.candidateId, ...classifyConsentInspectionRole(c) })),
  };
  // Keep action geometry frame-local. The optional owner read establishes only
  // how a direct iframe's two controls map into the existing viewport image.
  const visualDocument = options.documentIdentity;
  const visualImage = options.screenshotArtifactRef;
  let iframeVisualCapture: ConsentIframeVisualCapture | undefined;
  if (structuralComplete && options.timeoutMs && mainFrameResult && visualImage && visualDocument?.source === "cdp_loader_id" &&
      Number.isInteger(options.visualFrameRevisionBeforeImage) && options.visualFrameRevisionBeforeImage === mainFrameResult.frameRevision &&
      !hasUnresolvedConsentDecision({ candidates, controlInspection })) {
    const decisions = candidates.flatMap((candidate, index) =>
      candidate.layer === "first_layer" && candidate.decisionStatus === "confirmed_visible" &&
      (candidate.actionType === "accept_all" || candidate.actionType === "reject_all")
        ? [{ candidate, frameSlot: raw.candidates[index]?.captureFrameSlot }] : []);
    const accept = decisions.find(d => d.candidate.actionType === "accept_all");
    const reject = decisions.find(d => d.candidate.actionType === "reject_all");
    const child = decisions.length === 2 && accept?.frameSlot && accept.frameSlot === reject?.frameSlot
      ? successfulCaptures.find(result => result.frameIndex === accept.frameSlot) : undefined;
    const ownerBudgetMs = Math.min(100, frameReadsStartedAtMs + options.timeoutMs - Date.now());
    if (child && accept && reject && ownerBudgetMs > 0 && child.frameRevision === mainFrameResult.frameRevision &&
        Math.abs(child.completedAtMs - mainFrameResult.completedAtMs) <= 100 && child.capture.documentReadyState === "complete" &&
        options.readFrameRevision?.() === child.frameRevision) {
      const frame = frames[child.frameIndex];
      const contentBox = frame?.parentFrame() === mainFrame
        ? await promiseWithTimeout(readIframeVisualContentBox(frame, [accept.candidate, reject.candidate]), ownerBudgetMs)
        : undefined;
      if (contentBox && frame?.parentFrame() === mainFrame && frame.url() === child.capture.pageUrl &&
          Date.now() - child.completedAtMs <= 100 && options.readFrameRevision?.() === child.frameRevision) {
        iframeVisualCapture = { version: "consent_iframe_visual_capture.v1", frameUrl: child.capture.pageUrl,
          documentToken: visualDocument.token, screenshotArtifactRef: visualImage,
          capturedAt: new Date(child.completedAtMs).toISOString(), contentBox,
          candidateIds: [accept.candidate.candidateId, reject.candidate.candidateId] };
      }
    }
  }
  const summary = summarizeConsentControlGeometry(candidates, cmp);
  if (hasUnresolvedConsentDecision({ candidates, controlInspection })) {
    summary.limitations = [UNRESOLVED_CONSENT_DECISION, ...summary.limitations].slice(0, 12);
  }
  const drupalOverflowCoverage = mainFrameResult && mainFrameCapture?.documentReadyState === "complete" &&
    !raw.inventoryLimited && !navigatedDuringCapture && initialPageUrl === expectedPageUrl && mainFrameCapture.pageUrl === expectedPageUrl &&
    controlInspection.captureCoverage.mainFrameAvailable && options.documentIdentity?.source === "cdp_loader_id" &&
    frameRevision !== undefined && frameRevision === mainFrameResult.frameRevision && frameRevision === options.readFrameRevision?.() &&
    initialFrames.length === finalFrames.length && initialFrames.every(frame => finalFrames.includes(frame)) &&
    successfulCaptures.length === CONSENT_GEOMETRY_FRAME_LIMIT && nonRenderedFrameCount === initialFrames.length - successfulCaptures.length
    ? {documentToken: options.documentIdentity.token,
      capturedAt: new Date(mainFrameResult.completedAtMs).toISOString(), nonRenderedFrameCount} : undefined;
  const mainFrameUnavailable = !mainFrameCapture ||
    mainFrameCapture.pageUrl === "about:blank" ||
    mainFrameCapture.viewport.width <= 0 ||
    mainFrameCapture.viewport.height <= 0;
  if (mainFrameUnavailable) {
    summary.confidence = 0;
    summary.limitations = [
      "Main-frame consent geometry was unavailable; child-frame or blank-document geometry cannot establish control absence.",
      ...summary.limitations,
    ].slice(0, 12);
  }
  const firstLayerOptOutGeometry = options.documentIdentity?.source === "cdp_loader_id" &&
    !mainFrameNavigatedDuringCapture && initialPageUrl === expectedPageUrl &&
    (!mainFrameCapture || mainFrameCapture.pageUrl === expectedPageUrl)
    ? summarizeFirstLayerOptOutGeometry(controlInspection, candidates, raw.candidates, initialFrames.length, frameOutcomes)
    : undefined;

  return {
    artifactVersion: "consent_control_geometry.v1",
    sourceScanner: "consent_control_geometry_diagnostic",
    // Child-frame evidence retains its own frame URL on each candidate, but
    // the geometry packet itself is always bound to the canonical top-level
    // document. If the main-frame evaluation times out, a successful CMP
    // child frame must not replace the document identity of the scan.
    pageUrl: expectedPageUrl,
    ...(options.documentIdentity ? { documentIdentity: options.documentIdentity } : {}),
    ...(mainFrameResult && mainFrameCapture && !mainFrameCapture.inventoryLimited && mainFrameCapture.documentReadyState === "complete" &&
      !mainFrameNavigatedDuringCapture && initialPageUrl === expectedPageUrl && mainFrameCapture.pageUrl === expectedPageUrl &&
      options.documentIdentity?.source === "cdp_loader_id" && options.screenshotArtifactRef &&
      Number.isInteger(options.visualFrameRevisionBeforeImage) && options.visualFrameRevisionBeforeImage === mainFrameResult.frameRevision &&
      candidates.filter(c => c.frameContext.frameKind === "main_frame").length === mainFrameCapture.candidates.length
      ? {mainFrameVisualCapture: {version: "consent_main_frame_visual_capture.v1" as const,
        documentToken: options.documentIdentity.token, pageUrl: expectedPageUrl, screenshotArtifactRef: options.screenshotArtifactRef,
        capturedAt: new Date(mainFrameResult.completedAtMs).toISOString(), inventoryComplete: true as const,
        frameRevisionBeforeImage: options.visualFrameRevisionBeforeImage!, frameRevisionAtMainRead: mainFrameResult.frameRevision!,
        candidateIds: candidates.filter(c => c.frameContext.frameKind === "main_frame").map(c => c.candidateId)}} : {}),
    // Pixels describe the main frame. Child-frame waits and classification
    // work must not relabel when that actual main-frame geometry was read.
    capturedAt: new Date(mainFrameResult?.completedAtMs ?? Date.now()).toISOString(),
    ...(mainFrameResult ? {captureTiming: {version: "consent_geometry_capture_timing.v1" as const,
      mainFrameCompletedAt: new Date(mainFrameResult.completedAtMs).toISOString(), completedAt: new Date().toISOString()}} : {}),
    ...(firstLayerOptOutGeometry ? {firstLayerOptOutGeometry} : {}),
    ...(iframeVisualCapture ? { iframeVisualCapture } : {}),
    ...(drupalOverflowCoverage && mainFrameCapture?.drupalNativeAccept
      ? {drupalOverflowGeometry: {version: "drupal_overflow_accept_geometry.v1", ...drupalOverflowCoverage}} : {}),
    ...(drupalOverflowCoverage && mainFrameCapture?.drupalNativeReject
      ? {drupalOverflowRejectGeometry: {version: "drupal_overflow_reject_geometry.v1", ...drupalOverflowCoverage}} : {}),
    viewport: mainFrameCapture?.viewport ?? { width: 0, height: 0 },
    screenshotArtifactRef: options.screenshotArtifactRef,
    cmp,
    containers,
    candidates,
    controlInspection,
    summary,
  };
}

/** Playwright binds the owner handle to the inspected child Frame object.
 * The read happens in the already-open top document, including for cross-origin
 * children, and only returns the content rectangle of an untransformed owner. */
async function readIframeVisualContentBox(frame: Frame, candidates: ConsentControlCandidateEvidence[]):
  Promise<ConsentIframeVisualCapture["contentBox"] | undefined> {
  const viewport = candidates[0]!.viewport;
  if (candidates.some(c => c.clippedByScrollableAncestor || !c.occlusion.center ||
      c.viewport.width !== viewport.width || c.viewport.height !== viewport.height ||
      consentVisualSurround([c.boundingBox.x, c.boundingBox.y, c.boundingBox.width, c.boundingBox.height],
        viewport.width, viewport.height) !== "full")) return;
  const owner = await frame.frameElement().catch(() => undefined);
  if (!owner) return;
  try {
    return await owner.evaluate((node, { viewport, boxes }): ConsentIframeVisualCapture["contentBox"] | undefined => {
      if (!(node instanceof HTMLIFrameElement) || node.getRootNode() !== document ||
          node.clientWidth !== viewport.width || node.clientHeight !== viewport.height) return;
      const ownerStyle = getComputedStyle(node);
      if ([ownerStyle.paddingLeft, ownerStyle.paddingTop, ownerStyle.paddingRight, ownerStyle.paddingBottom]
          .some(value => Number.parseFloat(value) !== 0)) return;
      for (let ancestor: Element | null = node; ancestor; ancestor = ancestor.parentElement) {
        const style = getComputedStyle(ancestor);
        if (style.transform !== "none" || style.translate !== "none" || style.rotate !== "none" ||
            style.scale !== "none" || style.perspective !== "none" || style.clipPath !== "none" ||
            Number(style.opacity) !== 1 || (style.zoom && Number(style.zoom) !== 1)) return;
      }
      const rect = node.getBoundingClientRect();
      const left = rect.left + node.clientLeft, top = rect.top + node.clientTop;
      if (left < 0 || top < 0 || left + viewport.width > innerWidth || top + viewport.height > innerHeight) return;
      const ownsPoints = boxes.every(({ x, y, width, height }) => {
        const extent = 11;
        const xs = [x - extent, x + width / 2, x + width + extent];
        const ys = [y - extent, y + height / 2, y + height + extent];
        return xs.every(px => ys.every(py => document.elementFromPoint(left + px, top + py) === node));
      });
      return ownsPoints ? [left, top, viewport.width, viewport.height] : undefined;
    }, { viewport, boxes: candidates.map(c => c.boundingBox) }).catch(() => undefined);
  } finally {
    void owner.dispose().catch(() => undefined);
  }
}

// Owners are read in the already-open parent documents. A rendered, lost or
// unreadable owner blocks recovery. Descendants of a non-rendered owner cannot
// contribute a visible first-layer choice, so their documents are never read.
async function verifyNonRenderedGeometryFrames(all: Frame[], captured: Frame[]): Promise<number | undefined> {
  const omitted = new Set(all.filter(frame => !captured.includes(frame)));
  const roots = [...omitted].filter(frame => !omitted.has(frame.parentFrame()!));
  const verified = await Promise.all(roots.map(async frame => {
    const owner = await frame.frameElement().catch(() => undefined);
    if (!owner) return false;
    try {
      return await owner.evaluate(node => node.isConnected &&
        (node instanceof HTMLIFrameElement || node instanceof HTMLFrameElement) &&
        node.getClientRects().length === 0).catch(() => false);
    } finally {
      void owner.dispose().catch(() => undefined);
    }
  }));
  return verified.every(Boolean) ? omitted.size : undefined;
}

function summarizeFirstLayerOptOutGeometry(
  inspection: ConsentControlInspection,
  candidates: ConsentControlCandidateEvidence[],
  rawCandidates: RawGeometryCandidate[],
  framesAtStart: number,
  frameOutcomes: OptOutGeometryFrameOutcome[],
): FirstLayerOptOutGeometryDiagnostic | undefined {
  type Sample = FirstLayerOptOutGeometryDiagnostic["candidates"][number];
  const unresolved: Sample[] = [], classified: Sample[] = [], otherUnresolved: Sample[] = [];
  for (const proof of inspection.candidates) {
    const ordinal = Number(proof.candidateId.slice("candidate_".length));
    const candidate = candidates[ordinal];
    const frameSlot = rawCandidates[ordinal]?.captureFrameSlot;
    if (!candidate || frameSlot === undefined) return undefined;
    const sample = {ordinal, frameSlot, role: proof.role, confirmedVisible: candidate.decisionStatus === "confirmed_visible"};
    if (proof.unresolvedIntents.includes("privacy_opt_out")) {
      unresolved.push({...sample, coverage: "unresolved_opt_out"});
    } else if (candidate.actionType === "do_not_sell_share" || candidate.settingsEntranceNotice) {
      classified.push({...sample, coverage: "classified_opt_out"});
    } else if (proof.unresolvedIntents.length) {
      otherUnresolved.push({...sample, coverage: "other_unresolved"});
    }
  }
  const result = firstLayerOptOutGeometryDiagnosticSchema.safeParse({
    version: "first_layer_opt_out_geometry_diagnostic.v1",
    structuralCoverage: inspection.structuralCoverage,
    captureCoverage: inspection.captureCoverage,
    framesAtStart, frameOutcomes,
    retainedCandidateCount: inspection.retainedCandidateCount, inspectedCandidateCount: inspection.candidates.length,
    unresolvedOptOutCount: unresolved.length, classifiedOptOutCount: classified.length, otherUnresolvedCount: otherUnresolved.length,
    candidates: [...unresolved, ...classified, ...otherUnresolved].slice(0, FIRST_LAYER_OPT_OUT_GEOMETRY_SAMPLE_LIMIT),
  });
  return result.success ? result.data : undefined;
}

function classifyConsentControlPlacements(
  candidates: ConsentControlCandidateEvidence[],
  containers: ConsentControlContainerEvidence[],
): void {
  for (const candidate of candidates) {
    if (candidate.presentationType === "persistent_link") {
      candidate.placementType = "persistent_surface";
      continue;
    }
    if (
      candidate.actionType !== "manage_preferences" ||
      candidate.presentationType !== "inline_link" ||
      candidate.layer !== "first_layer" ||
      !candidate.containerId ||
      candidate.decisionStatus !== "confirmed_visible"
    ) {
      continue;
    }

    const companionControls = candidates.filter((companion) =>
      companion.candidateId !== candidate.candidateId &&
      companion.frameContext.frameUrl === candidate.frameContext.frameUrl &&
      companion.layer === "first_layer" &&
      companion.decisionStatus === "confirmed_visible" &&
      (companion.actionType === "accept_all" || companion.actionType === "reject_all")
    );
    const accept = companionControls.find((companion) => companion.actionType === "accept_all");
    const reject = companionControls.find((companion) => companion.actionType === "reject_all");
    candidate.placementType = accept && reject &&
      controlsShareRetainedConsentSurface(candidate, [accept, reject], containers) &&
      controlsShareActionRow(candidate, accept) &&
      controlsShareActionRow(candidate, reject) &&
      controlsAreTightlyGrouped(candidate, [accept, reject])
        ? "action_cluster"
        : "first_layer_body";
    candidate.reasons = [
      ...candidate.reasons,
      candidate.placementType === "action_cluster"
        ? "inline_options_link_grouped_with_first_layer_accept_and_reject"
        : "inline_options_link_outside_confirmed_accept_reject_action_cluster",
    ];
  }
}

function reconcileActionableVisualProxies(
  candidates: ConsentControlCandidateEvidence[],
): void {
  for (const visualProxy of candidates) {
    if (
      visualProxy.decisionStatus !== "covered" ||
      visualProxy.occlusion.hitSelectorHints.length === 0 ||
      (
        visualProxy.actionType !== "accept_all" &&
        visualProxy.actionType !== "reject_all" &&
        visualProxy.actionType !== "manage_preferences"
      )
    ) {
      continue;
    }

    const actionableControl = candidates.find((candidate) =>
      candidate.candidateId !== visualProxy.candidateId &&
      candidate.actionType === visualProxy.actionType &&
      candidate.frameContext.frameUrl === visualProxy.frameContext.frameUrl &&
      candidate.containerId === visualProxy.containerId &&
      candidate.presentationType === "dedicated_button" &&
      (candidate.tagName === "input" || candidate.tagName === "button") &&
      candidate.enabled &&
      visualProxy.occlusion.hitSelectorHints.includes(candidate.selectorHint) &&
      controlsHaveEquivalentBounds(visualProxy.boundingBox, candidate.boundingBox)
    );
    if (!actionableControl) {
      continue;
    }

    visualProxy.decisionStatus = "confirmed_visible";
    visualProxy.presentationType = "dedicated_button";
    visualProxy.effectiveVisibility = "visible_via_actionable_proxy";
    visualProxy.actionableControlCandidateId = actionableControl.candidateId;
    visualProxy.reasons = [
      ...visualProxy.reasons.filter((reason) => reason !== "covered_at_center_point"),
      "visible_label_proxy_for_actionable_control",
    ];
    actionableControl.visualProxyCandidateId = visualProxy.candidateId;
    actionableControl.reasons = [
      ...actionableControl.reasons,
      "actionable_control_visibility_confirmed_by_visual_proxy",
    ];
  }
}

function controlsHaveEquivalentBounds(
  left: ConsentControlRect,
  right: ConsentControlRect,
): boolean {
  const horizontalOverlap = Math.max(0, Math.min(left.right, right.right) - Math.max(left.left, right.left));
  const verticalOverlap = Math.max(0, Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top));
  const overlapArea = horizontalOverlap * verticalOverlap;
  const smallerArea = Math.min(left.width * left.height, right.width * right.height);
  return smallerArea > 0 && overlapArea / smallerArea >= 0.8;
}

function controlsShareRetainedConsentSurface(
  options: ConsentControlCandidateEvidence,
  companions: ConsentControlCandidateEvidence[],
  containers: ConsentControlContainerEvidence[],
): boolean {
  const controls = [options, ...companions];
  if (controls.every((control) => control.containerId === options.containerId)) {
    return true;
  }

  return containers.some((container) =>
    container.layer === "first_layer" &&
    hasStrongConsentModalContainerEvidence(container) &&
    controls.every((control) => rectContainsControlCenter(container.boundingBox, control.boundingBox))
  );
}

function rectContainsControlCenter(
  container: ConsentControlRect,
  control: ConsentControlRect,
): boolean {
  const centerX = control.left + control.width / 2;
  const centerY = control.top + control.height / 2;
  return centerX >= container.left && centerX <= container.right &&
    centerY >= container.top && centerY <= container.bottom;
}

function controlsShareActionRow(
  left: ConsentControlCandidateEvidence,
  right: ConsentControlCandidateEvidence,
): boolean {
  const overlap = Math.max(
    0,
    Math.min(left.boundingBox.bottom, right.boundingBox.bottom) -
      Math.max(left.boundingBox.top, right.boundingBox.top),
  );
  const smallerHeight = Math.min(left.boundingBox.height, right.boundingBox.height);
  return smallerHeight > 0 && overlap / smallerHeight >= 0.4;
}

function controlsAreTightlyGrouped(
  options: ConsentControlCandidateEvidence,
  companions: ConsentControlCandidateEvidence[],
): boolean {
  const row = [options, ...companions]
    .sort((left, right) => left.boundingBox.left - right.boundingBox.left);
  return row.slice(1).every((control, index) => {
    const previous = row[index];
    if (!previous) return false;
    const horizontalGap = Math.max(0, control.boundingBox.left - previous.boundingBox.right);
    const heightBasis = Math.max(previous.boundingBox.height, control.boundingBox.height);
    return horizontalGap <= Math.max(48, heightBasis * 2);
  });
}

function reconcileConfirmedConsentModalClusters(
  candidates: ConsentControlCandidateEvidence[],
  containers: ConsentControlContainerEvidence[],
): void {
  const containersById = new Map(containers.map((container) => [container.containerId, container]));
  const candidatesByContainer = new Map<string, ConsentControlCandidateEvidence[]>();
  for (const candidate of candidates) {
    if (!candidate.containerId || candidate.layer !== "page_body" || candidate.decisionStatus !== "confirmed_visible") {
      continue;
    }
    if (
      candidate.actionType !== "accept_all" &&
      candidate.actionType !== "reject_all" &&
      candidate.actionType !== "manage_preferences"
    ) {
      continue;
    }
    const grouped = candidatesByContainer.get(candidate.containerId) ?? [];
    grouped.push(candidate);
    candidatesByContainer.set(candidate.containerId, grouped);
  }

  for (const [containerId, grouped] of candidatesByContainer) {
    const container = containersById.get(containerId);
    if (!container || !hasStrongConsentModalContainerEvidence(container)) {
      continue;
    }
    const actions = new Set(grouped.map((candidate) => candidate.actionType));
    const hasComplementaryControls = actions.has("accept_all") &&
      (actions.has("reject_all") || actions.has("manage_preferences"));
    if (!hasComplementaryControls) {
      continue;
    }
    container.layer = "first_layer";
    for (const candidate of candidates) {
      if (candidate.containerId !== containerId || candidate.layer !== "page_body") {
        continue;
      }
      candidate.layer = "first_layer";
      candidate.reasons = [
        ...candidate.reasons,
        "first_layer_reconciled_from_confirmed_modal_control_cluster",
      ];
    }
  }
}

function hasStrongConsentModalContainerEvidence(container: ConsentControlContainerEvidence): boolean {
  const context = [
    container.selectorHint,
    container.id ?? "",
    container.classes ?? "",
    container.role ?? "",
    container.ariaLabel ?? "",
    container.textExcerpt,
    container.htmlExcerpt,
  ].join(" ");
  const hasConsentContext = CONSENT_CONTEXT_PATTERN.test(context);
  const hasModalSemantics = /\b(?:alert)?dialog\b|aria-modal\s*=\s*["']?true|data-borlabs-cookie-consent-required/i.test(context);
  const hasOverlayStyling = /(?:position\s*:\s*fixed|\bfixed\b|w-screen|h-screen|inset-0|z-max|dialog-backdrop|cookiebox)/i.test(context);
  return hasConsentContext && (hasModalSemantics || hasOverlayStyling);
}

function cmpFramePriority(frameUrl: string): number {
  if (!frameUrl) return 0;
  try {
    const parsed = new URL(frameUrl);
    const hostname = parsed.hostname.toLowerCase();
    const matchesKnownCmpDomain = KNOWN_CMP_REGISTRY.some((definition) =>
      definition.domains.some((domain) => {
        const normalizedDomain = domain.toLowerCase().replace(/^\*\./, "");
        return hostname === normalizedDomain || hostname.endsWith(`.${normalizedDomain}`);
      }),
    );
    if (matchesKnownCmpDomain) return 2;
    // A query or fragment can mention a CMP even on an unrelated frame.
    // Ranking is a capture hint only. It does not establish consent context.
    const location = `${parsed.origin}${parsed.pathname}`;
    return KNOWN_CMP_REGISTRY.some(definition =>
      (definition.iframePatterns ?? definition.urlPatterns)?.some(pattern => pattern.test(location)),
    ) ? 1 : 0;
  } catch {
    return 0;
  }
}

function promiseWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), timeoutMs);
    }),
  ]).finally(() => {
    if (timer) {
      clearTimeout(timer);
    }
  });
}

function mergeRawGeometryCaptures(
  results: Array<{capture: RawGeometryCapture; frameIndex: number}>,
  fallbackPageUrl: string,
  limits: {
    candidateLimit: number;
    containerLimit: number;
  },
): RawGeometryCapture {
  const captures = results.map(result => result.capture);
  const main = captures[0];
  const merged: RawGeometryCapture = {
    inventoryLimited: captures.some(c => c.inventoryLimited),
    documentReadyState: main?.documentReadyState ?? "loading",
    pageUrl: main?.pageUrl ?? fallbackPageUrl,
    viewport: main?.viewport ?? { width: 0, height: 0 },
    scripts: unique(captures.flatMap((capture) => capture.scripts)).slice(0, 120),
    cookieNames: unique(captures.flatMap((capture) => capture.cookieNames)).slice(0, 120),
    globals: unique(captures.flatMap((capture) => capture.globals)).slice(0, 120),
    domSelectors: unique(captures.flatMap((capture) => capture.domSelectors)).slice(0, 120),
    textSnippets: captures.flatMap((capture) => capture.textSnippets).slice(0, 24),
    containers: [],
    candidates: [],
  };
  for (const {capture, frameIndex} of results) {
    const containerOffset = merged.containers.length;
    merged.containers.push(...capture.containers);
    merged.candidates.push(...capture.candidates.map((candidate) => ({
      ...candidate,
      captureFrameSlot: frameIndex,
      containerIndex: typeof candidate.containerIndex === "number"
        ? candidate.containerIndex + containerOffset
        : undefined,
    })));
  }
  merged.containers = merged.containers.slice(0, limits.containerLimit * Math.max(1, captures.length));
  merged.candidates.sort((left, right) => candidateEvidencePriority(right) - candidateEvidencePriority(left));
  if (merged.candidates.slice(limits.candidateLimit).some(candidateCouldAffectFirstLayer)) merged.inventoryLimited = true;
  merged.candidates = merged.candidates.slice(0, limits.candidateLimit);
  return merged;
}

function candidateCouldAffectFirstLayer(candidate: RawGeometryCandidate): boolean {
  return candidate.layer === "first_layer" && candidate.intersectsViewport && candidate.enabled &&
    candidate.boundingBox.width > 0 && candidate.boundingBox.height > 0 &&
    candidate.computedStyle.display !== "none" && candidate.computedStyle.visibility !== "hidden";
}

function candidateEvidencePriority(candidate: RawGeometryCandidate): number {
  return (
    (candidate.containerSelectorHint ? 200 : 0) +
    (candidate.layer === "first_layer" ? 120 : 0) +
    (candidate.layer === "footer" ? -120 : 0) +
    candidateVisibilityPriority(candidate) +
    (CANDIDATE_ACTION_PRIORITY_PATTERN.test(candidate.label) ? 120 : 0)
  );
}

function candidateVisibilityPriority(candidate: RawGeometryCandidate): number {
  const opacity = Number.parseFloat(candidate.computedStyle.opacity || "1");
  const styleHidden =
    candidate.computedStyle.display === "none" ||
    candidate.computedStyle.visibility === "hidden" ||
    opacity <= 0.05;
  const hasBox = candidate.boundingBox.width > 0 && candidate.boundingBox.height > 0;
  return (
    (styleHidden ? -260 : 60) +
    (candidate.intersectsViewport ? 140 : -140) +
    (hasBox ? 100 : -180) +
    (candidate.enabled ? 0 : -40)
  );
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function buildCmpEvidence(input: RawGeometryCapture): ConsentControlCmpEvidence {
  const rawDetections = detectKnownCmps({
    cookieNames: input.cookieNames,
    domSelectors: input.domSelectors,
    jsGlobals: input.globals,
    textSnippets: input.textSnippets,
    urls: unique([...input.scripts, input.pageUrl]),
  });
  const detections = rawDetections.map((detection) => ({
    ...detection,
    matchedSignals: detection.matchedSignals.map(sanitizeCmpSignal),
  }));
  const top = detections[0];
  const matchedSignals = top?.matchedSignals ?? [];
  return {
    detected: Boolean(top),
    name: top?.canonicalName,
    confidence: top?.confidence ?? 0,
    reasonCodes: matchedSignals.map((signal) => `${signal.source}:${signal.value}`),
    matchedSignals,
    detections,
  };
}

function sanitizeCmpSignal(signal: KnownCmpSignal): KnownCmpSignal {
  return {
    source: signal.source,
    value: sanitizeSignalValue(signal.source, signal.value),
  };
}

function sanitizeSignalValue(source: KnownCmpSignal["source"], value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, 500);
  if (source === "url" || source === "script" || source === "iframe") {
    try {
      const url = new URL(trimmed);
      url.username = "";
      url.password = "";
      url.search = "";
      url.hash = "";
      return url.toString();
    } catch {
      return trimmed.replace(/[?#].*$/, "").slice(0, 240);
    }
  }
  if (source === "text") {
    return trimmed.slice(0, 240);
  }
  return trimmed.slice(0, 240);
}

export function capturePassiveConsentControlGeometry(page: Page, options?: CaptureConsentControlGeometryOptions) {
  return captureConsentControlGeometry(page,options,true);
}

function buildCandidateEvidence(
  candidate: RawGeometryCandidate,
  index: number,
  pageUrl: string,
  screenshotArtifactRef: string | undefined,
  containers: ConsentControlContainerEvidence[],
  exactAcceptSelectorCapture: boolean,
  exactRejectSelectorCapture: boolean,
  cmpName: string | undefined,
  osanoMainDocument: boolean,
): ConsentControlCandidateEvidence {
  const observedLinkDestination = candidate.linkHref !== undefined
    ? classifyConsentControlLinkDestination(candidate.linkHref, candidate.frameUrl)
    : undefined;
  // Osano's native manage anchor can use the current document URL without a
  // fragment. Credit it only inside the bound dialog, as an observation.
  const osanoStoragePreferences = osanoMainDocument && candidate.captureFrameSlot === 0 &&
    candidate.frameUrl === pageUrl && candidate.layer === "first_layer" &&
    candidate.osanoStoragePreferencesLink && candidate.semanticallyInteractive &&
    candidate.occlusion.center && candidate.occlusion.checkedPoints > 0 &&
    (observedLinkDestination === "same_document" || candidate.linkHref === candidate.frameUrl) &&
    normalizeLabel(candidate.label) === "storage preferences" &&
    (!candidate.ariaLabel || normalizeLabel(candidate.ariaLabel) === "storage preferences");
  const linkDestination = osanoStoragePreferences ? "same_document" : observedLinkDestination;
  const observationRecipe = osanoStoragePreferences ? OSANO_STORAGE_PREFERENCES_OBSERVATION_RECIPE
    : knownCmpObservationRecipe(candidate.selectorHint, candidate.containerSelectorHint);
  const labelClassification = classifyCandidate(candidate, observationRecipe, linkDestination);
  // The German accessibility close caption quotes the separate Reject button.
  // Keep this distinction limited to the recognized dialog and exact caption.
  const borlabsExplanatoryClose = cmpName === "Borlabs Cookie" && candidate.layer === "first_layer" &&
    candidate.tagName === "button" && /brlbs-(?:dialog-positioner|cmpnt-dialog)/u.test(candidate.containerSelectorHint ?? "") &&
    candidate.ariaLabel === "Dialog schließen" &&
    /^Mit diesem Button wird der Dialog geschlossen\. Seine Funktionalität ist identisch mit der des Buttons (?:Ablehnen|Accept essential cookies)\.$/u.test(candidate.label);
  const baseClassification: ConsentControlLabelClassification = borlabsExplanatoryClose
    ? {...labelClassification, intent: "unknown", semanticRole: "dismiss", reasonCodes: ["matched_dismiss", "borlabs_explanatory_close"]}
    : labelClassification;
  const classification: ConsentControlLabelClassification = candidate.layer === "first_layer" &&
    candidate.enabled && candidate.intersectsViewport && candidate.occlusion.center &&
    CONSENT_CONTEXT_PATTERN.test(candidate.contextText) && isInitialSelectionSubmit(candidate.label, baseClassification.reasonCodes, candidate.initialSelection) &&
    isInitialNecessaryOnlySelection(candidate.initialSelection)
      ? { intent: "reject", semanticRole: "necessary_only", confidence: 0.95, contextSatisfied: true,
          registryVersion: baseClassification.registryVersion, matchStrength: "equivalent",
          reasonCodes: ["initial_necessary_only_selection_observed", "observation_only_label", "variant_necessary_only"] }
      : candidate.initialSelection?.recipe === "axeptio.initial_optional_off_close.v1" &&
          candidate.initialSelection.complete === false && baseClassification.intent === "options"
        ? { ...baseClassification, variant: "save_preferences",
            reasonCodes: [...baseClassification.reasonCodes, "initial_selection_inspection_incomplete", "observation_only_label"] }
        : baseClassification;
  const bannerWrapper = candidate.layer === "first_layer" && classification.intent === "privacy_opt_out" &&
    isOneTrustConsentBannerWrapper(candidate);
  const actionType = bannerWrapper ? "other" : actionTypeForClassification(classification, candidate);
  const diagnosticClassifications = diagnosticClassificationsForCandidate(candidate);
  const reasons = bannerWrapper ? ["one_trust_consent_banner_wrapper"] : [];
  const decisionStatus = decisionStatusForCandidate(candidate, actionType, classification, reasons);
  const namedRejectRouting = actionType === "reject_all" && decisionStatus === "confirmed_visible" &&
    candidate.namedRejectRouting && KNOWN_CMP_REGISTRY.some(entry =>
      entry.canonicalName === candidate.namedRejectRouting!.provider &&
      entry.rejectLabelBoundNecessaryOnly?.expectedNormalizedLabels.includes(normalizeLabel(candidate.label)))
    ? candidate.namedRejectRouting : undefined;
  const retainExactSelector = actionType === "accept_all" && exactAcceptSelectorCapture ||
    actionType === "reject_all" && (!classification.variant || classification.variant === "necessary_only" &&
      !classification.reasonCodes.includes("observation_only_label")) && !namedRejectRouting && exactRejectSelectorCapture;
  const settingsSentence = (actionType === "do_not_sell_share" || actionType === "manage_preferences" &&
    namesNoticeBoundPrivacyRightsButton(candidate.label, candidate.ariaLabel)) && decisionStatus === "confirmed_visible" &&
    candidate.layer === "first_layer" && candidate.frameUrl === pageUrl && candidate.captureFrameSlot === 0
      ? optOutSettingsNoticeSentence(candidate.label, candidate.settingsNoticeText) : undefined;
  return {
    candidateId: `candidate_${index}`,
    label: candidate.label,
    normalizedLabel: normalizeLabel(candidate.label),
    actionType,
    presentationType: presentationTypeForCandidate(candidate),
    placementType: "unknown",
    tagName: candidate.tagName,
    semanticallyInteractive: candidate.semanticallyInteractive,
    role: candidate.role,
    ariaLabel: candidate.ariaLabel,
    title: candidate.title,
    value: candidate.value,
    inputType: candidate.inputType,
    initialSelection: candidate.initialSelection,
    ...(settingsSentence ? {settingsEntranceNotice: {version: "onetrust.same_banner_notice.v1" as const,
      bannerSelector: "#onetrust-banner-sdk" as const, noticeSelector: "#onetrust-policy-text" as const,
      sentence: settingsSentence}} : {}),
    ...(namedRejectRouting ? { namedRejectRouting } : {}),
    selectorHint: (retainExactSelector || borlabsExplanatoryClose) && candidate.exactNativeButtonSelector
      ? candidate.exactNativeButtonSelector : candidate.selectorHint,
    ...(actionType === "accept_all" && retainExactSelector && candidate.exactNativeButtonSelector
      ? {exactNativeAcceptSelectorVerified: true as const}
      : {}),
    ...(actionType === "reject_all" && retainExactSelector && candidate.exactNativeButtonSelector
      ? { exactNativeRejectSelectorVerified: true as const } : {}),
    ...(actionType === "accept_all" && retainExactSelector && candidate.exactCookieScriptAcceptVerified &&
        candidate.captureFrameSlot === 0 && candidate.layer === "first_layer" && decisionStatus === "confirmed_visible"
      ? {exactCookieScriptAcceptVerified: true as const,
          cookieScriptUppercaseSourceLabel: candidate.cookieScriptUppercaseSourceLabel} : {}),
    ...(actionType === "reject_all" && retainExactSelector && candidate.exactCookieScriptRejectVerified &&
        candidate.captureFrameSlot === 0 && candidate.layer === "first_layer" && decisionStatus === "confirmed_visible"
      ? {exactCookieScriptRejectVerified: true as const,
          cookieScriptUppercaseSourceLabel: candidate.cookieScriptUppercaseSourceLabel} : {}),
    containerSelectorHint: candidate.containerSelectorHint,
    containerId: typeof candidate.containerIndex === "number" ? containers[candidate.containerIndex]?.containerId : undefined,
    layer: candidate.layer,
    frameContext: {
      frameKind: candidate.captureFrameSlot === 0 ? "main_frame" : "child_frame",
      frameUrl: candidate.frameUrl,
    },
    enabled: candidate.enabled,
    computedStyle: candidate.computedStyle,
    boundingBox: candidate.boundingBox,
    viewport: candidate.viewport,
    intersectsViewport: candidate.intersectsViewport,
    clippedByScrollableAncestor: candidate.clippedByScrollableAncestor,
    scrollableAncestor: candidate.scrollableAncestor,
    occlusion: candidate.occlusion,
    // The page image is contextual. It does not verify that a first-layer
    // opt-out found by the DOM read was visible when those pixels were taken.
    screenshotArtifactRef: actionType === "do_not_sell_share" && candidate.layer === "first_layer" ? undefined : screenshotArtifactRef,
    matchedTerm: classification.matchedTerm,
    matchedLocale: classification.matchedLocale,
    matchStrength: classification.matchStrength,
    classifierRegistryVersion: classification.registryVersion,
    classifierReasonCodes: classification.reasonCodes,
    classifierConfidence: classification.confidence,
    ...(classification.reasonCodes.includes("adjacent_text_node_label_binding") ? {
      labelBinding: { version: "adjacent_text_node.v1" as const, text: `${candidate.label} ${candidate.adjacentText}` },
    } : {}),
    consentContextConfirmed: Boolean(candidate.standaloneSaleSharingAnchor) || CONSENT_CONTEXT_PATTERN.test(candidate.contextText),
    ...(candidate.standaloneSaleSharingAnchor ? {standaloneSaleSharingAnchor:candidate.standaloneSaleSharingAnchor} : {}),
    linkDestination,
    diagnosticClassifications,
    effectiveVisibility: decisionStatus === "confirmed_visible" ? "direct" : undefined,
    decisionStatus,
    reasons,
  };
}

function presentationTypeForCandidate(
  candidate: Pick<RawGeometryCandidate, "layer" | "role" | "tagName">,
): ConsentControlPresentationType {
  const role = candidate.role?.toLowerCase();
  if (
    candidate.tagName === "button" ||
    candidate.tagName === "input" ||
    role === "button"
  ) {
    return "dedicated_button";
  }
  if (candidate.tagName === "a" || role === "link") {
    return candidate.layer === "first_layer" ? "inline_link" : "persistent_link";
  }
  return "unknown";
}

function classifyCandidate(
  candidate: RawGeometryCandidate,
  observationRecipe: string | undefined,
  linkDestination: ConsentControlLinkDestination | undefined,
): ConsentControlLabelClassification {
  const input = {
    observationRecipe,
    linkRole: candidate.role,
    linkDestination,
    label: candidate.label,
    ariaLabel: candidate.ariaLabel,
    title: candidate.title,
    value: candidate.value,
    contextText: candidate.contextText,
    scopeText: candidate.scopeText,
    scopeKind: candidate.scopeKind,
    adjacentText: candidate.adjacentText,
    hasConsentContext: CONSENT_CONTEXT_PATTERN.test(candidate.contextText),
    hasPreferenceContext:
      candidate.layer === "preference_center" ||
      MULTILINGUAL_PREFERENCE_CONTEXT_PATTERN.test(candidate.contextText),
    localeHints: localeHintsForCandidate(candidate),
  };
  const visibleAccessibleConflict = classifyVisibleAccessibleIntentConflict(candidate, input);
  if (visibleAccessibleConflict) {
    return visibleAccessibleConflict;
  }
  const productionClassification = classifyConsentControlLabelWithLocaleFallback(input);
  if (productionClassification.intent !== "unknown") {
    return productionClassification;
  }
  const supplementalClassification = classifyConsentControlLabelWithLocaleFallback({
    ...input,
    classifierProfile: "multilingual_v1",
  });
  const productionCreditworthy = [
    candidate.label,
    candidate.ariaLabel,
    candidate.title,
    candidate.value,
  ].some((labelValue) => isProductionCreditworthySupplementalConsentControlClassification(
    labelValue,
    supplementalClassification,
  ));
  return productionCreditworthy
    ? supplementalClassification
    : productionClassification;
}

function classifyVisibleAccessibleIntentConflict(
  candidate: RawGeometryCandidate,
  context: Pick<
    ConsentControlLabelClassifierInput,
    "contextText" | "hasConsentContext" | "hasPreferenceContext" | "localeHints"
  >,
): ConsentControlLabelClassification | null {
  const visibleLabel = normalizeLabel(candidate.label);
  const accessibleLabel = normalizeLabel(candidate.ariaLabel ?? "");
  if (!visibleLabel || !accessibleLabel || visibleLabel === accessibleLabel) {
    return null;
  }
  const visibleClassification = classifyConsentControlLabelWithLocaleFallback({
    ...context,
    label: candidate.label,
  });
  const accessibleClassification = classifyConsentControlLabelWithLocaleFallback({
    ...context,
    label: candidate.ariaLabel,
  });
  if (
    visibleClassification.intent === "unknown" ||
    accessibleClassification.intent === "unknown" ||
    visibleClassification.intent === accessibleClassification.intent
  ) {
    return null;
  }
  return {
    intent: "unknown",
    semanticRole: "unknown",
    confidence: Math.min(
      visibleClassification.confidence,
      accessibleClassification.confidence,
      0.5,
    ),
    reasonCodes: [
      "visible_accessible_intent_conflict",
      `visible_intent_${visibleClassification.intent}`,
      `accessible_intent_${accessibleClassification.intent}`,
    ],
    contextSatisfied:
      visibleClassification.contextSatisfied && accessibleClassification.contextSatisfied,
  };
}

function classifyConsentControlLabelWithLocaleFallback(
  input: ConsentControlLabelClassifierInput,
): ConsentControlLabelClassification {
  const classification = classifyConsentControlLabel(input);
  if (
    classification.intent !== "unknown" ||
    !input.localeHints?.length ||
    input.hasConsentContext !== true
  ) {
    return classification;
  }

  const localeFallback = classifyConsentControlLabel({
    ...input,
    localeHints: undefined,
  });
  if (localeFallback.intent === "unknown") {
    return classification;
  }
  return {
    ...localeFallback,
    reasonCodes: [
      ...localeFallback.reasonCodes,
      "document_locale_mismatch_recovered",
    ],
  };
}

function diagnosticClassificationsForCandidate(candidate: RawGeometryCandidate): ConsentControlDiagnosticClassification[] | undefined {
  const hasConsentContext = MULTILINGUAL_DIAGNOSTIC_CONSENT_CONTEXT_PATTERN.test(candidate.contextText);
  const hasPreferenceContext = hasConsentContext &&
    (candidate.layer === "preference_center" || MULTILINGUAL_PREFERENCE_CONTEXT_PATTERN.test(candidate.contextText));
  const classifierContextText = hasConsentContext || hasPreferenceContext ? candidate.contextText : "";
  const classification = classifyConsentControlLabel({
    observationRecipe: knownCmpObservationRecipe(candidate.selectorHint, candidate.containerSelectorHint),
    label: candidate.label,
    ariaLabel: candidate.ariaLabel,
    title: candidate.title,
    value: candidate.value,
    contextText: classifierContextText,
    scopeText: candidate.scopeText,
    scopeKind: candidate.scopeKind,
    linkRole: candidate.role,
    linkDestination: candidate.linkHref !== undefined ? classifyConsentControlLinkDestination(candidate.linkHref, candidate.frameUrl) : undefined,
    classifierProfile: "multilingual_v1",
    hasConsentContext,
    hasPreferenceContext,
    localeHints: localeHintsForCandidate(candidate),
  });
  if (classification.intent === "unknown") {
    return undefined;
  }
  if (isLoosePageChromeDiagnostic(candidate, classification)) {
    return undefined;
  }
  return [{
    classifierProfile: "multilingual_v1",
    intent: classification.intent,
    actionType: actionTypeForClassification(classification, candidate),
    matchedTerm: classification.matchedTerm,
    matchedLocale: classification.matchedLocale,
    matchStrength: classification.matchStrength,
    classifierRegistryVersion: classification.registryVersion,
    classifierReasonCodes: classification.reasonCodes,
    classifierConfidence: classification.confidence,
    classifierVariant: classification.variant,
    productionCredit: false,
  }];
}

function localeHintsForCandidate(candidate: RawGeometryCandidate): SupportedPrivacyEvidenceLocale[] | undefined {
  const normalized = candidate.localeHint?.trim().toLowerCase().replace(/_/g, "-");
  if (!normalized) return undefined;
  const baseLocale = normalized.split("-", 1)[0];
  return baseLocale && isSupportedPrivacyEvidenceLocale(baseLocale) ? [baseLocale] : undefined;
}

function isLoosePageChromeDiagnostic(
  candidate: RawGeometryCandidate,
  classification: ConsentControlLabelClassification,
) {
  const matchedTerm = normalizeLabel(classification.matchedTerm ?? "");
  const label = normalizeLabel(candidate.label);
  const genericContextualTerms = new Set([
    "instellingen",
    "voorkeuren",
    "keuzes",
    "ustawienia",
    "preferencje",
    "opcje",
  ]);
  return classification.matchStrength === "contextual" &&
    (classification.matchedLocale === "nl" || classification.matchedLocale === "pl") &&
    genericContextualTerms.has(matchedTerm) &&
    label === matchedTerm &&
    !candidate.containerSelectorHint;
}

function actionTypeForClassification(
  classification: ConsentControlLabelClassification,
  candidate: RawGeometryCandidate,
): ConsentControlGeometryActionType {
  if (
    classification.intent === "options" &&
    classification.matchStrength === "direct" &&
    ["cookie consent tool", "consent choices"].includes(
      classification.matchedTerm?.trim().toLocaleLowerCase() ?? ""
    )
  ) {
    return classification.variant === "save_preferences" ? "save_preferences" : "manage_preferences";
  }
  if (candidate.tagName === "a" && POLICY_LINK_PATTERN.test(candidate.label)) {
    return "policy_link";
  }
  if (classification.intent === "accept") {
    return "accept_all";
  }
  if (classification.intent === "reject") {
    if (
      classification.variant === "reject_with_subscription" ||
      classification.variant === "reject_with_payment"
    ) {
      return "other";
    }
    return "reject_all";
  }
  if (classification.intent === "privacy_opt_out") {
    return "do_not_sell_share";
  }
  if (classification.intent === "options") {
    if (
      classification.matchStrength === "contextual" &&
      isStaticTextContextualOptionsCandidate(candidate)
    ) {
      return "other";
    }
    return classification.variant === "save_preferences" ? "save_preferences" : "manage_preferences";
  }
  return "other";
}

function isStaticTextContextualOptionsCandidate(candidate: RawGeometryCandidate): boolean {
  if (
    candidate.semanticallyInteractive ||
    INTERACTIVE_TAG_NAMES.has(candidate.tagName) ||
    INTERACTIVE_ROLE_PATTERN.test(candidate.role ?? "")
  ) {
    return false;
  }
  return STATIC_TEXT_TAG_NAMES.has(candidate.tagName);
}

function decisionStatusForCandidate(
  candidate: RawGeometryCandidate,
  actionType: ConsentControlGeometryActionType,
  classification: ConsentControlLabelClassification,
  reasons: string[],
): ConsentControlDecisionStatus {
  const opacity = Number.parseFloat(candidate.computedStyle.opacity || "1");
  if (!candidate.enabled) {
    reasons.push("control_disabled");
    return "disabled";
  }
  if (
    candidate.computedStyle.display === "none" ||
    candidate.computedStyle.visibility === "hidden" ||
    opacity <= 0.05 ||
    candidate.boundingBox.width <= 0 ||
    candidate.boundingBox.height <= 0
  ) {
    reasons.push("hidden_or_zero_area");
    return "hidden";
  }
  if (candidate.layer === "footer" || actionType === "policy_link") {
    reasons.push("footer_or_policy_link");
    return "footer_or_policy_link";
  }
  if (candidate.clippedByScrollableAncestor) {
    reasons.push("clipped_by_scrollable_ancestor");
    return "clipped";
  }
  if (candidate.layer === "preference_center" && actionType !== "accept_all" && actionType !== "reject_all") {
    reasons.push("preference_center_or_deeper_layer");
    return "deeper_layer";
  }
  if (!candidate.intersectsViewport) {
    reasons.push("outside_viewport");
    return "dom_present_not_visible";
  }
  if (!candidate.occlusion.center && candidate.occlusion.checkedPoints > 0) {
    reasons.push("covered_at_center_point");
    return "covered";
  }
  if (
    actionType === "other" &&
    classification.variant !== "reject_with_subscription" &&
    classification.variant !== "reject_with_payment"
  ) {
    reasons.push("unclassified_control");
    return "ambiguous";
  }
  reasons.push("visible_first_layer_candidate");
  return "confirmed_visible";
}

function summarizeConsentControlGeometry(
  candidates: ConsentControlCandidateEvidence[],
  cmp: ConsentControlCmpEvidence,
): ConsentControlGeometryArtifact["summary"] {
  const confirmedFirstLayer = candidates.filter((candidate) =>
    candidate.decisionStatus === "confirmed_visible" && candidate.layer === "first_layer"
  );
  const firstLayerAccept = confirmedFirstLayer.some((candidate) => candidate.actionType === "accept_all");
  const firstLayerReject = confirmedFirstLayer.some((candidate) => candidate.actionType === "reject_all");
  const firstLayerOptions = confirmedFirstLayer.some((candidate) => candidate.actionType === "manage_preferences");
  const limitations = candidates
    .filter((candidate) =>
      candidate.actionType === "accept_all" ||
      candidate.actionType === "reject_all" ||
      candidate.actionType === "manage_preferences"
    )
    .filter((candidate) => candidate.decisionStatus !== "confirmed_visible")
    .filter((candidate) => {
      if (!candidate.visualProxyCandidateId) {
        return true;
      }

      const visualProxy = candidates.find((other) => other.candidateId === candidate.visualProxyCandidateId);
      return visualProxy?.decisionStatus !== "confirmed_visible" ||
        visualProxy.effectiveVisibility !== "visible_via_actionable_proxy";
    })
    .map((candidate) => `${candidate.actionType}:${candidate.label}:${candidate.decisionStatus}`)
    .slice(0, 12);
  if (candidates.some((candidate) =>
    candidate.classifierReasonCodes.includes("visible_accessible_intent_conflict")
  )) {
    limitations.unshift("visible_accessible_intent_conflict");
  }
  const observedCount = [firstLayerAccept, firstLayerReject, firstLayerOptions].filter(Boolean).length;
  if (cmp.detected && observedCount === 0) {
    limitations.unshift("cmp_detected_without_visible_first_layer_controls");
  }
  return {
    firstLayerAccept,
    firstLayerReject,
    firstLayerOptions,
    cmpDetected: cmp.detected,
    cmpName: cmp.name,
    confidence: Math.min(0.98, 0.55 + observedCount * 0.12 + (cmp.detected ? 0.1 : 0)),
    limitations,
  };
}

function normalizeLabel(label: string): string {
  return label.replace(/\s+/g, " ").trim().toLowerCase();
}

function collectConsentGeometryInPage(input: {
  cookieScriptAccept?: {selector: string; ids: string};
  cookieScriptReject?: {selector: string; ids: string};
  candidateLimit: number;
  containerLimit: number;
  consentPatternSource: string;
  controlLabelPatternSource: string;
  additionalControlLabelPatternSource: string;
  standaloneSaleSharingLabelSource: string;
  registrySelectors: string[];
  registryGlobals: string[];
  namedRejectRecipes: (NonNullable<(typeof KNOWN_CMP_REGISTRY)[number]["rejectLabelBoundNecessaryOnly"]> & { provider: string })[];
  initialOptionalOffCloseRecipes: NonNullable<(typeof KNOWN_CMP_REGISTRY)[number]["initialOptionalOffCloseObservation"]>[];
  nonFirstLayerSurfaceSelector: string;
  aemFooterLinkSelector: string;
  drupalAcceptBannerSelector?: string;
  drupalRejectScope?: {bannerSelector: string; controlSelector: string};
  nonVisitorSurfaces: readonly { origin: string; selector: string }[];
}, selectExactButton?: typeof exactNativeConsentButtonSelector): RawGeometryCapture {
  const globalWithNameHelper = globalThis as typeof globalThis & { __name?: <T>(target: T) => T };
  globalWithNameHelper.__name ??= function(target) {
    return target;
  };
  const isExcludedSurface = (element: Element): boolean => {
    if (element.closest(input.nonFirstLayerSurfaceSelector)) return true;
    const view = element.ownerDocument.defaultView;
    return Boolean(view && view !== view.top && input.nonVisitorSurfaces.some(rule =>
      view.location.origin === rule.origin && element.closest(rule.selector)));
  };
  const maxText = 1_200;
  const maxHtml = 2_000;
  const deepRootCache = new WeakMap<ParentNode, ParentNode[]>();
  // This collector is synchronous: reuse reads only inside this one document
  // snapshot. Repeating composed-tree queries and rendered-label reads for
  // every candidate can otherwise monopolize a busy page's renderer, even
  // after the caller's geometry timeout has expired.
  const queryCache = new WeakMap<ParentNode, Map<string, Element[]>>();
  const textCache = new WeakMap<Element, string>();
  const labelCache = new WeakMap<Element, string>();
  const textContextRootCache = new WeakMap<Element, Element | null>();
  const contextVisibilityCache = new WeakMap<Element, boolean>();
  // No awaits or live-DOM writes occur in this collector. Cache only within
  // this snapshot; later captures must re-read changing banners and visibility.
  const styleCache = new WeakMap<Element, CSSStyleDeclaration>();
  const rectCache = new WeakMap<Element, ConsentControlRect>();
  const selectorCache = new WeakMap<Element, Map<boolean, string>>();
  const readableTextCache = new WeakMap<Element, Array<{ parent: Element; text: string; interactive: boolean }>>();
  const viewport = {
    width: window.innerWidth,
    height: window.innerHeight,
  };
  const consentPattern = new RegExp(input.consentPatternSource, "iu");
  const controlLabelPattern = new RegExp(input.controlLabelPatternSource, "iu");
  const additionalControlLabelPattern = new RegExp(input.additionalControlLabelPatternSource, "iu");
  const containerSelector = [
    "[role='dialog']",
    "[aria-modal='true']",
    "[id*='cookie' i]",
    "[class*='cookie' i]",
    "[id*='banner' i]",
    "[class*='banner' i]",
    "[id*='consent' i]",
    "[class*='consent' i]",
    "[id*='onetrust' i]",
    "[class*='onetrust' i]",
    "[id*='optanon' i]",
    "[class*='cmp' i]",
    "[id*='cmp' i]",
    "[id*='privacy' i]",
    "[class*='privacy' i]",
    ...input.registrySelectors,
  ].join(",");
  const controlSelector = [
    "button",
    "[role='button']",
    "a",
    "[onclick]",
    "[tabindex]",
    "[class*='btn' i]",
    "[class*='button' i]",
    "[class*='action' i]",
    "[class*='cursor-pointer' i]",
    "[class*='didomi-components-button' i]",
    "[class*='didomi-button' i]",
    "[id*='didomi' i][class*='accept' i]",
    "[id*='didomi' i][class*='reject' i]",
    "[data-testid*='button' i]",
    "[data-testid*='accept' i]",
    "[data-testid*='reject' i]",
    "input[type='button']",
    "input[type='submit']",
    "input[type='checkbox']",
    "input[type='radio']",
  ].join(",");

  const namedConsentRegions = deepQuerySelectorAll("section[aria-label], [role='region'][aria-label], [role='group'][aria-label]")
    .filter(element => consentPattern.test(element.getAttribute("aria-label") || ""));
  const visibleElementCache = new WeakMap<Element, boolean>();
  function potentiallyVisibleFirstLayer(element: Element): boolean {
    const cached = visibleElementCache.get(element);
    if (cached !== undefined) return cached;
    const box = rectFor(element);
    const style = styleFor(element);
    const visible = box.width > 0 && box.height > 0 && intersects(box, viewportRect()) &&
      style.display !== "none" && style.visibility !== "hidden";
    visibleElementCache.set(element, visible);
    return visible;
  }
  // Native modal dialogs need no explicit ARIA role. Bind the notice through
  // the modal itself when nested wrappers exceed the generic ancestor limit.
  const nativeConsentDialogs = new Set(deepQuerySelectorAll("dialog:modal").filter(dialog =>
    !dialog.querySelector("form,dialog[open],[role='dialog'],[role='alertdialog']") &&
    /\b(?:we|(?:this|our) (?:web)?site) use(?:s)? cookies\b/i.test(readableTextFor(dialog)
      .filter(part => !part.interactive).map(part => part.text).join(" ").slice(0, 1000))));
  const allContainerElements = [...new Set([...deepQuerySelectorAll(containerSelector), ...namedConsentRegions, ...nativeConsentDialogs])]
    .filter((element) => {
      const tagName = element.tagName.toLowerCase();
      const role = (element.getAttribute("role") || "").toLowerCase();
      return (
        !isExcludedSurface(element) &&
        !isPageChromeContext(element) &&
        tagName !== "html" &&
        tagName !== "body" &&
        tagName !== "head" &&
        tagName !== "style" &&
        tagName !== "script" &&
        tagName !== "button" &&
        tagName !== "a" &&
        tagName !== "input" &&
        tagName !== "select" &&
        tagName !== "textarea" &&
        role !== "button" &&
        role !== "link"
      );
    })
    .filter((element) => consentPattern.test(compactText([
      deepText(element),
      element.getAttribute("aria-label") || "",
      element.getAttribute("id") || "",
      element.getAttribute("class") || "",
    ].join(" "))))
    .filter((element, index, list) => {
      const box = rectFor(element);
      return box.width > 0 || box.height > 0 || index < Math.min(4, list.length);
    })
    .sort((a, b) => Number(potentiallyVisibleFirstLayer(b)) - Number(potentiallyVisibleFirstLayer(a)));
  // Spend the same slots on independent visible regions before redundant
  // nested wrappers. The omitted-region/control checks below remain intact;
  // this never completes a genuinely truncated inventory.
  const independentRegions: Element[] = [];
  const remainingContainers: Element[] = [];
  for (const element of allContainerElements) {
    if (independentRegions.length < input.containerLimit && potentiallyVisibleFirstLayer(element) &&
      !independentRegions.some(parent => parent.contains(element))) independentRegions.push(element);
    else remainingContainers.push(element);
  }
  const prioritizedContainerElements = [...independentRegions, ...remainingContainers];
  const containers = prioritizedContainerElements.slice(0, input.containerLimit)
    // Only retained containers need selector identities and sanitized clones.
    .map(containerFor);

  function containerFor(element: Element) {
      const box = rectFor(element);
      return {
        element,
        evidence: {
          selectorHint: selectorHintFor(element, true),
          role: attr(element, "role"),
          ariaLabel: attr(element, "aria-label"),
          id: attr(element, "id"),
          classes: attr(element, "class")?.slice(0, 240),
          layer: nativeConsentDialogs.has(element) ? "first_layer" : layerFor(element, box),
          textExcerpt: deepText(element).slice(0, maxText),
          htmlExcerpt: sanitizeHtmlExcerpt(element, maxHtml),
          boundingBox: box,
          intersectsViewport: intersects(box, viewportRect()),
        } satisfies RawGeometryContainer,
      };
  }
  // A fixed, first-viewport privacy launcher can have no surrounding consent copy.
  // Admit only a narrow same-document anchor with an actual handler and physical exposure.
  const standaloneLabel = new RegExp(input.standaloneSaleSharingLabelSource, "i");
  const possibleStandaloneAnchors = window === window.top
    ? document.querySelectorAll<HTMLAnchorElement>('a[href="#"][onclick]') : [];
  const standaloneAnchors = possibleStandaloneAnchors.length <= 48 ? Array.from(possibleStandaloneAnchors).filter(element => {
    if (isExcludedSurface(element) || !standaloneLabel.test(compactText(element.innerText)) ||
        element.matches('[target],[download],[aria-labelledby]') || typeof element.onclick !== "function" ||
        element.closest('footer,[role="contentinfo"],header,nav,article,aside,main,form,dialog,[role="dialog"],[aria-modal="true"],[aria-hidden="true"],[aria-disabled="true"]')) return false;
    const role = element.getAttribute("role");
    const aria = compactText(element.getAttribute("aria-label") ?? "");
    if (role && role !== "link" || aria && aria.toLowerCase() !== compactText(element.innerText).toLowerCase()) return false;
    const box = rectFor(element), style = styleFor(element);
    return style.position === "fixed" && style.pointerEvents !== "none" && box.width >= viewport.width / 2 &&
      box.height >= 12 && box.height <= Math.min(96, viewport.height / 4) && Math.abs(box.bottom - viewport.height) <= 2 &&
      contextTextIsReadable(element);
  }) : [];
  const standaloneOwner = standaloneAnchors.length === 1 ? standaloneAnchors[0] : undefined;
  const documentControls = deepQuerySelectorAll(controlSelector)
    .filter(element => !isExcludedSurface(element))
    .filter((element) => {
      const label = labelFor(element);
      const attrs = compactText([
        label,
        element.getAttribute("id") || "",
        element.getAttribute("class") || "",
        element.getAttribute("aria-label") || "",
        element.getAttribute("title") || "",
      ].join(" "));
      // Include canonical labels omitted by the narrower discovery vocabulary,
      // but only with independent readable consent prose. A localized account
      // action must not gain consent meaning merely by entering the inventory.
      return controlLabelPattern.test(attrs) || consentPattern.test(attrs) ||
        (additionalControlLabelPattern.test(label) && Boolean(nearestTextContextRoot(element, consentPattern, label)));
    })
    .slice(0, 800);
  // Retain the same bounded, independent consent prose used by classification
  // when a banner has no consent-specific id/class. A label alone cannot create
  // a scope. Never substitute the document, page chrome, or an article/main.
  // Action consumers still require exact live scope/control identity, a unique
  // canonical action, viewport hit testing and the existing authorization proof.
  for (const element of documentControls) {
    if (containers.length >= input.containerLimit) break;
    if (!isSemanticallyInteractive(element) ||
      !(controlLabelPattern.test(labelFor(element)) || additionalControlLabelPattern.test(labelFor(element))) ||
      nearestContainerIndex(element, containers) !== undefined) continue;
    const root = nearestTextContextRoot(element, consentPattern, labelFor(element));
    if (root && selectorUniquelyTargetsElement(selectorHintFor(root, true), root)) {
      containers.push(containerFor(root));
    }
  }
  const containerControlInventories = containers.map((container) => deepQuerySelectorAll(controlSelector, container.element).sort((a, b) => Number(potentiallyVisibleFirstLayer(b)) - Number(potentiallyVisibleFirstLayer(a))));
  const containerControls = containerControlInventories.flatMap(controls => controls.slice(0, 80));
  const seenControlElements = new Set<Element>();
  const controlElements = [...(standaloneOwner ? [standaloneOwner] : []), ...containerControls, ...documentControls].filter((element) => {
    if (isExcludedSurface(element) || seenControlElements.has(element)) {
      return false;
    }
    seenControlElements.add(element);
    return true;
  });

  // Inspect visibility for every candidate, but bound detailed geometry for hidden
  // preference-center controls. All potentially visible controls still participate
  // in the retained-candidate coverage check below.
  let hiddenDiagnosticCount = 0;
  const detailedControlElements = controlElements.filter(element =>
    potentiallyVisibleFirstLayer(element) || hiddenDiagnosticCount++ < 8);
  const unboundedCandidates = detailedControlElements
    .map((element) => candidateFor(element, containers, viewport, consentPattern))
    .filter((candidate): candidate is RawGeometryCandidate => Boolean(candidate))
    .sort((left, right) => candidatePriority(right) - candidatePriority(left));
  const candidates = unboundedCandidates.slice(0, input.candidateLimit);
  const domSelectors = input.registrySelectors.filter((selector) => {
    try {
      // Reuse the composed-tree roots already inspected for controls. A CMP
      // inside an open shadow root must not disappear from its own inventory.
      return deepRootsFor(document).some(root => Boolean(root.querySelector(selector)));
    } catch {
      return false;
    }
  });

  const hasDrupalButtonScope = (bannerSelector: string | undefined, controlSelector: string) => {
    const button = bannerSelector && window === window.top ? document.querySelector(bannerSelector) : null;
    return button instanceof HTMLButtonElement && !button.form && !button.closest("form") &&
      !button.hasAttribute("form") && !button.hasAttribute("formaction") &&
      (button.type === "button" || !button.hasAttribute("type")) &&
      !button.querySelector("a[href]") && document.querySelectorAll("#sliding-popup").length === 1 &&
      document.querySelectorAll(controlSelector).length === 1;
  };
  return {
    inventoryLimited: unboundedCandidates.slice(input.candidateLimit).some(candidate =>
        candidate.layer === "first_layer" && candidate.intersectsViewport && candidate.enabled &&
        candidate.boundingBox.width > 0 && candidate.boundingBox.height > 0 &&
        candidate.computedStyle.display !== "none" && candidate.computedStyle.visibility !== "hidden") ||
      // Nested vendor wrappers are covered by their retained ancestor's
      // inventory. Actual control/candidate overflow remains independently limited.
      prioritizedContainerElements.slice(input.containerLimit).some(element => potentiallyVisibleFirstLayer(element) &&
        !containers.some(container => container.element.contains(element))) ||
      documentControls.length >= 800 || containerControlInventories.some(controls => controls.slice(80).some(potentiallyVisibleFirstLayer)),
    documentReadyState: document.readyState,
    ...(hasDrupalButtonScope(input.drupalAcceptBannerSelector, "button.agree-button")
      ? { drupalNativeAccept: true } : {}),
    ...(input.drupalRejectScope && hasDrupalButtonScope(input.drupalRejectScope.bannerSelector, input.drupalRejectScope.controlSelector)
      ? { drupalNativeReject: true } : {}),
    pageUrl: window.location.href,
    viewport,
    scripts: Array.from(document.scripts).map((script) => script.src).filter(Boolean).slice(0, 80),
    cookieNames: safeCookieNames(),
    globals: input.registryGlobals.filter(name => Object.hasOwn(window, name)).concat(
      (() => {
        const settings = (window as typeof window & {
          drupalSettings?: Record<string, unknown>;
        }).drupalSettings;
        return settings && typeof settings.eu_cookie_compliance === "object"
          ? ["drupalSettings.eu_cookie_compliance"]
          : [];
      })(),
    ),
    domSelectors,
    textSnippets: [
      compactText(document.body?.innerText || "").slice(0, 2_000),
      ...containers.map((container) => container.evidence.textExcerpt.slice(0, 500)),
    ],
    containers: containers.map((container) => container.evidence),
    candidates,
  };

  function candidateFor(
    element: Element,
    containerItems: Array<{ element: Element; evidence: RawGeometryContainer }>,
    viewportValue: { width: number; height: number },
    contextPattern: RegExp,
  ): RawGeometryCandidate | null {
    if (isStaticTextOnlyControlCandidate(element)) {
      return null;
    }
    // Some CMPs add a class such as `button-row` to a wrapper that contains
    // the real actionable controls. Retaining that wrapper creates a composite
    // label (for example, "Manage settingsReject Accept") and can consume the
    // candidate budget before its child buttons are considered. Keep the
    // actual interactive descendants. A wrapper's tabindex supports keyboard
    // focus, but does not make its composite prose an action. Preserve explicit
    // custom actions and standalone focusable controls.
    if (!hasExplicitActionSemantics(element) && hasInteractiveDescendant(element)) {
      return null;
    }
    const label = labelFor(element);
    const cookieScript = element.id === "cookiescript_accept" ? input.cookieScriptAccept
      : element.id === "cookiescript_reject" ? input.cookieScriptReject : undefined;
    const exactCookieScriptControl = cookieScript && window === window.top &&
      element.getRootNode() === document && element.matches(cookieScript.selector) &&
      document.querySelectorAll(cookieScript.ids).length === 2;
    const aemFooterLink = Boolean(element.closest(input.aemFooterLinkSelector));
    const containerIndex = aemFooterLink ? undefined : nearestContainerIndex(element, containerItems);
    const contextRoot = typeof containerIndex === "number" ? containerItems[containerIndex]?.element : nearestContextRoot(element, contextPattern);
    const consentfulContextRoot = nearestTextContextRoot(element, contextPattern, label);
    const genericContext = compactText(
      consentfulContextRoot ? independentContextText(consentfulContextRoot, element)
        : typeof containerIndex === "number" ? readableContextText(containerItems[containerIndex]!.element) : "",
    );
    // A language picker can exhaust the generic text walk before the notice.
    // For verified choice controls, read the banner's own visible description.
    const contextText = exactCookieScriptControl &&
      !contextPattern.test(genericContext.slice(0, 1_000))
      ? cookieScriptDescription(element) || genericContext : genericContext;
    const attrs = compactText([
      label,
      element.getAttribute("id") || "",
      element.getAttribute("class") || "",
      element.getAttribute("aria-label") || "",
      element.getAttribute("title") || "",
      contextText,
    ].join(" "));
    const box = rectFor(element);
    const standaloneOcclusion = element === standaloneOwner ? occlusionFor(element, box, false) : undefined;
    const standalone = standaloneOcclusion?.center && standaloneOcclusion.checkedPoints === 5 &&
      [standaloneOcclusion.topLeft, standaloneOcclusion.topRight, standaloneOcclusion.bottomLeft,
        standaloneOcclusion.bottomRight].filter(Boolean).length >= 2;
    if (!standalone && ((!label && !contextRoot) || (!controlLabelPattern.test(attrs) && !contextPattern.test(attrs) && !contextRoot))) {
      return null;
    }
    const style = styleFor(element);
    const scrollableAncestor = nearestScrollableAncestor(element);
    const scrollableAncestorBox = scrollableAncestor ? rectFor(scrollableAncestor) : undefined;
    const clippedByScrollableAncestor = Boolean(scrollableAncestorBox && !containsRect(scrollableAncestorBox, box));
    const container = typeof containerIndex === "number" ? containerItems[containerIndex] : undefined;
    // The retained Tealium preferences anchor is an in-page control. A new
    // href (including an empty one) must go through the normal navigation check.
    return {
      frameUrl: window.location.href,
      localeHint: document.documentElement.lang || undefined,
      label: label.slice(0, 160),
      tagName: element.tagName.toLowerCase(),
      role: attr(element, "role"),
      ariaLabel: attr(element, "aria-label"),
      title: attr(element, "title"),
      value: element instanceof HTMLInputElement ? element.value.slice(0, 160) : undefined,
      inputType: element instanceof HTMLInputElement ? element.type : undefined,
      ...(standalone ? {standaloneSaleSharingAnchor:{version:"standalone_sale_sharing_anchor.v1",
        binding:"main_document_fixed_end_inline_handler"} as const} : {}),
      initialSelection: initialSelectionFor(element),
      initialSwitchRow: (() => {
        if (window!==window.top || !(element instanceof HTMLButtonElement) ||
            !element.matches('button.qc-cmp2-toggle[role="switch"][aria-labelledby="toggleDescription"]') ||
            !["true","false"].includes(element.getAttribute("aria-checked") ?? "") || element.disabled ||
            element.hasAttribute("form") || element.form || element.closest('[inert],[aria-disabled="true"]') ||
            element.getRootNode()!==document) return;
        const dialog=element.closest('#qc-cmp2-usp[role="dialog"][aria-modal="true"]');
        const section=element.closest("li.qc-cmp2-list-item.qc-cmp2-expanded");
        const wrapper=element.parentElement, row=wrapper?.parentElement;
        if (!dialog || !dialog.closest("#qc-cmp2-main") || document.querySelectorAll("#qc-cmp2-usp").length!==1 ||
            !section || !dialog.contains(section) || !section.querySelector(':scope > button.qc-cmp2-list-item-header[aria-label="Opt-Outs"]') ||
            !wrapper?.matches(".qc-cmp2-toggle-switch") || !row || row.children.length!==2 ||
            row.querySelectorAll("button,input,[role=switch]").length!==1) return;
        const label=row.querySelector(':scope > label.qc-usp-action-description[id="toggleDescription"]');
        if (!label || row.querySelectorAll("label").length!==1 || !contextTextIsReadable(label) ||
            !contextTextIsReadable(element) || !intersects(rectFor(label),viewportRect())) return;
        const text=readableContextText(label);
        if (!text || text.length>120) return;
        return {label:text,bounds:rectFor(label)};
      })(),
      settingsNoticeText: (() => {
        if (!(element instanceof HTMLButtonElement) || element.id !== "onetrust-pc-btn-handler" || window !== window.top ||
            element.getRootNode() !== document || element.disabled || element.form || element.hasAttribute("form")) return undefined;
        const banner = element.closest("#onetrust-banner-sdk");
        const dialog = element.closest('[role="alertdialog"],[role="dialog"],dialog');
        if (!banner || !dialog || !banner.contains(dialog) ||
            document.querySelectorAll("#onetrust-banner-sdk,#onetrust-policy-text,#onetrust-pc-btn-handler").length !== 3) return undefined;
        const described = dialog.getAttribute("aria-describedby")?.split(/\s+/).includes("onetrust-policy-text");
        const group = element.closest("#onetrust-button-group");
        const rightsButton = element.matches(".cookie-setting-link") &&
          label.trim().toLowerCase() === "your privacy rights" && !!group && dialog.contains(group) &&
          group.querySelectorAll("button,a[href],[role=button]").length === 1;
        const notice = described ? dialog.querySelector("p#onetrust-policy-text") :
          rightsButton ? dialog.querySelector("#onetrust-policy > div#onetrust-policy-text") : null;
        if (!notice || notice.closest('[role="alertdialog"],[role="dialog"],dialog') !== dialog ||
            !contextTextIsReadable(notice) || !intersects(rectFor(notice), viewportRect())) return undefined;
        const text = readableContextText(notice);
        return text.length <= 1600 ? text : undefined;
      })(),
      namedRejectRouting: (() => {
        const recipe = input.namedRejectRecipes.find(row => element.matches(row.controlSelector));
        const root = element.getRootNode() as Document | ShadowRoot;
        const banner = recipe && element.closest(recipe.bannerSelector);
        if (!recipe || !banner || root.querySelectorAll(recipe.bannerSelector).length !== 1 ||
            root.querySelectorAll(recipe.controlSelector).length !== 1 ||
            !(element instanceof HTMLButtonElement) || element.disabled || element.form ||
            element.closest("form") || element.hasAttribute("form") ||
            !(element.type === "button" || element.getAttribute("type") === null) ||
            !contextTextIsReadable(element) || !contextTextIsReadable(banner)) return undefined;
        return { version: "named_reject_routing.v1" as const, provider: recipe.provider,
          policyVersion: recipe.policyVersion, bannerSelector: recipe.bannerSelector, controlSelector: recipe.controlSelector };
      })(),
      selectorHint: selectorHintFor(element),
      ...(element instanceof HTMLAnchorElement &&
        element.matches("p.osano-cm-content__drawer-links a.osano-cm-link--type_manage") &&
        element.closest(".osano-cm-dialog__content")?.closest('.osano-cm-dialog[role="dialog"]')
        ? { osanoStoragePreferencesLink: true } : {}),
      exactNativeButtonSelector: selectExactButton?.(element),
      ...(exactCookieScriptControl
        ? {...(element.id === "cookiescript_accept"
            ? {exactCookieScriptAcceptVerified: true as const} : {exactCookieScriptRejectVerified: true as const}),
            cookieScriptUppercaseSourceLabel: getComputedStyle(element).textTransform === "uppercase" &&
              !element.hasAttribute("aria-label") && label.length <= 160 &&
              compactText(element.textContent ?? "").toUpperCase() === label
                ? compactText(element.textContent ?? "") : undefined} : {}),
      containerSelectorHint: container?.evidence.selectorHint,
      containerIndex,
      layer: standalone ? "first_layer" : aemFooterLink ? "footer" : container?.evidence.layer ?? layerFor(element, box),
      enabled: !(element instanceof HTMLButtonElement || element instanceof HTMLInputElement) || !element.disabled,
      semanticallyInteractive: isSemanticallyInteractive(element),
      computedStyle: {
        display: style.display,
        visibility: style.visibility,
        opacity: style.opacity,
        pointerEvents: style.pointerEvents,
        position: style.position,
        zIndex: style.zIndex,
      },
      boundingBox: box,
      viewport: viewportValue,
      intersectsViewport: intersects(box, viewportRect()),
      clippedByScrollableAncestor,
      scrollableAncestor: scrollableAncestor && scrollableAncestorBox
        ? {
          selectorHint: selectorHintFor(scrollableAncestor),
          boundingBox: scrollableAncestorBox,
        }
        : undefined,
      occlusion: standalone ? standaloneOcclusion : occlusionFor(element, box),
      contextText: contextText.slice(0, 1_000),
      scopeText: (() => {
        const scope = element.closest("p,li,[role=dialog],[role=alertdialog],dialog");
        return scope ? readableContextText(scope).slice(0, 2_000) : "";
      })(),
      scopeKind: element.closest("p,li") ? "paragraph" : "dialog",
      adjacentText: element.nextSibling?.nodeType === Node.TEXT_NODE && contextTextIsReadable(element)
        ? compactText(element.nextSibling.textContent || "").slice(0, 160) : undefined,
      linkHref: element.localName === "a" && element.namespaceURI === "http://www.w3.org/1999/xhtml"
        ? (element.getAttribute("href")?.trim() && (element as HTMLAnchorElement).href) || ""
        : undefined,
    };
  }

  // Canonical category-submit recipes read only the initial state. Missing,
  // hidden or ambiguous inputs fail closed; they never authorize a click.
  function initialSelectionFor(element: Element): InitialConsentSelection | undefined {
    // Reviewed Axeptio first-layer all-off Close variant. Every optional input
    // must have a visible label and be enabled and unchecked in the initial panel.
    // Generic Close buttons and the floating dismiss widget are never promoted.
    const root = element.getRootNode();
    const recipe = input.initialOptionalOffCloseRecipes.find(recipe => element.matches(recipe.submitSelector));
    const axeptioSubmit = recipe?.submitSelector;
    if (element instanceof HTMLButtonElement && recipe && axeptioSubmit && element.matches(axeptioSubmit) &&
      root instanceof ShadowRoot && root.mode === "open" &&
      root.querySelectorAll(axeptioSubmit).length === 1 &&
      root.querySelectorAll(recipe.widgetSelector).length === 1 &&
      root.querySelectorAll(recipe.acceptSelector).length === 1 && root.querySelectorAll(recipe.nextSelector).length === 1) {
      const panel = element.closest(recipe.categoryContainerSelector);
      if (!panel || root.querySelectorAll(recipe.categoryContainerSelector).length !== 1 ||
        panel.querySelectorAll(recipe.acceptSelector).length !== 1 || panel.querySelectorAll(recipe.nextSelector).length !== 1) return undefined;
      // The shadow root also contains Axeptio's separate floating widget toggle.
      // It is not a vendor choice and must not limit the initial panel inventory.
      const inputs = Array.from(panel.querySelectorAll(recipe.inputSelector));
      if (inputs.length < 2 || inputs.length > 24) return undefined;
      const categories = inputs.map((item, index) => ({ id: `optional_${index}`, inputType: "checkbox" as const,
        checked: (item as HTMLInputElement).checked, disabled: (item as HTMLInputElement).disabled }));
      return { recipe: "axeptio.initial_optional_off_close.v1", scopeSelector: "open_shadow_root:axeptio", submitSelector: axeptioSubmit,
        categories, complete: inputs.every(item => {
          // Axeptio renders custom switches around native checkbox inputs.
          // Bind visibility to their wrapping labels, not the native input paint.
          const label = item.closest("label");
          if (!label || !panel.contains(label)) return false;
          const box = rectFor(label), style = styleFor(label);
          return item instanceof HTMLInputElement && item.type === "checkbox" &&
            !item.hidden && Boolean(label.textContent?.trim()) && label.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
            box.width > 0 && box.height > 0 && intersects(box, viewportRect()) &&
            style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) > 0;
        }) };
    }
    const scopeSelector = "#sliding-popup .eu-cookie-compliance-banner" as const;
    const submitSelector = ".eu-cookie-compliance-categories-buttons .eu-cookie-compliance-save-preferences-button" as const;
    if (!(element instanceof HTMLButtonElement) || !element.matches(submitSelector)) return undefined;
    const scope = element.closest(scopeSelector);
    if (!scope || document.querySelectorAll(scopeSelector).length !== 1 || scope.querySelectorAll(submitSelector).length !== 1) return undefined;
    const inputs = Array.from(scope.querySelectorAll("#eu-cookie-compliance-categories input"));
    if (inputs.length === 0 || inputs.length > 24) return undefined;
    const categories = inputs.filter((item): item is HTMLInputElement => item instanceof HTMLInputElement && item.type === "checkbox")
      .map(item => ({ id: item.id.replace(/^cookie-category-/, "").slice(0, 80), inputType: "checkbox" as const, checked: item.checked, disabled: item.disabled }));
    return { recipe: "drupal_eu_cookie_compliance.initial_selection.v1", scopeSelector, submitSelector, categories,
      complete: categories.length === inputs.length && inputs.every(item => {
        const box = rectFor(item), style = styleFor(item);
        return box.width > 0 && box.height > 0 && intersects(box, viewportRect()) &&
          style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) > 0;
      }) };
  }

  function isStaticTextOnlyControlCandidate(element: Element): boolean {
    const tagName = element.tagName.toLowerCase();
    if (!/^(?:p|span|strong|em|small|h[1-6]|li|dt|dd)$/.test(tagName)) {
      return false;
    }
    const role = (element.getAttribute("role") || "").toLowerCase();
    if (role === "button" || role === "link") {
      return false;
    }
    const className = element.getAttribute("class") || "";
    const id = element.getAttribute("id") || "";
    return !(
      element.hasAttribute("onclick") ||
      /\b(?:btn|button|choice|option|preference|purpose|cursor-pointer)\b/i.test(className) ||
      /(?:btn|button|choice|option|preference|purpose)/i.test(id)
    );
  }

  function hasExplicitActionSemantics(element: Element): boolean {
    const tagName = element.tagName.toLowerCase();
    if (/^(?:a|button|input|select|textarea|summary)$/.test(tagName)) {
      return true;
    }
    const role = (element.getAttribute("role") || "").toLowerCase();
    if (/^(?:button|link|checkbox|radio|switch|tab|menuitem|option)$/i.test(role)) {
      return true;
    }
    if (element.hasAttribute("onclick")) {
      return true;
    }
    return false;
  }

  function isSemanticallyInteractive(element: Element): boolean {
    if (hasExplicitActionSemantics(element)) {
      return true;
    }
    const tabindex = element.getAttribute("tabindex");
    return tabindex !== null && Number.isFinite(Number(tabindex)) && Number(tabindex) >= 0;
  }

  function hasInteractiveDescendant(element: Element): boolean {
    return deepQuerySelectorAll(
      "button,a,input,select,textarea,summary,[role='button'],[role='link'],[role='checkbox'],[role='radio'],[role='switch'],[role='tab'],[role='menuitem'],[role='option'],[onclick],[tabindex]",
      element,
    ).some((descendant) => descendant !== element && isSemanticallyInteractive(descendant));
  }

  function isPageChromeContext(element: Element): boolean {
    return element === document.body || element === document.documentElement ||
      /^(?:nav|header|footer|aside)$/i.test(element.tagName) ||
      /^(?:navigation|contentinfo|menu|menubar)$/i.test(element.getAttribute("role") || "");
  }

  function nearestContextRoot(element: Element, pattern: RegExp): Element | undefined {
    let current: Element | null = element;
    for (let depth = 0; current && depth < 8; depth += 1) {
      if (isPageChromeContext(current)) {
        return undefined;
      }
      if (deepText(current).length <= 4_000 && pattern.test(compactText([
        deepText(current),
        current.getAttribute("id") || "",
        current.getAttribute("class") || "",
        current.getAttribute("aria-label") || "",
      ].join(" ")))) {
        return current;
      }
      current = parentElementOrHost(current);
    }
    return undefined;
  }

  function cookieScriptDescription(control: Element): string {
    const banner = control.closest("#cookiescript_injected")!;
    const notices = document.querySelectorAll("#cookiescript_description");
    const notice = notices[0];
    if (notices.length !== 1 || !notice || notice.closest("#cookiescript_injected") !== banner ||
        notice.contains(control) || control.contains(notice) || !contextTextIsReadable(notice) ||
        !intersects(rectFor(notice), viewportRect())) return "";
    return independentContextText(notice, control).slice(0, 1_000);
  }

  function independentContextText(root: Element, control: Element): string {
    return readableContextText(root, control);
  }

  function readableContextText(root: Element, control?: Element): string {
    const parts = readableTextFor(root).filter(part => !control ||
      (!composedContains(control, part.parent) && !part.interactive));
    return compactText(parts.map(part => part.text).join(" "));
  }

  function readableTextFor(root: Element) {
    const cached = readableTextCache.get(root);
    if (cached) return cached;
    const parts: Array<{ parent: Element; text: string; interactive: boolean }> = [];
    let count = 0;
    for (const textRoot of deepRootsFor(root)) {
      const walker = root.ownerDocument.createTreeWalker(textRoot, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node && count < 160; count += 1, node = walker.nextNode()) {
        const parent = node.parentElement;
        if (parent && contextTextIsReadable(parent)) {
          parts.push({parent, text: node.textContent || "",
            interactive: Boolean(parent.closest("a,button,input,[role='button'],[role='link']"))});
        }
      }
      if (count >= 160) break;
    }
    readableTextCache.set(root, parts);
    return parts;
  }

  function contextTextIsReadable(element: Element): boolean {
    const visited: Element[] = [];
    let current: Element | null = element;
    let readable = false;
    for (let depth = 0; current && depth < 64; depth += 1) {
      const cached = contextVisibilityCache.get(current);
      if (cached !== undefined) { readable = cached; break; }
      visited.push(current);
      const style = styleFor(current);
      // Read rendered consent prose for a DOM/pointer action. Accessibility
      // exposure is a separate observation; aria-hidden alone does not hide it.
      if (current.matches("script,style,noscript,template,[hidden],[inert]") ||
        style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" ||
        Number.parseFloat(style.opacity || "1") <= 0.05) break;
      current = parentElementOrHost(current);
      if (!current) readable = true;
    }
    for (const node of visited) contextVisibilityCache.set(node, readable);
    return readable;
  }

  function nearestTextContextRoot(element: Element, pattern: RegExp, label: string): Element | undefined {
    const cached = textContextRootCache.get(element);
    if (cached !== undefined) return cached ?? undefined;
    textContextRootCache.set(element, null);
    let current: Element | null = parentElementOrHost(element);
    for (let depth = 0; current && depth < 8; depth += 1) {
      if (isPageChromeContext(current)) {
        return undefined;
      }
      if (/^(?:main|article)$/i.test(current.tagName) || current.getAttribute("role") === "main") return undefined;
      const text = independentContextText(current, element);
      // Independent text is already stripped of control labels and hidden
      // descendants. Short visible consent headings can bind submit inputs too.
      if (text.length >= 8 && text.length <= 4_000 && pattern.test(text)) {
        textContextRootCache.set(element, current);
        return current;
      }
      if (/^(?:dialog|alertdialog)$/i.test(current.getAttribute("role") || "") || current.tagName === "DIALOG") return undefined;
      current = parentElementOrHost(current);
    }
    return undefined;
  }

  function candidatePriority(candidate: RawGeometryCandidate): number {
    return (
      (candidate.containerSelectorHint ? 200 : 0) +
      (candidate.layer === "first_layer" ? 120 : 0) +
      (candidate.layer === "footer" ? -120 : 0) +
      candidateVisibilityPriority(candidate) +
      (controlLabelPattern.test(candidate.label) ? 120 : 0)
    );
  }

  function candidateVisibilityPriority(candidate: RawGeometryCandidate): number {
    const opacity = Number.parseFloat(candidate.computedStyle.opacity || "1");
    const styleHidden =
      candidate.computedStyle.display === "none" ||
      candidate.computedStyle.visibility === "hidden" ||
      opacity <= 0.05;
    const hasBox = candidate.boundingBox.width > 0 && candidate.boundingBox.height > 0;
    return (
      (styleHidden ? -260 : 60) +
      (candidate.intersectsViewport ? 140 : -140) +
      (hasBox ? 100 : -180) +
      (candidate.enabled ? 0 : -40)
    );
  }

  function nearestContainerIndex(
    element: Element,
    containerItems: Array<{ element: Element; evidence: RawGeometryContainer }>,
  ): number | undefined {
    let best: {
      index: number;
      area: number;
      positiveArea: boolean;
      intersectsViewport: boolean;
      firstLayer: boolean;
    } | undefined;
    containerItems.forEach((item, index) => {
      if (!composedContains(item.element, element)) {
        return;
      }
      const box = item.evidence.boundingBox;
      const area = box.width * box.height;
      const candidate = {
        index,
        area,
        positiveArea: area > 0,
        intersectsViewport: item.evidence.intersectsViewport,
        firstLayer: item.evidence.layer === "first_layer",
      };
      if (!best || isBetterContainerMatch(candidate, best)) {
        best = candidate;
      }
    });
    return best?.index;
  }

  function isBetterContainerMatch(
    candidate: {
      area: number;
      positiveArea: boolean;
      intersectsViewport: boolean;
      firstLayer: boolean;
    },
    current: {
      area: number;
      positiveArea: boolean;
      intersectsViewport: boolean;
      firstLayer: boolean;
    },
  ): boolean {
    if (candidate.positiveArea !== current.positiveArea) {
      return candidate.positiveArea;
    }
    if (candidate.intersectsViewport !== current.intersectsViewport) {
      return candidate.intersectsViewport;
    }
    if (candidate.firstLayer !== current.firstLayer) {
      return candidate.firstLayer;
    }
    if (candidate.area > 0 && current.area > 0) {
      return candidate.area < current.area;
    }
    return false;
  }

  function labelFor(element: Element): string {
    const cached = labelCache.get(element);
    if (cached !== undefined) return cached;
    const label = readLabel(element);
    labelCache.set(element, label);
    return label;
  }

  function readLabel(element: Element): string {
    const aria = element.getAttribute("aria-label");
    const labelRoot = element.getRootNode();
    const labelledBy = (element.getAttribute("aria-labelledby") || "")
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => {
        if (labelRoot instanceof Document) {
          return labelRoot.getElementById(id);
        }
        if (labelRoot instanceof ShadowRoot) {
          return labelRoot.querySelector(`#${cssEscape(id)}`);
        }
        return document.getElementById(id);
      })
      .filter((labelElement): labelElement is HTMLElement => Boolean(labelElement))
      .map((labelElement) => compactText(labelElement.innerText || labelElement.textContent || ""))
      .filter(Boolean)
      .join(" ");
    const title = element.getAttribute("title");
    const value = element instanceof HTMLInputElement ? element.value : "";
    const visibleText = element instanceof HTMLElement ? compactText(element.innerText || "") : "";
    const text = visibleText || deepText(element);
    // Tokenized aria labels are implementation keys, not user-facing control
    // names (for example `BUTTONS.REJECT`). Prefer the rendered label while
    // retaining the token separately in ariaLabel for diagnostics.
    for (const candidate of [text, labelledBy, aria, title, value]) {
      const normalized = compactText(candidate || "");
      if (normalized && !isLocalizationToken(normalized)) {
        return normalized;
      }
    }
    return compactText(aria || labelledBy || text || title || value);
  }

  function isLocalizationToken(value: string): boolean {
    return /^[A-Za-z][A-Za-z0-9]*(?:[._:-][A-Za-z0-9_-]+)+$/.test(value) && !/\s/.test(value);
  }

  function selectorHintFor(element: Element, requireUnique = false): string {
    let cached = selectorCache.get(element);
    if (cached?.has(requireUnique)) return cached.get(requireUnique)!;
    if (!cached) { cached = new Map(); selectorCache.set(element, cached); }
    const selector = readSelectorHint(element, requireUnique);
    cached.set(requireUnique, selector);
    return selector;
  }

  function readSelectorHint(element: Element, requireUnique: boolean): string {
    const id = element.getAttribute("id");
    const testId = element.getAttribute("data-testid");
    const aria = element.getAttribute("aria-label");
    const tagName = element.tagName.toLowerCase();
    const stableCandidates = [
      id ? `#${cssEscape(id)}` : undefined,
      testId ? `[data-testid="${testId.slice(0, 80).replace(/"/g, '\\"')}"]` : undefined,
      aria ? `${tagName}[aria-label="${aria.slice(0, 80).replace(/"/g, '\\"')}"]` : undefined,
    ].filter((candidate): candidate is string => Boolean(candidate));
    for (const candidate of stableCandidates) {
      if (selectorUniquelyTargetsElement(candidate, element)) return candidate;
    }

    const classes = (element.getAttribute("class") || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 8);
    const descendantCandidates = Array.from({ length: classes.length + 1 }, (_, classCount) =>
      `${tagName}${classes
        .slice(0, classCount)
        .map((item) => `.${cssEscape(item)}`)
        .join("")}`
    );
    const ancestors: Element[] = [];
    let ancestor = element.parentElement;
    while (ancestor && ancestors.length < 4) {
      ancestors.push(ancestor);
      ancestor = ancestor.parentElement;
    }
    const stableAncestorSelectors = ancestors.flatMap((candidateAncestor) => {
      const ancestorTag = candidateAncestor.tagName.toLowerCase();
      const ancestorId = candidateAncestor.getAttribute("id");
      const ancestorTestId = candidateAncestor.getAttribute("data-testid");
      const ancestorAria = candidateAncestor.getAttribute("aria-label");
      const ancestorClasses = (candidateAncestor.getAttribute("class") || "")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 8);
      const classCandidates = Array.from(
        { length: ancestorClasses.length },
        (_, index) => `${ancestorTag}${ancestorClasses
          .slice(0, index + 1)
          .map((item) => `.${cssEscape(item)}`)
          .join("")}`,
      );
      return [
        ancestorId ? `#${cssEscape(ancestorId)}` : undefined,
        ancestorTestId
          ? `[data-testid="${ancestorTestId.slice(0, 80).replace(/"/g, '\\"')}"]`
          : undefined,
        ancestorAria
          ? `${ancestorTag}[aria-label="${ancestorAria.slice(0, 80).replace(/"/g, '\\"')}"]`
          : undefined,
        ...classCandidates,
      ].filter((candidate): candidate is string => Boolean(candidate) &&
        selectorUniquelyTargetsElement(candidate!, candidateAncestor));
    });
    for (const ancestorSelector of stableAncestorSelectors) {
      for (const descendantSelector of descendantCandidates) {
        const candidate = `${ancestorSelector} ${descendantSelector}`;
        if (
          selectorUniquelyTargetsElement(candidate, element) ||
          (!requireUnique && selectorUniquelyTargetsElementByLabel(candidate, element))
        ) return candidate;
      }
    }
    for (let classCount = 1; classCount <= classes.length; classCount += 1) {
      const candidate = `${tagName}${classes
        .slice(0, classCount)
        .map((item) => `.${cssEscape(item)}`)
        .join("")}`;
      if (selectorUniquelyTargetsElement(candidate, element)) return candidate;
    }

    if (requireUnique) {
      // Capture a bounded structural identity in this document. Label-unique
      // selectors cannot bind a container because multiple nested divs can
      // carry identical consent text. Validate every path against the live node.
      let current: Element | null = element;
      let path = "";
      for (let depth = 0; current && depth < 12; depth += 1) {
        const tag = current.tagName.toLowerCase();
        const siblings = current.parentElement
          ? Array.from(current.parentElement.children).filter((node) => node.tagName === current!.tagName)
          : [];
        const segment = `${tag}:nth-of-type(${Math.max(1, siblings.indexOf(current) + 1)})`;
        path = path ? `${segment} > ${path}` : segment;
        if (path.length > 512) break;
        if (selectorUniquelyTargetsElement(path, element)) return path;
        current = current.parentElement;
      }
    }

    // A non-unique hint remains useful for retained diagnostics. Consumers
    // that may interact with the control must re-resolve it and fail closed.
    return stableCandidates[0] ??
      `${tagName}${classes.slice(0, 2).map((item) => `.${cssEscape(item)}`).join("")}`;
  }

  function selectorUniquelyTargetsElement(selector: string, element: Element): boolean {
    try {
      const matches = deepQuerySelectorAll(selector).slice(0, 2);
      return matches.length === 1 && matches[0] === element;
    } catch {
      return false;
    }
  }

  function selectorUniquelyTargetsElementByLabel(selector: string, element: Element): boolean {
    try {
      const expectedLabel = compactText(labelFor(element)).toLowerCase();
      if (!expectedLabel) return false;
      const labelMatches = deepQuerySelectorAll(selector)
        .filter((candidate) => compactText(labelFor(candidate)).toLowerCase() === expectedLabel)
        .slice(0, 2);
      return labelMatches.length === 1 && labelMatches[0] === element;
    } catch {
      return false;
    }
  }

  function layerFor(element: Element, box: ConsentControlRect): ConsentControlGeometryLayer {
    const text = compactText([
      element.getAttribute("id") || "",
      element.getAttribute("class") || "",
      element.getAttribute("aria-label") || "",
      deepText(element),
    ].join(" ")).toLowerCase();
    const style = styleFor(element);
    if (
      element.getAttribute("role") === "dialog" ||
      element.getAttribute("aria-modal") === "true" ||
      ((style.position === "fixed" || style.position === "sticky") && consentPattern.test(text))
    ) {
      return "first_layer";
    }
    if (hasFirstLayerAncestor(element)) {
      return "first_layer";
    }
    const structuralScope = compactText([
      element.getAttribute("id") || "",
      element.getAttribute("class") || "",
    ].join(" ")).toLowerCase();
    // A notice can explain that preferences are available in the footer.
    // That prose does not place this notice or its controls in the footer.
    if (element.closest("footer,[role='contentinfo']") || /\bfooter\b|legal-footer|functional-footer/.test(structuralScope)) {
      return "footer";
    }
    if (/preference center|privacy choices|manage preferences|ot-pc|pc-sdk|settings-form|change-settings|paramètres des cookies/i.test(text)) {
      return "preference_center";
    }
    if (
      element.getAttribute("role") === "dialog" ||
      element.getAttribute("aria-modal") === "true" ||
      style.position === "fixed" ||
      style.position === "sticky" ||
      box.top < viewport.height * 0.95
    ) {
      return "first_layer";
    }
    return "page_body";
  }

  function hasFirstLayerAncestor(element: Element): boolean {
    let current = parentElementOrHost(element);
    for (let depth = 0; current && depth < 24; depth += 1) {
      if (current === document.body || current === document.documentElement) {
        return false;
      }
      const style = styleFor(current);
      if (
        current.getAttribute("role") === "dialog" ||
        current.getAttribute("role") === "alertdialog" ||
        current.getAttribute("aria-modal") === "true" ||
        style.position === "fixed" ||
        style.position === "sticky"
      ) {
        return true;
      }
      current = parentElementOrHost(current);
    }
    return false;
  }

  function rectFor(element: Element): ConsentControlRect {
    const cached = rectCache.get(element);
    if (cached) return cached;
    const rect = element.getBoundingClientRect();
    const result = {
      x: round(rect.x),
      y: round(rect.y),
      width: round(rect.width),
      height: round(rect.height),
      top: round(rect.top),
      right: round(rect.right),
      bottom: round(rect.bottom),
      left: round(rect.left),
    };
    rectCache.set(element, result);
    return result;
  }

  function styleFor(element: Element): CSSStyleDeclaration {
    const cached = styleCache.get(element);
    if (cached) return cached;
    const style = window.getComputedStyle(element);
    styleCache.set(element, style);
    return style;
  }

  function viewportRect(): ConsentControlRect {
    return {
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height,
      top: 0,
      right: viewport.width,
      bottom: viewport.height,
      left: 0,
    };
  }

  function intersects(a: ConsentControlRect, b: ConsentControlRect): boolean {
    return a.width > 0 && a.height > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function containsRect(outer: ConsentControlRect, inner: ConsentControlRect): boolean {
    return inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom;
  }

  function nearestScrollableAncestor(element: Element): Element | undefined {
    let current = parentElementOrHost(element);
    while (current && current !== document.body && current !== document.documentElement) {
      const style = styleFor(current);
      const overflow = `${style.overflow} ${style.overflowX} ${style.overflowY}`;
      if (/(auto|scroll|hidden|clip)/.test(overflow) && (current.scrollHeight > current.clientHeight || current.scrollWidth > current.clientWidth)) {
        return current;
      }
      current = parentElementOrHost(current);
    }
    return undefined;
  }

  function occlusionFor(element: Element, box: ConsentControlRect, allowAncestor = true): ConsentControlOcclusionCheck {
    const points = [
      ["center", box.left + box.width / 2, box.top + box.height / 2],
      ["topLeft", box.left + 2, box.top + 2],
      ["topRight", box.right - 2, box.top + 2],
      ["bottomLeft", box.left + 2, box.bottom - 2],
      ["bottomRight", box.right - 2, box.bottom - 2],
    ] as const;
    const result = {
      center: false,
      topLeft: false,
      topRight: false,
      bottomLeft: false,
      bottomRight: false,
      checkedPoints: 0,
      hitSelectorHints: [] as string[],
    };
    for (const [key, x, y] of points) {
      if (x < 0 || y < 0 || x > viewport.width || y > viewport.height) {
        continue;
      }
      result.checkedPoints += 1;
      const hit = document.elementFromPoint(x, y);
      const matches = Boolean(hit && (hit === element || composedContains(element, hit) || allowAncestor && composedContains(hit, element)));
      result[key] = matches;
      if (hit && !matches) {
        result.hitSelectorHints.push(selectorHintFor(hit));
      }
    }
    result.hitSelectorHints = Array.from(new Set(result.hitSelectorHints)).slice(0, 5);
    return result;
  }

  function sanitizeHtmlExcerpt(element: Element, maxLength: number): string {
    const clone = element.cloneNode(true) as Element;
    clone.querySelectorAll("script,style,noscript,svg,path,img,video,canvas").forEach((child) => child.remove());
    clone.querySelectorAll("*").forEach((child) => {
      for (const attribute of Array.from(child.attributes)) {
        if (/^(href|src|srcset|poster|action)$/i.test(attribute.name)) {
          child.setAttribute(attribute.name, redactUrl(attribute.value));
        } else if (/value/i.test(attribute.name)) {
          child.setAttribute(attribute.name, "[redacted]");
        }
      }
    });
    return compactText(clone.outerHTML).slice(0, maxLength);
  }

  function deepQuerySelectorAll(selector: string, root: ParentNode = document): Element[] {
    let queries = queryCache.get(root);
    const cached = queries?.get(selector);
    if (cached) return cached;
    if (!queries) { queries = new Map(); queryCache.set(root, queries); }
    const results: Element[] = [];
    const seen = new Set<Element>();
    for (const node of deepRootsFor(root)) {
      for (const element of Array.from(node.querySelectorAll(selector))) {
        if (!seen.has(element)) {
          seen.add(element);
          results.push(element);
        }
      }
    }
    queries.set(selector, results);
    return results;
  }

  function deepRootsFor(root: ParentNode): ParentNode[] {
    const cached = deepRootCache.get(root);
    if (cached) {
      return cached;
    }
    const roots: ParentNode[] = [];
    const seenRoots = new Set<ParentNode>();
    function visit(node: ParentNode, depth: number) {
      if (depth > 4) {
        return;
      }
      if (seenRoots.has(node)) {
        return;
      }
      seenRoots.add(node);
      roots.push(node);
      // querySelectorAll excludes the root itself. A context read rooted at a
      // shadow host must include its own open root under the same depth cap.
      if (node instanceof Element && node.shadowRoot) visit(node.shadowRoot, depth + 1);
      for (const element of Array.from(node.querySelectorAll("*"))) {
        if (element.shadowRoot) {
          visit(element.shadowRoot, depth + 1);
        }
      }
    }
    visit(root, 0);
    deepRootCache.set(root, roots);
    return roots;
  }

  function deepText(element: Element): string {
    const cached = textCache.get(element);
    if (cached !== undefined) return cached;
    const textParts: string[] = [element.textContent || ""];
    for (const root of deepRootsFor(element).slice(1)) {
      textParts.push(root.textContent || "");
    }
    const text = compactText(textParts.join(" "));
    textCache.set(element, text);
    return text;
  }

  function parentElementOrHost(element: Element): Element | null {
    if (element.parentElement) {
      return element.parentElement;
    }
    const root = element.getRootNode();
    return root instanceof ShadowRoot && root.host instanceof Element ? root.host : null;
  }

  function composedContains(container: Element, element: Element): boolean {
    let current: Element | null = element;
    while (current) {
      if (current === container) {
        return true;
      }
      current = parentElementOrHost(current);
    }
    return false;
  }

  function redactUrl(value: string): string {
    try {
      const url = new URL(value, window.location.href);
      url.search = "";
      url.hash = "";
      return url.toString();
    } catch {
      return "[redacted-url]";
    }
  }

  function compactText(value: string): string {
    return value.replace(/\s+/g, " ").trim();
  }

  function attr(element: Element, name: string): string | undefined {
    return element.getAttribute(name)?.slice(0, 240) || undefined;
  }

  function safeCookieNames(): string[] {
    try {
      return document.cookie.split(";").flatMap((item) => {
        const name = item.trim().split("=")[0];
        return name ? [name] : [];
      }).slice(0, 80);
    } catch {
      return [];
    }
  }

  function round(value: number): number {
    return Math.round(value * 100) / 100;
  }

  function cssEscape(value: string): string {
    return value.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character}`);
  }
}
