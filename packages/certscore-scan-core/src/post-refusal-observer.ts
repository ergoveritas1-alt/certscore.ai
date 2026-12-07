import { captureKlaroBaseline, type KlaroBaseline } from "./klaro-consent-state.js";
import { ergoVeritasKlaroRejectTarget, isErgoVeritasCrossPageRejectPair, REVIEWED_COOKIE_REJECT_CONTROLS } from "@certscore/contracts";
import { dispatchWorkerDiscoveredConsentControl } from "./cmp-action-control-proof.js";
import { takePreparedConsentActionPage, type PreparedConsentActionPage, type DeferredConsentProof } from "./consent-action-browser";
import { COOKIE_SCRIPT_REJECT_ROLE_SELECTOR, expectedMoodMediaLanding } from "./cookiescript-reject-selector.js";
import { observeCookieScriptReload } from "./cookiescript-reload-persistence.js";
import { observeTrustArcReload } from "./trustarc-terminal-reload.js";
import { installPostRefusalStorageWriteProbe } from "./post-refusal-storage-write-probe.js";
import { installTrustArcSourceCapture, type TrustArcResponseCapture } from "./trustarc-source-capture.js";
import { TRUSTARC_REJECT_COOKIE_DOMAINS, readTrustArcRejectReceipt, usesTrustArcUnderscoreReceipt, type TrustArcRejectReceipt } from "./trustarc-reject-receipt.js";
import { choiceRequestRole, UNSW_NECESSARY_ONLY_REJECT } from "@certscore/contracts";
import {captureOsanoReceiptBaseline,readVerifiedOsanoReceipt,type OsanoReceiptBaseline} from "./osano-consent-receipt.js";
import {requireWithinActionBoundary, ActionOperationStopped} from "./action-operation-boundary.js";
import {readWithinActionBoundary} from "./action-operation-boundary.js";
import { createConsentActionFrameBinding } from "./consent-action-frame-binding.js";
import { isScopedSitsBorlabsControl } from "./scoped-consent-action-window.js";
import type { CookieYesLegacyBaseline } from "./cookieyes-legacy-consent-state.js";
import {installConsentReceiptCapture,receiptCaptureToken,retainReceiptCookies,retainTrustArcReceiptCookies} from './consent-receipt-capture.js';
import { isComplianzControl } from "./complianz-consent-state.js";
import { installCmpPassiveDiagnostics } from "./cmp-passive-diagnostics.js";
import { installOneTrustSdkSourceCapture } from "./onetrust-sdk-source.js";
import {captureCaliforniaRejectRequest,californiaProofRecipient,prioritizeCaliforniaRequests} from "./california-reject-request.js";
import { measurementCookieCandidates, measurementInspectionBudget, type MeasurementCookieCandidate } from "./measurement-capture.js";
import { afterActionWriteDiagnostics } from "./after-action-write-diagnostics.js";
import { captureExactCookieWrite } from "./exact-cookie-write-capture.js";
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
import { readConsentActionLabelFields } from "./consent-action-label-fields.js";
import { genericConsentActionLabelSupported } from "./consent-action-label-eligibility.js";
import { terminalConsentDecisionRead } from "./terminal-consent-decision.js";
import { CONSENT_ACTIONABILITY_TRIAL_MS, CONSENT_ACTION_RECIPE_CANDIDATE_MAX, prioritizeConsentActionRecipes, consentActionBindingDeadline, findRetainedNativeConsentControl, matchRetainedControlBeforeTrial, liveConsentActionCmp, type RetainedNativeConsentSelector } from "./consent-action-recipe-priority.js";
import type { ActionTcfData } from "./consent-action-tcf-state.js";
import { captureOneTrustBaseline, oneTrustBaselineLimitation, type OneTrustBaseline } from "./onetrust-consent-state.js";
import { decodeTcfV2PurposeConsents, readConsentActionTcfData } from "./consent-action-tcf-state.js";
import { canonicalConsentSurfacePresent, consentScopePermitsInteraction, distinctActionTargets, hasActionControlStructure } from "./cmp-action-target.js";
import { finishOptionalRuntimeGraph, installRuntimeGraphCapture } from "./runtime-evidence-graph-capture.js";
import { finishAfterActionWindow } from "./after-action-capture.js";
import {
  CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT,
  DRUPAL_NO_THANKS_REJECT_CONTROL,
  consentReceiptChangeValue,
  postRefusalEvidencePacketSchema,
  type ConsentActionControlProof,
  type ConsentConfirmationReason,
  type PostRefusalEvidencePacket,
  type PostRefusalInteractionDiagnostics,
  type PostRefusalNetworkRequest,
  type PostRefusalObservation,
  type PostRefusalRegistration,
  type PostRefusalStorageItem,
  type PostRefusalStorageWrite,
  type PostRefusalTcfState,
} from "@certscore/contracts";
import { resolveCanonicalActionStoragePurpose, inspectMeasurementRequest, captureGoogleConsentModeRequest, resolveCanonicalVendor } from "@certscore/vendor-resolver";
import {
  detectKnownCmps,
  KNOWN_CMP_REGISTRY,
} from "@website-signal-risk-scanner/shared";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  chromium,
  type Browser,
  type BrowserContext,
  type ElementHandle,
  type Frame,
  type Locator,
  type Page,
  type Request,
  type Route,
} from "playwright";
import {
  chromiumContextOptions,
  chromiumLaunchOptions,
  isLocalHeadedFallbackEnabled,
} from "./playwright-runtime.js";
import {
  authorizePostRefusalTarget,
  bindPostRefusalBrowserResolvedExactTarget,
  committedConsentServerRedirect,
  reviewedWorkerDiscoveredTarget,
  type PostRefusalInteractionAuthorization,
  type ResolvedPostRefusalScanTargetAuthorization,
} from "./post-refusal-target-authorization.js";
import {
  captureConsentControlGeometry,
  type ConsentControlGeometryArtifact,
  type ConsentControlCandidateEvidence,
} from "./consent-control-geometry.js";
import { ergoVeritasProductionRejectTarget, readErgoVeritasProductionGrant, type ErgoVeritasProductionGrant } from "@certscore/contracts";
import { installPublicNetworkGuardRoute, isLocalErgoVeritasHomepageReject, isScopedLocalOneTrustRejectReturn, isScopedLiveKlaroChoiceVisit, isScopedProductionKlaroReturn, type ProductionKlaroReturnScope, localKlaroFixtureOrigin, localLiveKlaroEnabled } from "./public-network-guard.js";
import { isLocalKlaroRejectReturnPage } from "@certscore/contracts";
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
import { assertConsentActionDispatchAllowed, assertReviewedRejectDispatchAllowed, buildConsentActionControlProof, consentActionLabelNeedsRediscovery, waitForTransparentConsentControl } from "./cmp-action-control-proof.js";
import { localExactRejectControlEnabled } from "./exact-native-consent-button-selector.js";
import { rejectFirstLayerProofMatches, rejectGateControlMatches, type RejectFirstLayerProof } from "./reject-gate-shadow-receipt.js";
import { captureCookieYesConfirmationBaseline, matchingStateWriteTime, readActionStateWrites, verifiedCanonicalStateWrite, verifiedCookieDecision, verifiedChangedOneTrustDecision, type SemanticState } from "./consent-action-semantic-state.js";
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

const POST_REFUSAL_SOURCE = "post_refusal_observer";
const DEFAULT_OBSERVATION_WINDOW_MS = 8_000;
const DEFAULT_CONFIRMATION_TIMEOUT_MS = 1_500;
export const POST_REFUSAL_PRE_ACTION_BASELINE_MAX_AGE_MS = 250;
/** Product-owner approved: bounded response settling, inside the existing window. */
export const POST_REFUSAL_RESPONSE_SETTLE_MS = 250;
const MAX_REQUESTS = 96;
const MAX_POST_REGISTRATION_REQUESTS = CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT;
const MAX_STORAGE_ITEMS = 96;

const NON_ESSENTIAL_PURPOSES = new Set([
  "advertising",
  "analytics",
  "performance_monitoring",
  "session_replay",
  // A tag loader alone does not establish analytics or advertising activity.
  // Its downstream requests retain their own canonical purposes.
]);

export interface PostRefusalActionRecipe {
  artifactVersion: "certscore.post_refusal_action_recipe.v1";
  recipeId: string;
  cmpId?: string;
  resolverMethod?:
    | "local_fixture_recipe"
    | "cmp_registry_recipe"
    | "tcf_api_cmp_registry_recipe"
    | "owned_site_recipe"
    | "canonical_consent_control_registry_recipe";
  controlSelector: string;
  accessibleControl?: CmpAccessibleActionResolution;
  runtimeUrlPatternSources?: string[];
  /** Exact canonical label used only to disambiguate one geometry-derived selector. */
  controlExpectedNormalizedLabel?: string;
  /** Exact child-frame URL retained only for same-document selector scoping. */
  controlFrameUrl?: string;
  bannerSelector?: string;
  /** Exact child-frame URL retained only for same-document selector scoping. */
  bannerFrameUrl?: string;
  preActionRequirement?: {
    kind: "necessary_only_preferences_selected";
    requiredCheckedSelector: string;
    disallowedCheckedSelector: string;
  };
  confirmation:
    | {
        kind: "local_storage_equals";
        key: string;
        expectedValue: string;
      }
    | {
        kind: "tcf_purposes_denied";
        purposeIds?: number[];
      }
    | {
        kind: "tcf_purposes_denied_or_cmp_cookie_changed";
        purposeIds?: number[];
        cookieName: string;
      }
    | {
        kind: "tcf_purposes_denied_or_cmp_storage_changed";
        purposeIds?: number[];
        storageType: "local_storage" | "session_storage";
        key: string;
      }
    | {
        kind: "tcf_purposes_denied_or_cmp_storage_keys_changed";
        purposeIds?: number[];
        storageType: "local_storage" | "session_storage";
        keys: string[];
      }
    | {
        kind: "cmp_cookie_values_equal";
        cookies: Array<{
          expectedValue: string;
          name: string;
          path: string;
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
      kind: "canonical_reject_transition";
      controlSelector: string;
      registeredStateKeys?: string[];
      controlFrameUrl?: string;
      bannerSelector: string;
      bannerFrameUrl?: string;
    };
}

export interface PostRefusalObserverInput {
  runtimeGraph?: { scanId: string; mode: "capture_only" | "project" };
  scanId: string;
  parentScanId?: string;
  url: string;
  normalizedUrl?: string;
  recipe: PostRefusalActionRecipe;
  /**
   * Bounded canonical recipe set for a single-visit public resolver. The
   * observer clicks only when exactly one deterministic selector resolves to
   * an actionable control. It never tries the candidates sequentially.
   */
  recipeCandidates?: PostRefusalActionRecipe[];
  recipeSetId?: string;
  /**
   * For a runtime-identified CMP, use the canonical consent-control inventory
   * before its registered selector. For a non-CMP first layer, the same
   * canonical inventory may provide the bounded best attempt. Confirmation
   * still requires retained post-action evidence; classification alone never
   * confirms refusal.
   */
  /** Child crawl actions may only operate on their admitted exact document. */
  crawlPageExactUrl?: string;
  allowCanonicalRejectDiscovery?: boolean;
  /** Default-off exact-element proof/dispatch hardening for paired calibration. */
  boundControlDispatch?: boolean;
  onWorkerDiscoveredClick?: (event: {
    control: ConsentActionControlProof;
    recheckedAtMs: number;
    dispatchedAtMs: number;
    completedAtMs: number;
    deadlineAtMs: number;
  }) => void;
  /** Verified passive control for the local loopback dispatch prototype. */
  firstLayerProof?: RejectFirstLayerProof;
  /** Isolated owned canary handoff. Only the about:blank page may be set up while waiting. */
  preparedFirstLayer?: {
    parentDispatchSha256: string;
    waitForProof(): Promise<RejectFirstLayerProof>;
    signal: AbortSignal;
  };
  scanStartedAtMs?: number;
  dispatchDelayMs?: number;
  observationWindowMs?: number;
  confirmationTimeoutMs?: number;
  actionSearchTimeoutMs?: number;
  /** Optional terminal budget shared by navigation, resolver and capture. */
  resultBudgetMs?: number;
  browserMode?: "headless" | "headed";
  browser?: Browser;
  preparedActionPage?: PreparedConsentActionPage;
  /** Synthetic pilot. The same context owns both visits to A and the only click on B. */
  crossPageRejectJourney?: {
    auditedUrl: string;
    production?: { grant: ErgoVeritasProductionGrant; parentScanId: string };
    navigationTimeoutMs: number;
    isolateLoopbackIframe?: boolean;
    beforeRejectNavigation(context: BrowserContext, page: Page, signal: AbortSignal): Promise<boolean>;
    beforeRejectAction(page: Page, signal: AbortSignal): Promise<boolean>;
    afterRejectObservation(page: Page, packet: PostRefusalEvidencePacket, signal?: AbortSignal): Promise<void>;
  };
  /** In-memory handoff after a confirmed local fixture Reject. */
  onLocalRejectReturnState?: (state: Awaited<ReturnType<BrowserContext["storageState"]>>) => void;
  localLiveKlaroChoiceScanId?: string;
  productionKlaroReturn?: ProductionKlaroReturnScope;
  localOneTrustRejectScanId?: string;
  localKlaroRejectExpiryComparison?: boolean;
  deferredProof?: DeferredConsentProof<RejectFirstLayerProof>;
  signal?: AbortSignal;
  /** Legacy preparation notification; it does not establish input dispatch. */
  onLifecycleEvent?: (event: {
    type: "action_dispatched";
    atMs: number;
  }) => void;
  /** Input attempt committed; notification runs after the dispatch call settles. */
  onActionDispatchCommitted?: (event: { type: "action_dispatched"; atMs: number }) => void;
  onRejectGateFinalRecheck?: (outcome: "passed" | "failed") => void;
  /** A successful trusted input on the proof-bound original control; no observation claim. */
  onExactRejectClickCompleted?: (event: {
    control: ConsentActionControlProof;
    dispatchedAtMs: number;
    completedAtMs: number;
  }) => void;
  /** Notification of an exact, fully observed packet before local write and browser cleanup. */
  onExactRejectPacketSealed?: (packet: PostRefusalEvidencePacket) => void;
  /** Internal scanner artifact sink. Source bytes never enter the Reject packet. */
  onTrustArcResponseCapture?: (capture: TrustArcResponseCapture) => void;
  outDir?: string;
  /** Local calibration aid; never changes resolver eligibility or evidence. */
  retainResolverDiagnostics?: boolean;
  /**
   * Local lab convenience: fulfill third-party requests without contacting the
   * remote host. The request itself remains visible to Playwright and the
   * canonical vendor resolver.
   */
  fulfillThirdPartyRequestsLocally?: boolean;
  interactionAuthorization: PostRefusalInteractionAuthorization;
  productionProjectable?: boolean;
}

type CapturedRequest = {
  request: Request;
  requestId: string;
  startedAtEpochMs: number;
  completedAtEpochMs?: number;
  httpStatus?: number;
  responseCookieNamesSet?: string[];
  responseCookieWrites?: import("@certscore/contracts").ExactCookieWriteEvidence[];
  rootStartedAtEpochMs?: number;
  measurementEvidence?: import("@certscore/contracts").MeasurementRequestEvidence;
  californiaCollection?: import("@certscore/contracts").CaliforniaRejectRequestEvidence;
  inFlightAtRefusalRegistration: boolean;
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

type RefusalConfirmationBaseline =
  | {
      kind: "local_storage_equals";
      lastSequence: number;
    }
  | {
      kind: "tcf_purposes_denied";
      snapshot?: TcfDataSnapshot;
    }
  | {
      kind: "tcf_purposes_denied_or_cmp_cookie_changed";
      snapshot?: TcfDataSnapshot;
      cookieStateHash?: string;
      oneTrustBaseline?: OneTrustBaseline;
      cookieInformationBaseline?: CmpApiConsentSnapshot;
    }
  | {
      kind: "tcf_purposes_denied_or_cmp_storage_changed";
      snapshot?: TcfDataSnapshot;
      storageStateHash?: string;
      lastSequence: number;
    }
  | {
      kind: "tcf_purposes_denied_or_cmp_storage_keys_changed";
      snapshot?: TcfDataSnapshot;
      storageStateHashes: Record<string, string | undefined>;
      lastSequence: number;
    }
  | {
      kind: "cmp_cookie_values_equal";
      stateHashes: Record<string, string | undefined>;
    }
  | {
      kind: "cmp_cookie_changed";
      cookieStateHash?: string;
      cookieYesLegacyBaseline?: CookieYesLegacyBaseline;
    }
  | {
      kind: "cmp_cookie_names_changed";
      cookieStateHashes: Record<string, string | undefined>;
    }
  | {
      kind: "cmp_api_consent_state_changed";
      canonicalState?: string;
      eventSequence: number;
      configurationSha256?: string;
      osanoReceiptBaseline?: OsanoReceiptBaseline;
    }
  | {
      kind: "canonical_reject_transition";
      canonicalStorageStateHashes: Record<string, string>;
      controlVisible: boolean;
      surfacePresent: boolean;
      complianzControlBound?: boolean;
      klaroBaseline?: KlaroBaseline;
      bannerStateHash?: string;
      lastSequence: number;
      pageUrl: string;
    };

type RefusalConfirmationState = {
  oneTrustGroupEvidence?: SemanticState["oneTrustGroupEvidence"];
  cookieYesLegacyReceiptEvidence?: SemanticState["cookieYesLegacyReceiptEvidence"];
  complianzReceiptEvidence?: SemanticState["complianzReceiptEvidence"];
  osanoReceiptEvidence?: SemanticState["osanoReceiptEvidence"];
  tcfApiSource?: "addEventListener" | "getTCData";
  tcfPurposeEvidence?: ActionTcfData["purposeEvidence"];
  observedAtEpochMs?: number;
  apiEventWitnessAtEpochMs?: number;
  stateHash: string;
  witnessType:
    | "cmp_storage_state"
    | "cmp_api_state"
    | "tcf_user_action_complete"
    | "cmp_cookie_state"
    | "canonical_refusal_state";
  key?: string;
  expectedState: string;
};

export async function runPostRefusalObserver(
  input: PostRefusalObserverInput,
): Promise<PostRefusalEvidencePacket> {
  if (input.onLocalRejectReturnState) {
    const loopback = input.interactionAuthorization.kind === "loopback" &&
      isLocalKlaroRejectReturnPage(input.url, input.localKlaroRejectExpiryComparison) &&
      new URL(input.url).origin === localKlaroFixtureOrigin();
    const live = input.interactionAuthorization.kind === "scan_target" &&
      input.interactionAuthorization.normalizedUrl === input.url &&
      (isScopedLiveKlaroChoiceVisit(input.url, input.localLiveKlaroChoiceScanId) ||
        input.productionKlaroReturn?.path === "reject" && isScopedProductionKlaroReturn(input.url, input.productionKlaroReturn));
    const oneTrust = input.interactionAuthorization.kind === "loopback" &&
      isScopedLocalOneTrustRejectReturn(input.url, input.localOneTrustRejectScanId);
    if ((!loopback && !live && !oneTrust) || input.crawlPageExactUrl !== input.url ||
        input.crossPageRejectJourney || input.browser || input.preparedActionPage) {
      throw new Error("later_reject_return_requires_exact_fixture");
    }
  }
  const prepared = input.preparedFirstLayer;
  const production = input.crossPageRejectJourney?.production;
  const productionCrossPage = production && !!process.env.AWS_LAMBDA_RUNTIME_API && !!process.env.AWS_REGION &&
    ergoVeritasProductionRejectTarget(input.crossPageRejectJourney!.auditedUrl) === input.url &&
    readErgoVeritasProductionGrant(production.grant, production.parentScanId, process.env.AWS_REGION);
  const ownedCrossPageCanary = input.crossPageRejectJourney && input.interactionAuthorization.kind === "scan_target" &&
    (productionCrossPage || process.env.CERTSCORE_ERGOVERITAS_CROSS_PAGE_REJECT_CANARY === "1" &&
      isErgoVeritasCrossPageRejectPair(input.crossPageRejectJourney.auditedUrl, input.url) ||
      localLiveKlaroEnabled() && ergoVeritasKlaroRejectTarget(input.crossPageRejectJourney.auditedUrl) === input.url ||
      isLocalErgoVeritasHomepageReject(input.crossPageRejectJourney.auditedUrl, input.url, input.parentScanId));
  if (input.crossPageRejectJourney && (input.interactionAuthorization.kind !== "loopback" && !ownedCrossPageCanary ||
      input.productionProjectable || prepared || input.preparedActionPage || input.firstLayerProof ||
      input.deferredProof || input.browser || input.crawlPageExactUrl || input.runtimeGraph)) {
    throw new Error("cross_page_reject_requires_authorized_isolated_pilot");
  }
  const preClickTiming = prepared && {} as Partial<Record<
    "proofAcceptedAtMs" | "navigationStartedAtMs" | "resolverStartedAtMs" | "resolverFinishedAtMs" |
    "initialStorageAtMs" | "actionabilityFinishedAtMs" | "confirmationBaselineAtMs" |
    "storageReadyAtMs" | "liveProofReadyAtMs" | "clickDispatchedAtMs" | "clickCompletedAtMs", number>>;
  let firstLayerProof = input.firstLayerProof;
  const deferredProof = input.deferredProof;
  if (deferredProof && (prepared || firstLayerProof || !input.preparedActionPage || !input.signal ||
      input.interactionAuthorization.kind !== "scan_target_resolution")) {
    throw new Error("reject_early_navigation_not_authorized");
  }
  if (prepared && (firstLayerProof || !input.browser || input.browser.contexts().length !== 0 ||
      (input.interactionAuthorization.kind !== "owned_canary" && input.interactionAuthorization.kind !== "loopback"))) {
    throw new Error("reject_blank_setup_not_authorized");
  }
  const actionRecipes = validatedActionRecipes(input);
  const recipeSetId = actionRecipes.length === 1
    ? actionRecipes[0]!.recipeId
    : validatedRecipeSetId(input.recipeSetId);
  const authorizationScanId = input.parentScanId ?? input.scanId;
  let effectiveInteractionAuthorization:
    | PostRefusalInteractionAuthorization
    | ResolvedPostRefusalScanTargetAuthorization = input.interactionAuthorization;
  let observationTargetUrl = input.url;
  let authorizedExactTargetUrl: string | undefined;
  const browserContextConfiguration = chromiumContextOptions();
  if (input.interactionAuthorization.kind !== "scan_target_resolution") {
    const targetAuthorization = authorizePostRefusalTarget(
      input.url,
      input.interactionAuthorization,
      authorizationScanId,
    );
    if (!targetAuthorization.authorized) {
      throw new Error(`Post-refusal target authorization failed closed: ${targetAuthorization.reason}.`);
    }
    authorizedExactTargetUrl = normalizeTargetUrl(input.url);
  }

  const branchStartedAtMs = Date.now();
  const parentScanStartedAtMs = input.scanStartedAtMs ?? branchStartedAtMs;
  const resultBudgetMs = boundedMs(input.resultBudgetMs, 0, 0, 30_000);
  let resultBudgetDeadlineAtMs = resultBudgetMs > 0 && !deferredProof ? branchStartedAtMs + resultBudgetMs : undefined;
  const budgetController = new AbortController();
  const sourceFrameBinding = createConsentActionFrameBinding();
  const baseSignal = resultBudgetMs === 0 ? input.signal
    : input.signal ? AbortSignal.any([input.signal, budgetController.signal]) : budgetController.signal;
  const effectiveSignal = AbortSignal.any([sourceFrameBinding.signal, ...(baseSignal ? [baseSignal] : [])]);
  const preparationSignal = prepared && AbortSignal.any([effectiveSignal, prepared.signal]);
  const captureRefusalConfirmationBaseline = (...args: Parameters<typeof readCaptureRefusalConfirmationBaseline>) => operation(() => readCaptureRefusalConfirmationBaseline(...args));
  const operation = <T>(read:()=>Promise<T>, disposeLate?:(value:T)=>void|Promise<unknown>) =>
    requireWithinActionBoundary(read, resultBudgetDeadlineAtMs ?? Infinity,
      !firstLayerProof && preparationSignal ? preparationSignal : effectiveSignal, disposeLate).catch(error => {
      if (error instanceof ActionOperationStopped) budgetController.abort(error);
      throw error;
    });
  const captureStorage = async (...args: Parameters<typeof collectStorageSnapshot>) => {
    args[7] ??= {deadlineAtMs: resultBudgetDeadlineAtMs ?? Infinity, signal: effectiveSignal};
    const snapshot = await collectStorageSnapshot(...args);
    if (resultBudgetDeadlineAtMs !== undefined && Date.now() >= resultBudgetDeadlineAtMs) budgetController.abort(new ActionOperationStopped());
    return snapshot;
  };
  const remainingResultBudgetMs = (requested: number) => resultBudgetDeadlineAtMs === undefined ? requested
    : Math.max(0, Math.min(requested, resultBudgetDeadlineAtMs - Date.now()));
  const scheduleResultBudget = () => {
    if (resultBudgetDeadlineAtMs === undefined) return undefined;
    const timer = setTimeout(() => {
      budgetController.abort(new Error("Post-refusal observer result budget exhausted."));
    }, Math.max(0, resultBudgetDeadlineAtMs - Date.now()));
    timer.unref?.();
    return timer;
  };
  let budgetTimer = scheduleResultBudget();
  const normalizedUrl = input.normalizedUrl ?? normalizeTargetUrl(input.url);
  const observationWindowMs = boundedMs(input.observationWindowMs, DEFAULT_OBSERVATION_WINDOW_MS, 0, 30_000);
  const confirmationTimeoutMs = boundedMs(
    input.confirmationTimeoutMs,
    DEFAULT_CONFIRMATION_TIMEOUT_MS,
    50,
    5_000,
  );
  const actionSearchTimeoutMs = boundedMs(input.actionSearchTimeoutMs, 1_500, 0, 15_000);
  const dispatchDelayMs = boundedMs(input.dispatchDelayMs, 0, 0, 10_000);
  const timing = {
    dispatchDelayMs,
    navigationMs: 0,
    resolverMs: 0,
    confirmationMs: 0,
    observationMs: 0,
    observationEndedAtMs: undefined as number | undefined,
    observationExitReason: undefined as
      | "window_elapsed"
      | "non_essential_request_observed"
      | "non_essential_storage_write_observed"
      | "refusal_signal_contradiction_observed"
      | undefined,
  };
  const productionProjectable = input.productionProjectable === true;
  const limitations: string[] = [
    `interaction_authorization:${input.interactionAuthorization.kind}:${input.interactionAuthorization.authorizationId}`,
    ...(productionProjectable ? [] : ["artifact_only_not_production_projectable"]),
  ];
  const preRegistrationRequests: CapturedRequest[] = [];
  const postRegistrationRequests: CapturedRequest[] = [];
  const postActionRetention = createActionRequestRetention(postRegistrationRequests, CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT);
  const requestIds = new WeakMap<Request, string>();
  const requestStartedAtEpochMs = new WeakMap<Request, number>();
  const requestInheritedInFlightAtRegistration = new WeakMap<Request, boolean>();
  const activeRequestIds = new Set<string>();
  const pendingResponseHeaderCaptures = new Set<Promise<void>>();
  let nextRequestNumber = 0;
  let activeRequestIdsAtRegistration: string[] = [];
  let browser = input.preparedActionPage?.browser ?? input.browser;
  let ownsBrowser = Boolean(input.preparedActionPage && !input.preparedActionPage.borrowedBrowser);
  let context: BrowserContext | undefined;
  let page: Page | undefined;
  let budgetContextClose: Promise<void> | undefined;
  const closeBudgetExpiredContext = () => { budgetContextClose ??= context?.close().catch(() => undefined); };
  budgetController.signal.addEventListener("abort", closeBudgetExpiredContext, { once: true });
  let graphCapture: Awaited<ReturnType<typeof installRuntimeGraphCapture>> | undefined;
  let receiptCapture: ReturnType<typeof installConsentReceiptCapture> | undefined;
  let passiveCmpCapture: ReturnType<typeof installCmpPassiveDiagnostics> | undefined;
  let trustArcSourceCapture: ReturnType<typeof installTrustArcSourceCapture>;
  let oneTrustSdkCapture: ReturnType<typeof installOneTrustSdkSourceCapture> | undefined;
  let originDomStorageCapture: Awaited<ReturnType<typeof installActionDomStorageCapture>> | undefined;
  let actionDiscovery: ConsentActionDiscovery | undefined;
  let cancellationObservedAtMs: number | undefined;
  let actionDispatched = false;
  const recheckExactReject = !!(firstLayerProof || prepared || deferredProof) || (input.interactionAuthorization.kind === "loopback" &&
    localExactRejectControlEnabled());
  const boundControlDispatch = recheckExactReject ||
    (!!input.onWorkerDiscoveredClick || (input.boundControlDispatch ?? process.env.CERTSCORE_AR_BOUND_CONTROL_DISPATCH_ENABLED === "1"));
  let boundControlElement: ElementHandle<HTMLElement | SVGElement> | undefined;
  let refusalRegisteredAtEpochMs: number | undefined;
  let selectedRecipe: PostRefusalActionRecipe | undefined;
  let actionControlProof: ConsentActionControlProof | undefined;
  let cookieScriptReload: ReturnType<typeof observeCookieScriptReload>;
  let networkObservationClosed = false;
  let afterActionCapture: PostRefusalEvidencePacket["afterActionCapture"];
  const confirmationDiagnostic = confirmationDiagnostics();
  let terminalDecisionEvidence: PostRefusalEvidencePacket["terminalDecisionEvidence"];
  let decisionEvidence: PostRefusalEvidencePacket["decisionEvidence"] = {
    policyVersion: "semantic_consent_registration.v2", decision: "unknown", basis: "unverified",
  };
  const storageCollectionDiagnostics: { preAction?: ActionStorageCollectionDiagnostics; postAction?: ActionStorageCollectionDiagnostics } = {};
  let measurementCandidates: MeasurementCookieCandidate[] = [];
  let measurementBaselineAtMs: number | undefined;
  const retainMeasurementCandidates = (rows: MeasurementCookieCandidate[]) => { measurementCandidates = rows; };
  const captureCoverage = { requestsDroppedBeforeAction: 0, requestsDroppedAfterAction: 0 };
  let sourceDocumentChanged = false;
  let sourcePendingAtEnd = 0;
  let trustArcRejectReceipt: TrustArcRejectReceipt | undefined;
  let trustArcReload: ReturnType<typeof observeTrustArcReload> | undefined;
  const finishTrustArcSourceCapture = () => {
    const capture = trustArcSourceCapture?.finish();
    const receipt = trustArcRejectReceipt;
    trustArcRejectReceipt = undefined;
    if (!interactionDiagnostics.navigation.finalUrlAuthorized) return;
    const sources = capture && capture.documentUrl === page?.url() && !sourceDocumentChanged ? capture : undefined;
    if (receipt && interactionDiagnostics.click.outcome === "completed" && actionControlProof?.authorizedTargetSha256) {
      input.onTrustArcResponseCapture?.({
        ...sources, contractVersion: "trustarc_response_capture.v1", scanId: input.scanId,
        documentUrl: receipt.documentUrl, observedUntilEpochMs: sources?.observedUntilEpochMs ?? receipt.readAtEpochMs,
        assets: sources?.assets ?? [],
        rejectReceipt: {
          actionTargetSha256: actionControlProof.authorizedTargetSha256,
          stateSha256: receipt.stateHash, dispatchAtEpochMs: receipt.dispatchAtEpochMs,
          readAtEpochMs: receipt.readAtEpochMs, writes: receipt.writes,
        },
      });
    } else if (sources) input.onTrustArcResponseCapture?.(sources);
  };
  let sourceHookInstalledAtMs: number | undefined;
  const interactionDiagnostics: PostRefusalInteractionDiagnostics = {
    resolver: {
      snapshots: [],
      truncated: false,
    },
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

  const retainedRequests = () => selectRetainedRequests(
    preRegistrationRequests,
    postRegistrationRequests,
  );

  const cancellation = () => {
    if (!effectiveSignal?.aborted) return false;
    cancellationObservedAtMs ??= elapsed(parentScanStartedAtMs);
    return true;
  };

  const finalize = async (fields: {
    resolverFound: boolean;
    resolverReason?: string;
    registration: PostRefusalRegistration;
    preActionCapturedAtMs?: number;
    postActionCapturedAtMs?: number;
    preActionStorage?: PostRefusalStorageItem[];
    postActionStorage?: PostRefusalStorageItem[];
    writesAfterRefusal?: PostRefusalStorageWrite[];
    mainDocumentWriteCoverage?: import("@certscore/contracts").ActionMainDocumentWriteCoverage;
    nonEssentialItemsPersistingAfterRefusal?: PostRefusalStorageItem[];
    requests?: PostRefusalNetworkRequest[];
    postRefusalNonEssentialRequests?: PostRefusalNetworkRequest[];
    postRefusalTcfState?: PostRefusalTcfState;
    observations?: PostRefusalObservation[];
  }): Promise<PostRefusalEvidencePacket> => {
    if (terminalDecisionEvidence?.trustArcReloadReadback && (baseSignal?.aborted || !trustArcReload?.stillBound() ||
        fields.registration.status !== "confirmed" || captureCoverage.requestsDroppedAfterAction !== 0)) {
      terminalDecisionEvidence = undefined;
      confirmationDiagnostic.terminal("discarded");
    }
    cancellation();
    finishTrustArcSourceCapture();
    const cookieScriptReloadPersistence = interactionDiagnostics.click.outcome === "completed" &&
      fields.registration.actionDispatchedAtMs !== undefined ? await cookieScriptReload?.finish() : undefined;
    const completedAtMs = Date.now();
    if (fields.registration.actionDispatchedAtMs !== undefined && interactionDiagnostics.navigation.finalUrlAuthorized && interactionDiagnostics.navigation.documentCommitted) {
      interactionDiagnostics.postClickNavigation = receiptCapture?.navigationEvidence(interactionDiagnostics.click.outcome, actionControlProof?.authorizedTargetSha256, completedAtMs);
    }
    const consentReceiptCapture=receiptCapture?.finish(selectedRecipe?.controlFrameUrl?undefined:{
      targetSha256:actionControlProof?.authorizedTargetSha256,frameIdentitySha256:actionControlProof?.frameIdentitySha256,
      clickOutcome:interactionDiagnostics.click.outcome},completedAtMs);
    // Freeze synchronous diagnostic receipts at the packet's own boundary;
    // a second wall-clock read could fall outside it after a clock correction.
    const originDomStorageObservation = originDomStorageCapture?.finish(completedAtMs);
    if (budgetController.signal.aborted && !limitations.includes("observer_result_budget_exhausted")) {
      limitations.push("observer_result_budget_exhausted");
    }
    const confirmedRefusal = fields.registration.status === "confirmed" &&
      fields.registration.refusalExercised &&
      fields.registration.refusalRegisteredAtMs !== undefined;
    const resolverRecipe = selectedRecipe ?? (actionRecipes.length === 1 ? actionRecipes[0] : undefined);
    const resolverMethod = resolverRecipe?.resolverMethod ?? candidateSetResolverMethod(actionRecipes);
    const retainedTargetUrl = sanitizeUrl(observationTargetUrl);
    const retainedNormalizedUrl = sanitizeUrl(normalizedUrl);
    if (captureCoverage.requestsDroppedAfterAction > 0) limitations.push("post_action_network_capture_truncated");
    captureCoverage.requestsDroppedBeforeAction += Math.max(0, preRegistrationRequests.length + postRegistrationRequests.length - retainedRequests().length);
    const packet = postRefusalEvidencePacketSchema.parse({
      ...finishOptionalRuntimeGraph(graphCapture, "post_reject", confirmedRefusal ? undefined : "action_not_confirmed"),
      artifactVersion: "certscore.post_refusal_evidence.v2",
      ...(afterActionCapture ? { afterActionCapture } : {}),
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
          semanticDecisionConfirmed: decisionEvidence?.basis === "verified_state" && decisionEvidence.decision === "denied" && interactionDiagnostics.click.outcome === "completed",
          retention: postActionRetention.summary(), pendingCount: sourcePendingAtEnd, retainedRequestIds: postRegistrationRequests.map(row => row.requestId),
          rows: (fields.requests ?? []).filter(row => postRegistrationRequests.some(source => source.requestId === row.requestId)),
        })
      } : {}),
      ...(consentReceiptCapture?{consentReceiptCapture}:{}),
      ...(cookieScriptReloadPersistence ? { cookieScriptReloadPersistence } : {}),
      confirmationDiagnostics: confirmationDiagnostic.retained(),
      ...(passiveCmpCapture ? {passiveCmpDiagnostics:passiveCmpCapture.finish(completedAtMs)} : {}),
      artifactOnly: true,
      productionProjectable: productionProjectable && confirmedRefusal && Boolean(actionControlProof) && captureCoverage.requestsDroppedAfterAction === 0,
      scanId: input.scanId,
      ...(input.parentScanId ? { parentScanId: input.parentScanId } : {}),
      ...(authorizedExactTargetUrl
        ? { exactTargetSha256: hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) }
        : {}),
      targetUrl: retainedTargetUrl,
      normalizedUrl: retainedNormalizedUrl,
      observationBranch: "reject_only",
      phase: "post_action",
      consentAction: "reject",
      ...(actionControlProof ? { actionControlProof } : {}),
      startedAt: new Date(branchStartedAtMs).toISOString(),
      completedAt: new Date(completedAtMs).toISOString(),
      resolver: {
        found: fields.resolverFound,
        method: resolverMethod,
        confidence: fields.resolverFound ? 1 : 0,
        recipeId: resolverRecipe?.recipeId ?? recipeSetId,
        ...(resolverRecipe?.cmpId ? { cmpId: resolverRecipe.cmpId } : {}),
        ...(fields.resolverReason ? { reason: fields.resolverReason } : {}),
      },
      refusalRegistration: fields.registration,
      observationWindowMs,
      timing: {
        ...timing,
        totalMs: Math.max(0, completedAtMs - branchStartedAtMs),
        readyAtMs: elapsed(parentScanStartedAtMs, completedAtMs),
      },
      network: {
        requests: fields.requests ?? [],
        postRefusalNonEssentialRequests: fields.postRefusalNonEssentialRequests ?? [],
        activeRequestIdsAtRefusalRegistration: activeRequestIdsAtRegistration,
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
        writesAfterRefusal: fields.writesAfterRefusal ?? [],
        nonEssentialItemsPersistingAfterRefusal: fields.nonEssentialItemsPersistingAfterRefusal ?? [],
      },
      ...(fields.postRefusalTcfState
        ? { tcf: { postRefusalState: fields.postRefusalTcfState } }
        : {}),
      interactionDiagnostics,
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
    if (firstLayerProof && packet.interactionDiagnostics?.click.outcome === "completed" &&
        packet.timing.observationExitReason === "window_elapsed" &&
        packet.timing.observationMs >= observationWindowMs && !effectiveSignal.aborted) {
      input.onExactRejectPacketSealed?.(packet);
    }
    if (input.outDir) {
      await mkdir(input.outDir, { recursive: true });
      await writeFile(
        path.join(input.outDir, "PostRefusalEvidencePacket.json"),
        `${JSON.stringify(packet, null, 2)}\n`,
        "utf8",
      );
    }
    return packet;
  };

  try {
    if (dispatchDelayMs > 0) {
      await waitForDelay(dispatchDelayMs, effectiveSignal).catch(() => undefined);
    }
    if (cancellation()) {
      return await finalize({
        resolverFound: false,
        resolverReason: "abort_requested_before_navigation",
        registration: unconfirmedRegistration("aborted", "abort_requested_before_navigation"),
      });
    }

    if (!browser) {
      const launch = chromiumLaunchOptions({
        headless: input.browserMode !== "headed",
      });
      if (input.crossPageRejectJourney) launch.args = [
        ...(launch.args ?? []), "--disable-background-networking",
        ...(!productionCrossPage ? ["--no-proxy-server"] : []),
        ...(input.crossPageRejectJourney.isolateLoopbackIframe ? ["--site-per-process"] : []),
        ...(input.crossPageRejectJourney.isolateLoopbackIframe && input.interactionAuthorization.kind === "loopback"
          ? ["--host-resolver-rules=MAP localhost 127.0.0.1"] : []),
      ];
      browser = await operation(() => chromium.launch(launch), value => value.close());
      ownsBrowser = true;
    }
    const blankSetupStartedAtMs = prepared ? Date.now() : 0;
    const needsPublicNetworkGuard = input.interactionAuthorization.kind === "scan_target_resolution" || !!input.crawlPageExactUrl;
    let prematureRequest = false;
    const holdBlank = async (route: Route) => {
      prematureRequest = true;
      await route.abort();
    };
    if (input.preparedActionPage) {
      if (prepared) throw new Error("Reject worker received two browser preparation paths.");
      ({ context, page } = takePreparedConsentActionPage(input.preparedActionPage, needsPublicNetworkGuard, "reject"));
    } else {
      context = await operation(() => browser!.newContext({ ...browserContextConfiguration, ignoreHTTPSErrors: false,
        ...(input.crossPageRejectJourney || input.localOneTrustRejectScanId ? { serviceWorkers: "block" as const } : {}),
      }), value => value.close());
      await operation(() => installWebBotAuthRoute(context!));
      if (ownedCrossPageCanary) {
        await operation(() => installPublicNetworkGuardRoute(context!, {
          env: { CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" }, signal: effectiveSignal,
        }));
      } else if (needsPublicNetworkGuard) await operation(() => installPublicNetworkGuardRoute(context!));
      if (prepared) await operation(() => context!.route("**/*", holdBlank));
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
    receiptCapture = installConsentReceiptCapture(page,{scanId:input.scanId,action:'reject',clockOriginAtEpochMs:parentScanStartedAtMs,signal:effectiveSignal});
    oneTrustSdkCapture = installOneTrustSdkSourceCapture(page);
    if (!deferredProof) await installBorlabsDeferredDialogReveal(page, observationTargetUrl);
    const preparedStorageSession = input.preparedActionPage?.rejectStorageSession;
    originDomStorageCapture = await installActionDomStorageCapture(
      page, observationTargetUrl, preparedStorageSession ? () => preparedStorageSession : undefined, {
      onSession: session => {
        oneTrustSdkCapture?.bindNativeSession(session, {
          deadlineAtEpochMs: resultBudgetDeadlineAtMs, signal: effectiveSignal,
        });
        if (input.onTrustArcResponseCapture) trustArcSourceCapture = installTrustArcSourceCapture(session, {
          requestedUrl: input.url, scanId: input.scanId, signal: effectiveSignal, resultDeadlineAtMs: resultBudgetDeadlineAtMs,
        });
      },
    });
    if (input.runtimeGraph) graphCapture = await installRuntimeGraphCapture(page, {
      ...input.runtimeGraph, captureId: input.scanId, scenario: "post_reject", startedAt: new Date(parentScanStartedAtMs).toISOString(),
    });
    if (input.preparedActionPage?.rejectDiscovery) {
      actionDiscovery = input.preparedActionPage.rejectDiscovery;
    } else {
      actionDiscovery = await installConsentActionDiscovery(page);
      await installPostRefusalStorageWriteProbe(page);
    }

    });

    if (input.fulfillThirdPartyRequestsLocally) {
      const loopbackHostname = new URL(observationTargetUrl).hostname;
      await page.route("**/*", async (route) => {
        const requestUrl = new URL(route.request().url());
        if (requestUrl.hostname !== loopbackHostname) {
          if (requestUrl.pathname === "/post-refusal-cookie") {
            await route.fulfill({
              status: 204,
              headers: {
                "Access-Control-Allow-Origin": "*",
                "Cache-Control": "no-store",
                "Set-Cookie": "_ga=GA1.1.THIRD_PARTY_POST_REFUSAL; Path=/; SameSite=None; Secure; HttpOnly",
              },
              body: "",
            });
          } else {
            await route.fulfill({
              status: 204,
              contentType: "text/plain",
              ...(requestUrl.searchParams.get("en") === "inflight_redirect"
                ? {
                    headers: {
                      "Access-Control-Allow-Origin": "*",
                      "Cache-Control": "no-store",
                      "Set-Cookie": "_ga=GA1.1.INFLIGHT_REDIRECT; Path=/; SameSite=None; Secure; HttpOnly",
                    },
                  }
                : {}),
              body: "",
            });
          }
          return;
        }
        await route.continue();
      });
    }

    const measurementBudget = measurementInspectionBudget({distinctRecipients:true});
    const responseCookieBudget = measurementInspectionBudget();
    let mainNavigationRequestCount = 0;
    let latestMainNavigationUrl: string | undefined;
    page.on("framenavigated", frame => { if (actionDispatched && frame === page?.mainFrame()) sourceDocumentChanged = true; });
    page.on("request", (request) => {
      if (networkObservationClosed || timing.observationEndedAtMs !== undefined) return;
      if (request.isNavigationRequest() && request.frame() === page?.mainFrame()) {
        mainNavigationRequestCount += 1;
        latestMainNavigationUrl = request.url();
      }
      const startedAtEpochMs = request.timing().startTime > 0 ? request.timing().startTime : Date.now();
      const redirectedFromRequest = request.redirectedFrom();
      const redirectedFromStartedAtEpochMs = redirectedFromRequest
        ? requestStartedAtEpochMs.get(redirectedFromRequest)
        : undefined;
      const inheritedInFlightAtRegistration = Boolean(redirectedFromRequest) && (
        requestInheritedInFlightAtRegistration.get(redirectedFromRequest!) === true ||
        (
          refusalRegisteredAtEpochMs !== undefined &&
          redirectedFromStartedAtEpochMs !== undefined &&
          redirectedFromStartedAtEpochMs <= refusalRegisteredAtEpochMs
        )
      );
      requestStartedAtEpochMs.set(request, Math.min(startedAtEpochMs, redirectedFromStartedAtEpochMs ?? startedAtEpochMs));
      requestInheritedInFlightAtRegistration.set(request, inheritedInFlightAtRegistration);
      const afterRegistration = actionDispatched;
      const bucket = afterRegistration ? postRegistrationRequests : preRegistrationRequests;
      if (!actionDispatched && bucket.length >= MAX_REQUESTS) {
        captureCoverage.requestsDroppedBeforeAction += 1;
        return;
      }
      const requestId = `post_refusal_request_${++nextRequestNumber}`;
      const redirectedFromId = redirectedFromRequest
        ? requestIds.get(redirectedFromRequest)
        : undefined;
      const redirectedFrom = redirectedFromId
        ? [...preRegistrationRequests, ...postRegistrationRequests].find((entry) =>
            entry.requestId === redirectedFromId
          )
        : undefined;
      const captured: CapturedRequest = {
        request, requestId, startedAtEpochMs,
        rootStartedAtEpochMs: requestStartedAtEpochMs.get(request),
        inFlightAtRefusalRegistration: inheritedInFlightAtRegistration ||
          redirectedFrom?.inFlightAtRefusalRegistration === true,
      };
      if (actionDispatched) {
        const wasFull = bucket.length >= MAX_POST_REGISTRATION_REQUESTS;
        const selection = postActionRetention.offer(captured);
        if (wasFull) captureCoverage.requestsDroppedAfterAction += 1;
        if (selection.evicted) activeRequestIds.delete(selection.evicted.requestId);
        if (!selection.retained) return;
      } else bucket.push(captured);
      const caRecipient=actionDispatched?californiaProofRecipient(request.url(),request.method()):null;
      if (request.method() !== "OPTIONS" && measurementBudget.available(actionDispatched,caRecipient?.entityId)) {
        try {
          const {body,hasBody} = readPostRefusalRequestBody(request);
          const observation = { url: request.url(), method: request.method(), requestId,
            timestampMs: elapsed(parentScanStartedAtMs, startedAtEpochMs),
            hashIdentifier: hashValue,
            storedIdentifiers: !actionDispatched || measurementBaselineAtMs === undefined ? [] : measurementCandidates.map(row => ({ ...row, capturedAtMs: measurementBaselineAtMs! })), body: body && body.length > 32768 ? body.slice(0, 32769) : body };
          const measurementInput=body!==undefined||!hasBody?{...observation,body:observation.body??null}:undefined;
          captured.measurementEvidence = measurementInput?inspectMeasurementRequest(measurementInput):undefined;
          const caInput={url:observation.url,method:observation.method,requestId,startedAtMs:observation.timestampMs,
            hasBody,body:observation.body};
          if(caRecipient)captured.californiaCollection=captureCaliforniaRejectRequest(caInput)??undefined;
          if (captured.measurementEvidence || captured.californiaCollection) {
            measurementBudget.retained(actionDispatched,caRecipient?.entityId);
            // Observe already-issued request metadata inside the existing window.
            // Pending/failed header reads stay unknown; never await them at publication.
            void request.allHeaders().then(headers => {
              if (networkObservationClosed || timing.observationEndedAtMs !== undefined || effectiveSignal?.aborted) return;
              captured.measurementEvidence = measurementInput?inspectMeasurementRequest({ ...measurementInput, headers }):undefined;
              if(caRecipient)captured.californiaCollection=captureCaliforniaRejectRequest({...caInput,headers,httpStatus:captured.httpStatus})??undefined;
            }).catch(() => undefined);
          }
        } catch { /* Opaque requests retain ordinary facts and no measurement exemption. */ }
      }
      requestIds.set(request, requestId);
      activeRequestIds.add(requestId);
    });
    const markCompleted = (request: Request) => {
      const requestId = requestIds.get(request);
      if (!requestId) return;
      activeRequestIds.delete(requestId);
      const captured = [...preRegistrationRequests, ...postRegistrationRequests]
        .find((entry) => entry.requestId === requestId);
      if (captured) captured.completedAtEpochMs = Date.now();
    };
    page.on("requestfinished", markCompleted);
    page.on("requestfailed", markCompleted);
    page.on("response", (response) => {
      const requestId = requestIds.get(response.request());
      if (!requestId) return;
      const captured = [...preRegistrationRequests, ...postRegistrationRequests]
        .find((entry) => entry.requestId === requestId);
      if (!captured) return;
      if (networkObservationClosed || timing.observationEndedAtMs !== undefined || effectiveSignal?.aborted) return;
      captured.httpStatus=response.status();
      const observedAtMs = elapsed(parentScanStartedAtMs);
      const afterClick = actionDispatched;
      const capture = response.headersArray().then((headers) => {
        if (networkObservationClosed || timing.observationEndedAtMs !== undefined || effectiveSignal?.aborted) return;
        captured.responseCookieNamesSet = responseCookieNamesFromHeaders(headers);
        const writes: NonNullable<CapturedRequest["responseCookieWrites"]> = [];
        for (const header of headers.filter(row => row.name.toLowerCase() === "set-cookie").slice(0,24)) {
          if (!responseCookieBudget.available(afterClick)) break;
          const write = captureExactCookieWrite({assignment:header.value,url:response.url(),observedAtMs,source:"response_set_cookie"});
          if (write) { responseCookieBudget.retained(afterClick); writes.push(write); }
        }
        if (writes.length) captured.responseCookieWrites = writes;
      }).catch(() => undefined);
      pendingResponseHeaderCaptures.add(capture);
      void capture.finally(() => pendingResponseHeaderCaptures.delete(capture));
    });

    if (prepared) {
      const blankReadyAtMs = Date.now();
      const proof = await operation(() => prepared.waitForProof());
      const blank = () => !prematureRequest && page!.url() === "about:blank" &&
        page!.frames().length === 1 && context!.pages().length === 1;
      if (!blank() || !rejectFirstLayerProofMatches(
        proof, authorizationScanId, input.url, prepared.parentDispatchSha256, Date.now(),
      )) {
        throw new Error("reject_blank_setup_or_proof_unverified");
      }
      await operation(() => context!.unroute("**/*", holdBlank));
      const proofCheckedAtMs = Date.now();
      if (!blank() || proof.expiresAtMs <= proofCheckedAtMs) {
        throw new Error("reject_blank_setup_or_proof_unverified");
      }
      firstLayerProof = proof;
      if (preClickTiming) preClickTiming.proofAcceptedAtMs = proofCheckedAtMs;
      console.info(JSON.stringify({event:"reject_blank_setup_timing.v1",scanId:authorizationScanId,
        blankSetupStartedAtMs,blankReadyAtMs,proofCheckedAtMs}));
    }

    if (input.crossPageRejectJourney && !await input.crossPageRejectJourney.beforeRejectNavigation(context, page, effectiveSignal)) {
      return finalize({ resolverFound: false, resolverReason: "cross_page_reject_baseline_or_link_unavailable",
        registration: unconfirmedRegistration("not_attempted", "cross_page_reject_baseline_or_link_unavailable") });
    }
    const navigationStartedAtMs = Date.now();
    let navigationResponse: import("playwright").Response | null = null;
    if (preClickTiming) preClickTiming.navigationStartedAtMs = navigationStartedAtMs;
    try {
      const navigationTimeoutMs = remainingResultBudgetMs(input.crossPageRejectJourney?.navigationTimeoutMs ?? 15_000);
      if (navigationTimeoutMs <= 0 || effectiveSignal?.aborted) throw effectiveSignal?.reason ?? new Error("Navigation budget exhausted.");
      navigationResponse = await page.goto(observationTargetUrl, { waitUntil: "commit", timeout: navigationTimeoutMs });
      if (input.crossPageRejectJourney && (!navigationResponse?.ok() || navigationResponse.url() !== input.url ||
        navigationResponse.fromServiceWorker() || navigationResponse.request().redirectedFrom())) {
        return finalize({ resolverFound: false, resolverReason: "cross_page_reject_document_unverified",
          registration: unconfirmedRegistration("not_attempted", "cross_page_reject_document_unverified") });
      }
      if (input.crossPageRejectJourney && !await input.crossPageRejectJourney.beforeRejectAction(page, effectiveSignal)) {
        return finalize({ resolverFound: false, resolverReason: "cross_page_reject_preflight_stopped",
          registration: unconfirmedRegistration("not_attempted", "cross_page_reject_preflight_stopped") });
      }
      const redirectResolution = interactionDiagnostics.navigation.redirectResolution;
      interactionDiagnostics.navigation = {
        outcome: "completed",
        documentCommitted: true,
        finalUrlAuthorized: false,
        ...(redirectResolution ? { redirectResolution } : {}),
      };
    } catch (error) {
      if (cancellation()) return await finalize({
        resolverFound: false, resolverReason: "observer_cancelled_before_action",
        registration: unconfirmedRegistration("aborted", "observer_cancelled_before_action"),
      });
      const failureClass = classifyNavigationFailure(error);
      const recovery = await inspectRecoverableCommittedDocument(
        page,
        effectiveInteractionAuthorization,
        failureClass,
        authorizationScanId,
      );
      const redirectResolution = interactionDiagnostics.navigation.redirectResolution;
      interactionDiagnostics.navigation = {
        outcome: recovery.recovered ? "recovered_after_error" : "failed",
        failureClass,
        documentCommitted: recovery.documentCommitted,
        finalUrlAuthorized: recovery.finalUrlAuthorized,
        ...(recovery.recovered ? { recoveryMethod: "committed_document" as const } : {}),
        ...(redirectResolution ? { redirectResolution } : {}),
      };
      if (!recovery.recovered) {
        if (
          !input.crossPageRejectJourney && !effectiveSignal?.aborted && remainingResultBudgetMs(1_000) > 0 &&
          ownsBrowser &&
          input.browserMode !== "headed" &&
          shouldRetryNavigationWithHeaded(error)
        ) {
          const firstNavigationMs = Math.max(0, Date.now() - navigationStartedAtMs);
          await context.close().catch(() => undefined);
          await browser.close().catch(() => undefined);
          context = undefined;
          browser = undefined;
          ownsBrowser = false;
          const {
            browser: _ignoredBrowser,
            preparedActionPage: _ignoredPreparedPage,
            outDir: _ignoredOutDir,
            onExactRejectPacketSealed: _ignoredEarlyArchive,
            ...retryInput
          } = input;
          const headedPacket = await runPostRefusalObserver({
            ...retryInput,
            signal: effectiveSignal,
            resultBudgetMs: remainingResultBudgetMs(resultBudgetMs),
            browserMode: "headed",
            dispatchDelayMs: 0,
          }).catch(() => undefined);
          if (!headedPacket) {
            limitations.push(`headed_local_navigation_retry_failed:${failureClass}`);
          } else {
            const headedNavigation = headedPacket.interactionDiagnostics?.navigation;
            const headedSucceeded = headedNavigation?.outcome !== "failed" &&
              headedNavigation?.documentCommitted === true &&
              headedNavigation.finalUrlAuthorized === true;
            const completedAtMs = Date.parse(headedPacket.completedAt);
            const retryLimitation = `headed_local_navigation_retry_after:${failureClass}`;
            const packet = postRefusalEvidencePacketSchema.parse({
              ...headedPacket,
              startedAt: new Date(branchStartedAtMs).toISOString(),
              timing: {
                ...headedPacket.timing,
                dispatchDelayMs,
                navigationMs: firstNavigationMs + headedPacket.timing.navigationMs,
                totalMs: Math.max(0, completedAtMs - branchStartedAtMs),
                readyAtMs: elapsed(parentScanStartedAtMs, completedAtMs),
              },
              interactionDiagnostics: {
                navigation: headedSucceeded
                  ? {
                      outcome: "recovered_after_error",
                      failureClass,
                      recoveryMethod: "headed_local_retry",
                      documentCommitted: true,
                      finalUrlAuthorized: true,
                      ...(headedNavigation?.redirectResolution
                        ? { redirectResolution: headedNavigation.redirectResolution }
                        : {}),
                    }
                  : headedNavigation ?? interactionDiagnostics.navigation,
                click: headedPacket.interactionDiagnostics?.click ?? interactionDiagnostics.click,
                ...(headedSucceeded && headedPacket.interactionDiagnostics?.postClickNavigation
                  ? { postClickNavigation: headedPacket.interactionDiagnostics.postClickNavigation } : {}),
              },
              limitations: [...headedPacket.limitations, retryLimitation].slice(0, 24),
            });
            if (input.outDir) {
              await mkdir(input.outDir, { recursive: true });
              await writeFile(
                path.join(input.outDir, "PostRefusalEvidencePacket.json"),
                `${JSON.stringify(packet, null, 2)}\n`,
                "utf8",
              );
            }
            return packet;
          }
        }
        limitations.push(`target_navigation_failed:${failureClass}`);
        timing.navigationMs = Math.max(0, Date.now() - navigationStartedAtMs);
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

    // Wait for the sealed passive proof before resolving or acting on a choice.
    if (deferredProof) {
      const proof = await operation(() => deferredProof.take(effectiveSignal));
      if (!rejectFirstLayerProofMatches(proof, authorizationScanId, input.url, deferredProof.parentDispatchSha256, Date.now())) {
        throw new Error("reject_first_layer_proof_missing_invalid_or_expired");
      }
      firstLayerProof = proof;
      // Early navigation is already bounded by the outer worker signal.
      if (resultBudgetMs > 0) {
        resultBudgetDeadlineAtMs = Date.now() + resultBudgetMs;
        budgetTimer = scheduleResultBudget();
      }
    }
    if (input.interactionAuthorization.kind === "scan_target_resolution") {
      const passiveResolutionStartedAtMs = navigationStartedAtMs;
      const expectedLanding = expectedMoodMediaLanding(input.url, firstLayerProof?.exactSelector, firstLayerProof?.binding.documentSha256);
      const redirectCount = Math.max(0, mainNavigationRequestCount - 1);
      const exactServerCommit = committedConsentServerRedirect({
        page, response: navigationResponse, requestedUrl: input.url, redirectCount, signal: effectiveSignal,
        documentSha256: firstLayerProof?.exactSelector ? firstLayerProof.binding.documentSha256 : undefined,
      });
      const workerDiscovery = !firstLayerProof && Boolean(input.onWorkerDiscoveredClick);
      const settled = exactServerCommit || await waitForPassiveRedirectSettle(
        page,
        input.interactionAuthorization.resolutionTimeoutMs,
        effectiveSignal,
        expectedLanding,
        workerDiscovery ? () => mainNavigationRequestCount > 1 && latestMainNavigationUrl !== input.url
          ? latestMainNavigationUrl : undefined : undefined,
      );
      const resolution = settled && (!expectedLanding || page.url() === expectedLanding)
        ? await bindPostRefusalBrowserResolvedExactTarget({
            durationMs: Date.now() - passiveResolutionStartedAtMs,
            finalUrl: page.url(),
            redirectCount: Math.max(0, mainNavigationRequestCount - 1),
            requestedUrl: input.url,
          }, input.interactionAuthorization, authorizationScanId)
        : {
            durationMs: Math.max(0, Date.now() - passiveResolutionStartedAtMs),
            failureReason: "resolution_timeout" as const,
            redirectCount: Math.max(0, mainNavigationRequestCount - 1),
            requestedTargetSha256: hashValue(input.url),
            status: "failed" as const,
          };
      interactionDiagnostics.navigation.redirectResolution = resolution.status === "resolved"
        ? {
            durationMs: resolution.durationMs,
            finalExactTargetSha256: resolution.finalExactTargetSha256,
            redirectCount: resolution.redirectCount,
            requestedTargetSha256: resolution.requestedTargetSha256,
            status: "resolved",
          }
        : {
            durationMs: resolution.durationMs,
            failureReason: resolution.failureReason,
            redirectCount: resolution.redirectCount,
            requestedTargetSha256: resolution.requestedTargetSha256,
            status: "failed",
          };
      if (resolution.status === "failed") {
        limitations.push(`target_redirect_resolution_failed:${resolution.failureReason}`);
        return await finalize({
          resolverFound: false,
          resolverReason: "target_redirect_resolution_failed",
          registration: unconfirmedRegistration("not_attempted", "target_redirect_resolution_failed"),
          requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
        });
      }
      effectiveInteractionAuthorization = resolution.authorization;
      observationTargetUrl = resolution.targetUrl;
      authorizedExactTargetUrl = resolution.targetUrl;
      limitations.push(`redirect_target_resolved_exact:${resolution.redirectCount}`);
    }

    const readActionTarget = () => {
      const liveUrl = page!.url();
      return input.onWorkerDiscoveredClick && effectiveInteractionAuthorization.kind === "resolved_scan_target"
        ? reviewedWorkerDiscoveredTarget(liveUrl) : liveUrl;
    };
    const finalTargetAuthorization = authorizePostRefusalTarget(
      readActionTarget(),
      effectiveInteractionAuthorization,
      authorizationScanId,
    );
    if (!finalTargetAuthorization.authorized) {
      interactionDiagnostics.navigation.finalUrlAuthorized = false;
      limitations.push(`redirect_target_authorization_failed:${finalTargetAuthorization.reason}`);
      return await finalize({
        resolverFound: false,
        resolverReason: "redirect_target_not_authorized",
        registration: unconfirmedRegistration("not_attempted", "redirect_target_not_authorized"),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }
    interactionDiagnostics.navigation.documentCommitted = true;
    interactionDiagnostics.navigation.finalUrlAuthorized = true;
    if (authorizedExactTargetUrl && (deferredProof || normalizeTargetUrl(input.url) !== authorizedExactTargetUrl) && !effectiveSignal?.aborted) {
      // Start the passive reveal alongside resolution. The page-side exact URL
      // check prevents a subsequent navigation from inheriting this setup.
      void armResolvedBorlabsDeferredDialogReveal(page, authorizedExactTargetUrl);
    }


    if (cancellation()) {
      return await finalize({
        resolverFound: false,
        resolverReason: "abort_requested_after_navigation",
        registration: unconfirmedRegistration("aborted", "abort_requested_after_navigation"),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }

    const resolverStartedAtMs = Date.now();
    if (preClickTiming) preClickTiming.resolverStartedAtMs = resolverStartedAtMs;
    let resolverSnapshotAttempt = 0;
    let previousResolverSnapshotSignature: string | undefined;
    const recordResolverSnapshot: ResolverDiagnosticReporter = (snapshot) => {
      const resolverDiagnostics = interactionDiagnostics.resolver;
      if (!resolverDiagnostics) return;
      const signature = JSON.stringify(snapshot);
      if (signature === previousResolverSnapshotSignature) return;
      previousResolverSnapshotSignature = signature;
      resolverSnapshotAttempt += 1;
      appendResolverDiagnostic(resolverDiagnostics, snapshot, resolverSnapshotAttempt, Date.now() - resolverStartedAtMs);
    };
    const adaptiveExtensionMs = actionSearchTimeoutMs > 8_000
      ? Math.min(2_000, actionSearchTimeoutMs - 8_000)
      : 0;
    const initialActionSearchTimeoutMs = actionSearchTimeoutMs - adaptiveExtensionMs;
    const passiveProof = firstLayerProof;
    const drupalNoThanks = passiveProof?.binding.drupalNoThanks;
    const exactOneTrust = passiveProof?.exactSelector === "#onetrust-reject-all-handler" && authorizedExactTargetUrl &&
      passiveProof.binding.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) &&
      rejectFirstLayerProofMatches(passiveProof, input.parentScanId ?? input.scanId, input.url,
        passiveProof.binding.parentDispatchSha256, resolverStartedAtMs)
      ? actionRecipes.find(recipe => recipe.cmpId === "OneTrust" && isRegisteredLoadingConsentRecipe(recipe, "reject"))
      : undefined;
    const controlProofDeadlineAtMs = passiveProof && (drupalNoThanks || exactOneTrust)
      ? Math.min(passiveProof.expiresAtMs, resultBudgetDeadlineAtMs ?? Infinity) : resultBudgetDeadlineAtMs;
    const initialSearchDeadline = Math.min(resolverStartedAtMs + initialActionSearchTimeoutMs,
      exactOneTrust ? controlProofDeadlineAtMs ?? Infinity : Infinity);
    const drupalScope = DRUPAL_NO_THANKS_REJECT_CONTROL;
    const drupalRecipe = drupalNoThanks && authorizedExactTargetUrl &&
      passiveProof.binding.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) &&
      rejectFirstLayerProofMatches(passiveProof, input.parentScanId ?? input.scanId, input.url,
        passiveProof.binding.parentDispatchSha256, resolverStartedAtMs)
      ? actionRecipes.find(recipe => recipe.recipeId === drupalScope.recipeId && recipe.cmpId === drupalScope.cmpId) : undefined;
    const retainedNativeSelector = passiveProof && !passiveProof.binding.labelSource && authorizedExactTargetUrl &&
      passiveProof.binding.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl))
      ? { selector: passiveProof.exactSelector, labelSha256: passiveProof.binding.labelSha256, expiresAtMs: passiveProof.expiresAtMs }
      : undefined;
    const exactCookieInformation = passiveProof?.exactSelector === "#declineButton" && authorizedExactTargetUrl &&
      passiveProof.binding.documentSha256 === hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) &&
      rejectFirstLayerProofMatches(passiveProof, input.parentScanId ?? input.scanId, input.url,
        passiveProof.binding.parentDispatchSha256, resolverStartedAtMs)
      ? actionRecipes.find(recipe => recipe.cmpId === "Cookie Information" && isRegisteredLoadingConsentRecipe(recipe, "reject"))
      : undefined;
    let readyExactCookieInformationControl: Locator | undefined;
    const probeExactCookieInformation = async (sliceMs: number, signal: AbortSignal, waitForVisible = false) => {
      if (!exactCookieInformation || !passiveProof) return undefined;
      const deadline = Math.min(Date.now() + sliceMs, initialSearchDeadline, passiveProof.expiresAtMs,
        resultBudgetDeadlineAtMs ?? Infinity);
      const verified = await probeCookieInformationReject(page!, exactCookieInformation, deadline, signal, waitForVisible);
      if (verified) readyExactCookieInformationControl = verified.control;
      return verified;
    };
    const focusedResolution = initialActionSearchTimeoutMs > 0 && exactCookieInformation
      ? await probeExactCookieInformation(250, effectiveSignal, true) : undefined;
    const resolveExactOneTrust = async (recipe: PostRefusalActionRecipe): Promise<DeterministicRecipeResolution> => {
      const remaining = initialSearchDeadline - Date.now();
      if (remaining <= 0) return {status:"not_found"};
      const deadlineSignal = AbortSignal.any([effectiveSignal, AbortSignal.timeout(remaining)]);
      return readWithinActionBoundary(() => waitForDeterministicRecipe(page!, [recipe],
        remaining, deadlineSignal, recordResolverSnapshot, actionDiscovery,
        true, undefined, false, "#onetrust-reject-all-handler"), {status:"not_found"}, initialSearchDeadline, deadlineSignal);
    };
    const readiness = exactOneTrust && initialActionSearchTimeoutMs > 0
      ? {documentReady:true,resolution:await resolveExactOneTrust(exactOneTrust)}
      : drupalNoThanks
      ? {documentReady:true, resolution:drupalRecipe ? await waitForDeterministicRecipe(page,
          [{...drupalRecipe, controlSelector:drupalScope.bannerSelector}],
          initialActionSearchTimeoutMs === 0 ? 0 : Math.max(1, Math.min(initialSearchDeadline, controlProofDeadlineAtMs ?? Infinity) - Date.now()),
          effectiveSignal, recordResolverSnapshot, actionDiscovery) : {status:"not_found" as const}}
      : focusedResolution || initialActionSearchTimeoutMs === 0
      ? {documentReady:true,resolution:focusedResolution}
      : await waitForConsentDocumentOrNamedControl<DeterministicRecipeResolution>({
        page,deadlineAtMs:initialSearchDeadline,signal:effectiveSignal,discovery:actionDiscovery,
        probe:async (sliceMs,probeSignal)=>{
          const active=await resolveActiveRuntimeRecipes(page!,actionRecipes,actionDiscovery);
          if(active.length!==1 || !isRegisteredLoadingConsentRecipe(active[0]!,"reject"))return undefined;
          const candidate=await waitForDeterministicRecipe(page!,active,sliceMs,probeSignal,recordResolverSnapshot,actionDiscovery,true);
          return candidate.status==="found" && !candidate.recipe.controlFrameUrl ? candidate : undefined;
        },
      });
    const documentReady=readiness.documentReady;
    const searchEnded=effectiveSignal?.aborted || (initialActionSearchTimeoutMs>0 && Date.now()>=initialSearchDeadline);
    if ((!documentReady || searchEnded) && !readiness.resolution) recordResolverSnapshot(emptyResolverSnapshot("named_recipe", documentReady ? "binding_budget_exhausted" : "document_loading"));
    const searchRemaining = () => initialActionSearchTimeoutMs === 0 ? 0 : Math.max(1, initialSearchDeadline - Date.now());
    let resolution: DeterministicRecipeResolution = readiness.resolution ?? ((!documentReady || searchEnded)
      ? { status: effectiveSignal?.aborted ? "aborted" : "not_found" }
      : input.allowCanonicalRejectDiscovery
      ? await waitForDeterministicOrCanonicalRecipe(
          page,
          actionRecipes,
          searchRemaining(),
          effectiveSignal,
          recordResolverSnapshot,
          actionDiscovery,
          retainedNativeSelector,
        )
      : await waitForDeterministicRecipe(
          page,
          actionRecipes,
          searchRemaining(),
          effectiveSignal,
          recordResolverSnapshot,
          actionDiscovery,
        ));
    if (
      resolution.status === "not_found" &&
      adaptiveExtensionMs > 0 && !drupalNoThanks && !exactOneTrust &&
      await hasCredibleLateConsentSignal({
        context,
        diagnosticGeometry: resolution.diagnosticGeometry,
        page,
        requests: retainedRequests(),
      })
    ) {
      limitations.push(`adaptive_late_control_extension_applied:${adaptiveExtensionMs}`);
      resolution = input.allowCanonicalRejectDiscovery
        ? await waitForDeterministicOrCanonicalRecipe(
            page,
            actionRecipes,
            adaptiveExtensionMs,
            effectiveSignal,
            recordResolverSnapshot,
            actionDiscovery,
            retainedNativeSelector,
          )
        : await waitForDeterministicRecipe(
            page,
            actionRecipes,
            adaptiveExtensionMs,
            effectiveSignal,
            recordResolverSnapshot,
            actionDiscovery,
          );
    }
    const resolverFinishedAtMs = Date.now();
    timing.resolverMs = Math.max(0, resolverFinishedAtMs - resolverStartedAtMs);
    if (preClickTiming) preClickTiming.resolverFinishedAtMs = resolverFinishedAtMs;
    if (resolution.status !== "found" && resolution.status !== "aborted" &&
      actionSearchTimeoutMs > 0 && timing.resolverMs >= actionSearchTimeoutMs) {
      limitations.push(resolution.status === "ambiguous"
        ? "resolver_ambiguity_unresolved_at_deadline" : "resolver_search_budget_exhausted");
    }
    if (resolution.status !== "found") {
      if (resolution.status !== "aborted") {
        const coverage = await diagnoseCmpActionCoverage({
          action: "reject",
          context,
          page,
        }).catch(() => undefined);
        if (coverage && !limitations.includes(coverage.limitation)) {
          limitations.push(coverage.limitation);
        }
      }
      if (input.retainResolverDiagnostics && input.outDir && resolution.diagnosticGeometry) {
        await mkdir(input.outDir, { recursive: true }).then(() => writeFile(
          path.join(input.outDir!, "PostRefusalResolverGeometry.json"),
          `${JSON.stringify(resolution.diagnosticGeometry, null, 2)}\n`,
          "utf8",
        )).catch(() => {
          limitations.push("resolver_geometry_diagnostic_write_failed");
        });
      }
      const resolverReason = resolution.status === "ambiguous"
        ? "multiple_deterministic_reject_controls_found"
        : resolution.status === "aborted"
          ? "abort_requested_during_control_resolution"
          : "deterministic_reject_control_not_found";
      return await finalize({
        resolverFound: false,
        resolverReason,
        registration: unconfirmedRegistration(
          resolution.status === "aborted" ? "aborted" : "not_attempted",
          resolverReason,
        ),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }
    const postResolverTargetAuthorization = authorizePostRefusalTarget(
      readActionTarget(),
      effectiveInteractionAuthorization,
      authorizationScanId,
    );
    if (!postResolverTargetAuthorization.authorized) {
      interactionDiagnostics.navigation.finalUrlAuthorized = false;
      limitations.push(`post_resolver_target_authorization_failed:${postResolverTargetAuthorization.reason}`);
      return await finalize({
        resolverFound: false,
        resolverReason: "redirect_target_not_authorized",
        registration: unconfirmedRegistration("not_attempted", "redirect_target_not_authorized"),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }
    selectedRecipe = resolution.recipe;
    // Preserve the completed uniqueness/target checks and stop an unsupported
    // generic label before baseline/proof work. Named necessary-only recipes
    // keep their separate scope proof and never enter this branch.
    const reviewedCookieChoice = Boolean(input.onWorkerDiscoveredClick) && !firstLayerProof &&
      REVIEWED_COOKIE_REJECT_CONTROLS.some(scope => scope.documentUrl === page?.url() &&
        normalizeControlLabel(scope.label) === selectedRecipe?.controlExpectedNormalizedLabel);
    if (selectedRecipe.recipeId.startsWith("canonical-control:reject:") && !reviewedCookieChoice &&
      selectedRecipe.controlExpectedNormalizedLabel !== undefined &&
      !genericConsentActionLabelSupported(selectedRecipe.controlExpectedNormalizedLabel, "reject")) {
      recordResolverSnapshot({source:"canonical_geometry",state:"label_mismatch",selectorMatchCount:1,visibleCount:1,enabledCount:1,
        labelMatchCount:0,actionableCount:0,controlLabels:[selectedRecipe.controlExpectedNormalizedLabel],cmpIds:selectedRecipe.cmpId?[selectedRecipe.cmpId]:[]});
      limitations.push("label_unverifiable", "resolved_control_label_not_classified");
      return await finalize({resolverFound:false,resolverReason:"label_unverifiable",
        registration:unconfirmedRegistration("not_attempted","resolved_control_label_not_classified"),
        requests:classifyRequests(retainedRequests(),parentScanStartedAtMs)});
    }
    let control = resolution.control;

    let preActionStorage = await captureStorage(context, page, observationTargetUrl, limitations, undefined, (d) => { storageCollectionDiagnostics.preAction = d; }, retainMeasurementCandidates);
    let preActionCapturedAtEpochMs = Date.now();
    if (preClickTiming) preClickTiming.initialStorageAtMs = preActionCapturedAtEpochMs;
    let preActionCapturedAtMs = elapsed(parentScanStartedAtMs, preActionCapturedAtEpochMs);
    measurementBaselineAtMs = preActionCapturedAtMs;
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
    const preActionScope = exactSelectorScope(page, selectedRecipe.controlFrameUrl);
    if (boundControlDispatch && preActionScope.status === "found") sourceFrameBinding.bind(page, preActionScope.scope);
    if (
      preActionScope.status !== "found" ||
      !await preActionRequirementSatisfied(preActionScope.scope, selectedRecipe)
    ) {
      limitations.push("necessary_only_pre_action_requirement_not_satisfied");
      return await finalize({
        resolverFound: true,
        resolverReason: "necessary_only_pre_action_requirement_not_satisfied",
        registration: unconfirmedRegistration(
          "not_attempted",
          "necessary_only_pre_action_requirement_not_satisfied",
        ),
        preActionCapturedAtMs,
        preActionStorage,
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }

    let actionabilityError: unknown;
    let useVerifiedGeometryDispatch = false;
    // One shared trial/recovery allowance also covers an opacity transition
    // discovered by final proof. Do not restart it after the search expires.
    const actionReadinessDeadline = Math.min(Date.now() + (input.allowCanonicalRejectDiscovery ? 3_000 : 2_500),
      (drupalNoThanks || exactOneTrust) ? controlProofDeadlineAtMs ?? Infinity : Infinity);
    try {
      // The bounded exact probe already tested the same scoped control's
      // actionability. The dispatch still rebinds the actual element, checks
      // fresh exact proof and uses a normal, unforced Playwright click.
      const readyExactControl = resolution.retainedNativeControl
        ? await matchRetainedControlBeforeTrial(control, resolution.retainedNativeControl, firstLayerProof?.expiresAtMs, effectiveSignal)
        : undefined;
      if (readyExactControl) control = readyExactControl;
      else if (control !== readyExactCookieInformationControl) {
        await trialRejectControl(page, control, selectedRecipe);
      }
    } catch (error) {
      actionabilityError = error;
    }
    // Reuse the existing 500 ms named + 500 ms canonical + 1 s geometry
    // recovery allowance as one deadline. A transient interceptor must not
    // discard the geometry slice merely because re-resolution found nothing.
    const actionabilityRecoveryDeadline = actionReadinessDeadline;
    const actionabilityRecoveryRemaining = () => remainingResultBudgetMs(Math.max(0, actionabilityRecoveryDeadline - Date.now()));
    const actionabilityReadOptions = (): ConsentControlReadOptions => {
      const scope = exactSelectorScope(page!, selectedRecipe!.controlFrameUrl);
      return { deadlineAtMs: Math.min(actionReadinessDeadline, resultBudgetDeadlineAtMs ?? Infinity),
        signal: effectiveSignal, scope: scope.status === "found" ? scope.scope : undefined };
    };
    if (actionabilityError) {
      let reResolution: DeterministicRecipeResolution = actionabilityRecoveryRemaining() > 0 ? await waitForDeterministicRecipe(
        page,
        [selectedRecipe],
        Math.min(500, actionabilityRecoveryRemaining()),
        effectiveSignal,
        undefined,
        undefined,
        Boolean(exactOneTrust),
        undefined,
        false,
        exactOneTrust ? "#onetrust-reject-all-handler" : undefined,
      ) : { status: "not_found" };
      if (reResolution.status === "not_found" && !drupalNoThanks && !exactOneTrust && input.allowCanonicalRejectDiscovery && actionabilityRecoveryRemaining() > 0) {
        reResolution = await waitForCanonicalRejectControlRecipe(
          page,
          Math.min(500, actionabilityRecoveryRemaining()),
          effectiveSignal,
          [selectedRecipe],
        );
      }
      if (reResolution.status === "found") {
        selectedRecipe = reResolution.recipe;
        control = reResolution.control;
        interactionDiagnostics.click.reResolvedBeforeDispatch = true;
        try {
          if (selectedRecipe.accessibleControl?.kind === "closed_shadow_accessible_control") {
            await trialRejectControl(page, control, selectedRecipe);
            actionabilityError = undefined;
          } else {
            const actionability = await waitForLocatorVerifiedGeometry(control, Math.min(1_000, actionabilityRecoveryRemaining()), effectiveSignal, actionabilityReadOptions().scope);
            if (!actionability) throw new Error("Verified Reject geometry actionability timeout.");
            actionabilityError = undefined;
            useVerifiedGeometryDispatch = true;
            interactionDiagnostics.click.actionability = actionability;
            limitations.push("action_dispatch_verified_geometry_fallback");
          }
        } catch (error) {
          actionabilityError = error;
        }
      }
    }
    if (
      actionabilityError &&
      !selectedRecipe.accessibleControl &&
      ["actionability_timeout", "intercepted"].includes(classifyClickFailure(actionabilityError))
    ) {
      const actionability = await waitForLocatorVerifiedGeometry(control, actionabilityRecoveryRemaining(), effectiveSignal, actionabilityReadOptions().scope);
      if (actionability && locatorActionabilitySupportsVerifiedDispatch(actionability)) {
        actionabilityError = undefined;
        useVerifiedGeometryDispatch = true;
        interactionDiagnostics.click.actionability = actionability;
        if (!limitations.includes("action_dispatch_verified_geometry_fallback")) {
          limitations.push("action_dispatch_verified_geometry_fallback");
        }
      }
    }
    if (actionabilityError) {
      const actionability = await inspectLocatorActionability(control, actionabilityReadOptions());
      const failureClass = actionability.centerHitTargetRelation === "other_element"
        ? "intercepted" as const
        : classifyClickFailure(actionabilityError);
      interactionDiagnostics.click = {
        outcome: "failed_before_dispatch",
        failureClass,
        reResolvedBeforeDispatch: interactionDiagnostics.click.reResolvedBeforeDispatch,
        confirmationCheckedAfterError: false,
        actionability,
      };
      limitations.push(`deterministic_reject_control_not_actionable:${failureClass}`);
      return await finalize({
        resolverFound: true,
        registration: {
          status: "unconfirmed",
          refusalExercised: false,
          reason: "deterministic_reject_control_click_failed",
          witnesses: [],
        },
        preActionCapturedAtMs,
        preActionStorage,
        postActionStorage: await captureStorage(context, page, observationTargetUrl, limitations, undefined, (d) => { storageCollectionDiagnostics.postAction = d; }).catch(() => []),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    }
    if (boundControlDispatch) {
      const scope = exactSelectorScope(page, selectedRecipe.controlFrameUrl);
      if (scope.status === "found") sourceFrameBinding.bind(page, scope.scope);
    }
    if (preClickTiming) preClickTiming.actionabilityFinishedAtMs = Date.now();
    const readBaseline = (recipe: PostRefusalActionRecipe, locator: Locator, boundControl?: ElementHandle<HTMLElement | SVGElement>) =>
      captureRefusalConfirmationBaseline(context!, page!, recipe.confirmation, locator,
        recipe.controlFrameUrl, boundControlDispatch, confirmationDiagnostic.reason, boundControl);
    // Cookie Information binds its saved event to the exact button, so defer
    // its baseline until the proof has acquired that node for the click.
    const readBaselineBeforeProof = async (recipe: PostRefusalActionRecipe, locator: Locator) => {
      const confirmation = recipe.confirmation;
      if (boundControlDispatch && (
        confirmation.kind === "tcf_purposes_denied_or_cmp_cookie_changed" && confirmation.cookieName === "CookieInformationConsent" ||
        confirmation.kind === "cmp_api_consent_state_changed" && confirmation.provider === "cookie_information"
      )) return null;
      return readBaseline(recipe, locator);
    };
    const missingBaseline = () => {
      limitations.push("refusal_confirmation_baseline_unavailable");
      return finalize({
        resolverFound: true,
        resolverReason: "refusal_confirmation_baseline_unavailable",
        registration: unconfirmedRegistration("not_attempted", "refusal_confirmation_baseline_unavailable"),
        preActionCapturedAtMs,
        preActionStorage,
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs),
      });
    };
    let baselineBeforeProof = await readBaselineBeforeProof(selectedRecipe, control).catch(() => undefined);
    if (baselineBeforeProof === undefined) return await missingBaseline();
    if (baselineBeforeProof) {
      if (preClickTiming) preClickTiming.confirmationBaselineAtMs = Date.now();
      if ("oneTrustBaseline" in baselineBeforeProof) {
        for (const reason of baselineBeforeProof.oneTrustBaseline?.diagnosticReasons ?? []) confirmationDiagnostic.reason(reason);
        const reason = oneTrustBaselineLimitation(baselineBeforeProof.oneTrustBaseline);
        if (reason) limitations.push(reason);
      }
    }
    if (
      Date.now() - preActionCapturedAtEpochMs >
        POST_REFUSAL_PRE_ACTION_BASELINE_MAX_AGE_MS
    ) {
      const refreshedPreActionStorage = await captureStorage(
        context,
        page,
        observationTargetUrl,
        limitations,
        undefined,
        (d) => { storageCollectionDiagnostics.preAction = d; },
        retainMeasurementCandidates,
      ).catch(() => undefined);
      if (refreshedPreActionStorage) {
        preActionStorage = refreshedPreActionStorage;
        preActionCapturedAtEpochMs = Date.now();
        preActionCapturedAtMs = elapsed(parentScanStartedAtMs, preActionCapturedAtEpochMs);
        measurementBaselineAtMs = preActionCapturedAtMs;
      } else {
        limitations.push("pre_action_storage_baseline_refresh_unavailable");
      }
    }
    if (preClickTiming) preClickTiming.storageReadyAtMs = Date.now();
    const retrySitsBinding = passiveProof && !selectedRecipe.controlFrameUrl &&
      isScopedSitsBorlabsControl("reject", passiveProof.exactSelector, passiveProof.binding);
    let proofResolution = await buildConsentActionControlProof({
      bindElement: boundControlDispatch,
      retryDiscoveredElementRead: !firstLayerProof && Boolean(input.onWorkerDiscoveredClick),
      workerDiscovered: !firstLayerProof && Boolean(input.onWorkerDiscoveredClick),
      expectedNativeSelector: firstLayerProof?.exactSelector,
      requireDrupalBanner: drupalNoThanks,
      ...(retrySitsBinding ? {assertExactElementRetryScope: () => sourceFrameBinding.assertCurrent()} : {}),
      deadlineAtMs: retrySitsBinding
        ? Math.min(controlProofDeadlineAtMs ?? Infinity, passiveProof!.expiresAtMs) : controlProofDeadlineAtMs,
      onLabelInspection: recordResolverSnapshot,
      signal: effectiveSignal,
      action: "reject",
      ...(authorizedExactTargetUrl
        ? { authorizedTargetSha256: hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) }
        : {}),
      ...(selectedRecipe.cmpId ? { cmpId: selectedRecipe.cmpId } : {}),
      ...(selectedRecipe.preActionRequirement?.kind === "necessary_only_preferences_selected" &&
        selectedRecipe.controlExpectedNormalizedLabel
        ? {
            canonicalNecessaryOnly: {
              expectedNormalizedLabel: selectedRecipe.controlExpectedNormalizedLabel,
            },
          }
        : {}),
      control,
      ...(selectedRecipe.controlFrameUrl
        ? { controlFrameUrl: selectedRecipe.controlFrameUrl }
        : {}),
      ...(selectedRecipe.accessibleControl
        ? { expectedAccessibleControl: selectedRecipe.accessibleControl }
        : {}),
      observedAtMs: elapsed(parentScanStartedAtMs),
      page,
      recipeId: selectedRecipe.recipeId,
      selectorHint: selectedRecipe.controlSelector,
    });
    if (
      proofResolution.status !== "verified" && !drupalNoThanks &&
      (proofResolution.reason === "resolved_control_no_longer_actionable" ||
        proofResolution.reason === "resolved_control_scope_not_interactive" ||
        (input.allowCanonicalRejectDiscovery && consentActionLabelNeedsRediscovery(proofResolution))) &&
      !cancellation()
    ) {
      try {
        assertConsentActionDispatchAllowed(
          page,
          effectiveSignal,
          authorizedExactTargetUrl
            ? hashValue(normalizeTargetUrl(authorizedExactTargetUrl))
            : undefined,
        );
        const recoveryDeadline = Math.max(resolverStartedAtMs + actionSearchTimeoutMs, actionReadinessDeadline);
        const remainingRecoveryBudgetMs = () => Math.max(0, recoveryDeadline - Date.now());
        if (remainingRecoveryBudgetMs() === 0) {
          throw new Error("late_control_recovery_search_budget_exhausted");
        }
        // A hidden former candidate needs fresh resolution. Opacity settling
        // stays bound to the one selector it already checked.
        if (proofResolution.reason === "resolved_control_scope_not_interactive" && proofResolution.scopeExclusion !== "hidden" &&
          !await waitForTransparentConsentControl({action: "reject", control, page,
            selectorHint: selectedRecipe.controlSelector, controlFrameUrl: selectedRecipe.controlFrameUrl,
            authorizedTargetSha256: authorizedExactTargetUrl ? hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) : undefined,
            deadlineAtMs: recoveryDeadline, signal: effectiveSignal})) {
          throw new Error("transparent_consent_scope_not_ready");
        }
        // An unverified named label must not repeatedly select the same control.
        // Use only remaining search/shared-readiness time for live discovery.
        let lateResolution: DeterministicRecipeResolution = consentActionLabelNeedsRediscovery(proofResolution)
          ? { status: "not_found" }
          : await waitForDeterministicRecipe(
            page,
            [selectedRecipe],
            Math.min(250, remainingRecoveryBudgetMs()),
            effectiveSignal,
            recordResolverSnapshot,
            actionDiscovery,
          );
        if (lateResolution.status === "not_found" && input.allowCanonicalRejectDiscovery && remainingRecoveryBudgetMs() >= 250) {
          lateResolution = await waitForCanonicalRejectControlRecipe(
            page,
            remainingRecoveryBudgetMs(),
            effectiveSignal,
            [selectedRecipe],
            recordResolverSnapshot,
            actionDiscovery,
            undefined,
            recoveryDeadline,
          );
        }
        if (lateResolution.status === "found") {
          selectedRecipe = lateResolution.recipe;
          control = lateResolution.control;
          useVerifiedGeometryDispatch = false;
          interactionDiagnostics.click.reResolvedBeforeDispatch = true;
          const refreshedPreActionStorage = await captureStorage(
            context,
            page,
            observationTargetUrl,
            limitations,
            undefined,
            (d) => { storageCollectionDiagnostics.preAction = d; },
            retainMeasurementCandidates,
          ).catch(() => undefined);
          if (!refreshedPreActionStorage) {
            throw new Error("pre_action_storage_baseline_refresh_unavailable");
          }
          preActionStorage = refreshedPreActionStorage;
          preActionCapturedAtEpochMs = Date.now();
          preActionCapturedAtMs = elapsed(parentScanStartedAtMs, preActionCapturedAtEpochMs);
          measurementBaselineAtMs = preActionCapturedAtMs;
          if (selectedRecipe.preActionRequirement) {
            const refreshedPreActionScope = exactSelectorScope(page, selectedRecipe.controlFrameUrl);
            if (
              refreshedPreActionScope.status !== "found" ||
              !await preActionRequirementSatisfied(refreshedPreActionScope.scope, selectedRecipe)
            ) {
              throw new Error("necessary_only_pre_action_requirement_not_satisfied");
            }
          }
          if (boundControlDispatch) {
            const scope = exactSelectorScope(page, selectedRecipe.controlFrameUrl);
            if (scope.status === "found") sourceFrameBinding.bind(page, scope.scope);
          }
          baselineBeforeProof = await readBaselineBeforeProof(selectedRecipe, control);
          proofResolution = await buildConsentActionControlProof({
            bindElement: boundControlDispatch,
            expectedNativeSelector: firstLayerProof?.exactSelector,
            deadlineAtMs: resultBudgetDeadlineAtMs,
            onLabelInspection: recordResolverSnapshot,
            signal: effectiveSignal,
            action: "reject",
            ...(authorizedExactTargetUrl
              ? { authorizedTargetSha256: hashValue(normalizeTargetUrl(authorizedExactTargetUrl)) }
              : {}),
            ...(selectedRecipe.cmpId ? { cmpId: selectedRecipe.cmpId } : {}),
            ...(selectedRecipe.preActionRequirement?.kind === "necessary_only_preferences_selected" &&
              selectedRecipe.controlExpectedNormalizedLabel
              ? { canonicalNecessaryOnly: { expectedNormalizedLabel: selectedRecipe.controlExpectedNormalizedLabel } }
              : {}),
            control,
            ...(selectedRecipe.controlFrameUrl ? { controlFrameUrl: selectedRecipe.controlFrameUrl } : {}),
            ...(selectedRecipe.accessibleControl ? { expectedAccessibleControl: selectedRecipe.accessibleControl } : {}),
            observedAtMs: elapsed(parentScanStartedAtMs),
            page,
            recipeId: selectedRecipe.recipeId,
            selectorHint: selectedRecipe.controlSelector,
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
    if (preClickTiming) preClickTiming.liveProofReadyAtMs = Date.now();
    actionControlProof = proofResolution.proof;
    boundControlElement = proofResolution.boundElement;
    sourceFrameBinding.setElement(boundControlElement, resultBudgetDeadlineAtMs);
    const confirmationBaseline = baselineBeforeProof ?? await readBaseline(selectedRecipe, control, boundControlElement).catch(() => undefined);
    if (baselineBeforeProof === null && preClickTiming) preClickTiming.confirmationBaselineAtMs = Date.now();
    if (!confirmationBaseline) return await missingBaseline();
    if (originDomStorageCapture && !originDomStorageCapture.bindAuthorizedTarget(observationTargetUrl))
      limitations.push("origin_storage_authorized_target_binding_limited");
    if (!selectedRecipe.controlFrameUrl && actionControlProof?.cmpId === "TrustArc" &&
        observationWindowMs === 8_000 && usesTrustArcUnderscoreReceipt(page.url())) {
      trustArcReload = observeTrustArcReload(page, context);
    }
    let actionDispatchedAtEpochMs = Date.now();
    let actionDispatchedAtMs = elapsed(parentScanStartedAtMs, actionDispatchedAtEpochMs);
    let clickError: unknown;
    try {
      const assertPassiveBinding = () => {
        if (!passiveProof) return;
        if (!recheckExactReject || selectedRecipe!.controlFrameUrl || selectedRecipe!.accessibleControl ||
            !rejectFirstLayerProofMatches(passiveProof, input.parentScanId ?? input.scanId, input.url,
              passiveProof.binding.parentDispatchSha256, Date.now()) ||
            !rejectGateControlMatches(passiveProof.binding, proofResolution.proof)) {
          input.onRejectGateFinalRecheck?.("failed");
          throw new Error("reject_first_layer_control_changed_or_expired");
        }
      };
      if (!passiveProof && input.onWorkerDiscoveredClick) {
        if (selectedRecipe.controlFrameUrl || selectedRecipe.accessibleControl) {
          throw new Error("worker_consent_control_scope_unsupported");
        }
        const deadlineAtMs = Math.min(Date.now() + 2_000, (resultBudgetDeadlineAtMs ?? Infinity) - observationWindowMs - 250);
        const assertCurrent = () => {
          sourceFrameBinding.assertCurrent();
          assertConsentActionDispatchAllowed(page!, effectiveSignal, actionControlProof?.authorizedTargetSha256, deadlineAtMs);
        };
        const click = await dispatchWorkerDiscoveredConsentControl({
          page, requestedUrl: input.url, control: boundControlElement, proof: actionControlProof, deadlineAtMs, signal: effectiveSignal, assertCurrent,
          onLabelInspection: recordResolverSnapshot,
          commit: () => {
            actionDispatchedAtEpochMs = Date.now();
            actionDispatchedAtMs = elapsed(parentScanStartedAtMs, actionDispatchedAtEpochMs);
            receiptCapture?.dispatch(actionDispatchedAtEpochMs);
            actionDispatched = true;
            graphCapture?.dispatchAction(actionDispatchedAtEpochMs);
          },
        });
        actionControlProof = click.control;
        try { input.onWorkerDiscoveredClick({ dispatchedAtMs: actionDispatchedAtEpochMs,
          deadlineAtMs, ...click }); } catch { limitations.push("lifecycle_listener_failed"); }
      } else await dispatchRejectControl(
        page,
        control,
        selectedRecipe,
        useVerifiedGeometryDispatch,
        () => {
          assertPassiveBinding();
          sourceFrameBinding.assertCurrent();
          assertConsentActionDispatchAllowed(page!, effectiveSignal, actionControlProof?.authorizedTargetSha256, resultBudgetDeadlineAtMs);
        },
        actionControlProof,
        effectiveSignal,
        () => {
          sourceFrameBinding.assertCurrent();
          assertConsentActionDispatchAllowed(page!, effectiveSignal, actionControlProof?.authorizedTargetSha256, resultBudgetDeadlineAtMs);
          actionDispatchedAtEpochMs = Date.now();
          actionDispatchedAtMs = elapsed(parentScanStartedAtMs, actionDispatchedAtEpochMs);
          receiptCapture?.dispatch(actionDispatchedAtEpochMs, selectedRecipe?.controlFrameUrl
            ? {controlFrame: actionControlProof?.frameIdentitySha256 ? sourceFrameBinding.boundFrame : undefined} : undefined);
          actionDispatched = true;
          graphCapture?.dispatchAction(actionDispatchedAtEpochMs);
          if (firstLayerProof?.exactSelector === COOKIE_SCRIPT_REJECT_ROLE_SELECTOR &&
              actionControlProof?.cmpId === "CookieScript" && actionControlProof.authorizedTargetSha256 && !selectedRecipe?.controlFrameUrl && authorizedExactTargetUrl) {
            cookieScriptReload = observeCookieScriptReload(page!, context!, authorizedExactTargetUrl,
              actionControlProof.authorizedTargetSha256, parentScanStartedAtMs, actionDispatchedAtMs,
              Math.min(actionDispatchedAtEpochMs + observationWindowMs,
                (resultBudgetDeadlineAtMs ?? Infinity) - 250), baseSignal);
          }
        },
        { ...actionabilityReadOptions(),
          deadlineAtMs: passiveProof ? Math.min(passiveProof.expiresAtMs, resultBudgetDeadlineAtMs ?? Infinity) : controlProofDeadlineAtMs,
          boundElement: boundControlElement, bindClosedShadowTarget: boundControlDispatch },
        () => {
          try { input.onLifecycleEvent?.({type: "action_dispatched", atMs: elapsed(parentScanStartedAtMs)}); }
          catch { limitations.push("lifecycle_listener_failed"); }
          sourceFrameBinding.assertCurrent();
          assertConsentActionDispatchAllowed(page!, effectiveSignal, actionControlProof?.authorizedTargetSha256, resultBudgetDeadlineAtMs);
        },
        recheckExactReject,
        input.onRejectGateFinalRecheck,
        passiveProof?.exactSelector,
        isScopedSitsBorlabsControl("reject", passiveProof?.exactSelector, passiveProof?.binding),
      );
    } catch (error) {
      clickError = error;
    }
    if (passiveProof && actionDispatched && !clickError) {
      if (preClickTiming) {
        preClickTiming.clickDispatchedAtMs = actionDispatchedAtEpochMs;
        preClickTiming.clickCompletedAtMs = Date.now();
        console.info(JSON.stringify({
          event: "reject_pre_click_timing.v1", scanId: authorizationScanId, ...preClickTiming,
        }));
      }
      try {
        input.onExactRejectClickCompleted?.({ control: proofResolution.proof,
          dispatchedAtMs: actionDispatchedAtEpochMs, completedAtMs: Date.now() });
      } catch { limitations.push("lifecycle_listener_failed"); }
    }
    if (actionDispatched) {
      try { input.onActionDispatchCommitted?.({type: "action_dispatched", atMs: actionDispatchedAtMs}); }
      catch { limitations.push("lifecycle_listener_failed"); }
    }
    if (!actionDispatched) {
      const cancelledBeforeInput = cancellation();
      limitations.push("reviewed_reject_dispatch_guard_failed");
      return await finalize({resolverFound: true, resolverReason: "dispatch_guard_failed_before_action",
        registration: unconfirmedRegistration(cancelledBeforeInput ? "aborted" : "not_attempted",
          cancelledBeforeInput ? "abort_requested_before_action" : "dispatch_guard_failed_before_action"),
        requests: classifyRequests(retainedRequests(), parentScanStartedAtMs)});
    }
    const trustArcReadAllowed = () => actionControlProof?.cmpId === "TrustArc" && !sourceDocumentChanged;
    const confirmationStartedAtMs = Date.now();
    const confirmedState = await sourceFrameBinding.read(confirmationTimeoutMs, confirmationBudgetMs => waitForRefusalConfirmation(
      context!,
      page!,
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
      { pass: () => confirmationDiagnostic.pass(false), reason: confirmationDiagnostic.reason },
      selectedRecipe!.controlFrameUrl,
      boundControlDispatch,
      trustArcReadAllowed,
      receipt => {
        if (usesTrustArcUnderscoreReceipt(receipt.documentUrl)) {
          trustArcRejectReceipt = receipt;
          trustArcReload?.arm(receipt);
        }
      },
    )).catch(() => undefined);
    if (confirmedState) confirmationDiagnostic.reason("verified_decision");
    timing.confirmationMs = Math.max(0, Date.now() - confirmationStartedAtMs);
    if (clickError) {
      interactionDiagnostics.click = {
        outcome: confirmedState ? "confirmed_after_error" : "failed_after_dispatch",
        failureClass: classifyClickFailure(clickError),
        reResolvedBeforeDispatch: interactionDiagnostics.click.reResolvedBeforeDispatch,
        confirmationCheckedAfterError: true,
      };
      limitations.push(
        confirmedState
          ? `click_error_but_refusal_semantically_confirmed:${interactionDiagnostics.click.failureClass}`
          : `deterministic_reject_control_click_failed:${interactionDiagnostics.click.failureClass}`,
      );
    } else {
      interactionDiagnostics.click.outcome = "completed";
    }

    const targetStillAuthorized = () => {
      try { return !page!.isClosed() && normalizeTargetUrl(page!.url()) === normalizeTargetUrl(authorizedExactTargetUrl ?? observationTargetUrl); }
      catch { return false; }
    };
    const createTerminalRead = (registeredAtEpochMs?: number) => terminalConsentDecisionRead({
      onOutcome: confirmationDiagnostic.terminal,
      action: "reject", authorizedTargetSha256: actionControlProof?.authorizedTargetSha256,
      parentScanStartedAtMs, dispatchedAtEpochMs: actionDispatchedAtEpochMs!, observationWindowMs, registeredAtEpochMs,
      resultDeadlineAtMs: registeredAtEpochMs === undefined ? undefined : resultBudgetDeadlineAtMs,
      signal: effectiveSignal,
      targetStillAuthorized: () => targetStillAuthorized() && (registeredAtEpochMs === undefined ||
        !sourceDocumentChanged && sourceFrameBinding.current),
      read: () => sourceFrameBinding.read(0, () => waitForRefusalConfirmation(context!, page!, selectedRecipe!.confirmation, confirmationBaseline, actionDispatchedAtEpochMs!, 0, effectiveSignal, undefined,
        {pass: () => { receiptCapture?.phase('terminal'); confirmationDiagnostic.pass(true); }, reason: confirmationDiagnostic.terminalReason}, selectedRecipe!.controlFrameUrl, boundControlDispatch, trustArcReadAllowed)) });
    if (!confirmedState) {
      const captureStartedAtMs = Date.now();
      const terminalRead = createTerminalRead();
      const stopReason = await finishAfterActionWindow({
        onFinalWindow: terminalRead.start,
        dispatchedAtEpochMs: actionDispatchedAtEpochMs, observationWindowMs,
        clickCompleted: interactionDiagnostics.click.outcome === "completed", signal: effectiveSignal, targetStillAuthorized,
      });
      // Freeze before terminal diagnostics/storage reads, as in the confirmed path.
      const observationEndedAtEpochMs = Date.now();
      networkObservationClosed = true;
      finishTrustArcSourceCapture();
      originDomStorageCapture?.finish();
      timing.observationMs = Math.max(0, Date.now() - captureStartedAtMs);
      if (stopReason !== "window_elapsed") limitations.push(`after_action_capture:${stopReason}`);
      cancellation();
      if (input.retainResolverDiagnostics && input.outDir && !effectiveSignal?.aborted && targetStillAuthorized()) {
        const postActionGeometry = await captureConsentControlGeometry(page, {
          candidateLimit: 48,
          containerLimit: 16,
          timeoutMs: 750,
        }).catch(() => undefined);
        if (postActionGeometry) {
          await mkdir(input.outDir, { recursive: true }).then(() => writeFile(
            path.join(input.outDir!, "PostRefusalPostActionGeometry.json"),
            `${JSON.stringify(postActionGeometry, null, 2)}\n`,
            "utf8",
          )).catch(() => {
            limitations.push("post_action_geometry_diagnostic_write_failed");
          });
        }
      }
      limitations.push("refusal_registration_not_confirmed");
      let postActionStorage: PostRefusalStorageItem[] | undefined;
      if (!effectiveSignal?.aborted && targetStillAuthorized()) {
        postActionStorage = await captureStorage(context, page, observationTargetUrl, limitations, undefined, (d) => { storageCollectionDiagnostics.postAction = d; }).catch(() => undefined);
      }
      const writeCapture = !effectiveSignal?.aborted && targetStillAuthorized()
        ? await readActionWriteCapture<InstrumentedStorageWrite>(page, "__certscoreReadPostRefusalWrites") : {writes:[],metadata:undefined};
      const captureEndedAtMs = elapsed(parentScanStartedAtMs);
      const capturedWrites = writeCapture.writes.filter(write => write.observedAtEpochMs > actionDispatchedAtEpochMs &&
        write.observedAtEpochMs <= observationEndedAtEpochMs);
      const classifiedWrites = capturedWrites.flatMap(write => {
        const row = classifyStorageWrite(write, parentScanStartedAtMs, actionDispatchedAtEpochMs, observationTargetUrl, postActionStorage ?? []);
        return row ? [row] : [];
      });
      // Retain classified non-essential writes before CMP/unknown chatter within the same 48-row cap.
      const retainedWrites = [...classifiedWrites].sort((a,b) => Number(b.nonEssential)-Number(a.nonEssential)).slice(0,48);
      const requests = classifyRequests(retainedRequests(), parentScanStartedAtMs);
      afterActionCapture = {
        writeDiagnostics: afterActionWriteDiagnostics({metadata:writeCapture.metadata,targetUrl:observationTargetUrl,
          actionAtEpochMs:actionDispatchedAtEpochMs,observed:capturedWrites.length,retained:retainedWrites.length,
          nonEssentialObserved:classifiedWrites.filter(row=>row.nonEssential).length,
          nonEssentialRetained:retainedWrites.filter(row=>row.nonEssential).length,
          unclassified:capturedWrites.length-classifiedWrites.filter(row=>row.purpose && row.purpose!=="unknown").length}),
        policyVersion: "bounded_after_action_capture.v2", action: "reject",
        activationStatus: interactionDiagnostics.click.outcome === "completed" ? "completed" : "uncertain",
        actionDispatchedAtMs, captureEndedAtMs, requestedWindowMs: observationWindowMs,
        stopReason: effectiveSignal?.aborted ? "aborted" : !targetStillAuthorized() ? "target_changed" : stopReason,
        requestsDropped: captureCoverage.requestsDroppedAfterAction,
        storageSnapshotRetained: postActionStorage !== undefined,
        storageWriteCoverage: "bounded_main_document_sample",
        storageWrites: retainedWrites.map(row => ({storageType:row.storageType,name:row.name,hostname:row.hostname,
          observedAtMs:row.observedAtMs,nonEssential:row.nonEssential,vendor:row.vendor,
          ...(row.exactCookieWrite?{exactCookieWrite:row.exactCookieWrite}:{})})),
        requestIds: requests.filter((row) => row.startedAtMs >= actionDispatchedAtMs && row.startedAtMs <= captureEndedAtMs).map((row) => row.requestId),
        requestAncestry: retainedRequests().filter((row) => {
          const startedAtMs = elapsed(parentScanStartedAtMs, row.startedAtEpochMs);
          return startedAtMs >= actionDispatchedAtMs && startedAtMs <= captureEndedAtMs;
        }).map((row) => ({
          requestId: row.requestId,
          rootStartedAtMs: elapsed(parentScanStartedAtMs, requestStartedAtEpochMs.get(row.request) ?? row.startedAtEpochMs),
        })),
      };
      terminalDecisionEvidence = terminalRead.retained(afterActionCapture);
      if (terminalDecisionEvidence) confirmationDiagnostic.terminalReason("verified_decision");
      return await finalize({
        resolverFound: true,
        registration: {
          status: cancellation() ? "aborted" : "unconfirmed",
          refusalExercised: false,
          actionDispatchedAtMs,
          reason: cancellation()
            ? "abort_requested_during_confirmation"
            : clickError
              ? "deterministic_reject_control_click_failed"
            : "cmp_rejection_state_not_observed",
          witnesses: [],
        },
        preActionCapturedAtMs,
        preActionStorage,
        ...(postActionStorage ? { postActionStorage, postActionCapturedAtMs: captureEndedAtMs } : {}),
        requests,
      });
    }

    // The documented Cookie Information reader samples canonical state in
    // the saved event and checks that sample against live state. An exact
    // completed click can use that already observed event as its window anchor.
    const confirmedAtEpochMs = Date.now();
    const eventWitnessAt = confirmedState.apiEventWitnessAtEpochMs;
    const eventRegistrationAt = passiveProof && !clickError && eventWitnessAt !== undefined &&
      eventWitnessAt >= actionDispatchedAtEpochMs && eventWitnessAt <= confirmedAtEpochMs
      ? eventWitnessAt : undefined;
    const confirmedRefusalRegisteredAtEpochMs = confirmedState.observedAtEpochMs ?? eventRegistrationAt ?? confirmedAtEpochMs;
    if (confirmedRefusalRegisteredAtEpochMs === confirmedAtEpochMs && confirmedState.observedAtEpochMs === undefined &&
        eventRegistrationAt === undefined) limitations.push("registration_timestamp_is_observation_upper_bound");
    refusalRegisteredAtEpochMs = confirmedRefusalRegisteredAtEpochMs;
    graphCapture?.confirmAction(parentScanStartedAtMs + elapsed(parentScanStartedAtMs, confirmedRefusalRegisteredAtEpochMs));
    void graphCapture?.snapshotStorage();
    const refusalRegisteredAtMs = elapsed(parentScanStartedAtMs, confirmedRefusalRegisteredAtEpochMs);
    decisionEvidence = { policyVersion: "semantic_consent_registration.v2", decision: "denied", basis: "verified_state",
      ...(confirmedState.tcfPurposeEvidence ? { tcfPurposeEvidence: confirmedState.tcfPurposeEvidence } : {}),
      ...(confirmedState.tcfApiSource ? { tcfApiSource: confirmedState.tcfApiSource } : {}),
      ...(confirmedState.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:confirmedState.cookieYesLegacyReceiptEvidence} : {}),
      ...(confirmedState.complianzReceiptEvidence ? {complianzReceiptEvidence:confirmedState.complianzReceiptEvidence} : {}),
      ...(confirmedState.osanoReceiptEvidence ? {osanoReceiptEvidence:confirmedState.osanoReceiptEvidence} : {}),
      ...(confirmedState.oneTrustGroupEvidence ? { oneTrustGroupEvidence: confirmedState.oneTrustGroupEvidence } : {}),
      observedStateSha256: confirmedState.stateHash,
      observedAtMs: refusalRegisteredAtMs, timestampBasis: confirmedState.observedAtEpochMs === undefined
        ? "verified_state_observed" : "instrumented_state_write" };
    activeRequestIdsAtRegistration = [...activeRequestIds].slice(0, 48);
    for (const request of [...preRegistrationRequests, ...postRegistrationRequests]) {
      request.startedAtEpochMs = request.request.timing().startTime > 0
        ? request.request.timing().startTime : request.startedAtEpochMs;
      const ancestor = request.request.redirectedFrom();
      const ancestorStart = ancestor ? requestStartedAtEpochMs.get(ancestor) : undefined;
      request.inFlightAtRefusalRegistration ||= request.startedAtEpochMs < confirmedRefusalRegisteredAtEpochMs ||
        (ancestorStart !== undefined && ancestorStart < confirmedRefusalRegisteredAtEpochMs);
      if (request.inFlightAtRefusalRegistration) {
        requestInheritedInFlightAtRegistration.set(request.request, true);
      }
    }
    const witnesses: PostRefusalRegistration["witnesses"] = [{
      observedAtMs: refusalRegisteredAtMs,
      witnessType: confirmedState.witnessType,
      ...(confirmedState.key ? { key: confirmedState.key } : {}),
      expectedState: confirmedState.expectedState,
      observedStateHash: confirmedState.stateHash,
      corroboratingOnly: false,
    }];
    if (selectedRecipe.bannerSelector) {
      const bannerRemoved = !await locatorIsVisible(
        page,
        selectedRecipe.bannerSelector,
        selectedRecipe.bannerFrameUrl,
      );
      if (bannerRemoved) {
        witnesses.push({
          witnessType: "banner_transition",
          observedAtMs: refusalRegisteredAtMs,
          corroboratingOnly: true,
        });
      }
    }
    const registration: PostRefusalRegistration = {
      status: "confirmed",
      refusalExercised: true,
      actionDispatchedAtMs,
      refusalRegisteredAtMs,
      witnesses,
    };

    const registeredTerminal = productionProjectable && interactionDiagnostics.click.outcome === "completed" &&
      (boundControlDispatch || input.interactionAuthorization.kind === "loopback") && !selectedRecipe.controlFrameUrl
      ? createTerminalRead(confirmedRefusalRegisteredAtEpochMs) : undefined;
    const registeredReloadTerminal = registeredTerminal && trustArcReload &&
      trustArcRejectReceipt?.stateHash === confirmedState.stateHash
      ? terminalConsentDecisionRead({
          onOutcome: confirmationDiagnostic.terminal,
          action: "reject", authorizedTargetSha256: actionControlProof?.authorizedTargetSha256, parentScanStartedAtMs,
          dispatchedAtEpochMs: actionDispatchedAtEpochMs, observationWindowMs,
          registeredAtEpochMs: confirmedRefusalRegisteredAtEpochMs,
          readDeadlineAtMs: actionDispatchedAtEpochMs + observationWindowMs,
          resultDeadlineAtMs: resultBudgetDeadlineAtMs, signal: baseSignal,
          targetStillAuthorized: () => trustArcReload!.stillBound(),
          read: () => {
            confirmationDiagnostic.pass(true);
            return trustArcReload!.read(time => elapsed(parentScanStartedAtMs, time));
          },
        })
      : undefined;
    let tcfDataAfterRefusal = await readTcfData(page).catch(() => undefined);
    let tcfDataObservedAtEpochMs = tcfDataAfterRefusal ? Date.now() : undefined;
    let tcfGrantEvidence = tcfPurposeGrantEvidence(tcfDataAfterRefusal);
    const observationResult = tcfGrantEvidence.purposeGrantedIds.length > 0
        ? {
          reason: "refusal_signal_contradiction_observed" as const,
          tcfData: tcfDataAfterRefusal,
          tcfObservedAtEpochMs: tcfDataObservedAtEpochMs,
        }
      : await waitForPostRefusalObservation({
          page,
          onObservationTick: () => {
            if (registeredReloadTerminal && trustArcReload?.reloaded) registeredReloadTerminal.tick();
            else registeredTerminal?.tick();
          },
          getCapturedRequests: retainedRequests,
          parentScanStartedAtMs,
          refusalRegisteredAtEpochMs: confirmedRefusalRegisteredAtEpochMs,
          targetUrl: observationTargetUrl,
          observationWindowMs,
        });
    finishTrustArcSourceCapture();
    timing.observationExitReason = observationResult.reason;
    // Request/write capture is already active while semantic readback runs.
    // Measure the registered observation from its anchor, not the later poll.
    timing.observationMs = Math.max(0, Math.round(Date.now() - confirmedRefusalRegisteredAtEpochMs));
    if (timing.observationExitReason !== "window_elapsed") {
      limitations.push(`observation_early_exit:${timing.observationExitReason}`);
    }
    if (observationResult.reason === "window_elapsed" && captureCoverage.requestsDroppedAfterAction === 0) {
      terminalDecisionEvidence = registeredReloadTerminal?.retained(undefined, {
        action: "reject", dispatchedAtMs: actionDispatchedAtMs, startedAtMs: refusalRegisteredAtMs,
        requiredWindowMs: observationWindowMs, endedAtMs: elapsed(parentScanStartedAtMs),
      });
      if (terminalDecisionEvidence) confirmationDiagnostic.terminalReason("verified_decision");
    } else registeredReloadTerminal?.discard();
    if (cancellation()) limitations.push("abort_requested_after_confirmed_action_observation_not_truncated");

    const collectPostActionStorage = async () => {
      const storage = await captureStorage(context!, page!, observationTargetUrl, limitations, graphCapture?.cookies,
        diagnostics => { storageCollectionDiagnostics.postAction = diagnostics; });
      return { storage, observedAtEpochMs: Date.now() };
    };
    // These two terminal reads both follow the full registered window. On the
    // exact saved-event path they can share the checkpoint without new reads.
    const pendingPostActionStorage = eventRegistrationAt !== undefined && observationResult.reason === "window_elapsed"
      ? collectPostActionStorage() : undefined;
    void pendingPostActionStorage?.catch(() => undefined);
    if (observationResult.tcfData) {
      tcfDataAfterRefusal = observationResult.tcfData;
      tcfDataObservedAtEpochMs = observationResult.tcfObservedAtEpochMs;
    } else {
      const finalTcfData = await readTcfData(page).catch(() => undefined);
      if (finalTcfData) {
        tcfDataAfterRefusal = finalTcfData;
        tcfDataObservedAtEpochMs = Date.now();
      }
    }
    tcfGrantEvidence = tcfPurposeGrantEvidence(tcfDataAfterRefusal);
    const retainedPostRefusalTcfState = tcfDataAfterRefusal && tcfDataObservedAtEpochMs !== undefined
      ? postRefusalTcfState(
          tcfDataAfterRefusal,
          elapsed(parentScanStartedAtMs, tcfDataObservedAtEpochMs),
        )
      : undefined;
    const postStorage = await (pendingPostActionStorage ?? collectPostActionStorage());
    const postActionStorage = postStorage.storage;
    void graphCapture?.snapshotStorage();
    const postActionStorageObservedAtEpochMs = postStorage.observedAtEpochMs;
    const postActionCapturedAtMs = elapsed(
      parentScanStartedAtMs,
      postActionStorageObservedAtEpochMs,
    );
    if (pendingResponseHeaderCaptures.size > 0) {
      await Promise.race([
        Promise.all([...pendingResponseHeaderCaptures]),
        waitForDelay(250),
      ]).catch(() => undefined);
    }
    // Freeze request starts before result assembly. Finalization time must not
    // be presented as a configured observation window or admit later starts.
    const observationEndedAtEpochMs = Date.now();
    timing.observationEndedAtMs = elapsed(parentScanStartedAtMs, observationEndedAtEpochMs);
    sourcePendingAtEnd = postRegistrationRequests.filter(row => activeRequestIds.has(row.requestId)).length;
    originDomStorageCapture?.finish();
    const allRequests = classifyRequests(
      retainedRequests(),
      parentScanStartedAtMs,
      confirmedRefusalRegisteredAtEpochMs,
    );
    const postRefusalNonEssentialRequests = allRequests
      .filter((request) =>
        request.nonEssential && request.method !== "OPTIONS" &&
        !request.inFlightAtRefusalRegistration &&
        typeof request.msOffsetFromRefusal === "number" &&
        request.msOffsetFromRefusal > 0
      )
      .slice(0, 24);
    const writeCapture = await readActionWriteCapture<InstrumentedStorageWrite>(page, "__certscoreReadPostRefusalWrites");
    const instrumentedWrites = writeCapture.writes;
    sourceHookInstalledAtMs = writeCapture.metadata?.hookInstalledAtMs;
    if (!writeCapture.metadata) limitations.push("instrumented_storage_writes_unavailable");
    const instrumentedWritesAfterRefusal = instrumentedWrites
      .filter((write) => write.observedAtEpochMs > confirmedRefusalRegisteredAtEpochMs && write.observedAtEpochMs <= observationEndedAtEpochMs)
      .map((write) => classifyStorageWrite(
        write,
        parentScanStartedAtMs,
        confirmedRefusalRegisteredAtEpochMs,
        observationTargetUrl,
        postActionStorage,
      ))
      .filter((write): write is PostRefusalStorageWrite => Boolean(write))
      .map((write) => ({ ...write, evidenceSource: "instrumented_write" as const }));
    const snapshotDeltaWrites = storageSnapshotDeltaWrites({
      before: preActionStorage,
      after: postActionStorage,
      instrumentedHostname: new URL(observationTargetUrl).hostname,
      instrumentedWritesSinceAction: instrumentedWrites.filter((write) =>
        write.observedAtEpochMs >= actionDispatchedAtEpochMs
      ),
      observedAtEpochMs: postActionStorageObservedAtEpochMs,
      parentScanStartedAtMs,
      postRefusalRequests: allRequests,
      refusalRegisteredAtEpochMs: confirmedRefusalRegisteredAtEpochMs,
    });
    const writesAfterRefusal = dedupeStorageWrites([
      ...instrumentedWritesAfterRefusal,
      ...snapshotDeltaWrites,
    ]).slice(0, 48);
    const nonEssentialItemsPersistingAfterRefusal = persistedNonEssentialStorage(
      preActionStorage,
      postActionStorage,
    ).slice(0, 24);
    const changedNonEssentialStorageWithoutWriteAnchor = postActionStorage.some((item) => {
      if (!item.nonEssential) return false;
      const before = preActionStorage.find((candidate) =>
        storageItemKey(candidate) === storageItemKey(item) && candidate.nonEssential
      );
      if (!before || before.valueHash === item.valueHash) return false;
      return !writesAfterRefusal.some((write) =>
        write.storageType === item.storageType &&
        write.name === item.name &&
        write.hostname === item.hostname
      );
    });
    if (
      changedNonEssentialStorageWithoutWriteAnchor &&
      !limitations.includes("changed_nonessential_storage_without_write_anchor")
    ) {
      limitations.push("changed_nonessential_storage_without_write_anchor");
    }
    const includePersistenceObservations = observationResult.reason === "window_elapsed";
    if (!includePersistenceObservations && nonEssentialItemsPersistingAfterRefusal.length > 0) {
      limitations.push("persistence_observation_not_settled_due_to_early_exit");
    }
    const observations = buildObservations({
      postRefusalNonEssentialRequests,
      writesAfterRefusal,
      nonEssentialItemsPersistingAfterRefusal,
      includePersistenceObservations,
      refusalRegisteredAtMs,
      postActionCapturedAtMs,
      postRefusalTcfState: retainedPostRefusalTcfState,
    });

    const terminalStorage = storageCollectionDiagnostics.postAction;
    if (!terminalDecisionEvidence && registeredTerminal && observationResult.reason === "window_elapsed" &&
      timing.observationMs >= observationWindowMs && captureCoverage.requestsDroppedAfterAction === 0 &&
      postActionCapturedAtMs >= refusalRegisteredAtMs + observationWindowMs && terminalStorage &&
      [terminalStorage.cookies, terminalStorage.localStorage, terminalStorage.sessionStorage].every(channel => channel.status !== "failed")) {
      terminalDecisionEvidence = registeredTerminal.retained(undefined, {
        action: "reject", dispatchedAtMs: actionDispatchedAtMs, startedAtMs: refusalRegisteredAtMs,
        requiredWindowMs: observationWindowMs, endedAtMs: elapsed(parentScanStartedAtMs, observationEndedAtEpochMs),
      });
      if (terminalDecisionEvidence) confirmationDiagnostic.terminalReason("verified_decision");
    } else if (!terminalDecisionEvidence) {
      registeredTerminal?.discard();
    }
    const packet = await finalize({
      resolverFound: true,
      registration,
      preActionCapturedAtMs,
      postActionCapturedAtMs,
      preActionStorage,
      postActionStorage,
      mainDocumentWriteCoverage: buildActionWriteCoverage({ metadata: writeCapture.metadata, targetUrl: observationTargetUrl,
        windowStartedAtMs: confirmedRefusalRegisteredAtEpochMs, windowEndedAtMs: observationEndedAtEpochMs,
        windowCompleted: observationResult.reason === "window_elapsed" && !effectiveSignal?.aborted,
        retainedWindowCount: instrumentedWrites.filter(write => write.observedAtEpochMs > confirmedRefusalRegisteredAtEpochMs && write.observedAtEpochMs <= observationEndedAtEpochMs).length,
        eligibleWindowCount: instrumentedWritesAfterRefusal.filter(write => write.nonEssential).length,
        deduplicatedEligibleCount: instrumentedWritesAfterRefusal.filter(write => write.nonEssential).length - dedupeStorageWrites(instrumentedWritesAfterRefusal.filter(write => write.nonEssential)).length,
        retainedEligibleCount: writesAfterRefusal.filter(write => write.nonEssential && write.evidenceSource === "instrumented_write").length,
        // Unclassified writes cannot establish a negative; retain an explicit limitation.
        unresolvedWindowCount: instrumentedWrites.filter(write => {
          if (write.observedAtEpochMs <= confirmedRefusalRegisteredAtEpochMs || write.observedAtEpochMs > observationEndedAtEpochMs) return false;
          const purpose = vendorFor({ type: write.storageType === "cookie" ? "cookie" : "cmp_runtime",
            cookieName: write.storageType === "cookie" ? write.name : undefined,
            storageKey: write.storageType === "cookie" ? undefined : write.name,
            hostname: new URL(observationTargetUrl).hostname })?.purpose;
          return !purpose || purpose === "unknown";
        }).length,
      }),
      writesAfterRefusal,
      nonEssentialItemsPersistingAfterRefusal,
      requests: allRequests,
      postRefusalNonEssentialRequests,
      ...(retainedPostRefusalTcfState
        ? { postRefusalTcfState: retainedPostRefusalTcfState }
        : {}),
      observations,
    });
    if (input.crossPageRejectJourney) {
      await input.crossPageRejectJourney.afterRejectObservation(page, packet, baseSignal);
    }
    if (input.onLocalRejectReturnState && context && packet.refusalRegistration.refusalExercised &&
        packet.refusalRegistration.status === "confirmed" && page.url() === input.url && !sourceDocumentChanged) {
      const state = await readWithinActionBoundary(() => context!.storageState(), undefined,
        Math.min(resultBudgetDeadlineAtMs ?? Infinity, Date.now() + 750), baseSignal).catch(() => undefined);
      if (state) input.onLocalRejectReturnState(state);
    }
    return packet;
  } catch (error) {
    if (!(error instanceof ActionOperationStopped) || (prepared && !firstLayerProof)) throw error;
    budgetController.abort(error);
    cancellation();
    limitations.push("observer_browser_operation_boundary_exhausted");
    return await finalize({resolverFound:false, resolverReason:"observer_browser_operation_boundary_exhausted",
      registration:unconfirmedRegistration("aborted","observer_browser_operation_boundary_exhausted")});
  } finally {
    trustArcReload?.dispose();
    sourceFrameBinding.dispose();
    cookieScriptReload?.dispose();
    if (budgetTimer) clearTimeout(budgetTimer);
    budgetController.signal.removeEventListener("abort", closeBudgetExpiredContext);

    finishOptionalRuntimeGraph(graphCapture, "post_reject", "action_capture_closed");
    trustArcSourceCapture?.finish();
    originDomStorageCapture?.finish();
    void boundControlElement?.dispose().catch(() => undefined);
    actionDiscovery?.dispose();
    passiveCmpCapture?.finish();
    receiptCapture?.finish();
    oneTrustSdkCapture?.dispose();
    const cleanupDeadline = Math.min(resultBudgetDeadlineAtMs ?? Infinity, Date.now() + 250);
    const closingContext = budgetContextClose ?? context?.close().catch(() => undefined);
    const closingBrowser = ownsBrowser ? browser?.close().catch(() => undefined) : undefined;
    await readWithinActionBoundary(() => Promise.all([closingContext, closingBrowser]).then(() => undefined), undefined, cleanupDeadline);
  }
}

function unconfirmedRegistration(
  status: "not_attempted" | "unsupported" | "aborted",
  reason: string,
): PostRefusalRegistration {
  return {
    status,
    refusalExercised: false,
    reason,
    witnesses: [],
  };
}

function selectRetainedRequests(
  preRegistrationRequests: CapturedRequest[],
  postRegistrationRequests: CapturedRequest[],
): CapturedRequest[] {
  const retainedLimit = Math.max(MAX_REQUESTS, postRegistrationRequests.length);
  const selected = new Map<string, CapturedRequest>();
  for (const request of postRegistrationRequests) selected.set(request.requestId, request);
  for (const request of preRegistrationRequests.filter((candidate) =>
    candidate.inFlightAtRefusalRegistration
  )) {
    if (selected.size >= retainedLimit) break;
    selected.set(request.requestId, request);
  }
  for (const request of [...preRegistrationRequests].reverse()) {
    if (selected.size >= retainedLimit) break;
    selected.set(request.requestId, request);
  }
  return [...selected.values()]
    .sort((left, right) => left.startedAtEpochMs - right.startedAtEpochMs)
    .slice(-retainedLimit);
}

function classifyRequests(
  requests: CapturedRequest[],
  scanStartedAtMs: number,
  refusalRegisteredAtEpochMs?: number,
): PostRefusalNetworkRequest[] {
  const californiaRows=new Map(prioritizeCaliforniaRequests(requests.map(captured=>({
    startedAtMs:elapsed(scanStartedAtMs,captured.startedAtEpochMs),
    // Native timing may refine this Request's start after its collection proof
    // was captured. Keep the retained row and proof on that same corrected
    // clock; a corrected pre-action start remains pre-action evidence.
    californiaCollection:captured.californiaCollection?{...captured.californiaCollection,
      startedAtMs:elapsed(scanStartedAtMs,captured.startedAtEpochMs),httpStatus:captured.httpStatus??null}:undefined,
  }))).map(row=>[row.californiaCollection!.requestId,row.californiaCollection!]));
  return requests.map((captured) => {
    const requestUrl = captured.request.url();
    const purpose = classifyPostRefusalRequestPurpose(requestUrl);
    const role = choiceRequestRole(requestUrl, captured.request.method(), captured.request.resourceType());
    const startedAtMs = elapsed(scanStartedAtMs, captured.startedAtEpochMs);
    const googleConsentMode = captureGoogleConsentModeRequest({ url: requestUrl, requestId: captured.requestId, timestampMs: startedAtMs });
    const rootStartedAtMs = !captured.request.redirectedFrom() ? startedAtMs
      : captured.rootStartedAtEpochMs === undefined ? undefined : elapsed(scanStartedAtMs, captured.rootStartedAtEpochMs);
    const msOffsetFromRefusal = refusalRegisteredAtEpochMs === undefined
      ? undefined
      : elapsed(scanStartedAtMs, captured.startedAtEpochMs) - elapsed(scanStartedAtMs, refusalRegisteredAtEpochMs);
    return {
      requestId: captured.requestId,
      ...(captured.httpStatus === undefined ? {} : {httpStatus:captured.httpStatus}),
      ...(californiaRows.has(captured.requestId)?{californiaCollection:californiaRows.get(captured.requestId)!}:{}),
      method: captured.request.method(),
      ...(rootStartedAtMs === undefined || rootStartedAtMs > startedAtMs ? {} : { rootStartedAtMs }),
      ...(captured.measurementEvidence ? { measurementEvidence: { ...captured.measurementEvidence, timestampMs: startedAtMs } } : {}),
      ...(captured.responseCookieWrites ? {responseCookieWrites:captured.responseCookieWrites} : {}),
      ...(role ? {choiceRequestRole: role} : {}),
      sanitizedUrl: sanitizeUrl(requestUrl),
      ...(googleConsentMode ? { googleConsentMode } : {}),
      ...(hostnameFromUrl(requestUrl) ? { hostname: hostnameFromUrl(requestUrl) } : {}),
      resourceType: captured.request.resourceType(),
      startedAtMs,
      ...(captured.completedAtEpochMs === undefined
        ? {}
        : { completedAtMs: elapsed(scanStartedAtMs, captured.completedAtEpochMs) }),
      ...(captured.responseCookieNamesSet !== undefined
        ? { responseCookieNamesSet: captured.responseCookieNamesSet.slice(0, 96) }
        : {}),
      inFlightAtRefusalRegistration: captured.inFlightAtRefusalRegistration,
      ...(msOffsetFromRefusal === undefined ? {} : { msOffsetFromRefusal }),
      ...purpose,
    };
  });
}

/** Body access is optional supplemental proof, not a collector identity gate. */
export function readPostRefusalRequestBody(request:Pick<Request,"method"|"postData">){
 let body:string|null|undefined;
 try{body=request.postData();}catch{body=undefined;}
 // An opaque body read cannot erase independently identified URL/collector
 // facts. POST remains explicitly uninspected; no body absence is invented.
 return {body,hasBody:body===undefined?!["GET","HEAD"].includes(request.method()):body!==null};
}

/** Shared producer classification for fresh capture and explicit evidence replays.
 * Retained packet reads never invoke this or overwrite historical conclusions. */
export function classifyPostRefusalRequestPurpose(url: string) {
  const vendor = vendorFor({type:"request",url});
  return {...(vendor ? {vendor:vendor.vendor,purpose:vendor.purpose} : {}),
    nonEssential:vendor ? NON_ESSENTIAL_PURPOSES.has(vendor.purpose) : false};
}

export async function collectStorageSnapshot(
  context: BrowserContext,
  page: Page,
  targetUrl: string,
  limitations?: string[],
  onCookies?: (cookies: unknown[]) => void,
  onDiagnostics?: (diagnostics: ActionStorageCollectionDiagnostics) => void,
  onMeasurementCandidates?: (rows: MeasurementCookieCandidate[]) => void,
  boundary?: {deadlineAtMs: number; signal?: AbortSignal},
): Promise<PostRefusalStorageItem[]> {
  const unavailableStorage = {localStorage: [] as Array<[string,string]>, sessionStorage: [] as Array<[string,string]>, localStorageAvailable:false, sessionStorageAvailable:false};
  const read = <T>(operation:()=>Promise<T>, unavailable:T) => readWithinActionBoundary(operation,unavailable,boundary?.deadlineAtMs ?? Infinity,boundary?.signal);
  const pageStorage = await read(() => page.evaluate(() => {
    let localStorage: Array<[string, string]> = [];
    let sessionStorage: Array<[string, string]> = [];
    let localStorageAvailable = true;
    let sessionStorageAvailable = true;
    try {
      localStorage = Object.entries(window.localStorage);
    } catch {
      localStorageAvailable = false;
    }
    try {
      sessionStorage = Object.entries(window.sessionStorage);
    } catch {
      sessionStorageAvailable = false;
    }
    return { localStorage, localStorageAvailable, sessionStorage, sessionStorageAvailable };
  }).catch(() => ({
    localStorage: [] as Array<[string, string]>,
    localStorageAvailable: false,
    sessionStorage: [] as Array<[string, string]>,
    sessionStorageAvailable: false,
  })), unavailableStorage);
  if (!pageStorage.localStorageAvailable && !limitations?.includes("local_storage_snapshot_unavailable")) {
    limitations?.push("local_storage_snapshot_unavailable");
  }
  if (!pageStorage.sessionStorageAvailable && !limitations?.includes("session_storage_snapshot_unavailable")) {
    limitations?.push("session_storage_snapshot_unavailable");
  }
  let snapshotUrl = new URL(targetUrl);
  try {
    const currentPageUrl = new URL(page.url());
    if (currentPageUrl.protocol === "http:" || currentPageUrl.protocol === "https:") {
      snapshotUrl = currentPageUrl;
    }
  } catch {
    // Keep the authorized target as a bounded fallback when page URL state is unavailable.
  }
  const targetHostname = snapshotUrl.hostname;
  const targetOrigin = snapshotUrl.origin;
  let cookiesAvailable = true;
  const rawCookies = await read(() => context.cookies().catch(() => {
    cookiesAvailable = false;
    if (!limitations?.includes("cookie_snapshot_unavailable")) {
      limitations?.push("cookie_snapshot_unavailable");
    }
    return [];
  }), undefined);
  if (rawCookies === undefined) {
    cookiesAvailable = false;
    if (!limitations?.includes("cookie_snapshot_unavailable")) limitations?.push("cookie_snapshot_unavailable");
  }
  const normalized = normalizeActionStorageSnapshot({ cookies: rawCookies ?? [], localStorage: pageStorage?.localStorage, sessionStorage: pageStorage?.sessionStorage });
  if (normalized.droppedCookies > 0 && !limitations?.includes("cookie_snapshot_invalid_entries")) limitations?.push("cookie_snapshot_invalid_entries");
  if (normalized.droppedLocalStorage > 0 && !limitations?.includes("local_storage_snapshot_invalid_entries")) limitations?.push("local_storage_snapshot_invalid_entries");
  if (normalized.droppedSessionStorage > 0 && !limitations?.includes("session_storage_snapshot_invalid_entries")) limitations?.push("session_storage_snapshot_invalid_entries");
  onCookies?.(normalized.cookies);
  const items: PostRefusalStorageItem[] = [];

  for (const cookie of normalized.cookies.slice(0, MAX_STORAGE_ITEMS * 4)) {
    items.push(classifyStorageItem({
      expiresAtEpochSeconds: cookie.expires,
      capturedAtEpochSeconds: Date.now() / 1000,
      storageType: "cookie",
      name: cookie.name,
      value: cookie.value,
      hostname: cookie.domain.replace(/^\./, "") || targetHostname,
      identityBasis: "cookie_name_domain_path_partition",
      identityHash: postRefusalStorageIdentityHash({
        storageType: "cookie",
        name: cookie.name,
        hostname: cookie.domain.replace(/^\./, "") || targetHostname,
        cookiePath: cookie.path,
        partitionKey: cookie.partitionKey,
      }),
    }));
  }
  for (const [name, value] of normalized.localStorage.slice(0, MAX_STORAGE_ITEMS * 4)) {
    items.push(classifyStorageItem({
      storageType: "local_storage",
      name,
      value,
      hostname: targetHostname,
      identityBasis: "origin_storage_key",
      identityHash: postRefusalStorageIdentityHash({
        storageType: "local_storage",
        name,
        origin: targetOrigin,
      }),
    }));
  }
  for (const [name, value] of normalized.sessionStorage.slice(0, MAX_STORAGE_ITEMS * 4)) {
    items.push(classifyStorageItem({
      storageType: "session_storage",
      name,
      value,
      hostname: targetHostname,
      identityBasis: "origin_storage_key",
      identityHash: postRefusalStorageIdentityHash({
        storageType: "session_storage",
        name,
        origin: targetOrigin,
      }),
    }));
  }
  const retainedItems = items
    .sort((left, right) =>
      Number(right.nonEssential) - Number(left.nonEssential) ||
      storageItemKey(left).localeCompare(storageItemKey(right))
    )
    .slice(0, MAX_STORAGE_ITEMS);
  const retainedCount = (type: PostRefusalStorageItem["storageType"]) => retainedItems.filter((item) => item.storageType === type).length;
  const channel = (count: number, dropped: number, available: boolean) => ({
    count: Math.min(count, MAX_STORAGE_ITEMS * 4), dropped, available, limit: MAX_STORAGE_ITEMS,
    retainedCount: 0,
    ...(count > MAX_STORAGE_ITEMS * 4 ? { sampled: true, sampledDroppedCount: 1 } : {}),
  });
  onDiagnostics?.(actionStorageCollectionDiagnostics({
    cookies: { ...channel(normalized.cookies.length, normalized.droppedCookies, cookiesAvailable), retainedCount: retainedCount("cookie") },
    localStorage: { ...channel(normalized.localStorage.length, normalized.droppedLocalStorage, pageStorage.localStorageAvailable), retainedCount: retainedCount("local_storage") },
    sessionStorage: { ...channel(normalized.sessionStorage.length, normalized.droppedSessionStorage, pageStorage.sessionStorageAvailable), retainedCount: retainedCount("session_storage") },
  }));
  onMeasurementCandidates?.(measurementCookieCandidates({ cookies: normalized.cookies, retainedStorage: retainedItems,
    normalizedDocumentUrl: normalizeTargetUrl(page.url()), nowEpochSeconds: Date.now() / 1000,
    identityHash: cookie => postRefusalStorageIdentityHash({ storageType: "cookie", name: cookie.name,
      hostname: cookie.domain.replace(/^\./, ""), cookiePath: cookie.path, partitionKey: cookie.partitionKey }),
  }));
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
  const purpose = resolveCanonicalActionStoragePurpose(input);
  return {
    ...(input.expiresAtEpochSeconds !== undefined ? { expiresAtEpochSeconds: input.expiresAtEpochSeconds, capturedAtEpochSeconds: input.capturedAtEpochSeconds } : {}),
    storageType: input.storageType,
    name: input.name.slice(0, 180),
    hostname: input.hostname.slice(0, 255),
    identityBasis: input.identityBasis,
    identityHash: input.identityHash,
    valueHash: hashValue(input.value),
    ...purpose,
  };
}

export function classifyStorageWrite(
  write: InstrumentedStorageWrite,
  scanStartedAtMs: number,
  refusalRegisteredAtEpochMs: number,
  targetUrl: string,
  postActionStorage: PostRefusalStorageItem[],
): PostRefusalStorageWrite | undefined {
  if (!write.name) return undefined;
  if (write.storageType === "cookie" && (write.deletion || write.value === "")) return undefined;
  const hostname = new URL(targetUrl).hostname;
  const exactCookieWrite = write.storageType === "cookie" && write.cookieAssignment && write.documentUrl &&
    write.documentUrl.split("#",1)[0] === targetUrl.split("#",1)[0]
    ? captureExactCookieWrite({assignment:write.cookieAssignment,url:write.documentUrl,
      observedAtMs:elapsed(scanStartedAtMs,write.observedAtEpochMs),source:"main_document_setter"}) : undefined;
  const matchedCookie = exactCookieWrite && postActionStorage.find(item => item.storageType === "cookie" &&
    item.name === write.name && item.hostname === exactCookieWrite.hostname && item.identityHash === exactCookieWrite.identityHash &&
    item.valueHash === exactCookieWrite.valueHash);
  const exactIdentity = exactCookieWrite ? matchedCookie ? {hostname:matchedCookie.hostname!,identityHash:matchedCookie.identityHash!} : undefined : resolveInstrumentedWriteStorageIdentity({
    hostname,
    name: write.name,
    postActionStorage,
    storageType: write.storageType,
  });
  // Classification must bind the same domain as the retained cookie identity,
  // including a parent-domain cookie written by a www document.
  const purpose = resolveCanonicalActionStoragePurpose({ storageType: write.storageType, name: write.name,
    hostname: exactCookieWrite?.hostname ?? exactIdentity?.hostname ?? hostname });
  return {
    storageType: write.storageType,
    name: write.name.slice(0, 180),
    hostname: exactCookieWrite?.hostname ?? exactIdentity?.hostname ?? hostname,
    ...(exactCookieWrite && exactCookieWrite.name === write.name
      ? {exactCookieWrite} : {}),
    ...(exactIdentity ? { storageIdentityHash: exactIdentity.identityHash } : {}),
    observedAtMs: elapsed(scanStartedAtMs, write.observedAtEpochMs),
    msOffsetFromRefusal: Math.max(0, elapsed(scanStartedAtMs, write.observedAtEpochMs) - elapsed(scanStartedAtMs, refusalRegisteredAtEpochMs)),
    ...purpose,
  };
}

export function resolveInstrumentedWriteStorageIdentity(input: {
  hostname: string;
  name: string;
  postActionStorage: PostRefusalStorageItem[];
  storageType: PostRefusalStorageItem["storageType"];
}): { hostname: string; identityHash: string } | undefined {
  const matchingItems = input.postActionStorage.filter((item) =>
    item.storageType === input.storageType &&
    item.name === input.name &&
    Boolean(item.identityHash) &&
    (
      input.storageType !== "cookie" ||
      !item.hostname ||
      sameSiteHostname(input.hostname, item.hostname)
    )
  );
  const identityHashes = [...new Set(matchingItems.map((item) => item.identityHash!))];
  if (identityHashes.length !== 1) return undefined;
  const retainedItem = matchingItems.find((item) => item.identityHash === identityHashes[0]);
  return retainedItem?.hostname
    ? { hostname: retainedItem.hostname, identityHash: identityHashes[0]! }
    : undefined;
}

function storageSnapshotDeltaWrites(input: {
  after: PostRefusalStorageItem[];
  before: PostRefusalStorageItem[];
  instrumentedHostname: string;
  instrumentedWritesSinceAction: InstrumentedStorageWrite[];
  observedAtEpochMs: number;
  parentScanStartedAtMs: number;
  postRefusalRequests: PostRefusalNetworkRequest[];
  refusalRegisteredAtEpochMs: number;
}): PostRefusalStorageWrite[] {
  const before = new Map(input.before.map((item) => [storageItemKey(item), item]));
  return input.after.flatMap((item) => {
    const previous = before.get(storageItemKey(item));
    if (previous?.valueHash === item.valueHash) return [];
    const instrumentedChangeAlreadyTimed = input.instrumentedWritesSinceAction.some((write) =>
      write.storageType === item.storageType &&
      write.name === item.name &&
      (
        write.storageType !== "cookie" ||
        !item.hostname ||
        sameSiteHostname(input.instrumentedHostname, item.hostname)
      )
    );
    if (instrumentedChangeAlreadyTimed) return [];
    if (item.storageType !== "cookie" || !item.hostname) return [];
    const cookieHostname = item.hostname;
    const eligibleResponseRequest = selectExactResponseCookieWriteAnchor({
      cookieHostname,
      cookieName: item.name,
      requests: input.postRefusalRequests,
    });
    if (!eligibleResponseRequest?.completedAtMs) return [];
    const refusalRegisteredAtMs = elapsed(
      input.parentScanStartedAtMs,
      input.refusalRegisteredAtEpochMs,
    );
    return [{
      storageType: item.storageType,
      name: item.name,
      ...(item.hostname ? { hostname: item.hostname } : {}),
      observedAtMs: eligibleResponseRequest.completedAtMs,
      msOffsetFromRefusal: eligibleResponseRequest.completedAtMs - refusalRegisteredAtMs,
      evidenceSource: "post_action_snapshot_delta" as const,
      ...(item.identityHash ? { storageIdentityHash: item.identityHash } : {}),
      ...(item.vendor ? { vendor: item.vendor } : {}),
      ...(item.purpose ? { purpose: item.purpose } : {}),
      nonEssential: item.nonEssential,
    }];
  });
}

type ResponseCookieWriteAnchorRequest = PostRefusalNetworkRequest & {
  responseCookieNamesSet?: string[];
};

export function selectExactResponseCookieWriteAnchor(input: {
  cookieHostname: string;
  cookieName: string;
  requests: ResponseCookieWriteAnchorRequest[];
}): ResponseCookieWriteAnchorRequest | undefined {
  return input.requests
    .filter((request) =>
      !request.inFlightAtRefusalRegistration &&
      typeof request.msOffsetFromRefusal === "number" &&
      request.msOffsetFromRefusal > 0 &&
      typeof request.completedAtMs === "number" &&
      request.hostname !== undefined &&
      requestHostCanSetCookie(request.hostname, input.cookieHostname) &&
      request.responseCookieNamesSet?.includes(input.cookieName)
    )
    .sort((left, right) => (left.completedAtMs ?? 0) - (right.completedAtMs ?? 0))[0];
}

export function responseCookieNamesFromHeaders(
  headers: Array<{ name: string; value: string }>,
): string[] {
  return [...new Set(headers.flatMap((header) => {
    if (header.name.toLowerCase() !== "set-cookie") return [];
    const separator = header.value.indexOf("=");
    const name = separator > 0 ? header.value.slice(0, separator).trim() : "";
    return name && name.length <= 180 ? [name] : [];
  }))].slice(0, 24);
}

function dedupeStorageWrites(writes: PostRefusalStorageWrite[]): PostRefusalStorageWrite[] {
  const selected = new Map<string, PostRefusalStorageWrite>();
  for (const write of writes) {
    const key = `${write.storageType}:${write.hostname ?? ""}:${write.name}`;
    const existing = selected.get(key);
    if (!existing || (
      existing.evidenceSource === "post_action_snapshot_delta" &&
      write.evidenceSource === "instrumented_write"
    )) {
      selected.set(key, write);
    }
  }
  return [...selected.values()].sort((left, right) => left.observedAtMs - right.observedAtMs);
}

function storageItemKey(
  item: Pick<PostRefusalStorageItem, "storageType" | "name" | "hostname" | "identityHash">,
): string {
  if (item.identityHash) return `${item.storageType}:identity:${item.identityHash}`;
  return `${item.storageType}:${item.hostname ?? ""}:${item.name}`;
}

export function postRefusalStorageIdentityHash(input: {
  storageType: PostRefusalStorageItem["storageType"];
  name: string;
  hostname?: string;
  cookiePath?: string;
  partitionKey?: string;
  origin?: string;
}): string {
  const name = input.name.slice(0, 180);
  if (input.storageType === "cookie") {
    const hostname = (input.hostname ?? "").toLowerCase().replace(/^\./, "").slice(0, 255);
    const cookiePath = (input.cookiePath || "/").slice(0, 500);
    const partitionKey = (input.partitionKey ?? "").slice(0, 500);
    return hashValue(JSON.stringify([
      "cookie_name_domain_path_partition",
      hostname,
      cookiePath,
      partitionKey,
      name,
    ]));
  }
  let origin = input.origin ?? "";
  try {
    origin = new URL(origin).origin;
  } catch {
    origin = origin.slice(0, 500);
  }
  return hashValue(JSON.stringify(["origin_storage_key", input.storageType, origin, name]));
}

function sameSiteHostname(left: string, right: string): boolean {
  const normalizedLeft = left.toLowerCase().replace(/^\./, "");
  const normalizedRight = right.toLowerCase().replace(/^\./, "");
  return normalizedLeft === normalizedRight ||
    normalizedLeft.endsWith(`.${normalizedRight}`) ||
    normalizedRight.endsWith(`.${normalizedLeft}`);
}

function requestHostCanSetCookie(requestHostname: string, cookieHostname: string): boolean {
  const requestHost = requestHostname.toLowerCase().replace(/^\./, "");
  const cookieHost = cookieHostname.toLowerCase().replace(/^\./, "");
  return requestHost === cookieHost || requestHost.endsWith(`.${cookieHost}`);
}

export function persistedNonEssentialStorage(
  before: PostRefusalStorageItem[],
  after: PostRefusalStorageItem[],
): PostRefusalStorageItem[] {
  const beforeNonEssentialValues = new Set(
    before
      .filter((item) => item.nonEssential)
      .map((item) => `${storageItemKey(item)}:${item.valueHash}`),
  );
  return after.filter((item) =>
    item.nonEssential &&
    beforeNonEssentialValues.has(`${storageItemKey(item)}:${item.valueHash}`)
  );
}

function buildObservations(input: {
  postRefusalNonEssentialRequests: PostRefusalNetworkRequest[];
  writesAfterRefusal: PostRefusalStorageWrite[];
  nonEssentialItemsPersistingAfterRefusal: PostRefusalStorageItem[];
  includePersistenceObservations: boolean;
  refusalRegisteredAtMs: number;
  postActionCapturedAtMs: number;
  postRefusalTcfState?: PostRefusalTcfState;
}): PostRefusalObservation[] {
  const observations: PostRefusalObservation[] = [];
  for (const request of input.postRefusalNonEssentialRequests) {
    observations.push({
      observationType: "post_refusal_non_essential_activity",
      observedAtMs: request.startedAtMs,
      ...(request.vendor ? { vendor: request.vendor } : {}),
      requestId: request.requestId,
      msOffsetFromRefusal: Math.max(0, request.msOffsetFromRefusal ?? 0),
      evidenceKeys: ["confirmed_refusal_registration", "request_started_after_refusal"],
    });
  }
  for (const write of input.writesAfterRefusal.filter((item) => item.nonEssential)) {
    observations.push({
      observationType: "post_refusal_non_essential_activity",
      observedAtMs: write.observedAtMs,
      ...(write.vendor ? { vendor: write.vendor } : {}),
      ...(write.hostname ? { hostname: write.hostname } : {}),
      storageType: write.storageType,
      storageName: write.name,
      ...(write.storageIdentityHash
        ? { storageIdentityHash: write.storageIdentityHash }
        : {}),
      msOffsetFromRefusal: write.msOffsetFromRefusal,
      evidenceKeys: ["confirmed_refusal_registration", "storage_write_after_refusal"],
    });
  }
  for (const item of input.includePersistenceObservations
    ? input.nonEssentialItemsPersistingAfterRefusal
    : []) {
    observations.push({
      observationType: "pre_consent_storage_not_cleared",
      observedAtMs: input.postActionCapturedAtMs,
      ...(item.vendor ? { vendor: item.vendor } : {}),
      ...(item.hostname ? { hostname: item.hostname } : {}),
      storageType: item.storageType,
      storageName: item.name,
      ...(item.identityHash ? { storageIdentityHash: item.identityHash } : {}),
      storageValueHash: item.valueHash,
      msOffsetFromRefusal: input.postActionCapturedAtMs - input.refusalRegisteredAtMs,
      evidenceKeys: ["same_session_pre_action_snapshot", "same_session_post_action_snapshot"],
    });
  }
  if (input.postRefusalTcfState && input.postRefusalTcfState.purposeGrantedIds.length > 0) {
    observations.push({
      observationType: "refusal_signal_contradicts_action",
      observedAtMs: input.postRefusalTcfState.observedAtMs,
      msOffsetFromRefusal:
        input.postRefusalTcfState.observedAtMs - input.refusalRegisteredAtMs,
      evidenceKeys: ["confirmed_refusal_registration", "post_refusal_tcf_purpose_grant"],
    });
  }
  return observations.slice(0, 32);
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
    sourceScanner: POST_REFUSAL_SOURCE,
    scenario: "reject_all_flow",
    consentStateAtTime: "post_reject",
    matchSource: input.type === "request"
      ? "network_request"
      : input.cookieName
        ? "cookie_name"
        : "storage_key",
  }).observation;
}


async function readStorageWrites(page: Page | Frame): Promise<InstrumentedStorageWrite[]> {
  return page.evaluate(() => {
    const read = (window as unknown as {
      __certscoreReadPostRefusalWrites?: () => InstrumentedStorageWrite[];
    }).__certscoreReadPostRefusalWrites;
    return typeof read === "function" ? read() : [];
  }).catch(() => []);
}

type DeterministicRecipeResolution =
  | {
      status: "found";
      recipe: PostRefusalActionRecipe;
      control: Locator;
      retainedNativeControl?: Locator;
      diagnosticGeometry?: ConsentControlGeometryArtifact;
    }
  | {
      status: "not_found" | "ambiguous" | "aborted";
      diagnosticGeometry?: ConsentControlGeometryArtifact;
    };

type ResolverDiagnosticSnapshot = Omit<NonNullable<PostRefusalInteractionDiagnostics["resolver"]>["snapshots"][number], "attempt" | "elapsedMs">;

type ResolverDiagnosticReporter = (snapshot: ResolverDiagnosticSnapshot) => void;

function emptyResolverSnapshot(
  source: ResolverDiagnosticSnapshot["source"],
  state: ResolverDiagnosticSnapshot["state"],
): ResolverDiagnosticSnapshot {
  return {
    source,
    state,
    selectorMatchCount: 0,
    visibleCount: 0,
    enabledCount: 0,
    labelMatchCount: 0,
    actionableCount: 0,
    cmpIds: [],
    controlLabels: [],
  };
}

type SelectorScopeResolution =
  | { status: "found"; scope: Page | Frame }
  | { status: "not_found" }
  | { status: "ambiguous" };

function exactSelectorScope(
  page: Page,
  childFrameUrl: string | undefined,
): SelectorScopeResolution {
  if (!childFrameUrl) return { status: "found", scope: page };
  const matchingFrames = page.frames().filter((frame) =>
    frame !== page.mainFrame() && frame.url() === childFrameUrl
  );
  if (matchingFrames.length === 0) return { status: "not_found" };
  if (matchingFrames.length > 1) return { status: "ambiguous" };
  return { status: "found", scope: matchingFrames[0]! };
}

async function trialRejectControl(
  page: Page,
  control: Locator,
  recipe: PostRefusalActionRecipe,
) {
  if (recipe.accessibleControl?.kind === "closed_shadow_accessible_control") {
    if (!await closedShadowAccessibleControlAvailable(page, recipe.accessibleControl)) {
      throw new Error("Closed-shadow Reject control is not uniquely actionable.");
    }
    return;
  }
  await control.click({ trial: true, timeout: CONSENT_ACTIONABILITY_TRIAL_MS });
}

async function dispatchRejectControl(
  page: Page,
  control: Locator,
  recipe: PostRefusalActionRecipe,
  useVerifiedGeometryDispatch = false,
  assertDispatchAllowed?: () => void,
  proof?: ConsentActionControlProof,
  signal?: AbortSignal,
  onDispatch?: () => void,
  readOptions?: ConsentControlReadOptions,
  onBeforeDispatch?: () => void,
  recheckExactReject = false,
  onExactRecheck?: (outcome: "passed" | "failed") => void,
  exactSelector?: string,
  skipPostClickNavigationWait = false,
) {
  assertDispatchAllowed?.();
  const boundControl = readOptions?.boundElement ?? control;
  await assertReviewedRejectDispatchAllowed({page,control:boundControl,proof,signal,controlFrameUrl:recipe.controlFrameUrl,deadlineAtMs:readOptions?.deadlineAtMs});
  assertDispatchAllowed?.();
  if (recheckExactReject && !proof) throw new Error("reject_exact_control_proof_unavailable");
  if (recheckExactReject && proof?.actionSemantics === "direct_label" && !recipe.accessibleControl) {
    const element = readOptions?.boundElement;
    const recordRecheck = recipe.controlFrameUrl ? undefined : onExactRecheck;
    if (!element) throw new Error("reject_exact_control_unavailable");
    onBeforeDispatch?.();
    const deadlineAtMs = Math.min(readOptions?.deadlineAtMs ?? Infinity, Date.now() + 250);
    const current = await buildConsentActionControlProof({
      action: "reject", control: element, exactElement: element, requireUniqueSelector: true,
      expectedNativeSelector: exactSelector,
      requireDrupalBanner: proof.classifierReasonCodes.includes(DRUPAL_NO_THANKS_REJECT_CONTROL.proofReason) ? true : undefined,
      page, recipeId: recipe.recipeId, selectorHint: exactSelector ?? recipe.controlSelector, cmpId: recipe.cmpId,
      controlFrameUrl: recipe.controlFrameUrl, authorizedTargetSha256: proof.authorizedTargetSha256,
      observedAtMs: proof.observedAtMs, signal, deadlineAtMs,
    });
    if (current.status !== "verified" || current.proof.accessibleLabel !== proof.accessibleLabel ||
        current.proof.labelSource !== proof.labelSource || current.proof.actionSemantics !== proof.actionSemantics ||
        current.proof.frameIdentitySha256 !== proof.frameIdentitySha256) {
      recordRecheck?.("failed");
      throw new Error("reject_exact_control_changed");
    }
    assertDispatchAllowed?.();
    assertConsentActionDispatchAllowed(page, signal, proof.authorizedTargetSha256, deadlineAtMs);
    const timeout = exactSelector ? deadlineAtMs - Date.now() : Math.min(100, deadlineAtMs - Date.now());
    if (timeout <= 0) throw new Error("reject_exact_control_recheck_expired");
    recordRecheck?.("passed");
    onDispatch?.();
    await element.click({ timeout, ...(skipPostClickNavigationWait ? { noWaitAfter: true } : {}) });
    return;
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
  // Start the existing readback after dispatch, before this CMP's delayed reload.
  const noWaitAfter = !recipe.controlFrameUrl && proof?.cmpId === "TrustArc" && page.url() === "https://trustarc.com/";
  await boundControl.click({ timeout: 2_000, ...(noWaitAfter ? { noWaitAfter } : {}) });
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
  recipes: PostRefusalActionRecipe[],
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

function normalizeControlLabel(value: string) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

/** A current passive proof identifies one native control in this document.
 * Reuse the existing focused search slice for a delayed native button before
 * starting the broader resolver. Missing evidence falls through as before. */
async function probeCookieInformationReject(
  page: Page,
  recipe: PostRefusalActionRecipe,
  deadlineAtMs: number,
  signal: AbortSignal,
  waitForVisible: boolean,
): Promise<Extract<DeterministicRecipeResolution, { status: "found" }> | undefined> {
  const selector = "#coiOverlay #coi-banner-wrapper #declineButton";
  const control = page.locator(selector).and(page.locator(recipe.controlSelector));
  const boundElement = await readWithinActionBoundary(async () => {
    const handle = await page.evaluateHandle(({ selector, recipeSelector, waitMs }) => {
      const scope = { read(): HTMLButtonElement | null {
        const button = document.querySelector(selector);
        const api = (window as Window & {CookieInformation?: {getConsentGivenFor?: unknown}}).CookieInformation;
        if (!(button instanceof HTMLButtonElement) || button.getRootNode() !== document ||
            !button.matches(recipeSelector) || document.querySelectorAll("#coiOverlay").length !== 1 ||
            document.querySelectorAll("#declineButton").length !== 1 ||
            typeof api?.getConsentGivenFor !== "function") return null;
        const rect = button.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(button).visibility === "visible"
          ? button : null;
      } };
      const current = scope.read();
      if (current || waitMs <= 0) return current;
      return new Promise<HTMLButtonElement | null>(resolve => {
        let frame = 0;
        let tries = 0;
        let finished = false;
        const controls = { finish(button: HTMLButtonElement | null) {
          finished = true;
          clearTimeout(timer);
          observer.disconnect();
          cancelAnimationFrame(frame);
          resolve(button);
        }, check() {
          const button = scope.read();
          if (button) controls.finish(button);
          else if (++tries >= 32) controls.finish(null);
        }, onFrame() {
          controls.check();
          if (!finished) frame = requestAnimationFrame(controls.onFrame);
        } };
        const observer = new MutationObserver(controls.check);
        const timer = setTimeout(() => controls.finish(null), waitMs);
        observer.observe(document, { subtree: true, childList: true, attributes: true });
        frame = requestAnimationFrame(controls.onFrame);
      });
    }, { selector, recipeSelector:recipe.controlSelector,
      waitMs:waitForVisible ? Math.max(1, deadlineAtMs - Date.now()) : 0 });
    const element = handle.asElement();
    if (!element || signal.aborted || Date.now() >= deadlineAtMs) {
      void handle.dispose().catch(() => undefined);
      return undefined;
    }
    return element;
  }, undefined, deadlineAtMs, signal).catch(() => undefined);
  if (!boundElement) return undefined;
  const readiness = await inspectLocatorConsentReadiness(control, {deadlineAtMs, signal, scope:page, boundElement})
    .finally(() => { void boundElement.dispose().catch(() => undefined); });
  if (signal.aborted || Date.now() >= deadlineAtMs || !readiness.scopeInteractive ||
      !locatorActionabilitySupportsVerifiedDispatch(readiness.actionability)) return undefined;
  return {status:"found",recipe,control};
}

export function scopedAncestorSelector(selector: string): string | undefined {
  let bracketDepth = 0;
  let quote: "\"" | "'" | undefined;
  let escaped = false;
  let lastDescendantBoundary = -1;
  for (let index = 0; index < selector.length; index += 1) {
    const character = selector[index]!;
    if (escaped) {
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (quote) {
      if (character === quote) quote = undefined;
      continue;
    }
    if (character === "\"" || character === "'") {
      quote = character;
      continue;
    }
    if (character === "[") bracketDepth += 1;
    else if (character === "]") bracketDepth = Math.max(0, bracketDepth - 1);
    else if (/\s/.test(character) && bracketDepth === 0) lastDescendantBoundary = index;
  }
  if (lastDescendantBoundary <= 0) return undefined;
  const ancestor = selector.slice(0, lastDescendantBoundary).trim();
  return ancestor || undefined;
}

async function normalizedLocatorLabels(locator: Locator) {
  const handle = await locator.elementHandle({ timeout: 100 }).catch(() => undefined);
  if (!handle) return [];
  try {
    const fields = await handle.evaluate(readConsentActionLabelFields).catch(() => ({}));
    const labels = Object.values(fields).filter((value): value is string => Boolean(value?.trim()));
    return [...new Set(labels.map(normalizeControlLabel).filter(Boolean))];
  } finally {
    await handle.dispose().catch(() => undefined);
  }
}

function collapseEquivalentCanonicalRejectCandidates(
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

  return [...groups.values()].flatMap((candidates) => {
    if (candidates.length < 2 || !candidates[0]?.containerSelectorHint) return candidates;
    const interactiveCandidates = candidates.filter((candidate) =>
      candidate.tagName.toLowerCase() === "button" ||
      candidate.tagName.toLowerCase() === "input" ||
      candidate.role?.toLowerCase() === "button"
    );
    // Some CMPs expose both the actual button and its nested text label as
    // geometry candidates. Collapse only when one unique interactive ancestor
    // represents the exact same label, frame, and consent container. Distinct
    // buttons remain ambiguous and fail closed.
    return interactiveCandidates.length === 1 ? interactiveCandidates : candidates;
  });
}

export async function waitForPassiveRedirectSettle(
  page: Page,
  timeoutMs: number,
  signal?: AbortSignal,
  expectedLanding?: string,
  latestRedirectUrl?: () => string | undefined,
) {
  const boundedTimeoutMs = Math.max(250, Math.min(timeoutMs, 5_000));
  const minimumStableWindowMs = 500;
  const stableWindowMs = Math.min(1_500, Math.max(minimumStableWindowMs, boundedTimeoutMs - 250));
  const deadlineAtMs = Date.now() + boundedTimeoutMs;
  let stableUrl = page.url();
  let stableSinceMs = Date.now();
  do {
    if (signal?.aborted) return false;
    const currentUrl = page.url();
    if (currentUrl !== stableUrl) {
      stableUrl = currentUrl;
      stableSinceMs = Date.now();
    }
    const redirectUrl = latestRedirectUrl?.();
    const redirectCommitted = !redirectUrl || normalizeTargetUrl(currentUrl) === normalizeTargetUrl(redirectUrl);
    // Once an observed destination commits, use the existing minimum quiet
    // window. Requiring the initial discovery window again spends the same
    // resolution budget twice and can discard a valid redirect.
    const quietWindowMs = redirectUrl ? minimumStableWindowMs : stableWindowMs;
    if (
      redirectCommitted && (!expectedLanding || currentUrl === expectedLanding) && /^https:\/\//i.test(currentUrl) &&
      Date.now() - stableSinceMs >= quietWindowMs
    ) return true;
    if (Date.now() >= deadlineAtMs) break;
    await waitForDelay(
      Math.min(50, Math.max(0, deadlineAtMs - Date.now())),
      signal,
    ).catch(() => undefined);
  } while (Date.now() <= deadlineAtMs);
  return false;
}

async function waitForDeterministicRecipe(
  page: Page,
  recipes: PostRefusalActionRecipe[],
  timeoutMs: number,
  signal?: AbortSignal,
  reportDiagnostic?: ResolverDiagnosticReporter,
  discovery?: ConsentActionDiscovery,
  inspectRegisteredOneTrustWhileLoading = false,
  outerDeadlineAtMs?: number,
  checkExpectedLabelFirst = false,
  exactMainSelector?: string,
): Promise<DeterministicRecipeResolution> {
  // A live candidate may use the remaining outer budget to finish the full
  // uniqueness/stability sweep. A partial sweep never authorizes dispatch.
  let deadlineAtMs = Date.now() + timeoutMs;
  let stableRecipeId: string | undefined;
  let stableSinceMs = 0;
  let sawAmbiguousActionableSet = false;
  let prioritizedRecipeId: string | undefined;
  do {
    if (signal?.aborted) return { status: "aborted" };
    const attemptRevision = discovery?.revision ?? 0;
    const documentInteractive = await page.evaluate(() => document.readyState !== "loading")
      .catch(() => false);
    if (!documentInteractive && !(inspectRegisteredOneTrustWhileLoading && recipes.length===1 &&
      isRegisteredLoadingConsentRecipe(recipes[0]!,"reject"))) {
      reportDiagnostic?.(emptyResolverSnapshot("named_recipe", "document_loading"));
      stableRecipeId = undefined;
      stableSinceMs = 0;
      if (Date.now() >= deadlineAtMs) break;
      await waitForDelay(
        Math.min(25, Math.max(0, deadlineAtMs - Date.now())),
        signal,
      ).catch(() => undefined);
      continue;
    }
    let actionable: Array<{ recipe: PostRefusalActionRecipe; control: Locator }> = [];
    let selectorMatchCount = 0;
    let visibleCount = 0;
    let enabledCount = 0;
    let labelMatchCount = 0;
    let viewportHitTargetCount = 0;
    let preconditionUnsatisfied = false;
    let scopeAmbiguous = false;
    const viewportPendingRecipeIds: string[] = [];
    let scopeNotInteractive = false;
    let incompleteScopedSweep = false;
    const matchedCmpIds = new Set<string>();
    const matchedControlLabels = new Set<string>();
    const reportIncompleteSweep = () => reportDiagnostic?.({ source: "named_recipe", state: "binding_budget_exhausted",
      selectorMatchCount, visibleCount, enabledCount, labelMatchCount, actionableCount: 0,
      cmpIds: [...matchedCmpIds], controlLabels: [...matchedControlLabels] });
    const recipesForAttempt = prioritizedRecipeId
      ? recipes.filter((recipe) => recipe.recipeId === prioritizedRecipeId)
      : recipes;
    recipeSweep: for (const unboundRecipe of recipesForAttempt) {
      if (signal?.aborted) return { status: "aborted" };
      if (timeoutMs > 0 && Date.now() >= deadlineAtMs) { reportIncompleteSweep(); return { status: sawAmbiguousActionableSet || actionable.length > 1 || scopeAmbiguous ? "ambiguous" : "not_found" }; }
      const frameUrls = exactMainSelector ? [undefined] : unboundRecipe.controlFrameUrl ? [unboundRecipe.controlFrameUrl]
        : [undefined, ...new Set(page.frames().filter(frame => frame !== page.mainFrame()).map(frame => frame.url()))];
      for (const frameUrl of frameUrls) {
      if (signal?.aborted) return { status: "aborted" };
      if (timeoutMs > 0 && Date.now() >= deadlineAtMs) { reportIncompleteSweep(); return { status: sawAmbiguousActionableSet || actionable.length > 1 || scopeAmbiguous ? "ambiguous" : "not_found" }; }
      const recipe = frameUrl ? { ...unboundRecipe, controlFrameUrl: frameUrl } : unboundRecipe;
      const scopeResolution = exactSelectorScope(page, frameUrl);
      if (scopeResolution.status === "ambiguous") {
        // Repeated unrelated ad/about:blank frames do not make a main-frame
        // control ambiguous. Any matching selector in such a frame still
        // fails closed because its exact frame identity cannot be retained.
        const selector = recipe.accessibleControl?.scopeSelector ?? recipe.controlSelector;
        for (const frame of page.frames().filter(frame => frame !== page.mainFrame() && frame.url() === frameUrl)) {
          if (timeoutMs > 0 && Date.now() >= deadlineAtMs) { reportIncompleteSweep(); return { status: sawAmbiguousActionableSet || actionable.length > 1 || scopeAmbiguous ? "ambiguous" : "not_found" }; }
          if (await frame.locator(selector).count().catch(() => 1) > 0) scopeAmbiguous = true;
        }
        continue;
      }
      if (scopeResolution.status === "not_found") continue;
      if (recipe.accessibleControl?.kind === "scoped_accessible_control") {
        const control = await resolveScopedAccessibleControl(
          scopeResolution.scope,
          recipe.accessibleControl,
          timeoutMs > 0 ? deadlineAtMs : undefined,
          signal,
        );
        if (control === "ambiguous") {
          reportDiagnostic?.(emptyResolverSnapshot("named_recipe", "scope_ambiguous"));
          return {status: "ambiguous"};
        }
        if (control === "incomplete") {
          incompleteScopedSweep = true;
          actionable = [];
          break recipeSweep;
        }
        if (control) {
          selectorMatchCount += 1;
          visibleCount += 1;
          enabledCount += 1;
          labelMatchCount += 1;
          if (recipe.cmpId) matchedCmpIds.add(recipe.cmpId);
          matchedControlLabels.add(recipe.accessibleControl.intent);
          if (
            !cmpRecipeRequiresViewportHitTarget(recipe.cmpId) ||
            await locatorHasViewportHitTarget(control, { deadlineAtMs: timeoutMs > 0 ? deadlineAtMs : undefined, signal, scope: scopeResolution.scope })
          ) {
            viewportHitTargetCount += 1;
            if (outerDeadlineAtMs !== undefined) deadlineAtMs = outerDeadlineAtMs;
            actionable.push({ recipe, control });
          } else {
            viewportPendingRecipeIds.push(recipe.recipeId);
          }
        }
        continue;
      }
      if (recipe.accessibleControl?.kind === "closed_shadow_accessible_control") {
        if (scopeResolution.scope !== page) continue;
        const host = page.locator(recipe.accessibleControl.scopeSelector);
        if (
          await host.count().catch(() => 0) === 1 &&
          await host.first().isVisible().catch(() => false) &&
          await closedShadowAccessibleControlAvailable(page, recipe.accessibleControl)
        ) {
          selectorMatchCount += 1;
          visibleCount += 1;
          enabledCount += 1;
          labelMatchCount += 1;
          if (recipe.cmpId) matchedCmpIds.add(recipe.cmpId);
          matchedControlLabels.add(recipe.accessibleControl.intent);
          if (outerDeadlineAtMs !== undefined) deadlineAtMs = outerDeadlineAtMs;
          actionable.push({ recipe, control: host.first() });
        }
        continue;
      }
      const recipeControls = scopeResolution.scope.locator(recipe.controlSelector);
      const controls = exactMainSelector
        ? recipeControls.and(page.locator(`${recipe.bannerSelector} ${exactMainSelector}`)) : recipeControls;
      const count = await controls.count().catch(() => 0);
      if (count > (exactMainSelector ? 1 : 8)) return { status: "ambiguous" };
      selectorMatchCount += count;
      if (count > 0) {
        if (recipe.cmpId) matchedCmpIds.add(recipe.cmpId);
        if (recipe.controlExpectedNormalizedLabel) {
          matchedControlLabels.add(recipe.controlExpectedNormalizedLabel);
        }
      }
      if (!await preActionRequirementSatisfied(scopeResolution.scope, recipe)) {
        if (count > 0) preconditionUnsatisfied = true;
        continue;
      }
      for (let index = 0; index < count; index += 1) {
        const control = controls.nth(index);
        const expectedLabel = recipe.controlExpectedNormalizedLabel;
        const retainedLabelMatches = checkExpectedLabelFirst && expectedLabel !== undefined
          ? (await normalizedLocatorLabels(control)).includes(expectedLabel)
          : undefined;
        if (retainedLabelMatches === false) continue;
        const readOptions = { deadlineAtMs: timeoutMs > 0 ? deadlineAtMs : undefined, signal, scope: scopeResolution.scope };
        const retainedReadiness = retainedLabelMatches
          ? await inspectLocatorConsentReadiness(control, readOptions)
          : undefined;
        const visible = retainedReadiness?.actionability.controlVisible ?? await control.isVisible().catch(() => false);
        const enabled = retainedReadiness?.actionability.controlEnabled ?? await locatorEnabledWithinDeadline(control, deadlineAtMs);
        const labelMatches = retainedLabelMatches ??
          (!expectedLabel || (await normalizedLocatorLabels(control)).includes(expectedLabel));
        if (visible) visibleCount += 1;
        if (enabled) enabledCount += 1;
        if (labelMatches) labelMatchCount += 1;
        if (visible && enabled && labelMatches) {
          const readiness = retainedReadiness ?? await inspectLocatorConsentReadiness(control, readOptions);
          if (!readiness.scopeInteractive) { scopeNotInteractive = true; continue; }
          if (locatorActionabilitySupportsVerifiedDispatch(readiness.actionability)) {
            viewportHitTargetCount += 1;
            if (outerDeadlineAtMs !== undefined) deadlineAtMs = outerDeadlineAtMs;
            actionable.push({ recipe, control });
          } else {
            viewportPendingRecipeIds.push(recipe.recipeId);
          }
        }
      }
    }
      }
    actionable = await distinctActionTargets(actionable, deadlineAtMs, signal);
    if (signal?.aborted) return { status: "aborted" };
    if (timeoutMs > 0 && Date.now() >= deadlineAtMs) { reportIncompleteSweep(); return { status: sawAmbiguousActionableSet || actionable.length > 1 || scopeAmbiguous ? "ambiguous" : "not_found" }; }
    const diagnosticState: ResolverDiagnosticSnapshot["state"] = scopeAmbiguous
      ? "scope_ambiguous"
      : actionable.length > 1
        ? "multiple_actionable"
        : actionable.length === 1
          ? "single_actionable"
          : selectorMatchCount === 0
            ? "selector_absent"
            : preconditionUnsatisfied
              ? "precondition_unsatisfied"
              : checkExpectedLabelFirst && labelMatchCount === 0
                ? "label_mismatch"
              : visibleCount === 0
                ? "control_hidden"
                : enabledCount === 0
                  ? "control_disabled"
                  : labelMatchCount === 0
                    ? "label_mismatch"
                    : scopeNotInteractive
                      ? "control_hidden"
                      : viewportHitTargetCount === 0 && viewportPendingRecipeIds.length > 0
                      ? "control_not_hit_target"
                      : "geometry_unavailable";
    if (incompleteScopedSweep) reportIncompleteSweep();
    else reportDiagnostic?.({
      source: "named_recipe",
      state: diagnosticState,
      selectorMatchCount,
      visibleCount,
      enabledCount,
      labelMatchCount,
      actionableCount: actionable.length,
      cmpIds: [...matchedCmpIds].slice(0, 8),
      controlLabels: [...matchedControlLabels].slice(0, 4),
    });
    if (scopeAmbiguous) return { status: "ambiguous" };
    if (actionable.length > 1) {
      sawAmbiguousActionableSet = true;
      stableRecipeId = undefined;
      stableSinceMs = 0;
      if (Date.now() >= deadlineAtMs) return { status: "ambiguous" };
      await waitForDelay(
        Math.min(25, Math.max(0, deadlineAtMs - Date.now())),
        signal,
      ).catch(() => undefined);
      continue;
    }
    const match = actionable[0];
    if (match) {
      if (stableRecipeId !== match.recipe.recipeId) {
        stableRecipeId = match.recipe.recipeId;
        stableSinceMs = Date.now();
      }
      if (Date.now() - stableSinceMs >= 75 || Date.now() >= deadlineAtMs) {
        return { status: "found", ...match };
      }
    } else {
      stableRecipeId = undefined;
      stableSinceMs = 0;
      // Preserve every exact actionability requirement. This merely avoids
      // rescanning the full CMP recipe registry while one uniquely identified
      // animated control is waiting to become a viewport hit target.
      prioritizedRecipeId = !incompleteScopedSweep && viewportPendingRecipeIds.length === 1
        ? viewportPendingRecipeIds[0]
        : undefined;
    }
    if (Date.now() >= deadlineAtMs) break;
    const remainingMs = Math.max(0, deadlineAtMs - Date.now());
    const wakeAfterMs = Math.min(prioritizedRecipeId || match ? 25 : 150, remainingMs);
    if (discovery) {
      await discovery.waitForSignal(attemptRevision, wakeAfterMs, signal);
    } else {
      await waitForDelay(Math.min(25, wakeAfterMs), signal).catch(() => undefined);
    }
  } while (Date.now() <= deadlineAtMs);
  return sawAmbiguousActionableSet ? { status: "ambiguous" } : { status: "not_found" };
}

async function preActionRequirementSatisfied(
  scope: Page | Frame,
  recipe: PostRefusalActionRecipe,
): Promise<boolean> {
  const requirement = recipe.preActionRequirement;
  if (!requirement) return true;
  if (requirement.kind !== "necessary_only_preferences_selected") return false;
  const required = scope.locator(requirement.requiredCheckedSelector);
  const requiredCount = await required.count().catch(() => 0);
  if (requiredCount !== 1 || !await required.first().isChecked().catch(() => false)) return false;
  return await scope.locator(requirement.disallowedCheckedSelector).count().catch(() => 1) === 0;
}

async function waitForDeterministicOrCanonicalRecipe(
  page: Page,
  recipes: PostRefusalActionRecipe[],
  timeoutMs: number,
  signal?: AbortSignal,
  reportDiagnostic?: ResolverDiagnosticReporter,
  discovery?: ConsentActionDiscovery,
  retainedNativeSelector?: RetainedNativeConsentSelector,
): Promise<DeterministicRecipeResolution> {
  const deadlineAtMs = Date.now() + timeoutMs;
  let diagnosticGeometry: ConsentControlGeometryArtifact | undefined;
  let sawAmbiguousResolution = false;
  let geometryCmpName: string | undefined;
  const rememberCmp = (name: string) => { geometryCmpName = name; };
  let firstPass = true;
  do {
    if (signal?.aborted) return { status: "aborted" };
    const runtimeRecipes = await resolveActiveRuntimeRecipes(page, recipes, discovery);

    // Runtime recognition routes, but never authorizes, the full registered
    // control check. Preserve time for a loaded OneTrust button before broad
    // geometry can occupy the renderer inside this same search deadline.
    if (firstPass && runtimeRecipes.length === 1 && runtimeRecipes[0]?.cmpId === "OneTrust") {
      const namedBudgetMs = Math.min(750, Math.max(0, deadlineAtMs - Date.now()));
      if (namedBudgetMs > 0) {
        const namedResolution = await waitForDeterministicRecipe(
          page, runtimeRecipes, namedBudgetMs, signal, reportDiagnostic, discovery,
        );
        if (namedResolution.status === "found" || namedResolution.status === "aborted") return namedResolution;
        if (namedResolution.status === "ambiguous") sawAmbiguousResolution = true;
      }
    }

    // Preserve the live canonical path even when a named CMP was identified.
    // DOM-only fingerprints from the existing geometry pass route subsequent
    // sweeps; recognition does not grant permission or confirm a decision.
    const canonicalBudgetMs = Math.min(firstPass ? 1_000 : 750, Math.max(0, deadlineAtMs - Date.now()));
    if (canonicalBudgetMs <= 0) break;
    const canonicalResolution = await waitForCanonicalRejectControlRecipe(
      page, canonicalBudgetMs, signal, recipes, reportDiagnostic, discovery,
      rememberCmp, deadlineAtMs, retainedNativeSelector,
    );
    firstPass = false;
    diagnosticGeometry = canonicalResolution.diagnosticGeometry ?? diagnosticGeometry;
    if (canonicalResolution.status === "found" || canonicalResolution.status === "aborted") return canonicalResolution;
    if (canonicalResolution.status === "ambiguous") sawAmbiguousResolution = true;
    const namedBudgetMs = Math.min(750, Math.max(0, deadlineAtMs - Date.now()));
    if (namedBudgetMs <= 0) break;

    const namedResolution = await waitForDeterministicRecipe(
      page, prioritizeConsentActionRecipes(recipes, runtimeRecipes, geometryCmpName),
      namedBudgetMs, signal, reportDiagnostic, discovery, false, deadlineAtMs,
    );
    if (namedResolution.status === "found" || namedResolution.status === "aborted") return namedResolution;
    if (namedResolution.status === "ambiguous") sawAmbiguousResolution = true;
  } while (Date.now() < deadlineAtMs);
  // No unbudgeted all-registry sweep after the resolver deadline.
  return { status: sawAmbiguousResolution ? "ambiguous" : "not_found", ...(diagnosticGeometry ? { diagnosticGeometry } : {}) };
}

async function waitForCanonicalRejectControlRecipe(
  page: Page,
  timeoutMs: number,
  signal?: AbortSignal,
  registeredRecipes: PostRefusalActionRecipe[] = [],
  reportDiagnostic?: ResolverDiagnosticReporter,
  discovery?: ConsentActionDiscovery,
  onCmpDetected?: (name: string) => void,
  outerDeadlineAtMs?: number,
  retainedNativeSelector?: RetainedNativeConsentSelector,
): Promise<DeterministicRecipeResolution> {
  const deadlineAtMs = Date.now() + timeoutMs;
  let diagnosticGeometry: ConsentControlGeometryArtifact | undefined;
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
    diagnosticGeometry = geometry ?? diagnosticGeometry;
    if (geometry?.cmp.name) onCmpDetected?.(geometry.cmp.name);
    const retainedCandidates = collapseEquivalentCanonicalRejectCandidates(geometry?.candidates.filter((candidate) =>
      candidate.actionType === "reject_all" &&
        hasActionControlStructure(candidate) &&
      candidate.decisionStatus === "confirmed_visible" &&
      candidate.layer === "first_layer" &&
      candidate.enabled &&
      candidate.intersectsViewport &&
      (candidate.classifierConfidence >= 0.8 ||
        REVIEWED_COOKIE_REJECT_CONTROLS.some(scope => scope.documentUrl === page.url() &&
          scope.controlSelector === candidate.selectorHint && normalizeControlLabel(scope.label) === candidate.normalizedLabel)) &&
      (candidate.consentContextConfirmed || geometry?.cmp.detected === true) &&
      Boolean(candidate.selectorHint)
    ) ?? []);
    const containerBoundCandidates = retainedCandidates.filter((candidate) =>
      Boolean(candidate.containerSelectorHint)
    );
    // Prefer an explicitly retained first-layer consent container when the
    // only competing candidates are unscoped page controls. Multiple scoped
    // Reject candidates remain ambiguous and fail closed.
    const candidates = containerBoundCandidates.length > 0
      ? containerBoundCandidates
      : retainedCandidates;
    const snapshot: ResolverDiagnosticSnapshot = canonicalResolverDiagnostic({
      geometry, action: "reject_all", actionableCount: candidates.length,
    });
    reportDiagnostic?.(snapshot);
    const bindingState = (state: typeof snapshot.state) => reportDiagnostic?.({ ...snapshot, state, actionableCount: 0 });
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
      const scopeResolution = exactSelectorScope(page, controlFrameUrl);
      if (scopeResolution.status === "ambiguous") {
        bindingState("scope_ambiguous");
        sawAmbiguousCanonicalControl = true;
        if (Date.now() >= deadlineAtMs) break;
        const waitMs = Math.min(150, Math.max(0, deadlineAtMs - Date.now()));
        if (discovery) await discovery.waitForSignal(attemptRevision, waitMs, signal);
        else await waitForDelay(Math.min(50, waitMs), signal).catch(() => undefined);
        continue;
      }
      if (scopeResolution.status === "not_found") { bindingState("frame_not_found"); continue; }
      const containerSelector = candidate.containerSelectorHint;
      const containers = containerSelector
        ? scopeResolution.scope.locator(containerSelector)
        : undefined;
      const containerCount = containers
        ? await containers.count().catch(() => 0)
        : 0;
      if (containerCount === 1 && !await consentScopePermitsInteraction(containers!.first())) { bindingState("scope_not_interactive"); continue; }
      const scopedControlSelector = containerSelector && containerCount === 1
        ? candidate.selectorHint === containerSelector ||
          candidate.selectorHint.startsWith(`${containerSelector} `)
          ? candidate.selectorHint
          : `:is(${candidate.selectorHint}):is(${containerSelector}, ${containerSelector} *)`
        : candidate.selectorHint;
      const controls = scopeResolution.scope.locator(scopedControlSelector);
      const controlCount = await controls.count().catch(() => 0);
      if (controlCount > 8) { bindingState("multiple_actionable"); return {
        status: "ambiguous",
        ...(diagnosticGeometry ? { diagnosticGeometry } : {}),
      }; }
      const exactControl = controlCount > 0 && retainedNativeSelector && scopeResolution.scope === page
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
        if (!(await normalizedLocatorLabels(control)).includes(candidate.normalizedLabel)) { failed("label_mismatch"); continue; }
        if (!await locatorHasViewportHitTarget(control, { deadlineAtMs: bindingDeadlineAtMs, signal, scope: scopeResolution.scope })) { failed("control_not_hit_target"); continue; }
        actionableControls.push(control);
      }
      if (actionableControls.length > 1) {
        bindingState("multiple_actionable");
        sawAmbiguousCanonicalControl = true;
        if (Date.now() >= deadlineAtMs) break;
        const waitMs = Math.min(150, Math.max(0, deadlineAtMs - Date.now()));
        if (discovery) await discovery.waitForSignal(attemptRevision, waitMs, signal);
        else await waitForDelay(Math.min(50, waitMs), signal).catch(() => undefined);
        continue;
      }
      if (actionableControls.length !== 1) { bindingState(failedStage); continue; }
      const candidateCmpName = await liveConsentActionCmp(actionableControls[0]!, registeredRecipes, bindingDeadlineAtMs);
      if (!candidate.consentContextConfirmed && !candidateCmpName) { bindingState("scope_not_interactive"); continue; }
      const geometryRegisteredCmpRecipe = selectCanonicalRejectConfirmationRecipe(registeredRecipes, candidateCmpName);
      const geometryCmpDefinition = KNOWN_CMP_REGISTRY.find(definition => definition.canonicalName === candidateCmpName);
      let visibleContainerCount = 0;
      if (containers && containerCount > 1 && containerCount <= 8) {
        for (let index = 0; index < containerCount; index += 1) {
          if (await containers.nth(index).isVisible().catch(() => false)) visibleContainerCount += 1;
        }
      }
      let candidateTransitionSurfaceSelector = candidate.selectorHint;
      if (containerSelector && (containerCount === 1 || visibleContainerCount === 1)) {
        candidateTransitionSurfaceSelector = containerSelector;
      } else if (!containerSelector) {
        const scopedAncestor = scopedAncestorSelector(candidate.selectorHint);
        if (
          scopedAncestor &&
          await scopeResolution.scope.locator(scopedAncestor).count().catch(() => 0) === 1
        ) {
          candidateTransitionSurfaceSelector = scopedAncestor;
        }
      }
      const useMainFrameCmpSurface = !containerSelector &&
        Boolean(geometryCmpDefinition?.domSelectors?.length);
      const transitionSurfaceSelector = useMainFrameCmpSurface
        ? geometryCmpDefinition!.domSelectors!.join(", ")
        : candidateTransitionSurfaceSelector;
      const bannerFrameUrl = useMainFrameCmpSurface ? undefined : controlFrameUrl;
      const registeredCmpRecipe = geometryRegisteredCmpRecipe;
      // Preserve the registered activation recipe for the reviewed contextual
      // necessary-only choice. A generic geometry recipe must not accidentally
      // bypass (or prevent) the named scope proof at the dispatch boundary.
      const necessaryOnlyPolicy = geometryCmpDefinition?.rejectLabelBoundNecessaryOnly;
      const unswNecessaryOnly = !controlFrameUrl && page.url() === UNSW_NECESSARY_ONLY_REJECT.documentUrl &&
        candidate.normalizedLabel === UNSW_NECESSARY_ONLY_REJECT.normalizedLabel;
      const registeredNecessaryOnly = registeredCmpRecipe && necessaryOnlyPolicy &&
        (necessaryOnlyPolicy.expectedNormalizedLabels.includes(candidate.normalizedLabel) || unswNecessaryOnly) &&
        await actionableControls[0]!.evaluate((element, selector) => element.matches(selector), necessaryOnlyPolicy.controlSelector).catch(() => false);
      const recipe: PostRefusalActionRecipe = registeredNecessaryOnly ? {
        ...registeredCmpRecipe!,
        controlExpectedNormalizedLabel: candidate.normalizedLabel,
        ...(controlFrameUrl ? {controlFrameUrl} : {}),
      } : {
        artifactVersion: "certscore.post_refusal_action_recipe.v1",
        recipeId: `canonical-control:reject:v2:${hashValue([
          candidate.normalizedLabel,
          candidate.selectorHint,
          transitionSurfaceSelector,
          controlFrameUrl ?? "main_frame",
          registeredCmpRecipe?.recipeId ?? "generic_confirmation",
        ].join("\n")).slice(0, 24)}`,
        ...(registeredCmpRecipe?.cmpId
          ? { cmpId: registeredCmpRecipe.cmpId }
          : candidateCmpName
            ? { cmpId: candidateCmpName }
            : {}),
        resolverMethod: registeredCmpRecipe?.resolverMethod ??
          "canonical_consent_control_registry_recipe",
        controlSelector: scopedControlSelector,
        controlExpectedNormalizedLabel: candidate.normalizedLabel,
        ...(controlFrameUrl ? { controlFrameUrl } : {}),
        bannerSelector: transitionSurfaceSelector,
        ...(bannerFrameUrl ? { bannerFrameUrl } : {}),
        confirmation: registeredCmpRecipe?.confirmation ?? (geometryCmpDefinition?.rejectConfirmation?.kind === "cmp_api_consent_state_changed"
          ? geometryCmpDefinition.rejectConfirmation : {
            kind: "canonical_reject_transition",
            controlSelector: scopedControlSelector,
            ...(controlFrameUrl ? { controlFrameUrl } : {}),
            bannerSelector: transitionSurfaceSelector,
            ...(bannerFrameUrl ? { bannerFrameUrl } : {}),
          }),
      };
      // Geometry can consume the inner discovery slice. Reuse remaining outer
      // search time for the complete uniqueness sweep, without extending it.
      const confirmationSearchMs = Math.min(750, Math.max(0, (outerDeadlineAtMs ?? deadlineAtMs) - Date.now()));
      if (confirmationSearchMs <= 0) { bindingState("binding_budget_exhausted"); break; }
      const resolved = await waitForDeterministicRecipe(
        page,
        [recipe],
        confirmationSearchMs,
        signal,
        reportDiagnostic,
        discovery,
        false,
        outerDeadlineAtMs ?? deadlineAtMs,
        Boolean(exactControl),
      );
      if (resolved.status === "found" && Date.now() >= (outerDeadlineAtMs ?? deadlineAtMs)) {
        bindingState("binding_budget_exhausted");
        break;
      }
      if (resolved.status === "ambiguous") {
        sawAmbiguousCanonicalControl = true;
      } else if (resolved.status !== "not_found") return {
          ...resolved,
          ...(resolved.status === "found" && exactControl && !resolved.recipe.controlFrameUrl
            ? { retainedNativeControl:exactControl } : {}),
          ...(diagnosticGeometry ? { diagnosticGeometry } : {}),
        };
    }
    if (Date.now() >= deadlineAtMs) break;
    const waitMs = Math.min(150, Math.max(0, deadlineAtMs - Date.now()));
    if (discovery) await discovery.waitForSignal(attemptRevision, waitMs, signal);
    else await waitForDelay(Math.min(50, waitMs), signal).catch(() => undefined);
  } while (Date.now() <= deadlineAtMs);
  return {
    status: sawAmbiguousCanonicalControl ? "ambiguous" : "not_found",
    ...(diagnosticGeometry ? { diagnosticGeometry } : {}),
  };
}

function selectCanonicalRejectConfirmationRecipe(
  registeredRecipes: PostRefusalActionRecipe[],
  detectedCmpName?: string,
): PostRefusalActionRecipe | undefined {
  if (detectedCmpName) {
    const detectedMatches = registeredRecipes.filter((recipe) =>
      recipe.cmpId?.toLowerCase() === detectedCmpName.toLowerCase()
    );
    if (detectedMatches.length === 1) return detectedMatches[0];
  }
  return undefined;
}

function validatedActionRecipes(input: PostRefusalObserverInput): PostRefusalActionRecipe[] {
  const recipes = input.recipeCandidates?.length ? input.recipeCandidates : [input.recipe];
  if (recipes.length > CONSENT_ACTION_RECIPE_CANDIDATE_MAX) {
    throw new Error(
      `Post-refusal recipe candidate set exceeds the bounded maximum of ${CONSENT_ACTION_RECIPE_CANDIDATE_MAX}.`,
    );
  }
  const recipeIds = new Set<string>();
  const selectors = new Set<string>();
  for (const recipe of recipes) {
    if (recipe.artifactVersion !== "certscore.post_refusal_action_recipe.v1") {
      throw new Error("Post-refusal recipe candidate has an unsupported contract version.");
    }
    if (!recipe.recipeId.trim() || recipe.recipeId.length > 160) {
      throw new Error("Post-refusal recipe candidate has an invalid recipe ID.");
    }
    if (!recipe.controlSelector.trim() || recipe.controlSelector.length > 500) {
      throw new Error("Post-refusal recipe candidate has an invalid deterministic selector.");
    }
    if (
      recipe.controlExpectedNormalizedLabel !== undefined &&
      (
        !recipe.controlExpectedNormalizedLabel.trim() ||
        recipe.controlExpectedNormalizedLabel.length > 240 ||
        recipe.controlExpectedNormalizedLabel !== normalizeControlLabel(recipe.controlExpectedNormalizedLabel)
      )
    ) {
      throw new Error("Post-refusal recipe candidate has an invalid normalized control label.");
    }
    if (recipe.confirmation.kind === "tcf_purposes_denied_or_cmp_storage_keys_changed") {
      const keys = recipe.confirmation.keys.map((key) => key.trim());
      if (
        keys.length === 0 ||
        keys.length > 8 ||
        keys.some((key) => !key || key.length > 160) ||
        new Set(keys).size !== keys.length
      ) {
        throw new Error("Post-refusal recipe candidate has invalid canonical CMP storage keys.");
      }
    }
    if (recipe.preActionRequirement) {
      const selectors = [
        recipe.preActionRequirement.requiredCheckedSelector,
        recipe.preActionRequirement.disallowedCheckedSelector,
      ];
      if (
        recipe.preActionRequirement.kind !== "necessary_only_preferences_selected" ||
        selectors.some((selector) => !selector.trim() || selector.length > 500)
      ) {
        throw new Error("Post-refusal recipe candidate has an invalid pre-action requirement.");
      }
    }
    if (recipe.confirmation.kind === "cmp_cookie_values_equal") {
      const cookies = recipe.confirmation.cookies;
      const identities = cookies.map(cookieExpectationKey);
      if (
        cookies.length === 0 ||
        cookies.length > 8 ||
        cookies.some((cookie) =>
          !cookie.name.trim() || cookie.name.length > 160 ||
          !cookie.path.startsWith("/") || cookie.path.length > 500 ||
          cookie.expectedValue.length > 240
        ) ||
        new Set(identities).size !== identities.length
      ) {
        throw new Error("Post-refusal recipe candidate has invalid canonical CMP refusal cookies.");
      }
    }
    if (
      recipe.confirmation.kind === "cmp_cookie_changed" &&
      (!recipe.confirmation.cookieName.trim() || recipe.confirmation.cookieName.length > 160)
    ) {
      throw new Error("Post-refusal recipe candidate has an invalid canonical CMP consent cookie.");
    }
    const selectorIdentity = [
      recipe.controlSelector,
      recipe.cmpId ?? "",
      ...(recipe.runtimeUrlPatternSources ?? []),
    ].join("\n");
    if (recipeIds.has(recipe.recipeId) || selectors.has(selectorIdentity)) {
      throw new Error("Post-refusal recipe candidates must have unique IDs and selectors.");
    }
    recipeIds.add(recipe.recipeId);
    selectors.add(selectorIdentity);
  }
  return recipes;
}

function validatedRecipeSetId(recipeSetId: string | undefined): string {
  const normalized = recipeSetId?.trim();
  if (!normalized || normalized.length > 160) {
    throw new Error("Multiple post-refusal recipes require a bounded recipeSetId.");
  }
  return normalized;
}

function candidateSetResolverMethod(
  recipes: PostRefusalActionRecipe[],
): NonNullable<PostRefusalActionRecipe["resolverMethod"]> {
  return recipes.every((recipe) => recipe.resolverMethod === "tcf_api_cmp_registry_recipe")
    ? "tcf_api_cmp_registry_recipe"
    : recipes.every((recipe) => recipe.resolverMethod === "cmp_registry_recipe")
      ? "cmp_registry_recipe"
      : recipes.every((recipe) => recipe.resolverMethod === "local_fixture_recipe")
        ? "local_fixture_recipe"
      : "canonical_consent_control_registry_recipe";
}

type CmpCookieValueExpectation = Extract<
  PostRefusalActionRecipe["confirmation"],
  { kind: "cmp_cookie_values_equal" }
>["cookies"][number];

function cookieExpectationKey(expectation: CmpCookieValueExpectation): string {
  return `${expectation.name}\n${expectation.path}`;
}

async function exactCmpCookieStates(
  context: BrowserContext,
  pageUrl: string,
  expectations: CmpCookieValueExpectation[],
) {
  const targetHostname = new URL(pageUrl).hostname.toLowerCase();
  const cookies = await context.cookies(pageUrl);
  return Object.fromEntries(expectations.map((expectation) => {
    const candidates = cookies.filter((cookie) =>
      cookie.name === expectation.name &&
      cookie.path === expectation.path &&
      cookie.domain.toLowerCase().replace(/^\./, "") === targetHostname
    );
    const cookie = candidates.length === 1 ? candidates[0] : undefined;
    if (!cookie) return [cookieExpectationKey(expectation), undefined];
    const identityHash = hashValue(JSON.stringify([
      cookie.name,
      cookie.domain,
      cookie.path,
      cookie.partitionKey ?? "",
    ]));
    const valueHash = hashValue(cookie.value);
    return [cookieExpectationKey(expectation), {
      identityHash,
      stateHash: hashValue(`${identityHash}\n${valueHash}`),
      value: cookie.value,
      valueHash,
    }];
  })) as Record<string, {
    identityHash: string;
    stateHash: string;
    value: string;
    valueHash: string;
  } | undefined>;
}

async function waitForRefusalConfirmation(
  context: BrowserContext,
  page: Page,
  confirmation: PostRefusalActionRecipe["confirmation"],
  baseline: RefusalConfirmationBaseline,
  actionDispatchedAtEpochMs: number,
  timeoutMs: number,
  signal?: AbortSignal,
  onDecisionObserved?: (state: SemanticState) => void,
  diagnostics?: { pass: () => void; reason: (reason: ConsentConfirmationReason) => void },
  controlFrameUrl?: string,
  boundStorageScope = false,
  trustArcReadAllowed?: () => boolean,
  onTrustArcReceipt?: (receipt: TrustArcRejectReceipt) => void,
): Promise<RefusalConfirmationState | undefined> {
  let osanoReceiptAttempted = false;
  const boundScope = exactSelectorScope(page, controlFrameUrl);
  if (boundScope.status !== "found") return undefined;
  const semanticScope = boundScope.scope;
  const storageScope = boundStorageScope ? semanticScope : page;
  if (confirmation.kind === "canonical_reject_transition") {
    if (baseline.kind !== "canonical_reject_transition" || !baseline.controlVisible || !baseline.surfacePresent) return undefined;
    const scope = exactSelectorScope(page, confirmation.controlFrameUrl);
    if (scope.status !== "found") return undefined;
    const deadlineAtMs = Date.now() + timeoutMs;
    let firstRead = true;
    while (firstRead || Date.now() <= deadlineAtMs) {
      firstRead = false;
      diagnostics?.pass();
      if (signal?.aborted) { diagnostics?.reason("confirmation_aborted"); return undefined; }
      const state = await verifiedCanonicalStateWrite({
        context, scope: scope.scope, actionAt: actionDispatchedAtEpochMs,
        afterSequence: baseline.lastSequence,
        complianzControlBound: baseline.complianzControlBound,
        klaroBaseline: baseline.klaroBaseline,
        registeredKeys: confirmation.registeredStateKeys,
        baselineStateHashes: baseline.canonicalStorageStateHashes,
        onDiagnostic: diagnostics?.reason,
      });
      if (state) onDecisionObserved?.(state);
      if (state && state.decision !== "denied") diagnostics?.reason("opposite_or_mixed_decision");
      if (state?.decision === "denied" &&
        normalizeTargetUrl(page.url()) === normalizeTargetUrl(baseline.pageUrl)) {
        return { stateHash: state.stateHash, key: state.key, observedAtEpochMs: state.observedAtEpochMs,
          ...(state.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:state.cookieYesLegacyReceiptEvidence} : {}),
          ...(state.complianzReceiptEvidence ? {complianzReceiptEvidence:state.complianzReceiptEvidence} : {}),
          ...(state.osanoReceiptEvidence ? {osanoReceiptEvidence:state.osanoReceiptEvidence} : {}),
          witnessType: "canonical_refusal_state",
          expectedState: "canonical_denied_consent_decision_written_after_action" };
      }
      if (Date.now() >= deadlineAtMs) return undefined;
      await waitForDelay(25, signal).catch(() => undefined);
    }
    return undefined;
  }
  if (confirmation.kind === "cmp_cookie_values_equal") {
    const deadlineAtMs = Date.now() + timeoutMs;
    let firstRead = true;
    while (firstRead || Date.now() <= deadlineAtMs) {
      firstRead = false;
      diagnostics?.pass();
      if (signal?.aborted) { diagnostics?.reason("confirmation_aborted"); return undefined; }
      if (baseline.kind !== "cmp_cookie_values_equal") return undefined;
      const states = await exactCmpCookieStates(context, page.url(), confirmation.cookies);
      const complete = confirmation.cookies.every((expectation) => {
        const state = states[cookieExpectationKey(expectation)];
        return state?.value === expectation.expectedValue;
      });
      const changedAfterAction = confirmation.cookies.some((expectation) => {
        const key = cookieExpectationKey(expectation);
        return states[key]?.stateHash !== baseline.stateHashes[key];
      });
      if (complete && changedAfterAction) {
        return {
          stateHash: hashValue(JSON.stringify(confirmation.cookies.map((expectation) => {
            const state = states[cookieExpectationKey(expectation)]!;
            return [expectation.name, expectation.path, state.identityHash, state.valueHash];
          }))),
          witnessType: "cmp_cookie_state",
          key: confirmation.cookies.map((expectation) => expectation.name).join(",").slice(0, 180),
          expectedState: "canonical_cmp_refusal_cookie_values_written_after_reject",
        };
      }
      if (Date.now() >= deadlineAtMs) return undefined;
      await waitForDelay(25, signal).catch(() => undefined);
    }
    return undefined;
  }

  if (confirmation.kind === "cmp_cookie_changed") {
    if (baseline.kind !== "cmp_cookie_changed") return undefined;
    const deadlineAtMs = Date.now() + timeoutMs;
    let firstRead = true;
    while (firstRead || Date.now() <= deadlineAtMs) {
      firstRead = false;
      diagnostics?.pass();
      if (signal?.aborted) { diagnostics?.reason("confirmation_aborted"); return undefined; }
      const currentCookieState = baseline.cookieYesLegacyBaseline ? undefined : await cmpCookieState(context, confirmation.cookieName);
      if (baseline.cookieYesLegacyBaseline || (currentCookieState && currentCookieState.stateHash !== baseline.cookieStateHash)) {
        const semantic = await verifiedCookieDecision({ context, scope: semanticScope,
            cookieName: confirmation.cookieName, cookieYesLegacyBaseline: baseline.cookieYesLegacyBaseline,
            actionAt: actionDispatchedAtEpochMs, onDiagnostic: diagnostics?.reason });
          if (semantic) onDecisionObserved?.(semantic);
          if (semantic?.decision === "denied") return {
            stateHash: semantic.stateHash, key: semantic.key, observedAtEpochMs: semantic.observedAtEpochMs,
            ...(semantic.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:semantic.cookieYesLegacyReceiptEvidence} : {}),
            ...(semantic.complianzReceiptEvidence ? {complianzReceiptEvidence:semantic.complianzReceiptEvidence} : {}),
            ...(semantic.osanoReceiptEvidence ? {osanoReceiptEvidence:semantic.osanoReceiptEvidence} : {}),
            ...(semantic.oneTrustGroupEvidence ? { oneTrustGroupEvidence: semantic.oneTrustGroupEvidence } : {}),
            witnessType: "cmp_cookie_state", expectedState: "canonical_cmp_denied_decision_after_action",
          };
      }
      if (Date.now() >= deadlineAtMs) return undefined;
      await waitForDelay(25, signal).catch(() => undefined);
    }
    return undefined;
  }

  if (confirmation.kind === "cmp_cookie_names_changed") {
    if (baseline.kind !== "cmp_cookie_names_changed") return undefined;
    const deadlineAtMs = Date.now() + timeoutMs;
    let firstRead = true;
    while (firstRead || Date.now() <= deadlineAtMs) {
      firstRead = false;
      diagnostics?.pass();
      if (signal?.aborted) { diagnostics?.reason("confirmation_aborted"); return undefined; }
      for (const cookieName of confirmation.cookieNames.slice(0, 8)) {
        const currentCookieState = await cmpCookieState(context, cookieName);
        if (currentCookieState && currentCookieState.stateHash !== baseline.cookieStateHashes[cookieName]) {
          const semantic = await verifiedCookieDecision({ context, scope: semanticScope,
            cookieName, actionAt: actionDispatchedAtEpochMs });
          if (semantic) onDecisionObserved?.(semantic);
          if (semantic?.decision === "denied") return {
            stateHash: semantic.stateHash, key: semantic.key, observedAtEpochMs: semantic.observedAtEpochMs,
            ...(semantic.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:semantic.cookieYesLegacyReceiptEvidence} : {}),
            ...(semantic.complianzReceiptEvidence ? {complianzReceiptEvidence:semantic.complianzReceiptEvidence} : {}),
            ...(semantic.osanoReceiptEvidence ? {osanoReceiptEvidence:semantic.osanoReceiptEvidence} : {}),
            ...(semantic.oneTrustGroupEvidence ? { oneTrustGroupEvidence: semantic.oneTrustGroupEvidence } : {}),
            witnessType: "cmp_cookie_state", expectedState: "canonical_cmp_denied_decision_after_action",
          };
        }
      }
      if (Date.now() >= deadlineAtMs) return undefined;
      await waitForDelay(25, signal).catch(() => undefined);
    }
    return undefined;
  }

  if (confirmation.kind === "cmp_api_consent_state_changed") {
    if (baseline.kind !== confirmation.kind) return undefined;
    const deadlineAtMs = Date.now() + timeoutMs;
    let firstRead = true;
    while (firstRead || Date.now() <= deadlineAtMs) {
      firstRead = false;
      diagnostics?.pass();
      if (signal?.aborted) { diagnostics?.reason("confirmation_aborted"); return undefined; }
      const snapshot = await readCmpApiConsentSnapshot(semanticScope, confirmation.provider, diagnostics?.reason,
        confirmation.provider === "cookie_information" ? {actionDispatchedAtEpochMs} : undefined);
      const eligibility = snapshot && evaluateCmpApiConfirmation({provider: confirmation.provider,
        baseline, snapshot, decision: "denied", actionDispatchedAtEpochMs});
      if (eligibility && !eligibility.eligible) diagnostics?.reason(eligibility.reason);
      if (snapshot && eligibility?.eligible) {
        return {
          stateHash: hashValue(snapshot.canonicalState),
          witnessType: "cmp_api_state",
          key: confirmation.provider,
          expectedState: "all_configurable_purposes_denied_after_reject",
        };
      }
      // A complete fresh cookie receipt can witness an unexposed duplicate
      // store. Never override a fresh contradictory/malformed API event, a
      // changed API binding, or an unsupported TCF scope.
      if (!osanoReceiptAttempted && confirmation.provider === "osano" && baseline.osanoReceiptBaseline && snapshot &&
        snapshot.eventSequence === baseline.eventSequence && snapshot.configurationSha256 === baseline.configurationSha256) {
        osanoReceiptAttempted = true;
        const receipt = await readVerifiedOsanoReceipt(context, semanticScope, baseline.osanoReceiptBaseline, actionDispatchedAtEpochMs, diagnostics?.reason);
        if (receipt) onDecisionObserved?.(receipt);
        if (receipt?.decision === "denied") return {...receipt, witnessType:"cmp_cookie_state", expectedState:"canonical_cmp_denied_decision_after_action"};
        if (receipt) diagnostics?.reason("opposite_or_mixed_decision");
      }
      if (Date.now() >= deadlineAtMs) return undefined;
      await waitForDelay(25, signal).catch(() => undefined);
    }
    return undefined;
  }

  if (confirmation.kind === "local_storage_equals") {
    const value = await waitForLocalStorageValue(
      storageScope,
      confirmation.key,
      confirmation.expectedValue,
      baseline.kind === "local_storage_equals" ? baseline.lastSequence : 0,
      actionDispatchedAtEpochMs,
      timeoutMs,
      signal,
      diagnostics?.pass,
    );
    return value === undefined
      ? undefined
      : {
          stateHash: hashValue(value),
          observedAtEpochMs: matchingStateWriteTime(await readActionStateWrites(storageScope), confirmation.key, value, actionDispatchedAtEpochMs, "local_storage"),
          witnessType: "cmp_storage_state",
          key: confirmation.key,
          expectedState: confirmation.expectedValue,
        };
  }

  const purposeIds = (confirmation.purposeIds?.length ? confirmation.purposeIds : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    .filter((purposeId) => Number.isInteger(purposeId) && purposeId > 0 && purposeId <= 24);
  const deadlineAtMs = Date.now() + timeoutMs;
  const readCookieBranch=createConsentCookieReadGate<RefusalConfirmationState>(
    'cookieName' in confirmation?confirmation.cookieName:undefined,
    'oneTrustBaseline' in baseline?baseline.oneTrustBaseline:undefined,
    ()=>receiptCaptureToken(semanticScope)?.capture.markObservationsTruncated());
  let firstRead = true;
  while (firstRead || Date.now() <= deadlineAtMs) {
    firstRead = false;
      diagnostics?.pass();
    if (signal?.aborted) { diagnostics?.reason("confirmation_aborted"); return undefined; }
    const baselineSnapshot = "snapshot" in baseline ? baseline.snapshot : undefined;
    const tcfRead = readTcfData(semanticScope).then((snapshot): RefusalConfirmationState | undefined => {
      if (!snapshot?.success || snapshot.eventStatus !== "useractioncomplete" || !purposeIds.length ||
        !purposeIds.every(id => snapshot.purposeConsents[String(id)] === false) ||
        (baselineSnapshot !== undefined && tcfSnapshotFingerprint(snapshot) === tcfSnapshotFingerprint(baselineSnapshot))) return undefined;
      return {stateHash: snapshot.tcStringHash ?? hashValue(JSON.stringify(snapshot.purposeConsents)),
        witnessType: "tcf_user_action_complete", tcfApiSource: snapshot.apiSource,
        tcfPurposeEvidence: snapshot.purposeEvidence, expectedState: "all_configured_purposes_denied"};
    });
    let decoded: SemanticState | undefined;
    const cookieRead = (): Promise<RefusalConfirmationState | undefined> => readCookieBranch(async () => {
      if (confirmation.kind !== "tcf_purposes_denied_or_cmp_cookie_changed" || baseline.kind !== confirmation.kind) return undefined;
      if (confirmation.cookieName === "CookieInformationConsent") {
        const before = baseline.cookieInformationBaseline;
        if (!before) return undefined;
        const current = await readCmpApiConsentSnapshot(semanticScope, "cookie_information", diagnostics?.reason, {actionDispatchedAtEpochMs});
        if (!current) return undefined;
        const eligibility = evaluateCmpApiConfirmation({
          provider: "cookie_information", baseline: before, snapshot: current, decision: "denied", actionDispatchedAtEpochMs,
        });
        if (!eligibility.eligible) {
          diagnostics?.reason(eligibility.reason);
          return undefined;
        }
        return {stateHash: hashValue(current.canonicalState), witnessType: "cmp_api_state", key: "cookie_information",
          apiEventWitnessAtEpochMs: current.eventObservedAtEpochMs,
          expectedState: "all_configurable_purposes_denied_after_reject"};
      }
      if (confirmation.cookieName === "notice_gdpr_prefs" && !controlFrameUrl &&
          TRUSTARC_REJECT_COOKIE_DOMAINS.has(page.url()) && trustArcReadAllowed?.()) {
        const receipt = await readTrustArcRejectReceipt(context, page, actionDispatchedAtEpochMs);
        // Initial reads must finish inside the existing confirmation deadline.
        // The terminal reader independently enforces the action-window deadline.
        if (receipt && !signal?.aborted && trustArcReadAllowed() &&
            (timeoutMs === 0 || Date.now() <= deadlineAtMs)) {
          onTrustArcReceipt?.(receipt);
          decoded = receipt;
        }
      } else if (confirmation.cookieName === "OptanonConsent" && baseline.oneTrustBaseline?.status === "verified") {
        decoded = await verifiedChangedOneTrustDecision({context, scope: semanticScope, cookieName: confirmation.cookieName,
          actionAt: actionDispatchedAtEpochMs, oneTrustBaseline: baseline.oneTrustBaseline, onDiagnostic: diagnostics?.reason});
      } else {
        const currentCookieState = await cmpCookieState(context, confirmation.cookieName);
        if (!currentCookieState || currentCookieState.stateHash === baseline.cookieStateHash) { diagnostics?.reason(currentCookieState ? "no_fresh_decision" : "receipt_missing"); return undefined; }
        decoded = await verifiedCookieDecision({context, scope: semanticScope, cookieName: confirmation.cookieName,
          actionAt: actionDispatchedAtEpochMs, oneTrustBaseline: baseline.oneTrustBaseline, onDiagnostic: diagnostics?.reason});
      }
      if (decoded?.decision !== "denied") { if (decoded) diagnostics?.reason("opposite_or_mixed_decision"); return undefined; }
      return {stateHash: decoded.stateHash, key: decoded.key, observedAtEpochMs: decoded.observedAtEpochMs,
        ...(decoded.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:decoded.cookieYesLegacyReceiptEvidence} : {}),
        ...(decoded.complianzReceiptEvidence ? {complianzReceiptEvidence:decoded.complianzReceiptEvidence} : {}),
        ...(decoded.osanoReceiptEvidence ? {osanoReceiptEvidence:decoded.osanoReceiptEvidence} : {}),
        ...(decoded.oneTrustGroupEvidence ? {oneTrustGroupEvidence: decoded.oneTrustGroupEvidence} : {}),
        witnessType: "cmp_cookie_state", expectedState: "canonical_cmp_denied_decision_after_action"};
    });
    // OneTrust/Cookie Information receipt verification cannot sit behind a
    // silent 250 ms TCF callback during the final 250 ms of the existing window.
    const result = await firstVerifiedConsentRead([tcfRead, cookieRead()]);
    if (decoded && (!result || result.witnessType === "cmp_cookie_state")) onDecisionObserved?.(decoded);
    if (result) return result;
    if (
      confirmation.kind === "tcf_purposes_denied_or_cmp_storage_changed" &&
      baseline.kind === "tcf_purposes_denied_or_cmp_storage_changed"
    ) {
      const writes = await readStorageWrites(storageScope);
      const freshCanonicalWrite = writes.some((write) =>
        write.sequence > baseline.lastSequence &&
        write.observedAtEpochMs >= actionDispatchedAtEpochMs &&
        write.storageType === confirmation.storageType &&
        write.name === confirmation.key
      );
      if (freshCanonicalWrite) {
        const currentStorageStateHash = await cmpStorageStateHash(
          storageScope,
          confirmation.storageType,
          confirmation.key,
        );
        if (
          currentStorageStateHash !== undefined &&
          currentStorageStateHash !== baseline.storageStateHash
        ) {
          const semantic = await verifiedCanonicalStateWrite({ context, scope: semanticScope,
            actionAt: actionDispatchedAtEpochMs, registeredKeys: [confirmation.key] });
          if (semantic) onDecisionObserved?.(semantic);
          if (semantic?.decision === "denied" && semantic.key === confirmation.key) return {
            stateHash: semantic.stateHash, key: semantic.key, observedAtEpochMs: semantic.observedAtEpochMs,
            ...(semantic.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:semantic.cookieYesLegacyReceiptEvidence} : {}),
            ...(semantic.complianzReceiptEvidence ? {complianzReceiptEvidence:semantic.complianzReceiptEvidence} : {}),
            ...(semantic.osanoReceiptEvidence ? {osanoReceiptEvidence:semantic.osanoReceiptEvidence} : {}),
            ...(semantic.oneTrustGroupEvidence ? { oneTrustGroupEvidence: semantic.oneTrustGroupEvidence } : {}),
            witnessType: "cmp_storage_state", expectedState: "canonical_cmp_denied_decision_after_action",
          };
        }
      }
    }
    if (
      confirmation.kind === "tcf_purposes_denied_or_cmp_storage_keys_changed" &&
      baseline.kind === "tcf_purposes_denied_or_cmp_storage_keys_changed"
    ) {
      const canonicalKeys = confirmation.keys.slice(0, 8);
      const writes = await readStorageWrites(storageScope);
      const freshlyWrittenKeys = new Set(writes.flatMap((write) =>
        write.sequence > baseline.lastSequence &&
          write.observedAtEpochMs >= actionDispatchedAtEpochMs &&
          write.storageType === confirmation.storageType &&
          canonicalKeys.includes(write.name)
          ? [write.name]
          : []
      ));
      for (const key of canonicalKeys) {
        if (!freshlyWrittenKeys.has(key)) continue;
        const currentStorageStateHash = await cmpStorageStateHash(
          storageScope,
          confirmation.storageType,
          key,
        );
        if (
          currentStorageStateHash !== undefined &&
          currentStorageStateHash !== baseline.storageStateHashes[key]
        ) {
          const semantic = await verifiedCanonicalStateWrite({ context, scope: semanticScope,
            actionAt: actionDispatchedAtEpochMs, registeredKeys: confirmation.keys });
          if (semantic) onDecisionObserved?.(semantic);
          if (semantic?.decision === "denied" && semantic.key === key) return {
            stateHash: semantic.stateHash, key: semantic.key, observedAtEpochMs: semantic.observedAtEpochMs,
            ...(semantic.cookieYesLegacyReceiptEvidence ? {cookieYesLegacyReceiptEvidence:semantic.cookieYesLegacyReceiptEvidence} : {}),
            ...(semantic.complianzReceiptEvidence ? {complianzReceiptEvidence:semantic.complianzReceiptEvidence} : {}),
            ...(semantic.osanoReceiptEvidence ? {osanoReceiptEvidence:semantic.osanoReceiptEvidence} : {}),
            ...(semantic.oneTrustGroupEvidence ? { oneTrustGroupEvidence: semantic.oneTrustGroupEvidence } : {}),
            witnessType: "cmp_storage_state", expectedState: "canonical_cmp_denied_decision_after_action",
          };
        }
      }
    }
    if (Date.now() >= deadlineAtMs) return undefined;
    await waitForDelay(25, signal).catch(() => undefined);
  }
  return undefined;
}

async function readCaptureRefusalConfirmationBaseline(
  context: BrowserContext,
  page: Page,
  confirmation: PostRefusalActionRecipe["confirmation"],
  control: Locator,
  controlFrameUrl?: string,
  boundStorageScope = false,
  onDiagnostic?: (reason: import("@certscore/contracts").ConsentConfirmationReason) => void,
  boundControl?: ElementHandle<HTMLElement | SVGElement>,
): Promise<RefusalConfirmationBaseline> {
  const boundScope = exactSelectorScope(page, controlFrameUrl);
  if (boundScope.status !== "found") throw new Error("confirmation_control_frame_unavailable");
  const semanticScope = boundScope.scope;
  const storageScope = boundStorageScope ? semanticScope : page;
  if (confirmation.kind === "canonical_reject_transition") {
    const resolvedScope = exactSelectorScope(page, confirmation.controlFrameUrl);
    const scope = resolvedScope.status === "found" ? resolvedScope.scope : page;
    const [controlVisible, surfacePresent, bannerStateHash, writes, canonicalStorageStateHashes] = await Promise.all([
      locatorIsVisible(page, confirmation.controlSelector, confirmation.controlFrameUrl),
      canonicalTransitionSurfacePresent(page, confirmation, control),
      visibleLocatorStateHash(page, confirmation.bannerSelector, confirmation.bannerFrameUrl),
      readStorageWrites(scope),
      canonicalConsentStorageStateHashes(scope),
    ]);
    return {
      kind: "canonical_reject_transition",
      canonicalStorageStateHashes,
      controlVisible,
      surfacePresent,
      complianzControlBound: confirmation.controlSelector.includes(".cmplz-") && await isComplianzControl(control),
      klaroBaseline: /#klaro-cookie-notice\b/.test(confirmation.controlSelector)
        ? await captureKlaroBaseline(control, "reject") : undefined,
      ...(bannerStateHash ? { bannerStateHash } : {}),
      lastSequence: writes.at(-1)?.sequence ?? 0,
      pageUrl: page.url(),
    };
  }
  if (confirmation.kind === "cmp_cookie_values_equal") {
    const states = await exactCmpCookieStates(context, page.url(), confirmation.cookies);
    return {
      kind: "cmp_cookie_values_equal",
      stateHashes: Object.fromEntries(confirmation.cookies.map((expectation) => {
        const key = cookieExpectationKey(expectation);
        return [key, states[key]?.stateHash];
      })),
    };
  }
  if (confirmation.kind === "cmp_cookie_changed") {
    const cookies = context.cookies();
    const [state, cookieYesLegacyBaseline] = await Promise.all([
      cmpCookieState(context, confirmation.cookieName, cookies),
      confirmation.cookieName === "cookieyes-consent" ? captureCookieYesConfirmationBaseline(semanticScope, control, cookies) : undefined,
    ]);
    return {kind: "cmp_cookie_changed", cookieStateHash: state?.stateHash, cookieYesLegacyBaseline};
  }
  if (confirmation.kind === "cmp_cookie_names_changed") {
    const cookieNames = confirmation.cookieNames.slice(0, 8);
    return {
      kind: "cmp_cookie_names_changed",
      cookieStateHashes: Object.fromEntries(await Promise.all(cookieNames.map(async (cookieName) => [
        cookieName,
        await cmpCookieState(context, cookieName).then((state) => state?.stateHash),
      ] as const))),
    };
  }
  if (confirmation.kind === "cmp_api_consent_state_changed") {
    const [snapshot, osanoReceiptBaseline] = await Promise.all([
      readCmpApiConsentSnapshot(semanticScope, confirmation.provider, onDiagnostic,
        confirmation.provider === "cookie_information" ? {control: boundControl ?? control} : undefined),
      confirmation.provider === "osano" ? captureOsanoReceiptBaseline(context, semanticScope, control) : undefined,
    ]);
    return {
      kind: confirmation.kind,
      canonicalState: snapshot?.canonicalState,
      ...(osanoReceiptBaseline ? {osanoReceiptBaseline} : {}),
      configurationSha256: snapshot?.configurationSha256,
      eventSequence: snapshot?.eventSequence ?? 0,
    };
  }
  if (confirmation.kind === "local_storage_equals") {
    return {
      kind: "local_storage_equals",
      lastSequence: (await readStorageWrites(storageScope)).at(-1)?.sequence ?? 0,
    };
  }
  if (confirmation.kind === "tcf_purposes_denied_or_cmp_cookie_changed") {
    const [snapshot, cookieStateHash, oneTrustBaseline, cookieInformationBaseline] = await Promise.all([
      readTcfData(semanticScope).catch(() => undefined),
      cmpCookieState(context, confirmation.cookieName).then((state) => state?.stateHash),
      confirmation.cookieName === "OptanonConsent" ? captureOneTrustBaseline(context, semanticScope) : undefined,
      confirmation.cookieName === "CookieInformationConsent"
        ? readCmpApiConsentSnapshot(semanticScope, "cookie_information", onDiagnostic, {control: boundControl ?? control})
        : undefined,
    ]);
    return {
      kind: "tcf_purposes_denied_or_cmp_cookie_changed",
      snapshot,
      cookieStateHash,
      oneTrustBaseline,
      cookieInformationBaseline,
    };
  }
  if (confirmation.kind === "tcf_purposes_denied_or_cmp_storage_changed") {
    const [snapshot, storageStateHash, writes] = await Promise.all([
      readTcfData(semanticScope).catch(() => undefined),
      cmpStorageStateHash(storageScope, confirmation.storageType, confirmation.key),
      readStorageWrites(storageScope),
    ]);
    return {
      kind: "tcf_purposes_denied_or_cmp_storage_changed",
      snapshot,
      storageStateHash,
      lastSequence: writes.at(-1)?.sequence ?? 0,
    };
  }
  if (confirmation.kind === "tcf_purposes_denied_or_cmp_storage_keys_changed") {
    const canonicalKeys = confirmation.keys.slice(0, 8);
    const [snapshot, storageStateEntries, writes] = await Promise.all([
      readTcfData(semanticScope).catch(() => undefined),
      Promise.all(canonicalKeys.map(async (key) => [
        key,
        await cmpStorageStateHash(storageScope, confirmation.storageType, key),
      ] as const)),
      readStorageWrites(storageScope),
    ]);
    return {
      kind: "tcf_purposes_denied_or_cmp_storage_keys_changed",
      snapshot,
      storageStateHashes: Object.fromEntries(storageStateEntries),
      lastSequence: writes.at(-1)?.sequence ?? 0,
    };
  }
  return {
    kind: "tcf_purposes_denied",
    snapshot: await readTcfData(semanticScope).catch(() => undefined),
  };
}

async function locatorIsVisible(
  page: Page,
  selector: string,
  childFrameUrl?: string,
): Promise<boolean> {
  const scopeResolution = exactSelectorScope(page, childFrameUrl);
  if (scopeResolution.status !== "found") return false;
  const locator = scopeResolution.scope.locator(selector);
  const count = Math.min(await locator.count().catch(() => 0), 2);
  for (let index = 0; index < count; index += 1) {
    if (await locator.nth(index).isVisible().catch(() => false)) return true;
  }
  return false;
}

async function canonicalTransitionSurfacePresent(
  page: Page,
  confirmation: Extract<
    PostRefusalActionRecipe["confirmation"],
    { kind: "canonical_reject_transition" }
  >,
  control: Locator,
): Promise<boolean> {
  if (await locatorIsVisible(page, confirmation.bannerSelector, confirmation.bannerFrameUrl)) return true;
  if (confirmation.bannerFrameUrl !== confirmation.controlFrameUrl) {
    return false;
  }
  const scopeResolution = exactSelectorScope(page, confirmation.controlFrameUrl);
  if (scopeResolution.status !== "found") return false;
  return canonicalConsentSurfacePresent(scopeResolution.scope, control, confirmation.bannerSelector);
}

async function visibleLocatorStateHash(
  page: Page,
  selector: string,
  childFrameUrl?: string,
): Promise<string | undefined> {
  const scopeResolution = exactSelectorScope(page, childFrameUrl);
  if (scopeResolution.status !== "found") return undefined;
  const locator = scopeResolution.scope.locator(selector);
  const count = Math.min(await locator.count().catch(() => 0), 2);
  const visible = [] as Locator[];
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

async function hasCredibleLateConsentSignal(input: {
  context: BrowserContext;
  diagnosticGeometry?: ConsentControlGeometryArtifact;
  page: Page;
  requests: CapturedRequest[];
}) {
  if (
    input.diagnosticGeometry?.cmp.detected ||
    input.diagnosticGeometry?.summary.firstLayerAccept ||
    input.diagnosticGeometry?.summary.firstLayerReject ||
    input.diagnosticGeometry?.summary.firstLayerOptions
  ) return true;

  const [cookies, storageKeys] = await Promise.all([
    input.context.cookies().catch(() => []),
    input.page.evaluate(() => [
      ...Object.keys(window.localStorage),
      ...Object.keys(window.sessionStorage),
    ].slice(0, 64)).catch(() => [] as string[]),
  ]);
  const urls = input.requests.slice(0, 96).map((captured) => captured.request.url());
  return detectKnownCmps({
    cookieNames: cookies.slice(0, 64).map((cookie) => cookie.name),
    storageKeys,
    urls,
  }).length > 0;
}

const CANONICAL_CONSENT_STATE_KEY_PATTERN =
  /(?:consent|cookie|privacy|tracking|analytics|marketing|advertising|opt[-_]?out)/i;

function canonicalConsentStorageIdentity(storageType: "local_storage" | "session_storage", name: string) {
  return `${storageType}\n${name}`;
}


async function canonicalConsentStorageStates(page: Page | Frame) {
  return await page.evaluate((keyPatternSource) => {
    const keyPattern = new RegExp(keyPatternSource, "i");
    const retained: Array<{ storageType: "local_storage" | "session_storage"; name: string; value: string }> = [];
    for (const [storageType, storage] of [
      ["local_storage", window.localStorage],
      ["session_storage", window.sessionStorage],
    ] as const) {
      for (let index = 0; index < Math.min(storage.length, 64); index += 1) {
        const name = storage.key(index);
        if (!name || name.length > 160 || !keyPattern.test(name)) continue;
        const value = storage.getItem(name);
        if (value) retained.push({ storageType, name, value: value.slice(0, 2_048) });
        if (retained.length >= 32) return retained;
      }
    }
    return retained;
  }, CANONICAL_CONSENT_STATE_KEY_PATTERN.source).catch(() => [] as Array<{
    storageType: "local_storage" | "session_storage";
    name: string;
    value: string;
  }>);
}

async function canonicalConsentStorageStateHashes(page: Page | Frame) {
  return Object.fromEntries((await canonicalConsentStorageStates(page)).map((state) => [
    canonicalConsentStorageIdentity(state.storageType, state.name),
    hashValue(state.value),
  ]));
}


async function cmpStorageStateHash(
  page: Page | Frame,
  storageType: "local_storage" | "session_storage",
  key: string,
): Promise<string | undefined> {
  const boundedKey = key.trim().slice(0, 180);
  if (!boundedKey) return undefined;
  const value = await page.evaluate(({ storageType, key }) => {
    try {
      const storage = storageType === "local_storage"
        ? window.localStorage
        : window.sessionStorage;
      return storage.getItem(key) ?? undefined;
    } catch {
      return undefined;
    }
  }, { storageType, key: boundedKey }).catch(() => undefined);
  return value === undefined ? undefined : hashValue(value);
}

async function cmpCookieState(
  context: BrowserContext,
  cookieName: string,
  existingCookies?: ReturnType<BrowserContext["cookies"]>,
): Promise<{ cookieNames: string[]; stateHash: string } | undefined> {
  const boundedName = cookieName.trim().slice(0, 180);
  if (!boundedName) return undefined;
  const token=receiptCaptureToken(context);
  const cookies=await (existingCookies ?? context.cookies());
  if (boundedName === "notice_gdpr_prefs") retainTrustArcReceiptCookies(token, cookies);
  else retainReceiptCookies(token, cookies, boundedName);
  const states = cookies
    .filter((cookie) => matchesCanonicalCmpCookieName(cookie.name, boundedName))
    .map((cookie) => ({
      domain: cookie.domain.toLowerCase().replace(/^\./, ""),
      name: cookie.name,
      path: cookie.path,
      valueHash: hashValue(consentReceiptChangeValue(cookie.name, cookie.value)),
    }))
    .sort((left, right) =>
      `${left.name}:${left.domain}:${left.path}`.localeCompare(`${right.name}:${right.domain}:${right.path}`)
    );
  return states.length > 0
    ? {
        cookieNames: [...new Set(states.map((state) => state.name))].sort(),
        stateHash: hashValue(JSON.stringify(states)),
      }
    : undefined;
}

async function readTcfData(page: Page | Frame): Promise<TcfDataSnapshot | undefined> {
  const raw = await readConsentActionTcfData(page);
  if (!raw) return undefined;
  const parsedTcString = decodeTcfV2PurposeConsents(raw.tcString);
  return {
    apiSource: raw.apiSource,
    purposeEvidence: raw.purposeEvidence,
    eventStatus: raw.eventStatus,
    purposeConsents: raw.purposeConsents,
    success: raw.success,
    ...(raw.tcString ? { tcStringHash: hashValue(raw.tcString) } : {}),
    tcStringParseStatus: parsedTcString.status,
    tcStringPurposeConsents: parsedTcString.purposeConsents,
  };
}

export { decodeTcfV2PurposeConsents } from "./consent-action-tcf-state.js";

function tcfSnapshotFingerprint(snapshot: TcfDataSnapshot): string {
  return hashValue(JSON.stringify({
    eventStatus: snapshot.eventStatus ?? null,
    purposeConsents: snapshot.purposeConsents,
    tcStringHash: snapshot.tcStringHash ?? null,
  }));
}

function tcfPurposeGrantEvidence(snapshot: TcfDataSnapshot | undefined): {
  purposeGrantedIds: number[];
  source: PostRefusalTcfState["purposeGrantSource"];
} {
  if (!snapshot) return { purposeGrantedIds: [], source: "none" };
  const sourceConsents = snapshot.tcStringParseStatus === "parsed_v2"
    ? snapshot.tcStringPurposeConsents
    : snapshot.success
      ? snapshot.purposeConsents
      : {};
  const purposeGrantedIds = Object.entries(sourceConsents)
    .flatMap(([purposeId, granted]) => {
      const parsed = Number(purposeId);
      return granted && Number.isInteger(parsed) && parsed >= 1 && parsed <= 24 ? [parsed] : [];
    })
    .sort((left, right) => left - right)
    .slice(0, 24);
  return {
    purposeGrantedIds,
    source: snapshot.tcStringParseStatus === "parsed_v2"
      ? "tc_string"
      : snapshot.success
        ? "tcf_api"
        : "none",
  };
}

function postRefusalTcfState(
  snapshot: TcfDataSnapshot,
  observedAtMs: number,
): PostRefusalTcfState {
  const grants = tcfPurposeGrantEvidence(snapshot);
  return {
    observedAtMs,
    ...(snapshot.eventStatus ? { eventStatus: snapshot.eventStatus } : {}),
    apiSuccess: snapshot.success,
    ...(snapshot.tcStringHash ? { tcStringHash: snapshot.tcStringHash } : {}),
    tcStringParseStatus: snapshot.tcStringParseStatus,
    purposeGrantedIds: grants.purposeGrantedIds,
    purposeGrantSource: grants.source,
  };
}

async function waitForPostRefusalObservation(input: {
  page: Page;
  onObservationTick?: () => void;
  getCapturedRequests: () => CapturedRequest[];
  parentScanStartedAtMs: number;
  refusalRegisteredAtEpochMs: number;
  targetUrl: string;
  observationWindowMs: number;
}): Promise<{
  reason:
    | "window_elapsed"
    | "non_essential_request_observed"
    | "non_essential_storage_write_observed"
    | "refusal_signal_contradiction_observed";
  tcfData?: TcfDataSnapshot;
  tcfObservedAtEpochMs?: number;
}> {
  // Classification changes may remove an early-exit candidate, but cannot
  // restart the configured window after semantic readback work.
  const deadlineAtMs = Math.min(Date.now() + input.observationWindowMs,
    input.refusalRegisteredAtEpochMs + input.observationWindowMs);
  let lastTcfPollAtMs = 0;
  let lastTcfData: TcfDataSnapshot | undefined;
  let lastTcfObservedAtEpochMs: number | undefined;
  while (Date.now() < deadlineAtMs) {
    input.onObservationTick?.();
    const requests = classifyRequests(
      input.getCapturedRequests(),
      input.parentScanStartedAtMs,
      input.refusalRegisteredAtEpochMs,
    );
    if (requests.some((request) =>
      request.nonEssential &&
      !request.inFlightAtRefusalRegistration &&
      typeof request.msOffsetFromRefusal === "number" &&
      request.msOffsetFromRefusal > 0
    )) {
      // Approved bounded response settle: retain response cookies and writes
      // triggered by this first signal, without extending the original window.
      await waitForDelay(Math.min(POST_REFUSAL_RESPONSE_SETTLE_MS, Math.max(0, deadlineAtMs - Date.now())));
      return {
        reason: "non_essential_request_observed",
        ...(lastTcfData
          ? { tcfData: lastTcfData, tcfObservedAtEpochMs: lastTcfObservedAtEpochMs }
          : {}),
      };
    }

    const writes = await pollWithinObservationDeadline(
      () => readStorageWrites(input.page),
      [],
      deadlineAtMs,
    );
    if (writes
      .filter((write) => write.observedAtEpochMs > input.refusalRegisteredAtEpochMs)
      .map((write) => classifyStorageWrite(
        write,
        input.parentScanStartedAtMs,
        input.refusalRegisteredAtEpochMs,
        input.targetUrl,
        [],
      ))
      .some((write) => write?.nonEssential)
    ) {
      await waitForDelay(Math.min(POST_REFUSAL_RESPONSE_SETTLE_MS, Math.max(0, deadlineAtMs - Date.now())));
      return {
        reason: "non_essential_storage_write_observed",
        ...(lastTcfData
          ? { tcfData: lastTcfData, tcfObservedAtEpochMs: lastTcfObservedAtEpochMs }
          : {}),
      };
    }

    if (Date.now() - lastTcfPollAtMs >= 100) {
      lastTcfPollAtMs = Date.now();
      lastTcfData = await pollWithinObservationDeadline(
        () => readTcfData(input.page).catch(() => undefined),
        undefined,
        deadlineAtMs,
      );
      lastTcfObservedAtEpochMs = lastTcfData ? Date.now() : undefined;
      if (tcfPurposeGrantEvidence(lastTcfData).purposeGrantedIds.length > 0) {
        return {
          reason: "refusal_signal_contradiction_observed",
          tcfData: lastTcfData,
          tcfObservedAtEpochMs: lastTcfObservedAtEpochMs,
        };
      }
    }

    await waitForDelay(Math.min(25, Math.max(0, deadlineAtMs - Date.now())));
  }
  return {
    reason: "window_elapsed",
    ...(lastTcfData
      ? { tcfData: lastTcfData, tcfObservedAtEpochMs: lastTcfObservedAtEpochMs }
      : {}),
  };
}

async function pollWithinObservationDeadline<T>(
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

async function waitForLocalStorageValue(
  page: Page | Frame,
  key: string,
  expectedValue: string,
  baselineLastSequence: number,
  actionDispatchedAtEpochMs: number,
  timeoutMs: number,
  signal?: AbortSignal,
  onPass?: () => void,
): Promise<string | undefined> {
  const deadlineAtMs = Date.now() + timeoutMs;
  let firstRead = true;
  while (firstRead || Date.now() <= deadlineAtMs) {
    firstRead = false;
    if (signal?.aborted) return undefined;
    onPass?.();
    const writes = await readStorageWrites(page);
    const value = await page.evaluate(
      (storageKey) => window.localStorage.getItem(storageKey),
      key,
    ).catch(() => undefined);
    const correlatedWrite = writes.some((write) =>
      write.sequence > baselineLastSequence &&
      write.storageType === "local_storage" &&
      write.name === key &&
      write.value === value &&
      write.observedAtEpochMs >= actionDispatchedAtEpochMs
    );
    if (value === expectedValue && correlatedWrite) return value;
    if (Date.now() >= deadlineAtMs) return undefined;
    await waitForDelay(25, signal).catch(() => undefined);
  }
  return undefined;
}

async function waitForDelay(delayMs: number, signal?: AbortSignal): Promise<void> {
  if (delayMs <= 0) return;
  if (signal?.aborted) throw signal.reason ?? new Error("Aborted");
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(signal?.reason ?? new Error("Aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function classifyNavigationFailure(
  error: unknown,
): NonNullable<PostRefusalInteractionDiagnostics["navigation"]["failureClass"]> {
  const message = browserErrorMessage(error);
  if (message.includes("err_aborted") || message.includes("download is starting")) return "aborted";
  if (
    message.includes("interrupted by another navigation") ||
    message.includes("navigation to") && message.includes("is interrupted")
  ) return "navigation_replaced";
  if (message.includes("timeout")) return "timeout";
  if (message.includes("err_name_not_resolved") || message.includes("dns")) return "dns";
  if (message.includes("err_http2_protocol_error")) return "http2_protocol";
  if (message.includes("err_quic_protocol_error")) return "quic_protocol";
  if (
    message.includes("err_cert") ||
    message.includes("ssl") ||
    message.includes("tls")
  ) return "tls";
  if (
    message.includes("err_connection") ||
    message.includes("err_internet_disconnected") ||
    message.includes("err_network")
  ) return "connection";
  return "other";
}

function shouldRetryNavigationWithHeaded(error: unknown): boolean {
  if (!isLocalHeadedFallbackEnabled()) return false;
  const message = browserErrorMessage(error);
  return /err_http2_protocol_error|err_quic_protocol_error|net::err_|timeout \d+ms exceeded|page\.goto/i.test(
    message,
  );
}

export async function inspectRecoverableCommittedDocument(
  page: Page,
  interactionAuthorization:
    | PostRefusalInteractionAuthorization
    | ResolvedPostRefusalScanTargetAuthorization,
  failureClass: NonNullable<PostRefusalInteractionDiagnostics["navigation"]["failureClass"]>,
  scanId?: string,
  settleDelayMs = 200,
): Promise<{
  recovered: boolean;
  documentCommitted: boolean;
  finalUrlAuthorized: boolean;
}> {
  if (settleDelayMs > 0) await page.waitForTimeout(settleDelayMs).catch(() => undefined);
  const finalUrlAuthorization = authorizePostRefusalTarget(
    page.url(),
    interactionAuthorization,
    scanId,
  );
  let probeTimer: NodeJS.Timeout | undefined;
  const documentState = await Promise.race([
    page.evaluate(() => ({
      hasDocumentElement: Boolean(document.documentElement),
      hasBody: Boolean(document.body),
      readyState: document.readyState,
    })).catch(() => undefined),
    new Promise<undefined>(resolve => { probeTimer = setTimeout(() => resolve(undefined), 250); }),
  ]).finally(() => { if (probeTimer) clearTimeout(probeTimer); });
  const documentCommitted = Boolean(
    documentState?.hasDocumentElement &&
    documentState.hasBody &&
    (documentState.readyState === "interactive" || documentState.readyState === "complete"),
  );
  const recoverableFailure = failureClass === "aborted" ||
    failureClass === "navigation_replaced" ||
    failureClass === "http2_protocol" ||
    failureClass === "quic_protocol";
  return {
    recovered: recoverableFailure && finalUrlAuthorization.authorized && documentCommitted,
    documentCommitted,
    finalUrlAuthorized: finalUrlAuthorization.authorized,
  };
}

function classifyClickFailure(
  error: unknown,
): NonNullable<PostRefusalInteractionDiagnostics["click"]["failureClass"]> {
  const message = browserErrorMessage(error);
  if (
    message.includes("intercepts pointer events") ||
    message.includes("another element") && message.includes("receive the click")
  ) return "intercepted";
  if (
    message.includes("not attached") ||
    message.includes("detached") ||
    message.includes("element was removed")
  ) return "detached";
  if (
    message.includes("navigation") ||
    message.includes("target closed") ||
    message.includes("execution context was destroyed")
  ) return "navigation";
  if (
    message.includes("timeout") ||
    message.includes("not visible") ||
    message.includes("not enabled") ||
    message.includes("not stable")
  ) return "actionability_timeout";
  return "other";
}

function browserErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message.toLowerCase().slice(0, 2_000);
  return "";
}

function normalizeTargetUrl(targetUrl: string): string {
  const parsed = new URL(targetUrl);
  parsed.hash = "";
  return parsed.toString();
}

function sanitizeUrl(value: string): string {
  try {
    const parsed = new URL(value);
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString().slice(0, 500);
  } catch {
    return "invalid://redacted";
  }
}

function hostnameFromUrl(value: string): string | undefined {
  try {
    return new URL(value).hostname;
  } catch {
    return undefined;
  }
}

function hashValue(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function elapsed(startedAtMs: number, atMs = Date.now()): number {
  return Math.max(0, Math.round(atMs - startedAtMs));
}

function boundedMs(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}
