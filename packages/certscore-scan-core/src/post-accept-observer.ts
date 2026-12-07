import { acceptWithdrawalEligibility } from "./withdrawal-eligibility.js";
import { observePostAcceptWithdrawal, unavailableWithdrawal, withdrawalContinuationBudgetMs } from "./post-accept-withdrawal.js";
import { captureKlaroBaseline, type KlaroBaseline } from "./klaro-consent-state.js";
import { observeLocalKlaroWithdrawal, unavailableLocalKlaroWithdrawal, type LocalKlaroWithdrawal } from "./local-klaro-withdrawal.js";
import { ALMA_AXEPTIO_ACCEPT_CONTROL, BRADESCO_SEGUROS_ACCEPT_CONTROL, REGISTERED_ONETRUST_ACCEPT_CONTROLS, REVIEWED_COOKIE_ACCEPT_CONTROLS } from "@certscore/contracts";
import { dispatchWorkerDiscoveredConsentControl } from "./cmp-action-control-proof.js";
import { takePreparedConsentActionPage, type PreparedConsentActionPage, type DeferredConsentProof } from "./consent-action-browser";
import { cmpActionRecipeEnabled } from "./cmp-action-recipe-policy.js";
import { COOKIE_SCRIPT_ACCEPT_ROLE_SELECTOR, expectedMoodMediaLanding } from "./cookiescript-reject-selector.js";
import { observeCookieScriptReload } from "./cookiescript-reload-persistence.js";
import { getKnownCmpDefinitionByName } from "@website-signal-risk-scanner/shared";
import {armOsanoNavigationAccept} from "./osano-navigation-accept.js";
import { choiceRequestRole, DAFITI_ADOPT_ACCEPT_CONTROL, CAIA_ACCEPT_CONTROL } from "@certscore/contracts";
import {captureOsanoReceiptBaseline,readVerifiedOsanoReceipt,type OsanoReceiptBaseline} from "./osano-consent-receipt.js";
import {requireWithinActionBoundary, ActionOperationStopped} from "./action-operation-boundary.js";
import {readWithinActionBoundary as readWithinAcceptDeadline} from "./action-operation-boundary.js";
import { isPendingFormBootstrap } from "./post-accept-form-load.js";
import { installDeferredConsentReadiness, primeDeferredConsentReadiness, waitForDeferredConsentReadiness } from "./deferred-consent-readiness.js";
import { createConsentActionFrameBinding } from "./consent-action-frame-binding.js";
import type { CookieYesLegacyBaseline } from "./cookieyes-legacy-consent-state.js";
import {installConsentReceiptCapture,receiptCaptureToken,retainReceiptCookies} from './consent-receipt-capture.js';
import { isComplianzControl } from "./complianz-consent-state.js";
import { CMP_PASSIVE_EVENT_INIT_SCRIPT, installCmpPassiveDiagnostics } from "./cmp-passive-diagnostics.js";
import { retainNotificationAcknowledgment, type ExistingApiRead } from "./notification-acknowledgment.js";
import { installOneTrustSdkSourceCapture } from "./onetrust-sdk-source.js";
import { confirmationDiagnostics } from "./consent-confirmation-diagnostics.js";
import { firstVerifiedConsentRead } from "./consent-confirmation-read.js";
import { createConsentCookieReadGate } from "./consent-cookie-read-gate.js";
import { armResolvedBorlabsDeferredDialogReveal, installBorlabsDeferredDialogReveal } from "./borlabs-passive-dialog-reveal.js";
import { waitForConsentDocumentOrNamedControl, isRegisteredLoadingConsentRecipe } from "./consent-document-readiness.js";
import { appendResolverDiagnostic, canonicalResolverDiagnostic } from "./consent-action-resolver-diagnostics.js";
import { buildObservedActionSourceProof } from "./observed-action-source-proof.js";
import { installActionDomStorageCapture } from "./action-dom-storage-capture.js";
import { readActionWriteCapture, buildActionWriteCoverage } from "./action-main-document-write-coverage.js";
import { createActionRequestRetention } from "./action-request-retention.js";
import { LATE_FORM_CAPTURE_EXTENSION_MS, startAfterAcceptClickFormSnapshots, startRegisteredPostAcceptFormSnapshots } from "./post-accept-form-snapshots.js";
import type { FormSnapshotReviewer } from "./collection-surface-snapshots.js";
import { startPostAcceptFormCapture } from "./post-accept-form-capture.js";
import { isScopedSitsBorlabsControl, scopedAcceptClickWindowMs } from "./scoped-consent-action-window.js";
import { readConsentActionLabelFields } from "./consent-action-label-fields.js";
import { expectedCookieUseName, genericConsentActionLabelSupported } from "./consent-action-label-eligibility.js";
import { terminalConsentDecisionRead } from "./terminal-consent-decision.js";
import { inspectCustomAcceptControl, isCustomAcceptControlCandidate, sameCustomAcceptControlBinding } from "./custom-accept-control.js";
import { CONSENT_ACTIONABILITY_TRIAL_MS, CONSENT_ACTION_RECIPE_CANDIDATE_MAX, prioritizeConsentActionRecipes, consentActionBindingDeadline, findRetainedNativeConsentControl, matchRetainedControlBeforeTrial, liveConsentActionCmp, type RetainedNativeConsentSelector } from "./consent-action-recipe-priority.js";
import type { ActionTcfData } from "./consent-action-tcf-state.js";
import { captureOneTrustBaseline, oneTrustBaselineLimitation, type OneTrustBaseline } from "./onetrust-consent-state.js";
import { decodeTcfV2PurposeConsents, readConsentActionTcfData } from "./consent-action-tcf-state.js";
import { canonicalConsentSurfacePresent, inspectConsentScopeInteraction, distinctActionTargets, hasActionControlStructure } from "./cmp-action-target.js";
import { finishOptionalRuntimeGraph, installRuntimeGraphCapture } from "./runtime-evidence-graph-capture.js";
import { finishAfterActionWindow } from "./after-action-capture.js";
import {
  CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT,
  ACCEPT_REQUEST_RETENTION_POLICY,
  consentReceiptChangeValue,
  isKlaroLoopbackCanaryPage,
  POST_ACCEPT_DEFAULT_OBSERVATION_WINDOW_MS,
  postAcceptEvidencePacketSchema,

  type ConsentActionControlProof,
  type CustomAcceptControlBinding,
  type PostAcceptEvidencePacket,
  type PostAcceptNetworkRequest,
  type PostAcceptObservation,
  type PostAcceptRegistration,
  type PostAcceptStorageWrite,
  type PostRefusalInteractionAuthorization,
  type PostRefusalInteractionDiagnostics,
  type PostRefusalStorageItem,
  type PostRefusalTcfState,
} from "@certscore/contracts";
import { captureGoogleConsentModeRequest, resolveCanonicalVendor } from "@certscore/vendor-resolver";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  chromium,
  type Browser,
  type BrowserContext,
  type Frame,
  type Locator,
  type Page,
  type Request,
} from "playwright";
import {
  chromiumContextOptions,
  chromiumLaunchOptions,
} from "./playwright-runtime.js";
import {
  authorizePostRefusalTarget,
  bindPostRefusalBrowserResolvedExactTarget,
  committedConsentServerRedirect,
  type ResolvedPostRefusalScanTargetAuthorization,
} from "./post-refusal-target-authorization.js";
import {
  postRefusalStorageIdentityHash,
  classifyNavigationFailure,
  inspectRecoverableCommittedDocument,
} from "./post-refusal-observer.js";
import { installPublicNetworkGuardRoute, isScopedLiveKlaroChoiceVisit, isScopedProductionKlaroReturn, type ProductionKlaroReturnScope, localKlaroFixtureOrigin } from "./public-network-guard.js";
import { installWebBotAuthRoute } from "./web-bot-auth-routing.js";
import { diagnoseCmpActionCoverage } from "./cmp-action-coverage.js";
import {
  closedShadowAccessibleControlAvailable,
  dispatchClosedShadowAccessibleControl,
  resolveScopedAccessibleControl,
  type CmpAccessibleActionResolution,
} from "./cmp-accessible-action.js";
import { readCmpApiConsentSnapshot, type CmpApiConsentSnapshot } from "./cmp-api-consent-state.js";
import { evaluateCmpApiConfirmation } from "./cmp-api-confirmation.js";
import { acceptFirstLayerProofMatches, dispatchWithAcceptFirstLayerProof, type AcceptFirstLayerProof } from "./accept-first-layer-gate.js";
import { DRUPAL_ACCEPT_RECIPE } from "./drupal-consent-overflow-geometry.js";
import { assertConsentActionDispatchAllowed, buildConsentActionControlProof, consentActionLabelNeedsRediscovery, revealBradescoAccept, waitForTransparentConsentControl } from "./cmp-action-control-proof.js";
import { captureCookieYesConfirmationBaseline, matchingStateWriteTime, readActionStateWrites, verifiedCanonicalStateWrite, verifiedCookieDecision, verifiedChangedOneTrustDecision, type SemanticState } from "./consent-action-semantic-state.js";
import {
  captureConsentControlGeometry,
  type ConsentControlCandidateEvidence,
} from "./consent-control-geometry.js";
import { matchesCanonicalCmpCookieName } from "./cmp-cookie-name.js";
import {
  cmpRecipeRequiresViewportHitTarget,
  dispatchLocatorClickWithVerifiedGeometry,
  inspectLocatorActionability,
  inspectLocatorConsentReadiness,
  locatorEnabledWithinDeadline,
  locatorActionabilitySupportsVerifiedDispatch,
  locatorHasViewportHitTarget,
  waitForLocatorVerifiedGeometry,
  type ConsentControlReadOptions,
} from "./cmp-control-actionability.js";
import {
  installConsentActionDiscovery,
  type ConsentActionDiscovery,
} from "./consent-action-discovery.js";
import { actionStorageCollectionDiagnostics, normalizeActionStorageSnapshot, type ActionStorageCollectionDiagnostics } from "./action-storage-snapshot.js";

type ResolverSnapshot = Omit<NonNullable<PostRefusalInteractionDiagnostics["resolver"]>["snapshots"][number], "attempt" | "elapsedMs">;
type ResolverReporter = (snapshot: ResolverSnapshot) => void;

const POST_ACCEPT_SOURCE = "post_accept_observer";
const MAX_REQUESTS = 96;
const MAX_STORAGE_ITEMS = 96;
const ACCEPT_RESULT_FINALIZATION_RESERVE_MS = 250;
const ACCEPT_EXACT_CLICK_WINDOW_MS = 500;
export const POST_ACCEPT_EARLY_SIGNAL_SETTLE_MS = 350;
const NON_ESSENTIAL_PURPOSES = new Set([
  "advertising",
  "analytics",
  "performance_monitoring",
  "session_replay",
  "tag_management",
]);

export interface PostAcceptActionRecipe {
  artifactVersion: "certscore.post_accept_action_recipe.v1";
  recipeId: string;
  cmpId?: string;
  resolverMethod?:
    | "local_fixture_recipe"
    | "cmp_registry_recipe"
    | "tcf_api_cmp_registry_recipe"
    | "owned_site_recipe"
    | "canonical_consent_control_registry_recipe";
  controlSelector: string;
  /** Exact canonical label used only to disambiguate one geometry-derived selector. */
  controlExpectedNormalizedLabel?: string;
  customControlBinding?: CustomAcceptControlBinding;
  accessibleControl?: CmpAccessibleActionResolution;
  runtimeUrlPatternSources?: string[];
  controlFrameUrl?: string;
  bannerSelector?: string;
  bannerFrameUrl?: string;
  confirmation:
    | {
        kind: "local_storage_equals";
        key: string;
        expectedValue: string;
      }
    | {
        kind: "tcf_purposes_granted_or_cmp_cookie_changed";
        purposeIds: number[];
        cookieName: string;
      }
    | {
        kind: "tcf_purposes_granted_or_cmp_storage_keys_changed";
        purposeIds: number[];
        storageType: "local_storage" | "session_storage";
        keys: string[];
      }
    | {
        kind: "cmp_cookie_values_equal";
        cookies: Array<{
          expectedValue: string;
          name: string;
          path: string;
          domain?: string;
        }>;
      }
    | {
        kind: "cmp_cookie_changed";
        cookieName: string;
      }
    | {
        kind: "cmp_cookie_names_changed";
        cookieNames: string[];
      }
    | {
        kind: "cmp_api_consent_state_changed";
        provider: "termly" | "transcend" | "borlabs" | "osano" | "hubspot" | "drupal_eu_cookie" | "didomi" | "cookie_information" | "cookiescript" | "finsweet";
      }
    | {
        kind: "canonical_accept_transition";
        controlSelector: string;
        controlFrameUrl?: string;
        bannerSelector: string;
        bannerFrameUrl?: string;
      };
}

export interface PostAcceptObserverInput {
  /** Collect a separate withdrawal receipt after freezing Accept on the admitted loopback fixture. */
  onLocalKlaroWithdrawal?: (receipt: LocalKlaroWithdrawal) => void;
  /** When enabled, decide from frozen Accept evidence before opening preferences. */
  requireWithdrawalActivity?: boolean;
  /** Existing Accept lane entry points enable the bounded same-session continuation. */
  observeWithdrawal?: boolean;
  onWithdrawalReady?: () => void;
  withdrawalDeadlineAtMs?: number;
  /** Transfer saved state in memory after a completed loopback withdrawal. */
  onLocalKlaroWithdrawalState?: (state: Awaited<ReturnType<BrowserContext["storageState"]>>) => void;
  localLiveKlaroChoiceScanId?: string;
  productionKlaroReturn?: ProductionKlaroReturnScope;
  /** Bounded operational diagnostics; never consent evidence. */
  onDiagnosticStage?: (stage: string) => void;
  formSnapshotReviewer?: FormSnapshotReviewer;
  runtimeGraph?: { scanId: string; mode: "capture_only" | "project" };
  scanId: string;
  parentScanId?: string;
  url: string;
  normalizedUrl?: string;
  recipe: PostAcceptActionRecipe;
  recipeCandidates?: PostAcceptActionRecipe[];
  recipeSetId?: string;
  /**
   * For a runtime-identified CMP, use the canonical consent-control inventory
   * before its registered selector. For a non-CMP first layer, the same
   * canonical inventory may provide the bounded best attempt. Confirmation
   * still requires retained post-action evidence; classification alone never
   * confirms acceptance.
   */
  /** Child crawl actions may only operate on their admitted exact document. */
  crawlPageExactUrl?: string;
  allowCanonicalAcceptDiscovery?: boolean;
  /** Default-off exact-element proof/dispatch hardening for paired calibration. */
  boundControlDispatch?: boolean;
  onWorkerDiscoveredClick?: (event: {
    control: ConsentActionControlProof;
    recheckedAtMs: number;
    dispatchedAtMs: number;
    completedAtMs: number;
    deadlineAtMs: number;
  }) => void;
  /** Local coordinator proof for the fail-closed pre-click prototype. */
  firstLayerProof?: AcceptFirstLayerProof;
  onAcceptGateFinalRecheck?: (outcome: "passed" | "failed") => void;
  /** Completed trusted input on the original exact control, independent of follow-up. */
  onExactAcceptClickCompleted?: (event: {
    control: ConsentActionControlProof;
    dispatchedAtMs: number;
    completedAtMs: number;
  }) => void;
  scanStartedAtMs?: number;
  dispatchDelayMs?: number;
  observationWindowMs?: number;
  /** Artifact-only calibration may finish the existing configured window after a positive. */
  requireFullConfiguredWindow?: boolean;
  /** Keep the full after-click inventory for the caller's bounded Accept visit. */
  retainConfirmedAfterClickInventory?: boolean;
  confirmationTimeoutMs?: number;
  actionSearchTimeoutMs?: number;
  resultBudgetMs?: number;
  browser?: Browser;
  preparedActionPage?: PreparedConsentActionPage;
  deferredProof?: DeferredConsentProof<AcceptFirstLayerProof>;
  signal?: AbortSignal;
  /** Legacy preparation notification; it does not establish input dispatch. */
  onLifecycleEvent?: (event: { type: "action_dispatched"; atMs: number }) => void;
  /** Input attempt committed; notification runs after the dispatch call settles. */
  onActionDispatchCommitted?: (event: { type: "action_dispatched"; atMs: number }) => void;
  onLateFormDetected?: () => void;
  outDir?: string;
  interactionAuthorization: PostRefusalInteractionAuthorization;
  productionProjectable?: boolean;
}

type CapturedRequest = {
  choiceRole?: ReturnType<typeof choiceRequestRole>;
  measurementStatus?: number;
  request: Request;
  requestId: string;
  startedAtEpochMs: number;
  completedAtEpochMs?: number;
  inFlightAtAcceptanceRegistration: boolean;
};

type InstrumentedStorageWrite = {
  cookieAssignment?: string;
  documentUrl?: string;
  deletion?: boolean;
  value?: string;
  storageType: "cookie" | "local_storage" | "session_storage";
  name: string;
  observedAtEpochMs: number;
  sequence: number;
};

type TcfDataSnapshot = {
  apiSource?: "addEventListener" | "getTCData";
  purposeEvidence?: ActionTcfData["purposeEvidence"];
  eventStatus?: string;
  purposeConsents: Record<string, boolean>;
  success: boolean;
  tcStringHash?: string;
  tcStringParseStatus: PostRefusalTcfState["tcStringParseStatus"];
  tcStringPurposeConsents: Record<string, boolean>;
};

type ConfirmationBaseline =
  | {
      kind: "canonical_accept_transition";
      controlVisible: boolean;
      surfacePresent: boolean;
      complianzControlBound?: boolean;
      klaroBaseline?: KlaroBaseline;
      bannerStateHash?: string;
      pageUrl: string;
    }
  | { kind: "local_storage_equals"; lastSequence: number }
  | { kind: "cmp_cookie_changed"; cookieStateHash?: string; cookieYesLegacyBaseline?: CookieYesLegacyBaseline }
  | { kind: "cmp_cookie_names_changed"; cookieStateHashes: Record<string, string | undefined> }
  | {
      kind: "cmp_api_consent_state_changed";
      canonicalState?: string;
      configurationSha256?: string;
      osanoReceiptBaseline?: OsanoReceiptBaseline;
      eventSequence: number;
      apiRead?: ExistingApiRead;
    }
  | {
      kind: "tcf_purposes_granted_or_cmp_cookie_changed";
      snapshot?: TcfDataSnapshot;
      cookieStateHash?: string;
      oneTrustBaseline?: OneTrustBaseline;
      cookieInformationBaseline?: CmpApiConsentSnapshot;
    }
  | {
      kind: "tcf_purposes_granted_or_cmp_storage_keys_changed";
      snapshot?: TcfDataSnapshot;
      storageStateHashes: Record<string, string | undefined>;
      lastSequence: number;
    }
  | { kind: "cmp_cookie_values_equal"; stateHashes: Record<string, string | undefined> };

type ConfirmationState = {
  oneTrustGroupEvidence?: SemanticState["oneTrustGroupEvidence"];
  cookieYesLegacyReceiptEvidence?: SemanticState["cookieYesLegacyReceiptEvidence"];
  complianzReceiptEvidence?: SemanticState["complianzReceiptEvidence"];
  osanoReceiptEvidence?: SemanticState["osanoReceiptEvidence"];
  tcfApiSource?: "addEventListener" | "getTCData";
  tcfPurposeEvidence?: ActionTcfData["purposeEvidence"];
  observedAtEpochMs?: number;
  stateHash: string;
  witnessType:
    | "cmp_storage_state"
    | "cmp_api_state"
    | "tcf_user_action_complete"
    | "cmp_cookie_state"
    | "canonical_acceptance_state";
  key?: string;
  expectedState: string;
};

export async function runPostAcceptObserver(
  input: PostAcceptObserverInput,
): Promise<PostAcceptEvidencePacket> {
  const recipes = validatedRecipes(input);
  const recipeSetId = input.recipeSetId?.slice(0, 160) || recipes[0]!.recipeId;
  const authorizationScanId = input.parentScanId ?? input.scanId;
  const initialFirstLayerProof = input.firstLayerProof;
  const deferredProof = input.deferredProof;
  if (deferredProof && (initialFirstLayerProof || !input.preparedActionPage || !input.signal ||
      input.interactionAuthorization.kind !== "scan_target_resolution")) {
    throw new Error("accept_early_navigation_not_authorized");
  }
  if (initialFirstLayerProof && (!initialFirstLayerProof.exactSelector ||
    !acceptFirstLayerProofMatches(initialFirstLayerProof, authorizationScanId, input.url, Date.now()))) {
    throw new Error("accept_first_layer_proof_missing_invalid_or_expired");
  }
  let effectiveAuthorization:
    | PostRefusalInteractionAuthorization
    | ResolvedPostRefusalScanTargetAuthorization = input.interactionAuthorization;
  let observationTargetUrl = input.url;
  let authorizedExactTargetUrl: string | undefined;
  if (input.interactionAuthorization.kind !== "scan_target_resolution") {
    const authorization = authorizePostRefusalTarget(
      input.url,
      input.interactionAuthorization,
      authorizationScanId,
    );
    if (!authorization.authorized) {
      throw new Error(`Post-Accept target authorization failed closed: ${authorization.reason}.`);
    }
    authorizedExactTargetUrl = normalizeTargetUrl(input.url);
  }

  const stage = (name: string) => { try { input.onDiagnosticStage?.(name); } catch { /* Diagnostics cannot alter the action. */ } };
  const branchStartedAtMs = Date.now();
  const parentScanStartedAtMs = input.scanStartedAtMs ?? branchStartedAtMs;
  const resultBudgetMs = boundedMs(input.resultBudgetMs, 0, 0, 30_000);
  let resultBudgetDeadlineAtMs = resultBudgetMs > 0 && !deferredProof
    ? branchStartedAtMs + resultBudgetMs
    : undefined;
  const resultBudgetAbortController = new AbortController();
  let resultBudgetExhausted = false;
  let resultBudgetTimer: NodeJS.Timeout | undefined;
  let lateFormBudgetExtended = false;
  const scheduleResultBudget = () => {
    if (resultBudgetTimer) clearTimeout(resultBudgetTimer);
    if (resultBudgetDeadlineAtMs === undefined) return;
    resultBudgetTimer = setTimeout(() => {
      resultBudgetExhausted = true;
      resultBudgetAbortController.abort(new Error("Post-Accept observer result budget exhausted."));
    }, Math.max(0, resultBudgetDeadlineAtMs - Date.now()));
    resultBudgetTimer.unref?.();
  };
  scheduleResultBudget();
  const extendResultBudgetForLateForm = () => {
    if (resultBudgetDeadlineAtMs === undefined) return undefined;
    if (!lateFormBudgetExtended && !resultBudgetAbortController.signal.aborted && !input.signal?.aborted) {
      resultBudgetDeadlineAtMs += LATE_FORM_CAPTURE_EXTENSION_MS;
      lateFormBudgetExtended = true;
      scheduleResultBudget();
      try { input.onLateFormDetected?.(); } catch { /* Progress reporting cannot change observed evidence. */ }
    }
    return resultBudgetDeadlineAtMs;
  };
  let deferredPrimingController: AbortController | undefined;
  const sourceFrameBinding = createConsentActionFrameBinding();
  const baseSignal = resultBudgetMs === 0
    ? input.signal
    : input.signal
      ? AbortSignal.any([input.signal, resultBudgetAbortController.signal])
      : resultBudgetAbortController.signal;
  const effectiveSignal = AbortSignal.any([sourceFrameBinding.signal, ...(baseSignal ? [baseSignal] : [])]);
  const captureConfirmationBaseline = (...args: Parameters<typeof readCaptureConfirmationBaseline>) => operation(() => readCaptureConfirmationBaseline(...args));
  const operation = <T>(read:()=>Promise<T>, disposeLate?:(value:T)=>void|Promise<unknown>) =>
    requireWithinActionBoundary(read,resultBudgetDeadlineAtMs ?? Infinity,effectiveSignal,disposeLate).catch(error => {
      if (error instanceof ActionOperationStopped) { stage("boundary_exhausted"); resultBudgetAbortController.abort(error); }
      throw error;
    });
  const captureStorage = async (...args: Parameters<typeof collectStorageSnapshot>) => {
    args[6] ??= {deadlineAtMs: resultBudgetDeadlineAtMs ?? Infinity, signal: effectiveSignal};
    const snapshot = await collectStorageSnapshot(...args);
    if (resultBudgetDeadlineAtMs !== undefined && Date.now() >= resultBudgetDeadlineAtMs) { stage("boundary_exhausted"); resultBudgetAbortController.abort(new ActionOperationStopped()); }
    return snapshot;
  };
  const dispatchDelayMs = boundedMs(input.dispatchDelayMs, 0, 0, 10_000);
  const observationWindowMs = boundedMs(
    input.observationWindowMs,
    POST_ACCEPT_DEFAULT_OBSERVATION_WINDOW_MS,
    0,
    30_000,
  );
  const confirmationTimeoutMs = boundedMs(input.confirmationTimeoutMs, 2_000, 50, 5_000);
  const actionSearchTimeoutMs = boundedMs(input.actionSearchTimeoutMs, 13_000, 0, 15_000);
  const limitations = [
    `interaction_authorization:${input.interactionAuthorization.kind}:${input.interactionAuthorization.authorizationId}`,
    ...(input.productionProjectable === true ? [] : ["artifact_only_not_production_projectable"]),
  ];
  const timing = {
    dispatchDelayMs,
    navigationMs: 0,
    resolverMs: 0,
    confirmationMs: 0,
    observationMs: 0,
    observationEndedAtMs: undefined as number | undefined,
    observationExitReason: undefined as PostAcceptEvidencePacket["timing"]["observationExitReason"],
  };
  const diagnostics: PostRefusalInteractionDiagnostics = {
    resolver: { snapshots: [], truncated: false },
    navigation: {
      outcome: "failed",
      documentCommitted: false,
      finalUrlAuthorized: false,
    },
    click: {
      outcome: "not_attempted",
      reResolvedBeforeDispatch: false,
      confirmationCheckedAfterError: false,
    },
  };
  const preActionRequests: CapturedRequest[] = [];
  const postActionRequests: CapturedRequest[] = [];
  const postActionRetention = createActionRequestRetention(postActionRequests, CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT, ACCEPT_REQUEST_RETENTION_POLICY);
  const captureCoverage = { requestsDroppedBeforeAction: 0, requestsDroppedAfterAction: 0 };
  let networkObservationClosed = false;
  let sourceDocumentChanged = false;
  let sourcePendingAtEnd = 0;
  let sourceHookInstalledAtMs: number | undefined;
  const requestStartedAtEpochMs = new WeakMap<Request, number>();
  const retainedRequests = () => [
    ...preActionRequests.slice(0, Math.max(0, MAX_REQUESTS - postActionRequests.length)),
    ...postActionRequests,
  ];

  const activeRequestIds = new Set<string>();
  const requestIds = new WeakMap<Request, string>();
  const measurementRequests = new WeakMap<Request, CapturedRequest>();
  let nextRequestNumber = 0;
  let acceptanceRegisteredAtEpochMs: number | undefined;
  let activeRequestIdsAtAcceptanceRegistration: string[] = [];
  let actionDispatched = false;
  const boundControlDispatch = initialFirstLayerProof !== undefined || deferredProof !== undefined ||
    (!!input.onWorkerDiscoveredClick || (input.boundControlDispatch ?? process.env.CERTSCORE_AR_BOUND_CONTROL_DISPATCH_ENABLED === "1"));
  let boundControlElement: import("playwright").ElementHandle<HTMLElement | SVGElement> | undefined;
  let cancellationObservedAtMs: number | undefined;
  let observationCoverageSufficient = false;
  let selectedRecipe: PostAcceptActionRecipe | undefined;
  let actionControlProof: ConsentActionControlProof | undefined;
  let cookieScriptReload: ReturnType<typeof observeCookieScriptReload>;
  let extendFormLifecycle = () => {};
  let sharedFormEndAtMs: number | undefined;
  let formSnapshotHandle: ReturnType<typeof startRegisteredPostAcceptFormSnapshots> | undefined;
  let formSnapshotCapture: PostAcceptEvidencePacket["formSnapshotCapture"];
  let formCaptureHandle: ReturnType<typeof startPostAcceptFormCapture> | undefined;
  let formCapture: PostAcceptEvidencePacket["formCapture"];
  let afterActionCapture: PostAcceptEvidencePacket["afterActionCapture"];
  let terminalDecisionEvidence: PostAcceptEvidencePacket["terminalDecisionEvidence"];
  const confirmationDiagnostic = confirmationDiagnostics();
  let decisionEvidence: PostAcceptEvidencePacket["decisionEvidence"] = {
    policyVersion: "semantic_consent_registration.v2", decision: "unknown", basis: "unverified",
  };
  let browser = input.preparedActionPage?.browser ?? input.browser;
  let ownsBrowser = Boolean(input.preparedActionPage && !input.preparedActionPage.borrowedBrowser);
  let context: BrowserContext | undefined;
  let page: Page | undefined;
  let graphCapture: Awaited<ReturnType<typeof installRuntimeGraphCapture>> | undefined;
  let notificationAcknowledgment: import("@certscore/contracts").NotificationAcknowledgment | undefined;
  let lastHubSpotRead: ExistingApiRead | undefined;
  const recordHubSpotRead = (snapshot: import("./cmp-api-consent-state").CmpApiConsentSnapshot | undefined) => {
    lastHubSpotRead = snapshot ? {snapshot,readAtEpochMs:Date.now()} : undefined;
  };
  let receiptCapture: ReturnType<typeof installConsentReceiptCapture> | undefined;
  let passiveCmpCapture: ReturnType<typeof installCmpPassiveDiagnostics> | undefined;
  let oneTrustSdkCapture: ReturnType<typeof installOneTrustSdkSourceCapture> | undefined;
  let originDomStorageCapture: Awaited<ReturnType<typeof installActionDomStorageCapture>> | undefined;
  let actionDiscovery: ConsentActionDiscovery | undefined;
  const storageCollectionDiagnostics: { preAction?: ActionStorageCollectionDiagnostics; postAction?: ActionStorageCollectionDiagnostics } = {};

  const cancellation = () => {
    if (!effectiveSignal?.aborted) return false;
    cancellationObservedAtMs ??= elapsed(parentScanStartedAtMs);
    return true;
  };

  const remainingResultBudgetMs = (requestedMs: number) => {
    if (resultBudgetDeadlineAtMs === undefined) return requestedMs;
    return Math.max(0, Math.min(requestedMs, resultBudgetDeadlineAtMs - Date.now()));
  };

  // Await finalization before async cleanup: otherwise a validation/write failure
  // can be unhandled while the browser closes, before the Lambda caller catches.
  const writePacket = async (packet: PostAcceptEvidencePacket) => {
    if (input.outDir) {
      await mkdir(input.outDir, { recursive: true });
      await writeFile(path.join(input.outDir, "PostAcceptEvidencePacket.json"), `${JSON.stringify(packet, null, 2)}\n`, "utf8");
    }
    return packet;
  };
  const finalize = async (fields: {
    resolverFound: boolean;
    resolverReason?: string;
    registration: PostAcceptRegistration;
    preActionCapturedAtMs?: number;
    postActionCapturedAtMs?: number;
    preActionStorage?: PostRefusalStorageItem[];
    postActionStorage?: PostRefusalStorageItem[];
    requests?: PostAcceptNetworkRequest[];
    postAcceptNonEssentialRequests?: PostAcceptNetworkRequest[];
    writesAfterAccept?: PostAcceptStorageWrite[];
    mainDocumentWriteCoverage?: import("@certscore/contracts").ActionMainDocumentWriteCoverage;
    itemsCreatedOrChangedAfterAccept?: PostRefusalStorageItem[];
    postAcceptTcfState?: PostRefusalTcfState;
    observations?: PostAcceptObservation[];
  }) => {
    stage("finalization");
    if (resultBudgetExhausted) {
      cancellation();
      observationCoverageSufficient = false;
      if (!limitations.some((limitation) => limitation.startsWith("observer_result_budget_exhausted"))) {
        limitations.push("observer_result_budget_exhausted_before_packet_finalization");
      }
    }
    if (captureCoverage.requestsDroppedAfterAction > 0) limitations.push("post_action_network_capture_truncated");
    captureCoverage.requestsDroppedBeforeAction += Math.max(0, preActionRequests.length + postActionRequests.length - retainedRequests().length);
    formCapture ??= formCaptureHandle?.finish();
    const cookieScriptReloadPersistence = diagnostics.click.outcome === "completed" &&
      fields.registration.actionDispatchedAtMs !== undefined ? await cookieScriptReload?.finish() : undefined;
    const completedAtMs = Date.now();
    if (fields.registration.actionDispatchedAtMs !== undefined && diagnostics.navigation.finalUrlAuthorized && diagnostics.navigation.documentCommitted) {
      diagnostics.postClickNavigation = receiptCapture?.navigationEvidence(diagnostics.click.outcome, actionControlProof?.authorizedTargetSha256, completedAtMs);
    }
    const consentReceiptCapture=receiptCapture?.finish(selectedRecipe?.controlFrameUrl?undefined:{
      targetSha256:actionControlProof?.authorizedTargetSha256,frameIdentitySha256:actionControlProof?.frameIdentitySha256,
      clickOutcome:diagnostics.click.outcome},completedAtMs);
    const originDomStorageObservation = originDomStorageCapture?.finish(completedAtMs);
    const confirmed = fields.registration.status === "confirmed" &&
      fields.registration.acceptanceExercised &&
      fields.registration.acceptanceRegisteredAtMs !== undefined;
    const resolverRecipe = selectedRecipe ?? (recipes.length === 1 ? recipes[0] : undefined);
    const packet = postAcceptEvidencePacketSchema.parse({
      ...finishOptionalRuntimeGraph(graphCapture, "post_accept", confirmed ? undefined : "action_not_confirmed"),
      artifactVersion: "certscore.post_accept_evidence.v2",
      ...(consentReceiptCapture?{consentReceiptCapture}:{}),
      ...(cookieScriptReloadPersistence ? { cookieScriptReloadPersistence } : {}),
      confirmationDiagnostics: confirmationDiagnostic.retained(),
      ...(passiveCmpCapture ? {passiveCmpDiagnostics:passiveCmpCapture.finish(completedAtMs)} : {}),
      ...(notificationAcknowledgment ? {notificationAcknowledgment} : {}),
      ...(formCapture ? { formCapture } : {}),
      ...(formSnapshotCapture ? { formSnapshotCapture } : {}),
      ...(afterActionCapture ? { afterActionCapture } : {}),
      ...(input.observeWithdrawal ? { withdrawal: unavailableWithdrawal(
        confirmed ? "accept_activity_capture_incomplete" : "accept_not_verified") } : {}),
      ...(terminalDecisionEvidence ? { terminalDecisionEvidence } : {}),
      decisionEvidence,
      captureCoverage: { ...captureCoverage, postActionRetention: postActionRetention.summary() },
      ...(fields.mainDocumentWriteCoverage && fields.registration.actionDispatchedAtMs !== undefined ? {
        observedActionSourceProof: buildObservedActionSourceProof({
          authorization: { kind: input.interactionAuthorization.kind, authorizationId: input.interactionAuthorization.authorizationId,
            scanId: input.scanId, requestedTargetSha256: hashValue(normalizeTargetUrl(input.url)), authorizedBeforeAction: true },
          scanClockOriginAtMs: parentScanStartedAtMs, writeCoverage: fields.mainDocumentWriteCoverage, hookInstalledAtMs: sourceHookInstalledAtMs,
          actionDocumentStable: !sourceDocumentChanged, requestListenerInstalledBeforeAction: true,
          requestWindowStartedAtMs: parentScanStartedAtMs + fields.registration.actionDispatchedAtMs,
          configuredWindowMs: observationWindowMs, cancelled: effectiveSignal?.aborted === true,
          semanticDecisionConfirmed: decisionEvidence?.basis === "verified_state" && decisionEvidence.decision === "granted" && diagnostics.click.outcome === "completed",
          retention: postActionRetention.summary(), pendingCount: sourcePendingAtEnd, retainedRequestIds: postActionRequests.map(row => row.requestId),
          rows: (fields.requests ?? []).filter(row => postActionRequests.some(source => source.requestId === row.requestId)),
        })
      } : {}),
      artifactOnly: true,
      productionProjectable:
        input.productionProjectable === true && confirmed && observationCoverageSufficient &&
        Boolean(actionControlProof) && captureCoverage.requestsDroppedAfterAction === 0,
      scanId: input.scanId,
      ...(input.parentScanId ? { parentScanId: input.parentScanId } : {}),
      ...(authorizedExactTargetUrl
        ? { exactTargetSha256: hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) }
        : {}),
      targetUrl: sanitizeUrl(observationTargetUrl),
      normalizedUrl: sanitizeUrl(input.normalizedUrl ?? input.url),
      observationBranch: "accept_only",
      phase: "post_action",
      consentAction: "accept",
      ...(actionControlProof ? { actionControlProof } : {}),
      startedAt: new Date(branchStartedAtMs).toISOString(),
      completedAt: new Date(completedAtMs).toISOString(),
      resolver: {
        found: fields.resolverFound,
        method: resolverRecipe?.resolverMethod ?? "cmp_registry_recipe",
        confidence: fields.resolverFound ? 1 : 0,
        recipeId: resolverRecipe?.recipeId ?? recipeSetId,
        ...(resolverRecipe?.cmpId ? { cmpId: resolverRecipe.cmpId } : {}),
        ...(fields.resolverReason ? { reason: fields.resolverReason } : {}),
      },
      acceptanceRegistration: fields.registration,
      observationWindowMs,
      timing: {
        ...timing,
        totalMs: Math.max(0, completedAtMs - branchStartedAtMs),
        readyAtMs: elapsed(parentScanStartedAtMs, completedAtMs),
      },
      network: {
        requests: fields.requests ?? [],
        postAcceptNonEssentialRequests: fields.postAcceptNonEssentialRequests ?? [],
        activeRequestIdsAtAcceptanceRegistration,
      },
      storage: {
        collectionDiagnostics: storageCollectionDiagnostics,
        ...(originDomStorageObservation ? { originDomStorageObservation } : {}),
        ...(fields.mainDocumentWriteCoverage ? { mainDocumentWriteCoverage: fields.mainDocumentWriteCoverage } : {}),
        ...(fields.preActionCapturedAtMs !== undefined
          ? { preActionCapturedAtMs: fields.preActionCapturedAtMs }
          : {}),
        ...(fields.postActionCapturedAtMs !== undefined
          ? { postActionCapturedAtMs: fields.postActionCapturedAtMs }
          : {}),
        preAction: fields.preActionStorage ?? [],
        postAction: fields.postActionStorage ?? [],
        writesAfterAccept: fields.writesAfterAccept ?? [],
        itemsCreatedOrChangedAfterAccept: fields.itemsCreatedOrChangedAfterAccept ?? [],
      },
      ...(formSnapshotHandle?.diagnostics() ? {formImageDiagnostics:formSnapshotHandle.diagnostics()} : {}),
      ...(fields.postAcceptTcfState ? { tcf: { postAcceptState: fields.postAcceptTcfState } } : {}),
      interactionDiagnostics: diagnostics,
      observations: fields.observations ?? [],
      cancellation: {
        requested: cancellationObservedAtMs !== undefined,
        ...(cancellationObservedAtMs !== undefined ? { observedAtMs: cancellationObservedAtMs } : {}),
        outcome: cancellationObservedAtMs === undefined
          ? "not_requested"
          : actionDispatched
            ? "too_late_action_dispatched"
            : "aborted_before_action",
      },
      limitations,
    });
    return writePacket(packet);
  };

  try {
    await waitForDelay(dispatchDelayMs, effectiveSignal).catch(() => undefined);
    if (cancellation()) {
      return await finalize({
        resolverFound: false,
        resolverReason: "abort_requested_before_navigation",
        registration: unconfirmedRegistration("aborted", "abort_requested_before_navigation"),
      });
    }
    stage("browser_launch");
    if (!browser) {
      browser = await operation(() => chromium.launch(chromiumLaunchOptions({ headless: true })), value => value.close());
      ownsBrowser = true;
    }
    if (cancellation()) {
      const reason = resultBudgetExhausted
        ? "observer_result_budget_exhausted_before_navigation"
        : "abort_requested_before_navigation";
      limitations.push(reason);
      return await finalize({
        resolverFound: false,
        resolverReason: reason,
        registration: unconfirmedRegistration("aborted", reason),
      });
    }
    stage("context_setup");
    const needsPublicNetworkGuard = input.interactionAuthorization.kind === "scan_target_resolution" || !!input.crawlPageExactUrl;
    if (input.preparedActionPage) {
      ({ context, page } = takePreparedConsentActionPage(input.preparedActionPage, needsPublicNetworkGuard, "accept"));
    } else {
      context = await operation(() => browser!.newContext({ ...chromiumContextOptions(), ignoreHTTPSErrors: false }), value => value.close());
      await operation(() => installWebBotAuthRoute(context!));
      if (needsPublicNetworkGuard) await operation(() => installPublicNetworkGuardRoute(context!));
      stage("page_setup");
      page = await operation(() => context!.newPage(), value => value.close());
    }
    if (input.crawlPageExactUrl) {
      const exactUrl = input.crawlPageExactUrl;
      if (exactUrl !== input.url) throw new Error("Crawl page target mismatch");
      await operation(() => context!.route("**/*", route => {
        const request = route.request();
        return request.isNavigationRequest() && !request.frame().parentFrame() && request.url() !== exactUrl
          ? route.abort("blockedbyclient") : route.fallback();
      }));
    }
    const setupPage = page;
    await operation(async () => {
      const page = setupPage;
    passiveCmpCapture = installCmpPassiveDiagnostics(page);
    receiptCapture = installConsentReceiptCapture(page,{scanId:input.scanId,action:'accept',clockOriginAtEpochMs:parentScanStartedAtMs,signal:effectiveSignal});
    oneTrustSdkCapture = installOneTrustSdkSourceCapture(page);
    await installDeferredConsentReadiness(page);
    if (!deferredProof) await installBorlabsDeferredDialogReveal(page, observationTargetUrl);
    originDomStorageCapture = await installActionDomStorageCapture(page, observationTargetUrl, undefined, {
      onSession: session => oneTrustSdkCapture?.bindNativeSession(session, {
        deadlineAtEpochMs: resultBudgetDeadlineAtMs, signal: effectiveSignal,
      }),
    });
    if (input.runtimeGraph) graphCapture = await installRuntimeGraphCapture(page, {
      ...input.runtimeGraph, captureId: input.scanId, scenario: "post_accept", startedAt: new Date(parentScanStartedAtMs).toISOString(),
    });
    actionDiscovery = await installConsentActionDiscovery(page);
    await installStorageWriteProbe(page);
    });
    let mainNavigationRequestCount = 0;
    let latestMainNavigationUrl: string | undefined;
    page.on("framenavigated", frame => { if (actionDispatched && frame === page?.mainFrame()) sourceDocumentChanged = true; });
    page.on("request", (request) => {
      // Optional form images may continue in this session after the action
      // window closes. They must not grow or truncate its request evidence.
      if (networkObservationClosed || timing.observationEndedAtMs !== undefined) return;
      if (request.isNavigationRequest() && request.frame() === page?.mainFrame()) {
        mainNavigationRequestCount += 1;
        latestMainNavigationUrl = request.url();
      }
      const startedAtEpochMs = request.timing().startTime > 0 ? request.timing().startTime : Date.now();
      requestStartedAtEpochMs.set(request, startedAtEpochMs);
      const redirectedFrom = request.redirectedFrom();
      const ancestorStart = redirectedFrom ? requestStartedAtEpochMs.get(redirectedFrom) : undefined;
      // Preserve ancestry even when an ancestor's row exceeds the retention cap.
      if (ancestorStart !== undefined) requestStartedAtEpochMs.set(request, Math.min(startedAtEpochMs, ancestorStart));
      const bucket = actionDispatched ? postActionRequests : preActionRequests;
      if (!actionDispatched && bucket.length >= MAX_REQUESTS) {
        captureCoverage.requestsDroppedBeforeAction += 1;
        return;
      }
      const requestId = `post_accept_request_${++nextRequestNumber}`;
      const captured: CapturedRequest = {
        request, requestId, startedAtEpochMs,
        inFlightAtAcceptanceRegistration: acceptanceRegisteredAtEpochMs !== undefined &&
          ancestorStart !== undefined && ancestorStart < acceptanceRegisteredAtEpochMs,
      };
      if (actionDispatched) {
        const wasFull = bucket.length >= CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT;
        const selection = postActionRetention.offer(captured);
        if (wasFull) captureCoverage.requestsDroppedAfterAction += 1;
        if (selection.evicted) activeRequestIds.delete(selection.evicted.requestId);
        if (!selection.retained) return;
      } else bucket.push(captured);
      captured.choiceRole = choiceRequestRole(request.url(), request.method(), request.resourceType());
      if ((actionDispatched && (input.retainConfirmedAfterClickInventory || input.observeWithdrawal)) ||
          (captured.choiceRole && captured.choiceRole !== "tag_library")) measurementRequests.set(request, captured);
      requestIds.set(request, requestId);
      activeRequestIds.add(requestId);
      if (actionDispatched) extendFormLifecycle();
    });
    page.on("response", response => {
      if (networkObservationClosed || timing.observationEndedAtMs !== undefined) return;
      const captured = measurementRequests.get(response.request());
      if (captured) captured.measurementStatus = response.status();
    });
    const markCompleted = (request: Request) => {
      const requestId = requestIds.get(request);
      if (!requestId) return;
      activeRequestIds.delete(requestId);
      const captured = retainedRequests().find((entry) => entry.requestId === requestId);
      if (captured) captured.completedAtEpochMs = Date.now();
    };
    page.on("requestfinished", markCompleted);
    page.on("requestfailed", markCompleted);

    stage("navigation");
    const navigationStartedAtMs = Date.now();
    let navigationResponse: import("playwright").Response | null = null;
    try {
      const navigationTimeoutMs = remainingResultBudgetMs(15_000);
      if (navigationTimeoutMs <= 0) throw effectiveSignal?.reason ?? new Error("Post-Accept navigation budget exhausted.");
      navigationResponse = await page.goto(observationTargetUrl, { waitUntil: "commit", timeout: navigationTimeoutMs });
      diagnostics.navigation = {
        outcome: "completed",
        documentCommitted: true,
        finalUrlAuthorized: false,
      };
    } catch (error) {
      timing.navigationMs = Math.max(0, Date.now() - navigationStartedAtMs);
      if (cancellation()) {
        const reason = resultBudgetExhausted
          ? "observer_result_budget_exhausted_before_action"
          : "abort_requested_before_action";
        limitations.push(reason);
        return await finalize({
          resolverFound: false,
          resolverReason: reason,
          registration: unconfirmedRegistration("aborted", reason),
          requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
        });
      }
      const failureClass = classifyNavigationFailure(error);
      // Match Reject's committed-document recovery without another navigation
      // or settle wait. Exact-target authorization is rechecked before action.
      const recovery = await inspectRecoverableCommittedDocument(
        page, effectiveAuthorization, failureClass, authorizationScanId, 0,
      );
      diagnostics.navigation = {
        outcome: recovery.recovered ? "recovered_after_error" : "failed", failureClass,
        documentCommitted: recovery.documentCommitted, finalUrlAuthorized: recovery.finalUrlAuthorized,
        ...(recovery.recovered ? { recoveryMethod: "committed_document" as const } : {}),
      };
      if (!recovery.recovered) {
        limitations.push(`target_navigation_failed:${failureClass}`);
        return await finalize({
          resolverFound: false,
          resolverReason: "target_navigation_failed",
          registration: unconfirmedRegistration("not_attempted", "target_navigation_failed"),
          requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
        });
      }
      limitations.push(`navigation_error_after_usable_document_commit:${failureClass}`);
    }
    timing.navigationMs = Math.max(0, Date.now() - navigationStartedAtMs);

    // Discovery hooks have been observing this isolated page since commit.
    // Cross the proof boundary before any target-specific resolver or input.
    const firstLayerProof = deferredProof ? await operation(async () => {
      const proof = await deferredProof.take(effectiveSignal);
      if (!proof.exactSelector || proof.parentDispatchSha256 !== deferredProof.parentDispatchSha256 ||
          !acceptFirstLayerProofMatches(proof, authorizationScanId, input.url, Date.now())) {
        throw new Error("accept_first_layer_proof_missing_invalid_or_expired");
      }
      // The outer worker signal still bounds preparation and observation.
      // Charge the observer's action budget from proof release.
      if (resultBudgetMs > 0) {
        resultBudgetDeadlineAtMs = Date.now() + resultBudgetMs;
        scheduleResultBudget();
      }
      return proof;
    }) : initialFirstLayerProof;
    const adopt = DAFITI_ADOPT_ACCEPT_CONTROL;
    const dafitiApex = "https://dafiti.com.br/";
    const workerDiscovery = Boolean(input.onWorkerDiscoveredClick) && !firstLayerProof;
    stage("target_binding");
    if (input.interactionAuthorization.kind === "scan_target_resolution") {
      const resolutionStartedAtMs = Date.now();
      // The reviewed AdOpt control lives on the exact www homepage. An apex
      // document can commit before that redirect, so keep the original
      // resolution deadline while waiting for the registered destination.
      const expectedDafitiLanding = workerDiscovery && input.allowCanonicalAcceptDiscovery && input.url === dafitiApex
        ? adopt.targetUrl : undefined;
      const expectedLanding = expectedMoodMediaLanding(input.url, firstLayerProof?.exactSelector, firstLayerProof?.documentSha256)
        ?? expectedDafitiLanding;
      const redirectCount = Math.max(0, mainNavigationRequestCount - 1);
      const exactServerCommit = committedConsentServerRedirect({
        page, response: navigationResponse, requestedUrl: input.url, redirectCount, signal: effectiveSignal,
        documentSha256: firstLayerProof?.exactSelector ? firstLayerProof.documentSha256 : undefined,
      });
      const settled = exactServerCommit || await waitForPassiveRedirectSettle(
        page,
        remainingResultBudgetMs(input.interactionAuthorization.resolutionTimeoutMs),
        effectiveSignal,
        expectedLanding,
        workerDiscovery ? () => mainNavigationRequestCount > 1 && latestMainNavigationUrl !== input.url
          ? latestMainNavigationUrl : undefined : undefined,
      );
      const resolution = settled && (!expectedLanding || page.url() === expectedLanding)
        ? await bindPostRefusalBrowserResolvedExactTarget({
            durationMs: Date.now() - resolutionStartedAtMs,
            finalUrl: page.url(),
            redirectCount: Math.max(0, mainNavigationRequestCount - 1),
            requestedUrl: input.url,
          }, input.interactionAuthorization, authorizationScanId)
        : undefined;
      if (!resolution || resolution.status !== "resolved") {
        limitations.push("redirect_target_not_authorized");
        return await finalize({
          resolverFound: false,
          resolverReason: "redirect_target_not_authorized",
          registration: unconfirmedRegistration("not_attempted", "redirect_target_not_authorized"),
          requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
        });
      }
      effectiveAuthorization = resolution.authorization;
      authorizedExactTargetUrl = resolution.targetUrl;
      observationTargetUrl = resolution.targetUrl;
      diagnostics.navigation.redirectResolution = {
        durationMs: resolution.durationMs,
        finalExactTargetSha256: resolution.finalExactTargetSha256,
        redirectCount: resolution.redirectCount,
        requestedTargetSha256: resolution.requestedTargetSha256,
        status: "resolved",
      };
    }
    const finalAuthorization = authorizePostRefusalTarget(
      page.url(),
      effectiveAuthorization,
      authorizationScanId,
    );
    if (!finalAuthorization.authorized) {
      limitations.push(`final_target_not_authorized:${finalAuthorization.reason}`);
      return await finalize({
        resolverFound: false,
        resolverReason: "redirect_target_not_authorized",
        registration: unconfirmedRegistration("not_attempted", "redirect_target_not_authorized"),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }
    diagnostics.navigation.finalUrlAuthorized = true;
    if (authorizedExactTargetUrl && (deferredProof || normalizeTargetUrl(input.url) !== authorizedExactTargetUrl) && !effectiveSignal?.aborted) {
      // Start the passive reveal alongside resolution. The page-side exact URL
      // check prevents a subsequent navigation from inheriting this setup.
      void armResolvedBorlabsDeferredDialogReveal(page, authorizedExactTargetUrl);
    }


    stage("resolver");
    const resolverStartedAtMs = Date.now();
    const retainedNativeSelector = firstLayerProof?.exactSelector && firstLayerProof.geometrySha256 &&
      !firstLayerProof.labelSource && authorizedExactTargetUrl &&
      firstLayerProof.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl))
      ? { selector: firstLayerProof.exactSelector, labelSha256: firstLayerProof.labelSha256, expiresAtMs: firstLayerProof.expiresAtMs }
      : undefined;
    const exactCookieScriptRecipe = firstLayerProof?.exactSelector === COOKIE_SCRIPT_ACCEPT_ROLE_SELECTOR &&
      firstLayerProof.geometrySha256 && authorizedExactTargetUrl &&
      firstLayerProof.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl))
      ? cookieScriptAcceptRecipe() : undefined;
    const cookieInformationSelector = firstLayerProof?.exactSelector;
    const exactCookieInformation = cookieInformationSelector && /^#[a-zA-Z][a-zA-Z0-9_-]{0,127}$/.test(cookieInformationSelector) &&
      firstLayerProof?.geometrySha256 && authorizedExactTargetUrl &&
      firstLayerProof.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) &&
      acceptFirstLayerProofMatches(firstLayerProof, authorizationScanId, input.url, resolverStartedAtMs)
      ? recipes.find(recipe => recipe.cmpId === "Cookie Information" && isRegisteredLoadingConsentRecipe(recipe, "accept"))
      : undefined;
    const exactOneTrustRecipe = firstLayerProof?.exactSelector === "#onetrust-accept-btn-handler" &&
      firstLayerProof.geometrySha256 && authorizedExactTargetUrl &&
      firstLayerProof.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) &&
      acceptFirstLayerProofMatches(firstLayerProof, authorizationScanId, input.url, resolverStartedAtMs)
      ? recipes.find(recipe => recipe.cmpId === "OneTrust" && recipe.controlSelector === firstLayerProof.exactSelector)
      : undefined;
    const exactDrupalRecipe = firstLayerProof?.drupalOverflow && authorizedExactTargetUrl &&
      firstLayerProof.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) &&
      acceptFirstLayerProofMatches(firstLayerProof, authorizationScanId, input.url, resolverStartedAtMs)
      ? recipes.find(recipe => recipe.recipeId === DRUPAL_ACCEPT_RECIPE) : undefined;
    const workerAdopt = workerDiscovery && input.allowCanonicalAcceptDiscovery &&
      authorizedExactTargetUrl === adopt.targetUrl && page.url() === adopt.targetUrl &&
      (input.url === adopt.targetUrl || input.url === dafitiApex);
    const passiveAdopt = firstLayerProof?.exactSelector === adopt.controlSelector &&
      firstLayerProof.geometrySha256 && firstLayerProof.labelSha256 === hashValue(adopt.label) &&
      authorizedExactTargetUrl === adopt.targetUrl && firstLayerProof.documentSha256 === hashValue(adopt.targetUrl) &&
      acceptFirstLayerProofMatches(firstLayerProof, authorizationScanId, input.url, resolverStartedAtMs);
    const exactAdoptRecipe: PostAcceptActionRecipe | undefined = passiveAdopt || workerAdopt ? {
        artifactVersion: "certscore.post_accept_action_recipe.v1",
        recipeId: adopt.recipeId, resolverMethod: "canonical_consent_control_registry_recipe",
        controlSelector: adopt.controlSelector, controlExpectedNormalizedLabel: adopt.label.toLowerCase(),
        bannerSelector: adopt.bannerSelector,
        confirmation: {kind: "canonical_accept_transition", controlSelector: adopt.controlSelector, bannerSelector: adopt.bannerSelector},
      }
      : undefined;
    const caia = CAIA_ACCEPT_CONTROL;
    const exactCaiaRecipe: PostAcceptActionRecipe | undefined = firstLayerProof?.exactSelector === caia.controlSelector &&
      firstLayerProof.geometrySha256 && firstLayerProof.labelSha256 === hashValue(caia.label) &&
      authorizedExactTargetUrl === caia.targetUrl && firstLayerProof.documentSha256 === hashValue(caia.targetUrl) &&
      acceptFirstLayerProofMatches(firstLayerProof, authorizationScanId, input.url, resolverStartedAtMs)
      ? {
        artifactVersion: "certscore.post_accept_action_recipe.v1",
        recipeId: caia.recipeId, resolverMethod: "canonical_consent_control_registry_recipe",
        controlSelector: caia.controlSelector, controlExpectedNormalizedLabel: caia.label.toLowerCase(),
        bannerSelector: caia.bannerSelector,
        confirmation: {kind:"cmp_cookie_values_equal", cookies:[{
          name:caia.cookieName, expectedValue:caia.grantedValue, path:"/", domain:new URL(caia.targetUrl).hostname,
        }]},
      }
      : undefined;
    const reviewedScope = workerDiscovery && input.allowCanonicalAcceptDiscovery
      ? [ALMA_AXEPTIO_ACCEPT_CONTROL, BRADESCO_SEGUROS_ACCEPT_CONTROL].find(scope =>
        input.url === scope.requestedUrl && authorizedExactTargetUrl === scope.documentUrl && page!.url() === scope.documentUrl)
      : undefined;
    const reviewedRecipe: PostAcceptActionRecipe | undefined = reviewedScope ? {
      artifactVersion: "certscore.post_accept_action_recipe.v1",
      recipeId: reviewedScope.recipeId, resolverMethod: "canonical_consent_control_registry_recipe",
      controlSelector: reviewedScope.controlSelector, controlExpectedNormalizedLabel: normalizeAcceptControlLabel(reviewedScope.label),
      bannerSelector: reviewedScope.bannerSelector,
      confirmation: {kind: "canonical_accept_transition", controlSelector: reviewedScope.controlSelector, bannerSelector: reviewedScope.bannerSelector},
    } : undefined;
    const exactNativeRecipe = exactCookieScriptRecipe ?? exactOneTrustRecipe ?? exactDrupalRecipe ??
      exactAdoptRecipe ?? exactCaiaRecipe ?? reviewedRecipe;
    const exactActionDeadline = firstLayerProof && (exactNativeRecipe || exactCookieInformation)
      ? firstLayerProof.expiresAtMs : Infinity;
    const searchDeadline = Math.min(resolverStartedAtMs + remainingResultBudgetMs(actionSearchTimeoutMs), exactActionDeadline);
    let readyCookieInformationControl: Locator | undefined;
    const probeExactCookieInformation = async (sliceMs:number, signal:AbortSignal, waitForVisible=false) => {
      if (!exactCookieInformation || !cookieInformationSelector || !page) return undefined;
      const deadlineAtMs = Math.min(Date.now()+sliceMs,searchDeadline,resultBudgetDeadlineAtMs ?? Infinity);
      const scope = page;
      const selector = `#coiOverlay #coi-banner-wrapper ${cookieInformationSelector}`;
      const control = scope.locator(selector).and(scope.locator(exactCookieInformation.controlSelector));
      if (waitForVisible && !await readWithinAcceptDeadline(() => control.waitFor({
        state:"visible",timeout:Math.max(1,deadlineAtMs-Date.now()),
      }).then(()=>true,()=>false),false,deadlineAtMs,signal)) return undefined;
      const owned = await readWithinAcceptDeadline(() => scope.evaluate(({selector, unique}) => {
        const native = document.querySelector(selector);
        const api = (window as Window & { CookieInformation?: {getConsentGivenFor?:unknown} }).CookieInformation;
        return native instanceof HTMLButtonElement && native.getRootNode() === document &&
          document.querySelectorAll("#coiOverlay").length === 1 &&
          document.querySelectorAll(unique).length === 1 && typeof api?.getConsentGivenFor === "function";
      },{selector,unique:cookieInformationSelector}).catch(()=>false),false,deadlineAtMs,signal);
      if (!owned) return undefined;
      const readiness = await inspectLocatorConsentReadiness(control,{deadlineAtMs,signal,scope});
      if (signal.aborted || Date.now()>=deadlineAtMs || !readiness.scopeInteractive ||
          !locatorActionabilitySupportsVerifiedDispatch(readiness.actionability)) return undefined;
      readyCookieInformationControl = control;
      return {status:"found" as const,recipe:exactCookieInformation,control,scope};
    };
    deferredPrimingController = new AbortController();
    // Optional loader priming must never serialize ordinary control discovery.
    // Abort its pending read before leaving resolution so it cannot move the
    // pointer later during baseline capture or the authorized click.
    if (!exactNativeRecipe) void primeDeferredConsentReadiness(page, {deadlineAtMs:searchDeadline,
      signal:AbortSignal.any([effectiveSignal,deferredPrimingController.signal])}).catch(() => undefined);
    let previousSnapshot: string | undefined;
    let resolverReportingClosed = false;
    let resolverAttempt = 0;
    const recordResolverSnapshot: ResolverReporter = (snapshot) => {
      if (resolverReportingClosed) return;
      const signature = JSON.stringify(snapshot);
      if (signature === previousSnapshot) return;
      previousSnapshot = signature;
      appendResolverDiagnostic(diagnostics.resolver!, snapshot, ++resolverAttempt, Date.now() - resolverStartedAtMs);
    };
    const resolverReadDeadline = actionSearchTimeoutMs === 0
      ? Math.min(resultBudgetDeadlineAtMs ?? Infinity, exactActionDeadline)
      : searchDeadline;
    const readiness = await readWithinAcceptDeadline(async () => {
      if (exactNativeRecipe) {
        // The passive proof already identifies an exact main-frame selector.
        // Resolve that control as soon as it is actionable in the authorized
        // document, before a full-document geometry or registry sweep.
        const resolution = await waitForDeterministicRecipe(page!, [exactNativeRecipe],
          actionSearchTimeoutMs === 0 ? 0 : Math.max(1, searchDeadline - Date.now()),
          effectiveSignal, actionDiscovery, recordResolverSnapshot, undefined, true, true);
        return {documentReady:false, resolution};
      }
      return actionSearchTimeoutMs === 0 ? {documentReady:true,resolution:undefined} :
      await waitForConsentDocumentOrNamedControl<AcceptRecipeResolution>({page:page!,deadlineAtMs:searchDeadline,signal:effectiveSignal,discovery:actionDiscovery,
        probe:async (sliceMs,probeSignal)=>{
          const exact = await probeExactCookieInformation(sliceMs,probeSignal);
          if (exact) return exact;
          const active=await resolveActiveRuntimeRecipes(page!,recipes,actionDiscovery);
          if(active.length!==1 || !isRegisteredLoadingConsentRecipe(active[0]!,"accept"))return undefined;
          const candidate=await waitForDeterministicRecipe(page!,active,sliceMs,probeSignal,actionDiscovery,recordResolverSnapshot);
          return candidate.status==="found" && candidate.scope===page ? candidate : undefined;
        }});
    }, {documentReady:false, resolution:undefined as AcceptRecipeResolution | undefined}, resolverReadDeadline, effectiveSignal);
    const documentReady=readiness.documentReady;
    const searchEnded=effectiveSignal?.aborted || (actionSearchTimeoutMs>0 && Date.now()>=searchDeadline);
    if ((!documentReady || searchEnded) && !readiness.resolution) recordResolverSnapshot({ source: "named_recipe", state: documentReady || exactNativeRecipe ? "binding_budget_exhausted" : "document_loading",
      selectorMatchCount: 0, visibleCount: 0, enabledCount: 0, labelMatchCount: 0, actionableCount: 0, cmpIds: [], controlLabels: [] });
    const searchRemaining = () => actionSearchTimeoutMs === 0 ? 0 : Math.max(1, searchDeadline - Date.now());
    const exactResolution = !readiness.resolution && documentReady && !searchEnded && actionSearchTimeoutMs > 0
      ? await probeExactCookieInformation(250,effectiveSignal,true) : undefined;
    let resolution: AcceptRecipeResolution = await readWithinAcceptDeadline<AcceptRecipeResolution>(async () => readiness.resolution ?? exactResolution ?? ((!documentReady || searchEnded)
      ? { status: effectiveSignal?.aborted ? "aborted" : "not_found" }
      : input.allowCanonicalAcceptDiscovery
      ? await waitForDeterministicOrCanonicalAcceptRecipe(
          page!,
          recipes,
          searchRemaining(),
          effectiveSignal,
          actionDiscovery,
          recordResolverSnapshot,
          retainedNativeSelector,
        )
      : await waitForDeterministicRecipe(
          page!,
          recipes,
          searchRemaining(),
          effectiveSignal,
          actionDiscovery,
          recordResolverSnapshot,
        )), {status:effectiveSignal.aborted ? "aborted" : "not_found"}, resolverReadDeadline, effectiveSignal);
    if (resolution.status !== "found" && Date.now() >= resolverReadDeadline && !effectiveSignal.aborted &&
      !diagnostics.resolver!.snapshots.some(snapshot => snapshot.state === "binding_budget_exhausted")) {
      // The outer deadline can win before a slow scope reports its partial sweep.
      // Retain the exhausted boundary without inventing observed CMP identity.
      recordResolverSnapshot({source:"named_recipe",state:"binding_budget_exhausted",
        selectorMatchCount:0,visibleCount:0,enabledCount:0,labelMatchCount:0,actionableCount:0,cmpIds:[],controlLabels:[]});
    }
    resolverReportingClosed = resolution.status !== "found";
    deferredPrimingController.abort();
    timing.resolverMs = Math.max(0, Date.now() - resolverStartedAtMs);
    if (resolution.status !== "found" && resolution.status !== "aborted" &&
      actionSearchTimeoutMs > 0 && timing.resolverMs >= actionSearchTimeoutMs) {
      limitations.push(resolution.status === "ambiguous"
        ? "resolver_ambiguity_unresolved_at_deadline" : "resolver_search_budget_exhausted");
    }
    if (resolution.status !== "found") {
      if (resolution.status !== "aborted" && !exactCookieScriptRecipe) {
        const coverage = await diagnoseCmpActionCoverage({
          action: "accept",
          context,
          page,
        }).catch(() => undefined);
        if (coverage && !limitations.includes(coverage.limitation)) {
          limitations.push(coverage.limitation);
        }
      }
      const reason = Date.now() >= exactActionDeadline
        ? "accept_first_layer_proof_expired_during_resolution"
        : resolution.status === "ambiguous"
        ? "multiple_deterministic_accept_controls_found"
        : resolution.status === "aborted"
          ? "abort_requested_during_control_resolution"
          : "deterministic_accept_control_not_found";
      return await finalize({
        resolverFound: false,
        resolverReason: reason,
        registration: unconfirmedRegistration(
          resolution.status === "aborted" ? "aborted" : "not_attempted",
          reason,
        ),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }
    const workerRecipe = (resolved: Extract<AcceptRecipeResolution, {status:"found"}>) => {
      const recipe = resolved.recipe;
      if (!workerDiscovery || resolved.scope !== page || recipe.cmpId !== "OneTrust" ||
          !authorizedExactTargetUrl || page?.url() !== authorizedExactTargetUrl) return recipe;
      const registered = REGISTERED_ONETRUST_ACCEPT_CONTROLS.find(scope =>
        normalizeAcceptControlLabel(scope.label) === recipe.controlExpectedNormalizedLabel &&
        (!("documentUrl" in scope) || scope.documentUrl === authorizedExactTargetUrl));
      const named = registered && recipes.find(candidate => candidate.recipeId === registered.recipeId &&
        candidate.cmpId === registered.cmpId && candidate.controlSelector === registered.controlSelector);
      return named ? {...named, controlExpectedNormalizedLabel: recipe.controlExpectedNormalizedLabel} : recipe;
    };
    const nativeSelectorFor = (recipe: PostAcceptActionRecipe) => firstLayerProof?.exactSelector ??
      (workerDiscovery && (recipe.recipeId === adopt.recipeId || recipe.recipeId === reviewedRecipe?.recipeId ||
        REGISTERED_ONETRUST_ACCEPT_CONTROLS.some(scope => scope.recipeId === recipe.recipeId &&
          scope.cmpId === recipe.cmpId && scope.controlSelector === recipe.controlSelector))
        ? recipe.controlSelector : undefined);
    selectedRecipe = workerRecipe(resolution);
    // A generated generic recipe retains its selected geometry label. Reject
    // observation-only semantics before baseline/proof work, using the same
    // final failure as live proof. Do not turn it into a missing-control retry.
    const reviewedCookieChoice = Boolean(input.onWorkerDiscoveredClick) && !firstLayerProof &&
      REVIEWED_COOKIE_ACCEPT_CONTROLS.some(scope => scope.documentUrl === page?.url() &&
        normalizeAcceptControlLabel(scope.label) === selectedRecipe?.controlExpectedNormalizedLabel);
    const expectedName = expectedCookieUseName(selectedRecipe.controlExpectedNormalizedLabel);
    const explicitCookieUse = expectedName && resolution.scope === page &&
      (await resolution.control.getAttribute("aria-label", { timeout: 150 }).catch(() => null))?.trim().toLowerCase() === expectedName;
    if (selectedRecipe.recipeId.startsWith("canonical-control:accept:") && !reviewedCookieChoice && !explicitCookieUse &&
      selectedRecipe.controlExpectedNormalizedLabel !== undefined &&
      (!authorizedExactTargetUrl || normalizeTargetUrl(page.url()) === normalizeTargetUrl(authorizedExactTargetUrl)) &&
      !genericConsentActionLabelSupported(selectedRecipe.controlExpectedNormalizedLabel, "accept")) {
      recordResolverSnapshot({source:"canonical_geometry",state:"label_mismatch",selectorMatchCount:1,visibleCount:1,enabledCount:1,
        labelMatchCount:0,actionableCount:0,controlLabels:[selectedRecipe.controlExpectedNormalizedLabel],cmpIds:selectedRecipe.cmpId?[selectedRecipe.cmpId]:[]});
      limitations.push("label_unverifiable", "resolved_control_label_not_classified");
      return await finalize({resolverFound:false,resolverReason:"label_unverifiable",
        registration:unconfirmedRegistration("not_attempted","resolved_control_label_not_classified"),
        requests:classifyRequests(retainedRequests(),parentScanStartedAtMs)});
    }
    let control = resolution.control;
    let confirmationScope = resolution.scope;
    if (boundControlDispatch) sourceFrameBinding.bind(page, confirmationScope);
    // The registered exact OneTrust baseline reads document state. Start it
    // beside the independent pre-click storage read, and retain it only if
    // readiness keeps the same control and source frame.
    const resolvedControl = control;
    const resolvedExactOneTrust = selectedRecipe === exactOneTrustRecipe && confirmationScope === page &&
      isRegisteredLoadingConsentRecipe(selectedRecipe, "accept");
    const exactOneTrustBaseline = resolvedExactOneTrust
      ? readWithinAcceptDeadline(
          () => readCaptureConfirmationBaseline(context!, page!, page!, selectedRecipe!.confirmation,
            resolvedControl, confirmationDiagnostic.reason),
          undefined, exactActionDeadline, effectiveSignal,
        ).catch(() => undefined)
      : undefined;
    stage("storage_baseline");
    const preActionStorage = await captureStorage(context, page, observationTargetUrl, limitations, undefined,
      (d) => { storageCollectionDiagnostics.preAction = d; },
      exactCookieScriptRecipe || exactOneTrustBaseline
        ? {deadlineAtMs:Math.min(resultBudgetDeadlineAtMs ?? Infinity, exactActionDeadline),signal:effectiveSignal}
        : undefined);
    const preActionCapturedAtMs = elapsed(parentScanStartedAtMs);
    if (cancellation()) {
      return await finalize({
        resolverFound: true,
        resolverReason: "abort_requested_before_action",
        registration: unconfirmedRegistration("aborted", "abort_requested_before_action"),
        preActionCapturedAtMs,
        preActionStorage,
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }

    stage("control_readiness");
    let actionabilityError: unknown;
    let useVerifiedGeometryDispatch = false;
    const actionReadinessDeadline = Math.min(Date.now() + (input.allowCanonicalAcceptDiscovery ? 3_000 : 2_500),
      exactActionDeadline);
    const actionReadinessRemaining = (maximumMs: number) => remainingResultBudgetMs(Math.min(maximumMs, Math.max(0, actionReadinessDeadline - Date.now())));
    const actionabilityReadOptions = (): ConsentControlReadOptions => ({
      deadlineAtMs: Math.min(actionReadinessDeadline, resultBudgetDeadlineAtMs ?? Infinity),
      signal: effectiveSignal, scope: confirmationScope,
    });
    try {
      // This exact OneTrust resolver already checked live actionability.
      // The final bound-handle proof and ordinary Playwright click recheck it.
      const readyExactControl = resolution.retainedNativeControl
        ? await matchRetainedControlBeforeTrial(control, resolution.retainedNativeControl, firstLayerProof?.expiresAtMs, effectiveSignal)
        : undefined;
      if (readyExactControl) control = readyExactControl;
      else if (!exactCookieScriptRecipe && !resolvedExactOneTrust && control !== readyCookieInformationControl) {
        await trialAcceptControl(page, control, selectedRecipe);
      }
    } catch (error) {
      actionabilityError = error;
    }
    if (
      actionabilityError &&
      classifyClickFailure(actionabilityError) === "actionability_timeout"
    ) {
      const actionability = await inspectLocatorActionability(control, actionabilityReadOptions());
      if (locatorActionabilitySupportsVerifiedDispatch(actionability)) {
        actionabilityError = undefined;
        useVerifiedGeometryDispatch = true;
        diagnostics.click.actionability = actionability;
        limitations.push("action_dispatch_verified_geometry_fallback");
      }
    }
    if (actionabilityError) {
      resolution = actionReadinessRemaining(500) > 0 ? await waitForDeterministicRecipe(
        page,
        [selectedRecipe],
        actionReadinessRemaining(500),
        effectiveSignal,
        actionDiscovery,
      ) : { status: "not_found" };
      if (resolution.status === "not_found" && input.allowCanonicalAcceptDiscovery && actionReadinessRemaining(500) > 0) {
        resolution = await waitForCanonicalAcceptControlRecipe(
          page,
          actionReadinessRemaining(500),
          effectiveSignal,
          recipes,
        );
      }
      if (resolution.status === "found") {
        selectedRecipe = resolution.recipe;
        control = resolution.control;
        confirmationScope = resolution.scope;
        if (boundControlDispatch) sourceFrameBinding.bind(page, confirmationScope);
        diagnostics.click.reResolvedBeforeDispatch = true;
        try {
          if (selectedRecipe.accessibleControl?.kind === "closed_shadow_accessible_control") {
            await trialAcceptControl(page, control, selectedRecipe);
            actionabilityError = undefined;
          } else {
            const actionability = await waitForLocatorVerifiedGeometry(
              control,
              actionReadinessRemaining(1_000),
              effectiveSignal,
              confirmationScope,
            );
            if (!actionability) throw new Error("Verified Accept geometry actionability timeout.");
            actionabilityError = undefined;
            useVerifiedGeometryDispatch = true;
            diagnostics.click.actionability = actionability;
            if (!limitations.includes("action_dispatch_verified_geometry_fallback")) {
              limitations.push("action_dispatch_verified_geometry_fallback");
            }
          }
        } catch (error) {
          actionabilityError = error;
        }
      }
    }
    // A failed re-resolution must not discard its still-unused geometry slice.
    // Final proof, target authorization and semantic registration remain required.
    if (actionabilityError && !selectedRecipe.accessibleControl && actionReadinessRemaining(1_000) > 0 &&
      ["actionability_timeout", "intercepted"].includes(classifyClickFailure(actionabilityError))) {
      const actionability = await waitForLocatorVerifiedGeometry(control, actionReadinessRemaining(1_000), effectiveSignal, confirmationScope);
      if (actionability) {
        actionabilityError = undefined; useVerifiedGeometryDispatch = true;
        diagnostics.click.actionability = actionability;
        if (!limitations.includes("action_dispatch_verified_geometry_fallback")) limitations.push("action_dispatch_verified_geometry_fallback");
      }
    }
    if (actionabilityError) {
      const actionability = await inspectLocatorActionability(control, actionabilityReadOptions());
      diagnostics.click = {
        outcome: "failed_before_dispatch",
        failureClass: actionability.centerHitTargetRelation === "other_element"
          ? "intercepted"
          : classifyClickFailure(actionabilityError),
        reResolvedBeforeDispatch: diagnostics.click.reResolvedBeforeDispatch,
        confirmationCheckedAfterError: false,
        actionability,
      };
      limitations.push("deterministic_accept_control_not_actionable");
      return await finalize({
        resolverFound: true,
        registration: {
          status: "unconfirmed",
          acceptanceExercised: false,
          reason: "deterministic_accept_control_click_failed",
          witnesses: [],
        },
        preActionCapturedAtMs,
        preActionStorage,
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }

    const deferredReady = await waitForDeferredConsentReadiness({page, control,
      cmpId: selectedRecipe.cmpId, deadlineAtMs: Math.min(Math.max(actionReadinessDeadline, searchDeadline), resultBudgetDeadlineAtMs ?? Infinity, exactActionDeadline),
      signal: effectiveSignal}).catch(() => false);
    if (!deferredReady) {
      limitations.push("deferred_consent_handlers_not_ready");
      return await finalize({resolverFound: true, resolverReason: "deferred_consent_handlers_not_ready",
        registration: unconfirmedRegistration(cancellation() ? "aborted" : "not_attempted", "deferred_consent_handlers_not_ready"),
        preActionCapturedAtMs, preActionStorage, requests: classifyRequests(retainedRequests(), parentScanStartedAtMs)});
    }

    stage("confirmation_baseline");
    const baseline = () => captureConfirmationBaseline(context!, page!, confirmationScope, selectedRecipe!.confirmation, control, confirmationDiagnostic.reason);
    let confirmationBaseline = exactOneTrustBaseline && control === resolvedControl &&
        confirmationScope === page && selectedRecipe === exactOneTrustRecipe
      ? await exactOneTrustBaseline
      : exactCookieScriptRecipe || exactOneTrustRecipe
        ? await readWithinAcceptDeadline(baseline, undefined, exactActionDeadline, effectiveSignal)
        : await baseline();
    if (!confirmationBaseline) {
      const reason = effectiveSignal.aborted ? "abort_requested_before_action" : "accept_first_layer_proof_expired_before_dispatch";
      return await finalize({resolverFound:true,resolverReason:reason,
        registration:unconfirmedRegistration(cancellation() ? "aborted" : "not_attempted",reason),
        preActionCapturedAtMs,preActionStorage,requests:classifyRequests(retainedRequests(),parentScanStartedAtMs)});
    }
    if ("oneTrustBaseline" in confirmationBaseline) {
      for (const reason of confirmationBaseline.oneTrustBaseline?.diagnosticReasons ?? []) confirmationDiagnostic.reason(reason);
      const reason = oneTrustBaselineLimitation(confirmationBaseline.oneTrustBaseline);
      if (reason) limitations.push(reason);
    }
    stage("control_proof");
    const retrySitsBinding = firstLayerProof && confirmationScope === page &&
      isScopedSitsBorlabsControl("accept", firstLayerProof.exactSelector, firstLayerProof);
    let proofResolution = await buildConsentActionControlProof({
      bindElement: boundControlDispatch,
      workerDiscovered: !firstLayerProof && Boolean(input.onWorkerDiscoveredClick),
      retryDiscoveredElementRead: !firstLayerProof && Boolean(input.onWorkerDiscoveredClick),
      expectedNativeSelector: nativeSelectorFor(selectedRecipe),
      ...(retrySitsBinding ? {assertExactElementRetryScope: () => sourceFrameBinding.assertCurrent()} : {}),
      requireDrupalBanner: firstLayerProof?.drupalOverflow,
      deadlineAtMs: exactCookieScriptRecipe || retrySitsBinding
        ? Math.min(resultBudgetDeadlineAtMs ?? Infinity, firstLayerProof!.expiresAtMs) : resultBudgetDeadlineAtMs,
      onLabelInspection: recordResolverSnapshot,
      signal: effectiveSignal,
      action: "accept",
      ...(authorizedExactTargetUrl
        ? { authorizedTargetSha256: hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) }
        : {}),
      ...(selectedRecipe.cmpId ? { cmpId: selectedRecipe.cmpId } : {}),
      control,
      ...(confirmationScope !== page
        ? { controlFrameUrl: confirmationScope.url() }
        : {}),
      ...(selectedRecipe.accessibleControl
        ? { expectedAccessibleControl: selectedRecipe.accessibleControl }
        : {}),
      observedAtMs: elapsed(parentScanStartedAtMs),
      page,
      recipeId: selectedRecipe.recipeId,
      selectorHint: selectedRecipe.controlSelector,
      expectedCustomControlBinding: selectedRecipe.customControlBinding,
    });
    // A registered button can be replaced between resolution and the first
    // element read. Re-resolve it once in the original bound document and
    // proof window, before any click dispatch.
    const exactSmartlingHubSpot = firstLayerProof?.exactSelector === "#hs-eu-confirmation-button" &&
      Boolean(firstLayerProof.geometrySha256) && firstLayerProof.labelSource === "aria_label" &&
      firstLayerProof.labelSha256 === hashValue("Accept") &&
      input.url === "https://smartling.com/" && authorizedExactTargetUrl === "https://www.smartling.com/" &&
      firstLayerProof.documentSha256 === hashValue(authorizedExactTargetUrl) &&
      confirmationScope === page && selectedRecipe.cmpId === "HubSpot Consent Banner";
    const retryExactBoundControl = (exactOneTrustRecipe === selectedRecipe || exactSmartlingHubSpot) &&
      firstLayerProof !== undefined && proofResolution.status === "label_unverifiable" &&
      (proofResolution.reason === "resolved_control_unavailable" || proofResolution.reason === "resolved_control_detached");
    if (
      proofResolution.status !== "verified" &&
      (retryExactBoundControl || proofResolution.reason === "resolved_control_no_longer_actionable" ||
        proofResolution.reason === "resolved_control_scope_not_interactive" ||
        (input.allowCanonicalAcceptDiscovery && consentActionLabelNeedsRediscovery(proofResolution))) &&
      !exactCookieScriptRecipe && !cancellation()
    ) {
      try {
        assertConsentActionDispatchAllowed(
          page,
          effectiveSignal,
          authorizedExactTargetUrl
            ? hashValue(normalizeTargetUrl(authorizedExactTargetUrl))
            : undefined,
        );
        if (retryExactBoundControl) sourceFrameBinding.assertCurrent();
        const recoveryDeadline = Math.min(
          Math.max(resolverStartedAtMs + actionSearchTimeoutMs, actionReadinessDeadline),
          retryExactBoundControl ? Math.min(firstLayerProof!.expiresAtMs, resultBudgetDeadlineAtMs ?? Infinity, Date.now() + 600) : Infinity,
        );
        const remainingRecoveryBudgetMs = () => Math.max(0, recoveryDeadline - Date.now());
        if (remainingRecoveryBudgetMs() === 0) {
          throw new Error("late_control_recovery_search_budget_exhausted");
        }
        // A hidden former candidate needs fresh resolution. Opacity settling
        // stays bound to the one selector it already checked.
        if (proofResolution.reason === "resolved_control_scope_not_interactive" && proofResolution.scopeExclusion !== "hidden" &&
          !await waitForTransparentConsentControl({action: "accept", control, page,
            selectorHint: selectedRecipe.controlSelector,
            ...(confirmationScope !== page ? {controlFrameUrl: confirmationScope.url()} : {}),
            authorizedTargetSha256: authorizedExactTargetUrl ? hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) : undefined,
            deadlineAtMs: recoveryDeadline, signal: effectiveSignal})) {
          throw new Error("transparent_consent_scope_not_ready");
        }
        // An unverified named label must not repeatedly select the same control.
        // Use only remaining search/shared-readiness time for live discovery.
        let lateResolution: AcceptRecipeResolution = consentActionLabelNeedsRediscovery(proofResolution)
          ? { status: "not_found" }
          : await waitForDeterministicRecipe(
            page,
            [selectedRecipe],
            Math.min(retryExactBoundControl ? 600 : 250, remainingRecoveryBudgetMs()),
            effectiveSignal,
            actionDiscovery,
            recordResolverSnapshot,
            retryExactBoundControl ? recoveryDeadline : undefined,
            retryExactBoundControl && exactSmartlingHubSpot,
          );
        if (!retryExactBoundControl && lateResolution.status === "not_found" && input.allowCanonicalAcceptDiscovery && remainingRecoveryBudgetMs() >= 250) {
          lateResolution = await waitForCanonicalAcceptControlRecipe(
            page,
            remainingRecoveryBudgetMs(),
            effectiveSignal,
            [selectedRecipe],
            actionDiscovery,
            undefined,
            recordResolverSnapshot,
            recoveryDeadline,
          );
        }
        if (lateResolution.status === "found") {
          selectedRecipe = workerRecipe(lateResolution);
          control = lateResolution.control;
          confirmationScope = lateResolution.scope;
          if (boundControlDispatch) sourceFrameBinding.bind(page, confirmationScope);
          useVerifiedGeometryDispatch = false;
          diagnostics.click.reResolvedBeforeDispatch = true;
          const refreshBaseline = () => captureConfirmationBaseline(
            context!, page!, confirmationScope, selectedRecipe!.confirmation, control, confirmationDiagnostic.reason,
          );
          const refreshedBaseline = retryExactBoundControl
            ? await readWithinAcceptDeadline(refreshBaseline, undefined, recoveryDeadline, effectiveSignal)
            : await refreshBaseline();
          if (!refreshedBaseline) throw new Error("late_control_recovery_search_budget_exhausted");
          confirmationBaseline = refreshedBaseline;
          proofResolution = await buildConsentActionControlProof({
            bindElement: boundControlDispatch,
            workerDiscovered: !firstLayerProof && Boolean(input.onWorkerDiscoveredClick),
            expectedNativeSelector: nativeSelectorFor(selectedRecipe),
            requireDrupalBanner: firstLayerProof?.drupalOverflow,
            deadlineAtMs: retryExactBoundControl ? Math.min(recoveryDeadline, resultBudgetDeadlineAtMs ?? Infinity) : resultBudgetDeadlineAtMs,
            onLabelInspection: recordResolverSnapshot,
            signal: effectiveSignal,
            action: "accept",
            ...(authorizedExactTargetUrl
              ? { authorizedTargetSha256: hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) }
              : {}),
            ...(selectedRecipe.cmpId ? { cmpId: selectedRecipe.cmpId } : {}),
            control,
            ...(confirmationScope !== page ? { controlFrameUrl: confirmationScope.url() } : {}),
            ...(selectedRecipe.accessibleControl ? { expectedAccessibleControl: selectedRecipe.accessibleControl } : {}),
            observedAtMs: elapsed(parentScanStartedAtMs),
            page,
            recipeId: selectedRecipe.recipeId,
            selectorHint: selectedRecipe.controlSelector,
            expectedCustomControlBinding: selectedRecipe.customControlBinding,
          });
        }
      } catch (error) {
        proofResolution = {
          status: "label_unverifiable",
          reason: error instanceof Error ? error.message : "late_control_reresolution_failed",
        };
      }
    }
    if (proofResolution.status !== "verified") {
      limitations.push(proofResolution.status, proofResolution.reason);
      return await finalize({
        resolverFound: false,
        resolverReason: proofResolution.status,
        registration: unconfirmedRegistration(cancellation() ? "aborted" : "not_attempted", proofResolution.reason),
        preActionCapturedAtMs,
        preActionStorage,
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }
    actionControlProof = proofResolution.proof;
    boundControlElement = proofResolution.boundElement;
    sourceFrameBinding.setElement(boundControlElement, resultBudgetDeadlineAtMs);
    const originalTarget = authorizedExactTargetUrl;
    const osanoOriginalRead = firstLayerProof && boundControlElement && selectedRecipe.cmpId === "Osano" &&
      actionControlProof.actionSemantics === "direct_label" && confirmationScope === page &&
      originalTarget?.startsWith("https://") && page.url() === originalTarget
      ? await readWithinAcceptDeadline(() => armOsanoNavigationAccept(boundControlElement!, originalTarget).catch(() => undefined),
          undefined, Math.min(firstLayerProof.expiresAtMs, Date.now()+150), effectiveSignal)
      : undefined;
    stage("click");
    let actionDispatchedAtEpochMs = Date.now();
    let actionDispatchedAtMs = elapsed(parentScanStartedAtMs, actionDispatchedAtEpochMs);
    let clickError: unknown;
    let actionDocumentChanged = false;
    const watchActionDocument = (frame: import("playwright").Frame) => { if (frame === page!.mainFrame()) actionDocumentChanged = true; };
    page.on("framenavigated", watchActionDocument);
    try {
      const assertDispatch = (deadline = resultBudgetDeadlineAtMs) => {
        sourceFrameBinding.assertCurrent();
        assertConsentActionDispatchAllowed(page!, effectiveSignal, actionControlProof?.authorizedTargetSha256, deadline);
      };
      const commit = () => {
        assertDispatch();
        actionDispatchedAtEpochMs = Date.now();
        actionDispatchedAtMs = elapsed(parentScanStartedAtMs, actionDispatchedAtEpochMs);
        receiptCapture?.dispatch(actionDispatchedAtEpochMs, selectedRecipe?.controlFrameUrl
          ? { controlFrame: actionControlProof?.frameIdentitySha256 && "page" in confirmationScope ? confirmationScope : undefined }
          : undefined);
        actionDispatched = true;
        graphCapture?.dispatchAction(actionDispatchedAtEpochMs);
        if (firstLayerProof?.exactSelector === COOKIE_SCRIPT_ACCEPT_ROLE_SELECTOR &&
            actionControlProof?.cmpId === "CookieScript" && actionControlProof.authorizedTargetSha256 && !selectedRecipe?.controlFrameUrl && authorizedExactTargetUrl) {
          cookieScriptReload = observeCookieScriptReload(page!, context!, authorizedExactTargetUrl,
            actionControlProof.authorizedTargetSha256, parentScanStartedAtMs, actionDispatchedAtMs,
            Math.min(actionDispatchedAtEpochMs + observationWindowMs,
              (resultBudgetDeadlineAtMs ?? Infinity) - ACCEPT_RESULT_FINALIZATION_RESERVE_MS), baseSignal);
        }
      };
      const notifyBeforeDispatch = () => {
        try { input.onLifecycleEvent?.({ type: "action_dispatched", atMs: elapsed(parentScanStartedAtMs) }); }
        catch { limitations.push("lifecycle_listener_failed"); }
        assertDispatch();
      };
      if (firstLayerProof) {
        // An unbindable browser surface is outside this prototype. There is
        // no forced/coordinate or replacement-locator fallback.
        const element = boundControlElement;
        if (!element || selectedRecipe.accessibleControl?.kind === "closed_shadow_accessible_control") {
          throw new Error("accept_first_layer_exact_element_unavailable");
        }
        if (firstLayerProof.geometrySha256 && confirmationScope !== page) {
          throw new Error("accept_first_layer_control_mismatch");
        }
        const recipe = selectedRecipe;
        const initial = actionControlProof;
        const proofDeadline = Math.min(resultBudgetDeadlineAtMs ?? Infinity, firstLayerProof.expiresAtMs);
        const recheckStartedAt = Date.now();
        const standardDeadline = Math.min(proofDeadline, recheckStartedAt + 250);
        // A live exact-element read can use the same time already reserved for
        // the click, including its existing absolute and finalization limits.
        const clickWindowMs = scopedAcceptClickWindowMs(firstLayerProof.exactSelector, firstLayerProof) ?? ACCEPT_EXACT_CLICK_WINDOW_MS;
        const availableClickDeadline = Math.min(proofDeadline, recheckStartedAt + clickWindowMs,
          (resultBudgetDeadlineAtMs ?? Infinity) - observationWindowMs - ACCEPT_RESULT_FINALIZATION_RESERVE_MS);
        const deadline = firstLayerProof.exactSelector ? Math.max(standardDeadline, availableClickDeadline) : standardDeadline;
        notifyBeforeDispatch();
        await dispatchWithAcceptFirstLayerProof({
          proof: firstLayerProof,
          initial,
          onFinalRecheck: input.onAcceptGateFinalRecheck,
          assertCurrent: () => assertDispatch(deadline),
          readCurrent: async () => {
            const verified = await buildConsentActionControlProof({
              action: "accept",
              authorizedTargetSha256: initial.authorizedTargetSha256,
              control: element,
              exactElement: element,
              requireUniqueSelector: firstLayerProof.geometrySha256 !== undefined,
              ...(confirmationScope !== page ? { controlFrameUrl: confirmationScope.url() } : {}),
              cmpId: recipe.cmpId,
              deadlineAtMs: deadline,
              expectedCustomControlBinding: recipe.customControlBinding,
              observedAtMs: elapsed(parentScanStartedAtMs),
              page: page!,
              recipeId: recipe.recipeId,
              selectorHint: firstLayerProof.exactSelector ?? recipe.controlSelector,
              expectedNativeSelector: firstLayerProof.exactSelector,
              requireDrupalBanner: firstLayerProof.drupalOverflow,
              signal: effectiveSignal,
            });
            return verified.status === "verified" ? verified.proof : undefined;
          },
          clickExact: () => {
            assertDispatch(deadline);
            const timeout = deadline - Date.now();
            if (timeout <= 0) throw new Error("accept_first_layer_proof_expired");
            commit();
            // The exact Borlabs input can finish while a subsequent navigation is still pending.
            // Keep the original-document guard and observation independent of Playwright's navigation wait.
            const noWaitAfter = isScopedSitsBorlabsControl("accept", firstLayerProof.exactSelector, firstLayerProof);
            return element.click({ timeout, ...(noWaitAfter ? { noWaitAfter } : {}) });
          },
        });
      } else if (input.onWorkerDiscoveredClick) {
        if (confirmationScope !== page || selectedRecipe.accessibleControl || selectedRecipe.customControlBinding) {
          throw new Error("worker_consent_control_scope_unsupported");
        }
        const deadlineAtMs = Math.min(Date.now() + 2_000,
          (resultBudgetDeadlineAtMs ?? Infinity) - observationWindowMs - ACCEPT_RESULT_FINALIZATION_RESERVE_MS);
        notifyBeforeDispatch();
        const click = await dispatchWorkerDiscoveredConsentControl({
          page, requestedUrl: input.url, control: boundControlElement, proof: actionControlProof, deadlineAtMs,
          signal: effectiveSignal, assertCurrent: () => assertDispatch(deadlineAtMs), commit,
        });
        actionControlProof = click.control;
        try { input.onWorkerDiscoveredClick({ dispatchedAtMs: actionDispatchedAtEpochMs,
          deadlineAtMs, ...click }); } catch { limitations.push("lifecycle_listener_failed"); }
      } else {
        await dispatchAcceptControl(
          page, control, selectedRecipe, useVerifiedGeometryDispatch, () => assertDispatch(),
          { deadlineAtMs: resultBudgetDeadlineAtMs, signal: effectiveSignal, scope: confirmationScope,
            boundElement: boundControlElement, bindClosedShadowTarget: boundControlDispatch },
          commit, notifyBeforeDispatch,
        );
      }
    } catch (error) {
      clickError = error;
    } finally {
      page.off("framenavigated", watchActionDocument);
    }
    if (firstLayerProof?.exactSelector && actionDispatched && !clickError) {
      try {
        input.onExactAcceptClickCompleted?.({ control: proofResolution.proof,
          dispatchedAtMs: actionDispatchedAtEpochMs, completedAtMs: Date.now() });
      } catch { limitations.push("lifecycle_listener_failed"); }
    }
    if (actionDispatched) {
      try { input.onActionDispatchCommitted?.({type: "action_dispatched", atMs: actionDispatchedAtMs}); }
      catch { limitations.push("lifecycle_listener_failed"); }
    }
    if (!actionDispatched) {
      const cancelledBeforeInput = cancellation();
      limitations.push("accept_dispatch_guard_failed");
      if (firstLayerProof && Date.now() >= firstLayerProof.expiresAtMs) {
        limitations.push("accept_first_layer_proof_expired_before_dispatch");
      }
      return await finalize({resolverFound: true, resolverReason: "dispatch_guard_failed_before_action",
        registration: unconfirmedRegistration(cancelledBeforeInput ? "aborted" : "not_attempted",
          cancelledBeforeInput ? "abort_requested_before_action" : "dispatch_guard_failed_before_action"),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs)});
    }
    if (!clickError && observationWindowMs > 0) {
      formCaptureHandle = startPostAcceptFormCapture({ page,
        exactTargetUrl: normalizeTargetUrl(authorizedExactTargetUrl ?? observationTargetUrl),
        parentScanStartedAtMs, actionDispatchedAtMs, windowMs: remainingResultBudgetMs(observationWindowMs), signal: effectiveSignal, documentChangedBeforeStart: actionDocumentChanged });
    }
    stage("confirmation");
    const confirmationStartedAtMs = Date.now();
    const confirmedState = await sourceFrameBinding.read(remainingResultBudgetMs(confirmationTimeoutMs), confirmationBudgetMs => waitForAcceptanceConfirmation(
      context!,
      page!,
      confirmationScope,
      selectedRecipe!.confirmation,
      confirmationBaseline,
      actionDispatchedAtEpochMs,
      confirmationBudgetMs,
      effectiveSignal,
      (state) => { if (!sourceFrameBinding.current) return; decisionEvidence = { policyVersion: "semantic_consent_registration.v2",
        decision: state.decision, basis: "verified_state", observedStateSha256: state.stateHash,
        ...(state.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:state.cookieYesLegacyReceiptEvidence} : {}),
        ...(state.complianzReceiptEvidence ? {complianzReceiptEvidence:state.complianzReceiptEvidence} : {}),
        ...(state.osanoReceiptEvidence ? {osanoReceiptEvidence:state.osanoReceiptEvidence} : {}),
        ...(state.oneTrustGroupEvidence ? { oneTrustGroupEvidence: state.oneTrustGroupEvidence } : {}),
        observedAtMs: elapsed(parentScanStartedAtMs, state.observedAtEpochMs ?? Date.now()),
        timestampBasis: state.observedAtEpochMs === undefined ? "verified_state_observed" : "instrumented_state_write" }; },
      { pass: () => confirmationDiagnostic.pass(false), reason: confirmationDiagnostic.reason, apiSnapshot:recordHubSpotRead },
    )).catch(() => { limitations.push("acceptance_confirmation_read_failed"); return undefined; });
    // Navigation ends observation on this page. Only an already-armed read in the
    // original realm can finish registration after that boundary.
    const saved = !confirmedState && !clickError && sourceDocumentChanged && sourceFrameBinding.signal.aborted &&
      !baseSignal?.aborted && osanoOriginalRead
      ? await osanoOriginalRead(actionDispatchedAtEpochMs, Math.min(actionDispatchedAtEpochMs + confirmationTimeoutMs,
          resultBudgetDeadlineAtMs ?? Infinity), baseSignal) : undefined;
    if (confirmedState || saved) confirmationDiagnostic.reason("verified_decision");
    timing.confirmationMs = Math.max(0, Date.now() - confirmationStartedAtMs);
    if (clickError) {
      diagnostics.click = {
        outcome: confirmedState ? "confirmed_after_error" : "failed_after_dispatch",
        failureClass: classifyClickFailure(clickError),
        reResolvedBeforeDispatch: diagnostics.click.reResolvedBeforeDispatch,
        confirmationCheckedAfterError: true,
      };
    } else {
      diagnostics.click.outcome = "completed";
    }
    const targetStillAuthorized = () => {
      try { return !page!.isClosed() && normalizeTargetUrl(page!.url()) === normalizeTargetUrl(authorizedExactTargetUrl ?? observationTargetUrl); }
      catch { return false; }
    };
    const createTerminalRead = (registeredAtEpochMs?: number) => terminalConsentDecisionRead({
      onOutcome: confirmationDiagnostic.terminal,
      action: "accept", authorizedTargetSha256: actionControlProof?.authorizedTargetSha256,
      parentScanStartedAtMs, dispatchedAtEpochMs: actionDispatchedAtEpochMs!, observationWindowMs, registeredAtEpochMs,
      resultDeadlineAtMs: registeredAtEpochMs === undefined ? undefined : resultBudgetDeadlineAtMs,
      signal: effectiveSignal,
      targetStillAuthorized: () => targetStillAuthorized() && (registeredAtEpochMs === undefined ||
        !sourceDocumentChanged && sourceFrameBinding.current),
      read: () => sourceFrameBinding.read(0, () => waitForAcceptanceConfirmation(context!, page!, confirmationScope, selectedRecipe!.confirmation, confirmationBaseline, actionDispatchedAtEpochMs!, 0, effectiveSignal, undefined, { pass: () => { receiptCapture?.phase('terminal'); confirmationDiagnostic.pass(true); }, reason: confirmationDiagnostic.terminalReason, apiSnapshot:recordHubSpotRead })) });
    if (!confirmedState) {
      let navigationRegistration: PostAcceptRegistration | undefined;
      if (saved) {
        const observedAtMs = elapsed(parentScanStartedAtMs, saved.observedAtEpochMs);
        decisionEvidence = {policyVersion:"semantic_consent_registration.v2", decision:"granted", basis:"verified_state",
          observedStateSha256:saved.stateHash, observedAtMs, timestampBasis:"verified_state_observed"};
        navigationRegistration = {status:"confirmed", acceptanceExercised:true, actionDispatchedAtMs, acceptanceRegisteredAtMs:observedAtMs,
          witnesses:[{witnessType:"cmp_api_state", key:"osano", expectedState:"all_configurable_purposes_granted_after_accept",
            observedAtMs, observedStateHash:saved.stateHash, corroboratingOnly:false}]};
        formCaptureHandle?.continueThrough(observedAtMs, observationWindowMs);
        limitations.push("observation_window_aborted_after_confirmed_acceptance","osano_saved_event_and_sdk_read_in_original_document");
      } else {
        limitations.push("acceptance_registration_not_confirmed");
      }
      const captureStartedAtMs = Date.now();
      if (input.formSnapshotReviewer && diagnostics.click.outcome === "completed" && !actionDocumentChanged &&
        targetStillAuthorized() && !effectiveSignal?.aborted) {
        formSnapshotHandle = startAfterAcceptClickFormSnapshots({ page,
          exactTargetUrl: normalizeTargetUrl(authorizedExactTargetUrl ?? observationTargetUrl), parentScanStartedAtMs,
          actionDispatchedAtMs, reviewer: input.formSnapshotReviewer,
          deadlineAtMs: Math.min(actionDispatchedAtEpochMs + observationWindowMs,
            resultBudgetDeadlineAtMs ?? Number.POSITIVE_INFINITY), signal: effectiveSignal,
          onDocumentBound: token => formCaptureHandle?.bindMainDocument(token) });
      }
      const terminalRead = createTerminalRead();
      const stopReason = await finishAfterActionWindow({
        onFinalWindow: terminalRead.start,
        dispatchedAtEpochMs: actionDispatchedAtEpochMs, observationWindowMs,
        clickCompleted: diagnostics.click.outcome === "completed", signal: effectiveSignal, targetStillAuthorized,
      });
      // Freeze the unconfirmed branch at the same boundary as a confirmed
      // observation. Terminal snapshots must not extend network collection or
      // consume its bounded request inventory after the window has ended.
      const observationEndedAtEpochMs = Date.now();
      networkObservationClosed = true;
      sourcePendingAtEnd = postActionRequests.filter(row => activeRequestIds.has(row.requestId)).length;
      originDomStorageCapture?.finish();
      formCapture = formCaptureHandle?.finish();
      formSnapshotCapture = await formSnapshotHandle?.finish();
      timing.observationMs = Math.max(0, Date.now() - captureStartedAtMs);
      if (stopReason !== "window_elapsed") limitations.push(`after_action_capture:${stopReason}`);
      cancellation();
      let postActionStorage: PostRefusalStorageItem[] | undefined;
      if (!effectiveSignal?.aborted && targetStillAuthorized()) {
        postActionStorage = await captureStorage(context, page, observationTargetUrl, limitations, undefined, (d) => { storageCollectionDiagnostics.postAction = d; }).catch(() => undefined);
      }
      const capturedWrites = !effectiveSignal?.aborted && targetStillAuthorized()
        ? await readStorageWrites(page).catch(() => []) : [];
      const captureEndedAtMs = elapsed(parentScanStartedAtMs);
      const requests = classifyRequests(retainedRequests(), parentScanStartedAtMs);
      afterActionCapture = {
        policyVersion: "bounded_after_action_capture.v1", action: "accept",
        requestRetentionPolicy: ACCEPT_REQUEST_RETENTION_POLICY,
        activationStatus: diagnostics.click.outcome === "completed" ? "completed" : "uncertain",
        actionDispatchedAtMs, captureEndedAtMs, requestedWindowMs: observationWindowMs, stopReason,
        requestsDropped: captureCoverage.requestsDroppedAfterAction,
        storageSnapshotRetained: postActionStorage !== undefined,
        storageWriteCoverage: "bounded_main_document_sample",
        storageWrites: capturedWrites.filter((write) => write.observedAtEpochMs >= actionDispatchedAtEpochMs &&
          write.observedAtEpochMs <= observationEndedAtEpochMs)
          .flatMap((write) => {
            const row = classifyStorageWrite(write, parentScanStartedAtMs, actionDispatchedAtEpochMs, observationTargetUrl, postActionStorage ?? []);
            return row ? [{ storageType: row.storageType, name: row.name, hostname: row.hostname,
              observedAtMs: row.observedAtMs, nonEssential: row.nonEssential, vendor: row.vendor }] : [];
          }).slice(0, 48),
        requestIds: requests.filter((row) => row.startedAtMs >= actionDispatchedAtMs && row.startedAtMs <= captureEndedAtMs).map((row) => row.requestId),
      };
      terminalDecisionEvidence = terminalRead.retained(afterActionCapture);
      if (terminalDecisionEvidence) confirmationDiagnostic.terminalReason("verified_decision");
      if (selectedRecipe.confirmation.kind === "cmp_api_consent_state_changed" && selectedRecipe.confirmation.provider === "hubspot" &&
        confirmationBaseline.kind === "cmp_api_consent_state_changed" && (confirmationScope === page || confirmationScope === page.mainFrame())) {
        notificationAcknowledgment = retainNotificationAcknowledgment({before:confirmationBaseline.apiRead,after:lastHubSpotRead,
          proof:actionControlProof,capture:afterActionCapture,storage:postActionStorage??[],writes:capturedWrites,
          clockOriginAtMs:parentScanStartedAtMs,mainDocumentStable:!sourceDocumentChanged&&!actionDocumentChanged&&!effectiveSignal?.aborted,
          clickCompleted:diagnostics.click.outcome === "completed",terminalDecisionConfirmed:!!terminalDecisionEvidence});
      }
      return await finalize({
        resolverFound: true,
        registration: navigationRegistration ?? {
          status: cancellation() ? "aborted" : "unconfirmed",
          acceptanceExercised: false,
          actionDispatchedAtMs,
          reason: cancellation()
            ? "abort_requested_during_confirmation"
            : "cmp_acceptance_state_not_observed",
          witnesses: [],
        },
        preActionCapturedAtMs,
        preActionStorage,
        ...(postActionStorage ? { postActionStorage, postActionCapturedAtMs: captureEndedAtMs } : {}),
        requests,
      });
    }

    acceptanceRegisteredAtEpochMs = confirmedState.observedAtEpochMs ?? Date.now();
    if (confirmedState.observedAtEpochMs === undefined) limitations.push("registration_timestamp_is_observation_upper_bound");
    graphCapture?.confirmAction(parentScanStartedAtMs + elapsed(parentScanStartedAtMs, acceptanceRegisteredAtEpochMs));
    void graphCapture?.snapshotStorage();
    const acceptanceRegisteredAtMs = elapsed(parentScanStartedAtMs, acceptanceRegisteredAtEpochMs);
    decisionEvidence = { policyVersion: "semantic_consent_registration.v2", decision: "granted", basis: "verified_state",
      ...(confirmedState.tcfPurposeEvidence ? { tcfPurposeEvidence: confirmedState.tcfPurposeEvidence } : {}),
      ...(confirmedState.tcfApiSource ? { tcfApiSource: confirmedState.tcfApiSource } : {}),
      ...(confirmedState.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:confirmedState.cookieYesLegacyReceiptEvidence} : {}),
      ...(confirmedState.complianzReceiptEvidence ? {complianzReceiptEvidence:confirmedState.complianzReceiptEvidence} : {}),
      ...(confirmedState.osanoReceiptEvidence ? {osanoReceiptEvidence:confirmedState.osanoReceiptEvidence} : {}),
      ...(confirmedState.oneTrustGroupEvidence ? { oneTrustGroupEvidence: confirmedState.oneTrustGroupEvidence } : {}),
      observedStateSha256: confirmedState.stateHash,
      observedAtMs: acceptanceRegisteredAtMs, timestampBasis: confirmedState.observedAtEpochMs === undefined
        ? "verified_state_observed" : "instrumented_state_write" };
    activeRequestIdsAtAcceptanceRegistration = [...activeRequestIds].slice(0, 48);
    for (const captured of retainedRequests()) {
      captured.startedAtEpochMs = captured.request.timing().startTime > 0
        ? captured.request.timing().startTime : captured.startedAtEpochMs;
      const ancestor = captured.request.redirectedFrom();
      const ancestorStart = ancestor ? requestStartedAtEpochMs.get(ancestor) : undefined;
      captured.inFlightAtAcceptanceRegistration ||= captured.startedAtEpochMs < acceptanceRegisteredAtEpochMs ||
        (ancestorStart !== undefined && ancestorStart < acceptanceRegisteredAtEpochMs);
    }
    const witnesses: PostAcceptRegistration["witnesses"] = [{
      observedAtMs: acceptanceRegisteredAtMs,
      witnessType: confirmedState.witnessType,
      ...(confirmedState.key ? { key: confirmedState.key } : {}),
      expectedState: confirmedState.expectedState,
      observedStateHash: confirmedState.stateHash,
      corroboratingOnly: false,
    }];
    let bannerTransitionAtMs: number | undefined;
    if (selectedRecipe.bannerSelector) {
      // This corroboration is independent of the verified state. Do not
      // postpone form capture or the activity window behind a renderer read.
      void locatorIsVisible(page, selectedRecipe.bannerSelector, selectedRecipe.bannerFrameUrl).then(visible => {
        if (!visible && !effectiveSignal.aborted && !sourceDocumentChanged && targetStillAuthorized()) {
          bannerTransitionAtMs = elapsed(parentScanStartedAtMs);
        }
      });
    }
    const registration: PostAcceptRegistration = {
      status: "confirmed",
      acceptanceExercised: true,
      actionDispatchedAtMs,
      acceptanceRegisteredAtMs,
      witnesses,
    };
    formCaptureHandle?.continueThrough(acceptanceRegisteredAtMs,
      remainingResultBudgetMs(observationWindowMs));

    if (input.formSnapshotReviewer && diagnostics.click.outcome === "completed" && !actionDocumentChanged) {
      formSnapshotHandle = startRegisteredPostAcceptFormSnapshots({ page,
        exactTargetUrl: normalizeTargetUrl(authorizedExactTargetUrl ?? observationTargetUrl), parentScanStartedAtMs,
        actionDispatchedAtMs, acceptanceRegisteredAtMs, reviewer: input.formSnapshotReviewer,
        deadlineAtMs: Math.min(parentScanStartedAtMs + acceptanceRegisteredAtMs + observationWindowMs,
          resultBudgetDeadlineAtMs ?? Number.POSITIVE_INFINITY), signal: effectiveSignal,
        onLateFormDetected: extendResultBudgetForLateForm,
        onDocumentBound: token => formCaptureHandle?.bindMainDocument(token) });
    }
    extendFormLifecycle = () => {
      if (sharedFormEndAtMs !== undefined || !resultBudgetDeadlineAtMs) return;
      const bootstrap = postActionRequests.find(row=>isPendingFormBootstrap(row.request.url()));
      const originalWindowEndedAtMs=acceptanceRegisteredAtMs+observationWindowMs;
      const workerDeadlineAtMs=resultBudgetDeadlineAtMs-parentScanStartedAtMs;
      const endAtMs=Math.min(originalWindowEndedAtMs+8000,workerDeadlineAtMs-ACCEPT_RESULT_FINALIZATION_RESERVE_MS);
      if (!bootstrap || Date.now()>=parentScanStartedAtMs+originalWindowEndedAtMs ||
        !formCaptureHandle?.followThrough({originalWindowEndedAtMs,endAtMs,workerDeadlineAtMs,triggerRequestId:bootstrap.requestId})) return;
      sharedFormEndAtMs=endAtMs;
      formSnapshotHandle?.followThrough({reason:"retained_form_bootstrap",triggerRequestId:bootstrap.requestId,
        originalWindowEndedAtMs,captureDeadlineAtMs:endAtMs,workerDeadlineAtMs});
    };
    extendFormLifecycle();
    const registeredTerminal = input.productionProjectable === true && diagnostics.click.outcome === "completed" &&
      (boundControlDispatch || input.interactionAuthorization.kind === "loopback") &&
      (confirmationScope === page || confirmationScope === page.mainFrame())
      ? createTerminalRead(acceptanceRegisteredAtEpochMs) : undefined;
    const observationStartedAtMs = Date.now();
    const requireFullWindow = Boolean(formCaptureHandle || input.requireFullConfiguredWindow || input.observeWithdrawal);
    const observationResult = await waitForPostAcceptObservation({
      confirmation: selectedRecipe.confirmation,
      onObservationTick: registeredTerminal?.tick,
      confirmedState,
      getCapturedRequests: () => retainedRequests(),
      observationWindowMs,
      requireFullWindow,
      page,
      parentScanStartedAtMs,
      acceptanceRegisteredAtEpochMs,
      canExitEarly: () => !requireFullWindow && (!formSnapshotHandle || formSnapshotHandle.done()),
      signal: effectiveSignal,
      targetUrl: observationTargetUrl,
    });
    const observationEndedAtEpochMs = Date.now();
    timing.observationMs = Math.max(0, observationEndedAtEpochMs - observationStartedAtMs);
    timing.observationEndedAtMs = elapsed(parentScanStartedAtMs, observationEndedAtEpochMs);
    sourcePendingAtEnd = postActionRequests.filter(row => activeRequestIds.has(row.requestId)).length;
    originDomStorageCapture?.finish();
    networkObservationClosed = true;
    // The storage read and optional masked-image completion are independent
    // same-session reads after the observation window. Overlap their browser
    // work so an image cannot spend the result's finalization allowance.
    let snapshotFinishedAtMs = formSnapshotHandle ? undefined : observationEndedAtEpochMs;
    const terminalReadDeadlineAtMs = resultBudgetDeadlineAtMs === undefined
      ? Infinity : resultBudgetDeadlineAtMs - ACCEPT_RESULT_FINALIZATION_RESERVE_MS;
    const terminalReads = Promise.all([
      formSnapshotHandle?.finish().then(snapshot => {
        snapshotFinishedAtMs = Date.now();
        return snapshot;
      }) ?? Promise.resolve(undefined),
      captureStorage(context, page, observationTargetUrl, limitations, graphCapture?.cookies,
        (d) => { storageCollectionDiagnostics.postAction = d; },
        { deadlineAtMs: terminalReadDeadlineAtMs, signal: effectiveSignal }).then(storage => ({
          storage, capturedAtMs: elapsed(parentScanStartedAtMs),
        })),
      readWithinAcceptDeadline(
        () => readActionWriteCapture<InstrumentedStorageWrite>(page!, "__certscoreReadPostAcceptWrites"),
        { writes: [] },
        terminalReadDeadlineAtMs,
        effectiveSignal,
      ),
    ]);
    let formFollowupSettled = false;
    if (sharedFormEndAtMs !== undefined) {
      while (!effectiveSignal?.aborted && Date.now() < parentScanStartedAtMs + sharedFormEndAtMs) {
        // The image inventory may have found a later form after the last
        // structured sample. Let the existing sampler catch up before ending.
        if (snapshotFinishedAtMs !== undefined && formCaptureHandle?.finishSettledFollowup(snapshotFinishedAtMs)) {
          formFollowupSettled = true;
          break;
        }
        await waitForDelay(Math.min(50, Math.max(0, parentScanStartedAtMs + sharedFormEndAtMs - Date.now())), effectiveSignal).catch(() => undefined);
      }
    }
    formCapture = formCaptureHandle?.finish();
    const [finishedSnapshot, storageRead, writeCapture] = await terminalReads;
    const instrumentedWrites = writeCapture.writes;
    sourceHookInstalledAtMs = writeCapture.metadata?.hookInstalledAtMs;
    const postActionStorage = storageRead.storage;
    if (bannerTransitionAtMs !== undefined && bannerTransitionAtMs <= timing.observationEndedAtMs) {
      witnesses.push({ witnessType: "banner_transition", observedAtMs: bannerTransitionAtMs, corroboratingOnly: true });
    }
    // Both collectors have finished inside the same shortened lifecycle.
    // Retain their shared actual end; the packet still validates every image
    // and inventory timestamp against it and the unchanged worker deadline.
    formSnapshotCapture = formFollowupSettled && finishedSnapshot?.contractVersion === "certscore.post_accept_form_snapshots.v8" && formCapture?.window
      ? {...finishedSnapshot, followup: {...finishedSnapshot.followup, captureDeadlineAtMs: formCapture.window.endedAtMs}}
      : finishedSnapshot;
    timing.observationExitReason = observationResult.reason;
    observationCoverageSufficient = observationResult.completed;
    if (!observationResult.completed) {
      cancellation();
      limitations.push(resultBudgetExhausted
        ? "observer_result_budget_exhausted_after_confirmed_acceptance"
        : "observation_window_aborted_after_confirmed_acceptance");
    } else if (observationResult.reason !== "window_elapsed") {
      limitations.push(`observation_early_exit:${observationResult.reason}`);
    }
    void graphCapture?.snapshotStorage();
    const postActionCapturedAtMs = storageRead.capturedAtMs;
    const requests = classifyRequests(
      retainedRequests(),
      parentScanStartedAtMs,
      acceptanceRegisteredAtEpochMs,
      input.retainConfirmedAfterClickInventory || input.observeWithdrawal,
    );
    const terminalStorage = storageCollectionDiagnostics.postAction;
    if ((input.retainConfirmedAfterClickInventory || input.observeWithdrawal) && actionControlProof?.action === "accept" &&
        diagnostics.click.outcome === "completed" && diagnostics.navigation.documentCommitted &&
        diagnostics.navigation.finalUrlAuthorized && !sourceDocumentChanged && !effectiveSignal?.aborted &&
        observationResult.completed && observationResult.reason === "window_elapsed") {
      const afterClick = requests.filter(row => row.startedAtMs >= actionDispatchedAtMs &&
        row.startedAtMs <= timing.observationEndedAtMs!);
      const starts = new Map(afterClick.map(row => [row.requestId, row.startedAtMs]));
      afterActionCapture = {
        policyVersion: "bounded_after_action_capture.v2", action: "accept", activationStatus: "completed",
        requestRetentionPolicy: ACCEPT_REQUEST_RETENTION_POLICY,
        actionDispatchedAtMs, captureEndedAtMs: Math.max(timing.observationEndedAtMs, postActionCapturedAtMs),
        requestedWindowMs: observationWindowMs, stopReason: "window_elapsed",
        requestsDropped: captureCoverage.requestsDroppedAfterAction,
        storageSnapshotRetained: postActionCapturedAtMs >= actionDispatchedAtMs + observationWindowMs &&
          terminalStorage !== undefined &&
          [terminalStorage.cookies, terminalStorage.localStorage, terminalStorage.sessionStorage].every(channel => channel.status !== "failed"),
        storageWriteCoverage: "bounded_main_document_sample",
        storageWrites: instrumentedWrites.filter(write => write.observedAtEpochMs >= actionDispatchedAtEpochMs &&
          write.observedAtEpochMs <= observationEndedAtEpochMs)
          .flatMap(write => {
            const row = classifyStorageWrite(write, parentScanStartedAtMs, actionDispatchedAtEpochMs, observationTargetUrl, postActionStorage);
            return row ? [{ storageType: row.storageType, name: row.name, hostname: row.hostname,
              observedAtMs: row.observedAtMs, nonEssential: row.nonEssential, vendor: row.vendor }] : [];
          }).slice(0, 48),
        requestIds: afterClick.map(row => row.requestId),
        requestAncestry: retainedRequests().flatMap(row => {
          const started = starts.get(row.requestId);
          if (started === undefined) return [];
          const root = requestStartedAtEpochMs.get(row.request);
          return [{ requestId: row.requestId, rootStartedAtMs: root === undefined ? started :
            Math.min(started, elapsed(parentScanStartedAtMs, root)) }];
        }),
      };
    }
    if (registeredTerminal && observationResult.completed && observationResult.reason === "window_elapsed" &&
      timing.observationMs >= observationWindowMs && captureCoverage.requestsDroppedAfterAction === 0 &&
      postActionCapturedAtMs >= acceptanceRegisteredAtMs + observationWindowMs && terminalStorage &&
      [terminalStorage.cookies, terminalStorage.localStorage, terminalStorage.sessionStorage].every(channel => channel.status !== "failed")) {
      terminalDecisionEvidence = registeredTerminal.retained(undefined, {
        action: "accept", dispatchedAtMs: actionDispatchedAtMs, startedAtMs: acceptanceRegisteredAtMs,
        requiredWindowMs: observationWindowMs, endedAtMs: elapsed(parentScanStartedAtMs, observationEndedAtEpochMs),
      });
      if (terminalDecisionEvidence) confirmationDiagnostic.terminalReason("verified_decision");
    } else {
      registeredTerminal?.discard();
    }
    const postAcceptNonEssentialRequests = requests.filter((request) =>
      request.nonEssential &&
      !request.inFlightAtAcceptanceRegistration &&
      typeof request.msOffsetFromAccept === "number" &&
      request.msOffsetFromAccept >= 0
    ).slice(0, 24);
    const eligibleWritesAfterAccept = instrumentedWrites
      .filter((write) => write.observedAtEpochMs > acceptanceRegisteredAtEpochMs! &&
        write.observedAtEpochMs <= observationEndedAtEpochMs)
      .flatMap((write) => {
        const classified = classifyStorageWrite(write, parentScanStartedAtMs, acceptanceRegisteredAtEpochMs!,
          observationTargetUrl, postActionStorage);
        return classified?.nonEssential ? [{ classified, deletion: write.deletion }] : [];
      });
    const retainedWritesAfterAccept = eligibleWritesAfterAccept.slice(0, 48);
    const writesAfterAccept = retainedWritesAfterAccept.map(row => row.classified);
    const preActionByIdentity = new Map(preActionStorage.map((item) => [storageKey(item), item]));
    const itemsCreatedOrChangedAfterAccept = postActionStorage.filter((item) => {
      const before = preActionByIdentity.get(storageKey(item));
      return item.nonEssential && before?.valueHash !== item.valueHash;
    }).slice(0, 24);
    // Use the decision read retained inside the action window. Image-only
    // settling must not introduce a later consent contradiction.
    const finalTcfSnapshot = observationResult.tcfData;
    const finalTcfObservedAtEpochMs = observationResult.tcfData &&
        observationResult.tcfObservedAtEpochMs !== undefined
      ? observationResult.tcfObservedAtEpochMs
      : undefined;
    const tcfSnapshot = finalTcfSnapshot;
    const postAcceptTcfState = tcfSnapshot
      ? tcfState(
          tcfSnapshot,
          elapsed(parentScanStartedAtMs, finalTcfObservedAtEpochMs ?? Date.now()),
        )
      : undefined;
    const contradictionObserved = acceptanceContradictionObserved(
      selectedRecipe.confirmation,
      confirmedState,
      tcfSnapshot,
    );
    const observations = buildObservations({
      acceptanceRegisteredAtMs,
      contradictionObserved,
      postAcceptNonEssentialRequests,
      postAcceptTcfState,
      writesAfterAccept,
    });

    const acceptPacket = await finalize({
      resolverFound: true,
      registration,
      preActionCapturedAtMs,
      postActionCapturedAtMs,
      preActionStorage,
      postActionStorage,
      requests,
      postAcceptNonEssentialRequests,
      mainDocumentWriteCoverage: buildActionWriteCoverage({ metadata: writeCapture.metadata, targetUrl: observationTargetUrl,
        windowStartedAtMs: acceptanceRegisteredAtEpochMs, windowEndedAtMs: observationEndedAtEpochMs,
        windowCompleted: observationResult.completed && observationResult.reason === "window_elapsed",
        retainedWindowCount: instrumentedWrites.filter(write => write.observedAtEpochMs > acceptanceRegisteredAtEpochMs! && write.observedAtEpochMs <= observationEndedAtEpochMs).length,
        eligibleWindowCount: eligibleWritesAfterAccept.length, retainedEligibleCount: writesAfterAccept.length,
        // Unclassified writes cannot establish a negative; retain an explicit limitation.
        unresolvedWindowCount: instrumentedWrites.filter(write => {
          if (write.observedAtEpochMs <= acceptanceRegisteredAtEpochMs! || write.observedAtEpochMs > observationEndedAtEpochMs) return false;
          const purpose = vendorFor({ type: write.storageType === "cookie" ? "cookie" : "cmp_runtime",
            cookieName: write.storageType === "cookie" ? write.name : undefined,
            storageKey: write.storageType === "cookie" ? undefined : write.name,
            hostname: new URL(observationTargetUrl).hostname })?.purpose;
          return !purpose || purpose === "unknown";
        }).length,
      }),
      writesAfterAccept,
      itemsCreatedOrChangedAfterAccept,
      ...(postAcceptTcfState ? { postAcceptTcfState } : {}),
      observations,
    });
    if (input.onLocalKlaroWithdrawal && page && !effectiveSignal?.aborted &&
        acceptPacket.acceptanceRegistration.status === "confirmed" &&
        acceptPacket.acceptanceRegistration.acceptanceExercised) {
      const liveCanaryScanId = input.crawlPageExactUrl === input.url && input.interactionAuthorization.kind === "scan_target" &&
        input.interactionAuthorization.normalizedUrl === input.url &&
        isScopedLiveKlaroChoiceVisit(input.url, input.localLiveKlaroChoiceScanId) ? input.localLiveKlaroChoiceScanId : undefined;
      const production = input.crawlPageExactUrl === input.url && input.interactionAuthorization.kind === "scan_target" &&
        input.interactionAuthorization.normalizedUrl === input.url && input.productionKlaroReturn?.path === "withdrawal" &&
        isScopedProductionKlaroReturn(input.url, input.productionKlaroReturn) ? input.productionKlaroReturn : undefined;
      if (input.requireWithdrawalActivity) {
        const fixtureAnalyticsUrl = production || liveCanaryScanId || (isKlaroLoopbackCanaryPage(input.url) &&
          new URL(input.url).origin === localKlaroFixtureOrigin())
          ? new URL("analytics.json", input.url).href : undefined;
        const eligibility = acceptWithdrawalEligibility(acceptPacket,
          retainedWritesAfterAccept.flatMap(row => row.deletion ? [] : [row.classified]), fixtureAnalyticsUrl);
        if (eligibility !== "eligible" || sourceDocumentChanged || page.url() !== input.url) {
          input.onLocalKlaroWithdrawal(unavailableLocalKlaroWithdrawal(input.url,
            eligibility !== "eligible" ? eligibility : "exact_target_unavailable"));
          return acceptPacket;
        }
      }
      input.onLocalKlaroWithdrawal(await observeLocalKlaroWithdrawal(page, input.url, effectiveSignal,
        input.onLocalKlaroWithdrawalState, liveCanaryScanId, production));
    }
    if (!input.observeWithdrawal || !page) return acceptPacket;
    const finishWithdrawal = (withdrawal: NonNullable<PostAcceptEvidencePacket["withdrawal"]>) =>
      writePacket(postAcceptEvidencePacketSchema.parse({ ...acceptPacket, withdrawal }));
    const eligibility = acceptWithdrawalEligibility(acceptPacket,
      retainedWritesAfterAccept.flatMap(row => row.deletion ? [] : [row.classified]));
    if (eligibility !== "eligible") return finishWithdrawal(unavailableWithdrawal(eligibility));
    if (sourceDocumentChanged || page.url() !== input.url || sourceFrameBinding.boundFrame !== page.mainFrame() ||
        !sourceFrameBinding.current) {
      return finishWithdrawal(unavailableWithdrawal("exact_target_unavailable"));
    }
    const cmp = acceptPacket.actionControlProof?.cmpId?.toLowerCase();
    if (cmp !== "klaro" && cmp !== "onetrust") return finishWithdrawal(unavailableWithdrawal("unsupported_cmp"));
    const remaining = Math.min(withdrawalContinuationBudgetMs, (input.withdrawalDeadlineAtMs ?? Infinity) - Date.now());
    if (remaining < withdrawalContinuationBudgetMs - 2_000 || input.signal?.aborted) {
      return finishWithdrawal(unavailableWithdrawal("lane_deadline"));
    }
    const withdrawalSignal = AbortSignal.any([sourceFrameBinding.signal, AbortSignal.timeout(remaining),
      ...(input.signal ? [input.signal] : [])]);
    return finishWithdrawal(await observePostAcceptWithdrawal(page, input.url, cmp,
      withdrawalSignal, input.onWithdrawalReady));
  } catch (error) {
    if (!(error instanceof ActionOperationStopped)) throw error;
    resultBudgetAbortController.abort(error);
    cancellation();
    limitations.push("observer_browser_operation_boundary_exhausted");
    return await finalize({resolverFound:false, resolverReason:"observer_browser_operation_boundary_exhausted",
      registration:unconfirmedRegistration("aborted","observer_browser_operation_boundary_exhausted"),
      requests:classifyRequests(retainedRequests(),parentScanStartedAtMs)});
  } finally {
    stage("cleanup");
    deferredPrimingController?.abort();
    sourceFrameBinding.dispose();
    cookieScriptReload?.dispose();
    // Finalization already froze the optional sample. Cleanup must run even if
    // a capture-side failure interrupted packet construction.
    try { await formSnapshotHandle?.finish(); } catch { /* Optional image work is bounded and cannot block cleanup. */ }
    try { formCaptureHandle?.finish(); } catch { /* Optional form evidence cannot block browser cleanup. */ }
    if (resultBudgetTimer) clearTimeout(resultBudgetTimer);
    finishOptionalRuntimeGraph(graphCapture, "post_accept", "action_capture_closed");
    originDomStorageCapture?.finish();
    void boundControlElement?.dispose().catch(() => undefined);
    actionDiscovery?.dispose();
    passiveCmpCapture?.finish();
    receiptCapture?.finish();
    oneTrustSdkCapture?.dispose();
    // Initiate cleanup even after abort, but do not let transport shutdown hold
    // an already-frozen packet beyond the existing result deadline.
    const cleanupDeadline = Math.min(resultBudgetDeadlineAtMs ?? Infinity, Date.now() + 250);
    const closingContext = context?.close().catch(() => undefined);
    const closingBrowser = ownsBrowser ? browser?.close().catch(() => undefined) : undefined;
    await readWithinAcceptDeadline(() => Promise.all([closingContext, closingBrowser]).then(() => undefined), undefined, cleanupDeadline);
  }
}

function validatedRecipes(input: PostAcceptObserverInput) {
  const selected = input.recipeCandidates?.length ? input.recipeCandidates : [input.recipe];
  if (selected.length > CONSENT_ACTION_RECIPE_CANDIDATE_MAX) {
    throw new Error(`Post-Accept recipe candidate set exceeds the bounded maximum of ${CONSENT_ACTION_RECIPE_CANDIDATE_MAX}.`);
  }
  const deduped = new Map<string, PostAcceptActionRecipe>();
  for (const recipe of selected) {
    if (recipe.artifactVersion !== "certscore.post_accept_action_recipe.v1") continue;
    if (!recipe.controlSelector.trim() || !recipe.recipeId.trim()) continue;
    if (
      recipe.controlExpectedNormalizedLabel !== undefined &&
      (
        !recipe.controlExpectedNormalizedLabel.trim() ||
        recipe.controlExpectedNormalizedLabel.length > 240 ||
        recipe.controlExpectedNormalizedLabel !== normalizeAcceptControlLabel(
          recipe.controlExpectedNormalizedLabel,
        )
      )
    ) continue;
    deduped.set(recipe.recipeId, recipe);
  }
  if (deduped.size === 0) throw new Error("Post-Accept observer requires a deterministic action recipe.");
  return [...deduped.values()];
}

function unconfirmedRegistration(
  status: "not_attempted" | "unsupported" | "aborted",
  reason: string,
): PostAcceptRegistration {
  return { status, acceptanceExercised: false, reason, witnesses: [] };
}

function cookieScriptAcceptRecipe(): PostAcceptActionRecipe | undefined {
  const confirmation = getKnownCmpDefinitionByName("CookieScript")?.acceptConfirmation;
  if (confirmation?.kind !== "cmp_api_consent_state_changed" || confirmation.provider !== "cookiescript" ||
      !cmpActionRecipeEnabled({canonicalName:"CookieScript", action:"accept"})) return undefined;
  return {
    artifactVersion: "certscore.post_accept_action_recipe.v1",
    recipeId: "passive-exact:CookieScript:accept:v1",
    cmpId: "CookieScript",
    resolverMethod: "canonical_consent_control_registry_recipe",
    controlSelector: COOKIE_SCRIPT_ACCEPT_ROLE_SELECTOR,
    bannerSelector: "#cookiescript_injected",
    confirmation,
  };
}

async function waitForDeterministicRecipe(
  page: Page,
  recipes: PostAcceptActionRecipe[],
  timeoutMs: number,
  signal?: AbortSignal,
  discovery?: ConsentActionDiscovery,
  reportDiagnostic?: ResolverReporter,
  outerDeadlineAtMs?: number,
  mainFrameOnly = false,
  checkExpectedLabelFirst = false,
): Promise<
  | {
      status: "found";
      recipe: PostAcceptActionRecipe;
      control: Locator;
      scope: Page | Frame;
      retainedNativeControl?: Locator;
    }
  | { status: "not_found" | "ambiguous" | "aborted" }
> {
  // A live candidate may use the remaining outer budget to finish the full
  // uniqueness sweep. A partial sweep never authorizes dispatch.
  let deadlineAtMs = Date.now() + timeoutMs;
  let prioritizedRecipeId: string | undefined;
  let scrolledBradescoBanner = false;
  do {
    if (signal?.aborted) return { status: "aborted" };
    const attemptRevision = discovery?.revision ?? 0;
    let matches: Array<{
      recipe: PostAcceptActionRecipe;
      control: Locator;
      scope: Page | Frame;
    }> = [];
    let selectorMatchCount = 0;
    let visibleCount = 0;
    let enabledCount = 0;
    let labelMatchCount = 0;
    const matchedCmpIds = new Set<string>();
    const matchedControlLabels = new Set<string>();
    const reportIncompleteSweep = () => reportDiagnostic?.({ source: "named_recipe", state: "binding_budget_exhausted",
      selectorMatchCount, visibleCount, enabledCount, labelMatchCount, actionableCount: 0,
      cmpIds: [...matchedCmpIds], controlLabels: [...matchedControlLabels] });
    const viewportPendingRecipeIds: string[] = [];
    let scopeNotInteractive = false;
    let incompleteScopedSweep = false;
    const recipesForAttempt = prioritizedRecipeId
      ? recipes.filter((recipe) => recipe.recipeId === prioritizedRecipeId)
      : recipes;
    recipeSweep: for (const recipe of recipesForAttempt) {
      if (signal?.aborted) return { status: "aborted" };
      // Never claim uniqueness from a truncated multi-recipe sweep.
      if (timeoutMs > 0 && Date.now() >= deadlineAtMs) { reportIncompleteSweep(); return { status: "not_found" }; }
      for (const scope of mainFrameOnly ? [page] : selectorScopes(page, recipe.controlFrameUrl)) {
        if (signal?.aborted) return { status: "aborted" };
        if (timeoutMs > 0 && Date.now() >= deadlineAtMs) { reportIncompleteSweep(); return { status: "not_found" }; }
        if (recipe.accessibleControl?.kind === "scoped_accessible_control") {
          const control = await resolveScopedAccessibleControl(scope, recipe.accessibleControl,
            timeoutMs > 0 ? deadlineAtMs : undefined, signal);
          if (control === "ambiguous") {
            reportDiagnostic?.({source: "named_recipe", state: "scope_ambiguous", selectorMatchCount,
              visibleCount, enabledCount, labelMatchCount, actionableCount: 0,
              cmpIds: recipe.cmpId ? [recipe.cmpId] : [], controlLabels: []});
            return {status: "ambiguous"};
          }
          if (control === "incomplete") {
            incompleteScopedSweep = true;
            matches = [];
            break recipeSweep;
          }
          if (control) {
            selectorMatchCount += 1;
            visibleCount += 1;
            enabledCount += 1;
            labelMatchCount += 1;
            if (
              !cmpRecipeRequiresViewportHitTarget(recipe.cmpId) ||
              await locatorHasViewportHitTarget(control, { deadlineAtMs: timeoutMs > 0 ? deadlineAtMs : undefined, signal, scope })
            ) {
              if (outerDeadlineAtMs !== undefined) deadlineAtMs = outerDeadlineAtMs;
              matches.push({ recipe, control, scope });
            } else {
              viewportPendingRecipeIds.push(recipe.recipeId);
            }
          }
          continue;
        }
        if (recipe.accessibleControl?.kind === "closed_shadow_accessible_control") {
          if (scope !== page) continue;
          const host = scope.locator(recipe.accessibleControl.scopeSelector);
          if (
            await host.count().catch(() => 0) === 1 &&
            await host.first().isVisible().catch(() => false) &&
            await closedShadowAccessibleControlAvailable(page, recipe.accessibleControl)
          ) {
            selectorMatchCount += 1; visibleCount += 1; enabledCount += 1; labelMatchCount += 1;
            if (outerDeadlineAtMs !== undefined) deadlineAtMs = outerDeadlineAtMs;
            matches.push({ recipe, control: host.first(), scope });
          }
          continue;
        }
        const locator = scope.locator(recipe.controlSelector);
        const rawCount = await locator.count().catch(() => 0);
        if (rawCount > 8) return { status: "ambiguous" };
        const count = rawCount;
        selectorMatchCount += count;
        if (count > 0) {
          if (recipe.cmpId) matchedCmpIds.add(recipe.cmpId);
          if (recipe.controlExpectedNormalizedLabel) matchedControlLabels.add(recipe.controlExpectedNormalizedLabel);
        }
        for (let index = 0; index < count; index += 1) {
          const control = locator.nth(index);
          const expectedLabel = recipe.controlExpectedNormalizedLabel;
          const retainedLabelMatches = checkExpectedLabelFirst && expectedLabel !== undefined
            ? (await normalizedAcceptLocatorLabels(control)).includes(expectedLabel)
            : undefined;
          if (retainedLabelMatches === false) continue;
          const readOptions = { deadlineAtMs: timeoutMs > 0 ? deadlineAtMs : undefined, signal, scope };
          const retainedReadiness = retainedLabelMatches
            ? await inspectLocatorConsentReadiness(control, readOptions)
            : undefined;
          const [visible, enabled] = retainedReadiness
            ? [retainedReadiness.actionability.controlVisible, retainedReadiness.actionability.controlEnabled]
            : await Promise.all([
                control.isVisible().catch(() => false),
                locatorEnabledWithinDeadline(control, deadlineAtMs),
              ]);
          const expectedLabelPresent = retainedLabelMatches ??
            (expectedLabel === undefined || (await normalizedAcceptLocatorLabels(control)).includes(expectedLabel));
          if (visible) visibleCount += 1;
          if (enabled) enabledCount += 1;
          if (expectedLabelPresent) labelMatchCount += 1;
          if (visible && enabled && expectedLabelPresent) {
            const readiness = retainedReadiness ?? await inspectLocatorConsentReadiness(control, readOptions);
            if (!readiness.scopeInteractive) { scopeNotInteractive = true; continue; }
            if (recipe.recipeId === BRADESCO_SEGUROS_ACCEPT_CONTROL.recipeId) {
              const geometry = await readWithinAcceptDeadline(
                () => revealBradescoAccept(control, !scrolledBradescoBanner && count === 1 && scope === page, deadlineAtMs),
                {visible: false, moved: false}, deadlineAtMs, signal,
              );
              scrolledBradescoBanner ||= geometry.moved;
              if (!geometry.visible) {
                viewportPendingRecipeIds.push(recipe.recipeId);
                continue;
              }
            }
            if (locatorActionabilitySupportsVerifiedDispatch(readiness.actionability)) {
              if (outerDeadlineAtMs !== undefined) deadlineAtMs = outerDeadlineAtMs;
              matches.push({ recipe, control, scope });
            } else {
              viewportPendingRecipeIds.push(recipe.recipeId);
            }
          }
        }
      }
    }
    matches = await distinctActionTargets(matches, deadlineAtMs, signal);
    if (signal?.aborted) return { status: "aborted" };
    // A final frame read can finish after the search slice. Its partial sweep
    // is diagnostic only; it cannot establish a unique actionable control.
    if (timeoutMs > 0 && Date.now() >= deadlineAtMs) { reportIncompleteSweep(); return { status: "not_found" }; }
    if (incompleteScopedSweep) reportIncompleteSweep();
    else reportDiagnostic?.({ source: "named_recipe",
      state: matches.length > 1 ? "multiple_actionable" : matches.length === 1 ? "single_actionable"
        : selectorMatchCount === 0 ? "selector_absent"
        : checkExpectedLabelFirst && labelMatchCount === 0 ? "label_mismatch"
        : visibleCount === 0 ? "control_hidden"
          : enabledCount === 0 ? "control_disabled" : labelMatchCount === 0 ? "label_mismatch"
            : scopeNotInteractive ? "control_hidden" : viewportPendingRecipeIds.length > 0 ? "control_not_hit_target" : "geometry_unavailable",
      selectorMatchCount: Math.min(64, selectorMatchCount), visibleCount: Math.min(64, visibleCount),
      enabledCount: Math.min(64, enabledCount), labelMatchCount: Math.min(64, labelMatchCount),
      actionableCount: Math.min(64, matches.length),
      cmpIds: [...new Set([...matchedCmpIds, ...matches.map(match => match.recipe.cmpId).filter((id): id is string => Boolean(id))])].slice(0, 8),
      controlLabels: [...new Set([...matchedControlLabels, ...matches.map(match => match.recipe.controlExpectedNormalizedLabel).filter((label): label is string => Boolean(label))])].slice(0, 4),
    });
    if (matches.length === 1) return { status: "found", ...matches[0]! };
    if (matches.length > 1) return { status: "ambiguous" };
    // Some exact named controls (notably HubSpot's animated first layer) are
    // initially visible and enabled while still outside the viewport. Once a
    // single exact recipe/selector/label candidate reaches that state, poll
    // only that registered recipe until it becomes a real hit target. If the
    // candidate disappears or becomes non-unique, return to the full registry
    // on the next attempt; no selector, label, or geometry rule is relaxed.
    prioritizedRecipeId = !incompleteScopedSweep && viewportPendingRecipeIds.length === 1
      ? viewportPendingRecipeIds[0]
      : undefined;
    if (Date.now() >= deadlineAtMs) break;
    const remainingMs = Math.max(0, deadlineAtMs - Date.now());
    const wakeAfterMs = Math.min(prioritizedRecipeId || (mainFrameOnly && checkExpectedLabelFirst && selectorMatchCount === 1 && remainingMs <= 500)
      ? 25 : 150, remainingMs);
    if (discovery) {
      await discovery.waitForSignal(attemptRevision, wakeAfterMs, signal);
    } else {
      await waitForDelay(Math.min(50, wakeAfterMs), signal).catch(() => undefined);
    }
  } while (Date.now() <= deadlineAtMs);
  return { status: "not_found" };
}

type AcceptRecipeResolution = Awaited<ReturnType<typeof waitForDeterministicRecipe>>;

async function waitForDeterministicOrCanonicalAcceptRecipe(
  page: Page,
  recipes: PostAcceptActionRecipe[],
  timeoutMs: number,
  signal?: AbortSignal,
  discovery?: ConsentActionDiscovery,
  reportDiagnostic?: ResolverReporter,
  retainedNativeSelector?: RetainedNativeConsentSelector,
): Promise<AcceptRecipeResolution> {
  const deadlineAtMs = Date.now() + timeoutMs;
  let geometryCmpName: string | undefined;
  const rememberCmp = (name: string) => { geometryCmpName = name; };
  // Network events identify one canonical CMP before selector resolution when
  // possible. Resolve its live, canonically classified first-layer control
  // before consulting the registered selector. The named recipe still owns
  // semantic confirmation; its selector is now a bounded fallback for pages
  // whose live geometry cannot be retained.
  let activeRuntimeRecipes = await resolveActiveRuntimeRecipes(page, recipes, discovery);
  // A positive OneTrust runtime hint only routes the existing named-control
  // verification. Check its live unique control before a broad geometry read
  // can occupy the renderer; all action and semantic gates remain unchanged.
  if (activeRuntimeRecipes.length === 1 && activeRuntimeRecipes[0]?.cmpId === "OneTrust") {
    const namedBudgetMs = Math.min(750, Math.max(0, deadlineAtMs - Date.now()));
    if (namedBudgetMs > 0) {
      const namedResolution = await waitForDeterministicRecipe(
        page, activeRuntimeRecipes, namedBudgetMs, signal, discovery, reportDiagnostic,
      );
      if (namedResolution.status === "found" || namedResolution.status === "aborted") return namedResolution;
    }
  }
  if (activeRuntimeRecipes.length > 0) {
    const canonicalBudgetMs = Math.min(1_000, Math.max(0, deadlineAtMs - Date.now()));
    if (canonicalBudgetMs > 0 && activeRuntimeRecipes.length === 1) {
      const canonicalResolution = await waitForCanonicalAcceptControlRecipe(
        page,
        canonicalBudgetMs,
        signal,
        recipes,
        discovery,
        rememberCmp,
        reportDiagnostic,
        deadlineAtMs,
        retainedNativeSelector,
      );
      if (
        canonicalResolution.status === "found" ||
        canonicalResolution.status === "aborted" ||
        canonicalResolution.status === "ambiguous"
      ) return canonicalResolution;
    }
  }

  let sawAmbiguousResolution = false;
  // A production worker receives the bounded canonical registry, not one
  // site-specific recipe. Give the canonical classifier one geometry pass
  // before an all-registry selector sweep can consume the short search slice.
  // This is also the authorized best-attempt path for non-CMP first layers.
  // It reuses the existing deadline and adds no navigation or observer time.
  if (recipes.length > 1 && activeRuntimeRecipes.length === 0) {
    const initialCanonicalBudgetMs = Math.min(1_000, Math.max(0, deadlineAtMs - Date.now()));
    if (initialCanonicalBudgetMs > 0) {
      const initialCanonicalResolution = await waitForCanonicalAcceptControlRecipe(
        page,
        initialCanonicalBudgetMs,
        signal,
        recipes,
        discovery,
        rememberCmp,
        reportDiagnostic,
        deadlineAtMs,
        retainedNativeSelector,
      );
      if (
        initialCanonicalResolution.status === "found" ||
        initialCanonicalResolution.status === "aborted"
      ) return initialCanonicalResolution;
      if (initialCanonicalResolution.status === "ambiguous") sawAmbiguousResolution = true;
    }
  }
  do {
    if (signal?.aborted) return { status: "aborted" };
    activeRuntimeRecipes = await resolveActiveRuntimeRecipes(page, recipes, discovery);
    if (Date.now() >= deadlineAtMs) break;
    const boundedRecipes = prioritizeConsentActionRecipes(recipes, activeRuntimeRecipes, geometryCmpName);
    const namedResolution = await waitForDeterministicRecipe(
      page,
      boundedRecipes,
      // A runtime-identified CMP needs time to finish one uniqueness sweep
      // across frames. A 50 ms slice repeatedly discarded valid main-frame
      // matches before child-frame checks, especially for contextual controls
      // that intentionally do not meet the generic label threshold.
      // Reallocate the existing search budget; the outer deadline is unchanged.
      Math.min(750, Math.max(0, deadlineAtMs - Date.now())),
      signal,
      discovery,
      reportDiagnostic,
      deadlineAtMs,
    );
    if (namedResolution.status === "found" || namedResolution.status === "aborted") {
      return namedResolution;
    }
    if (namedResolution.status === "ambiguous") sawAmbiguousResolution = true;

    // Use the existing resolver budget. This does not add a navigation, lane,
    // reload, screenshot, or extension to the observer deadline.
    const canonicalBudgetMs = Math.min(750, Math.max(0, deadlineAtMs - Date.now()));
    if (canonicalBudgetMs <= 0) break;
    const canonicalResolution = await waitForCanonicalAcceptControlRecipe(
      page,
      canonicalBudgetMs,
      signal,
      recipes,
      discovery,
      rememberCmp,
      reportDiagnostic,
      deadlineAtMs,
      retainedNativeSelector,
    );
    if (canonicalResolution.status === "found" || canonicalResolution.status === "aborted") {
      return canonicalResolution;
    }
    if (canonicalResolution.status === "ambiguous") sawAmbiguousResolution = true;
  } while (Date.now() < deadlineAtMs);

  // No unbudgeted all-registry sweep after the search deadline.
  return { status: sawAmbiguousResolution ? "ambiguous" : "not_found" };
}

async function waitForCanonicalAcceptControlRecipe(
  page: Page,
  timeoutMs: number,
  signal?: AbortSignal,
  registeredRecipes: PostAcceptActionRecipe[] = [],
  discovery?: ConsentActionDiscovery,
  onCmpDetected?: (name: string) => void,
  reportDiagnostic?: ResolverReporter,
  outerDeadlineAtMs?: number,
  retainedNativeSelector?: RetainedNativeConsentSelector,
): Promise<AcceptRecipeResolution> {
  const deadlineAtMs = Date.now() + timeoutMs;
  let sawAmbiguousCanonicalControl = false;
  do {
    if (signal?.aborted) return { status: "aborted" };
    const attemptRevision = discovery?.revision ?? 0;
    const geometry = await captureConsentControlGeometry(page, {
      candidateLimit: 48,
      containerLimit: 16,
      avoidOverlappingFrameReads: true,
      timeoutMs: Math.max(1, Math.min(750, deadlineAtMs - Date.now())),
    }).catch(() => undefined);
    if (geometry?.cmp.name) onCmpDetected?.(geometry.cmp.name);
    let candidates = geometry?.candidates.filter((candidate) =>
        candidate.actionType === "accept_all" &&
        (hasActionControlStructure(candidate) || (!geometry?.cmp.detected &&
          candidate.consentContextConfirmed && isCustomAcceptControlCandidate(candidate))) &&
        candidate.decisionStatus === "confirmed_visible" &&
        candidate.layer === "first_layer" &&
        candidate.enabled &&
        candidate.intersectsViewport &&
        candidate.classifierConfidence >= 0.8 &&
        (candidate.consentContextConfirmed || geometry?.cmp.detected === true) &&
        Boolean(candidate.selectorHint) &&
        Boolean(candidate.containerSelectorHint)
      ) ?? [];
    const customBindings = new Map<ConsentControlCandidateEvidence, CustomAcceptControlBinding>();
    let customBindingUnverified = false;
    const customCandidates = candidates.filter(candidate => !hasActionControlStructure(candidate));
    // Never establish uniqueness from a truncated candidate set.
    if (customCandidates.length > 8) return { status: "ambiguous" };
    const customBindingDeadline = consentActionBindingDeadline(deadlineAtMs, outerDeadlineAtMs);
    for (const candidate of customCandidates) {
      if (signal?.aborted) return { status: "aborted" };
      const scope = exactAcceptSelectorScope(page, candidate.frameContext.frameKind === "child_frame"
        ? candidate.frameContext.frameUrl : undefined);
      const binding = scope.status === "found"
        ? await inspectCustomAcceptControl(scope.scope.locator(candidate.selectorHint), candidate.containerSelectorHint!, customBindingDeadline, candidate.normalizedLabel)
        : undefined;
      if (binding) customBindings.set(candidate, binding);
      else customBindingUnverified = true;
    }
    candidates = candidates.filter(candidate => hasActionControlStructure(candidate) || customBindings.has(candidate));
    // A custom control and a native control with the same label may be two
    // distinct choices. Do not let native-wrapper alias reduction discard it.
    if (customBindings.size === 0) candidates = collapseEquivalentCanonicalAcceptCandidates(candidates);
    const snapshot: ResolverSnapshot = canonicalResolverDiagnostic({
      geometry, action: "accept_all", actionableCount: candidates.length, bindingUnverified: customBindingUnverified,
    });
    reportDiagnostic?.(snapshot);
    const bindingState = (state: typeof snapshot.state) => reportDiagnostic?.({ ...snapshot, state, actionableCount: 0 });
    if (customBindingUnverified && candidates.length > 0) {
      // An unreadable competing custom choice cannot establish uniqueness for
      // another control, including when its bounded binding read timed out.
      bindingState("control_binding_unverified");
      return { status: "ambiguous" };
    }
    if (candidates.length > 1) {
      sawAmbiguousCanonicalControl = true;
      if (Date.now() >= deadlineAtMs) break;
      const waitMs = Math.min(150, Math.max(0, deadlineAtMs - Date.now()));
      if (discovery) await discovery.waitForSignal(attemptRevision, waitMs, signal);
      else await waitForDelay(Math.min(50, waitMs), signal).catch(() => undefined);
      continue;
    }
    const candidate = candidates[0];
    if (candidate) {
      const bindingDeadlineAtMs = consentActionBindingDeadline(deadlineAtMs, outerDeadlineAtMs);
      if (bindingDeadlineAtMs <= Date.now()) { bindingState("binding_budget_exhausted"); break; }
      const controlFrameUrl = candidate.frameContext.frameKind === "child_frame"
        ? candidate.frameContext.frameUrl
        : undefined;
      const scope = exactAcceptSelectorScope(page, controlFrameUrl);
      if (scope.status === "ambiguous") {
        bindingState("scope_ambiguous");
        sawAmbiguousCanonicalControl = true;
        continue;
      }
      if (scope.status !== "found") { bindingState("frame_not_found"); continue; }
      const containerSelector = candidate.containerSelectorHint!;
      const containers = scope.scope.locator(containerSelector);
      if (await containers.count().catch(() => 0) !== 1) {
        bindingState("scope_ambiguous");
        sawAmbiguousCanonicalControl = true;
        continue;
      }
      const scopeInteraction = await inspectConsentScopeInteraction(containers.first());
      if (scopeInteraction.state !== "interactive") {
        reportDiagnostic?.({...snapshot, state: "scope_not_interactive", actionableCount: 0, scopeExclusion: scopeInteraction.exclusion});
        return {status:sawAmbiguousCanonicalControl?"ambiguous":"not_found"};
      }
      const controlSelector = candidate.selectorHint === containerSelector ||
          candidate.selectorHint.startsWith(`${containerSelector} `)
        ? candidate.selectorHint
        : `:is(${candidate.selectorHint}):is(${containerSelector}, ${containerSelector} *)`;
      const controls = scope.scope.locator(controlSelector);
      const controlCount = Math.min(await controls.count().catch(() => 0), 9);
      if (controlCount > 8) { bindingState("multiple_actionable"); return { status: "ambiguous" }; }
      const exactControl = controlCount > 0 && retainedNativeSelector && scope.scope === page
        ? await findRetainedNativeConsentControl({ page, controls, candidate, geometry,
            retained: retainedNativeSelector, deadlineAtMs: bindingDeadlineAtMs, signal })
        : undefined;
      const actionableControls: Locator[] = exactControl ? [exactControl] : [];
      let failedStage: typeof snapshot.state = "selector_absent";
      const stages: Array<typeof snapshot.state> = ["selector_absent", "control_hidden", "control_disabled", "label_mismatch", "control_not_hit_target"];
      const failed = (stage: typeof snapshot.state) => {
        if (stages.indexOf(stage) > stages.indexOf(failedStage)) failedStage = stage;
      };
      for (let index = 0; !exactControl && index < controlCount; index += 1) {
        const control = controls.nth(index);
        if (!await control.isVisible().catch(() => false)) { failed("control_hidden"); continue; }
        if (Date.now() >= bindingDeadlineAtMs) { bindingState("binding_budget_exhausted"); break; }
        if (!await locatorEnabledWithinDeadline(control, bindingDeadlineAtMs)) { failed("control_disabled"); continue; }
        if (!(await normalizedAcceptLocatorLabels(control)).includes(candidate.normalizedLabel)) { failed("label_mismatch"); continue; }
        if (!await locatorHasViewportHitTarget(control, { deadlineAtMs: bindingDeadlineAtMs, signal, scope: scope.scope })) { failed("control_not_hit_target"); continue; }
        actionableControls.push(control);
      }
      if (actionableControls.length > 1) {
        bindingState("multiple_actionable");
        sawAmbiguousCanonicalControl = true;
        continue;
      }
      if (actionableControls.length !== 1) { bindingState(failedStage); continue; }
      const candidateCmpName = await liveConsentActionCmp(actionableControls[0]!, registeredRecipes, bindingDeadlineAtMs);
      const customControlBinding = customBindings.get(candidate);
      // A custom generic binding must not bypass any named CMP's exact recipe.
      if (customControlBinding && candidateCmpName) { bindingState("control_binding_unverified"); continue; }
      if (!candidate.consentContextConfirmed && !candidateCmpName) {
        // A page-wide CMP hint cannot bind an unrelated Agree/terms control.
        // Yield the remaining slice to the existing named resolver rather than
        // repeating this rejected geometry candidate until the slice expires.
        bindingState("precondition_unsatisfied");
        return {status:sawAmbiguousCanonicalControl?"ambiguous":"not_found"};
      }
      const registeredCmpRecipe = selectCanonicalAcceptConfirmationRecipe(registeredRecipes, candidateCmpName);
      const cookieScriptConfirmation = candidateCmpName === "CookieScript" && !controlFrameUrl &&
        candidate.selectorHint === "#cookiescript_accept" && candidate.tagName === "div" && candidate.role === "button"
        ? getKnownCmpDefinitionByName(candidateCmpName)?.acceptConfirmation : undefined;
      const recipe: PostAcceptActionRecipe = {
        artifactVersion: "certscore.post_accept_action_recipe.v1",
        recipeId: `canonical-control:accept:${customControlBinding ? "custom-v1" : "v1"}:${hashValue([
          candidate.normalizedLabel,
          candidate.selectorHint,
          containerSelector,
          controlFrameUrl ?? "main_frame",
          registeredCmpRecipe?.recipeId ?? cookieScriptConfirmation?.kind ?? "generic_confirmation",
        ].join("\n")).slice(0, 24)}`,
        ...(registeredCmpRecipe?.cmpId
          ? { cmpId: registeredCmpRecipe.cmpId }
          : candidateCmpName
            ? { cmpId: candidateCmpName }
            : {}),
        resolverMethod: registeredCmpRecipe?.resolverMethod ??
          "canonical_consent_control_registry_recipe",
        controlSelector,
        controlExpectedNormalizedLabel: candidate.normalizedLabel,
        ...(customControlBinding ? { customControlBinding } : {}),
        ...(controlFrameUrl ? { controlFrameUrl } : {}),
        bannerSelector: containerSelector,
        ...(controlFrameUrl ? { bannerFrameUrl: controlFrameUrl } : {}),
        confirmation: registeredCmpRecipe?.confirmation ?? (cookieScriptConfirmation?.kind === "cmp_api_consent_state_changed" ? cookieScriptConfirmation : {
          kind: "canonical_accept_transition",
          controlSelector,
          ...(controlFrameUrl ? { controlFrameUrl } : {}),
          bannerSelector: containerSelector,
          ...(controlFrameUrl ? { bannerFrameUrl: controlFrameUrl } : {}),
        }),
      };
      // Finish the full frame/selector uniqueness sweep using remaining outer
      // search time. The former 100 ms slice could repeatedly discard a valid
      // candidate. No overall deadline or observation window is extended.
      const confirmationSearchMs = Math.min(750, Math.max(0, (outerDeadlineAtMs ?? deadlineAtMs) - Date.now()));
      if (confirmationSearchMs <= 0) { bindingState("binding_budget_exhausted"); break; }
      const resolved = await waitForDeterministicRecipe(
        page,
        [recipe],
        confirmationSearchMs,
        signal,
        discovery,
        reportDiagnostic,
        outerDeadlineAtMs ?? deadlineAtMs,
        false,
        Boolean(exactControl),
      );
      if (resolved.status === "found" && Date.now() >= (outerDeadlineAtMs ?? deadlineAtMs)) {
        bindingState("binding_budget_exhausted");
        break;
      }
      if (resolved.status === "found" && exactControl && resolved.scope === page) {
        return {...resolved, retainedNativeControl:exactControl};
      }
      if (resolved.status === "ambiguous") sawAmbiguousCanonicalControl = true;
      else if (resolved.status !== "not_found") return resolved;
    }
    if (Date.now() >= deadlineAtMs) break;
    const waitMs = Math.min(150, Math.max(0, deadlineAtMs - Date.now()));
    if (discovery) await discovery.waitForSignal(attemptRevision, waitMs, signal);
    else await waitForDelay(Math.min(50, waitMs), signal).catch(() => undefined);
  } while (Date.now() <= deadlineAtMs);
  return { status: sawAmbiguousCanonicalControl ? "ambiguous" : "not_found" };
}

function selectCanonicalAcceptConfirmationRecipe(
  registeredRecipes: PostAcceptActionRecipe[],
  detectedCmpName?: string,
): PostAcceptActionRecipe | undefined {
  if (detectedCmpName) {
    const detectedMatches = registeredRecipes.filter((recipe) =>
      recipe.cmpId?.toLowerCase() === detectedCmpName.toLowerCase()
    );
    if (detectedMatches.length === 1) return detectedMatches[0];
  }
  return undefined;
}

function exactAcceptSelectorScope(
  page: Page,
  childFrameUrl?: string,
): { status: "found"; scope: Page | Frame } | { status: "not_found" | "ambiguous" } {
  if (!childFrameUrl) return { status: "found", scope: page };
  const matches = page.frames().filter((frame) =>
    frame !== page.mainFrame() && frame.url() === childFrameUrl
  );
  if (matches.length === 0) return { status: "not_found" };
  if (matches.length > 1) return { status: "ambiguous" };
  return { status: "found", scope: matches[0]! };
}

function normalizeAcceptControlLabel(value: string) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

async function normalizedAcceptLocatorLabels(locator: Locator) {
  const handle = await locator.elementHandle({ timeout: 100 }).catch(() => undefined);
  if (!handle) return [];
  try {
    const fields = await handle.evaluate(readConsentActionLabelFields).catch(() => ({}));
    const labels = Object.values(fields).filter((value): value is string => Boolean(value?.trim()));
    return [...new Set(labels.map(normalizeAcceptControlLabel).filter(Boolean))];
  } finally {
    await handle.dispose().catch(() => undefined);
  }
}

function collapseEquivalentCanonicalAcceptCandidates(
  input: ConsentControlCandidateEvidence[],
): ConsentControlCandidateEvidence[] {
  const exactCandidates = [...new Map(input.map((candidate) => [
    [candidate.frameContext.frameUrl, candidate.selectorHint].join("\n"),
    candidate,
  ])).values()];
  const groups = new Map<string, ConsentControlCandidateEvidence[]>();
  for (const candidate of exactCandidates) {
    const key = [
      candidate.frameContext.frameUrl,
      candidate.normalizedLabel,
      candidate.containerSelectorHint ?? "",
    ].join("\n");
    groups.set(key, [...(groups.get(key) ?? []), candidate]);
  }
  return [...groups.values()].flatMap((group) => {
    if (group.length < 2 || !group[0]?.containerSelectorHint) return group;
    const interactive = group.filter((candidate) =>
      candidate.tagName.toLowerCase() === "button" ||
      candidate.tagName.toLowerCase() === "input" ||
      candidate.role?.toLowerCase() === "button"
    );
    return interactive.length === 1 ? interactive : group;
  });
}

async function captureRecipeRuntimeUrls(
  page: Page,
  discovery?: ConsentActionDiscovery,
) {
  if (discovery) return discovery.runtimeUrls();
  return page.evaluate(() => [
    ...Array.from(document.scripts, (script) => script.src).filter(Boolean),
    ...performance.getEntriesByType("resource").map((entry) => entry.name),
  ]).catch(() => [] as string[]);
}

async function resolveActiveRuntimeRecipes(
  page: Page,
  recipes: PostAcceptActionRecipe[],
  discovery?: ConsentActionDiscovery,
) {
  const runtimeUrls = await captureRecipeRuntimeUrls(page, discovery);
  const matches = recipes.filter((recipe) => {
    const sources = recipe.runtimeUrlPatternSources;
    if (!sources?.length) return false;
    return sources.some((source) => {
      try {
        const pattern = new RegExp(source, "i");
        return runtimeUrls.some((url) => pattern.test(url));
      } catch {
        return false;
      }
    });
  });
  const cmpIds = new Set(matches.map((recipe) => recipe.cmpId).filter(Boolean));
  return cmpIds.size === 1 ? matches : [];
}

async function trialAcceptControl(
  page: Page,
  control: Locator,
  recipe: PostAcceptActionRecipe,
) {
  if (recipe.accessibleControl?.kind === "closed_shadow_accessible_control") {
    if (!await closedShadowAccessibleControlAvailable(page, recipe.accessibleControl)) {
      throw new Error("Closed-shadow Accept control is not uniquely actionable.");
    }
    return;
  }
  await control.click({ trial: true, timeout: CONSENT_ACTIONABILITY_TRIAL_MS });
}

async function dispatchAcceptControl(
  page: Page,
  control: Locator,
  recipe: PostAcceptActionRecipe,
  useVerifiedGeometryDispatch = false,
  assertDispatchAllowed?: () => void,
  readOptions?: ConsentControlReadOptions,
  onDispatch?: () => void,
  onBeforeDispatch?: () => void,
) {
  assertDispatchAllowed?.();
  const boundControl = readOptions?.boundElement ?? control;
  if (recipe.customControlBinding) {
    const binding = await inspectCustomAcceptControl(boundControl, recipe.customControlBinding.bannerSelector, Date.now() + 100, recipe.controlExpectedNormalizedLabel);
    if (!sameCustomAcceptControlBinding(binding, recipe.customControlBinding)) {
      throw new Error("Custom Accept control binding changed before dispatch.");
    }
    assertDispatchAllowed?.();
  }
  if (recipe.accessibleControl?.kind === "closed_shadow_accessible_control") {
    await dispatchClosedShadowAccessibleControl(page, recipe.accessibleControl, assertDispatchAllowed, onBeforeDispatch, readOptions, onDispatch);
    return;
  }
  if (useVerifiedGeometryDispatch) {
    await dispatchLocatorClickWithVerifiedGeometry(control, 2_000, assertDispatchAllowed, {...readOptions, onDispatch: onBeforeDispatch, onDispatchCommitted: onDispatch});
    return;
  }
  onBeforeDispatch?.();
  assertDispatchAllowed?.();
  onDispatch?.();
  await boundControl.click({ timeout: 2_000 });
}

function selectorScope(page: Page, childFrameUrl?: string): Page | Frame | undefined {
  if (!childFrameUrl) return page;
  const matches = page.frames().filter((frame) => frame !== page.mainFrame() && frame.url() === childFrameUrl);
  return matches.length === 1 ? matches[0] : undefined;
}

function selectorScopes(page: Page, childFrameUrl?: string): Array<Page | Frame> {
  if (childFrameUrl) {
    const scope = selectorScope(page, childFrameUrl);
    return scope ? [scope] : [];
  }
  return [page, ...page.frames().filter((frame) => frame !== page.mainFrame())];
}

async function readCaptureConfirmationBaseline(
  context: BrowserContext,
  page: Page,
  confirmationScope: Page | Frame,
  confirmation: PostAcceptActionRecipe["confirmation"],
  control: Locator,
  onDiagnostic?: (reason: import("@certscore/contracts").ConsentConfirmationReason) => void,
): Promise<ConfirmationBaseline> {
  if (confirmation.kind === "canonical_accept_transition") {
    const [controlVisible, surfacePresent, bannerStateHash] = await Promise.all([
      locatorIsVisible(page, confirmation.controlSelector, confirmation.controlFrameUrl),
      locatorIsVisible(page, confirmation.bannerSelector, confirmation.bannerFrameUrl).then((visible) =>
        visible || (confirmation.bannerFrameUrl === confirmation.controlFrameUrl
          ? canonicalConsentSurfacePresent(confirmationScope, control, confirmation.bannerSelector)
          : false)),
      visibleAcceptLocatorStateHash(
        page,
        confirmation.bannerSelector,
        confirmation.bannerFrameUrl,
      ),
    ]);
    return {
      kind: confirmation.kind,
      controlVisible,
      surfacePresent,
      complianzControlBound: confirmation.controlSelector.includes(".cmplz-") && await isComplianzControl(control),
      klaroBaseline: /#klaro-cookie-notice\b/.test(confirmation.controlSelector)
        ? await captureKlaroBaseline(control, "accept") : undefined,
      ...(bannerStateHash ? { bannerStateHash } : {}),
      pageUrl: page.url(),
    };
  }
  if (confirmation.kind === "local_storage_equals") {
    return {
      kind: confirmation.kind,
      lastSequence: (await readStorageWrites(confirmationScope)).at(-1)?.sequence ?? 0,
    };
  }
  if (confirmation.kind === "cmp_cookie_values_equal") {
    const states = await exactCookieStates(context, confirmation.cookies);
    return {
      kind: confirmation.kind,
      stateHashes: Object.fromEntries(confirmation.cookies.map((cookie) => [
        cookieKey(cookie),
        states[cookieKey(cookie)]?.stateHash,
      ])),
    };
  }
  if (confirmation.kind === "cmp_cookie_changed") {
    const cookies = context.cookies();
    const [cookieStateHash, cookieYesLegacyBaseline] = await Promise.all([
      cookieState(context, confirmation.cookieName, cookies),
      confirmation.cookieName === "cookieyes-consent" ? captureCookieYesConfirmationBaseline(confirmationScope, control, cookies) : undefined,
    ]);
    return {kind: confirmation.kind, cookieStateHash, cookieYesLegacyBaseline};
  }
  if (confirmation.kind === "cmp_cookie_names_changed") {
    const cookieNames = confirmation.cookieNames.slice(0, 8);
    return {
      kind: confirmation.kind,
      cookieStateHashes: Object.fromEntries(await Promise.all(cookieNames.map(async (cookieName) => [
        cookieName,
        await cookieState(context, cookieName),
      ] as const))),
    };
  }
  if (confirmation.kind === "cmp_api_consent_state_changed") {
    const [snapshot, osanoReceiptBaseline] = await Promise.all([
      readCmpApiConsentSnapshot(confirmationScope, confirmation.provider, onDiagnostic,
        confirmation.provider === "cookie_information" ? {control} : undefined),
      confirmation.provider === "osano" ? captureOsanoReceiptBaseline(context, confirmationScope, control) : undefined,
    ]);
    return {
      kind: confirmation.kind,
      canonicalState: snapshot?.canonicalState,
      ...(osanoReceiptBaseline ? {osanoReceiptBaseline} : {}),
      configurationSha256: snapshot?.configurationSha256,
      eventSequence: snapshot?.eventSequence ?? 0,
      ...(snapshot ? {apiRead:{snapshot,readAtEpochMs:Date.now()}} : {}),
    };
  }
  if (confirmation.kind === "tcf_purposes_granted_or_cmp_cookie_changed") {
    const isCookieInformation = confirmation.cookieName === "CookieInformationConsent";
    const [snapshot, cookieStateHash, oneTrustBaseline, cookieInformationBaseline] = await Promise.all([
      readTcfData(page).catch(() => undefined),
      isCookieInformation ? undefined : cookieState(context, confirmation.cookieName),
      confirmation.cookieName === "OptanonConsent" ? captureOneTrustBaseline(context, confirmationScope) : undefined,
      isCookieInformation ? readCmpApiConsentSnapshot(confirmationScope, "cookie_information", onDiagnostic, {control}) : undefined,
    ]);
    return { kind: confirmation.kind, snapshot, cookieStateHash, oneTrustBaseline, cookieInformationBaseline };
  }
  const keys = confirmation.keys.slice(0, 8);
  const [snapshot, stateEntries, writes] = await Promise.all([
    readTcfData(page).catch(() => undefined),
    Promise.all(keys.map(async (key) => [
      key,
      await storageStateHash(confirmationScope, confirmation.storageType, key),
    ] as const)),
    readStorageWrites(confirmationScope),
  ]);
  return {
    kind: confirmation.kind,
    snapshot,
    storageStateHashes: Object.fromEntries(stateEntries),
    lastSequence: writes.at(-1)?.sequence ?? 0,
  };
}

async function waitForAcceptanceConfirmation(
  context: BrowserContext,
  page: Page,
  confirmationScope: Page | Frame,
  confirmation: PostAcceptActionRecipe["confirmation"],
  baseline: ConfirmationBaseline,
  actionDispatchedAtEpochMs: number,
  timeoutMs: number,
  signal?: AbortSignal,
  onDecisionObserved?: (state: SemanticState) => void,
  diagnostics?: { pass: () => void; reason: (reason: import("@certscore/contracts").ConsentConfirmationReason) => void; apiSnapshot?: (snapshot: import("./cmp-api-consent-state").CmpApiConsentSnapshot | undefined) => void },
): Promise<ConfirmationState | undefined> {
  let osanoReceiptAttempted = false;
  if (confirmation.kind === "canonical_accept_transition") {
    if (baseline.kind !== "canonical_accept_transition" || !baseline.controlVisible || !baseline.surfacePresent) return undefined;
    const deadlineAtMs = Date.now() + timeoutMs;
    let firstRead=true;
    while (firstRead || Date.now() <= deadlineAtMs) {
      firstRead=false;diagnostics?.pass();
      if (signal?.aborted) { diagnostics?.reason("confirmation_aborted"); return undefined; }
      const state = await verifiedCanonicalStateWrite({
        context, scope: confirmationScope, actionAt: actionDispatchedAtEpochMs, onDiagnostic: diagnostics?.reason,
        complianzControlBound: baseline.complianzControlBound,
        klaroBaseline: baseline.klaroBaseline,
      });
      if (state) onDecisionObserved?.(state);
      if (state && state.decision !== "granted") diagnostics?.reason("opposite_or_mixed_decision");
      else if (!state) diagnostics?.reason("no_registered_complete_decision");
      if (state?.decision === "granted" &&
        normalizeTargetUrl(page.url()) === normalizeTargetUrl(baseline.pageUrl)) {
        return { stateHash: state.stateHash, key: state.key, observedAtEpochMs: state.observedAtEpochMs,
          ...(state.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:state.cookieYesLegacyReceiptEvidence} : {}),
          ...(state.complianzReceiptEvidence ? {complianzReceiptEvidence:state.complianzReceiptEvidence} : {}),
          ...(state.osanoReceiptEvidence ? {osanoReceiptEvidence:state.osanoReceiptEvidence} : {}),
          witnessType: "canonical_acceptance_state",
          expectedState: "canonical_granted_consent_decision_written_after_action" };
      }
      if (Date.now() >= deadlineAtMs) return undefined;
      await waitForDelay(25, signal).catch(() => undefined);
    }
    return undefined;
  }
  const deadlineAtMs = Date.now() + timeoutMs;
  const readCookieBranch=createConsentCookieReadGate<ConfirmationState>(
    'cookieName' in confirmation?confirmation.cookieName:undefined,
    'oneTrustBaseline' in baseline?baseline.oneTrustBaseline:undefined,
    ()=>receiptCaptureToken(confirmationScope)?.capture.markObservationsTruncated());
  let firstRead=true;
  while (firstRead || Date.now() <= deadlineAtMs) {
    firstRead=false;diagnostics?.pass();
    if (signal?.aborted) { diagnostics?.reason("confirmation_aborted"); return undefined; }
    if (confirmation.kind === "local_storage_equals" && baseline.kind === confirmation.kind) {
      const writes = await readStorageWrites(confirmationScope);
      const value = await confirmationScope.evaluate(
        (key) => window.localStorage.getItem(key),
        confirmation.key,
      ).catch(() => null);
      const freshWrite = writes.some((write) =>
        write.sequence > baseline.lastSequence &&
        write.observedAtEpochMs >= actionDispatchedAtEpochMs &&
        write.storageType === "local_storage" &&
        write.name === confirmation.key && write.value === value
      );
      if (value === null) diagnostics?.reason("receipt_missing");
      else if (value !== confirmation.expectedValue) diagnostics?.reason("no_registered_complete_decision");
      else if (!freshWrite) diagnostics?.reason("no_fresh_decision");
      if (freshWrite && value === confirmation.expectedValue) {
        return {
          observedAtEpochMs: matchingStateWriteTime(writes, confirmation.key, value, actionDispatchedAtEpochMs, "local_storage"),
          stateHash: hashValue(value),
          witnessType: "cmp_storage_state",
          key: confirmation.key,
          expectedState: confirmation.expectedValue,
        };
      }
    } else if (confirmation.kind === "cmp_cookie_values_equal" && baseline.kind === confirmation.kind) {
      const states = await exactCookieStates(context, confirmation.cookies);
      const complete = confirmation.cookies.every((cookie) =>
        states[cookieKey(cookie)]?.value === cookie.expectedValue
      );
      const changed = confirmation.cookies.some((cookie) =>
        states[cookieKey(cookie)]?.stateHash !== baseline.stateHashes[cookieKey(cookie)]
      );
      if (confirmation.cookies.some(cookie => !states[cookieKey(cookie)])) diagnostics?.reason("receipt_missing");
      else if (!complete) diagnostics?.reason("no_registered_complete_decision");
      else if (!changed) diagnostics?.reason("no_fresh_decision");
      if (complete && changed) {
        return {
          stateHash: hashValue(JSON.stringify(confirmation.cookies.map((cookie) =>
            states[cookieKey(cookie)]?.stateHash ?? null
          ))),
          witnessType: "cmp_cookie_state",
          key: confirmation.cookies.map((cookie) => cookie.name).join(",").slice(0, 160),
          expectedState: "canonical_cmp_acceptance_cookie_values_written_after_accept",
        };
      }
    } else if (confirmation.kind === "cmp_cookie_changed" && baseline.kind === confirmation.kind) {
      const currentCookieState = baseline.cookieYesLegacyBaseline ? undefined : await cookieState(context, confirmation.cookieName);
      if (!currentCookieState && !baseline.cookieYesLegacyBaseline) diagnostics?.reason("receipt_missing");
      else if (!baseline.cookieYesLegacyBaseline && currentCookieState === baseline.cookieStateHash) diagnostics?.reason("no_fresh_decision");
      if (baseline.cookieYesLegacyBaseline || (currentCookieState && currentCookieState !== baseline.cookieStateHash)) {
        const semantic = await verifiedCookieDecision({ context, scope: confirmationScope,
            cookieName: confirmation.cookieName, cookieYesLegacyBaseline: baseline.cookieYesLegacyBaseline,
            actionAt: actionDispatchedAtEpochMs, onDiagnostic: diagnostics?.reason });
          if (semantic) onDecisionObserved?.(semantic);
          if (semantic && semantic.decision !== "granted") diagnostics?.reason("opposite_or_mixed_decision");
          if (semantic?.decision === "granted") return {
            stateHash: semantic.stateHash, key: semantic.key, observedAtEpochMs: semantic.observedAtEpochMs,
            ...(semantic.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:semantic.cookieYesLegacyReceiptEvidence} : {}),
            ...(semantic.complianzReceiptEvidence ? {complianzReceiptEvidence:semantic.complianzReceiptEvidence} : {}),
            ...(semantic.osanoReceiptEvidence ? {osanoReceiptEvidence:semantic.osanoReceiptEvidence} : {}),
            ...(semantic.oneTrustGroupEvidence ? { oneTrustGroupEvidence: semantic.oneTrustGroupEvidence } : {}),
            witnessType: "cmp_cookie_state", expectedState: "canonical_cmp_granted_decision_after_action",
          };
      }
    } else if (confirmation.kind === "cmp_cookie_names_changed" && baseline.kind === confirmation.kind) {
      for (const cookieName of confirmation.cookieNames.slice(0, 8)) {
        const currentCookieState = await cookieState(context, cookieName);
        if (!currentCookieState) diagnostics?.reason("receipt_missing");
        else if (currentCookieState === baseline.cookieStateHashes[cookieName]) diagnostics?.reason("no_fresh_decision");
        if (currentCookieState && currentCookieState !== baseline.cookieStateHashes[cookieName]) {
          const semantic = await verifiedCookieDecision({ context, scope: confirmationScope,
            cookieName: cookieName, actionAt: actionDispatchedAtEpochMs, onDiagnostic: diagnostics?.reason });
          if (semantic) onDecisionObserved?.(semantic);
          if (semantic && semantic.decision !== "granted") diagnostics?.reason("opposite_or_mixed_decision");
          if (semantic?.decision === "granted") return {
            stateHash: semantic.stateHash, key: semantic.key, observedAtEpochMs: semantic.observedAtEpochMs,
            ...(semantic.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:semantic.cookieYesLegacyReceiptEvidence} : {}),
            ...(semantic.complianzReceiptEvidence ? {complianzReceiptEvidence:semantic.complianzReceiptEvidence} : {}),
            ...(semantic.osanoReceiptEvidence ? {osanoReceiptEvidence:semantic.osanoReceiptEvidence} : {}),
            ...(semantic.oneTrustGroupEvidence ? { oneTrustGroupEvidence: semantic.oneTrustGroupEvidence } : {}),
            witnessType: "cmp_cookie_state", expectedState: "canonical_cmp_granted_decision_after_action",
          };
        }
      }
    } else if (
      confirmation.kind === "cmp_api_consent_state_changed" &&
      baseline.kind === confirmation.kind
    ) {
      const snapshot = await readCmpApiConsentSnapshot(confirmationScope, confirmation.provider, diagnostics?.reason,
        confirmation.provider === "cookie_information" ? {actionDispatchedAtEpochMs} : undefined);
      if (confirmation.provider === "hubspot") diagnostics?.apiSnapshot?.(snapshot);
      const eligibility = snapshot && evaluateCmpApiConfirmation({provider: confirmation.provider,
        baseline, snapshot, decision: "granted", actionDispatchedAtEpochMs});
      if (eligibility && !eligibility.eligible) diagnostics?.reason(eligibility.reason);
      if (snapshot && eligibility?.eligible) {
        return {
          stateHash: hashValue(snapshot.canonicalState),
          witnessType: "cmp_api_state",
          key: confirmation.provider,
          expectedState: "all_configurable_purposes_granted_after_accept",
        };
      }
      // A complete fresh cookie receipt can witness an unexposed duplicate
      // store. Never override a fresh contradictory/malformed API event, a
      // changed API binding, or an unsupported TCF scope.
      if (!osanoReceiptAttempted && confirmation.provider === "osano" && baseline.osanoReceiptBaseline && snapshot &&
        snapshot.eventSequence === baseline.eventSequence && snapshot.configurationSha256 === baseline.configurationSha256) {
        osanoReceiptAttempted = true;
        const receipt = await readVerifiedOsanoReceipt(context, confirmationScope, baseline.osanoReceiptBaseline, actionDispatchedAtEpochMs, diagnostics?.reason);
        if (receipt) onDecisionObserved?.(receipt);
        if (receipt?.decision === "granted") return {...receipt, witnessType:"cmp_cookie_state", expectedState:"canonical_cmp_granted_decision_after_action"};
        if (receipt) diagnostics?.reason("opposite_or_mixed_decision");
      }
    } else if (
      confirmation.kind === "tcf_purposes_granted_or_cmp_cookie_changed" &&
      baseline.kind === confirmation.kind
    ) {
      let decoded: SemanticState | undefined;
      const tcfRead = readTcfData(page).then((snapshot): ConfirmationState | undefined => {
        if (!tcfPurposesGranted(snapshot, confirmation.purposeIds, baseline.snapshot)) return undefined;
        return {stateHash: snapshot!.tcStringHash ?? hashValue(JSON.stringify(snapshot!.purposeConsents)),
          witnessType: "tcf_user_action_complete", tcfApiSource: snapshot!.apiSource,
          tcfPurposeEvidence: snapshot!.purposeEvidence, expectedState: "configured_purposes_granted_after_accept"};
      });
      const cookieRead = (): Promise<ConfirmationState | undefined> => readCookieBranch(async () => {
        if (confirmation.cookieName === "CookieInformationConsent") {
          const before = baseline.cookieInformationBaseline;
          if (!before) {
            diagnostics?.reason("api_unavailable");
            return undefined;
          }
          const current = await readCmpApiConsentSnapshot(confirmationScope, "cookie_information", diagnostics?.reason, {actionDispatchedAtEpochMs});
          if (!current) return undefined;
          const eligibility = evaluateCmpApiConfirmation({
            provider: "cookie_information", baseline: before, snapshot: current,
            decision: "granted", actionDispatchedAtEpochMs,
          });
          if (!eligibility.eligible) {
            diagnostics?.reason(eligibility.reason);
            return undefined;
          }
          return {
            stateHash: hashValue(current.canonicalState), witnessType: "cmp_api_state", key: "cookie_information",
            expectedState: "all_configurable_purposes_granted_after_accept",
          };
        }
        if (confirmation.cookieName === "OptanonConsent" && baseline.oneTrustBaseline?.status === "verified") {
          decoded = await verifiedChangedOneTrustDecision({context, scope: confirmationScope,
            cookieName: confirmation.cookieName, actionAt: actionDispatchedAtEpochMs,
            oneTrustBaseline: baseline.oneTrustBaseline, onDiagnostic: diagnostics?.reason});
        } else {
          const currentCookieState = await cookieState(context, confirmation.cookieName);
          if (!currentCookieState || currentCookieState === baseline.cookieStateHash) {
            diagnostics?.reason(currentCookieState ? "no_fresh_decision" : "receipt_missing");return undefined;
          }
          decoded = await verifiedCookieDecision({context, scope: confirmationScope,
            cookieName: confirmation.cookieName, actionAt: actionDispatchedAtEpochMs,
            oneTrustBaseline: baseline.oneTrustBaseline, onDiagnostic: diagnostics?.reason});
        }
        if (decoded?.decision !== "granted") {if(decoded)diagnostics?.reason("opposite_or_mixed_decision");return undefined;}
        return {stateHash:decoded.stateHash,key:decoded.key,observedAtEpochMs:decoded.observedAtEpochMs,
          ...(decoded.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:decoded.cookieYesLegacyReceiptEvidence} : {}),
          ...(decoded.complianzReceiptEvidence ? {complianzReceiptEvidence:decoded.complianzReceiptEvidence} : {}),
          ...(decoded.osanoReceiptEvidence ? {osanoReceiptEvidence:decoded.osanoReceiptEvidence} : {}),
          ...(decoded.oneTrustGroupEvidence ? {oneTrustGroupEvidence:decoded.oneTrustGroupEvidence}:{}),
          witnessType:"cmp_cookie_state",expectedState:"canonical_cmp_granted_decision_after_action"};
      });
      const result = await firstVerifiedConsentRead([tcfRead,cookieRead()]);
      if(decoded&&(!result||result.witnessType==="cmp_cookie_state"))onDecisionObserved?.(decoded);
      if(result)return result;
    } else if (
      confirmation.kind === "tcf_purposes_granted_or_cmp_storage_keys_changed" &&
      baseline.kind === confirmation.kind
    ) {
      let decoded: SemanticState | undefined;
      const tcfRead = readTcfData(page).then((snapshot): ConfirmationState | undefined => {
        if (!tcfPurposesGranted(snapshot, confirmation.purposeIds, baseline.snapshot)) return undefined;
        return {stateHash:snapshot!.tcStringHash??hashValue(JSON.stringify(snapshot!.purposeConsents)),
          witnessType:"tcf_user_action_complete",tcfApiSource:snapshot!.apiSource,
          tcfPurposeEvidence:snapshot!.purposeEvidence,expectedState:"configured_purposes_granted_after_accept"};
      });
      const storageRead = async (): Promise<ConfirmationState | undefined> => {
        const writes=await readStorageWrites(confirmationScope);
        for(const key of confirmation.keys.slice(0,8)){
          const freshWrite=writes.some(write=>write.sequence>baseline.lastSequence&&write.observedAtEpochMs>=actionDispatchedAtEpochMs&&write.storageType===confirmation.storageType&&write.name===key);
          if(!freshWrite)continue;
          const stateHash=await storageStateHash(confirmationScope,confirmation.storageType,key);
          if(!stateHash||stateHash===baseline.storageStateHashes[key])continue;
          decoded=await verifiedCanonicalStateWrite({context,scope:confirmationScope,actionAt:actionDispatchedAtEpochMs,registeredKeys:confirmation.keys,onDiagnostic:diagnostics?.reason});
          if(decoded?.decision!=="granted"||decoded.key!==key){if(decoded)diagnostics?.reason("opposite_or_mixed_decision");continue;}
          return {stateHash:decoded.stateHash,key:decoded.key,observedAtEpochMs:decoded.observedAtEpochMs,
            ...(decoded.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:decoded.cookieYesLegacyReceiptEvidence} : {}),
            ...(decoded.complianzReceiptEvidence ? {complianzReceiptEvidence:decoded.complianzReceiptEvidence} : {}),
            ...(decoded.osanoReceiptEvidence ? {osanoReceiptEvidence:decoded.osanoReceiptEvidence} : {}),
            ...(decoded.oneTrustGroupEvidence?{oneTrustGroupEvidence:decoded.oneTrustGroupEvidence}:{}),
            witnessType:"cmp_storage_state",expectedState:"canonical_cmp_granted_decision_after_action"};
        }
        diagnostics?.reason("no_registered_complete_decision");return undefined;
      };
      const result=await firstVerifiedConsentRead([tcfRead,storageRead()]);
      if(decoded&&(!result||result.witnessType==="cmp_storage_state"))onDecisionObserved?.(decoded);
      if(result)return result;
    }
    if (Date.now() >= deadlineAtMs) return undefined;
    await waitForDelay(25, signal).catch(() => undefined);
  }
  return undefined;
}

function tcfPurposesGranted(
  snapshot: TcfDataSnapshot | undefined,
  purposeIds: number[],
  baseline: TcfDataSnapshot | undefined,
) {
  return Boolean(
    snapshot?.success &&
    snapshot.eventStatus === "useractioncomplete" &&
    purposeIds.length > 0 &&
    purposeIds.every((purposeId) => snapshot.purposeConsents[String(purposeId)] === true) &&
    (!baseline || tcfFingerprint(snapshot) !== tcfFingerprint(baseline))
  );
}

function acceptanceContradictionObserved(
  confirmation: PostAcceptActionRecipe["confirmation"],
  confirmedState: ConfirmationState,
  snapshot: TcfDataSnapshot | undefined,
) {
  if (
    confirmedState.witnessType === "tcf_user_action_complete" ||
    !snapshot?.success ||
    snapshot.eventStatus !== "useractioncomplete" ||
    !("purposeIds" in confirmation) ||
    confirmation.purposeIds.length === 0
  ) return false;
  return confirmation.purposeIds.every((purposeId) =>
    snapshot.purposeConsents[String(purposeId)] === false
  );
}

async function waitForPostAcceptObservation(input: {
  confirmation: PostAcceptActionRecipe["confirmation"];
  confirmedState: ConfirmationState;
  getCapturedRequests: () => CapturedRequest[];
  canExitEarly?: () => boolean;
  requireFullWindow?: boolean;
  observationWindowMs: number;
  page: Page;
  onObservationTick?: () => void;
  parentScanStartedAtMs: number;
  acceptanceRegisteredAtEpochMs: number;
  signal?: AbortSignal;
  targetUrl: string;
}): Promise<{
  completed: boolean;
  reason?: PostAcceptEvidencePacket["timing"]["observationExitReason"];
  tcfData?: TcfDataSnapshot;
  tcfObservedAtEpochMs?: number;
}> {
  const observationDeadlineAtMs = Date.now() + input.observationWindowMs;
  let earlyExitDeadlineAtMs: number | undefined;
  let firstSignalReason: Exclude<
    PostAcceptEvidencePacket["timing"]["observationExitReason"],
    "window_elapsed" | undefined
  > | undefined = undefined;
  let lastTcfPollAtMs = 0;
  let lastTcfData: TcfDataSnapshot | undefined;
  let lastTcfObservedAtEpochMs: number | undefined;
  const retainFirstSignal = (reason: typeof firstSignalReason) => {
    if (firstSignalReason) return;
    firstSignalReason = reason;
    earlyExitDeadlineAtMs = Math.min(
      observationDeadlineAtMs,
      Date.now() + POST_ACCEPT_EARLY_SIGNAL_SETTLE_MS,
    );
  };

  while (Date.now() < observationDeadlineAtMs) {
    input.onObservationTick?.();
    if (input.signal?.aborted) {
      return {
        completed: false,
        ...(firstSignalReason ? { reason: firstSignalReason } : {}),
        ...(lastTcfData
          ? { tcfData: lastTcfData, tcfObservedAtEpochMs: lastTcfObservedAtEpochMs }
          : {}),
      };
    }

    // Keep yielding while optional images overlap the original window. An
    // expired early-signal deadline must not create a zero-delay busy loop.
    const canExitEarly = !input.requireFullWindow && (input.canExitEarly?.() ?? true);
    const currentDeadlineAtMs = canExitEarly
      ? earlyExitDeadlineAtMs ?? observationDeadlineAtMs : observationDeadlineAtMs;
    if (Date.now() - lastTcfPollAtMs >= 100) {
      lastTcfPollAtMs = Date.now();
      lastTcfData = await pollWithinPostAcceptObservationDeadline(
        () => readTcfData(input.page).catch(() => undefined),
        undefined,
        currentDeadlineAtMs,
      );
      lastTcfObservedAtEpochMs = lastTcfData ? Date.now() : undefined;
      if (acceptanceContradictionObserved(
        input.confirmation,
        input.confirmedState,
        lastTcfData,
      )) {
        retainFirstSignal("acceptance_signal_contradiction_observed");
      }
    }

    // The terminal snapshot collects these same sources. A fixed window has
    // no use for early-exit polling that competes with form reads and pixels.
    if (input.requireFullWindow) {
      await waitForDelay(Math.min(25, Math.max(0, observationDeadlineAtMs - Date.now())), input.signal).catch(() => undefined);
      continue;
    }
    const requests = classifyRequests(
      input.getCapturedRequests(),
      input.parentScanStartedAtMs,
      input.acceptanceRegisteredAtEpochMs,
    );
    if (requests.some((request) =>
      request.nonEssential &&
      !request.inFlightAtAcceptanceRegistration &&
      typeof request.msOffsetFromAccept === "number" &&
      request.msOffsetFromAccept >= 0
    )) {
      retainFirstSignal("non_essential_request_observed");
    }

    const writes = await pollWithinPostAcceptObservationDeadline(
      () => readStorageWrites(input.page),
      [],
      currentDeadlineAtMs,
    );
    if (writes
      .filter((write) => write.observedAtEpochMs > input.acceptanceRegisteredAtEpochMs)
      .map((write) => classifyStorageWrite(
        write,
        input.parentScanStartedAtMs,
        input.acceptanceRegisteredAtEpochMs,
        input.targetUrl,
        [],
      ))
      .some((write) => write?.nonEssential)
    ) {
      retainFirstSignal("non_essential_storage_write_observed");
    }

    if (earlyExitDeadlineAtMs !== undefined && Date.now() >= earlyExitDeadlineAtMs && (input.canExitEarly?.() ?? true)) {
      return {
        completed: true,
        reason: firstSignalReason!,
        ...(lastTcfData
          ? { tcfData: lastTcfData, tcfObservedAtEpochMs: lastTcfObservedAtEpochMs }
          : {}),
      };
    }

    const nextDeadlineAtMs = Math.min(
      observationDeadlineAtMs,
      currentDeadlineAtMs,
    );
    await waitForDelay(
      Math.min(25, Math.max(0, nextDeadlineAtMs - Date.now())),
      input.signal,
    ).catch(() => undefined);
  }

  return {
    completed: !input.signal?.aborted,
    reason: "window_elapsed",
    ...(lastTcfData
      ? { tcfData: lastTcfData, tcfObservedAtEpochMs: lastTcfObservedAtEpochMs }
      : {}),
  };
}

async function pollWithinPostAcceptObservationDeadline<T>(
  poll: () => Promise<T>,
  timeoutValue: T,
  deadlineAtMs: number,
): Promise<T> {
  const remainingMs = deadlineAtMs - Date.now();
  if (remainingMs <= 0) return timeoutValue;
  return Promise.race([
    poll(),
    waitForDelay(Math.min(250, remainingMs)).then(() => timeoutValue),
  ]);
}


function buildObservations(input: {
  acceptanceRegisteredAtMs: number;
  contradictionObserved: boolean;
  postAcceptNonEssentialRequests: PostAcceptNetworkRequest[];
  postAcceptTcfState?: PostRefusalTcfState;
  writesAfterAccept: PostAcceptStorageWrite[];
}): PostAcceptObservation[] {
  const observations: PostAcceptObservation[] = [];
  for (const request of input.postAcceptNonEssentialRequests) {
    observations.push({
      observationType: "post_accept_non_essential_activity",
      observedAtMs: request.startedAtMs,
      ...(request.vendor ? { vendor: request.vendor } : {}),
      ...(request.hostname ? { hostname: request.hostname } : {}),
      requestId: request.requestId,
      msOffsetFromAccept: Math.max(0, request.msOffsetFromAccept ?? 0),
      evidenceKeys: ["confirmed_acceptance_registration", "request_started_after_accept"],
    });
  }
  for (const write of input.writesAfterAccept.filter((write) => write.nonEssential)) {
    observations.push({
      observationType: "post_accept_non_essential_activity",
      observedAtMs: write.observedAtMs,
      ...(write.vendor ? { vendor: write.vendor } : {}),
      ...(write.hostname ? { hostname: write.hostname } : {}),
      storageType: write.storageType,
      storageName: write.name,
      ...(write.identityHash ? { storageIdentityHash: write.identityHash } : {}),
      msOffsetFromAccept: write.msOffsetFromAccept,
      evidenceKeys: ["confirmed_acceptance_registration", "storage_write_after_accept"],
    });
  }
  if (input.contradictionObserved && input.postAcceptTcfState) {
    observations.push({
      observationType: "acceptance_signal_contradicts_action",
      observedAtMs: input.postAcceptTcfState.observedAtMs,
      msOffsetFromAccept: Math.max(
        0,
        input.postAcceptTcfState.observedAtMs - input.acceptanceRegisteredAtMs,
      ),
      evidenceKeys: ["confirmed_acceptance_registration", "post_accept_tcf_denial_state"],
    });
  }
  return observations.slice(0, 32);
}

function classifyRequests(
  captured: CapturedRequest[],
  scanStartedAtMs: number,
  acceptanceRegisteredAtEpochMs?: number,
  retainRequestMetadata = false,
): PostAcceptNetworkRequest[] {
  return captured.map((entry) => {
    const url = entry.request.url();
    const role = entry.choiceRole;
    const vendor = vendorFor({ type: "request", url });
    const googleConsentMode = captureGoogleConsentModeRequest({ url, requestId: entry.requestId, timestampMs: elapsed(scanStartedAtMs, entry.startedAtEpochMs) });
    const offset = acceptanceRegisteredAtEpochMs === undefined
      ? undefined
      : elapsed(scanStartedAtMs, entry.startedAtEpochMs) - elapsed(scanStartedAtMs, acceptanceRegisteredAtEpochMs);
    return {
      requestId: entry.requestId,
      ...(role ? { choiceRequestRole: role } : {}),
      ...(role || retainRequestMetadata ? { method: entry.request.method(), httpStatus: entry.measurementStatus } : {}),
      sanitizedUrl: sanitizeUrl(url),
      ...(googleConsentMode ? { googleConsentMode } : {}),
      ...(hostnameFromUrl(url) ? { hostname: hostnameFromUrl(url) } : {}),
      resourceType: entry.request.resourceType(),
      startedAtMs: elapsed(scanStartedAtMs, entry.startedAtEpochMs),
      ...(entry.completedAtEpochMs === undefined
        ? {}
        : { completedAtMs: elapsed(scanStartedAtMs, entry.completedAtEpochMs) }),
      inFlightAtAcceptanceRegistration: entry.inFlightAtAcceptanceRegistration,
      ...(offset === undefined ? {} : { msOffsetFromAccept: offset }),
      ...(vendor ? { vendor: vendor.vendor, purpose: vendor.purpose } : {}),
      nonEssential: vendor ? NON_ESSENTIAL_PURPOSES.has(vendor.purpose) : false,
    };
  });
}

async function collectStorageSnapshot(
  context: BrowserContext,
  page: Page,
  targetUrl: string,
  limitations: string[],
  onCookies?: (cookies: unknown[]) => void,
  onDiagnostics?: (diagnostics: ActionStorageCollectionDiagnostics) => void,
  boundary?: { deadlineAtMs: number; signal?: AbortSignal },
): Promise<PostRefusalStorageItem[]> {
  const readPageStorage = () => page.evaluate(() => {
    let localStorage: Array<[string, string]> = [];
    let sessionStorage: Array<[string, string]> = [];
    let localStorageAvailable = true; let sessionStorageAvailable = true;
    try { localStorage = Object.entries(window.localStorage).slice(0, 385); } catch { localStorageAvailable = false; }
    try { sessionStorage = Object.entries(window.sessionStorage).slice(0, 385); } catch { sessionStorageAvailable = false; }
    return { localStorage, sessionStorage, localStorageAvailable, sessionStorageAvailable };
  }).catch(() => undefined);
  const readCookies = () => context.cookies().catch(() => undefined);
  const [pageStorage, rawCookies] = boundary ? await Promise.all([
    readWithinAcceptDeadline(readPageStorage, undefined, boundary.deadlineAtMs, boundary.signal),
    readWithinAcceptDeadline(readCookies, undefined, boundary.deadlineAtMs, boundary.signal),
  ]) : [await readPageStorage(), await readCookies()] as const;
  let snapshotUrl = new URL(targetUrl);
  try { snapshotUrl = new URL(page.url()); } catch {}
  const hostname = snapshotUrl.hostname;
  const origin = snapshotUrl.origin;
  const cookiesAvailable = rawCookies !== undefined;
  if (!cookiesAvailable) limitations.push("cookie_snapshot_unavailable");
  const normalized = normalizeActionStorageSnapshot({ cookies: rawCookies ?? [], localStorage: pageStorage?.localStorage, sessionStorage: pageStorage?.sessionStorage });
  if (normalized.droppedCookies > 0 && !limitations.includes("cookie_snapshot_invalid_entries")) limitations.push("cookie_snapshot_invalid_entries");
  if (normalized.droppedLocalStorage > 0 && !limitations.includes("local_storage_snapshot_invalid_entries")) limitations.push("local_storage_snapshot_invalid_entries");
  if (normalized.droppedSessionStorage > 0 && !limitations.includes("session_storage_snapshot_invalid_entries")) limitations.push("session_storage_snapshot_invalid_entries");
  onCookies?.(normalized.cookies);
  const items: PostRefusalStorageItem[] = [];
  for (const cookie of normalized.cookies.slice(0, 384)) {
    items.push(classifyStorageItem({
      expiresAtEpochSeconds: cookie.expires,
      capturedAtEpochSeconds: Date.now() / 1000,
      storageType: "cookie",
      name: cookie.name,
      value: cookie.value,
      hostname: cookie.domain.replace(/^\./, "") || hostname,
      identityBasis: "cookie_name_domain_path_partition",
      identityHash: postRefusalStorageIdentityHash({
        storageType: "cookie",
        name: cookie.name,
        hostname: cookie.domain.replace(/^\./, "") || hostname,
        cookiePath: cookie.path,
        partitionKey: cookie.partitionKey,
      }),
    }));
  }
  for (const [name, value] of normalized.localStorage.slice(0, 384)) {
    items.push(classifyStorageItem({
      storageType: "local_storage",
      name,
      value,
      hostname,
      identityBasis: "origin_storage_key",
      identityHash: postRefusalStorageIdentityHash({ storageType: "local_storage", name, origin }),
    }));
  }
  for (const [name, value] of normalized.sessionStorage.slice(0, 384)) {
    items.push(classifyStorageItem({
      storageType: "session_storage",
      name,
      value,
      hostname,
      identityBasis: "origin_storage_key",
      identityHash: postRefusalStorageIdentityHash({ storageType: "session_storage", name, origin }),
    }));
  }
  const retainedItems = items.sort((left, right) =>
    Number(right.nonEssential) - Number(left.nonEssential) || storageKey(left).localeCompare(storageKey(right))
  ).slice(0, MAX_STORAGE_ITEMS);
  const retainedCount = (type: PostRefusalStorageItem["storageType"]) => retainedItems.filter((item) => item.storageType === type).length;
  const channel = (count: number, dropped: number, available: boolean) => ({
    count: Math.min(count, 384), dropped, available, limit: MAX_STORAGE_ITEMS,
    retainedCount: 0,
    ...(count > 384 ? { sampled: true, sampledDroppedCount: 1 } : {}),
  });
  const diagnostics = actionStorageCollectionDiagnostics({
    cookies: { ...channel(normalized.cookies.length, normalized.droppedCookies, cookiesAvailable), retainedCount: retainedCount("cookie") },
    localStorage: { ...channel(normalized.localStorage.length, normalized.droppedLocalStorage, pageStorage?.localStorageAvailable === true), retainedCount: retainedCount("local_storage") },
    sessionStorage: { ...channel(normalized.sessionStorage.length, normalized.droppedSessionStorage, pageStorage?.sessionStorageAvailable === true), retainedCount: retainedCount("session_storage") },
  });
  onDiagnostics?.(diagnostics);
  return retainedItems;
}

function classifyStorageItem(input: {
  expiresAtEpochSeconds?: number;
  capturedAtEpochSeconds?: number;
  storageType: PostRefusalStorageItem["storageType"];
  name: string;
  value: string;
  hostname: string;
  identityBasis: NonNullable<PostRefusalStorageItem["identityBasis"]>;
  identityHash: string;
}): PostRefusalStorageItem {
  const vendor = input.storageType === "cookie"
    ? vendorFor({ type: "cookie", cookieName: input.name, hostname: input.hostname })
    : vendorFor({ type: "cmp_runtime", storageKey: input.name, hostname: input.hostname });
  return {
    ...(input.expiresAtEpochSeconds !== undefined ? { expiresAtEpochSeconds: input.expiresAtEpochSeconds, capturedAtEpochSeconds: input.capturedAtEpochSeconds } : {}),
    storageType: input.storageType,
    name: input.name.slice(0, 180),
    hostname: input.hostname.slice(0, 255),
    identityBasis: input.identityBasis,
    identityHash: input.identityHash,
    valueHash: hashValue(input.value),
    ...(vendor ? { vendor: vendor.vendor, purpose: vendor.purpose } : {}),
    nonEssential: vendor ? NON_ESSENTIAL_PURPOSES.has(vendor.purpose) : false,
  };
}

function classifyStorageWrite(
  write: InstrumentedStorageWrite,
  scanStartedAtMs: number,
  acceptedAtEpochMs: number,
  targetUrl: string,
  postStorage: PostRefusalStorageItem[],
): PostAcceptStorageWrite | undefined {
  if (!write.name) return undefined;
  if (write.storageType === "cookie" && (write.deletion || write.value === "")) return undefined;
  const hostname = new URL(targetUrl).hostname;
  const retained = postStorage.find((item) =>
    item.storageType === write.storageType && item.name === write.name
  );
  const vendor = write.storageType === "cookie"
    ? vendorFor({ type: "cookie", cookieName: write.name, hostname })
    : vendorFor({ type: "cmp_runtime", storageKey: write.name, hostname });
  return {
    storageType: write.storageType,
    name: write.name.slice(0, 180),
    hostname,
    ...(retained?.identityHash ? { identityHash: retained.identityHash } : {}),
    observedAtMs: elapsed(scanStartedAtMs, write.observedAtEpochMs),
    msOffsetFromAccept: Math.max(0, elapsed(scanStartedAtMs, write.observedAtEpochMs) - elapsed(scanStartedAtMs, acceptedAtEpochMs)),
    evidenceSource: "instrumented_write",
    ...(vendor ? { vendor: vendor.vendor, purpose: vendor.purpose } : {}),
    nonEssential: vendor ? NON_ESSENTIAL_PURPOSES.has(vendor.purpose) : false,
  };
}

function vendorFor(input: {
  type: "request" | "cookie" | "cmp_runtime";
  url?: string;
  hostname?: string;
  cookieName?: string;
  storageKey?: string;
}) {
  return resolveCanonicalVendor({
    ...input,
    sourceScanner: POST_ACCEPT_SOURCE,
    scenario: "accept_all_flow",
    consentStateAtTime: "post_accept",
    matchSource: input.type === "request"
      ? "network_request"
      : input.cookieName
        ? "cookie_name"
        : "storage_key",
  }).observation;
}

async function installStorageWriteProbe(page: Page) {
  await page.addInitScript({ content: `(() => {
    const records = [];
    const hookInstalledAtMs = performance.timeOrigin + performance.now();
    let sequence = 0;
    let installedCookieSetter;
    let installedStorageSetter;
    const retain = (record) => {
      records.push({ ...record, sequence: ++sequence });
      if (records.length > 192) records.splice(0, records.length - 192);
    };
    Object.defineProperty(window, "__certscoreReadPostAcceptWrites", {
      configurable: false,
      enumerable: false,
      value: Object.assign(() => records.slice(-96).map((record) => ({ ...record })), { coverage: () => ({
        observedLifetimeCount: sequence, ringEvictedCount: Math.max(0, sequence - 192),
        readbackOmittedCount: Math.max(0, records.length - 96),
        storageHookHealthy: Storage.prototype.setItem === installedStorageSetter,
        cookieHookHealthy: !!installedCookieSetter && Object.getOwnPropertyDescriptor(Document.prototype, "cookie")?.set === installedCookieSetter,
        documentUrl: location.href, documentTimeOriginMs: performance.timeOrigin, hookInstalledAtMs,
      }) }),
      writable: false,
    });
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = installedStorageSetter = function(key, value) {
      let storageType = "local_storage";
      try { storageType = this === window.sessionStorage ? "session_storage" : "local_storage"; } catch (_) {}
      const result = originalSetItem.call(this, key, value);
      retain({ storageType, name: String(key).slice(0, 180), value: String(value).length <= 2048 ? String(value) : undefined, observedAtEpochMs: performance.timeOrigin + performance.now() });
      return result;
    };
    const cookieDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
    if (cookieDescriptor && cookieDescriptor.get && cookieDescriptor.set && cookieDescriptor.configurable) {
      Object.defineProperty(Document.prototype, "cookie", {
        configurable: true,
        enumerable: cookieDescriptor.enumerable,
        get: cookieDescriptor.get,
        set: installedCookieSetter = function(value) {
          const name = String(value).split("=", 1)[0].trim().slice(0, 180);
          const result = cookieDescriptor.set.call(this, value);
          const cookieValue = String(value).slice(String(value).indexOf("=") + 1).split(";", 1)[0];
          const attributes = String(value).split(";").slice(1).map((attribute) => attribute.trim());
          const maxAge = attributes.find((attribute) => attribute.toLowerCase().startsWith("max-age="))?.slice(8);
          const expires = attributes.find((attribute) => attribute.toLowerCase().startsWith("expires="))?.slice(8);
          const deletion = maxAge !== undefined ? Number(maxAge) <= 0 : expires !== undefined && Date.parse(expires) <= Date.now();
          retain({ storageType: "cookie", name, deletion, value: cookieValue.length <= 2048 ? cookieValue : undefined,
            ...(name === "klaro" && location.href.length <= 2048 ? { documentUrl: location.href } : {}),
            ...((/consent|optanon|^cmplz_|^__cmp|^cmapi_|(?:^|[.])notice_(?:gdpr_prefs|preferences)$|(?:^|[.])cmapi_cookie_privacy$/i.test(name) || /^_iub_cs(?:-(?:s)?[0-9]{1,16})?$/i.test(name)) ? {
              cookieAssignment: String(value).length <= 4096 ? String(value) : undefined,
              documentUrl: location.href.length <= 2048 ? location.href : undefined,
            } : {}), observedAtEpochMs: performance.timeOrigin + performance.now() });
          return result;
        },
      });
    }
  })();` + CMP_PASSIVE_EVENT_INIT_SCRIPT });
}

async function readStorageWrites(scope: Page | Frame): Promise<InstrumentedStorageWrite[]> {
  return scope.evaluate(() => {
    const read = (window as unknown as {
      __certscoreReadPostAcceptWrites?: () => InstrumentedStorageWrite[];
    }).__certscoreReadPostAcceptWrites;
    return typeof read === "function" ? read() : [];
  }).catch(() => []);
}

async function readTcfData(page: Page): Promise<TcfDataSnapshot | undefined> {
  const raw = await readConsentActionTcfData(page);
  if (!raw) return undefined;
  const decoded = decodeTcfV2PurposeConsents(raw.tcString);
  return {
    apiSource: raw.apiSource,
    purposeEvidence: raw.purposeEvidence,
    eventStatus: raw.eventStatus,
    purposeConsents: raw.purposeConsents,
    success: raw.success,
    ...(raw.tcString ? { tcStringHash: hashValue(raw.tcString) } : {}),
    tcStringParseStatus: decoded.status,
    tcStringPurposeConsents: decoded.purposeConsents,
  };
}

function tcfState(snapshot: TcfDataSnapshot, observedAtMs: number): PostRefusalTcfState {
  const source = snapshot.tcStringParseStatus === "parsed_v2"
    ? snapshot.tcStringPurposeConsents
    : snapshot.success ? snapshot.purposeConsents : {};
  const purposeGrantedIds = Object.entries(source).flatMap(([key, granted]) => {
    const purposeId = Number(key);
    return granted && Number.isInteger(purposeId) && purposeId >= 1 && purposeId <= 24
      ? [purposeId]
      : [];
  }).sort((left, right) => left - right);
  return {
    observedAtMs,
    ...(snapshot.eventStatus ? { eventStatus: snapshot.eventStatus } : {}),
    apiSuccess: snapshot.success,
    ...(snapshot.tcStringHash ? { tcStringHash: snapshot.tcStringHash } : {}),
    tcStringParseStatus: snapshot.tcStringParseStatus,
    purposeGrantedIds,
    purposeGrantSource: snapshot.tcStringParseStatus === "parsed_v2"
      ? "tc_string"
      : snapshot.success ? "tcf_api" : "none",
  };
}

function tcfFingerprint(snapshot: TcfDataSnapshot) {
  return hashValue(JSON.stringify({
    eventStatus: snapshot.eventStatus ?? null,
    purposeConsents: snapshot.purposeConsents,
    tcStringHash: snapshot.tcStringHash ?? null,
  }));
}

async function exactCookieStates(
  context: BrowserContext,
  expectations: Array<{ expectedValue: string; name: string; path: string; domain?: string }>,
) {
  const cookies = await context.cookies();
  return Object.fromEntries(expectations.map((expectation) => {
    const matches = cookies.filter((cookie) =>
      cookie.name === expectation.name && cookie.path === expectation.path &&
      (!expectation.domain || cookie.domain === expectation.domain && cookie.secure)
    ).sort((left, right) => left.domain.localeCompare(right.domain));
    const value = matches.length === 1 ? matches[0]!.value : undefined;
    return [cookieKey(expectation), value === undefined ? undefined : {
      value,
      stateHash: hashValue(JSON.stringify(matches.map((cookie) => [
        cookie.name,
        cookie.domain,
        cookie.path,
        hashValue(cookie.value),
      ]))),
    }];
  }));
}

function cookieKey(input: { name: string; path: string }) {
  return `${input.name}:${input.path}`;
}

async function cookieState(context: BrowserContext, cookieName: string, existingCookies?: ReturnType<BrowserContext["cookies"]>) {
  const token=receiptCaptureToken(context);
  const cookies=await (existingCookies ?? context.cookies());
  retainReceiptCookies(token,cookies,cookieName);
  const states = cookies.filter((cookie) =>
    matchesCanonicalCmpCookieName(cookie.name, cookieName)
  ).map((cookie) => [
    cookie.name,
    cookie.domain.toLowerCase().replace(/^\./, ""),
    cookie.path,
    hashValue(consentReceiptChangeValue(cookie.name, cookie.value)),
  ]).sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return states.length > 0 ? hashValue(JSON.stringify(states)) : undefined;
}

async function storageStateHash(
  scope: Page | Frame,
  storageType: "local_storage" | "session_storage",
  key: string,
) {
  const value = await scope.evaluate(({ storageType, key }) => {
    const storage = storageType === "local_storage" ? window.localStorage : window.sessionStorage;
    return storage.getItem(key);
  }, { storageType, key }).catch(() => null);
  return value === null ? undefined : hashValue(value);
}

function storageKey(item: Pick<PostRefusalStorageItem, "storageType" | "name" | "hostname" | "identityHash">) {
  return item.identityHash
    ? `${item.storageType}:identity:${item.identityHash}`
    : `${item.storageType}:${item.hostname ?? ""}:${item.name}`;
}

async function locatorIsVisible(page: Page, selector: string, childFrameUrl?: string) {
  const scope = selectorScope(page, childFrameUrl);
  return scope ? scope.locator(selector).first().isVisible().catch(() => false) : false;
}

async function visibleAcceptLocatorStateHash(
  page: Page,
  selector: string,
  childFrameUrl?: string,
): Promise<string | undefined> {
  const scope = selectorScope(page, childFrameUrl);
  if (!scope) return undefined;
  const locator = scope.locator(selector);
  const count = Math.min(await locator.count().catch(() => 0), 2);
  const visible: Locator[] = [];
  for (let index = 0; index < count; index += 1) {
    const candidate = locator.nth(index);
    if (await candidate.isVisible().catch(() => false)) visible.push(candidate);
  }
  if (visible.length !== 1) return undefined;
  const state = await visible[0]!.evaluate((element) => {
    const htmlElement = element as HTMLElement;
    const normalizedText = (htmlElement.innerText || element.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 2_000);
    return JSON.stringify([
      normalizedText,
      element.getAttribute("aria-label")?.slice(0, 240) ?? "",
      element.childElementCount,
    ]);
  }).catch(() => undefined);
  return state ? hashValue(state) : undefined;
}

async function waitForPassiveRedirectSettle(
  page: Page,
  timeoutMs: number,
  signal?: AbortSignal,
  expectedLanding?: string,
  latestRedirectUrl?: () => string | undefined,
) {
  const deadlineAtMs = Date.now() + timeoutMs;
  let lastUrl = page.url();
  let stableSinceMs = Date.now();
  while (Date.now() <= deadlineAtMs) {
    if (signal?.aborted) return false;
    const currentUrl = page.url();
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      stableSinceMs = Date.now();
    }
    const redirectUrl = latestRedirectUrl?.();
    const redirectCommitted = !redirectUrl || normalizeTargetUrl(currentUrl) === normalizeTargetUrl(redirectUrl);
    if (redirectCommitted && (!expectedLanding || currentUrl === expectedLanding) && Date.now() - stableSinceMs >= 150) return true;
    await waitForDelay(25, signal).catch(() => undefined);
  }
  return false;
}

function classifyClickFailure(error: unknown): "actionability_timeout" | "detached" | "intercepted" | "navigation" | "other" {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  if (message.includes("timeout")) return "actionability_timeout";
  if (message.includes("detached")) return "detached";
  if (message.includes("intercept")) return "intercepted";
  if (message.includes("navigation")) return "navigation";
  return "other";
}

function classifyBrowserError(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  if (message.includes("timeout")) return "timeout";
  if (message.includes("dns") || message.includes("name_not_resolved")) return "dns";
  if (message.includes("certificate") || message.includes("ssl")) return "tls";
  if (message.includes("connection")) return "connection";
  return "other";
}

function normalizeTargetUrl(value: string) {
  const url = new URL(value);
  url.hash = "";
  return url.toString();
}

function sanitizeUrl(value: string) {
  const url = new URL(value);
  url.search = "";
  url.hash = "";
  return url.toString().slice(0, 500);
}

function hostnameFromUrl(value: string) {
  try { return new URL(value).hostname.slice(0, 255); } catch { return undefined; }
}

function hashValue(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function elapsed(startedAtMs: number, atMs = Date.now()) {
  return Math.max(0, Math.round(atMs - startedAtMs));
}

function boundedMs(value: number | undefined, fallback: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value ?? fallback)));
}

async function waitForDelay(delayMs: number, signal?: AbortSignal) {
  if (delayMs <= 0) return;
  await new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new Error("Post-Accept observation aborted."));
    const abort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("Post-Accept observation aborted."));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, delayMs);
    timer.unref?.();
    signal?.addEventListener("abort", abort, { once: true });
  });
}
