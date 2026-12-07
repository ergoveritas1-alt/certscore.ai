import { withFormReviewCapture } from "../form-review-capture.js";
import { exactNativeConsentButtonSelector, exactAcceptSelectorCaptureEnabled, exactRejectSelectorCaptureEnabled } from "../exact-native-consent-button-selector.js";
import { browserPolicyLinkSchema, ENSIGHTEN_FOOTER_REVEAL_MAX_MS, ONETRUST_CUSTOM_FOOTER_REVEAL_MAX_MS, type BrowserPolicyLink } from "@certscore/contracts";
import { createGpcNavigationRecovery } from "../gpc-navigation-recovery";
import { consentGeometryCheckpoint } from "../consent-geometry-checkpoint.js";
import { reconcileConsentGeometryInventoryCoverage } from "../consent-geometry-inventory-coverage.js";
import {canRefreshIncompleteFrameAccess, createFinalConsentGeometryRefresh, evaluateFinalConsentGeometryEligibility, prepareFinalConsentGeometryArtifact} from "../consent-final-geometry-refresh.js";
import {buildConsentCaptureDiagnostic, type ConsentRefreshDiagnosticOutcome} from "../consent-capture-diagnostic.js";
import {retainDomOptOutLabel,retainDomOptOutSearch} from "../dom-opt-out-label.js";
import {captureConsentFooterOptOutWithOutcome, footerCaptureStopped, AEM_LEGAL_FOOTER_LINK_SELECTOR, FOOTER_OPT_OUT_READ_MAX_MS, FOOTER_OPACITY_REVEAL_READ_MAX_MS} from "../consent-footer-opt-out.js";
import {retainOriginalInitialOptOutSwitches} from "../original-initial-opt-out-switches.js";
import {captureBoundRuntimeTextSnapshot,retainRuntimeOptOutSearch,type RuntimeTextCapture} from "../runtime-opt-out-text.js";
import {isGateRuntimeTextTarget} from "@certscore/contracts";
import { createResponseCompletionRecovery } from "../response-completion-recovery.js";
import { inspectGpcRequestQualification, classifyCanonicalCollectionEndpoint } from "@certscore/vendor-resolver";
import { createCmpInitializationTracker, CMP_INITIALIZATION_SETTLE_POLICY } from "../cmp-initialization-settle.js";
import {installPassiveTermlyInventoryCapture} from "../termly-network-inventory.js";
import {cmpBasicEvidenceSchema,projectNetworkCmpCookies} from "@certscore/contracts";
import { captureCmpBasicEvidence, isCmpBasicCaptureReady, summarizeCmpTransport, finishPassiveCmpPrivacyLinks, usesDeferredPassivePrivacyLinks } from "../cmp-basic-capture.js";
import type { CmpBasicEvidence } from "@certscore/contracts";
import { ACCESSIBILITY_AUDIT_BUDGET_MS } from "@certscore/contracts";
import { EVIDENCE_WORK_POLICY, optionalEvidenceAllowance } from "../evidence-work-budget.js";
import { readDocumentSiteMetadata as captureDocumentSiteMetadata, captureWordpressFeedVersion } from "../cms-version-capture.js";
import { retainTechnologyResponse } from "../technology-response-capture.js";
import { captureDocumentSecurityHeaders } from "../document-security-headers.js";
import type { DocumentSecurityHeaders } from "@certscore/contracts";
import { runAccessibilityAudit, unavailableAccessibilityAudit } from "../accessibility-audit.js";
import type { AccessibilityAuditObservation } from "@certscore/contracts";
import { installBorlabsDeferredDialogReveal, revealBorlabsDeferredDialog } from "../borlabs-passive-dialog-reveal.js";
import { installFormDestinationTracing } from "../form-destination-trace.js";
import { waitForPassiveStorefrontSettle } from "../passive-storefront-settle.js";
import { captureRuntimeViewport } from "../runtime-viewport.js";
import { RUNTIME_VIEWPORT_FILENAME, runtimeViewportCandidate, isAmazonShoppingInterstitial, classifyRuntimeErrorPage } from "@certscore/contracts";
import { canTestAmazonDeContinueLocally, tryAmazonDeLocalContinue } from "../amazon-de-local-continue.js";
import { readRuntimeRequestPayload } from "../request-payload-signals.js";
import { SITE_INTEGRITY_LIMITS, siteIntegrityCodeProofSchema, siteIntegrityObservationSchema, type SiteIntegrityObservation } from "@certscore/contracts";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createProxyDestinationCapture } from "../proxy-destination-capture.js";
import { captureCollectionSurfaceSnapshots, FORM_SNAPSHOT_BUDGET_MS, type FormSnapshotReviewer } from "../collection-surface-snapshots";
import { createGpcSignalCapture, installGpcNavigatorSignal } from "../gpc-signal-capture.js";
import { startGpcObservationSession } from "../gpc-observation-session.js";
import { createGpcImpactCapture } from "../gpc-impact-capture.js";
import { buildGpcCookieReadBinding } from "../gpc-cookie-read-binding.js";
import { installGpcSemanticMonitor } from "../gpc-semantic-monitor.js";
import { recoveryNavigationTimeout, resetForNavigationRecovery, passiveReadinessTimeout } from "../access-reliability.js";
import { captureGpcOptOutObservation } from "../gpc-opt-out-capture.js";
import type { GpcOptOutObservation, GpcObservationSession, GpcImpactCapture } from "@certscore/contracts";
import type { GpcSignalObservation } from "@certscore/contracts";
import {
  type ArtifactRef,
  type AutomatedAccessObservation,
  type BrowserDocumentIdentity,
  type CmpRuntimeObservation,
  type CollectionSurfaceInventory,
  type CollectionSurfaceObservation,
  type CollectionSurfaceSnapshot,
  type CookieEvent,
  type CookieSnapshot,
  type DomSnapshotArtifact,
  type IframeEvent,
  type NetworkEvent,
  type NetworkResponseEvent,
  type RuntimeEvidenceEvent,
  type RuntimeEvidenceGraph,
  type ScanModuleRun,
  type SecurityChallengeRecovery,
  type ScreenshotArtifact,
  type SetCookieMetadata,
  type ScriptEvent,
  type StorageSnapshot,
  storageCaptureContextSchema,
  type TransportSecurityObservation,
  type ConsentUiObservation,
  type VisualCaptureSummary,
  classifyConsentControlLabel,
  isConsentControlInteractionEligible,
  classifyConsentControlLinkDestination,
  hasUnresolvedConsentDecision,
  verifyConsentControlInspection,
  UNRESOLVED_CONSENT_DECISION,
  classifyTransportHttpProbeOutcome,
  definitiveTransportCertificateErrorSchema,
  transportPersonalDataCategories,
  CONSENT_PREFERENCE_CATEGORY_REGISTRY,
  classifyConsentSurfaceText,
  classifyPrivacySurface,
  consentControlTerms,
  CONSENT_CONTROL_CONTEXT_REGISTRY,
  isVerifiedTerminalConsentPacket,
  PRIVACY_EVIDENCE_LOCALE_REGISTRY,
} from "@certscore/contracts";
import { retainExpandedIdentityEndpoint, retainedIdentityEndpoint } from "@certscore/contracts";
import { readMetaPixel } from "../gpc-meta-pixel.js";
import { isIndexExchangeCollection, isRubiconExchangeCollection } from "@certscore/vendor-resolver";
import { localHttpOutcomes } from "../local-http-outcomes.js";
import {readLocalVendorPost} from "../local-vendor-post.js";
import { localOpenRtbGpp } from "../local-openrtb-gpp.js";
import { localCmpRequestClock } from "../local-cmp-request-clock.js";
import { graphIdentity } from "../runtime-evidence-graph.js";
import { readBeaconFields } from "../gpc-beacon-fields.js";
import { hasRedirectQueryIdentityMatch, retainBeaconRequestUrl } from "../gpc-identity.js";
import { installRuntimeGraphCapture, type RuntimeGraphCaptureInput } from "../runtime-evidence-graph-capture.js";
import {
  isCanonicalIdSyncEndpoint,
  resolveCanonicalCookieKnowledge,
  resolveCanonicalCookieClassification,
  COOKIE_PURPOSE_POLICY,
  resolveEndpointGeography,
  resolveVendorObservations,
  captureGoogleConsentModeRequest,
  type VendorResolverInput,
} from "@certscore/vendor-resolver";
import {
  classifyBlockedResponse,
  KNOWN_CMP_REGISTRY,
  CONSENT_NON_VISITOR_SURFACES,
  isNonVisitorConsentSurface,
} from "@website-signal-risk-scanner/shared";
import { readFile, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import { connect as tlsConnect } from "node:tls";
import { chromium, type Browser, type BrowserContext, type BrowserContextOptions, type CDPSession, type Frame, type Page, type Request, type Response, type Route } from "playwright";
import type { ArtifactWriter } from "../artifact-writer.js";
import { consentGeometryProofCdpBudget, consentProminenceSettleBudgetMs } from "../consent-geometry-proof-budget.js";
import { isPairedConsentGeometryReady } from "../consent-paired-geometry-readiness.js";
import { bindConsentGeometryScreenshot, preferredPreConsentScreenshotRef } from "../consent-geometry-screenshot-binding.js";
import { bindAccessibilityNodesToDom } from "../consent-accessibility-dom-binding.js";
import { createConsentVisualComparisonCollector, preCaptureConsentPairObserved } from "../consent-control-visual-comparison.js";
import { captureDocumentBoundValue, sameDocumentCaptureBinding, type DocumentBoundCapture, type DocumentCaptureBinding } from "../document-bound-capture.js";
import { retainCommittedConsentHttpStatus, type CommittedConsentResponse } from "../consent-committed-response.js";
import { connectTlsThroughConfiguredProxy, proxyFetch } from "../proxy-fetch.js";
import {
  capturePassiveConsentControlGeometry as captureConsentControlGeometry,
  type ConsentControlGeometryArtifact,
} from "../consent-control-geometry.js";
import {
  buildConsentGeometryEgressDiagnostic,
  classifyConsentGeometryAccess,
  type ConsentGeometryAccessDiagnostic,
  collectConsentGeometryPageAccess,
  isRetainedBlockingFrameChallengeBound,
} from "../consent-geometry-access.js";
import {
  classifyCookieParty,
  classifyHostnameParty,
  classifyParty,
  getHostname,
  getRegistrableDomain,
  getRegistrableDomainFromUrl,
} from "../domain-utils.js";
import { chromiumContextOptions, chromiumLaunchOptions } from "../playwright-runtime.js";
import { restoreSupplementalViewport } from "../supplemental-viewport-restore.js";
import { captureResponseDestination, enrichNetworkDestination, freezeAndSnapshotResponseRows, retainDirectResponseWithOptionalEnrichment } from "../network-destination.js";
import { normalizePublicIpAddress } from "../public-ip-address.js";
import { maybeFulfillHeavyResource } from "../resource-stubbing.js";
import { installWebBotAuthRoute } from "../web-bot-auth-routing.js";
import { installPublicNetworkGuardRoute } from "../public-network-guard.js";
import { abortReason, boundedCleanup, throwIfAborted } from "../abort.js";
import {
  boundedInitiatorChain,
  boundedInitiatorUrl,
} from "../bounded-initiator-url.js";
import {
  alternateWwwNavigationUrl,
  boundedRetryAfterMs,
  isNavigationTransportFailure,
  isPendingMainDocumentStatus,
  isTransientMainDocumentStatus,
  entryNavigationGuardObserver,
  navigationFailureCode,
  navigationDiagnosticOrigin,
  navigationTransportRecoveryUrls,
} from "../transport-fallback.js";
import {
  buildCollectionSurfaceInventory,
  classifyCollectionSurfaceSemanticCategory,
  legacyCollectionSurfaceObservationsFromInventory,
  MAX_COLLECTION_SURFACE_INSPECTED_FIELDS,
  type CollectionSurfaceCaptureSnapshot,
} from "../collection-surface-inventory.js";
import {
  createPassiveEvidenceActivityTracker,
  PASSIVE_EVIDENCE_INITIAL_QUIET_WINDOW_MS,
  waitForPassiveEvidenceQuietWindow,
} from "../passive-evidence-quiet-window.js";
import {
  RUNTIME_LOADING_DOCUMENT_SETTLE_MAX_MS,
  PAIRED_RUNTIME_SETTLE_MAX_MS,
  waitForLoadingRuntimeDocument,
  type RuntimeDocumentSettleResult,
} from "../runtime-document-settle.js";

const SOURCE_SCANNER = "pre_consent_runtime";
const SCENARIO = "fresh_pre_consent";
export const PRE_CONSENT_RUNTIME_PREVIEW_CHECKPOINT_MS = 6_000;
export const RUNTIME_PAGE_INVENTORY_LOADING = "Runtime page inventory captured while the document was loading; later DOM content may be missing.";
export const RUNTIME_PAGE_INVENTORY_UNSETTLED = "Runtime page inventory captured without a completed loading-document settle window; later DOM content may be missing.";
export const RUNTIME_PAGE_INVENTORY_UNAVAILABLE = "Runtime page inventory unavailable after bounded capture; empty fallback rows do not establish absence.";
type BrowserDocumentIdentityState = {
  current?: BrowserDocumentIdentity;
  mainDocumentRevision?: number;
  routeRevision?: number;
  committedUrl?: string;
  sameDocumentUrl?: string;
  mainResponse?: { url: string; status: number; documentToken: string; securityHeaders: DocumentSecurityHeaders };
};
const browserDocumentIdentityByPage = new WeakMap<Page, BrowserDocumentIdentity>();

function currentBrowserDocumentIdentity(page: Page): BrowserDocumentIdentity | undefined {
  const identity = browserDocumentIdentityByPage.get(page);
  return identity ? { ...identity } : undefined;
}

function stableBrowserDocumentIdentity(
  before: BrowserDocumentIdentity | undefined,
  after: BrowserDocumentIdentity | undefined,
): BrowserDocumentIdentity | undefined {
  return before?.token && after?.token && before.token === after.token ? { ...after } : undefined;
}
const CONSENT_GATE_CHECKPOINTS_MS = [
  4_000,
  6_000,
  8_000,
  10_000,
  12_000,
  14_000,
  16_000,
  18_000,
  20_000,
  22_000,
  24_000,
] as const;
const CONSENT_GATE_STABILITY_MS = 2_000;
const CONSENT_GATE_LIVE_PARTIAL_EXIT_FLOOR_MS = 8_000;
const CONSENT_GATE_STRONG_CMP_FLOOR_MS = 18_000;
const CONSENT_GATE_HARD_CAP_MS = 24_000;
const CONSENT_GATE_AUDIT_BUCKETS = 20;
const NO_EARLY_CMP_LATE_GATE_DEFAULT_MS = 10_000;
export const LATE_CONSENT_GEOMETRY_SHADOW_BUDGET_MS = 1_500;
const LATE_CONSENT_GEOMETRY_SHADOW_CAPTURE_MS = 1_250;
const CANONICAL_CONSENT_INVENTORY_LABELS = unique(
  consentControlTerms
    .filter((term) => term.strength !== "weak")
    .map((term) => term.phrase.replace(/\s+/g, " ").trim().toLowerCase())
    .filter((phrase) => phrase.length >= 4 && phrase.length <= 80),
).slice(0, 1_000);
const CANONICAL_CONSENT_INVENTORY_TERMS = consentControlTerms
  .filter((term) => term.strength !== "weak")
  .map((term) => ({
    intent: term.intent,
    phrase: term.phrase.replace(/\s+/g, " ").trim().toLowerCase(),
  }))
  .filter((term) => term.phrase.length >= 4 && term.phrase.length <= 80)
  .slice(0, 1_000);
const CANONICAL_CONSENT_CONTEXT_HINTS = unique(
  CONSENT_CONTROL_CONTEXT_REGISTRY
    .flatMap((entry) => [
      ...entry.contextHints,
      ...entry.cookiePolicyLabels,
      ...entry.cookieSettingsLabels,
    ])
    .map((phrase) => phrase.replace(/\s+/g, " ").trim().toLowerCase())
    .filter((phrase) => phrase.length >= 4 && phrase.length <= 80),
).slice(0, 1_000);
const CANONICAL_OPTIONAL_PREFERENCE_CATEGORY_LABELS = unique(
  CONSENT_PREFERENCE_CATEGORY_REGISTRY
    .filter((term) => term.category === "optional")
    .map((term) => term.phrase.replace(/\s+/g, " ").trim().toLowerCase()),
).slice(0, 250);
const CANONICAL_NECESSARY_PREFERENCE_CATEGORY_LABELS = unique(
  CONSENT_PREFERENCE_CATEGORY_REGISTRY
    .filter((term) => term.category === "necessary")
    .map((term) => term.phrase.replace(/\s+/g, " ").trim().toLowerCase()),
).slice(0, 250);
const CANONICAL_CMP_CONTAINER_SELECTORS = unique(
  KNOWN_CMP_REGISTRY.flatMap((definition) => definition.domSelectors ?? []),
).slice(0, 250);
// The CMP prefix in Adobe Core Component class names is page structure, not consent context.
const NON_FIRST_LAYER_SURFACE_SELECTOR = [AEM_LEGAL_FOOTER_LINK_SELECTOR,
  ...KNOWN_CMP_REGISTRY.flatMap(entry => entry.nonFirstLayerSurfaceSelectors ?? [])].join(",");
const ONE_PIXEL_TRANSPARENT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
  "base64",
);

export interface PreConsentRuntimeScannerInput {
  localRuntimeViewportEnabled?: boolean;
  localOverflowConsentGeometryRefresh?: boolean;
  /** Required entry-page audit; omitted in consent, GPC and inventory workers. */
  accessibilityScanId?: string;
  /** Passive basics belong exclusively to the required consent-proof lane. */
  cmpBasicScanId?: string;
  /** Release only the passive deadline after all baseline observers are frozen. */
  onPassiveCaptureComplete?: () => void;
  url: string;
  normalizedUrl: string;
  scanStartedAtMs: number;
  internalBudgetMs: number;
  artifactWriter: ArtifactWriter;
  /** Selects the evidence domain retained by a dedicated Lambda lane. */
  captureScope?: "combined" | "consent_proof" | "runtime_evidence";
  executionProfile?: "inventory_only";
  onInventoryPage?: (page: Page) => Promise<void>;
  formSnapshotReviewer?: FormSnapshotReviewer;
  pairedInventoryCapture?: boolean;
  navigationHosts?: string[];
  navigationAllowed?: (url: string) => boolean;
  runtimeGraph?: RuntimeGraphCaptureInput;
  /** Enables the dedicated passive GPC condition without changing any other capture behavior. */
  globalPrivacyControlEnabled?: boolean;
  /** Local artifact-only evaluation. Not wired to any production dispatch. */
  gpcOptOutPrototype?: { scanId: string };
  gpcImpactScanId?: string;
  localGpcNavigationRecovery?: boolean;
  gpcComparisonMinDurationMs?: 5000 | 15000;
  localGpcAdaptiveParticipant?: import("../local-gpc-adaptive.js").LocalGpcAdaptiveParticipant;
  browser?: Browser;
  openBrowserContext?: (options: BrowserContextOptions, signal?: AbortSignal) => Promise<BrowserContext>;
  browserMode?: "headless" | "headed";
  stubHeavyResources?: boolean;
  routeFulfillers?: FixtureRouteFulfiller[];
  screenshotCaptureMode?: "full_page_first" | "viewport_first";
  screenshotMode?: "always" | "selective" | "never";
  screenshotTimeoutMs?: number;
  /** Non-blocking retention-review handoff; screenshot pixels never create findings. */
  onScreenshotCaptured?: (screenshot: ScreenshotArtifact) => void;
  /** A typed passive observation may start blank worker setup while capture continues. */
  onFirstLayerObservation?: (observation: ConsentUiObservation) => void;
  /**
   * Retrieval-only passive checkpoint for an accepted scan. The callback is
   * advisory, fires at most once, and cannot create findings or score effects.
   */
  onPassiveRuntimeCheckpoint?: (checkpoint: PreConsentRuntimeCheckpoint) => void;
  /** Deterministic direct-scanner test override; production runScan uses 6s. */
  passiveRuntimeCheckpointMs?: number;
  /** Bounded local diagnostic override for the no-early-CMP delayed-surface gate. */
  lateConsentGateMs?: number;
  /** Deterministic calibration/test override for the 5% probability-gate audit holdout. */
  consentGateAuditHoldout?: boolean;
  waitMode?: "full" | "fast";
  /**
   * Retains a bounded auxiliary geometry packet after canonical capture ends.
   * This shadow packet is never returned as canonical evidence or projected.
   */
  lateConsentGeometryShadowEnabled?: boolean;
  /** Keep the owned page alive only for the enclosing canonical policy handoff. */
  retainRenderedPolicyRecoverySession?: boolean;
  onLifecycleCheckpoint?: (checkpoint: {
    atMs: number;
    label: "scanner_started" | "browser_launch" | "browser_context" | "probe_install" | "page_navigation" | "passive_quiet_gate_started";
    status: "started" | "completed";
  }) => void;
  signal?: AbortSignal;
  /**
   * A module-local deadline may stop pre-consent collection without cancelling
   * sibling scan modules. Evidence retained before this signal aborts is
   * returned as an explicitly partial result.
   */
  softDeadlineSignal?: AbortSignal;
}

async function createPassiveBrowserContext(
  browser: Browser,
  globalPrivacyControlEnabled: boolean,
  openContext = (options: BrowserContextOptions) => browser.newContext(options),
): Promise<BrowserContext> {
  const baseOptions = chromiumContextOptions();
  const context = await openContext({
    ...baseOptions,
    ...(globalPrivacyControlEnabled
      ? {
          extraHTTPHeaders: {
            ...(baseOptions.extraHTTPHeaders ?? {}),
            "Sec-GPC": "1",
          },
        }
      : {}),
  });
  await installGpcNavigatorSignal(context, globalPrivacyControlEnabled);
  return context;
}

export interface PreConsentRuntimeCheckpoint {
  browserPolicyLinks?: BrowserPolicyLink[];
  completedAt: string;
  cookieEvents: CookieEvent[];
  cookieSnapshots: CookieSnapshot[];
  networkEvents: NetworkEvent[];
  iframeEvents: IframeEvent[];
  observedAtMs: number;
  vendorResolverInputs: VendorResolverInput[];
}

export interface FixtureRouteFulfiller {
  urlPattern: RegExp;
  status?: number;
  contentType?: string;
  body?: string;
  headers?: Record<string, string>;
  setCookieHeaders?: string[];
}

function notifyScreenshotCaptured(
  input: PreConsentRuntimeScannerInput,
  screenshot: ScreenshotArtifact,
) {
  try {
    input.onScreenshotCaptured?.(screenshot);
  } catch {
    // Retention-review handoff is advisory and must never discard canonical
    // runtime, consent, or policy evidence already captured by this lane.
  }
}

export function shouldCaptureLateConsentGeometryShadow(input: {
  captureScope: PreConsentRuntimeScannerInput["captureScope"];
  cmpRuntimeObservations: CmpRuntimeObservation[];
  consentGeometryDiagnosticWritten: boolean;
  consentObservation: ConsentUiObservation;
  enabled: boolean;
}) {
  return input.enabled &&
    input.captureScope === "consent_proof" &&
    !input.consentGeometryDiagnosticWritten &&
    input.consentObservation.controls.length === 0 &&
    hasHighConfidenceDirectCmpRuntimeEvidence(input.cmpRuntimeObservations);
}

export type LateConsentGeometryShadowArtifact = {
  artifactType: "consent_control_late_geometry_shadow";
  artifactVersion: "1.0";
  shadowOnly: true;
  productionProjectable: false;
  canonicalEvidenceModified: false;
  captureStatus: "completed" | "incomplete";
  capturedAtMs: number;
  durationMs: number;
  timing: NonNullable<ScanModuleRun["timingBreakdown"]>;
  eligibility: {
    reasonCodes: string[];
    cmpObservationIds: string[];
    canonicalControlCount: number;
    canonicalCaptureStatus: ConsentUiObservation["captureStatus"];
    canonicalInventoryOutcome: ConsentUiObservation["inventoryOutcome"];
  };
  geometry?: ConsentControlGeometryArtifact;
  access?: Awaited<ReturnType<typeof collectConsentGeometryPageAccess>>;
};

export function buildLateConsentGeometryShadowArtifact(input: {
  access?: Awaited<ReturnType<typeof collectConsentGeometryPageAccess>>;
  capturedAtMs: number;
  cmpRuntimeObservations: CmpRuntimeObservation[];
  consentObservation: ConsentUiObservation;
  durationMs: number;
  geometry?: ConsentControlGeometryArtifact;
  timing?: NonNullable<ScanModuleRun["timingBreakdown"]>;
}): LateConsentGeometryShadowArtifact {
  const completed = Boolean(input.geometry && input.access);
  return {
    artifactType: "consent_control_late_geometry_shadow",
    artifactVersion: "1.0",
    shadowOnly: true,
    productionProjectable: false,
    canonicalEvidenceModified: false,
    captureStatus: completed ? "completed" : "incomplete",
    capturedAtMs: input.capturedAtMs,
    durationMs: input.durationMs,
    timing: input.timing ?? [],
    eligibility: {
      reasonCodes: [
        "high_confidence_direct_cmp_runtime",
        "no_canonical_actionable_control_retained",
        "canonical_geometry_not_completed",
      ],
      cmpObservationIds: input.cmpRuntimeObservations
        .filter((observation) => observation.directVsInferred === "direct" && observation.confidence >= 0.9)
        .map((observation) => observation.observationId)
        .slice(0, 12),
      canonicalControlCount: input.consentObservation.controls.length,
      canonicalCaptureStatus: input.consentObservation.captureStatus,
      canonicalInventoryOutcome: input.consentObservation.inventoryOutcome,
    },
    ...(completed ? { geometry: input.geometry, access: input.access } : {}),
  };
}

export async function readDocumentSiteMetadata(page: Page, captureTechnology = false) {
  return captureDocumentSiteMetadata(page, () => currentBrowserDocumentIdentity(page), captureTechnology);
}

export async function readDeclaredDocumentLanguage(page: Page): Promise<string | null> {
  return await page.evaluate(() => {
    const htmlLanguage = document.documentElement.lang.trim();
    if (htmlLanguage) return htmlLanguage.slice(0, 35);

    const contentLanguage = document
      .querySelector('meta[http-equiv="content-language" i]')
      ?.getAttribute("content")
      ?.split(",")[0]
      ?.trim();
    if (contentLanguage) return contentLanguage.slice(0, 35);

    const openGraphLocale = document
      .querySelector('meta[property="og:locale" i]')
      ?.getAttribute("content")
      ?.trim()
      .replaceAll("_", "-");
    return openGraphLocale ? openGraphLocale.slice(0, 35) : null;
  }).catch(() => null);
}

export function applyFinalDocumentPartyClassification(input: {
  finalDocumentUrl: string | null | undefined;
  networkEvents: NetworkEvent[];
  networkResponseEvents: NetworkResponseEvent[];
  cookieEvents: CookieEvent[];
  scriptEvents: ScriptEvent[];
  iframeEvents: IframeEvent[];
}): { firstPartyDomain: string | null; firstPartyHostname: string | null } {
  const firstPartyHostname = getHostname(input.finalDocumentUrl);
  const firstPartyDomain = getRegistrableDomain(firstPartyHostname);
  if (!firstPartyHostname || !firstPartyDomain) {
    return { firstPartyDomain: null, firstPartyHostname: null };
  }

  for (const event of input.networkEvents) {
    const hostname = event.hostname ?? getHostname(event.requestUrl ?? event.url);
    const registrableDomain = getRegistrableDomain(hostname) ?? undefined;
    const party = classifyHostnameParty(hostname, firstPartyHostname);
    const collectionEndpoint = {
      observed: event.collectionEndpointObserved === true,
      category: event.endpointCategory,
    };
    const endpointAttribution = classifyEndpointAttribution({
      url: event.requestUrl ?? event.url ?? "",
      hostname: hostname ?? undefined,
      registrableDomain,
      firstPartyDomain,
      resourceType: event.resourceType,
      collectionEndpoint,
    });
    const endpointGeography = resolveEndpointGeography({
      collectionEndpointObserved: collectionEndpoint.observed,
      hostname: hostname ?? undefined,
      thirdParty: party === "third_party",
    });
    event.hostname = hostname ?? undefined;
    event.registrableDomain = registrableDomain;
    event.firstParty = party === "first_party";
    event.thirdParty = party === "third_party";
    event.isThirdParty = party === "third_party";
    event.idSyncEndpoint = isCanonicalIdSyncEndpoint(hostname);
    event.attributionStatus = endpointAttribution.status;
    event.attributionReason = endpointAttribution.reason;
    event.resolverBasis = endpointAttribution.basis;
    event.endpointSubtype = endpointAttribution.subtype;
    event.endpointGeographyStatus = endpointGeography?.status;
    event.endpointGeographyRegion = endpointGeography?.region;
    event.endpointGeographyProvider = endpointGeography?.provider;
    event.endpointGeographyLocationLabel = endpointGeography?.locationLabel;
    event.endpointGeographyJurisdiction = endpointGeography?.jurisdiction;
    event.endpointGeographyPrecision = endpointGeography?.precision;
    event.endpointGeographyBasis = endpointGeography?.basis;
  }

  for (const event of input.networkResponseEvents) {
    const hostname = event.hostname ?? getHostname(event.responseUrl ?? event.url);
    const party = classifyHostnameParty(hostname, firstPartyHostname);
    event.hostname = hostname ?? undefined;
    event.registrableDomain = getRegistrableDomain(hostname) ?? undefined;
    event.firstParty = party === "first_party";
    event.thirdParty = party === "third_party";
    event.setCookieMetadata = event.setCookieMetadata.map((cookie) => {
      const cookieParty = classifyCookieParty(cookie.domain ?? hostname, firstPartyHostname);
      return {
        ...cookie,
        firstParty: cookieParty === "first_party",
        thirdParty: cookieParty === "third_party",
      };
    });
  }

  for (const event of input.cookieEvents) {
    const knowledge = resolveCanonicalCookieKnowledge(event.cookieName, {
      purposePolicyVersion: COOKIE_PURPOSE_POLICY,
      cookieDomain: event.cookieDomain ?? event.hostname,
    });
    const hostname = getHostname(event.cookieDomain ?? event.hostname);
    const party = classifyCookieParty(event.cookieDomain ?? hostname, firstPartyHostname);
    event.hostname = hostname ?? undefined;
    event.registrableDomain = getRegistrableDomain(hostname) ?? undefined;
    event.firstParty = party === "first_party";
    event.thirdParty = party === "third_party";
    event.cookieParty = party;
    event.cookiePurpose = canonicalCookiePurpose(knowledge.category);
    event.cookieClassification = resolveCanonicalCookieClassification(event.cookieName, { cookieDomain: event.cookieDomain ?? event.hostname });
    event.description = knowledge.description;
    event.dataTypes = knowledge.dataTypes;
    event.cookieEssentiality = knowledge.essentiality;
    event.cookieEssentialityConfidence = knowledge.essentiality === "unknown" ? undefined : 0.98;
    event.cookieEssentialityReasonCodes = knowledge.category === "unknown"
      ? [knowledge.documentedPurposes?.length ? "canonical_cookie_purpose_unresolved" : "canonical_cookie_knowledge_no_match", `cookie_purpose_policy:${COOKIE_PURPOSE_POLICY}`]
      : [`canonical_cookie_kb:${knowledge.category}`, `cookie_purpose_policy:${COOKIE_PURPOSE_POLICY}`];
    event.cookieClassificationBasis = unique([
      ...event.cookieClassificationBasis.filter((basis) =>
        basis !== "first_party" && basis !== "third_party" && basis !== "unknown"
      ),
      party,
      "final_document_party",
      `canonical_cookie_kb:${knowledge.category}`,
    ]);
  }

  for (const event of [...input.scriptEvents, ...input.iframeEvents]) {
    const evidenceUrl = event.eventType === "script"
      ? event.scriptUrl ?? event.url
      : event.frameUrl ?? event.url;
    const hostname = event.hostname ?? getHostname(evidenceUrl);
    const party = classifyHostnameParty(hostname, firstPartyHostname);
    event.hostname = hostname ?? undefined;
    event.registrableDomain = getRegistrableDomain(hostname) ?? undefined;
    event.firstParty = party === "first_party";
    event.thirdParty = party === "third_party";
  }

  return { firstPartyDomain, firstPartyHostname };
}

export interface PreConsentRuntimeScannerResult {
  accessibilityAudit?: AccessibilityAuditObservation;
  cmpBasicEvidence?: CmpBasicEvidence;
  gpcSignalObservation?: GpcSignalObservation;
  gpcOptOutObservation?: GpcOptOutObservation;
  gpcObservationSession?: GpcObservationSession;
  gpcImpactCapture?: GpcImpactCapture;
  gpcIdentityVisit?: import("@certscore/contracts").GpcIdentityVisit;
  gpcNavigationRecovery?: import("@certscore/contracts").GpcNavigationRecovery;
  gpcImpactSemanticObservation?: GpcOptOutObservation;
  runtimeEvidenceGraph?: RuntimeEvidenceGraph;
  runtimeScriptEvidence?: import("@certscore/contracts").RuntimeScriptEvidence[];
  storageReadTrace?: import("@certscore/contracts").StorageReadTrace;
  moduleRun: ScanModuleRun;
  runtimeTimeline: RuntimeEvidenceEvent[];
  networkEvents: NetworkEvent[];
  networkResponseEvents: NetworkResponseEvent[];
  automatedAccessObservation: AutomatedAccessObservation;
  cookieEvents: CookieEvent[];
  cookieSnapshots: CookieSnapshot[];
  storageSnapshots: StorageSnapshot[];
  scriptEvents: ScriptEvent[];
  iframeEvents: IframeEvent[];
  consentUiObservations: ConsentUiObservation[];
  collectionSurfaceSnapshots?: import("@certscore/contracts").CollectionSurfaceSnapshot[];
  formDestinationTrace?: import("@certscore/contracts").FormDestinationTrace;
  collectionSurfaceInventory?: CollectionSurfaceInventory;
  collectionSurfaceObservations: CollectionSurfaceObservation[];
  cmpRuntimeObservations: CmpRuntimeObservation[];
  siteIntegrityObservation?: SiteIntegrityObservation;
  transportSecurityObservations: TransportSecurityObservation[];
  screenshots: ScreenshotArtifact[];
  visualCapture: VisualCaptureSummary;
  domSnapshots: DomSnapshotArtifact[];
  artifactRefs: ArtifactRef[];
  vendorResolverInputs: VendorResolverInput[];
  renderedPolicyLinks: RetainedRenderedPolicyLink[];
  /** Runtime-only same-session page; never persisted or projected. */
  renderedPolicyRecoveryPage?: Page;
  /** Runtime-only owned browser paired with renderedPolicyRecoveryPage. */
  renderedPolicyRecoveryBrowser?: Browser;
}

export type RetainedRenderedPolicyLink = {
  linkVisibility?: "visible" | "hidden";
  accessibleNameSource?: "aria_label" | "aria_labelledby" | "text" | "image_alt" | "svg_title" | "title" | "none";
  documentLanguage?: string;
  domLocation: "footer" | "header" | "nav" | "body";
  href: string;
  linkText: string;
  pageUrl: string;
  selector?: string;
};

export async function preConsentRuntimeScanner(
  input: PreConsentRuntimeScannerInput,
): Promise<PreConsentRuntimeScannerResult> {
  const parentSignal = input.signal;
  const softDeadlineSignal = input.softDeadlineSignal;
  const effectiveSignal = parentSignal && softDeadlineSignal
    ? AbortSignal.any([parentSignal, softDeadlineSignal])
    : parentSignal ?? softDeadlineSignal;
  if (effectiveSignal !== input.signal) {
    input = { ...input, signal: effectiveSignal };
  }
  throwIfAborted(input.signal);
  const moduleStartedAtMs = Date.now();
  const moduleDeadlineAtMs = moduleStartedAtMs + input.internalBudgetMs;
  const moduleStartedAt = new Date(moduleStartedAtMs).toISOString();
  const lifecycleCheckpoint = (
    label: "scanner_started" | "browser_launch" | "browser_context" | "probe_install" | "page_navigation" | "passive_quiet_gate_started",
    status: "started" | "completed",
  ) => {
    try {
      input.onLifecycleCheckpoint?.({ atMs: Date.now(), label, status });
    } catch {
      // Diagnostic observers must never affect evidence capture.
    }
  };
  lifecycleCheckpoint("scanner_started", "completed");
  const remainingModuleBudgetMs = () => Math.max(0, input.internalBudgetMs - (Date.now() - moduleStartedAtMs));
  const timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]> = [];
  const captureScope = input.captureScope ?? "combined";
  const captureRuntimeEvidence = captureScope !== "consent_proof";
  const captureConsentEvidence = captureScope !== "runtime_evidence";
  // A crawl page has no separate consent-proof worker. Reuse the passive
  // post-settle DOM inventory without enabling screenshots or geometry.
  const captureCrawlConsentInventory = captureScope === "runtime_evidence" &&
    input.pairedInventoryCapture === true && !input.globalPrivacyControlEnabled;
  const captureRenderedPolicyEvidence = captureScope === "combined";
  const bindStartingPageText = captureScope === "runtime_evidence" && !input.globalPrivacyControlEnabled &&
    input.executionProfile !== "inventory_only";
  const captureGateRuntimeText = bindStartingPageText && isGateRuntimeTextTarget(input.normalizedUrl);
  const requiredAccessibility = Boolean(input.accessibilityScanId && !input.globalPrivacyControlEnabled && input.executionProfile !== "inventory_only");
  const requiredTailReserveMs = requiredAccessibility ? ACCESSIBILITY_AUDIT_BUDGET_MS : 0;
  const passiveEvidenceActivity = createPassiveEvidenceActivityTracker();
  const impactOptions = {
    diagnostic15Seconds: input.gpcComparisonMinDurationMs === 15000,
    adaptive: input.localGpcAdaptiveParticipant,
    expectedEnabled: input.globalPrivacyControlEnabled === true, now: () => elapsed(input.scanStartedAtMs),
    quietSnapshot: (readbackAtMs: number) => passiveEvidenceActivity.snapshot(input.scanStartedAtMs + readbackAtMs),
  };
  const impactEnabled = captureScope === "runtime_evidence" && (input.executionProfile !== "inventory_only" || input.pairedInventoryCapture === true);
  const navigationRecovery = impactEnabled && input.localGpcNavigationRecovery === true
    ? createGpcNavigationRecovery({...impactOptions, deadlineMs: moduleStartedAtMs - input.scanStartedAtMs + input.internalBudgetMs}) : undefined;
  const impactCapture = navigationRecovery ?? (impactEnabled ? createGpcImpactCapture(impactOptions) : undefined);
  const screenshotMode = captureConsentEvidence
    ? input.screenshotMode ?? "always"
    : "never";
  let firstPartyHostname = getHostname(input.normalizedUrl) ?? undefined;
  let firstPartyDomain = getRegistrableDomainFromUrl(input.normalizedUrl) ?? undefined;
  const networkEvents: NetworkEvent[] = [];
  let googleRemarketingRequests = 0;
  const networkResponseEvents: NetworkResponseEvent[] = [];
  const targetInfrastructureProviders = new Set<AutomatedAccessObservation["targetInfrastructure"]["providerCandidates"][number]>();
  const targetInfrastructureSignalCodes = new Set<string>();
  const cookieEvents: CookieEvent[] = [];
  const scriptEvents: ScriptEvent[] = [];
  const iframeEvents: IframeEvent[] = [];
  const browserApiAccessEvents: RuntimeEvidenceEvent[] = [];
  const activeHttpResponses = new Map<string, { requestId: string; kind: string; documentUrl?: string } | null>();
  const failedHttpRequests: Array<{ requestId?: string; url: string; resourceType?: string; failureText?: string; pageUrl?: string }> = [];
  const mixedContentConsoleMessages: string[] = [];
  const vendorResolverInputs: VendorResolverInput[] = [];
  const runtimeErrors: string[] = [];
  const screenshotErrors: string[] = [];
  const navigationNotes: string[] = [];

  const requestIds = new WeakMap<Request, string>();
  const guardPhases = new Map<string, "validation_pending" | "validated" | "denied">();
  const requestEvents = new WeakMap<Request, NetworkEvent>();
  const pendingResponseCaptures = new Set<Promise<void>>();
  let responseCaptureFinalized = false;
  const responseCompletionRecovery = createResponseCompletionRecovery<Request, Response>({
    finalized: () => responseCaptureFinalized,
    responseFor: request => request.response(), requestOf: response => response.request(), capture: captureResponse,
  });
  const cdpInitiatorsByUrl = new Map<string, string[][]>();
  const browserDocumentIdentityState: BrowserDocumentIdentityState = { mainDocumentRevision: 0 };
  const readRuntimeTextBinding = () => ({
    url: page.url(),
    documentIdentity: currentBrowserDocumentIdentity(page),
    revision: browserDocumentIdentityState.routeRevision,
  });
  let networkMetadataSession: CDPSession | null = null;
  let termlyNetworkInventory:ReturnType<typeof installPassiveTermlyInventoryCapture>|undefined;
  let visualCapture: VisualCaptureSummary = {
    status: "unavailable",
    failureReason: screenshotMode === "never" ? "skipped_by_mode" : "unknown",
    artifactRefs: [],
    notes: screenshotMode === "never" ? ["Pre-consent screenshot capture disabled by scan mode."] : [],
  };
  const transportNetworkProbesPromise = captureRuntimeEvidence && input.executionProfile !== "inventory_only"
    ? startTransportNetworkProbes(
      input.normalizedUrl,
      input.signal,
      moduleDeadlineAtMs,
    )
    : Promise.resolve<TransportNetworkProbes | null>(null);

  const browserMode = input.browserMode ?? "headless";
  const ownsBrowser = !input.browser;
  let retainOwnedBrowserForPolicyRecovery = false;
  lifecycleCheckpoint("browser_launch", "started");
  const launchOptions = chromiumLaunchOptions({ headless: browserMode !== "headed" });
  const proxyDestinations = ownsBrowser && captureRuntimeEvidence && !input.retainRenderedPolicyRecoverySession
    ? await createProxyDestinationCapture(launchOptions) : undefined;
  if (process.env.CERTSCORE_PROXY_DESTINATION_ENABLED === "1") console.info(JSON.stringify({event:"proxy_destination_setup",enabled:!!proxyDestinations,ownsBrowser,captureRuntimeEvidence,policyRecovery:!!input.retainRenderedPolicyRecoverySession,hasProxy:!!launchOptions.proxy}));
  const browser = input.browser ?? await recordTiming(timingBreakdown, "browser launch", `Playwright Chromium launch (${browserMode}).`, () =>
    chromium.launch(proxyDestinations?.launch ?? launchOptions)
  ).catch(async error => { await proxyDestinations?.close(); throw error; });
  lifecycleCheckpoint("browser_launch", "completed");
  lifecycleCheckpoint("browser_context", "started");
  const context = await recordTiming(timingBreakdown, "browser context", "New isolated browser context and page.", async () => {
    const newContext = await createPassiveBrowserContext(
      browser,
      input.globalPrivacyControlEnabled === true,
      input.openBrowserContext && (options => input.openBrowserContext!(options,
        input.signal && input.softDeadlineSignal ? AbortSignal.any([input.signal, input.softDeadlineSignal])
          : input.signal ?? input.softDeadlineSignal)),
    );
    const newPage = await newContext.newPage();
    return { newContext, newPage };
  }).catch(async error => {
    if (ownsBrowser) await browser.close().catch(() => {});
    await proxyDestinations?.close();
    throw error;
  });
  lifecycleCheckpoint("browser_context", "completed");
  const page = context.newPage;
  const cmpInitialization = captureScope === "consent_proof" ? createCmpInitializationTracker({
    readBinding: () => ({ url: page.url(), token: currentBrowserDocumentIdentity(page)?.token }),
    isCurrent: () => !input.signal?.aborted && remainingModuleBudgetMs() > 0,
    signal: input.signal,
  }) : undefined;
  if (input.captureScope === "consent_proof") await installBorlabsDeferredDialogReveal(page);
  let prominenceSettleAttempted = false;
  const settleConsentProminence = async (pairObserved: boolean) => {
    if (prominenceSettleAttempted || !pairObserved || input.captureScope !== "consent_proof" || screenshotMode === "never") return;
    prominenceSettleAttempted = true;
    const memoryMb = process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE === undefined
      ? (process.env.AWS_LAMBDA_FUNCTION_NAME ? NaN : 3008) : Number(process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE);
    const settleMs = Math.min(consentProminenceSettleBudgetMs(memoryMb), Math.max(0, remainingModuleBudgetMs() - 1500));
    if (settleMs <= 0) return;
    await recordTiming(timingBreakdown, "consent prominence document settle",
      "One bounded load wait before the existing paired geometry and screenshot; no consent interaction or deadline extension.",
      async () => {
        try { await page.waitForLoadState("load", { timeout: settleMs }); return "completed" as const; }
        catch (error) { return error instanceof Error && error.name === "TimeoutError" ? "timed_out" as const : "failed" as const; }
      }, outcome => outcome);
  };
  const browserContext = context.newContext;
  let consentFrameRevision = 0;
  const recordConsentFrameChange = () => { consentFrameRevision += 1; cmpInitialization?.notifyBindingChanged(); };
  page.on("framenavigated", recordConsentFrameChange);
  page.on("frameattached", recordConsentFrameChange);
  page.on("framedetached", recordConsentFrameChange);
  const entryGuard = entryNavigationGuardObserver(page);
  if (input.navigationHosts) {
    const hosts = new Set(input.navigationHosts);
    await browserContext.route("**/*", async route => {
      const request = route.request();
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        const hostAllowed = hosts.has(new URL(request.url()).hostname);
        if (!hostAllowed || input.navigationAllowed?.(request.url()) === false) {
          entryGuard.bind(request);
          entryGuard.deny(request, { reason: hostAllowed ? "navigation_route_denied" : "navigation_host_denied" });
          await route.abort("blockedbyclient");
          return;
        }
      }
      await route.fallback();
    });
  }
  const prototypeBinding = input.gpcOptOutPrototype && captureRuntimeEvidence ? {
    captureId: randomUUID(), documentIdentity: () => currentBrowserDocumentIdentity(page),
  } : undefined;
  const impactSemanticBinding = impactCapture && input.gpcImpactScanId && !prototypeBinding ? {
    captureId: randomUUID(), documentIdentity: () => currentBrowserDocumentIdentity(page),
  } : undefined;
  const impactMonitorKey = impactSemanticBinding ? `__certscore_gpc_${impactSemanticBinding.captureId.replaceAll("-", "")}` : undefined;
  let localBodyInspections = 0;
  const localGraph=input.runtimeGraph;
  const scanIdentity=localGraph?.localGpcIdentity;
  const tokenizeUuid=localGraph && typeof scanIdentity==="object" ? (uuid:string)=>scanIdentity.tokenFor(localGraph.scanId,uuid) : undefined;
  const localClock = tokenizeUuid ? localCmpRequestClock(input.scanStartedAtMs) : undefined;
  const localHttp = localClock ? localHttpOutcomes() : undefined;
  if (impactMonitorKey) await installGpcSemanticMonitor(browserContext, impactMonitorKey, !!localClock);
  let retainedImpactSemanticObservation: GpcOptOutObservation | undefined;
  const gpcObservationSession = prototypeBinding ? await startGpcObservationSession({
    page, localRequestTimeline:!!localClock, scanId: input.gpcOptOutPrototype!.scanId, captureId: prototypeBinding.captureId, scanStartedAtMs: input.scanStartedAtMs,
    impactCapture: input.globalPrivacyControlEnabled === true ? impactCapture : undefined,
  }).catch(() => undefined) : undefined;
  let gpcMonitorResult: { callbacks: number; dropped: number; registered: boolean } | undefined;
  const gpcSignalCapture = captureRuntimeEvidence ? createGpcSignalCapture({
    context: browserContext, page, enabled: input.globalPrivacyControlEnabled === true,
    scanStartedAtMs: input.scanStartedAtMs, waitMode: input.waitMode, internalBudgetMs: input.internalBudgetMs,
    prototypeBinding,
    impactReadback: impactCapture ? { documentIdentity: () => currentBrowserDocumentIdentity(page), bind: impactCapture.bindReadback } : undefined,
  }) : undefined;
  const graphCapture = captureRuntimeEvidence && input.runtimeGraph
    ? await installRuntimeGraphCapture(page, input.runtimeGraph)
    : undefined;
  const finishGraph = (reason?: string) => {
    responseCaptureFinalized = true;
    try { return graphCapture?.finish(reason ?? (pendingResponseCaptures.size ? "legacy_response_enrichment_incomplete" : undefined), networkEvents); } catch { return undefined; }
  };
  let pageCrashObserved = false;
  const recordPageCrash = () => {
    if (responseCaptureFinalized) return;
    recordConsentFrameChange();
    impactCapture?.invalidate("renderer_crash");
    if (pageCrashObserved) return;
    pageCrashObserved = true;
    runtimeErrors.push("Chromium renderer crash event observed for the pre-consent page.");
  };
  page.on("crash", recordPageCrash);
  networkMetadataSession = await installCdpNetworkMetadataCapture(page, {
    initiatorsByUrl: cdpInitiatorsByUrl,
    documentIdentityState: browserDocumentIdentityState,
    trackRuntimeDocument: bindStartingPageText,
    onSessionReady:(session,mainFrameId)=>{
      if (localHttp) {
        session.on("Network.requestWillBeSent", e => localHttp.start(e));
        session.on("Network.responseReceived", e => localHttp.response(e.requestId,e.response));
        session.on("Network.loadingFailed", e => localHttp.failed(e.requestId,!!e.blockedReason,!!e.canceled));
      }
      if (localClock && mainFrameId) {
        session.on("Page.frameNavigated", e => localClock.navigate(e.frame));
        session.on("Page.frameDetached", e => localClock.detach(e.frameId));
        session.on("Network.requestWillBeSent", e => localClock.onStart(e,mainFrameId));
      }
      if(input.captureScope!=="consent_proof" || !input.cmpBasicScanId || !mainFrameId)return;
      termlyNetworkInventory=installPassiveTermlyInventoryCapture({session,mainFrameId,targetUrl:input.normalizedUrl,
        now:()=>elapsed(input.scanStartedAtMs),readBinding:()=>({url:page.url(),token:currentBrowserDocumentIdentity(page)?.token}),
        isCurrent:()=>!cmpBasicCaptureClosed && !input.signal?.aborted && remainingModuleBudgetMs()>0});
    },
    // The installed GPC observer forwards one original document stream and
    // commit timestamp. Baseline and unavailable-session paths retain theirs.
    impactCapture: gpcObservationSession && input.globalPrivacyControlEnabled === true ? undefined : impactCapture,
  }).catch((error) => {
    runtimeErrors.push(`CDP network metadata capture unavailable: ${errorMessageFromUnknown(error)}`);
    return null;
  });
  const abortRuntime = () => {
    void browserContext.close().catch(() => undefined);
    if (ownsBrowser) {
      void browser.close().catch(() => undefined);
    }
  };
  input.signal?.addEventListener("abort", abortRuntime, { once: true });
  if (input.signal?.aborted) abortRuntime();
  lifecycleCheckpoint("probe_install", "started");
  await recordTiming(
    timingBreakdown,
    "browser api probe install",
    "Install bounded pre-consent browser API access probes for entropy/fingerprinting review.",
    () => installBrowserApiAccessProbe(browserContext, captureScope !== "consent_proof"),
  );
  if (captureConsentEvidence || captureCrawlConsentInventory) {
    await recordTiming(
      timingBreakdown,
      "consent inventory probe install",
      "Install deterministic consent-control DOM inventory helper for main document, open shadow roots, and same-origin frames.",
      () => installConsentInventoryProbe(browserContext),
    );
  } else {
    recordInstantTiming(
      timingBreakdown,
      "consent inventory probe install skipped",
      "Dedicated runtime-evidence lane leaves consent-control inventory to the parallel consent-proof Lambda.",
    );
  }
  await recordTiming(
    timingBreakdown,
    "cookie write probe install",
    "Install a bounded metadata-only document.cookie write probe; cookie values are not retained.",
    () => graphCapture ? Promise.resolve() : installCookieWriteProbe(browserContext),
  );
  lifecycleCheckpoint("probe_install", "completed");

  for (const fulfiller of input.routeFulfillers ?? []) {
    await browserContext.route(fulfiller.urlPattern, async (route: Route) => {
      await route.fulfill({
        status: fulfiller.status ?? 200,
        contentType: fulfiller.contentType ?? "text/plain",
        body: fulfiller.body ?? "",
        headers: fulfiller.headers,
      });
    });
  }
  if (input.stubHeavyResources) {
    await browserContext.route("**/*", async (route) => {
      if (await maybeFulfillHeavyResource(route)) {
        return;
      }
      await route.continue();
    });
  }
  const webBotAuthRoute = await installWebBotAuthRoute(browserContext);
  await installPublicNetworkGuardRoute(browserContext, {
    signal: input.signal,
    onRequestPhase: (request, phase, diagnostic) => {
      if (phase === "validation_pending") entryGuard.bind(request);
      if (phase === "denied" && diagnostic) {
        const { reason, resolverCode } = diagnostic;
        entryGuard.deny(request, { reason, ...(resolverCode ? { resolverCode } : {}) });
      }
      if (!captureConsentEvidence) return;
      const id = requestIds.get(request);
      if (id && (guardPhases.has(id) || guardPhases.size < 2000)) guardPhases.set(id, phase);
    },
  });

  const formTracing = captureScope === "runtime_evidence" ? await installFormDestinationTracing(page, input.scanStartedAtMs, () => currentBrowserDocumentIdentity(page)).catch(() => null) : null;

  page.on("request", (request) => {
    if (responseCaptureFinalized) return;
    const requestUrl = request.url();
    if (!isHttpUrl(requestUrl)) {
      return;
    }
    if (request.isNavigationRequest()) entryGuard.bind(request);
    passiveEvidenceActivity.markRequestStarted(request);

    const requestId = nextId("req");
    requestIds.set(request, requestId);
    const hostname = getHostname(requestUrl) ?? undefined;
    const registrableDomain = getRegistrableDomain(hostname) ?? undefined;
    const party = classifyHostnameParty(hostname, firstPartyHostname);
    const frame = request.frame();
    const frameUrl = frame.url();
    const isMainFrame = frame === page.mainFrame();
    const redirectedFrom = request.redirectedFrom();
    const redirectedFromId = redirectedFrom ? requestIds.get(redirectedFrom) : undefined;
    const headers = request.headers();
    const safeHeaders = safeRequestHeaders(headers);
    const querySignals = querySignalsFromUrl(requestUrl);
    const payload = readRuntimeRequestPayload(request);
    const collectionEndpoint = isCollectionEndpoint(requestUrl, request.resourceType());
    const endpointAttribution = classifyEndpointAttribution({
      url: requestUrl,
      hostname,
      registrableDomain,
      firstPartyDomain,
      resourceType: request.resourceType(),
      collectionEndpoint,
    });
    const endpointGeography = resolveEndpointGeography({
      collectionEndpointObserved: collectionEndpoint.observed,
      hostname,
      thirdParty: party === "third_party",
    });
    const initiatorChain = boundedInitiatorChain(
      shiftQueuedValue(cdpInitiatorsByUrl, requestUrl) ?? [],
    );
    const topLevelForParty = frameUrl === "about:blank" ? input.normalizedUrl : frameUrl;
    const responsibleScriptUrl = initiatorChain.find((value) =>
      classifyParty(value, topLevelForParty) === "third_party"
    );
    const retainedUrl = retainIdentityUrl(requestUrl);
    const event: NetworkEvent = {
      eventId: nextId("net"),
      eventType: "network_request",
      requestId,
      timestampMs: elapsed(input.scanStartedAtMs),
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      consentStateAtTime: "pre_consent",
      pagePhase: "initial_navigation",
      url: retainedUrl,
      hostname,
      registrableDomain,
      firstParty: party === "first_party",
      thirdParty: party === "third_party",
      topLevelUrl: page.url() === "about:blank" ? input.normalizedUrl : page.url(),
      documentUrl: frameUrl === "about:blank" ? undefined : frameUrl,
      frameContext: {
        frameId: stableFrameId(frameUrl),
        frameUrl: frameUrl === "about:blank" ? undefined : frameUrl,
        parentFrameId: frame.parentFrame() ? stableFrameId(frame.parentFrame()?.url()) : undefined,
        isMainFrame,
        isSubFrame: !isMainFrame,
      },
      initiatorType: request.resourceType(),
      initiatorUrl: frameUrl === "about:blank" ? undefined : frameUrl,
      initiatorStack: initiatorChain,
      evidenceRefs: [],
      confidence: 0.95,
      directVsInferred: "direct",
      method: request.method(),
      resourceType: request.resourceType(),
      requestUrl: retainedUrl,
      normalizedUrl: normalizeUrlSafely(retainedUrl),
      requestHostname: hostname,
      path: pathFromUrl(retainedUrl),
      queryParamNames: querySignals.queryParamNames,
      identifierParamNames: querySignals.identifierParamNames,
      advertisingClickIdParamNames: querySignals.advertisingClickIdParamNames,
      tagContainerParamNames: querySignals.tagContainerParamNames,
      hasIdentifierLikeParameters: querySignals.identifierParamNames.length > 0,
      hasAdvertisingClickIdParameters: querySignals.advertisingClickIdParamNames.length > 0,
      hasTagContainerParameters: querySignals.tagContainerParamNames.length > 0,
      isMainFrame,
      isSubFrame: !isMainFrame,
      isThirdParty: party === "third_party",
      idSyncEndpoint: isCanonicalIdSyncEndpoint(hostname),
      parentRequestId: redirectedFromId,
      redirectChainRequestIds: redirectChainIds(request, requestIds),
      responsibleScriptUrl,
      requestHeaders: safeHeaders,
      cookieHeaderPresent: safeHeaders.cookieHeaderPresent,
      cookieNamesSent: safeHeaders.cookieNames,
      authorizationHeaderPresent: safeHeaders.authorizationHeaderPresent,
      collectionEndpointObserved: collectionEndpoint.observed,
      endpointCategory: collectionEndpoint.category,
      endpointSubtype: endpointAttribution.subtype,
      attributionStatus: endpointAttribution.status,
      attributionReason: endpointAttribution.reason,
      resolverBasis: endpointAttribution.basis,
      endpointGeographyStatus: endpointGeography?.status,
      endpointGeographyRegion: endpointGeography?.region,
      endpointGeographyProvider: endpointGeography?.provider,
      endpointGeographyLocationLabel: endpointGeography?.locationLabel,
      endpointGeographyJurisdiction: endpointGeography?.jurisdiction,
      endpointGeographyPrecision: endpointGeography?.precision,
      endpointGeographyBasis: endpointGeography?.basis,
      relatedEvidenceRefs: [],
      requestPayloadSignals: payload.signals,
    };
    if (localClock && request.method()==="POST" && (hostname==="alb.reddit.com" || hostname==="pagead2.googlesyndication.com")) {
      const readUuid = tokenizeUuid && ((uuid:string) => {
        const token = tokenizeUuid(uuid);
        if (isMainFrame) graphCapture?.observeRedditPostUuid(token.id, uuid);
        return token;
      });
      event.localVendorPost=readLocalVendorPost(new URL(requestUrl),request.method(),payload.body,headers["content-type"] ?? "",readUuid);
    }
    if (localClock && request.method() === "POST" && (hostname === "htlb.casalemedia.com" || hostname === "fastlane.rubiconproject.com")) {
      const url = new URL(requestUrl);
      if (isIndexExchangeCollection(url) || isRubiconExchangeCollection(url)) {
        event.localBodyGpp = localBodyInspections++ < 32 ? localOpenRtbGpp(url,payload.body) : {coverage:"inspection_cap"};
      }
    }
    if (localClock && !isMainFrame && request.certscoreNetworkId) localClock.bindChild(event,request.certscoreNetworkId,requestUrl);
    if (localClock && !isMainFrame && requestUrl.includes("facebook.com/tr")) {
      event.localChildMetaPixel = readMetaPixel(new URL(requestUrl),request.method(),payload.body,headers["content-type"] ?? "")?.safe;
    }
    if (localHttp && request.certscoreNetworkId && request.certscoreNetworkId.length<=160) {
      let hop=0;
      for (let from=redirectedFrom; from && hop<24; from=from.redirectedFrom()) hop++;
      if (hop<24) {
        localHttp.bind(event,request.certscoreNetworkId,hop,request.method(),requestUrl);
        if (isMainFrame) event.sharedRequestId=graphIdentity("main","request",request.certscoreNetworkId,hop);
      }
    }
    if (isMainFrame && localClock) {
      localClock?.bind(event);
      if (redirectedFromId && redirectedFrom && redirectedFrom.frame() === frame && hasRedirectQueryIdentityMatch(redirectedFrom.url(), requestUrl))
        event.localRedirectIdentityMatch = true;
      if (requestUrl.includes("facebook.com/tr")) {
        const meta = readMetaPixel(new URL(requestUrl), request.method(), payload.body, headers["content-type"] ?? "");
        if (meta) {
          event.metaPixel = meta.safe;
          // Preserve the existing URL qualification before dropping the wire query.
          if (requestUrl.includes("?")) event.metaPixelUrlQualification = inspectGpcRequestQualification(requestUrl, {
            gpcDelivered: safeHeaders.secGpc === "1", requestAtMs: event.timestampMs,
          });
        }
      }
    }
    const googleConsentMode = captureGoogleConsentModeRequest({ url: requestUrl, requestId, timestampMs: event.timestampMs });
    if (googleConsentMode) event.googleConsentMode = googleConsentMode;
    if (isMainFrame && typeof input.runtimeGraph?.localGpcIdentity === "object" &&
        googleRemarketingRequests < 32 && requestUrl.includes("/pagead/1p-user-list/")) {
      const fields = readBeaconFields(requestUrl);
      if (fields?.endpoint === "google_remarketing") {
        event.googleRemarketingFlags = fields.query;
        googleRemarketingRequests++;
      }
    }
    // Passive form events are main-document only. Child requests must not borrow
    // its loader token or consume the form tracer's bounded request inventory.
    if (isMainFrame) {
      const documentToken = currentBrowserDocumentIdentity(page)?.token;
      if (documentToken) formTracing?.request(requestId, requestUrl, request.method(), event.timestampMs, payload.body, documentToken);
    }
    networkEvents.push(event);
    cmpInitialization?.recordRequest(event);
    impactCapture?.recordRequest(event);
    gpcObservationSession?.recordRequest(event, request);
    requestEvents.set(request, event);
    vendorResolverInputs.push({
      ...resolverInputForEvent(event),
      type: request.resourceType() === "script" ? "script" : "request",
      url: input.runtimeGraph?.localGpcIdentity !== undefined ? retainBeaconRequestUrl(requestUrl) : requestUrl,
      hostname,
    });
    for (const cookieName of safeHeaders.cookieNames) {
      vendorResolverInputs.push({
        ...resolverInputForEvent(event, cookieName),
        type: "cookie",
        cookieName,
        hostname,
        matchSource: "request_cookie",
      });
    }
  });

  page.on("response", (response) => {
    const formRequestId = requestIds.get(response.request());
    cmpInitialization?.recordResponse(formRequestId, response.status());
    if (formRequestId) formTracing?.status(formRequestId, "response_observed");
    if (responseCaptureFinalized) return;
    if (captureScope !== "consent_proof" && response.url().startsWith("http://") &&
        ["script", "stylesheet"].includes(response.request().resourceType()) && requestEvents.get(response.request())?.isMainFrame === true) {
      const url = response.url();
      const requestId = requestIds.get(response.request());
      const kind = response.request().resourceType();
      const documentUrl = requestEvents.get(response.request())?.documentUrl;
      const eligible = requestId && documentUrl && !response.fromServiceWorker() &&
        response.status() === 200 && !response.request().redirectedFrom();
      const previous = activeHttpResponses.get(url);
      if (previous === undefined && activeHttpResponses.size < 48) {
        activeHttpResponses.set(url, eligible ? { requestId, kind, documentUrl } : null);
      } else if (previous && (!eligible || previous.kind !== kind || previous.documentUrl !== documentUrl)) {
        activeHttpResponses.set(url, null);
      }
    }
    if (isHttpUrl(response.url())) passiveEvidenceActivity.noteActivity();
    const capture = captureResponse(response).catch(() => {
      if (!responseCaptureFinalized) runtimeErrors.push("Response metadata capture incomplete.");
    }).finally(() => pendingResponseCaptures.delete(capture));
    pendingResponseCaptures.add(capture);
  });
  page.on("requestfinished", (request) => {
    if (!responseCaptureFinalized) {
      cmpInitialization?.finish(requestIds.get(request), "completed");
      if (cmpInitialization) startCmpBasicCapture();
    }
    if (!isHttpUrl(request.url())) return;
    passiveEvidenceActivity.markRequestFinished(request);
    const recovery = responseCompletionRecovery.recover(request);
    if (recovery) {
      const capture = recovery.catch(() => {
        if (!responseCaptureFinalized) runtimeErrors.push("Completed-request response confirmation unavailable.");
      }).finally(() => pendingResponseCaptures.delete(capture));
      pendingResponseCaptures.add(capture);
    }
  });
  page.on("requestfailed", (request) => {
    if (responseCaptureFinalized) return;
    const formRequestId = requestIds.get(request);
    cmpInitialization?.finish(formRequestId, "failed");
    if (cmpInitialization) startCmpBasicCapture();
    if (formRequestId) formTracing?.status(formRequestId, "failed");
    const requestUrl = request.url();
    if (!isHttpUrl(requestUrl)) {
      return;
    }
    passiveEvidenceActivity.markRequestFinished(request);
    failedHttpRequests.push({
      requestId: requestIds.get(request),
      failureText: request.failure()?.errorText,
      pageUrl: request.frame().url() === "about:blank" ? page.url() : request.frame().url(),
      resourceType: request.resourceType(),
      url: requestUrl,
    });
  });
  page.on("console", (message) => {
    if (responseCaptureFinalized) return;
    const text = message.text();
    if (/mixed content|blocked.+http:|insecure.+http:/i.test(text)) {
      mixedContentConsoleMessages.push(text.slice(0, 500));
    }
  });

  const screenshots: ScreenshotArtifact[] = [];
  const measureVisualComparison = createConsentVisualComparisonCollector(screenshots, input.scanStartedAtMs, remainingModuleBudgetMs, undefined,
    diagnostic => timingBreakdown.push({ label: "consent pixel comparison", durationMs: diagnostic.elapsedMs,
      outcome: diagnostic.status === "retained" ? "completed" : diagnostic.status === "timed_out" ? "timed_out" : "skipped",
      detail: JSON.stringify({ policy: "terminal_pair_first.v4", ...diagnostic }) }));
  const navigationAttempts: NonNullable<NonNullable<ScanModuleRun["recoveryDiagnostics"]>["attempts"]> = [];
  let challengeReloadAttempt: { index: number; attempt: typeof navigationAttempts[number] } | undefined;
  let securityChallengeRecovery: SecurityChallengeRecovery | undefined;
  let recoveryAttemptCount = 0;
  let recoveryDurationMs = 0;
  const recoveryModes = new Set<string>();
  const noteRecovery = (mode: string) => {
    recoveryAttemptCount += 1;
    recoveryModes.add(mode);
  };
  const measureRecovery = async <T>(mode: string, operation: () => Promise<T>): Promise<T> => {
    noteRecovery(mode);
    const startedAtMs = Date.now();
    try {
      return await operation();
    } finally {
      recoveryDurationMs += Date.now() - startedAtMs;
    }
  };
  const recoveryDiagnostics = (): NonNullable<ScanModuleRun["recoveryDiagnostics"]> => {
    // The reload belongs in the report. The entry-attempt list still drives
    // the existing pending-document and committed-timeout capture checks.
    const reportedAttempts = [...navigationAttempts];
    if (challengeReloadAttempt) {
      reportedAttempts.splice(challengeReloadAttempt.index, 0, challengeReloadAttempt.attempt);
    }
    return {
      attempted: recoveryAttemptCount > 0,
      attemptCount: recoveryAttemptCount,
      modes: Array.from(recoveryModes).slice(0, 12),
      durationMs: recoveryDurationMs,
      attempts: reportedAttempts.slice(0, 8),
      ...(securityChallengeRecovery ? { securityChallenge: structuredClone(securityChallengeRecovery) } : {}),
    };
  };
  let earlyScreenshotCaptured = false;
  let supplementalScreenshotAttempted = false;
  let consentGeometryDiagnosticWritten = false;
  let latestRetainedConsentGeometry: ConsentControlGeometryArtifact | undefined;
  let latestRetainedConsentGeometryAccess: ConsentGeometryAccessDiagnostic | undefined;
  let consentGeometryArtifactRetained = false;
  let consentRefreshDiagnostic: ConsentRefreshDiagnosticOutcome | undefined;
  const finalizeConsentGeometryCoverage = (observation: ConsentUiObservation) =>
    reconcileConsentGeometryInventoryCoverage({ observation,
      geometry: consentGeometryArtifactRetained ? latestRetainedConsentGeometry : null,
      scanStartedAtMs: input.scanStartedAtMs });
  const finalizeConsentCaptureDiagnostic = (observation: ConsentUiObservation) => {
    const finalized = finalizeConsentGeometryCoverage(observation);
    if (input.captureScope !== "consent_proof") return finalized;
    return {...finalized, captureDiagnostic: buildConsentCaptureDiagnostic({observation: finalized,
      geometry: consentGeometryArtifactRetained ? latestRetainedConsentGeometry : null,
      scanStartedAtMs: input.scanStartedAtMs, refresh: consentRefreshDiagnostic})};
  };
  // The settled packet can satisfy timing readiness while the dedicated
  // diagnostic remains pending, including its screenshot/scroll recovery.
  let pairedConsentGeometryProof: { geometry: ConsentControlGeometryArtifact; frames: Frame[]; frameRevision: number } | undefined;
  let initialNavigationHttpStatus: number | undefined;
  let committedConsentResponse: { url: string; httpStatus: number; documentRevision: number } | undefined;
  const committedAccessResponses = new WeakMap<ConsentGeometryAccessDiagnostic, CommittedConsentResponse>();
  const consentAccessForGeometry = (access: ConsentGeometryAccessDiagnostic, geometry: ConsentControlGeometryArtifact) => {
    const binding = { url: geometry.pageUrl, documentIdentity: geometry.documentIdentity };
    return retainCommittedConsentHttpStatus(access, committedAccessResponses.get(access), binding, binding);
  };
  let effectiveNavigationUrl = input.normalizedUrl;
  const fallbackConsentUiObservations: ConsentUiObservation[] = [];
  const fallbackDomSnapshots: DomSnapshotArtifact[] = [];
  let retainedBlockingChallengeSnapshot: DomSnapshotArtifact | undefined;
  const collectBoundConsentGeometryPageAccess = async (...args: Parameters<typeof collectConsentGeometryPageAccess>) => {
    const before = { url: page.url(), documentIdentity: currentBrowserDocumentIdentity(page) };
    const beforeRevision = browserDocumentIdentityState.mainDocumentRevision;
    const access = await collectConsentGeometryPageAccess(...args);
    const after = { url: page.url(), documentIdentity: currentBrowserDocumentIdentity(page) };
    const screenshot = screenshots.find(image => image.consentStateAtTime === "pre_consent" &&
      image.url === before.url && image.documentIdentity?.token === before.documentIdentity?.token &&
      image.retentionStatus !== "withheld" && image.captureMethod &&
      ["primary_full_page", "primary_viewport_fallback"].includes(image.captureMethod));
    const proof = access.blockingFrameChallenge;
    retainedBlockingChallengeSnapshot = proof && screenshot && before.documentIdentity?.token &&
      sameDocumentCaptureBinding(before, after) && elapsed(input.scanStartedAtMs) - screenshot.capturedAtMs <= 2000
      ? {
          artifactId: "dom_blocking_frame_challenge", capturedAtMs: elapsed(input.scanStartedAtMs),
          path: input.artifactWriter.artifactPath("ConsentControlGeometryEvidence.json"),
          url: before.url, documentIdentity: before.documentIdentity,
          textExcerpt: proof.textExcerpt, pagePhase: "network_idle", consentStateAtTime: "pre_consent",
          blockingFrameChallenge: { policyVersion: "blocking_frame_challenge.v1", frameUrl: proof.frameUrl,
            viewportCoverage: proof.viewportCoverage, hitTestSamples: proof.hitTestSamples,
            hitTestMatches: proof.hitTestMatches, screenshotArtifactRef: screenshot.path },
        }
      : undefined;
    if (captureScope === "consent_proof" && committedConsentResponse &&
        committedConsentResponse.url === before.url &&
        beforeRevision === committedConsentResponse.documentRevision &&
        browserDocumentIdentityState.mainDocumentRevision === committedConsentResponse.documentRevision &&
        sameDocumentCaptureBinding(before, after)) {
      committedAccessResponses.set(access, { url: committedConsentResponse.url, documentIdentity: before.documentIdentity,
        httpStatus: committedConsentResponse.httpStatus });
    }
    // Preserve the exact access result used by capture decisions. Join the
    // response only at the existing write, against that geometry's own loader.
    return access;
  };

  let retainedCookieSnapshot: CookieSnapshot | undefined;
  let retainedStorageSnapshot: StorageSnapshot | undefined;
  let retainedGpcSignalObservation: GpcSignalObservation | undefined;
  let retainedGpcOptOutObservation: GpcOptOutObservation | undefined;
  let retainedGpcObservationSession: GpcObservationSession | undefined;
  let retainedConsentUiObservation: ConsentUiObservation | undefined;
  // Boot Barn can replace the storefront with a challenge in the same tab.
  // Preserve the first live DOM inventory independently of terminal geometry.
  const bootBarnStorefront = "https://www.bootbarn.com/";
  const bootBarnConsentProof = captureScope === "consent_proof" &&
    (input.normalizedUrl === "https://bootbarn.com/" || input.normalizedUrl === bootBarnStorefront);
  let bootBarnOriginalToken: string | undefined;
  let originalBanner: ConsentUiObservation | undefined;
  const captureOriginalBanner = async (read: () => Promise<ConsentUiObservation>) => {
    if (!bootBarnConsentProof || originalBanner || page.url() !== bootBarnStorefront) return read();
    const readBinding = () => ({url: page.url(), documentIdentity: currentBrowserDocumentIdentity(page),
      revision: browserDocumentIdentityState.routeRevision});
    const before = readBinding();
    if (before.documentIdentity?.source !== "cdp_loader_id") return read();
    bootBarnOriginalToken ??= before.documentIdentity.token;
    const observation = await read();
    if (!originalBanner && !effectiveSignal?.aborted && bootBarnOriginalToken === before.documentIdentity.token &&
        sameDocumentCaptureBinding(before, readBinding()) && observation.documentUrl === before.url &&
        observation.documentIdentity?.source === "cdp_loader_id" && observation.documentIdentity.token === bootBarnOriginalToken &&
        observation.layerInspected === "first_layer" && observation.captureDiagnostics?.completedChannels.includes("dom_inventory") &&
        observation.inventoryDiagnostics?.inventorySources.includes("viewport") &&
        !observation.basis.includes("inventory:rapid_child_frame_controls") &&
        observation.controls.some(control => control.visible === true &&
          control.actionType === "accept_all" && control.label === "Accept All" && control.selectorHint === "#onetrust-accept-btn-handler")) {
      originalBanner = {...observation, observationId: "consent_ui_pre_consent_original_banner"};
    }
    return observation;
  };
  const readFirstLayerInventory = (timeoutMs: number, phase: "initial" | "post_settle") =>
    captureOriginalBanner(() => readRapidFirstLayerConsentUiObservation(page, input.scanStartedAtMs, timeoutMs, phase));
  const retainOriginalBanner = (rows: ConsentUiObservation[]) => {
    const early = originalBanner;
    if (!early || rows.some(row => row.documentUrl === early.documentUrl &&
        row.documentIdentity?.token === early.documentIdentity?.token && row.acceptControlObserved &&
        (!early.managePreferencesControlObserved || row.managePreferencesControlObserved))) return rows;
    return [early, ...rows];
  };

  let retainedCmpBasicEvidence: CmpBasicEvidence | undefined;
  let cmpBasicCaptureStarted = false;
  let cmpBasicLateInspectionComplete = false;
  let cmpBasicCaptureClosed=false;
  let cmpBasicCaptureElapsedMs=350;
  let cmpConfigurationReadiness: {url:string;token:string;apis:string[]} | undefined;
  const retainCmpConfigurationReadiness = (value:{url:string;token:string;apis:string[]}) => {
    if (!cmpBasicCaptureClosed && !effectiveSignal?.aborted && remainingModuleBudgetMs()>0 &&
        value.url===page.url() && value.token===currentBrowserDocumentIdentity(page)?.token) cmpConfigurationReadiness=value;
  };
  const currentCmpBasicEvidence = () => {
    const network=termlyNetworkInventory?.snapshot();
    termlyNetworkInventory?.close();
    if(network && retainedCmpBasicEvidence?.provider==="Termly" &&
        retainedCmpBasicEvidence.documentToken===network.documentToken && retainedCmpBasicEvidence.documentUrl===network.documentUrl){
      const parsed=cmpBasicEvidenceSchema.safeParse({...retainedCmpBasicEvidence,contractVersion:"certscore.cmp-basic-evidence.v5",
        capturedAtMs:Math.max(retainedCmpBasicEvidence.capturedAtMs,network.completedAtMs),networkCookieInventory:network,
        declarations:projectNetworkCmpCookies(network),inventoryManifest:network.inventoryManifest,
        captureProgress:{...retainedCmpBasicEvidence.captureProgress,declarationsAtMs:network.completedAtMs},
        limitations:[...retainedCmpBasicEvidence.limitations,"already_requested_cookie_response","response_inventory_not_complete"]});
      if(parsed.success)retainedCmpBasicEvidence=parsed.data;
    }
    cmpBasicCaptureClosed=true;
    cmpInitialization?.close();
    const identity = currentBrowserDocumentIdentity(page);
    return retainedCmpBasicEvidence?.documentToken === identity?.token && retainedCmpBasicEvidence?.documentUrl === page.url()
      ? retainedCmpBasicEvidence : undefined;
  };
  const startCmpBasicCapture = () => {
    if (cmpBasicCaptureClosed || !input.cmpBasicScanId || !captureConsentEvidence || cmpBasicCaptureStarted || remainingModuleBudgetMs() < 250) return;
    const readiness = {
      controlsObserved: retainedConsentUiObservation?.controls.some(control => control.visible !== false) ?? false,
      choicePairObserved: retainedConsentUiObservation
        ? hasSufficientFirstLayerConsentControls(retainedConsentUiObservation) : false,
      runtimeObservations: retainedCmpRuntimeObservations,
      lateInspectionComplete: cmpBasicLateInspectionComplete,
      configurationApis: cmpConfigurationReadiness?.url===page.url() &&
        cmpConfigurationReadiness.token===currentBrowserDocumentIdentity(page)?.token ? cmpConfigurationReadiness.apis : [],
    };
    if (!isCmpBasicCaptureReady(readiness)) return;
    // Keep the one read available while a registered SDK/configuration request
    // is pending. Existing finish events may schedule it during normal remaining
    // proof work; they never add a read, wait, retry or late publication.
    if (!isCmpBasicCaptureReady({ ...readiness, lateInspectionComplete: false }) &&
        (cmpInitialization?.snapshot().pending ?? 0) > 0) return;
    cmpBasicCaptureStarted = true;
    const basicStartedAt = Date.now();
    const deadline = basicStartedAt + Math.min(remainingModuleBudgetMs(), 350);
    let basicOutcome = "capture_unavailable";
    void captureCmpBasicEvidence({ page, scanId: input.cmpBasicScanId, targetUrl: input.normalizedUrl,
      deferPublicPrivacyLinks:true,
      scanStartedAtMs: input.scanStartedAtMs,
      readBinding: () => ({ url: page.url(), token: currentBrowserDocumentIdentity(page)?.token }),
      isCurrent: () => !cmpBasicCaptureClosed && !effectiveSignal?.aborted && Date.now() < deadline,
      isRetainable: () => !cmpBasicCaptureClosed && !effectiveSignal?.aborted && remainingModuleBudgetMs() > 0,
      onOutcome: reason => { basicOutcome = reason; },
      onCheckpoint: packet => { if(!cmpBasicCaptureClosed && !effectiveSignal?.aborted && remainingModuleBudgetMs()>0) retainedCmpBasicEvidence=packet; },
    }).then(packet => {
      cmpBasicCaptureElapsedMs=Date.now()-basicStartedAt;
      if(cmpBasicCaptureClosed) return;
      if (packet && !cmpBasicCaptureClosed && Date.now() < deadline && !effectiveSignal?.aborted) retainedCmpBasicEvidence = packet;
      timingBreakdown.push({ label: "passive CMP basics", durationMs: Date.now() - basicStartedAt,
        outcome: retainedCmpBasicEvidence ? "completed" : basicOutcome === "capture_slice_exhausted" ? "timed_out" : "skipped", detail: retainedCmpBasicEvidence ? "Document-bound first-layer facts retained without a preference-worker join." : basicOutcome });
    }).catch(() => { if(cmpBasicCaptureClosed) return; timingBreakdown.push({ label: "passive CMP basics", durationMs: Date.now() - basicStartedAt, outcome: "failed", detail: "capture_failed" }); });
  };
  let consentUiInspectionAttempted = false;
  let retainedCollectionSurfaceInventory: CollectionSurfaceInventory | undefined;
  let retainedCollectionSurfaceObservations: CollectionSurfaceObservation[] = [];
  let retainedCmpRuntimeObservations: CmpRuntimeObservation[] = [];
  let retainedTransportSecurityObservation: TransportSecurityObservation | undefined;
  let retainedTransportSecurityArtifactRef: ArtifactRef | undefined;
  let retainedRenderedPolicyLinkEvidence: RetainedRenderedPolicyLink[] = [];

  let browserPolicyLinksPromise: Promise<BrowserPolicyLink[]> | undefined;
  let passiveRuntimeCheckpointPromise: Promise<void> | undefined;
  const emitPassiveRuntimeCheckpoint = () => {
    if (
      passiveRuntimeCheckpointPromise ||
      captureScope !== "runtime_evidence" ||
      !input.onPassiveRuntimeCheckpoint
    ) {
      return passiveRuntimeCheckpointPromise;
    }
    passiveRuntimeCheckpointPromise = (async () => {
      try {
        const observedAtMs = elapsed(input.scanStartedAtMs);
        const checkpointCookieEvents = cookieEvents.map((event) => ({ ...event }));
        const checkpointNetworkEvents = networkEvents.map((event) => ({ ...event }));
        const checkpointIframeEvents = iframeEvents.map((event) => ({ ...event }));
        const checkpointVendorResolverInputs = vendorResolverInputs.map((resolverInput) => ({ ...resolverInput }));
        const [checkpointCookies, browserPolicyLinks] = await Promise.all([
          browserContext.cookies().catch(() => []),
          browserPolicyLinksPromise,
        ]);
        applyFinalDocumentPartyClassification({
          finalDocumentUrl: safePageUrl(page, effectiveNavigationUrl),
          networkEvents: checkpointNetworkEvents,
          networkResponseEvents: [],
          cookieEvents: checkpointCookieEvents,
          scriptEvents: [],
          iframeEvents: checkpointIframeEvents,
        });
        const checkpointCookieSnapshot: CookieSnapshot = {
          artifactId: "cookie_snapshot_pre_consent_preview_checkpoint",
          capturedAtMs: observedAtMs,
          consentStateAtTime: "pre_consent",
          cookies: checkpointCookies.map((cookie) => ({
            name: cookie.name,
            domain: cookie.domain,
            path: cookie.path,
            ...(cookie.partitionKey !== undefined ? { partitionKey: cookie.partitionKey } : {}),
            expires: cookie.expires,
            httpOnly: cookie.httpOnly,
            secure: cookie.secure,
            sameSite: cookie.sameSite,
          })),
          cookieNames: checkpointCookies.map((cookie) => cookie.name),
          evidenceRefs: [],
        };
        input.onPassiveRuntimeCheckpoint?.({
          browserPolicyLinks,
          completedAt: new Date().toISOString(),
          cookieEvents: checkpointCookieEvents,
          cookieSnapshots: [checkpointCookieSnapshot],
          networkEvents: checkpointNetworkEvents,
          iframeEvents: checkpointIframeEvents,
          observedAtMs,
          vendorResolverInputs: checkpointVendorResolverInputs,
        });
      } catch {
        // Preliminary capture and retrieval observers must never affect the
        // canonical runtime lane.
      }
    })();
    return passiveRuntimeCheckpointPromise;
  };
  const passiveRuntimeCheckpointDelayMs = Math.max(
    0,
    input.scanStartedAtMs +
      Math.max(0, input.passiveRuntimeCheckpointMs ?? PRE_CONSENT_RUNTIME_PREVIEW_CHECKPOINT_MS) -
      Date.now(),
  );
  const passiveRuntimeCheckpointTimer = captureScope === "runtime_evidence" && input.onPassiveRuntimeCheckpoint
    ? setTimeout(() => {
        void emitPassiveRuntimeCheckpoint();
      }, passiveRuntimeCheckpointDelayMs)
    : undefined;
  passiveRuntimeCheckpointTimer?.unref();

  const buildSoftDeadlineResult = (): PreConsentRuntimeScannerResult => {
    // The scan promise can keep unwinding after this result is published.
    // Freeze response commits first, then classify detached terminal rows.
    const deadlineResponses = freezeAndSnapshotResponseRows(networkResponseEvents, () => { responseCaptureFinalized = true; });
    const deadlineRequests = structuredClone(networkEvents);
    const deadlineCookies = structuredClone(cookieEvents);
    const deadlineScripts = structuredClone(scriptEvents);
    const deadlineIframes = structuredClone(iframeEvents);
    applyFinalDocumentPartyClassification({
      finalDocumentUrl: safePageUrl(page, effectiveNavigationUrl),
      networkEvents: deadlineRequests,
      networkResponseEvents: deadlineResponses,
      cookieEvents: deadlineCookies,
      scriptEvents: deadlineScripts,
      iframeEvents: deadlineIframes,
    });
    const deadlineReason = abortReason(softDeadlineSignal);
    const errorMessage = deadlineReason instanceof Error
      ? deadlineReason.message
      : "Pre-consent runtime reached its module deadline.";
    const deadlineConsentUiObservation = consentUiInspectionAttempted &&
        !retainedConsentUiObservation &&
        fallbackConsentUiObservations.length === 0
      ? annotateConsentUiObservation(
          emptyConsentUiObservation(
            input.scanStartedAtMs,
            safePageUrl(page, effectiveNavigationUrl),
          ),
          "pre_consent_soft_deadline_before_observation_retained",
        )
      : undefined;
    const retainedConsentUiObservations = retainOriginalBanner((captureConsentEvidence
      ? retainedConsentUiObservation
        ? [retainedConsentUiObservation, ...fallbackConsentUiObservations]
        : deadlineConsentUiObservation
          ? [deadlineConsentUiObservation]
          : [...fallbackConsentUiObservations]
      : []).map(finalizeConsentCaptureDiagnostic));
    const retainedEvidence =
      networkEvents.length > 0 ||
      networkResponseEvents.length > 0 ||
      cookieEvents.length > 0 ||
      scriptEvents.length > 0 ||
      iframeEvents.length > 0 ||
      screenshots.length > 0 ||
      retainedConsentUiObservations.length > 0 ||
      retainedCollectionSurfaceObservations.length > 0 ||
      retainedCmpRuntimeObservations.length > 0 ||
      retainedRenderedPolicyLinkEvidence.length > 0;
    return {
      runtimeEvidenceGraph: finishGraph("runtime_capture_deadline"),
      moduleRun: {
        moduleName: "preConsentRuntimeScanner",
        status: retainedEvidence ? "partial" : "skipped_budget",
        startedAt: moduleStartedAt,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - moduleStartedAtMs,
        timingBreakdown: [...timingBreakdown],
        recoveryDiagnostics: recoveryDiagnostics(),
        evidenceRefs: [],
        errors: [...runtimeErrors, errorMessage, ...screenshotErrors],
      },
      runtimeTimeline: [...deadlineRequests, ...deadlineResponses, ...deadlineCookies, ...deadlineScripts, ...deadlineIframes, ...browserApiAccessEvents],
      networkEvents: deadlineRequests,
      networkResponseEvents: deadlineResponses,
      automatedAccessObservation: buildAutomatedAccessObservation({
        providers: targetInfrastructureProviders,
        signalCodes: targetInfrastructureSignalCodes,
        webBotAuth: webBotAuthRoute.snapshot(),
      }),
      cookieEvents: deadlineCookies,
      cookieSnapshots: retainedCookieSnapshot ? [retainedCookieSnapshot] : [],
      storageSnapshots: retainedStorageSnapshot ? [retainedStorageSnapshot] : [],
      gpcSignalObservation: retainedGpcSignalObservation,
      ...(retainedGpcObservationSession ? { gpcObservationSession: retainedGpcObservationSession } : {}),
      ...(retainedGpcOptOutObservation ? { gpcOptOutObservation: retainedGpcOptOutObservation } : {}),
      ...(retainedImpactSemanticObservation ? { gpcImpactSemanticObservation: retainedImpactSemanticObservation } : {}),
      scriptEvents: deadlineScripts,
      iframeEvents: deadlineIframes,
      consentUiObservations: retainedConsentUiObservations,
      cmpBasicEvidence: currentCmpBasicEvidence(),
      ...(retainedCollectionSurfaceInventory
        ? { collectionSurfaceInventory: retainedCollectionSurfaceInventory }
        : {}),
      collectionSurfaceObservations: [...retainedCollectionSurfaceObservations],
      cmpRuntimeObservations: captureConsentEvidence ? [...retainedCmpRuntimeObservations] : [],
      transportSecurityObservations: input.executionProfile !== "inventory_only" && retainedTransportSecurityObservation
        ? [retainedTransportSecurityObservation]
        : [],
      screenshots: [...screenshots],
      visualCapture: { ...visualCapture },
      domSnapshots: captureScope === "consent_proof" ? fallbackDomSnapshots.map(s=>({...s,...footerCaptureStopped(s,input.scanStartedAtMs)})) : [...fallbackDomSnapshots],
      artifactRefs: retainedTransportSecurityArtifactRef
        ? [retainedTransportSecurityArtifactRef]
        : [],
      vendorResolverInputs: [...vendorResolverInputs],
      renderedPolicyLinks: captureRenderedPolicyEvidence ? [...retainedRenderedPolicyLinkEvidence] : [],
    };
  };
  const softDeadlineResultPromise = softDeadlineSignal
    ? new Promise<PreConsentRuntimeScannerResult>((resolve) => {
        const resolveDeadline = () => resolve(buildSoftDeadlineResult());
        if (softDeadlineSignal.aborted) resolveDeadline();
        else softDeadlineSignal.addEventListener("abort", resolveDeadline, { once: true });
      })
    : undefined;

  const scanPromise = (async (): Promise<PreConsentRuntimeScannerResult> => {
  try {
    let committedConsentInventory: Promise<ConsentUiObservation> | undefined;
    const navigationStartedAtMs = Date.now();
    lifecycleCheckpoint("page_navigation", "started");
    let navigationResponse = await recordTiming(
      timingBreakdown,
      "page navigation",
      captureConsentEvidence
        ? "Initial navigation with bounded same-site transport recovery until DOMContentLoaded."
        : "Initial passive-runtime navigation with bounded same-site transport recovery until commit plus DOM readiness or substantive document evidence.",
      async () => {
        const candidates = input.executionProfile === "inventory_only" ? [input.normalizedUrl] : [input.normalizedUrl, ...navigationTransportRecoveryUrls(input.normalizedUrl)];
        let lastError: unknown;
        for (const [index, candidateUrl] of candidates.entries()) {
        const attemptStartedAtMs = Date.now();
        committedConsentResponse = undefined;
        const attemptMode = index === 0
          ? "initial_https_navigation"
          : candidateUrl.startsWith("https:")
            ? "https_apex_www_recovery"
            : "http_transport_fallback";
        if (index > 0) {
          if (!isNavigationTransportFailure(lastError)) throw lastError;
          input.signal?.throwIfAborted();
          if (recoveryNavigationTimeout(remainingModuleBudgetMs(), 7_500) <= 0) throw lastError;
          navigationNotes.push(
            `Entry navigation transport recovery attempt ${index}/${candidates.length - 1}: ${navigationDiagnosticOrigin(candidateUrl)}`,
          );
          await measureRecovery("transport_alternate_reset", () =>
            // Await the reset commit before dispatching the next navigation.
            // Swallowing a reset timeout let its late commit abort that request.
            resetForNavigationRecovery(page, remainingModuleBudgetMs(), input.signal),
          ).catch(error => {
            runtimeErrors.push(`Target navigation failed before recovery reset: ${boundedVisualCaptureNote(errorMessageFromUnknown(lastError))}`);
            throw error;
          });
          input.signal?.throwIfAborted();
        }
        let waitingForCommittedDom = false;
        try {
          const navigationTimeoutMs = index === 0 ? Math.max(1, Math.min(15_000, remainingModuleBudgetMs())) : recoveryNavigationTimeout(remainingModuleBudgetMs(), 7_500);
          if (navigationTimeoutMs <= 0) throw lastError ?? new Error("Navigation budget exhausted before recovery.");
          entryGuard.begin(candidateUrl);
          const navigationDispatchAtMs = Date.now();
          const documentRevisionAtDispatch = browserDocumentIdentityState.mainDocumentRevision;
          const response = index === 0
            ? await page.goto(candidateUrl, {
              waitUntil: "commit",
              timeout: navigationTimeoutMs,
            })
            : await measureRecovery("transport_alternate_navigation", () => page.goto(candidateUrl, {
              waitUntil: "commit",
              timeout: navigationTimeoutMs,
            }));
          // Keep the response fact when the following DCL wait times out. One
          // main-document commit ties it to this goto, including server redirects.
          // Two commits (including a same-URL replacement) cannot supply proof.
          // Do not replace navigationResponse on timeout: that would enable
          // existing recovery/retry work which did not previously run.
          if (captureScope === "consent_proof" && response &&
              documentRevisionAtDispatch !== undefined &&
              response.request().isNavigationRequest() && response.frame() === page.mainFrame() &&
              response.url() === page.url()) {
            // The existing CDP event may arrive after goto returns. Bind only
            // when the existing access read sees exactly the expected commit.
            committedConsentResponse = { url: response.url(), httpStatus: response.status(),
              documentRevision: documentRevisionAtDispatch + 1 };
          }
          effectiveNavigationUrl = page.url() === "about:blank" ? candidateUrl : page.url();
          if (captureConsentEvidence) {
            // Start the existing rapid typed channel while parser/scripts settle.
            // Only a complete, bound positive A/R/O inventory can be reused;
            // early negatives and partial inventories receive ordinary inspection
            // after DOM readiness. Visual capture still waits for that readiness.
            committedConsentInventory = recordBoundedTiming(timingBreakdown,
              "consent inventory during document loading",
              "Read-only rapid control inventory overlaps DOMContentLoaded; loading-document absence is never reused.",
              750, () => readFirstLayerInventory(750, "initial"),
              () => emptyConsentUiObservation(input.scanStartedAtMs, page.url())).then(observation=>{
                if(observation.controls.some(control=>control.visible!==false) &&
                    observation.documentUrl===page.url() && observation.documentIdentity?.token===currentBrowserDocumentIdentity(page)?.token && !effectiveSignal?.aborted) {
                  // Start the existing single basic read from the first positive
                  // typed result, while parser and screenshot work continue.
                  retainedConsentUiObservation = observation;
                  const identity = currentBrowserDocumentIdentity(page);
                  if (response?.ok() && identity?.source === "cdp_loader_id" &&
                      observation.documentIdentity?.source === "cdp_loader_id" && identity.token &&
                      observation.captureStatus === "observed" && observation.inventoryOutcome === "complete_with_controls" &&
                      observation.layerInspected === "first_layer" &&
                      observation.captureDiagnostics?.completedChannels.includes("dom_inventory") &&
                      !observation.captureDiagnostics.failedChannels.length && !observation.captureDiagnostics.timedOutChannels.length) {
                    // This only warms blank workers. The full retained inventory and
                    // geometry must still authorize each lane after this positive hint.
                    input.onFirstLayerObservation?.(observation);
                  }
                  startCmpBasicCapture();
                }
                return observation;
              });
            waitingForCommittedDom = response !== null;
            await page.waitForLoadState("domcontentloaded", {
              timeout: Math.max(1, Math.min(navigationTimeoutMs - (Date.now() - navigationDispatchAtMs), remainingModuleBudgetMs())),
            });
            waitingForCommittedDom = false;
          }
          const passiveDocumentReady = captureConsentEvidence || await waitForPassiveRuntimeDocumentReadiness(
            page,
            passiveReadinessTimeout(navigationTimeoutMs, Date.now() - navigationDispatchAtMs, remainingModuleBudgetMs()),
          );
          if (!passiveDocumentReady) {
            noteRecovery("committed_navigation_timeout");
            navigationNotes.push(
              "Entry navigation committed but did not expose DOM readiness or substantive document evidence within the bounded wait; retained the current page and failed closed through ordinary runtime coverage checks.",
            );
          }
          if (index > 0) {
            navigationNotes.push(`Entry navigation recovered through ${navigationDiagnosticOrigin(candidateUrl)}`);
          }
          navigationAttempts.push({
            url: candidateUrl,
            mode: attemptMode,
            outcome: !passiveDocumentReady
              ? "committed_timeout"
              : response && response.status() >= 400
                ? "http_error"
                : "success",
            ...(response ? { httpStatus: response.status() } : {}),
            durationMs: Date.now() - attemptStartedAtMs,
          });
          return response;
        } catch (error) {
          const failureCode = navigationFailureCode(error);
          // A goto timeout can leave an earlier document (or a browser error
          // page) visible. Only the subsequent DOM wait proves this goto committed.
          if (waitingForCommittedDom && failureCode === "timeout" && page.url() !== "about:blank") {
            noteRecovery("committed_navigation_timeout");
            effectiveNavigationUrl = page.url();
            navigationNotes.push(
              "Entry navigation committed a document but did not reach DOMContentLoaded within the bounded wait; retained the current page for evidence capture.",
            );
            navigationAttempts.push({
              url: candidateUrl,
              mode: attemptMode,
              outcome: "committed_timeout",
              failureCode,
              durationMs: Date.now() - attemptStartedAtMs,
            });
            return null;
          }
          const guardDecision = failureCode === "ERR_BLOCKED_BY_CLIENT" ? entryGuard.decision() : undefined;
          navigationAttempts.push({
            url: candidateUrl,
            mode: attemptMode,
            outcome: "transport_error",
            failureCode,
            ...(guardDecision ? { guardDecision } : {}),
            durationMs: Date.now() - attemptStartedAtMs,
          });
          lastError = error;
        } finally {
          entryGuard.end();
        }
        }
        throw lastError;
      },
    );
    lifecycleCheckpoint("page_navigation", "completed");

    let transientStatusRetried = false;
    if (input.executionProfile !== "inventory_only" && navigationResponse && isTransientMainDocumentStatus(navigationResponse.status()) && remainingModuleBudgetMs() >= 1_500) {
      transientStatusRetried = true;
      const initialStatus = navigationResponse.status();
      const retryAfterMs = boundedRetryAfterMs(await navigationResponse.headerValue("retry-after").catch(() => null));
      navigationNotes.push(`Main document returned transient HTTP ${initialStatus}; performed one bounded retry after ${retryAfterMs}ms.`);
      navigationResponse = await measureRecovery("transient_status_retry", async () => {
        if (retryAfterMs > 0) await page.waitForTimeout(Math.min(retryAfterMs, remainingModuleBudgetMs() - 1_000));
        return page.goto(effectiveNavigationUrl, {
          waitUntil: "commit",
          timeout: Math.max(1_000, Math.min(7_500, remainingModuleBudgetMs())),
        });
      });
      await page.waitForLoadState("domcontentloaded", { timeout: Math.min(2_000, remainingModuleBudgetMs()) }).catch(() => undefined);
      effectiveNavigationUrl = page.url() === "about:blank" ? effectiveNavigationUrl : page.url();
      navigationNotes.push(`Transient response retry completed with HTTP ${navigationResponse?.status() ?? "unknown"}.`);
    }

    if (
      !bindStartingPageText &&
      input.executionProfile !== "inventory_only" &&
      navigationResponse &&
      isPendingMainDocumentStatus(navigationResponse.status()) &&
      remainingModuleBudgetMs() >= 2_000
    ) {
      const pendingBodyText = await page.locator("body").innerText({ timeout: 600 }).catch(() => "");
      const pendingBodyWordCount = pendingBodyText.trim().split(/\s+/).filter(Boolean).length;
      const pendingDocumentIsSparse = pendingBodyText.trim().length < 120 && pendingBodyWordCount < 24;
      if (pendingDocumentIsSparse) {
        navigationNotes.push(
          "Main document returned HTTP 202 with sparse content; allowed one bounded passive pending-document recovery before classifying the page.",
        );
        await measureRecovery("pending_document_passive_wait", () =>
          page.waitForTimeout(Math.min(1_000, Math.max(0, remainingModuleBudgetMs() - 1_000))),
        );
        const recoveredBodyText = await page.locator("body").innerText({ timeout: 600 }).catch(() => "");
        const recoveredWordCount = recoveredBodyText.trim().split(/\s+/).filter(Boolean).length;
        if (recoveredBodyText.trim().length < 120 && recoveredWordCount < 24 && remainingModuleBudgetMs() >= 1_000) {
          const pendingRetry = await measureRecovery("pending_document_same_region_retry", () =>
            page.reload({
              waitUntil: "commit",
              timeout: Math.min(2_500, remainingModuleBudgetMs()),
            }).catch(() => null),
          );
          if (pendingRetry) {
            navigationResponse = pendingRetry;
            effectiveNavigationUrl = page.url() === "about:blank" ? effectiveNavigationUrl : page.url();
            await page.waitForLoadState("domcontentloaded", {
              timeout: Math.min(1_500, remainingModuleBudgetMs()),
            }).catch(() => undefined);
            navigationNotes.push(
              `Pending-document recovery completed with HTTP ${navigationResponse.status()}.`,
            );
          }
        } else {
          navigationNotes.push("The pending document became substantive during the passive recovery window.");
        }
      }
    }

    const challengeInitialStatus = navigationResponse?.status() ?? null;
    let challengeDecision: SecurityChallengeRecovery["decision"];
    if (input.executionProfile === "inventory_only") {
      challengeDecision = "inventory_only";
    } else if (challengeInitialStatus === null) {
      challengeDecision = "no_navigation_response";
    } else if (![403, 429, 503].includes(challengeInitialStatus)) {
      challengeDecision = "ineligible_status";
    } else if (remainingModuleBudgetMs() < 4_750) {
      challengeDecision = "insufficient_budget";
    } else {
      challengeDecision = await readSecurityChallengeMarkers(page);
    }
    securityChallengeRecovery = { initialHttpStatus: challengeInitialStatus, decision: challengeDecision };
    if (challengeDecision === "challenge_markers_detected") {
      navigationNotes.push(
        `Strong security-challenge markers were observed on HTTP ${challengeInitialStatus}; allowed one bounded passive resolution window.`,
      );
      await measureRecovery("security_challenge_passive_wait", () =>
        page.waitForTimeout(Math.min(3_000, Math.max(0, remainingModuleBudgetMs() - 1_500))),
      );
      const afterWait = await readSecurityChallengeMarkers(page);
      if (afterWait !== "challenge_markers_detected") {
        securityChallengeRecovery.sameSessionReload = { outcome: afterWait };
      } else if (transientStatusRetried) {
        securityChallengeRecovery.sameSessionReload = { outcome: "transient_status_already_retried" };
      } else if (remainingModuleBudgetMs() < 1_250) {
        securityChallengeRecovery.sameSessionReload = { outcome: "insufficient_budget" };
      } else {
        const mode = "security_challenge_same_region_retry";
        const reloadUrl = page.url();
        const reloadStartedAtMs = Date.now();
        securityChallengeRecovery.sameSessionReload = { outcome: "in_progress" };
        const challengeRetry = await measureRecovery(mode, () =>
          page.reload({
            waitUntil: "commit",
            timeout: Math.min(2_000, remainingModuleBudgetMs()),
          }).catch(() => null),
        );
        const reloadStatus = challengeRetry?.status();
        securityChallengeRecovery.sameSessionReload = reloadStatus === undefined
          ? { outcome: "no_response" }
          : { outcome: "response", httpStatus: reloadStatus };
        challengeReloadAttempt = {
          index: navigationAttempts.length,
          attempt: {
            url: sanitizeTransportUrl(challengeRetry?.url() ?? reloadUrl),
            mode,
            outcome: reloadStatus === undefined ? "transport_error" : reloadStatus >= 400 ? "http_error" : "success",
            httpStatus: reloadStatus,
            durationMs: Date.now() - reloadStartedAtMs,
          },
        };
        if (challengeRetry) {
          navigationResponse = challengeRetry;
          effectiveNavigationUrl = page.url() === "about:blank" ? effectiveNavigationUrl : page.url();
          await page.waitForLoadState("domcontentloaded", {
            timeout: Math.min(750, remainingModuleBudgetMs()),
          }).catch(() => undefined);
        }
      }
      const finalMarkers = await readSecurityChallengeMarkers(page);
      if (finalMarkers === "challenge_markers_detected") {
        navigationNotes.push("Security-challenge markers persisted after the bounded recovery window.");
      } else if (finalMarkers === "body_read_failed") {
        navigationNotes.push("The final challenge check could not read the current page body.");
      } else {
        navigationNotes.push("The final challenge check did not detect strong markers in the current page body.");
      }
    }

    if (input.executionProfile !== "inventory_only" && navigationResponse && [404, 410].includes(navigationResponse.status()) && remainingModuleBudgetMs() >= 1_500) {
      const alternateHostUrl = alternateWwwNavigationUrl(effectiveNavigationUrl);
      if (alternateHostUrl) {
        navigationNotes.push(`Main document returned HTTP ${navigationResponse.status()}; tried the bounded apex/www alternative: ${navigationDiagnosticOrigin(alternateHostUrl)}`);
        const alternateResponse = await measureRecovery("not_found_alternate_host", () => page.goto(alternateHostUrl, {
          waitUntil: "commit",
          timeout: Math.max(1_000, Math.min(7_500, remainingModuleBudgetMs())),
        }).catch(() => null));
        if (alternateResponse && ![404, 410].includes(alternateResponse.status())) {
          navigationResponse = alternateResponse;
          effectiveNavigationUrl = page.url() === "about:blank" ? alternateHostUrl : page.url();
          await page.waitForLoadState("domcontentloaded", { timeout: Math.min(2_000, remainingModuleBudgetMs()) }).catch(() => undefined);
          navigationNotes.push(`Apex/www recovery completed with HTTP ${alternateResponse.status()}.`);
        } else {
          navigationNotes.push(`Apex/www recovery did not improve the terminal response.`);
        }
      }
    }
    // The Amazon.de interstitial may appear during existing passive recovery
    // from a pending 202 document.
    if (bindStartingPageText && !input.signal?.aborted &&
      (navigationResponse?.status() === 200 || isPendingMainDocumentStatus(navigationResponse?.status())) &&
      remainingModuleBudgetMs() - requiredTailReserveMs >= 2_750 &&
      canTestAmazonDeContinueLocally(process.env, input.normalizedUrl)) {
      const start = Date.now();
      const mode = "local_amazon_de_continue";
      const result = await tryAmazonDeLocalContinue(page, 1_750);
      if (result.attempted) {
        const durationMs = Date.now() - start;
        noteRecovery(mode);
        recoveryDurationMs += durationMs;
        navigationAttempts.push({
          url: effectiveNavigationUrl,
          mode,
          outcome: result.response ? (result.response.ok() ? "success" : "http_error") : "committed_timeout",
          httpStatus: result.response?.status(),
          durationMs,
        });
        if (result.storefrontVerified) {
          navigationResponse = result.response;
          effectiveNavigationUrl = page.url();
          navigationNotes.push("A single Amazon.de continuation reached a verified storefront in the local runtime visit.");
        } else {
          navigationNotes.push("A single Amazon.de continuation did not verify the storefront in the local runtime visit.");
        }
      }
    }

    // Observe ordinary loading shells before freezing the original document.
    // The existing capture and no-go assessment still verify the terminal page.
    let usedPassiveStorefrontAllowance = false;
    let verifiedStorefrontBinding: DocumentCaptureBinding | undefined;
    let passiveStorefrontNavigation: NonNullable<DomSnapshotArtifact["runtimeDocumentCapture"]>["passiveStorefrontNavigation"];
    const storefrontBudgetMs = Math.min(input.waitMode === "fast" ? 750 : 1_250, remainingModuleBudgetMs() - requiredTailReserveMs - 1_000);
    const storefrontDocument = currentBrowserDocumentIdentity(page)?.token;
    const storefrontUrl = navigationResponse?.url();
    const storefrontStatus = navigationResponse?.status();
    const intendedStorefrontUrls = [input.normalizedUrl, alternateWwwNavigationUrl(input.normalizedUrl)]
      .filter((url): url is string => url?.startsWith("https://") === true);
    const matchesStorefrontEntry = storefrontUrl !== undefined && intendedStorefrontUrls.includes(storefrontUrl);
    if (matchesStorefrontEntry && storefrontUrl?.startsWith("https://") && bindStartingPageText && !input.signal?.aborted && storefrontBudgetMs >= 250 && storefrontDocument &&
        (storefrontStatus === 200 || storefrontStatus === 202) && storefrontUrl === page.url() &&
        navigationResponse?.headers()["cf-mitigated"] !== "challenge") {
      const result = await recordBoundedTiming(
        timingBreakdown, "passive storefront settle", "Observe a standalone loading shell or empty HTTP 202 in the original document.",
        storefrontBudgetMs, () => waitForPassiveStorefrontSettle(page, storefrontUrl, storefrontBudgetMs, storefrontStatus, intendedStorefrontUrls),
        () => "unverified" as const,
      );
      usedPassiveStorefrontAllowance = result !== "ineligible";
      const binding = readRuntimeTextBinding();
      const token = binding.documentIdentity?.token;
      const response = boundRuntimeDocumentResponse(browserDocumentIdentityState, binding);
      if (result === "storefront_observed" && token === storefrontDocument && binding.url === storefrontUrl) {
        verifiedStorefrontBinding = binding;
      } else if (result === "storefront_navigation_observed" && token && token !== storefrontDocument &&
        intendedStorefrontUrls.includes(binding.url) && response?.route === "committed" && response.status === 200) {
        verifiedStorefrontBinding = binding;
        passiveStorefrontNavigation = {
          version: "passive_storefront_navigation.v1",
          sourceUrl: storefrontUrl,
          sourceDocumentToken: storefrontDocument,
          destinationDocumentToken: token,
        };
        effectiveNavigationUrl = binding.url;
      }
      if (verifiedStorefrontBinding) {
        navigationNotes.push("The original browser session verified a storefront during passive observation.");
      }
    }

    initialNavigationHttpStatus = navigationResponse?.status();
    const technologyNavigationBinding = { token: currentBrowserDocumentIdentity(page)?.token, url: page.url() };
    if (captureScope === "runtime_evidence" && input.onPassiveRuntimeCheckpoint &&
        navigationResponse?.status() === 200 && navigationResponse.url() === technologyNavigationBinding.url &&
        technologyNavigationBinding.token &&
        navigationResponse.headers()["cf-mitigated"] !== "challenge") {
      browserPolicyLinksPromise = recordBoundedTiming(
        timingBreakdown, "runtime preview policy links", "Capture visible policy destinations from the committed browser document.",
        Math.min(120, remainingModuleBudgetMs()),
        async () => {
          const links = await captureRenderedPolicyLinks(page, true);
          if (page.url() !== technologyNavigationBinding.url ||
              currentBrowserDocumentIdentity(page)?.token !== technologyNavigationBinding.token) return [];
          return links.flatMap(link => {
            if (link.pageUrl !== technologyNavigationBinding.url || link.linkVisibility !== "visible" ||
                link.accessibleNameSource === "none") return [];
            const result = browserPolicyLinkSchema.safeParse({
              href: link.href, pageUrl: link.pageUrl, linkText: link.linkText,
              domLocation: link.domLocation, linkVisibility: link.linkVisibility,
            });
            if (!result.success) return [];
            const destination = new URL(result.data.href);
            const source = new URL(result.data.pageUrl);
            const kind = classifyPrivacySurface({linkText: link.linkText, url: link.href}).surfaceType;
            return ["privacy_policy", "cookie_policy"].includes(kind) &&
              source.protocol === "https:" && destination.origin === source.origin &&
              !source.username && !source.password && !source.search && !source.hash &&
              !destination.username && !destination.password && !destination.search && !destination.hash
              ? [result.data] : [];
          }).slice(0, 4);
        },
        () => [],
      ).catch(() => []);
    }
    const finalDocumentParty = applyFinalDocumentPartyClassification({
      finalDocumentUrl: effectiveNavigationUrl,
      networkEvents,
      networkResponseEvents,
      cookieEvents,
      scriptEvents,
      iframeEvents,
    });
    firstPartyHostname = finalDocumentParty.firstPartyHostname ?? firstPartyHostname;
    firstPartyDomain = finalDocumentParty.firstPartyDomain ?? firstPartyDomain;
    const fastWait = input.waitMode === "fast";
    const networkIdleTimeoutMs = fastWait ? 1_500 : 5_000;
    const postSettleInventoryMaxMs = fastWait ? 1_000 : 1_500;
    const postSettleInventoryReserveMs = 500;
    const settledVisualCheckpointScreenshotMaxMs = fastWait ? 1_500 : 2_000;
    const settledVisualCheckpointInventoryMaxMs = fastWait ? 750 : 1_000;
    const consentUiWaitTimeoutMs = fastWait ? 1_800 : 3_500;
    // Regional commerce pages can paint a complete consent surface before
    // their renderer answers structured DOM/accessibility reads. Preserve a
    // bounded but realistic native-inventory window in fast Lambda runs;
    // evidence quality is more important than shaving a few seconds here.
    const consentUiCaptureTimeoutMs = fastWait ? 7_000 : 8_000;
    const earlyScreenshotPath = input.artifactWriter.artifactPath("screenshot-pre-consent.png");
    let deferredDialogRevealed = false;
    const revealDeferredDialog = async () => {
      if (input.captureScope !== "consent_proof" || deferredDialogRevealed || remainingModuleBudgetMs() < 300) return;
      deferredDialogRevealed = await recordBoundedTiming(timingBreakdown, "registered passive dialog reveal",
        "Borlabs v3 configured interaction-deferred first layer: observe a one-pixel viewport scroll without choosing consent.",
        250, () => revealBorlabsDeferredDialog(page), () => false);
    };
    const captureInitialConsentUiObservation = () => {
      consentUiInspectionAttempted = true;
      return recordBoundedTiming(
        timingBreakdown,
        "page evidence: consent UI",
        "First-layer consent surface/control inventory starts immediately after DOMContentLoaded alongside visual capture, so a slow screenshot cannot consume the structured-evidence window.",
        consentUiCaptureTimeoutMs,
        () => captureOriginalBanner(async () => detectConsentUi(page, input.scanStartedAtMs, consentUiWaitTimeoutMs, {
          returnAfterRapidSnapshot: true,
          waitForCompleteChoiceControls: true,
          initialObservation: await committedConsentInventory,
        })),
        () => emptyConsentUiObservation(input.scanStartedAtMs, page.url()),
      );
    };
    // Start typed inventory before launching the independent screenshot lane.
    // Both remain passive and bounded; ordering the promise creation here
    // guarantees that screenshot latency cannot prevent inventory from
    // beginning on the live pre-consent document.
    const consentUiObservationPromise = captureConsentEvidence
      ? captureInitialConsentUiObservation().then((observation) => {
          // Retain the first typed result at the moment it settles. Subsequent
          // passive CMP waits can consume the module budget, but must not leave
          // the final evidence packet without the observation already obtained.
          retainedConsentUiObservation = observation;
          input.onFirstLayerObservation?.(observation);
          startCmpBasicCapture();
          return observation;
        })
      : Promise.resolve(emptyConsentUiObservation(input.scanStartedAtMs, page.url()));
    if (!captureConsentEvidence) {
      recordInstantTiming(
        timingBreakdown,
        "page evidence: consent UI skipped",
        "Dedicated runtime-evidence lane leaves first-layer consent observation to the parallel consent-proof Lambda.",
      );
    }
    const earlyScreenshotCapturePromise = screenshotMode === "always"
      ? recordTiming(
        timingBreakdown,
        "early screenshot capture",
        "Early pre-consent viewport screenshot starts immediately after DOMContentLoaded alongside the already-started typed control inventory.",
        () => captureDocumentBoundValue({
          capture: () => capturePreConsentScreenshot(page, earlyScreenshotPath, {
            borrowedCdpSession: captureScope === "consent_proof" ? networkMetadataSession ?? undefined : undefined,
            captureMode: "viewport_first",
            screenshotErrors,
            timeoutMs: Math.min(input.screenshotTimeoutMs ?? 5_000, 3_000),
          }),
          readBinding: () => ({ url: page.url(), documentIdentity: currentBrowserDocumentIdentity(page) }),
          scanStartedAtMs: input.scanStartedAtMs,
        }),
        (capture) => visualCaptureTimingOutcome(capture.value),
      ).then((capture) => {
        if (effectiveSignal?.aborted) return capture;
        const screenshot: ScreenshotArtifact = {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: capture.capturedAtMs,
          captureMethod: capture.value.captureMethod,
          path: earlyScreenshotPath,
          url: capture.url,
          documentIdentity: capture.documentIdentity,
          pagePhase: "dom_content_loaded",
          consentStateAtTime: "pre_consent",
        };
        screenshots.push(screenshot);
        notifyScreenshotCaptured(input, screenshot);
        earlyScreenshotCaptured = true;
        visualCapture = visualCaptureFromScreenshotSummary(capture.value, earlyScreenshotPath);
        return capture;
      })
      : null;
    const earlyConsentGeometryPromise = screenshotMode === "always"
      ? consentUiObservationPromise.then((observation) => {
          if (hasSufficientFirstLayerConsentControls(observation)) {
            return null;
          }
          const timeoutMs = Math.min(2_000, Math.max(250, remainingModuleBudgetMs()));
          return recordBoundedTiming<ConsentControlGeometryArtifact | null>(
            timingBreakdown,
            "early consent control geometry",
            "Bounded typed geometry capture starts after the initial inventory while the visible pre-consent document is still live.",
            timeoutMs,
            () => captureConsentControlGeometry(page, {
              documentIdentity: currentBrowserDocumentIdentity(page),
              screenshotArtifactRef: undefined,
              timeoutMs,
            }),
            () => null,
          ).then(geometry => {
            if (geometry) {
              const entry = timingBreakdown.find(timing => timing.label === "early consent control geometry");
              if (entry) entry.detail = consentGeometryCheckpoint(geometry);
            }
            return geometry;
          });
        })
      : Promise.resolve(null);
    retainedRenderedPolicyLinkEvidence = captureRenderedPolicyEvidence
      ? await recordBoundedTiming(
        timingBreakdown,
        "page evidence: early rendered policy links",
        "Capture canonical privacy, cookie, and privacy-choice links while the already-started consent evidence lane runs independently.",
        Math.min(1_000, remainingModuleBudgetMs()),
        () => captureRenderedPolicyLinks(page),
        () => [],
      )
      : [];
    if (!captureRenderedPolicyEvidence) {
      recordInstantTiming(
        timingBreakdown,
        "page evidence: early rendered policy links skipped",
        "Dedicated evidence lane leaves policy discovery to the parallel policy-evidence Lambda.",
      );
    }
    const earlyTransportNetworkProbes = await transportNetworkProbesPromise;
    if (earlyTransportNetworkProbes) {
      timingBreakdown.push({
        label: "transport security network probes",
        detail: "HTTP redirect and strict TLS probes overlapped browser launch and initial navigation.",
        durationMs: earlyTransportNetworkProbes.durationMs,
      });
    } else {
      recordInstantTiming(
        timingBreakdown,
        "transport security network probes skipped",
        "Dedicated consent-proof lane leaves transport evidence to the parallel runtime-evidence Lambda.",
      );
    }
    const earlyTransportFallback = () => ({
      observation: availableTransportSecurityObservation({
        networkProbes: earlyTransportNetworkProbes!,
        normalizedUrl: input.normalizedUrl,
        pageUrl: safePageUrl(page, effectiveNavigationUrl),
        requestedUrl: input.url,
        scanStartedAtMs: input.scanStartedAtMs,
      }),
      artifactRef: undefined,
    });
    if (earlyTransportNetworkProbes) {
      const earlyTransportCapture = await recordBoundedTiming(
        timingBreakdown,
        "page evidence: early transport security",
        "Capture HTTPS, TLS, redirect, mixed-content, and form transport evidence while the already-started consent evidence lane runs independently.",
        Math.min(2_500, Math.max(1_000, remainingModuleBudgetMs())),
        () => captureTransportSecurityObservation({
          activeHttpResponses,
          collectionSurfaceObservations: [],
          failedHttpRequests,
          mixedContentConsoleMessages,
          networkEvents,
          normalizedUrl: input.normalizedUrl,
          networkProbes: earlyTransportNetworkProbes,
          page,
          requestedUrl: input.url,
          scanStartedAtMs: input.scanStartedAtMs,
          artifactWriter: input.artifactWriter,
        }),
        earlyTransportFallback,
      );
      retainedTransportSecurityObservation = earlyTransportCapture.observation;
      retainedTransportSecurityArtifactRef = earlyTransportCapture.artifactRef;
    } else {
      recordInstantTiming(
        timingBreakdown,
        "page evidence: early transport security skipped",
        "Dedicated consent-proof lane does not duplicate runtime transport capture.",
      );
    }
    lifecycleCheckpoint("passive_quiet_gate_started", "started");
    let evidenceQuietCompleted = false;
    const evidenceQuietPromise = recordTiming(
      timingBreakdown,
      "passive evidence quiet wait",
      fastWait
        ? `Fast planned-DAG evidence-aware quiet gate starts at ${PASSIVE_EVIDENCE_INITIAL_QUIET_WINDOW_MS}ms, restarts on browser request activity, and preserves the existing ${networkIdleTimeoutMs}ms non-fatal cap.`
        : `Evidence-aware quiet gate starts at ${PASSIVE_EVIDENCE_INITIAL_QUIET_WINDOW_MS}ms, restarts on browser request activity, and preserves the existing ${networkIdleTimeoutMs}ms non-fatal cap.`,
      () => waitForPassiveEvidenceQuietWindow({
        quietWindowMs: PASSIVE_EVIDENCE_INITIAL_QUIET_WINDOW_MS,
        timeoutMs: Math.min(networkIdleTimeoutMs, input.internalBudgetMs),
        tracker: passiveEvidenceActivity,
      }),
      (result) => result.status === "timed_out" ? "timed_out" : "completed",
    ).then(result => { evidenceQuietCompleted = true; return result; });
    let preScreenshotConsentObservation: ConsentUiObservation | undefined;
    if (screenshotMode === "always") {
      if (earlyScreenshotCapturePromise) await earlyScreenshotCapturePromise;
      // The passive request gate must still finish before final evidence is
      // frozen. An independent consent-proof session can prepare its existing
      // positive packet while that gate runs, giving safety review useful
      // overlap instead of starting it immediately before finalization.
      preScreenshotConsentObservation = await consentUiObservationPromise;
      if (captureScope !== "consent_proof") await evidenceQuietPromise;
      const earlyConsentGeometry = await earlyConsentGeometryPromise;
      if (
        earlyConsentGeometry &&
        hasConfirmedFirstLayerGeometryControls(earlyConsentGeometry) &&
        earlyConsentGeometry.pageUrl !== "about:blank" &&
        earlyConsentGeometry.viewport.width > 0 &&
        earlyConsentGeometry.viewport.height > 0
      ) {
        const earlyGeometryAccess = await collectBoundConsentGeometryPageAccess(
          page,
          initialNavigationHttpStatus,
          {
            frameTextTimeoutMs: 250,
            supplementalBodyText: preScreenshotConsentObservation.textExcerpt,
          },
        );
        const earlyScreenshot = screenshots.find((screenshot) => screenshot.artifactId === "screenshot_pre_consent");
        if (earlyScreenshot) bindConsentGeometryScreenshot(earlyConsentGeometry, earlyScreenshot);
        const earlyVisualGeometry = await measureVisualComparison(earlyConsentGeometry);
        Object.assign(earlyConsentGeometry, earlyVisualGeometry);
        const earlyGeometryArtifactPath = await input.artifactWriter.writeJsonArtifact(
          "ConsentControlGeometryEvidence.json",
          {
            ...earlyConsentGeometry,
            access: consentAccessForGeometry(earlyGeometryAccess, earlyConsentGeometry),
            egress: buildConsentGeometryEgressDiagnostic(),
            artifactOnly: true,
            productionFindingIntegration: false,
          },
        );
        consentGeometryArtifactRetained = true;
        latestRetainedConsentGeometry = earlyConsentGeometry;
        latestRetainedConsentGeometryAccess = earlyGeometryAccess;
        consentGeometryDiagnosticWritten = true;
        preScreenshotConsentObservation = reconcileConsentUiObservationWithCompletedGeometry({
          artifactPath: earlyGeometryArtifactPath,
          current: preScreenshotConsentObservation,
          geometry: earlyConsentGeometry,
          geometryAccessLoaded: earlyGeometryAccess.status === "loaded",
          pageUrl: safePageUrl(page, effectiveNavigationUrl),
          scanStartedAtMs: input.scanStartedAtMs,
          text: preScreenshotConsentObservation.textExcerpt,
        });
        retainedConsentUiObservation = preScreenshotConsentObservation;
      }
      if (!hasSufficientFirstLayerConsentControls(preScreenshotConsentObservation)) {
        let earlyCmpRuntimeObservations = buildCmpRuntimeObservations(
          vendorResolverInputs,
          input.scanStartedAtMs,
        );
        if (!hasHighConfidenceDirectCmpRuntimeEvidence(earlyCmpRuntimeObservations)) {
          const earlyCmpProbeInputs = await recordBoundedTiming(
            timingBreakdown,
            "early CMP runtime probe",
            "Recognize direct CMP runtime markers before screenshot work can consume the late-rendering consent-control window.",
            Math.min(1_250, remainingModuleBudgetMs()),
            () => captureCmpRuntimeProbeInputs({
              page,
              scanStartedAtMs: input.scanStartedAtMs,
              onConfigurationReadiness:retainCmpConfigurationReadiness,
            }),
            () => [],
          );
          vendorResolverInputs.push(...earlyCmpProbeInputs);
          earlyCmpRuntimeObservations = buildCmpRuntimeObservations(
            vendorResolverInputs,
            input.scanStartedAtMs,
          );
        } else {
          recordInstantTiming(
            timingBreakdown,
            "early CMP network recognition",
            "Recognized a high-confidence canonical CMP from retained network evidence before running optional DOM/global probes.",
          );
        }
        retainedCmpRuntimeObservations = earlyCmpRuntimeObservations;
        if (hasHighConfidenceDirectCmpRuntimeEvidence(earlyCmpRuntimeObservations)) {
          retainedConsentUiObservation = preScreenshotConsentObservation;
        }
      }
      if (
        !hasSufficientFirstLayerConsentControls(preScreenshotConsentObservation) &&
        hasHighConfidenceDirectCmpRuntimeEvidence(retainedCmpRuntimeObservations) &&
        remainingModuleBudgetMs() >= 500
      ) {
        const postScreenshotCmpObservation = await recordTiming(
          timingBreakdown,
          "direct CMP semantic controls after screenshot",
          "Read only canonical semantic consent controls after retaining the rendered direct-CMP screenshot.",
          async () => mergeConsentUiObservations(
            await readDirectCmpSemanticConsentUiObservation(page, input.scanStartedAtMs),
            await readRapidFirstLayerConsentUiObservation(page, input.scanStartedAtMs),
            "inventory:post_screenshot_rapid_cmp_controls",
          ),
        );
        if (isStrongerConsentUiObservation(postScreenshotCmpObservation, preScreenshotConsentObservation)) {
          preScreenshotConsentObservation = mergeConsentUiObservations(
            preScreenshotConsentObservation,
            postScreenshotCmpObservation,
            "recapture:post_passive_cmp_screenshot",
          );
          retainedConsentUiObservation = preScreenshotConsentObservation;
        }
      }
      if (shouldRunImmediateStructuredConsentRecovery(preScreenshotConsentObservation)) {
        // Typed recovery is authoritative and must retain priority over an
        // optional settled screenshot. The screenshot checkpoint below runs
        // only when retained evidence shows that the early frame may no longer
        // represent the live consent state.
        const evidenceFinalizationReserveMs = 1_500;
        const requestedRecoveryBudgetMs = Math.min(
          fastWait ? 3_000 : 4_000,
          Math.max(0, remainingModuleBudgetMs() - evidenceFinalizationReserveMs),
        );
        if (requestedRecoveryBudgetMs >= 750) {
          const recoveredConsentObservation = await recordBoundedTiming(
            timingBreakdown,
            "page evidence: immediate consent timeout recovery",
            "Immediate read-only structured consent recovery after incomplete initial inventory; runs before consolidated page evidence can consume the remaining module budget.",
            requestedRecoveryBudgetMs,
            () => recoverIncompleteConsentUiObservation({
              page,
              scanStartedAtMs: input.scanStartedAtMs,
              timeoutMs: requestedRecoveryBudgetMs,
            }),
            () => preScreenshotConsentObservation!,
          );
          const recoveryResolution = reconcileConsentUiRecapture({
            current: preScreenshotConsentObservation,
            candidate: recoveredConsentObservation,
            strongerBasis: "recapture:immediate_timeout_structured_controls",
            completedWithoutControlsBasis: "recapture:immediate_timeout_completed_without_first_layer_controls",
          });
          preScreenshotConsentObservation = recoveryResolution.strongerEvidenceRetained ||
              recoveryResolution.completedNegativeRetained
            ? recoveryResolution.observation
            : annotateConsentUiObservation(
              preScreenshotConsentObservation,
              "recapture:immediate_timeout_structured_recovery_incomplete",
            );
          retainedConsentUiObservation = preScreenshotConsentObservation;
        } else {
          preScreenshotConsentObservation = annotateConsentUiObservation(
            preScreenshotConsentObservation,
            "recapture:immediate_timeout_recovery_budget_unavailable",
          );
          retainedConsentUiObservation = preScreenshotConsentObservation;
        }
      }
    }
    const positiveConsentCaptureCanOverlapQuiet = captureScope === "consent_proof" && screenshotMode === "always" &&
      preScreenshotConsentObservation?.documentReadyState === "complete" &&
      preScreenshotConsentObservation.acceptControlObserved && preScreenshotConsentObservation.rejectControlObserved &&
      preScreenshotConsentObservation.managePreferencesControlObserved;
    if (!positiveConsentCaptureCanOverlapQuiet) {
      await evidenceQuietPromise;
      evidenceQuietCompleted = true;
    }

    await revealDeferredDialog();

    // Retain one cheap, explicitly post-settle inventory before the atomic
    // page snapshot can consume the remaining module budget. The initial
    // rapid inventory is useful positive evidence, but an empty result cannot
    // establish absence until the passive render window has elapsed.
    const postSettleBaseObservation = preScreenshotConsentObservation ?? await consentUiObservationPromise;
    if (captureConsentEvidence || captureCrawlConsentInventory) {
      const postSettleInventoryBudgetMs = Math.min(
        postSettleInventoryMaxMs,
        Math.max(0, remainingModuleBudgetMs() - postSettleInventoryReserveMs),
      );
      if (postSettleInventoryBudgetMs >= 250) {
        const postSettleInventory = await recordBoundedTiming(
          timingBreakdown,
          "page evidence: post-settle consent inventory",
          "Bounded canonical first-layer DOM inventory retained before consolidated page evidence can exhaust the module budget.",
          postSettleInventoryBudgetMs,
          () => readFirstLayerInventory(postSettleInventoryBudgetMs, "post_settle"),
          () => emptyConsentUiObservation(input.scanStartedAtMs, page.url()),
        );
        preScreenshotConsentObservation = captureCrawlConsentInventory ? postSettleInventory : reconcilePostSettleConsentUiObservation({
          current: postSettleBaseObservation,
          candidate: postSettleInventory,
        });
      } else {
        preScreenshotConsentObservation = annotateConsentUiObservation(
          postSettleBaseObservation,
          "recapture:post_settle_inventory_budget_unavailable",
        );
      }
      retainedConsentUiObservation = preScreenshotConsentObservation;
    } else {
      preScreenshotConsentObservation = postSettleBaseObservation;
      recordInstantTiming(
        timingBreakdown,
        "page evidence: post-settle consent inventory skipped",
        "Dedicated runtime-evidence lane leaves post-settle consent inventory to the parallel consent-proof Lambda.",
      );
    }

    // Capture the representative pre-consent frame before consolidated page
    // evidence can consume the module deadline. The typed inventory is read
    // immediately after the screenshot from the same live, untouched page;
    // screenshot pixels never create or upgrade a control observation.
    const settledVisualCheckpointNeeded = earlyScreenshotCaptured &&
      remainingModuleBudgetMs() >= settledVisualCheckpointScreenshotMaxMs + 250 &&
      (
        hasSufficientFirstLayerConsentControls(preScreenshotConsentObservation) ||
        hasHighConfidenceDirectCmpRuntimeEvidence(retainedCmpRuntimeObservations) ||
        isIncompleteConsentUiCapture(preScreenshotConsentObservation) ||
        shouldCaptureSettledPreConsentScreenshot({
          settledBodyText: preScreenshotConsentObservation.textExcerpt ?? "",
        })
      );
    if (settledVisualCheckpointNeeded) {
      await settleConsentProminence(preScreenshotConsentObservation.acceptControlObserved && preScreenshotConsentObservation.rejectControlObserved);
      const settledScreenshotPath = input.artifactWriter.artifactPath("screenshot-pre-consent-settled.png");
      const settledDocumentIdentityBeforeCapture = currentBrowserDocumentIdentity(page);
      const settledCapture = await recordTiming(
        timingBreakdown,
        "protected settled consent screenshot",
        "Protected passive viewport checkpoint followed immediately by geometry, before duplicate inventory and lower-priority page extraction.",
        () => capturePreConsentScreenshot(page, settledScreenshotPath, {
          borrowedCdpSession: captureScope === "consent_proof" ? networkMetadataSession ?? undefined : undefined,
          captureMode: "viewport_first",
          screenshotErrors,
          timeoutMs: Math.min(
            input.screenshotTimeoutMs ?? 5_000,
            settledVisualCheckpointScreenshotMaxMs,
          ),
        }),
        visualCaptureTimingOutcome,
      );
      if (settledCapture.status === "available") {
        const settledDocumentIdentity = stableBrowserDocumentIdentity(
          settledDocumentIdentityBeforeCapture,
          currentBrowserDocumentIdentity(page),
        );
        const settledScreenshot: ScreenshotArtifact = {
          artifactId: "screenshot_pre_consent_settled",
          capturedAtMs: elapsed(input.scanStartedAtMs),
          captureMethod: settledCapture.captureMethod,
          path: settledScreenshotPath,
          url: page.url(),
          documentIdentity: settledDocumentIdentity,
          pagePhase: evidenceQuietCompleted ? "network_idle" : "dom_content_loaded",
          consentStateAtTime: "pre_consent",
        };
        screenshots.unshift(settledScreenshot);
        notifyScreenshotCaptured(input, settledScreenshot);
        const settledVisualCapture = visualCaptureFromScreenshotSummary(
          settledCapture,
          settledScreenshotPath,
          settledScreenshot.artifactId,
        );
        visualCapture = {
          ...settledVisualCapture,
          artifactRefs: uniqueEvidenceRefs([
            ...settledVisualCapture.artifactRefs,
            ...visualCapture.artifactRefs,
          ]),
          notes: unique([
            ...settledVisualCapture.notes,
            ...visualCapture.notes,
            "A protected settled pre-consent frame was paired with an immediate typed control inventory before consolidated page extraction.",
          ]),
        };

        // Complete the consent-proof packet while the settled screenshot and
        // its paired typed inventory still describe the same untouched page.
        // This capture is deliberately before optional CMP recaptures so a
        // long passive wait cannot consume the geometry budget. Later typed
        // positive evidence still overrides an earlier completed negative.
        if (!consentGeometryDiagnosticWritten && remainingModuleBudgetMs() >= 750) {
          const pairedObservationText = preScreenshotConsentObservation.textExcerpt;
          const pairedGeometryTimeoutMs = Math.min(
            fastWait ? 1_750 : 2_750,
            Math.max(500, remainingModuleBudgetMs() - 250),
          );
          const pairedGeometry = await recordBoundedTiming<{
            access: Awaited<ReturnType<typeof collectConsentGeometryPageAccess>>;
            geometry: ConsentControlGeometryArtifact;
            frames: Frame[];
            frameRevision: number;
          } | null>(
            timingBreakdown,
            "paired settled-frame consent geometry",
            "Bounded typed geometry captured against the same live document as the protected settled screenshot and paired A/R/O inventory.",
            pairedGeometryTimeoutMs,
            async () => {
              const frames = page.frames();
              const frameRevision = consentFrameRevision;
              const geometryCaptureTimeoutMs = Math.max(250, pairedGeometryTimeoutMs - 300);
              const geometry = await captureConsentControlGeometry(page, {
                documentIdentity: currentBrowserDocumentIdentity(page),
                screenshotArtifactRef: settledScreenshotPath,
                timeoutMs: geometryCaptureTimeoutMs,
              });
              const access = await collectBoundConsentGeometryPageAccess(
                page,
                initialNavigationHttpStatus,
                {
                  frameTextTimeoutMs: fastWait ? 150 : 250,
                  supplementalBodyText: pairedObservationText,
                },
              );
              return { access, geometry, frames, frameRevision };
            },
            () => null,
          );
          if (pairedGeometry) {
            pairedGeometry.geometry = await measureVisualComparison(pairedGeometry.geometry, {
              terminalPair: preCaptureConsentPairObserved(preScreenshotConsentObservation,pairedGeometry.geometry,settledScreenshot),
              frameRevision: pairedGeometry.frameRevision,
              framesStable: pairedGeometry.access.status === "loaded" && consentFrameRevision === pairedGeometry.frameRevision &&
                page.frames().length === pairedGeometry.frames.length && pairedGeometry.frames.every(frame => page.frames().includes(frame)),
            });
            const geometryComplete = pairedGeometry.access.status === "loaded" &&
              pairedGeometry.geometry.summary.confidence > 0 &&
              pairedGeometry.geometry.pageUrl !== "about:blank" &&
              pairedGeometry.geometry.viewport.width > 0 &&
              pairedGeometry.geometry.viewport.height > 0 &&
              (evidenceQuietCompleted || (pairedGeometry.geometry.summary.firstLayerAccept &&
                pairedGeometry.geometry.summary.firstLayerReject && pairedGeometry.geometry.summary.firstLayerOptions));
            const geometryArtifactPath = await input.artifactWriter.writeJsonArtifact(
              "ConsentControlGeometryEvidence.json",
              {
                ...pairedGeometry.geometry,
                access: consentAccessForGeometry(pairedGeometry.access, pairedGeometry.geometry),
                egress: buildConsentGeometryEgressDiagnostic(),
                artifactOnly: true,
                productionFindingIntegration: false,
              },
            );
            consentGeometryArtifactRetained = true;
            latestRetainedConsentGeometry = pairedGeometry.geometry;
            latestRetainedConsentGeometryAccess = pairedGeometry.access;
            if (geometryComplete) {
              // An eligible measured pair completes the existing protected
              // packet now. Avoid a later duplicate screenshot after chat or
              // other UI has appeared. Ineligible pairs retain normal recovery.
              consentGeometryDiagnosticWritten =
                Boolean(pairedGeometry.geometry.visualComparison) || !hasConfirmedFirstLayerGeometryControls(pairedGeometry.geometry);
              preScreenshotConsentObservation = reconcileConsentUiObservationWithCompletedGeometry({
                artifactPath: geometryArtifactPath,
                current: preScreenshotConsentObservation,
                geometry: pairedGeometry.geometry,
                geometryAccessLoaded: true,
                pageUrl: safePageUrl(page, effectiveNavigationUrl),
                scanStartedAtMs: input.scanStartedAtMs,
                text: pairedObservationText,
              });
              retainedConsentUiObservation = preScreenshotConsentObservation;
              pairedConsentGeometryProof = { geometry: pairedGeometry.geometry, frames: pairedGeometry.frames, frameRevision: pairedGeometry.frameRevision };
            }
          }
        }
        // Complete typed geometry already owns this measured view. A second
        // DOM inventory can race later overlays and is unnecessary once the
        // protected packet is terminal; keep the existing inventory recovery
        // for captures without a verified comparison.
        if (!pairedConsentGeometryProof?.geometry.visualComparison) {
          const pairedObservation = await recordBoundedTiming(
            timingBreakdown,
            "paired settled-frame consent inventory",
            "Immediate canonical typed control inventory paired to the protected settled visual frame; remains read-only and does not infer from screenshot pixels.",
            settledVisualCheckpointInventoryMaxMs,
            () => readRapidFirstLayerConsentUiObservation(
              page,
              input.scanStartedAtMs,
              settledVisualCheckpointInventoryMaxMs,
              "retry",
            ),
            () => annotateConsentUiObservation(
              emptyConsentUiObservation(input.scanStartedAtMs, page.url()),
              "recapture:paired_settled_frame_inventory_incomplete",
            ),
          );
          const pairedResolution = reconcileConsentUiRecapture({
            current: preScreenshotConsentObservation,
            candidate: pairedObservation,
            strongerBasis: "recapture:paired_settled_frame_typed_controls",
            completedWithoutControlsBasis: "recapture:paired_settled_frame_completed_without_first_layer_controls",
          });
          if (pairedResolution.strongerEvidenceRetained || pairedResolution.completedNegativeRetained) {
            preScreenshotConsentObservation = pairedResolution.observation;
          } else if (isIncompleteConsentUiCapture(pairedObservation)) {
            preScreenshotConsentObservation = annotateConsentUiObservation(
              preScreenshotConsentObservation,
              "recapture:paired_settled_frame_inventory_incomplete",
            );
          } else {
            preScreenshotConsentObservation = annotateConsentUiObservation(
              preScreenshotConsentObservation,
              "inventory:paired_settled_frame_completed",
            );
          }
          retainedConsentUiObservation = preScreenshotConsentObservation;

        } else {
          recordInstantTiming(timingBreakdown, "paired settled-frame inventory skipped",
            "Completed typed geometry and its measured screenshot already retain the first-layer inventory.");
        }

      }
    }

    const quietAtCheckpoint = await evidenceQuietPromise;
    evidenceQuietCompleted = true;
    recordInstantTiming(timingBreakdown, "network capture",
      `Captured ${networkEvents.length} request events and ${networkResponseEvents.length} response events during navigation and the bounded evidence-aware quiet window.`);
    if (positiveConsentCaptureCanOverlapQuiet) recordInstantTiming(timingBreakdown,
      "positive consent capture overlapped quiet wait",
      "Existing positive A/R/O, screenshot and geometry capture overlapped the unchanged passive request gate. The gate completed before final evidence freeze; no absence conclusion used the early window.");

    const lateAccessibilityRetryEligible = captureConsentEvidence &&
      earlyScreenshotCaptured &&
      (preScreenshotConsentObservation?.captureStatus === "incomplete" ||
        preScreenshotConsentObservation?.captureStatus === "no_evidence") &&
      (preScreenshotConsentObservation?.controls.length ?? 0) === 0 &&
      (initialNavigationHttpStatus === 202 || navigationAttempts.some((attempt) => attempt.httpStatus === 202)) &&
      remainingModuleBudgetMs() >= 2_500;
    const lateAccessibilityObservationPromise = lateAccessibilityRetryEligible
      ? (async () => {
        await page.waitForTimeout(fastWait ? 1_500 : 2_000).catch(() => undefined);
        if (remainingModuleBudgetMs() < 750) {
          return undefined;
        }
        return recordBoundedTiming(
          timingBreakdown,
          "page evidence: late accessibility consent retry",
          "One delayed native accessibility-tree retry for a sparse pending main document; runs in parallel with ordinary page evidence and remains read-only.",
          Math.min(fastWait ? 1_500 : 2_000, remainingModuleBudgetMs()),
          () => detectConsentUi(page, input.scanStartedAtMs, 0, {
            accessibilityOnly: true,
            accessibilityTimeoutMs: fastWait ? 1_250 : 1_750,
          }),
          () => undefined,
        );
      })()
      : Promise.resolve(undefined);

    // A timed-out baseline document gets its existing sparse-page settling
    // allowance before the inventory, so a later text-only confirmation cannot
    // leave forms/scripts/iframes frozen at the earlier empty DOM. GPC retains
    // its independent paired-impact freeze and terminal confirmation ordering.
    const earlySparseConfirmation = !usedPassiveStorefrontAllowance && captureScope === "runtime_evidence" &&
      !input.globalPrivacyControlEnabled &&
      navigationAttempts.some(attempt => attempt.outcome === "committed_timeout");
    if (earlySparseConfirmation) {
      await measureRecovery("sparse_page_confirmation", () => recordTiming(
        timingBreakdown,
        "no-go candidate confirmation wait",
        "Use the existing bounded sparse-page allowance before baseline inventory capture after a navigation readiness timeout.",
        () => waitForPassiveRuntimeDocumentReadiness(page, Math.min(fastWait ? 750 : 1_250, Math.max(0, remainingModuleBudgetMs()))),
      ));
    }

    // Only the isolated runtime sessions use this allowance. Quiet, ready documents
    // skip it; loading documents or a timed-out initial request gate get one
    // parser + network-quiet wait before the
    // same atomic inventory. Preserve time for that capture inside the existing
    // module/parent deadlines, without a retry or a second browser session.
    let runtimeDocumentSettle: RuntimeDocumentSettleResult | undefined;
    const loadingDocumentSettleEligible = captureScope === "runtime_evidence" && input.executionProfile !== "inventory_only";
    if (loadingDocumentSettleEligible && remainingModuleBudgetMs() > 2_500) {
      const initialQuietResult = await evidenceQuietPromise;
      runtimeDocumentSettle = await recordTiming(
        timingBreakdown,
        "runtime loading document settle",
        "Loading documents or an unfinished initial request gate: await DOMContentLoaded and the existing 250ms request quiet interval, capped at 10000ms inside existing deadlines.",
        async () => {
          const settleStarted=Date.now();
          const originalAllowance=Math.min(RUNTIME_LOADING_DOCUMENT_SETTLE_MAX_MS,remainingModuleBudgetMs()-2_500);
          const awaitFormActivity=!input.globalPrivacyControlEnabled && Boolean(input.formSnapshotReviewer);
          if (initialQuietResult.status === "timed_out") {
            const paired=await recordTiming(timingBreakdown,
              "paired passive comparison settle",
              "Both baseline and GPC may finish pending activity for at most 3000ms after the first gate times out; stop at verified 250ms quiet without another session or retry.",
              () => waitForLoadingRuntimeDocument({page,signal:input.signal,
                timeoutMs:Math.min(PAIRED_RUNTIME_SETTLE_MAX_MS,originalAllowance),
                tracker:passiveEvidenceActivity,awaitPendingActivity:true,
                readDocumentBinding: () => ({ url: page.url(), token: currentBrowserDocumentIdentity(page)?.token })}),
              value=>value.status === "already_ready"?"skipped":value.status === "settled"?"completed":value.status === "timed_out"?"timed_out":"failed");
            if (paired.status !== "timed_out" || (paired.pendingActivityOnly && !awaitFormActivity)) return paired;
            const continuationBudget=Math.min(originalAllowance-(Date.now()-settleStarted),remainingModuleBudgetMs()-2_500);
            if (continuationBudget <= 0) return paired;
            // Keep the prior parser/form allowance, subtracting time already
            // spent above. GPC's parsed pending-only case stops after 3 seconds.
            const continuation=await waitForLoadingRuntimeDocument({page,signal:input.signal,
              timeoutMs:continuationBudget,tracker:passiveEvidenceActivity,awaitPendingActivity:awaitFormActivity,
              readDocumentBinding: () => ({ url: page.url(), token: currentBrowserDocumentIdentity(page)?.token })});
            return {...continuation,elapsedMs:Date.now()-settleStarted};
          }
          return waitForLoadingRuntimeDocument({page,signal:input.signal,timeoutMs:originalAllowance,
            tracker:passiveEvidenceActivity,
            readDocumentBinding: () => ({ url: page.url(), token: currentBrowserDocumentIdentity(page)?.token })});
        },
        result => result.status === "already_ready" ? "skipped"
          : result.status === "settled" ? "completed"
          : result.status === "timed_out" ? "timed_out" : "failed",
      );
    } else if (loadingDocumentSettleEligible) {
      recordInstantTiming(timingBreakdown, "runtime loading document settle skipped",
        "Existing module budget leaves no loading-document allowance after reserving the atomic inventory capture.");
    }

    // Both production passive lanes use their sole read after page inventory
    // and consent recapture, immediately before the existing cookie snapshot. Local minimum/adaptive experiments retain their own protocol.
    const deferPairedReadback = Boolean(impactCapture && captureScope === "runtime_evidence" &&
      !input.gpcComparisonMinDurationMs && !input.localGpcAdaptiveParticipant);
    const readGpcSignal = () => {
      if (!gpcSignalCapture || input.signal?.aborted || remainingModuleBudgetMs() <= 0) return Promise.resolve(undefined);
      return recordBoundedTiming(timingBreakdown,
          "GPC signal readback", input.gpcComparisonMinDurationMs && impactCapture
            ? "Read actual main/frame values after the local matched observation minimum, while preserving the initial page snapshot."
            : "Read actual main/frame values at the bounded passive checkpoint; no extra settling.",
          Math.min(2_500 + (impactCapture ? input.gpcComparisonMinDurationMs ?? 0 : 0), Math.max(1, remainingModuleBudgetMs())), async () => {
            if (input.localGpcAdaptiveParticipant && impactCapture) {
              await recordTiming(timingBreakdown,"GPC adaptive paired observation","Local matched five-second minimum, two-second request-start quiet, fifteen-second cap.",()=>impactCapture.waitForAdaptive(input.signal));
            } else if (input.gpcComparisonMinDurationMs && impactCapture) {
              await recordTiming(timingBreakdown, "GPC matched observation minimum",
                `Local ${input.gpcComparisonMinDurationMs / 1000}-second matched capture after document commit; initial page inventory runs concurrently and existing checks retain their budgets.`, async () => {
                  let remainingMs = impactCapture.remainingObservationMs(input.gpcComparisonMinDurationMs!);
                  while (remainingMs > 0 && remainingModuleBudgetMs() > 2_500) {
                    await delay(Math.min(remainingMs, remainingModuleBudgetMs() - 2_500), undefined, {signal: input.signal});
                    remainingMs = impactCapture.remainingObservationMs(input.gpcComparisonMinDurationMs!);
                  }
                });
            }
            return gpcSignalCapture.snapshot({budgetMs: Math.min(2_500, Math.max(1, remainingModuleBudgetMs()))});
          }, () => undefined);
    };

    const [pageEvidence, initialConsentObservation, lateAccessibilityObservation, gpcSignalObservation] = await recordTiming(
      timingBreakdown,
      "page evidence capture",
      "Atomic read-only storage, scripts, iframes, browser API, collection surface, and DOM text snapshot after the first structured consent inventory is retained.",
      () => Promise.all([captureRuntimeEvidence
        ? capturePostSettlePageEvidence({
            readRuntimeTextBinding: bindStartingPageText ? readRuntimeTextBinding : undefined,
            captureSiteIntegrity: !input.globalPrivacyControlEnabled ? (input.executionProfile === "inventory_only" ? "additional_page_main_document" : "starting_page_main_document") : false,
            captureRenderedPolicyLinks: captureRenderedPolicyEvidence,
            firstPartyHostname,
            normalizedUrl: input.normalizedUrl,
            page,
            scanStartedAtMs: input.scanStartedAtMs,
            skipLegacyFallbackAfterAtomicTimeout: fastWait,
            timingBreakdown,
            onIncompleteCapture: (reason = RUNTIME_PAGE_INVENTORY_UNAVAILABLE) => {
              if (!runtimeErrors.includes(reason)) {
                runtimeErrors.push(reason);
              }
            },
          })
        : captureConsentProofPageEvidence({
            normalizedUrl: input.normalizedUrl,
            page,
            scanStartedAtMs: input.scanStartedAtMs,
            timingBreakdown,
          }), preScreenshotConsentObservation
          ? Promise.resolve(preScreenshotConsentObservation)
          : consentUiObservationPromise,
        lateAccessibilityObservationPromise,
        deferPairedReadback ? Promise.resolve(undefined) : readGpcSignal(),
        bootBarnConsentProof && !originalBanner && page.url() === bootBarnStorefront && remainingModuleBudgetMs() >= 350
          ? readFirstLayerInventory(350, "post_settle") : undefined,
      ]),
    );
    if (runtimeDocumentSettle && !["already_ready", "settled"].includes(runtimeDocumentSettle.status)) {
      // A parsed-page form allowance cannot invalidate independently completed
      // bounded runtime/GPC comparisons. Still retain limited form coverage.
      // Parser, navigation, cancellation and access failures remain global.
      if (!(runtimeDocumentSettle.pendingActivityOnly && runtimeDocumentSettle.status === "timed_out")) {
        runtimeErrors.push(RUNTIME_PAGE_INVENTORY_UNSETTLED);
      }
      if (pageEvidence.collectionSurfaceInventory) {
        pageEvidence.collectionSurfaceInventory.coverage.status = "limited";
        pageEvidence.collectionSurfaceInventory.coverage.reasonCodes.push("document_settle_incomplete");
      }
    }
    retainedGpcSignalObservation = gpcSignalObservation;
    let frozenImpactCapture = deferPairedReadback ? undefined : impactCapture?.finish(gpcSignalObservation);
    const frozenNavigationRecovery = navigationRecovery?.finishRecovery(gpcSignalObservation);
    // Baseline and GPC semantic reads share the terminal checkpoint, after
    // already-owed work. Original loader anchors remain immutable throughout.
    const deferGpcFinalization = Boolean(gpcObservationSession) || deferPairedReadback;
    let gpcFinalizationStarted = false;
    const finalizeGpcEvidence = async () => {
      if (gpcFinalizationStarted) return;
      gpcFinalizationStarted = true;
      const gpcOptOutObservation = !input.signal?.aborted && remainingModuleBudgetMs() > 0 &&
        ((input.gpcOptOutPrototype && captureRuntimeEvidence) || impactSemanticBinding) ? await recordBoundedTiming(timingBreakdown,
          "GPC opt-out prototype", "Single terminal semantic readback after existing page work, inside the unchanged module budget.",
          Math.min(2_500, remainingModuleBudgetMs()),
          () => captureGpcOptOutObservation(page, { scanId: (input.gpcOptOutPrototype?.scanId ?? input.gpcImpactScanId)!, scanStartedAtMs: input.scanStartedAtMs, binding: prototypeBinding ?? impactSemanticBinding, monitorKey: gpcObservationSession?.monitorKey ?? impactMonitorKey, semanticOnly: Boolean(impactSemanticBinding), onMonitorFinished: value => { gpcMonitorResult = value; } }),
          () => undefined) : undefined;
      retainedGpcOptOutObservation = prototypeBinding ? gpcOptOutObservation : undefined;
      retainedImpactSemanticObservation = impactSemanticBinding ? gpcOptOutObservation : undefined;
      if (gpcObservationSession) retainedGpcObservationSession = await recordTiming(timingBreakdown,
        "GPC observation finalization", "Freeze retained evidence using overlapping terminal document proof; incomplete readback preserves a limited packet.",
        () => gpcObservationSession.finish(gpcOptOutObservation, gpcMonitorResult, input.signal?.aborted === true));
      if (retainedGpcObservationSession && retainedGpcSignalObservation) {
        retainedGpcSignalObservation.prototypeSessionSha256 = createHash("sha256").update(JSON.stringify(retainedGpcObservationSession)).digest("hex");
      }
    };
    if (!deferGpcFinalization) await finalizeGpcEvidence();
    const {
      apiAccesses,
      collectionSurfaceInventory,
      collectionSurfaceObservations,
      domText: initialDomText,
      frames,
      scripts,
      storageSnapshot,
      renderedPolicyLinks: postSettleRenderedPolicyLinks,
    } = pageEvidence;
    retainedRenderedPolicyLinkEvidence = mergeRetainedRenderedPolicyLinks(
      retainedRenderedPolicyLinkEvidence,
      postSettleRenderedPolicyLinks,
    );
    retainedStorageSnapshot = storageSnapshot;
    retainedCollectionSurfaceInventory = collectionSurfaceInventory;
    retainedCollectionSurfaceObservations = collectionSurfaceObservations;
    let consentObservation = lateAccessibilityObservation &&
      isStrongerConsentUiObservation(lateAccessibilityObservation, initialConsentObservation)
      ? mergeConsentUiObservations(
        initialConsentObservation,
        lateAccessibilityObservation,
        "recapture:late_accessibility_tree",
      )
      : initialConsentObservation;
    retainedConsentUiObservation = consentObservation;
    input.onFirstLayerObservation?.(consentObservation);
    startCmpBasicCapture();
    let domText = initialDomText;
    let domTextCapture: (DocumentBoundCapture<string> & {
      documentReadyState?: string;
      documentLanguage?: string;
      documentTitle?: string;
    }) | undefined = "domTextCapture" in pageEvidence
      ? pageEvidence.domTextCapture as typeof domTextCapture
      : undefined;
    const initialRuntimeText = domTextCapture;
    const originalInitialOptOutSwitches = captureScope === "consent_proof" && domTextCapture
      ? await retainOriginalInitialOptOutSwitches({
        page, text: domTextCapture, scanStartedAtMs: input.scanStartedAtMs, signal: effectiveSignal,
        budgetMs: optionalEvidenceAllowance({remainingMs: remainingModuleBudgetMs(), maximumMs: 450}),
        readBinding: () => ({url: page.url(), documentIdentity: currentBrowserDocumentIdentity(page)}),
      }) : undefined;
    const readDomTextCapture = async (runtimeAllowanceMs = Math.min(2_000, remainingModuleBudgetMs())) => {
      if (bindStartingPageText) {
        if (runtimeAllowanceMs <= 0 || effectiveSignal?.aborted) return null;
        return recordBoundedTiming(timingBreakdown, "runtime text binding read",
          "The existing body refresh retains readiness and its original cached document binding.", runtimeAllowanceMs,
          () => captureStartingPageText(page, readRuntimeTextBinding, input.scanStartedAtMs),
          () => null);
      }
      return captureDocumentBoundValue({capture:()=>page.locator('body').innerText({timeout:2000}),
        readBinding:()=>({url:page.url(),documentIdentity:currentBrowserDocumentIdentity(page)}),scanStartedAtMs:input.scanStartedAtMs}).catch(()=>null);
    };
    const refreshDomText = async () => {
      const capture = await readDomTextCapture();
      if (capture) domTextCapture = capture;
      return capture?.value ?? domText;
    };
    if (
      consentObservation.basis.includes("bounded_capture_timeout_or_failure") &&
      domText.trim().length > 0
    ) {
      consentObservation = buildConsentUiObservationFromEvidence({
        scanStartedAtMs: input.scanStartedAtMs,
        documentUrl: captureScope === "consent_proof" ? domTextCapture?.url ?? page.url() : page.url(),
        documentIdentity: captureScope === "consent_proof" ? domTextCapture?.documentIdentity : currentBrowserDocumentIdentity(page),
        text: domText,
        controls: [],
        fallbackBasis: ["bounded_capture_timeout_or_failure", "dom_text_fallback_after_consent_ui_timeout"],
      });
    }
    if (captureConsentEvidence && shouldRecaptureTextBackedConsentUiAfterSettle(consentObservation, domText)) {
      const recaptureTimeoutMs = Math.min(fastWait ? 1_000 : 1_500, remainingModuleBudgetMs());
      const recapturedConsentObservation = await recordBoundedTiming(
        timingBreakdown,
        "page evidence: consent UI post-settle recapture",
        "Short post-settle first-layer control inventory for text-backed consent surfaces with no retained controls.",
        recaptureTimeoutMs,
        () => detectConsentUi(
          page,
          input.scanStartedAtMs,
          Math.min(fastWait ? 750 : 1_250, recaptureTimeoutMs),
          { waitForControlsOnTextOnlySurface: true },
        ),
        () => consentObservation,
      );
      if (isStrongerConsentUiObservation(recapturedConsentObservation, consentObservation)) {
        consentObservation = mergeConsentUiObservations(
          consentObservation,
          recapturedConsentObservation,
          "recapture:post_settle_first_layer_controls",
        );
        domText = await refreshDomText();
      } else {
        consentObservation = annotateConsentUiObservation(
          consentObservation,
          recapturedConsentObservation.basis.includes("inventory:probe_failed")
            ? "inventory:probe_failed"
            : "recapture:post_settle_no_first_layer_controls",
        );
      }
      if (
        !recapturedConsentObservation.basis.includes("inventory:probe_failed") &&
        !recapturedConsentObservation.basis.includes("bounded_capture_timeout_or_failure")
      ) {
        consentObservation = annotateConsentUiObservation(
          consentObservation,
          "settled_control_inventory_completed",
        );
      }
      retainedConsentUiObservation = consentObservation;
      startCmpBasicCapture();
    }
    if (captureConsentEvidence && shouldRecaptureConsentUiAfterTimeout(consentObservation, {
      fastWait,
      evidenceHint: consentObservation.likelyPresent || likelyLateFirstLayerConsentSurfaceText(domText),
    })) {
      const recaptureTimeoutMs = Math.min(fastWait ? 1_500 : 2_500, remainingModuleBudgetMs());
      const recapturedConsentObservation = await recordBoundedTiming(
        timingBreakdown,
        "page evidence: consent UI timeout recapture",
        "Second bounded first-layer consent control inventory after initial fast-path timeout.",
        recaptureTimeoutMs,
        () => detectConsentUi(
          page,
          input.scanStartedAtMs,
          Math.min(fastWait ? 1_500 : 2_500, recaptureTimeoutMs),
          { waitForControlsOnTextOnlySurface: true },
        ),
        () => consentObservation,
      );
      const recaptureResolution = reconcileConsentUiRecapture({
        current: consentObservation,
        candidate: recapturedConsentObservation,
        strongerBasis: "recapture:post_timeout_first_layer_controls",
        completedWithoutControlsBasis: "recapture:post_timeout_completed_without_first_layer_controls",
      });
      consentObservation = recaptureResolution.observation;
      if (recaptureResolution.strongerEvidenceRetained) {
        domText = await refreshDomText();
      }
      if (
        !recapturedConsentObservation.basis.includes("inventory:probe_failed") &&
        !recapturedConsentObservation.basis.includes("bounded_capture_timeout_or_failure")
      ) {
        consentObservation = annotateConsentUiObservation(
          consentObservation,
          "settled_control_inventory_completed",
        );
      }
      retainedConsentUiObservation = consentObservation;
      startCmpBasicCapture();
    }

    // Mark absence complete only after the final visual frame has had its
    // corresponding typed inventory. This prevents an earlier empty DOM read
    // from masking a consent surface that appeared during settled capture.
    if (captureConsentEvidence && canMarkSettledConsentInventoryCompleted(consentObservation)) {
      consentObservation = annotateConsentUiObservation(
        consentObservation,
        "settled_control_inventory_completed",
      );
      retainedConsentUiObservation = consentObservation;
      startCmpBasicCapture();
    }

    for (const script of scripts) {
      scriptEvents.push(script);
      if (script.scriptUrl) {
        vendorResolverInputs.push({
          ...resolverInputForEvent(script),
          type: "script",
          url: script.scriptUrl,
          hostname: script.hostname,
        });
      }
    }

    iframeEvents.push(...frames);
    browserApiAccessEvents.push(...apiAccesses);
    for (const frame of frames) {
      if (frame.frameUrl) {
        vendorResolverInputs.push({
          ...resolverInputForEvent(frame),
          type: "iframe",
          url: frame.frameUrl,
          hostname: frame.hostname,
        });
      }
    }

    // Preserve the existing cookie proof's signal-before-snapshot ordering.
    // This is the only signal read, delayed through already-required inventory;
    // no extra read, minimum wait, or wider request horizon is introduced.
    if (deferPairedReadback) {
      retainedGpcSignalObservation = await readGpcSignal();
      frozenImpactCapture = impactCapture?.finish(retainedGpcSignalObservation);
    }
    const cookieCaptureBefore={url:page.url(),documentIdentity:currentBrowserDocumentIdentity(page)};
    const cookieCaptureStartedAtMs=elapsed(input.scanStartedAtMs);
    let cookieCaptureSucceeded=true;
    const cookies = await recordTiming(timingBreakdown, "cookie capture", "Browser-context cookie snapshot before consent.", () =>
      browserContext.cookies().catch((error) => {
        if (isContextClosedError(error)) {
          cookieCaptureSucceeded=false;
          runtimeErrors.push(`Cookie capture unavailable because the page/context closed: ${errorMessage(error)}`);
          return [];
        }
        throw error;
      })
    );
    const cookieCaptureCompletedAtMs=elapsed(input.scanStartedAtMs);
    const cookieCaptureAfter={url:page.url(),documentIdentity:currentBrowserDocumentIdentity(page)};
    const cookieCaptureCoverage=captureScope==="runtime_evidence" && !input.globalPrivacyControlEnabled &&
      cookieCaptureSucceeded && !effectiveSignal?.aborted && /^https?:\/\//.test(cookieCaptureBefore.url) &&
      cookieCaptureBefore.documentIdentity?.source==="cdp_loader_id" && cookieCaptureBefore.documentIdentity.token && sameDocumentCaptureBinding(cookieCaptureBefore,cookieCaptureAfter)
      ? {version:"bound_cookie_snapshot.v1" as const,scope:"browser_context_point_in_time" as const,
        documentBindingPolicy:"passive_final_document.v1" as const,
        targetUrl:input.normalizedUrl,documentUrl:cookieCaptureAfter.url,documentToken:cookieCaptureBefore.documentIdentity.token,
        startedAtMs:cookieCaptureStartedAtMs,completedAtMs:cookieCaptureCompletedAtMs,status:"completed" as const} : undefined;
    const documentCookieWrites = graphCapture ? [] : await readCookieWriteProbe(page);
    graphCapture?.cookies(cookies);
    // Concurrent metadata-only work remains inside this lane's existing absolute deadline.
    void graphCapture?.snapshotStorage({loader:cookieCaptureAfter.documentIdentity?.token,settled:runtimeDocumentSettle?.status === "settled" ||
      ((!runtimeDocumentSettle || runtimeDocumentSettle.status === "already_ready") && quietAtCheckpoint.status === "quiet")});
    const cookieSnapshot: CookieSnapshot = {
      artifactId: "cookie_snapshot_pre_consent",
      ...(cookieCaptureCoverage ? {captureCoverage:cookieCaptureCoverage} : {}),
      capturedAtMs: elapsed(input.scanStartedAtMs),
      consentStateAtTime: "pre_consent",
      cookies: cookies.map((cookie) => ({
        name: cookie.name,
        domain: cookie.domain,
        path: cookie.path,
        ...(cookie.partitionKey !== undefined ? { partitionKey: cookie.partitionKey } : {}),
        expires: cookie.expires,
        httpOnly: cookie.httpOnly,
        secure: cookie.secure,
        sameSite: cookie.sameSite,
      })),
      cookieNames: cookies.map((cookie) => cookie.name),
      evidenceRefs: [],
    };
    retainedCookieSnapshot = cookieSnapshot;
    for (const cookie of cookies) {
      // A same-name JS call cannot establish the writer of a scoped stored cookie. The graph retains
      // the call and snapshot separately; legacy name-only attribution is disabled for graph captures.
      const documentWrite = graphCapture ? undefined : [...documentCookieWrites].reverse().find((write) => write.name === cookie.name);
      const cookieHostname = getHostname(cookie.domain) ?? undefined;
      const cookieRegistrableDomain = getRegistrableDomain(cookieHostname) ?? undefined;
      const cookieParty = classifyCookieParty(cookie.domain, firstPartyHostname);
      const initiatorChain = boundedInitiatorChain(documentWrite?.initiatorChain ?? []);
      const setterScriptUrl = boundedInitiatorUrl(documentWrite?.scriptUrl) ??
        initiatorChain.find((value) => /^https?:\/\//i.test(value));
      const knowledge = resolveCanonicalCookieKnowledge(cookie.name, {
        purposePolicyVersion: COOKIE_PURPOSE_POLICY,
        cookieDomain: cookie.domain,
      });
      const snapshotCookieEvent: CookieEvent = {
        eventId: nextId("cookie"),
        eventType: "cookie",
        timestampMs: elapsed(input.scanStartedAtMs),
        sourceScanner: SOURCE_SCANNER,
        scenario: SCENARIO,
        consentStateAtTime: "pre_consent",
        pagePhase: "network_idle",
        url: page.url(),
        hostname: cookieHostname,
        registrableDomain: cookieRegistrableDomain,
        firstParty: cookieParty === "first_party",
        thirdParty: cookieParty === "third_party",
        topLevelUrl: page.url(),
        evidenceRefs: [],
        confidence: 0.9,
        directVsInferred: "direct",
        cookieName: cookie.name,
        cookieDomain: cookie.domain,
        cookiePath: cookie.path,
        ...(cookie.partitionKey !== undefined ? { partitionKey: cookie.partitionKey } : {}),
        expires: Number.isFinite(cookie.expires) && cookie.expires > 0
          ? new Date(cookie.expires * 1000).toISOString()
          : undefined,
        sameSite: cookie.sameSite,
        secure: cookie.secure,
        httpOnly: cookie.httpOnly,
        setByThirdPartyScript: Boolean(setterScriptUrl &&
          classifyParty(setterScriptUrl, page.url()) === "third_party"),
        setterScriptUrl,
        initiatorChain,
        lifespanSeconds: Number.isFinite(cookie.expires) && cookie.expires > 0
          ? Math.max(0, Math.round(cookie.expires - Date.now() / 1_000))
          : 0,
        lifespanSource: Number.isFinite(cookie.expires) && cookie.expires > 0 ? "browser_expiry" : "session",
        description: knowledge.description,
        dataTypes: knowledge.dataTypes,
        cookieParty,
        vendorAssociated: false,
        cookiePurpose: canonicalCookiePurpose(knowledge.category),
        cookieClassification: resolveCanonicalCookieClassification(cookie.name, { cookieDomain: cookie.domain }),
        cookieEssentiality: knowledge.essentiality,
        cookieEssentialityConfidence: knowledge.essentiality === "unknown" ? undefined : 0.98,
        cookieEssentialityReasonCodes: knowledge.category === "unknown"
          ? [knowledge.documentedPurposes?.length ? "canonical_cookie_purpose_unresolved" : "canonical_cookie_knowledge_no_match", `cookie_purpose_policy:${COOKIE_PURPOSE_POLICY}`]
          : [`canonical_cookie_kb:${knowledge.category}`, `cookie_purpose_policy:${COOKIE_PURPOSE_POLICY}`],
        cookieClassificationBasis: [cookieParty, "browser_snapshot", `canonical_cookie_kb:${knowledge.category}`],
        operation: "browser_snapshot",
        valueRedacted: true,
      };
      cookieEvents.push(snapshotCookieEvent);
      vendorResolverInputs.push({
        evidenceId: snapshotCookieEvent.eventId,
        evidenceRef: {
          refId: `ref_${snapshotCookieEvent.eventId}`,
          eventId: snapshotCookieEvent.eventId,
          eventType: "cookie_snapshot",
          label: cookie.name,
        },
        type: "cookie",
        cookieName: cookie.name,
        hostname: cookie.domain,
        sourceEventType: "cookie_snapshot",
        sourceScanner: SOURCE_SCANNER,
        scenario: SCENARIO,
        consentStateAtTime: "pre_consent",
        matchSource: "cookie_name",
      });
    }
    const cmpRuntimeObservations = captureConsentEvidence
      ? await recordBoundedTiming(
          timingBreakdown,
          "CMP runtime probe",
          "Low-latency cookie, storage, and global CMP probe.",
          input.waitMode === "fast" ? 1_250 : 2_000,
          async () => {
            vendorResolverInputs.push(...await captureCmpRuntimeProbeInputs({
              page,
              storageSnapshot,
              scanStartedAtMs: input.scanStartedAtMs,
              onConfigurationReadiness:retainCmpConfigurationReadiness,
            }));
            return buildCmpRuntimeObservations(
              vendorResolverInputs,
              input.scanStartedAtMs,
            );
          },
          () => buildCmpRuntimeObservations(
            vendorResolverInputs,
            input.scanStartedAtMs,
          ),
        )
      : [];
    if (!captureConsentEvidence) {
      recordInstantTiming(
        timingBreakdown,
        "CMP runtime probe skipped",
        "Dedicated runtime-evidence lane leaves CMP identity and control-state evidence to the parallel consent-proof Lambda.",
      );
    }
    retainedCmpRuntimeObservations = cmpRuntimeObservations;
    retainedConsentUiObservation = consentObservation;
    startCmpBasicCapture();
    const highConfidenceCmpRuntimeEvidence =
      hasHighConfidenceDirectCmpRuntimeEvidence(cmpRuntimeObservations);
    if (captureConsentEvidence && shouldRecaptureConsentUiAfterCmpRuntime(consentObservation, domText, cmpRuntimeObservations)) {
      const weakCmpRecaptureWaitMs = fastWait ? 2_250 : 2_750;
      const requestedRecaptureTimeoutMs = fastWait ? 2_500 : 3_000;
      const recaptureTimeoutMs = Math.min(requestedRecaptureTimeoutMs, remainingModuleBudgetMs());
      const captureSynchronizedEmptyCmpProof = async (): Promise<ConsentUiObservation | null> => {
        const eligible =
          input.captureScope === "consent_proof" &&
          highConfidenceCmpRuntimeEvidence &&
          !consentGeometryDiagnosticWritten &&
          consentObservation.controls.length === 0 &&
          consentObservation.inventoryOutcome === "complete_empty" &&
          remainingModuleBudgetMs() >= 2_000;
        if (!eligible) {
          return null;
        }

        const screenshotPath = input.artifactWriter.artifactPath(
          "screenshot-pre-consent-cmp-empty.png",
        );
        const synchronizedDocumentIdentityBeforeCapture = currentBrowserDocumentIdentity(page);
        const screenshotCapture = await recordTiming(
          timingBreakdown,
          "synchronized empty CMP screenshot",
          "Bounded viewport capture paired with a completed empty typed inventory before lower-priority supplemental full-page recovery.",
          () => capturePreConsentScreenshot(page, screenshotPath, {
            borrowedCdpSession: captureScope === "consent_proof" ? networkMetadataSession ?? undefined : undefined,
            captureMode: "viewport_first",
            screenshotErrors,
            timeoutMs: Math.min(900, remainingModuleBudgetMs()),
          }),
          visualCaptureTimingOutcome,
        );
        if (screenshotCapture.status !== "available") {
          return null;
        }
        const synchronizedDocumentIdentity = stableBrowserDocumentIdentity(
          synchronizedDocumentIdentityBeforeCapture,
          currentBrowserDocumentIdentity(page),
        );

        const screenshot: ScreenshotArtifact = {
          artifactId: "screenshot_pre_consent_cmp_empty",
          capturedAtMs: elapsed(input.scanStartedAtMs),
          captureMethod: screenshotCapture.captureMethod,
          path: screenshotPath,
          url: page.url(),
          documentIdentity: synchronizedDocumentIdentity,
          pagePhase: "network_idle",
          consentStateAtTime: "pre_consent",
        };
        screenshots.unshift(screenshot);
        notifyScreenshotCaptured(input, screenshot);
        const synchronizedVisualCapture = visualCaptureFromScreenshotSummary(
          screenshotCapture,
          screenshotPath,
          screenshot.artifactId,
        );
        visualCapture = {
          ...synchronizedVisualCapture,
          artifactRefs: uniqueEvidenceRefs([
            ...synchronizedVisualCapture.artifactRefs,
            ...visualCapture.artifactRefs,
          ]),
          notes: unique([
            ...synchronizedVisualCapture.notes,
            ...visualCapture.notes,
            "Completed empty typed inventory, geometry, and viewport evidence were retained from one untouched consent-proof session.",
          ]),
        };

        const pairedGeometry = await recordBoundedTiming<{
          access: Awaited<ReturnType<typeof collectConsentGeometryPageAccess>>;
          geometry: ConsentControlGeometryArtifact;
        } | null>(
          timingBreakdown,
          "synchronized empty CMP geometry",
          "Typed A/R/O geometry captured immediately against the untouched document retained in the synchronized empty-CMP screenshot.",
          Math.min(1_250, remainingModuleBudgetMs()),
          async () => {
            const geometry = await captureConsentControlGeometry(page, {
              documentIdentity: currentBrowserDocumentIdentity(page),
              screenshotArtifactRef: screenshotPath,
              timeoutMs: Math.min(950, remainingModuleBudgetMs()),
            });
            const access = await collectBoundConsentGeometryPageAccess(
              page,
              initialNavigationHttpStatus,
              {
                frameTextTimeoutMs: 100,
                supplementalBodyText: consentObservation.textExcerpt,
              },
            );
            return { access, geometry };
          },
          () => null,
        );
        if (!pairedGeometry) {
          return null;
        }
        const geometryComplete = pairedGeometry.access.status === "loaded" &&
          pairedGeometry.geometry.summary.confidence > 0 &&
          pairedGeometry.geometry.pageUrl !== "about:blank" &&
          pairedGeometry.geometry.viewport.width > 0 &&
          pairedGeometry.geometry.viewport.height > 0;
        if (!geometryComplete) {
          return null;
        }

        const geometryArtifactPath = await input.artifactWriter.writeJsonArtifact(
          "ConsentControlGeometryEvidence.json",
          {
            ...pairedGeometry.geometry,
            access: consentAccessForGeometry(pairedGeometry.access, pairedGeometry.geometry),
            egress: buildConsentGeometryEgressDiagnostic(),
            artifactOnly: true,
            productionFindingIntegration: false,
          },
        );
        consentGeometryArtifactRetained = true;
        latestRetainedConsentGeometry = pairedGeometry.geometry;
        latestRetainedConsentGeometryAccess = pairedGeometry.access;
        consentGeometryDiagnosticWritten = true;
        return reconcileConsentUiObservationWithCompletedGeometry({
          artifactPath: geometryArtifactPath,
          current: consentObservation,
          geometry: pairedGeometry.geometry,
          geometryAccessLoaded: true,
          pageUrl: safePageUrl(page, effectiveNavigationUrl),
          scanStartedAtMs: input.scanStartedAtMs,
          text: consentObservation.textExcerpt,
        });
      };
      const adaptiveGateDocumentUrl = safePageUrl(page, effectiveNavigationUrl);
      const adaptiveGateDocumentIdentity = currentBrowserDocumentIdentity(page);
      const pairedGeometryReady = (observation: ConsentUiObservation) => {
        if (!pairedConsentGeometryProof) return false;
        const currentFrames = page.frames();
        return isPairedConsentGeometryReady({
          geometry: pairedConsentGeometryProof.geometry,
          observation,
          screenshots,
          pageUrl: safePageUrl(page, effectiveNavigationUrl),
          documentIdentity: currentBrowserDocumentIdentity(page),
          framesStable: consentFrameRevision === pairedConsentGeometryProof.frameRevision &&
            currentFrames.length === pairedConsentGeometryProof.frames.length &&
            pairedConsentGeometryProof.frames.every(frame => currentFrames.includes(frame)),
        });
      };
      const representativeScreenshotAvailableBeforeAdaptiveGate = screenshots.some((screenshot) =>
        screenshot.captureMethod !== "primary_placeholder" &&
        screenshot.captureMethod !== "fresh_context_placeholder" &&
        isSameBrowserDocumentOrExactUrl(
          screenshot.url,
          screenshot.documentIdentity,
          adaptiveGateDocumentUrl,
          adaptiveGateDocumentIdentity,
        )
      );
      const stablePartialProofPacketBeforeAdaptiveGate = isStableConsentProofPacket({
        geometryArtifactWritten: consentGeometryDiagnosticWritten || pairedGeometryReady(consentObservation),
        observation: consentObservation,
        representativeScreenshotAvailable: representativeScreenshotAvailableBeforeAdaptiveGate,
      });
      const resolveStablePartialProofPacket = (observation: ConsentUiObservation) => {
        const documentUrl = safePageUrl(page, effectiveNavigationUrl);
        const documentIdentity = currentBrowserDocumentIdentity(page);
        const representativeScreenshotAvailable = screenshots.some((screenshot) =>
          screenshot.captureMethod !== "primary_placeholder" &&
          screenshot.captureMethod !== "fresh_context_placeholder" &&
          isSameBrowserDocumentOrExactUrl(
            screenshot.url,
            screenshot.documentIdentity,
            documentUrl,
            documentIdentity,
          )
        );
        return isStableConsentProofPacket({
          geometryArtifactWritten: consentGeometryDiagnosticWritten || pairedGeometryReady(observation),
          observation,
          representativeScreenshotAvailable,
        });
      };
      const runHighConfidenceAdaptiveRecapture = () => detectConsentUiWithAdaptiveCmpGates({
        auditHoldout: input.consentGateAuditHoldout,
        cmpRuntimeObservations,
        initialObservation: consentObservation,
        navigationStartedAtMs,
        settlePendingCmpInitialization: cmpInitialization ? deadline => cmpInitialization.waitForReady(deadline) : undefined,
        resolveStablePartialProofPacket,
        stablePartialProofPacket: stablePartialProofPacketBeforeAdaptiveGate,
        beforeInventory: revealDeferredDialog,
        onTenSecondGate: (
          earlyScreenshotCaptured &&
          (input.screenshotCaptureMode ?? "viewport_first") === "viewport_first"
        ) || (
          input.captureScope === "consent_proof" &&
          highConfidenceCmpRuntimeEvidence &&
          consentObservation.controls.length === 0 &&
          consentObservation.inventoryOutcome === "complete_empty"
        )
          ? async () => {
            const synchronizedEmptyProof = await captureSynchronizedEmptyCmpProof();
            if (synchronizedEmptyProof) {
              return synchronizedEmptyProof;
            }
            supplementalScreenshotAttempted = true;
            const supplementalCapture = await recordTiming(
              timingBreakdown,
              "supplemental full-page screenshot",
              "Bounded same-page full-page capture moved to the 10-second consent gate after baseline runtime evidence capture.",
              () => captureSupplementalFullPagePreConsentScreenshot(page, input, {
                timeoutMs: input.waitMode === "fast" ? 750 : 2_500,
              }),
            );
            if (supplementalCapture?.screenshot) {
              screenshots.unshift(supplementalCapture.screenshot);
              notifyScreenshotCaptured(input, supplementalCapture.screenshot);
              visualCapture = mergeVisualCaptureWithFullPageArtifact(
                visualCapture,
                supplementalCapture.visualCapture,
              );
            }
            if (supplementalCapture?.errorMessage) {
              screenshotErrors.push(supplementalCapture.errorMessage);
            }
            recordSupplementalViewportDiagnostic(timingBreakdown, supplementalCapture);
            const postCaptureObservation = await recordBoundedTiming(
              timingBreakdown,
              "consent UI supplemental screenshot recapture",
              "Structured consent-control read immediately after the 10-second supplemental full-page capture.",
              1_250,
              () => detectConsentUi(page, input.scanStartedAtMs, 750, {
                allowFullDocumentCmpControls: true,
                waitForControlsOnTextOnlySurface: true,
              }),
              () => consentObservation,
            );
            if (postCaptureObservation.controls.length === 0) {
              return postCaptureObservation;
            }
            // Reuse the existing single passive read while later semantic and
            // visual work runs; do not defer it until those channels finish.
            retainedConsentUiObservation=postCaptureObservation;
            startCmpBasicCapture();
            const postCaptureBasis = postCaptureObservation.basis.some((basis) =>
              basis.startsWith("inventory:full_document_")
            )
              ? "recapture:post_supplemental_screenshot_full_document_cmp_controls"
              : "recapture:post_supplemental_screenshot_first_layer_controls";
            return annotateConsentUiObservation(postCaptureObservation, postCaptureBasis);
          }
          : undefined,
        page,
        scanStartedAtMs: input.scanStartedAtMs,
        timingBreakdown,
        deadlineAtMs: input.captureScope === "consent_proof"
          ? Math.max(Date.now(), moduleDeadlineAtMs - 4_000)
          : moduleDeadlineAtMs,
      });
      const recapturedConsentObservation = highConfidenceCmpRuntimeEvidence
        ? await recordParentTiming(
          timingBreakdown,
          "page evidence: consent UI CMP recapture",
          "Navigation-relative adaptive CMP inventory from 4s through 24s at two-second checkpoints; 4s/6s partial states are shadow-only, with live partial exits beginning at 8s and a deterministic 18s audit holdout.",
          () => runHighConfidenceAdaptiveRecapture().catch(() => consentObservation),
        )
        : recaptureTimeoutMs >= 1_000
          ? await recordBoundedTiming(
            timingBreakdown,
            "page evidence: consent UI CMP recapture",
            "Short post-CMP first-layer control inventory when CMP evidence is retained but only settings/preferences controls are visible.",
            recaptureTimeoutMs,
            () => detectConsentUi(
              page,
              input.scanStartedAtMs,
              Math.min(weakCmpRecaptureWaitMs, recaptureTimeoutMs),
              {
                waitForActionableChoiceControls: true,
                waitForControlsOnTextOnlySurface: true,
              },
            ),
            () => consentObservation,
          )
          : (() => {
            recordInstantTiming(
              timingBreakdown,
              "page evidence: consent UI CMP recapture skipped",
              "Skipped post-CMP first-layer control recapture because the pre-consent module budget was exhausted.",
            );
            return consentObservation;
          })();
      const recaptureImprovedEvidence = isStrongerConsentUiObservation(
        recapturedConsentObservation,
        consentObservation,
      );
      if (recaptureImprovedEvidence) {
        const recaptureBasis = hasActionableConsentChoiceControl(recapturedConsentObservation)
          ? "recapture:post_cmp_first_layer_choice_controls"
          : "recapture:post_cmp_first_layer_controls";
        consentObservation = mergeConsentUiObservations(
          consentObservation,
          recapturedConsentObservation,
          recaptureBasis,
        );
        retainedConsentUiObservation=consentObservation;
        startCmpBasicCapture();
        if (
          hasActionableConsentChoiceControl(consentObservation) &&
          screenshotMode !== "never" &&
          remainingModuleBudgetMs() >= 1_500
        ) {
          await settleConsentProminence(consentObservation.acceptControlObserved && consentObservation.rejectControlObserved);
          const synchronizedScreenshotPath = input.artifactWriter.artifactPath(
            "screenshot-pre-consent-cmp-controls.png",
          );
          const synchronizedDocumentIdentityBeforeCapture = currentBrowserDocumentIdentity(page);
          const synchronizedFrameRevision = consentFrameRevision;
          const synchronizedFrames = page.frames();
          const synchronizedCapture = await recordTiming(
            timingBreakdown,
            "synchronized CMP control screenshot",
            "Viewport capture immediately after typed CMP controls were retained, preserving visual and structured evidence from the same DOM state.",
            () => capturePreConsentScreenshot(page, synchronizedScreenshotPath, {
              borrowedCdpSession: captureScope === "consent_proof" ? networkMetadataSession ?? undefined : undefined,
              captureMode: "viewport_first",
              screenshotErrors,
              timeoutMs: Math.min(1_500, remainingModuleBudgetMs()),
            }),
            visualCaptureTimingOutcome,
          );
          if (synchronizedCapture.status === "available") {
            const synchronizedScreenshot: ScreenshotArtifact = {
              artifactId: "screenshot_pre_consent_cmp_controls",
              capturedAtMs: elapsed(input.scanStartedAtMs),
              captureMethod: synchronizedCapture.captureMethod,
              path: synchronizedScreenshotPath,
              url: page.url(),
              documentIdentity: stableBrowserDocumentIdentity(synchronizedDocumentIdentityBeforeCapture, currentBrowserDocumentIdentity(page)),
              pagePhase: "network_idle",
              consentStateAtTime: "pre_consent",
            };
            screenshots.unshift(synchronizedScreenshot);
            notifyScreenshotCaptured(input, synchronizedScreenshot);
            const synchronizedVisualCapture = visualCaptureFromScreenshotSummary(
              synchronizedCapture,
              synchronizedScreenshotPath,
              synchronizedScreenshot.artifactId,
            );
            visualCapture = {
              ...synchronizedVisualCapture,
              artifactRefs: uniqueEvidenceRefs([
                ...synchronizedVisualCapture.artifactRefs,
                ...visualCapture.artifactRefs,
              ]),
              notes: unique([
                ...synchronizedVisualCapture.notes,
                ...visualCapture.notes,
                "Typed CMP controls and visual evidence were retained from the same pre-consent DOM state.",
              ]),
            };
            if (remainingModuleBudgetMs() >= 250) {
              const synchronizedObservation = await recordBoundedTiming(
                timingBreakdown,
                "synchronized CMP control inventory",
                "Immediate typed control inventory after the same-document CMP screenshot, within the existing capture allowance.",
                Math.min(750, remainingModuleBudgetMs()),
                () => readRapidFirstLayerConsentUiObservation(page, input.scanStartedAtMs, Math.min(750, remainingModuleBudgetMs())),
                () => ({ ...consentObservation, observedAtMs: elapsed(input.scanStartedAtMs), inventoryOutcome: "timed_out" as const, captureStatus: "incomplete" as const }),
              );
              consentObservation = mergeConsentUiObservations(
                consentObservation,
                synchronizedObservation,
                "recapture:synchronized_cmp_screenshot_controls",
              );
            }
            const synchronizedControlsRequireGeometryRefresh =
              !consentGeometryDiagnosticWritten ||
              consentObservation.basis.some((basis) =>
                basis === "geometry:hidden_cmp_markup_separated_from_visible_surface" ||
                basis === "geometry:no_visible_first_layer_controls"
              );
            if (synchronizedControlsRequireGeometryRefresh && remainingModuleBudgetMs() >= 750) {
              const synchronizedGeometryTimeoutMs = Math.min(
                1_250,
                Math.max(500, remainingModuleBudgetMs() - 150),
              );
              const synchronizedGeometry = await recordBoundedTiming<{
                access: Awaited<ReturnType<typeof collectConsentGeometryPageAccess>>;
                geometry: ConsentControlGeometryArtifact;
              } | null>(
                timingBreakdown,
                "synchronized CMP control geometry",
                "Typed geometry captured immediately against the same untouched DOM and screenshot as the newly retained CMP controls.",
                synchronizedGeometryTimeoutMs,
                async () => {
                  const geometry = await captureConsentControlGeometry(page, {
                    documentIdentity: currentBrowserDocumentIdentity(page),
                    screenshotArtifactRef: preferredPreConsentScreenshotRef([synchronizedScreenshot], { documentIdentity: currentBrowserDocumentIdentity(page), pageUrl: page.url() }),
                    timeoutMs: Math.max(250, synchronizedGeometryTimeoutMs - 150),
                  });
                  const access = await collectBoundConsentGeometryPageAccess(
                    page,
                    initialNavigationHttpStatus,
                    {
                      frameTextTimeoutMs: 100,
                      supplementalBodyText: consentObservation.textExcerpt,
                    },
                  );
                  return { access, geometry };
                },
                () => null,
              );
              const synchronizedGeometryComplete = Boolean(
                synchronizedGeometry &&
                synchronizedGeometry.access.status === "loaded" &&
                synchronizedGeometry.geometry.summary.confidence > 0 &&
                synchronizedGeometry.geometry.pageUrl !== "about:blank" &&
                synchronizedGeometry.geometry.viewport.width > 0 &&
                synchronizedGeometry.geometry.viewport.height > 0,
              );
              if (synchronizedGeometry && synchronizedGeometryComplete) {
                synchronizedGeometry.geometry = await measureVisualComparison(synchronizedGeometry.geometry, {
                  terminalPair: true, frameRevision: synchronizedFrameRevision,
                  framesStable: consentFrameRevision === synchronizedFrameRevision &&
                    page.frames().length === synchronizedFrames.length && synchronizedFrames.every(frame => page.frames().includes(frame)),
                });
                const synchronizedGeometryArtifactPath = await input.artifactWriter.writeJsonArtifact(
                  "ConsentControlGeometryEvidence.json",
                  {
                    ...synchronizedGeometry.geometry,
                    access: consentAccessForGeometry(synchronizedGeometry.access, synchronizedGeometry.geometry),
                    egress: buildConsentGeometryEgressDiagnostic(),
                    artifactOnly: true,
                    productionFindingIntegration: false,
                  },
                );
                consentGeometryArtifactRetained = true;
                latestRetainedConsentGeometry = synchronizedGeometry.geometry;
                latestRetainedConsentGeometryAccess = synchronizedGeometry.access;
                consentGeometryDiagnosticWritten = true;
                consentObservation = reconcileConsentUiObservationWithCompletedGeometry({
                  artifactPath: synchronizedGeometryArtifactPath,
                  current: consentObservation,
                  geometry: synchronizedGeometry.geometry,
                  geometryAccessLoaded: true,
                  pageUrl: safePageUrl(page, effectiveNavigationUrl),
                  scanStartedAtMs: input.scanStartedAtMs,
                  text: consentObservation.textExcerpt,
                });
              }
            }
          }
        }
        domText = await refreshDomText();
      } else {
        consentObservation = mergeConsentUiObservations(
          consentObservation,
          recapturedConsentObservation,
          "recapture:post_cmp_no_first_layer_choice_controls",
        );
      }
      retainedConsentUiObservation = consentObservation;
      startCmpBasicCapture();
    }
    if (
      captureConsentEvidence &&
      !highConfidenceCmpRuntimeEvidence &&
      !hasSufficientFirstLayerConsentControls(consentObservation)
    ) {
      const pageAgeMs = Math.max(0, Date.now() - navigationStartedAtMs);
      const lateConsentGateMs = Math.min(
        NO_EARLY_CMP_LATE_GATE_DEFAULT_MS,
        Math.max(3_000, input.lateConsentGateMs ?? NO_EARLY_CMP_LATE_GATE_DEFAULT_MS),
      );
      const waitToLateSurfaceGateMs = Math.max(0, lateConsentGateMs - pageAgeMs);
      const lateGateReadReserveMs = 500;
      const lateGateRemainingBudgetMs = remainingModuleBudgetMs();
      if (lateGateRemainingBudgetMs >= waitToLateSurfaceGateMs + lateGateReadReserveMs) {
        const lateGateCaptureBudgetMs = Math.min(
          waitToLateSurfaceGateMs + 1_250,
          lateGateRemainingBudgetMs,
        );
        const lateSurfaceObservation = await recordBoundedTiming(
          timingBreakdown,
          "page evidence: late consent surface gate",
          `Read-only navigation-relative inventory at the ${Math.round(lateConsentGateMs / 1_000)}-second gate for incomplete first-layer inventories without an early CMP runtime marker.`,
          lateGateCaptureBudgetMs,
          async () => {
            await page.waitForTimeout(waitToLateSurfaceGateMs).catch(() => undefined);
            return detectConsentUi(
              page,
              input.scanStartedAtMs,
              0,
              {
                allowFullDocumentCmpControls: true,
                waitForCompleteChoiceControls: true,
                waitForControlsOnTextOnlySurface: true,
              },
            );
          },
          () => consentObservation,
        );
        consentObservation = mergeConsentUiObservations(
          consentObservation,
          lateSurfaceObservation,
          `adaptive_gate_inventory:${Math.round(lateConsentGateMs / 1_000)}s_without_cmp_runtime`,
        );
        if (hasActionableConsentChoiceControl(consentObservation)) {
          domText = await refreshDomText();
        }
        retainedConsentUiObservation = consentObservation;
        startCmpBasicCapture();
      } else {
        recordInstantTiming(
          timingBreakdown,
          "page evidence: late consent surface gate skipped",
          `The ${Math.round(lateConsentGateMs / 1_000)}-second no-CMP gate was not reachable with a protected typed-inventory reserve; the incomplete first-layer inventory remains limited.`,
        );
      }
    }

    const shouldCaptureScreenshot = shouldCapturePreConsentScreenshot({
      cmpRuntimeObservations,
      consentObservation,
      screenshotMode,
    });
    if (shouldCaptureScreenshot && !earlyScreenshotCaptured) {
      const screenshotPath = input.artifactWriter.artifactPath("screenshot-pre-consent.png");
      const screenshotCapture = await recordTiming(
        timingBreakdown,
        "screenshot capture",
        "Full-page pre-consent screenshot with 1x1 fallback on failure.",
        () => capturePreConsentScreenshot(page, screenshotPath, {
          borrowedCdpSession: captureScope === "consent_proof" ? networkMetadataSession ?? undefined : undefined,
          captureMode: input.screenshotCaptureMode ?? "viewport_first",
          screenshotErrors,
          timeoutMs: input.screenshotTimeoutMs ?? 5_000,
        }),
        visualCaptureTimingOutcome,
      );
      const screenshot: ScreenshotArtifact = {
        artifactId: "screenshot_pre_consent",
        capturedAtMs: elapsed(input.scanStartedAtMs),
        captureMethod: screenshotCapture.captureMethod,
        path: screenshotPath,
        url: page.url(),
        documentIdentity: currentBrowserDocumentIdentity(page),
        pagePhase: "network_idle",
        consentStateAtTime: "pre_consent",
      };
      screenshots.push(screenshot);
      notifyScreenshotCaptured(input, screenshot);
      visualCapture = visualCaptureFromScreenshotSummary(screenshotCapture, screenshotPath);
    }
    if (shouldCaptureScreenshot) {
      // A late-rendering surface can appear in the short interval between the
      // last completed DOM inventory and the retained screenshot. Always run
      // the bounded canonical rapid inventory once against that exact live
      // page state when no controls are retained. This remains structured DOM
      // evidence; screenshot pixels never create or upgrade observations.
      if (
        consentObservation.controls.length === 0 &&
        (visualCapture.status === "available" || screenshots.length > 0)
      ) {
        const postScreenshotRapidObservation = await recordBoundedTiming(
          timingBreakdown,
          "rapid consent inventory after visual capture",
          "Immediate canonical rapid DOM inventory after the retained pre-consent frame, including surfaces that appeared after an earlier completed empty inventory.",
          fastWait ? 1_000 : 1_500,
          () => readRapidFirstLayerConsentUiObservation(
            page,
            input.scanStartedAtMs,
            fastWait ? 1_000 : 1_500,
            "retry",
          ),
          () => annotateConsentUiObservation(
            emptyConsentUiObservation(input.scanStartedAtMs, page.url()),
            "recapture:post_visual_rapid_inventory_incomplete",
          ),
        );
        if (isStrongerConsentUiObservation(postScreenshotRapidObservation, consentObservation)) {
          consentObservation = mergeConsentUiObservations(
            consentObservation,
            postScreenshotRapidObservation,
            "recapture:post_visual_rapid_typed_controls",
          );
          retainedConsentUiObservation = consentObservation;
          startCmpBasicCapture();
        } else if (isIncompleteConsentUiCapture(postScreenshotRapidObservation)) {
          consentObservation = annotateConsentUiObservation(
            consentObservation,
            "recapture:post_visual_rapid_inventory_incomplete",
          );
          retainedConsentUiObservation = consentObservation;
          startCmpBasicCapture();
        }
      }
      if (shouldRecaptureConsentUiAfterScreenshot(consentObservation, domText, {
        fastWait,
        visualCaptureAvailable: visualCapture.status === "available" || screenshots.length > 0,
      })) {
        const recaptureTimeoutMs = Math.min(fastWait ? 1_500 : 2_500, remainingModuleBudgetMs());
        const recapturedConsentObservation = await recordBoundedTiming(
          timingBreakdown,
          "consent UI control recapture",
          "Bounded post-screenshot recapture of first-layer consent controls without interaction.",
          recaptureTimeoutMs,
          () => detectConsentUi(
            page,
            input.scanStartedAtMs,
            Math.min(fastWait ? 1_500 : 2_500, recaptureTimeoutMs),
            { waitForControlsOnTextOnlySurface: true },
          ),
          () => consentObservation,
        );
        const recaptureResolution = reconcileConsentUiRecapture({
          current: consentObservation,
          candidate: recapturedConsentObservation,
          strongerBasis: "recapture:post_screenshot_first_layer_controls",
          completedWithoutControlsBasis: "recapture:post_screenshot_completed_without_first_layer_controls",
        });
        consentObservation = recaptureResolution.observation;
        retainedConsentUiObservation = consentObservation;
        startCmpBasicCapture();
        if (recaptureResolution.strongerEvidenceRetained) {
          domText = await refreshDomText();
        }
      }
    } else {
      visualCapture = {
        status: "unavailable",
        failureReason: "skipped_by_mode",
        artifactRefs: [],
        notes: ["Pre-consent screenshot was skipped by selective screenshot mode because no consent surface or CMP signal was observed."],
      };
      recordInstantTiming(
        timingBreakdown,
        "screenshot capture skipped",
        "Selective planned-DAG screenshot skipped because baseline did not observe likely consent UI or CMP evidence.",
      );
    }

    const structuredFirstLayerControlsConfirmed = consentObservation.layerInspected === "first_layer" &&
      consentObservation.controls.some((control) =>
        ["accept_all", "reject_all", "essential_only", "manage_preferences"].includes(control.actionType)
      );
    const supplementalCheckpointUrl = safePageUrl(page, effectiveNavigationUrl);
    const supplementalCheckpointDocumentIdentity = currentBrowserDocumentIdentity(page);
    const protectedSettledConsentProofAvailable = screenshots.some((screenshot) =>
      screenshot.artifactId === "screenshot_pre_consent_settled" &&
      screenshot.captureMethod !== "primary_placeholder" &&
      screenshot.captureMethod !== "fresh_context_placeholder" &&
      isSameBrowserDocumentOrExactUrl(
        screenshot.url,
        screenshot.documentIdentity,
        supplementalCheckpointUrl,
        supplementalCheckpointDocumentIdentity,
      )
    );
    const supplementalFullPageProofAlreadyComplete =
      structuredFirstLayerControlsConfirmed && protectedSettledConsentProofAvailable;

    if (
      captureConsentEvidence &&
      earlyScreenshotCaptured &&
      !supplementalScreenshotAttempted &&
      !supplementalFullPageProofAlreadyComplete &&
      (!structuredFirstLayerControlsConfirmed || consentGeometryDiagnosticWritten) &&
      (input.screenshotCaptureMode ?? "viewport_first") === "viewport_first" &&
      screenshots.some((screenshot) => screenshot.captureMethod === "primary_viewport_fallback") &&
      shouldCaptureSupplementalFullPageScreenshot({
        cmpRuntimeObservations,
        consentObservation,
        screenshotErrors,
        visualCapture,
      })
    ) {
      supplementalScreenshotAttempted = true;
      const supplementalCapture = await recordTiming(
        timingBreakdown,
        "supplemental full-page screenshot",
        input.waitMode === "fast"
          ? "Best-effort same-page full-page screenshot after runtime evidence capture, bounded to avoid scan latency."
          : "Same-page full-page screenshot after runtime evidence capture.",
        () => captureSupplementalFullPagePreConsentScreenshot(page, input, {
          timeoutMs: input.waitMode === "fast" ? 750 : 2_500,
        }),
      );
      if (supplementalCapture?.screenshot) {
        screenshots.unshift(supplementalCapture.screenshot);
        notifyScreenshotCaptured(input, supplementalCapture.screenshot);
        visualCapture = mergeVisualCaptureWithFullPageArtifact(visualCapture, supplementalCapture.visualCapture);
      }
      if (supplementalCapture?.errorMessage) {
        screenshotErrors.push(supplementalCapture.errorMessage);
      }
      recordSupplementalViewportDiagnostic(timingBreakdown, supplementalCapture);
      if (
        supplementalCapture?.screenshot &&
        shouldRecaptureConsentUiAfterSupplementalScreenshot(consentObservation, cmpRuntimeObservations)
      ) {
        const recapturedConsentObservation = await recordBoundedTiming(
          timingBreakdown,
          "consent UI supplemental screenshot recapture",
          "Final same-page structured consent-control read after supplemental full-page capture; does not infer controls from the screenshot.",
          1_250,
          () => detectConsentUi(
            page,
            input.scanStartedAtMs,
            750,
            {
              allowFullDocumentCmpControls: true,
              waitForControlsOnTextOnlySurface: true,
            },
          ),
          () => consentObservation,
        );
        const recapturedFullDocumentControls = recapturedConsentObservation.controls.length > 0 &&
          recapturedConsentObservation.basis.some((basis) => basis.startsWith("inventory:full_document_"));
        if (
          isStrongerConsentUiObservation(recapturedConsentObservation, consentObservation) ||
          recapturedFullDocumentControls
        ) {
          const recaptureBasis = recapturedConsentObservation.basis.some((basis) =>
            basis.startsWith("inventory:full_document_")
          )
            ? "recapture:post_supplemental_screenshot_full_document_cmp_controls"
            : "recapture:post_supplemental_screenshot_first_layer_controls";
          consentObservation = mergeConsentUiObservations(
            consentObservation,
            recapturedConsentObservation,
            recaptureBasis,
          );
          retainedConsentUiObservation = consentObservation;
          startCmpBasicCapture();
          domText = await refreshDomText();
        }
      }
    }
    if (supplementalFullPageProofAlreadyComplete) {
      recordInstantTiming(
        timingBreakdown,
        "supplemental full-page screenshot skipped",
        "Protected settled same-document viewport evidence is already paired with a completed typed first-layer control inventory; below-fold geometry can still request a bounded full-page capture later.",
      );
    }
    // Loader-only recognition must not consume its one read while the SDK is
    // still initializing. Reuse the already-required late visual/inventory work,
    // then overlap the same 350ms read with the remaining geometry/finalization.
    // There is no retry, extra settle, join or extension of the module deadline.
    cmpBasicLateInspectionComplete = true;
    startCmpBasicCapture();
    const completedGeometryNegativeWithOnlyRejectedNonSurfaceCandidates =
      consentObservation.controls.length === 0 &&
      consentObservation.inventoryOutcome === "complete_empty" &&
      consentObservation.captureDiagnostics?.completedChannels.includes("geometry") === true &&
      consentObservation.basis.some((basis) =>
        basis === "geometry:hidden_cmp_markup_separated_from_visible_surface" ||
        basis === "geometry:no_visible_consent_surface"
      ) &&
      hasOnlyRejectedNonSurfaceConsentCandidates(consentObservation);
    if (completedGeometryNegativeWithOnlyRejectedNonSurfaceCandidates) {
      consentObservation = annotateConsentUiObservation({
        ...consentObservation,
        captureStatus: "no_evidence",
        likelyPresent: false,
      }, "geometry:late_non_surface_candidates_did_not_override");
      retainedConsentUiObservation = consentObservation;
      startCmpBasicCapture();
    }
    const completedGeometryNegativeHasLaterSurfaceHint =
      consentGeometryDiagnosticWritten &&
      !hasCurrentPositiveConsentGeometry(latestRetainedConsentGeometry, page.url(), currentBrowserDocumentIdentity(page)?.token) &&
      consentObservation.likelyPresent &&
      consentObservation.basis.some((basis) =>
        basis === "geometry:hidden_cmp_markup_separated_from_visible_surface" ||
        basis === "geometry:no_visible_consent_surface"
      );
    const geometryBudgetCushionMs = completedGeometryNegativeHasLaterSurfaceHint
      ? input.waitMode === "fast" ? 1_500 : 2_500
      : input.internalBudgetMs <= 10_000
        ? structuredFirstLayerControlsConfirmed ? 1_000 : 2_500
        : input.waitMode === "fast" ? 8_000 : 10_000;
    if (
      captureConsentEvidence &&
      (!consentGeometryDiagnosticWritten || completedGeometryNegativeHasLaterSurfaceHint) &&
      remainingModuleBudgetMs() >= geometryBudgetCushionMs
    ) {
      await recordTiming(
        timingBreakdown,
        completedGeometryNegativeHasLaterSurfaceHint
          ? "consent control geometry revalidation"
          : "consent control geometry diagnostic",
        completedGeometryNegativeHasLaterSurfaceHint
          ? "Revalidate an earlier negative geometry packet after later surface evidence or visible controls; the newer same-session geometry remains authoritative."
          : "Artifact-only bounded consent-control geometry diagnostic after normal pre-consent screenshot and structured inventory capture.",
        async () => {
        if (
          input.captureScope === "consent_proof" &&
          screenshotMode !== "never" &&
          !preferredPreConsentScreenshotRef(screenshots) &&
          remainingModuleBudgetMs() >= 900
        ) {
          const representativeScreenshot = await recordTiming(
            timingBreakdown,
            "consent geometry representative screenshot",
            "Bounded same-session viewport evidence retained before typed geometry; pixels are not used to classify controls.",
            () => captureConsentGeometryProofScreenshot(page, input, {
              screenshotErrors,
              timeoutMs: Math.min(450, Math.max(1, remainingModuleBudgetMs())),
            }),
          );
          if (representativeScreenshot) {
            screenshots.unshift(representativeScreenshot);
            notifyScreenshotCaptured(input, representativeScreenshot);
            const representativeVisualCapture = visualCaptureFromScreenshotSummary(
              {
                status: "available",
                captureMethod: representativeScreenshot.captureMethod,
                artifactRefs: [],
                notes: ["Representative pre-consent viewport retained immediately before typed geometry."],
              },
              representativeScreenshot.path,
              representativeScreenshot.artifactId,
            );
            visualCapture = {
              ...representativeVisualCapture,
              artifactRefs: uniqueEvidenceRefs([
                ...representativeVisualCapture.artifactRefs,
                ...visualCapture.artifactRefs,
              ]),
              notes: unique([
                ...representativeVisualCapture.notes,
                ...visualCapture.notes,
              ]),
            };
          }
        }
        await settleConsentProminence(Boolean(
          (consentObservation.acceptControlObserved && consentObservation.rejectControlObserved) ||
          (pairedConsentGeometryProof?.geometry.summary.firstLayerAccept && pairedConsentGeometryProof?.geometry.summary.firstLayerReject)));
        const access = await recordTiming(
          timingBreakdown,
          "consent geometry page access",
          "Collect bounded frame and document access diagnostics before typed geometry capture.",
          () => collectBoundConsentGeometryPageAccess(page, initialNavigationHttpStatus, {
            frameTextTimeoutMs: input.waitMode === "fast" ? 250 : 500,
            supplementalBodyText: domText,
          }),
        );
        // Access diagnostics may observe new unrelated frames before geometry
        // starts. Anchor stability to the actual geometry/pixel pair, not to
        // that earlier diagnostic read. Changes during capture still fail closed.
        const geometryCaptureFrameRevision = consentFrameRevision;
        const geometryCaptureFrames = page.frames();
        let geometryVisualFrameRevision: number | undefined;
        let geometryVisualProofPath: string | undefined;
        // Move the existing proof capture before geometry when typed A/R
        // controls already justify it. This starts safety review earlier and
        // pairs the next actual main-frame read with fresh pixels, rather than
        // binding an old geometry packet to a later slow screenshot.
        if (input.captureScope === "consent_proof" && screenshotMode !== "never" &&
            consentObservation.acceptControlObserved && consentObservation.rejectControlObserved &&
            !screenshots.some(screenshot => screenshot.artifactId === "screenshot_pre_consent_geometry_proof")) {
          const proof = await recordTiming(timingBreakdown, "consent geometry proof screenshot",
            "Existing same-session proof screenshot scheduled immediately before geometry so review and child-frame work can overlap.",
            () => captureConsentGeometryProofScreenshot(page, input, {screenshotErrors,
              timeoutMs: input.waitMode === "fast" ? 4_000 : 5_000}));
          if (proof) { geometryVisualFrameRevision = geometryCaptureFrameRevision; geometryVisualProofPath = proof.path; screenshots.unshift(proof); notifyScreenshotCaptured(input, proof); }
        }
        const geometryScreenshotRef = preferredPreConsentScreenshotRef(screenshots, {documentIdentity: currentBrowserDocumentIdentity(page), pageUrl: page.url()});
        let geometry = await recordTiming(
          timingBreakdown,
          "consent geometry DOM capture",
          "Capture typed first-layer control geometry from the untouched browser document.",
          () => captureConsentControlGeometry(page, {
            visualFrameRevisionBeforeImage: geometryScreenshotRef === geometryVisualProofPath ? geometryVisualFrameRevision : undefined,
            readFrameRevision: () => consentFrameRevision,
            documentIdentity: currentBrowserDocumentIdentity(page),
            screenshotArtifactRef: geometryScreenshotRef,
            timeoutMs: input.waitMode === "fast" ? 3_000 : 5_000,
          }),
        );
        const geometryCaptureUnavailable = geometry.summary.confidence === 0 ||
          geometry.viewport.width <= 0 ||
          geometry.viewport.height <= 0 ||
          geometry.pageUrl === "about:blank";
        if (geometryCaptureUnavailable) {
          consentObservation = annotateConsentUiObservation(
            consentObservation,
            "geometry_capture_unavailable",
          );
          retainedConsentUiObservation = consentObservation;
          startCmpBasicCapture();
        }
        if (
          !supplementalScreenshotAttempted &&
          (input.screenshotCaptureMode ?? "viewport_first") === "viewport_first" &&
          hasBelowFoldFirstLayerGeometryControls(geometry)
        ) {
          supplementalScreenshotAttempted = true;
          const belowFoldCapture = await recordTiming(
            timingBreakdown,
            "supplemental full-page screenshot below-fold geometry",
            "Bounded full-page capture retained because geometry found a below-fold first-layer consent candidate.",
            () => captureSupplementalFullPagePreConsentScreenshot(page, input, {
              timeoutMs: input.waitMode === "fast" ? 750 : 2_500,
            }),
          );
          if (belowFoldCapture?.screenshot) {
            screenshots.unshift(belowFoldCapture.screenshot);
            notifyScreenshotCaptured(input, belowFoldCapture.screenshot);
            visualCapture = mergeVisualCaptureWithFullPageArtifact(
              visualCapture,
              belowFoldCapture.visualCapture,
            );
          }
          if (belowFoldCapture?.errorMessage) {
            screenshotErrors.push(belowFoldCapture.errorMessage);
          }
          recordSupplementalViewportDiagnostic(timingBreakdown, belowFoldCapture);
        }
        if (
          hasBelowFoldFirstLayerGeometryControls(geometry) ||
          hasInternallyClippedFirstLayerGeometryControls(geometry)
        ) {
          const recapturedGeometry = await recaptureConsentGeometryAfterBoundedScroll(page, geometry, {
            screenshotArtifactRef: preferredPreConsentScreenshotRef(screenshots, { documentIdentity: currentBrowserDocumentIdentity(page), pageUrl: page.url() }),
          });
          if (recapturedGeometry && confirmedFirstLayerGeometryControlCount(recapturedGeometry) > confirmedFirstLayerGeometryControlCount(geometry)) {
            recapturedGeometry.summary.limitations = [
              hasInternallyClippedFirstLayerGeometryControls(geometry)
                ? "recapture:bounded_internal_scroll_to_first_layer_controls"
                : "recapture:bounded_scroll_to_below_fold_first_layer_controls",
              ...recapturedGeometry.summary.limitations,
            ].slice(0, 12);
            geometry = recapturedGeometry;
          }
        }
        const geometryProofScreenshot = hasConfirmedFirstLayerGeometryControls(geometry) &&
            !screenshots.some((screenshot) => screenshot.artifactId === "screenshot_pre_consent_geometry_proof")
          ? await recordTiming(
            timingBreakdown,
            "consent geometry proof screenshot",
            "Retain the representative same-session viewport bound to confirmed typed first-layer geometry.",
            () => captureConsentGeometryProofScreenshot(page, input, {
              screenshotErrors,
              // This remains a two-method screenshot attempt. Bound the two
              // methods by one small shared budget so a slow CDP capture cannot
              // be followed by another full timeout while the earlier
              // representative screenshot remains retained.
              timeoutMs: input.waitMode === "fast" ? 4_000 : 5_000,
            }),
          )
          : null;
        if (geometryProofScreenshot) {
          screenshots.unshift(geometryProofScreenshot);
          notifyScreenshotCaptured(input, geometryProofScreenshot);
          bindConsentGeometryScreenshot(geometry, geometryProofScreenshot);
        }
        geometry = await measureVisualComparison(geometry, {
          frameRevision: geometryCaptureFrameRevision,
          framesStable: access.status === "loaded" && consentFrameRevision === geometryCaptureFrameRevision &&
            page.frames().length === geometryCaptureFrames.length && geometryCaptureFrames.every(frame => page.frames().includes(frame)),
        });
        const geometryArtifactPath = await input.artifactWriter.writeJsonArtifact("ConsentControlGeometryEvidence.json", {
          ...geometry,
          access: consentAccessForGeometry(access, geometry),
          egress: buildConsentGeometryEgressDiagnostic(),
          artifactOnly: true,
          productionFindingIntegration: false,
        });
        consentGeometryArtifactRetained = true;
        latestRetainedConsentGeometry = geometry;
        latestRetainedConsentGeometryAccess = access;
        consentGeometryDiagnosticWritten = true;
        consentObservation = reconcileConsentUiObservationWithCompletedGeometry({
          artifactPath: geometryArtifactPath,
          current: consentObservation,
          geometry,
          geometryAccessLoaded: access.status === "loaded",
          pageUrl: safePageUrl(page, effectiveNavigationUrl),
          scanStartedAtMs: input.scanStartedAtMs,
          text: domText,
        });
        if (completedGeometryNegativeHasLaterSurfaceHint) {
          consentObservation = annotateConsentUiObservation(
            consentObservation,
            "geometry:revalidated_after_late_surface_hint",
          );
        }
        retainedConsentUiObservation = consentObservation;
        startCmpBasicCapture();
        if (
          geometry.pageUrl !== "about:blank" &&
          geometry.viewport.width > 0 &&
          geometry.viewport.height > 0 &&
          geometry.candidates.length > 0 &&
          geometry.summary.confidence > 0
        ) {
          // Geometry can corroborate an AX or DOM classification without
          // producing a stronger observation of its own. Retain that channel
          // explicitly so the evidence contract does not lose the proof when
          // the primary observation wins the merge.
          consentObservation = annotateConsentUiObservation(
            consentObservation,
            "geometry:captured",
          );
          retainedConsentUiObservation = consentObservation;
          startCmpBasicCapture();
        }
        },
      ).catch((error: unknown) => {
        runtimeErrors.push(`Consent-control geometry diagnostic failed: ${errorMessageFromUnknown(error)}`);
      });
    } else if (!consentGeometryDiagnosticWritten) {
      recordInstantTiming(
        timingBreakdown,
        "consent control geometry diagnostic skipped",
        "Skipped artifact-only consent-control geometry diagnostic because the pre-consent module budget was exhausted.",
      );
    }

    const finalDocumentUrl = safePageUrl(page, effectiveNavigationUrl);
    const finalDocumentIdentity = currentBrowserDocumentIdentity(page);
    const representativeScreenshotAvailable = screenshots.some((screenshot) =>
      screenshot.captureMethod !== "primary_placeholder" &&
      screenshot.captureMethod !== "fresh_context_placeholder" &&
      isSameBrowserDocumentOrExactUrl(
        screenshot.url,
        screenshot.documentIdentity,
        finalDocumentUrl,
        finalDocumentIdentity,
      )
    );
    const previousStableConsentProofPacket = isStableConsentProofPacket({
      geometryArtifactWritten: consentGeometryDiagnosticWritten,
      observation: consentObservation,
      representativeScreenshotAvailable,
    });
    const freshnessCheckedObservation = finalizeConsentGeometryCoverage(consentObservation);
    let stableConsentProofPacket = isStableConsentProofPacket({
      geometryArtifactWritten: consentGeometryDiagnosticWritten,
      observation: freshnessCheckedObservation,
      representativeScreenshotAvailable,
    });
    // Eligible stale/limited geometry gets the one geometry-only path instead
    // of legacy settle/inventory/screenshot recovery. Already attempted packet
    // recovery is never retried here. Preserve ownership of older stale proof
    // even if it cannot meet the optional read's prerequisites.
    const refreshEligibility = input.captureScope === "consent_proof"
      ? evaluateFinalConsentGeometryEligibility({observation: consentObservation,
        geometry: consentGeometryArtifactRetained ? latestRetainedConsentGeometry : undefined,
        scanStartedAtMs: input.scanStartedAtMs})
      : undefined;
    const finalGeometryRefreshOwnsPacket = (previousStableConsentProofPacket && !stableConsentProofPacket &&
      freshnessCheckedObservation !== consentObservation) || (refreshEligibility !== undefined && "reason" in refreshEligibility);
    consentRefreshDiagnostic = {observationId: consentObservation.observationId,
      inventoryObservedAtMs: consentObservation.observedAtMs,
      documentToken: consentObservation.documentIdentity?.token ?? null,
      outcome: "skipped", skipReason: "not_refresh_candidate", attempted: false, elapsedMs: 0};
    if (!finalGeometryRefreshOwnsPacket && refreshEligibility && "blocker" in refreshEligibility) {
      consentRefreshDiagnostic.eligibilityBlocker = refreshEligibility.blocker;
    }
    if (finalGeometryRefreshOwnsPacket) {
      const existingInventory = consentObservation;
      const screenshot = screenshots.find(image => image.captureMethod !== undefined &&
        ["primary_full_page", "primary_viewport_fallback"].includes(image.captureMethod) &&
        image.consentStateAtTime === "pre_consent" && image.retentionStatus !== "withheld" && image.displayStatus !== "withheld" &&
        sameDocumentCaptureBinding({url: image.url, documentIdentity: image.documentIdentity},
          {url: finalDocumentUrl, documentIdentity: finalDocumentIdentity}));
      const readState = () => ({url: page.url(), documentIdentity: currentBrowserDocumentIdentity(page),
        frameRevision: consentFrameRevision, frames: page.frames()});
      consentObservation = freshnessCheckedObservation;
      retainedConsentUiObservation = consentObservation;
      const existingAccess = classifyConsentGeometryAccess({pageUrl: finalDocumentUrl,
        httpStatus: initialNavigationHttpStatus, bodyText: existingInventory.textExcerpt});
      const refreshMissingAccess = canRefreshIncompleteFrameAccess(latestRetainedConsentGeometryAccess, latestRetainedConsentGeometry);
      let refreshedAccess: ConsentGeometryAccessDiagnostic | undefined;
      if (input.captureScope === "consent_proof" && screenshotMode !== "never" &&
          existingAccess.status === "loaded" && (latestRetainedConsentGeometryAccess?.status === "loaded" || refreshMissingAccess) && !isTerminalVisualErrorShellText(domText || existingInventory.textExcerpt || "")) {
        const refresh = createFinalConsentGeometryRefresh({scanStartedAtMs: input.scanStartedAtMs,
          moduleDeadlineAtMs, signal: effectiveSignal, readState,
          allowLimitedPositiveRefresh: input.localOverflowConsentGeometryRefresh === true,
          waitForDocumentComplete: timeout => page.waitForLoadState("load", {timeout}),
          capture: options => captureConsentControlGeometry(page, {...options,
            avoidOverlappingFrameReads: true, readFrameRevision: () => consentFrameRevision}),
          readFreshAccess: refreshMissingAccess ? timeoutMs => collectBoundConsentGeometryPageAccess(page, initialNavigationHttpStatus,
            {frameTextTimeoutMs: Math.min(500, timeoutMs)}) : undefined,
          prepare: (geometry, freshAccess) => {
            refreshedAccess = freshAccess;
            return prepareFinalConsentGeometryArtifact(
              input.artifactWriter.artifactPath("ConsentControlGeometryEvidence.json"), geometry,
              {access: consentAccessForGeometry(freshAccess ?? latestRetainedConsentGeometryAccess!, geometry),
                ...(freshAccess ? {accessSource: "fresh_same_loader_geometry_access" as const} : {}),
                egress: buildConsentGeometryEgressDiagnostic(), domObservedAtMs: existingInventory.observedAtMs,
                previousGeometryCapturedAt: latestRetainedConsentGeometry!.capturedAt});
          },
        });
        const refreshed = await refresh({observation: existingInventory,
          geometry: consentGeometryArtifactRetained ? latestRetainedConsentGeometry : undefined, screenshot});
        consentRefreshDiagnostic = {...consentRefreshDiagnostic, outcome: refreshed.outcome,
          skipReason: null, eligibilityBlocker: refreshed.eligibilityBlocker, attempted: refreshed.attempted, elapsedMs: refreshed.elapsedMs};
        timingBreakdown.push({label: "final consent geometry refresh", durationMs: refreshed.elapsedMs,
          outcome: refreshed.outcome === "retained" || refreshed.outcome === "no_positive_control"
            ? "completed" : refreshed.outcome === "timed_out" ? "timed_out" : refreshed.attempted ? "failed" : "skipped",
          detail: `${refreshed.policyVersion}; outcome=${refreshed.outcome}; attempted=${refreshed.attempted}; ${refreshMissingAccess ? "fresh document access and geometry" : "geometry only, with a bounded load wait for exact CookieScript controls"}`});
        if (refreshed.geometry && refreshed.artifactPath) {
          latestRetainedConsentGeometry = refreshed.geometry;
          if (refreshedAccess) latestRetainedConsentGeometryAccess = refreshedAccess;
          // Limited geometry is retained for canonical positive assessment only.
          // Leave the reconciled DOM inventory and incomplete coverage intact.
          if (!refreshed.limitedPositiveOnly) {
            consentObservation = finalizeBoundedSameSessionConsentPacket({artifactPath: refreshed.artifactPath,
              current: existingInventory, recoveryInventory: existingInventory, geometry: refreshed.geometry,
              pageUrl: finalDocumentUrl, scanStartedAtMs: input.scanStartedAtMs});
            // This observation is the direct result of the verified refresh.
            consentRefreshDiagnostic.observationId = consentObservation.observationId;
            consentRefreshDiagnostic.inventoryObservedAtMs = consentObservation.observedAtMs;
          }
          retainedConsentUiObservation = consentObservation;
        }
      } else {
        consentRefreshDiagnostic.skipReason = input.captureScope !== "consent_proof" ? "capture_scope" :
          screenshotMode === "never" ? "screenshots_disabled" : existingAccess.status !== "loaded" ? "current_access_limited" :
          latestRetainedConsentGeometryAccess?.status !== "loaded" ? "prior_access_limited" : "terminal_error_shell";
      }
      stableConsentProofPacket = isStableConsentProofPacket({geometryArtifactWritten: consentGeometryDiagnosticWritten,
        observation: finalizeConsentGeometryCoverage(consentObservation), representativeScreenshotAvailable});
    }
    if (stableConsentProofPacket) {
      recordInstantTiming(
        timingBreakdown,
        "consent proof stability gate",
        "Typed inventory, same-session representative screenshot, and verified geometry are complete; no recovery settle is required.",
      );
    }
    const boundedSameSessionPacketRecoveryEligible =
      !finalGeometryRefreshOwnsPacket && !stableConsentProofPacket &&
      input.captureScope === "consent_proof" &&
      screenshotMode !== "never" &&
      strictConsentDocumentIdentity(finalDocumentUrl) !== null &&
      !isTerminalVisualErrorShellText(domText || consentObservation.textExcerpt || "") &&
      remainingModuleBudgetMs() >= 2_000 &&
      shouldRunBoundedSameSessionConsentPacketRecovery({
        observation: consentObservation,
        representativeScreenshotAvailable,
      });
    if (boundedSameSessionPacketRecoveryEligible) {
      const boundedRecoveryStartedAtMs = Date.now();
      let boundedRecoveryOutcome: NonNullable<ConsentUiObservation["boundedSameSessionRecoveryOutcome"]> =
        "screenshot_failed";
      await recordTiming(
        timingBreakdown,
        "bounded same-session consent packet settle",
        "One final passive settle window for an incomplete consent-proof packet; no consent control is clicked.",
        () => page.waitForTimeout(Math.min(300, remainingModuleBudgetMs())).catch(() => undefined),
      );

      const recoveryDocumentBinding = { url: page.url(), documentIdentity: currentBrowserDocumentIdentity(page) };
      const recoveryDocumentUnchanged = sameDocumentCaptureBinding(
        { url: finalDocumentUrl, documentIdentity: finalDocumentIdentity }, recoveryDocumentBinding,
      );
      let reusableRecoveryScreenshot: ScreenshotArtifact | undefined;
      if (!recoveryDocumentUnchanged) {
        boundedRecoveryOutcome = "inventory_incomplete";
        recordInstantTiming(timingBreakdown, "bounded same-session consent packet document changed",
          "Document changed during the existing settle; retain limited evidence without a replacement capture or retry.");
      } else {
        const recoveryScreenshotPath = input.artifactWriter.artifactPath(
          "screenshot-pre-consent-packet-recovery.png",
        );
        reusableRecoveryScreenshot = screenshots.find((screenshot) =>
          screenshot.captureMethod !== "primary_placeholder" &&
          screenshot.captureMethod !== "fresh_context_placeholder" &&
          isSameBrowserDocumentOrExactUrl(
            screenshot.url,
            screenshot.documentIdentity,
            finalDocumentUrl,
            finalDocumentIdentity,
          )
        );
        const recoveryDocumentIdentityBeforeCapture = reusableRecoveryScreenshot?.documentIdentity ??
          currentBrowserDocumentIdentity(page);
        const recoveryScreenshotCapture: VisualCaptureSummary = reusableRecoveryScreenshot
          ? {
              status: "available",
              captureMethod: reusableRecoveryScreenshot.captureMethod,
              artifactRefs: [],
              notes: [
                "The retained same-session, same-document representative screenshot was reused for bounded inventory/geometry recovery.",
              ],
            }
          : await recordTiming(
              timingBreakdown,
              "bounded same-session consent packet screenshot",
              "Representative viewport retained immediately before the final typed inventory and geometry retry on the untouched document.",
              () => capturePreConsentScreenshot(page, recoveryScreenshotPath, {
                borrowedCdpSession: captureScope === "consent_proof" ? networkMetadataSession ?? undefined : undefined,
                captureMode: "viewport_first",
                fallbackMode: "bounded_viewport",
                screenshotErrors,
                timeoutMs: Math.min(700, remainingModuleBudgetMs()),
              }),
              visualCaptureTimingOutcome,
            );
        if (recoveryScreenshotCapture.status === "available") {
          boundedRecoveryOutcome = "inventory_incomplete";
          const recoveryScreenshotUrl = reusableRecoveryScreenshot?.url ?? page.url();
          const recoveryScreenshotDocumentIdentity = reusableRecoveryScreenshot?.documentIdentity ??
            stableBrowserDocumentIdentity(
              recoveryDocumentIdentityBeforeCapture,
              currentBrowserDocumentIdentity(page),
            );
          const recoveryScreenshot: ScreenshotArtifact = reusableRecoveryScreenshot ?? {
            artifactId: "screenshot_pre_consent_packet_recovery",
            capturedAtMs: elapsed(input.scanStartedAtMs),
            captureMethod: recoveryScreenshotCapture.captureMethod,
            path: recoveryScreenshotPath,
            url: recoveryScreenshotUrl,
            documentIdentity: recoveryScreenshotDocumentIdentity,
            pagePhase: "network_idle",
            consentStateAtTime: "pre_consent",
          };
          if (!reusableRecoveryScreenshot) {
            screenshots.unshift(recoveryScreenshot);
            notifyScreenshotCaptured(input, recoveryScreenshot);
          } else {
            recordInstantTiming(
              timingBreakdown,
              "bounded same-session consent packet screenshot reused",
              "A retained representative screenshot already matched the current browser document; no duplicate capture was attempted.",
            );
          }
          const recoveryVisualCapture = visualCaptureFromScreenshotSummary(
            recoveryScreenshotCapture,
            recoveryScreenshot.path,
            recoveryScreenshot.artifactId,
          );
          visualCapture = {
            ...recoveryVisualCapture,
            artifactRefs: uniqueEvidenceRefs([
              ...recoveryVisualCapture.artifactRefs,
              ...visualCapture.artifactRefs,
            ]),
            notes: unique([
              ...recoveryVisualCapture.notes,
              ...visualCapture.notes,
              "A bounded final same-session screenshot, typed inventory, and geometry packet was attempted without interacting with consent controls.",
            ]),
          };

          const reusableTypedInventory = !isIncompleteConsentUiCapture(consentObservation) &&
            (consentObservation.captureDiagnostics?.completedChannels ?? []).some((channel) =>
              channel === "dom_inventory" || channel === "accessibility_tree"
            ) &&
            isSameBrowserDocumentOrExactUrl(
              recoveryScreenshotUrl,
              recoveryScreenshotDocumentIdentity,
              consentObservation.documentUrl ?? page.url(),
              consentObservation.documentIdentity,
            )
            ? consentObservation
            : null;
          const recoveryInventoryTimeoutMs = Math.min(900, remainingModuleBudgetMs());
          const recoveryInventory = reusableTypedInventory ?? await recordBoundedTiming(
            timingBreakdown,
            "bounded same-session consent packet inventory",
            "Final canonical DOM inventory paired to the recovery screenshot; incomplete reads remain fail-closed.",
            recoveryInventoryTimeoutMs,
            () => readRapidFirstLayerConsentUiObservation(
              page,
              input.scanStartedAtMs,
              recoveryInventoryTimeoutMs,
              "retry",
            ),
            () => annotateConsentUiObservation(
              emptyConsentUiObservation(input.scanStartedAtMs, page.url()),
              "recovery:bounded_same_session_inventory_incomplete",
            ),
          );
          if (reusableTypedInventory) {
            recordInstantTiming(
              timingBreakdown,
              "bounded same-session consent packet inventory reused",
              "The completed typed inventory remained bound to the retained same-document screenshot; recovery proceeded directly to geometry.",
            );
          }
          const recoveryTypedInventoryComplete =
            !isIncompleteConsentUiCapture(recoveryInventory) &&
            (recoveryInventory.captureDiagnostics?.completedChannels ?? []).some((channel) =>
              channel === "dom_inventory" || channel === "accessibility_tree"
            ) &&
            isSameBrowserDocumentOrExactUrl(
              recoveryScreenshotUrl,
              recoveryScreenshotDocumentIdentity,
              recoveryInventory.documentUrl ?? page.url(),
              recoveryInventory.documentIdentity,
            );
          if (recoveryTypedInventoryComplete && remainingModuleBudgetMs() >= 700) {
            boundedRecoveryOutcome = "geometry_incomplete";
            const recoveryGeometryTimeoutMs = Math.min(1_100, remainingModuleBudgetMs());
            const recoveryFrameRevision = consentFrameRevision;
            const recoveryFrames = page.frames();
            const recoveryGeometry = await recordBoundedTiming<{
              access: Awaited<ReturnType<typeof collectConsentGeometryPageAccess>>;
              geometry: ConsentControlGeometryArtifact;
            } | null>(
              timingBreakdown,
              "bounded same-session consent packet geometry",
              "Typed geometry and page-access proof captured immediately after the paired final inventory.",
              recoveryGeometryTimeoutMs,
              async () => {
                const geometry = await captureConsentControlGeometry(page, {
                  documentIdentity: currentBrowserDocumentIdentity(page),
                  screenshotArtifactRef: preferredPreConsentScreenshotRef([recoveryScreenshot], { documentIdentity: currentBrowserDocumentIdentity(page), pageUrl: page.url() }),
                  timeoutMs: Math.max(250, recoveryGeometryTimeoutMs - 150),
                });
                const access = await collectBoundConsentGeometryPageAccess(page, initialNavigationHttpStatus, {
                  frameTextTimeoutMs: 100,
                  supplementalBodyText: recoveryInventory.textExcerpt,
                });
                return { access, geometry };
              },
              () => null,
            );
            const recoveryGeometryComplete = Boolean(
              recoveryGeometry &&
              recoveryGeometry.access.status === "loaded" &&
              recoveryGeometry.geometry.summary.confidence > 0 &&
              recoveryGeometry.geometry.viewport.width > 0 &&
              recoveryGeometry.geometry.viewport.height > 0 &&
              isSameConsentPacketDocument({
                screenshotUrl: recoveryScreenshotUrl,
                screenshotDocumentIdentity: recoveryScreenshotDocumentIdentity,
                inventoryDocumentUrl: recoveryInventory.documentUrl,
                inventoryDocumentIdentity: recoveryInventory.documentIdentity,
                geometryPageUrl: recoveryGeometry.geometry.pageUrl,
                geometryDocumentIdentity: recoveryGeometry.geometry.documentIdentity,
                currentPageUrl: safePageUrl(page, effectiveNavigationUrl),
                currentDocumentIdentity: currentBrowserDocumentIdentity(page),
              }),
            );
            if (recoveryGeometry && recoveryGeometryComplete) {
              recoveryGeometry.geometry = await measureVisualComparison(recoveryGeometry.geometry, {
                terminalPair: true, frameRevision: recoveryFrameRevision,
                framesStable: consentFrameRevision === recoveryFrameRevision &&
                  page.frames().length === recoveryFrames.length && recoveryFrames.every(frame => page.frames().includes(frame)),
              });
              const recoveryGeometryArtifactPath = await input.artifactWriter.writeJsonArtifact(
                "ConsentControlGeometryEvidence.json",
                {
                  ...recoveryGeometry.geometry,
                  access: consentAccessForGeometry(recoveryGeometry.access, recoveryGeometry.geometry),
                  egress: buildConsentGeometryEgressDiagnostic(),
                  artifactOnly: true,
                  productionFindingIntegration: false,
                },
              );
              consentGeometryArtifactRetained = true;
              latestRetainedConsentGeometry = recoveryGeometry.geometry;
              latestRetainedConsentGeometryAccess = recoveryGeometry.access;
              consentGeometryDiagnosticWritten = true;
              consentObservation = finalizeBoundedSameSessionConsentPacket({
                artifactPath: recoveryGeometryArtifactPath,
                current: consentObservation,
                geometry: recoveryGeometry.geometry,
                pageUrl: recoveryScreenshotUrl,
                recoveryInventory,
                scanStartedAtMs: input.scanStartedAtMs,
              });
              boundedRecoveryOutcome = consentObservation.boundedSameSessionRecoveryOutcome ??
                "geometry_incomplete";
              retainedConsentUiObservation = consentObservation;
              startCmpBasicCapture();
            }
          } else if (recoveryTypedInventoryComplete) {
            boundedRecoveryOutcome = "geometry_budget_unavailable";
          }
        }
      }
      if (boundedRecoveryOutcome !== "completed") {
        consentObservation = {
          ...annotateConsentUiObservation(
            consentObservation,
            `recovery:bounded_same_session_consent_packet_${boundedRecoveryOutcome}`,
          ),
          boundedSameSessionRecoveryOutcome: boundedRecoveryOutcome,
        };
        retainedConsentUiObservation = consentObservation;
        startCmpBasicCapture();
      }
      timingBreakdown.push({
        label: "bounded same-session consent packet recovery total",
        detail: [
          `outcome=${boundedRecoveryOutcome}`,
          `representativeScreenshotReused=${Boolean(reusableRecoveryScreenshot)}`,
          `remainingModuleBudgetMs=${remainingModuleBudgetMs()}`,
        ].join("; "),
        durationMs: Date.now() - boundedRecoveryStartedAtMs,
        outcome: boundedRecoveryOutcome === "completed" ? "completed" : "failed",
      });
    }

    // A fast initial screenshot can legitimately precede a late-rendering CMP.
    // Capture a synchronized frame only while the canonical proof packet is
    // incomplete. A stable packet already binds a representative same-session
    // screenshot to typed inventory and verified geometry, so another capture
    // would add latency without adding evidence.
    if (
      captureConsentEvidence &&
      screenshotMode !== "never" &&
      !finalGeometryRefreshOwnsPacket && !stableConsentProofPacket &&
      consentObservation.layerInspected === "first_layer" &&
      consentObservation.controls.length > 0 &&
      !screenshots.some((screenshot) => screenshot.artifactId === "screenshot_pre_consent_cmp_controls") &&
      remainingModuleBudgetMs() >= 1_000
    ) {
      const synchronizedScreenshotPath = input.artifactWriter.artifactPath(
        "screenshot-pre-consent-cmp-controls.png",
      );
      const synchronizedDocumentIdentityBeforeCapture = currentBrowserDocumentIdentity(page);
      const synchronizedCapture = await recordTiming(
        timingBreakdown,
        "late consent control screenshot",
        "Bounded viewport capture synchronized to the retained first-layer consent controls after late CMP rendering.",
        () => capturePreConsentScreenshot(page, synchronizedScreenshotPath, {
          borrowedCdpSession: captureScope === "consent_proof" ? networkMetadataSession ?? undefined : undefined,
          captureMode: "viewport_first",
          fallbackMode: "bounded_viewport",
          screenshotErrors,
          timeoutMs: Math.min(1_750, remainingModuleBudgetMs()),
        }),
        visualCaptureTimingOutcome,
      );
      if (synchronizedCapture.status === "available") {
        const synchronizedScreenshot: ScreenshotArtifact = {
          artifactId: "screenshot_pre_consent_cmp_controls",
          capturedAtMs: elapsed(input.scanStartedAtMs),
          captureMethod: synchronizedCapture.captureMethod,
          path: synchronizedScreenshotPath,
          url: page.url(),
          documentIdentity: stableBrowserDocumentIdentity(synchronizedDocumentIdentityBeforeCapture, currentBrowserDocumentIdentity(page)),
          pagePhase: "network_idle",
          consentStateAtTime: "pre_consent",
        };
        screenshots.unshift(synchronizedScreenshot);
        notifyScreenshotCaptured(input, synchronizedScreenshot);
        const synchronizedVisualCapture = visualCaptureFromScreenshotSummary(
          synchronizedCapture,
          synchronizedScreenshotPath,
          synchronizedScreenshot.artifactId,
        );
        visualCapture = {
          ...synchronizedVisualCapture,
          artifactRefs: uniqueEvidenceRefs([
            ...synchronizedVisualCapture.artifactRefs,
            ...visualCapture.artifactRefs,
          ]),
          notes: unique([
            ...synchronizedVisualCapture.notes,
            ...visualCapture.notes,
            "Late-rendered first-layer consent controls and visual evidence were retained from the same pre-consent DOM state.",
          ]),
        };
      }
    } else if (
      stableConsentProofPacket &&
      consentObservation.layerInspected === "first_layer" &&
      consentObservation.controls.length > 0
    ) {
      recordInstantTiming(
        timingBreakdown,
        "late consent control screenshot skipped",
        "Stable consent proof already retains a same-session representative screenshot, completed typed inventory, and verified geometry.",
      );
    }

    const initialNoGoCandidateText = domText.replace(/\s+/g, " ").trim();
    const confirmSparsePage = shouldConfirmSparsePageCandidate({
      bodyText: initialNoGoCandidateText,
      hasSufficientFirstLayerControls: hasSufficientFirstLayerConsentControls(consentObservation),
    });
    if (confirmSparsePage) {
      const confirmationWaitMs = fastWait ? 750 : 1_250;
      if (!earlySparseConfirmation && !usedPassiveStorefrontAllowance) await measureRecovery("sparse_page_confirmation", () => recordTiming(
        timingBreakdown,
        "no-go candidate confirmation wait",
        "Short, read-only second-look window for initially blank or loading pages.",
        () => page.waitForTimeout(confirmationWaitMs).catch(() => undefined),
      ));
      if (!bindStartingPageText) {
        const confirmed = await readDomTextCapture();
        if (confirmed && (confirmed.value.trim().length > domText.trim().length ||
            (captureScope === "consent_proof" && domTextCapture &&
              !sameDocumentCaptureBinding(domTextCapture, confirmed)))) {
          domText = confirmed.value;
          domTextCapture = confirmed;
        }
      }
      const confirmedNoGoCandidateText = domText.replace(/\s+/g, " ").trim();
      if (
        captureConsentEvidence &&
        screenshotMode !== "never" &&
        (confirmedNoGoCandidateText.length <= 60 || /^(?:loading|please wait|establishing|initializing)/i.test(confirmedNoGoCandidateText))
      ) {
        const confirmationPath = input.artifactWriter.artifactPath("screenshot-pre-consent-no-go-confirmation.png");
        const confirmationCapture = await measureRecovery("sparse_page_confirmation_screenshot", () => recordTiming(
          timingBreakdown,
          "no-go candidate confirmation screenshot",
          "Confirmation screenshot retained after the bounded second-look window.",
          () => capturePreConsentScreenshot(page, confirmationPath, {
            borrowedCdpSession: captureScope === "consent_proof" ? networkMetadataSession ?? undefined : undefined,
            captureMode: "viewport_first",
            screenshotErrors,
            timeoutMs: Math.min(input.screenshotTimeoutMs ?? 5_000, 3_000),
          }),
          visualCaptureTimingOutcome,
        ));
        const screenshot: ScreenshotArtifact = {
          artifactId: "screenshot_pre_consent_no_go_confirmation",
          capturedAtMs: elapsed(input.scanStartedAtMs),
          captureMethod: confirmationCapture.captureMethod,
          path: confirmationPath,
          url: page.url(),
          documentIdentity: currentBrowserDocumentIdentity(page),
          pagePhase: "network_idle",
          consentStateAtTime: "pre_consent",
        };
        screenshots.push(screenshot);
        notifyScreenshotCaptured(input, screenshot);
      }
    }

    // The dedicated passive GPC lane already owes DOM metadata and transport
    // work below. Retain its listener through that work without adding a wait,
    // readback, or budget. Other capture modes keep their earlier boundary.
    const finalizeGpcAfterPassiveMetadata = deferGpcFinalization &&
      captureScope === "runtime_evidence" && (deferPairedReadback || input.globalPrivacyControlEnabled === true);
    // Dispatch the one terminal loader read only after already-required page
    // and sparse-document recovery. Starting it before that work makes a real
    // recovery commit invalidate the independent observation unnecessarily.
    // This is the first read, never a refresh/rebind of dispatched proof. The
    // paired impact/signal snapshot retains its original document anchor.
    gpcObservationSession?.prepareFinalization();
    if (deferGpcFinalization && !finalizeGpcAfterPassiveMetadata) await finalizeGpcEvidence();

    // All consent visual capture is complete. Reuse only the unused portion
    // of the single 350ms passive-read allowance, never a new tail budget.
    const privacyAllowanceMs=Math.min(Math.max(0,350-cmpBasicCaptureElapsedMs),remainingModuleBudgetMs());
    if (captureConsentEvidence && retainedCmpBasicEvidence && usesDeferredPassivePrivacyLinks(retainedCmpBasicEvidence.provider) &&
        retainedCmpBasicEvidence.captureProgress?.privacyLinksAtMs===undefined && privacyAllowanceMs>0) {
      const privacyDeadline=Date.now()+privacyAllowanceMs;
      const privacyPacket=await recordBoundedTiming(timingBreakdown,"passive CMP privacy links",
        "One same-origin public-policy hit test after visual capture, with restored scroll and the unused passive-read allowance.",privacyAllowanceMs,
        ()=>finishPassiveCmpPrivacyLinks({page,packet:retainedCmpBasicEvidence!,scanStartedAtMs:input.scanStartedAtMs,
          readBinding:()=>({url:page.url(),token:currentBrowserDocumentIdentity(page)?.token}),
          isCurrent:()=>!cmpBasicCaptureClosed && !effectiveSignal?.aborted && Date.now()<privacyDeadline}),()=>undefined);
      if (privacyPacket && !effectiveSignal?.aborted && Date.now()<privacyDeadline) retainedCmpBasicEvidence=privacyPacket;
    }

    const writeDomText = () => recordTiming(
      timingBreakdown,
      "DOM artifact write",
      "Bounded pre-consent DOM text artifact write.",
      () => input.artifactWriter.writeTextArtifact(
        "dom-text-pre-consent.txt",
        domText.slice(0, 100_000),
      ),
    );
    const earlyDomPath = bindStartingPageText ? undefined : await writeDomText();
    const metadataBinding = readRuntimeTextBinding();
    const metadataDocumentUrl = page.url();
    const metadataDocumentToken = currentBrowserDocumentIdentity(page)?.token;
    const gpcMetadataAllowanceMs = finalizeGpcAfterPassiveMetadata ? optionalEvidenceAllowance({
      remainingMs: remainingModuleBudgetMs(), maximumMs: 250, requiredReserveMs: 2_500,
    }) : 0;
    let siteMetadata = !captureRuntimeEvidence ? null : finalizeGpcAfterPassiveMetadata
      ? gpcMetadataAllowanceMs > 0 ? await recordBoundedTiming(timingBreakdown,
        "page evidence: site metadata", "Passive metadata yields to the existing terminal GPC readback reserve.",
        gpcMetadataAllowanceMs, () => readDocumentSiteMetadata(page), () => null) : null
      : await readDocumentSiteMetadata(page, captureScope === "runtime_evidence" && !input.globalPrivacyControlEnabled && input.executionProfile !== "inventory_only");
    // Existing navigation response only. Same-URL reloads also invalidate this binding.
    if (siteMetadata?.technology && navigationResponse && navigationResponse.status() >= 200 && navigationResponse.status() < 300 &&
        technologyNavigationBinding.token && technologyNavigationBinding.token === metadataDocumentToken &&
        technologyNavigationBinding.url === metadataDocumentUrl && navigationResponse.url() === metadataDocumentUrl) {
      const requestId = requestIds.get(navigationResponse.request());
      if (requestId) siteMetadata = { ...siteMetadata, technology: retainTechnologyResponse(siteMetadata.technology,
        navigationResponse.headers(), requestId, metadataDocumentToken!) };
    }
    // Only the starting-page baseline owns this fallback; GPC/additional pages do not repeat it.
    if (siteMetadata && !input.globalPrivacyControlEnabled && input.executionProfile !== "inventory_only") {
      const options = chromiumContextOptions();
      const feedEvidence = await recordTiming(timingBreakdown, "CMS feed version", "One bounded page-linked WordPress feed fallback within the existing module deadline.", () => captureWordpressFeedVersion({
        metadata: siteMetadata!, documentUrl: metadataDocumentUrl, deadlineAtMs: moduleDeadlineAtMs,
        signal: input.signal, headers: { ...options.extraHTTPHeaders, ...(options.userAgent ? { "User-Agent": options.userAgent } : {}) },
      }));
      if (page.url() !== metadataDocumentUrl || currentBrowserDocumentIdentity(page)?.token !== metadataDocumentToken) siteMetadata = null;
      else if (feedEvidence) siteMetadata = { ...siteMetadata, versionEvidence: [...(siteMetadata.versionEvidence ?? []), feedEvidence].slice(0, 8) };
    }
    const finishDomSnapshot = async (
      runtimeDocumentCapture?: DomSnapshotArtifact["runtimeDocumentCapture"],
      runtimeUrl?: string,
    ): Promise<DomSnapshotArtifact> => {
      const domPath = earlyDomPath ?? await writeDomText();
      const documentLanguage = captureRuntimeEvidence ? siteMetadata?.language : await readDeclaredDocumentLanguage(page);
      const textBinding = captureScope === "consent_proof" || bindStartingPageText ? domTextCapture : undefined;
      const domSnapshot: DomSnapshotArtifact = {
        ...(originalInitialOptOutSwitches && textBinding?.url === originalInitialOptOutSwitches.documentUrl &&
          textBinding.documentIdentity?.source === "cdp_loader_id" &&
          textBinding.documentIdentity.token === originalInitialOptOutSwitches.documentToken
          ? {originalInitialOptOutSwitches} : {}),
        ...(captureGateRuntimeText?{optOutSearch:retainRuntimeOptOutSearch(domTextCapture as RuntimeTextCapture|undefined,input.normalizedUrl,domText)}:{}),
        ...(captureScope === "consent_proof" && domTextCapture ? {optOutLabel:retainDomOptOutLabel(domTextCapture,"dom_text_pre_consent"),optOutSearch:retainDomOptOutSearch(domTextCapture,"dom_text_pre_consent")} : {}),
        ...(siteMetadata ? { siteMetadata } : {}),
        ...(runtimeDocumentCapture ? { runtimeDocumentCapture } : {}),
        artifactId: "dom_text_pre_consent",
        capturedAtMs: textBinding?.capturedAtMs ?? elapsed(input.scanStartedAtMs),
        path: domPath,
        url: textBinding?.url ?? runtimeUrl ?? page.url(),
        documentIdentity: captureScope === "consent_proof" || bindStartingPageText ? textBinding?.documentIdentity : currentBrowserDocumentIdentity(page),
        ...(documentLanguage ? { documentLanguage } : {}),
        textExcerpt: domText.slice(0, 2_000),
        pagePhase: "network_idle",
        consentStateAtTime: "pre_consent",
      };
      if (captureConsentEvidence) {
        consentObservation.evidenceRefs = [
          { refId: "dom_text_pre_consent", artifactId: domSnapshot.artifactId, path: domPath },
        ];
      }

      return domSnapshot;
    };
    const earlyDomSnapshot = bindStartingPageText ? undefined : await finishDomSnapshot();

    const fallbackTransportSecurityObservation = () => ({
      observation: emptyTransportSecurityObservation({
        normalizedUrl: input.normalizedUrl,
        requestedUrl: input.url,
        scanStartedAtMs: input.scanStartedAtMs,
        reason: "transport_security_capture_timeout_or_failure",
      }),
      artifactRef: undefined,
    });
    const transportNetworkProbes = earlyTransportNetworkProbes;
    throwIfAborted(input.signal);
    // Reordering must not let the optional refresh consume the single terminal
    // GPC read's existing 2.5s allowance. Retain early transport evidence when
    // the unchanged deadline leaves no room for both.
    const transportSecurityRemainingMs = optionalEvidenceAllowance({ remainingMs: remainingModuleBudgetMs(),
      maximumMs: 12_000, requiredReserveMs: requiredTailReserveMs + (finalizeGpcAfterPassiveMetadata ? 2_500 : 0) });
    const { observation: transportSecurityObservation, artifactRef: transportSecurityArtifactRef } =
      transportNetworkProbes && transportSecurityRemainingMs >= 1_000
        ? await recordBoundedTiming(
          timingBreakdown,
          "page evidence: transport security",
          "Bounded HTTPS, TLS, HTTP redirect, mixed-content, and form transport observation without form submission.",
          Math.min(12_000, transportSecurityRemainingMs),
          () => captureTransportSecurityObservation({
            activeHttpResponses,
            collectionSurfaceObservations,
            failedHttpRequests,
            mixedContentConsoleMessages,
            networkEvents,
            normalizedUrl: input.normalizedUrl,
            networkProbes: transportNetworkProbes,
            page,
            requestedUrl: input.url,
            scanStartedAtMs: input.scanStartedAtMs,
            artifactWriter: input.artifactWriter,
          }),
          () => retainedTransportSecurityObservation
            ? {
                observation: retainedTransportSecurityObservation,
                artifactRef: retainedTransportSecurityArtifactRef,
              }
            : fallbackTransportSecurityObservation(),
        )
        : (() => {
          recordInstantTiming(
            timingBreakdown,
            "page evidence: transport security skipped",
            transportNetworkProbes
              ? "Retained early transport evidence; the final refresh yielded to required evidence and finalization."
              : "Dedicated consent-proof lane leaves transport evidence to the parallel runtime-evidence Lambda.",
          );
          return retainedTransportSecurityObservation
            ? {
                observation: retainedTransportSecurityObservation,
                artifactRef: retainedTransportSecurityArtifactRef,
              }
            : { observation: null, artifactRef: undefined };
        })();
    retainedTransportSecurityObservation = transportSecurityObservation ?? undefined;
    retainedTransportSecurityArtifactRef = transportSecurityArtifactRef;

    if (bindStartingPageText && confirmSparsePage) {
      // Reuse the one confirmation read at the end of already-scheduled passive
      // work. A new route can update this loader's text. A replacement cannot
      // borrow storage, forms or other inventory collected on the old loader.
      const allowance = optionalEvidenceAllowance({ remainingMs: remainingModuleBudgetMs(),
        maximumMs: 2_000, requiredReserveMs: requiredTailReserveMs });
      const confirmed = await readDomTextCapture(allowance);
      if (confirmed?.documentIdentity?.token && initialRuntimeText?.documentIdentity?.token === confirmed.documentIdentity.token) {
        domText = confirmed.value;
        domTextCapture = confirmed;
      }
    }
    const liveBinding = readRuntimeTextBinding();
    // Only the document verified inside the passive window can supply the
    // starting-page capture after an interstitial.
    const storefrontBindingValid = !usedPassiveStorefrontAllowance ||
      Boolean(verifiedStorefrontBinding && sameDocumentCaptureBinding(verifiedStorefrontBinding, liveBinding)) ||
      isAmazonShoppingInterstitial(domTextCapture?.value) ||
      classifyRuntimeErrorPage(domTextCapture?.value) === "redirect_only_page";
    const boundStartingPage = storefrontBindingValid && bindStartingPageText && domTextCapture &&
      initialRuntimeText?.documentIdentity?.token === domTextCapture.documentIdentity?.token &&
      sameDocumentCaptureBinding(domTextCapture, liveBinding) ? domTextCapture : undefined;
    if (bindStartingPageText && !boundStartingPage) {
      domText = "";
      domTextCapture = undefined;
      siteMetadata = null;
    } else if (boundStartingPage) {
      const title = boundStartingPage.documentTitle;
      if (siteMetadata && sameDocumentCaptureBinding(metadataBinding, boundStartingPage)) {
        if (title !== undefined) siteMetadata = { ...siteMetadata, title };
      } else {
        // Earlier-route CMS metadata is not transferable. A late body read can
        // still supply the title and language it sampled with that text.
        siteMetadata = title === undefined ? null : {
          contractVersion: "certscore.site-metadata.v1",
          title,
          language: boundStartingPage.documentLanguage?.slice(0, 35) ?? "",
          generators: [],
          wordpressAssetObserved: false,
        };
      }
    }
    const runtimeDocumentCapture = bindStartingPageText ? {
      version: "runtime_document_capture.v1" as const,
      response: boundStartingPage ? boundRuntimeDocumentResponse(browserDocumentIdentityState, liveBinding) : undefined,
      ...(boundStartingPage && passiveStorefrontNavigation ? { passiveStorefrontNavigation } : {}),
    } : undefined;
    const domSnapshot = earlyDomSnapshot ?? await finishDomSnapshot(runtimeDocumentCapture, liveBinding.url);

    if (input.localRuntimeViewportEnabled && earlySparseConfirmation && boundStartingPage && networkMetadataSession &&
        domSnapshot.runtimeDocumentCapture && runtimeViewportCandidate(domSnapshot, input.normalizedUrl)) {
      domSnapshot.runtimeDocumentCapture.viewportAttempted = true;
      const allowance = optionalEvidenceAllowance({ remainingMs: remainingModuleBudgetMs(),
        maximumMs: 750, requiredReserveMs: requiredTailReserveMs });
      const proof = await captureRuntimeViewport({
        snapshot: domSnapshot, targetUrl: input.normalizedUrl, binding: boundStartingPage,
        readBinding: readRuntimeTextBinding, remainingMs: allowance, signal: input.signal,
        scanStartedAtMs: input.scanStartedAtMs, session: networkMetadataSession,
        path: input.artifactWriter.artifactPath(RUNTIME_VIEWPORT_FILENAME),
      });
      if (proof) {
        domSnapshot.runtimeDocumentCapture.viewport = proof.viewport;
        screenshots.push(proof.shot);
        notifyScreenshotCaptured(input, proof.shot);
      }
    }

    // Keep the original loader anchor; take each terminal read exactly once.
    // A page change after the single loader read invalidates proof; no refresh.
    // Stop before geometry, inventory hooks, accessibility or form pixel work.
    if (finalizeGpcAfterPassiveMetadata) await finalizeGpcEvidence();

    if (shouldCaptureLateConsentGeometryShadow({
      captureScope: input.captureScope,
      cmpRuntimeObservations,
      consentGeometryDiagnosticWritten,
      consentObservation,
      enabled: input.lateConsentGeometryShadowEnabled === true,
    })) {
      await captureLateConsentGeometryShadow({
        artifactWriter: input.artifactWriter,
        cmpRuntimeObservations,
        consentObservation,
        page,
        scanStartedAtMs: input.scanStartedAtMs,
        screenshotArtifactRef: preferredPreConsentScreenshotRef(screenshots, { documentIdentity: currentBrowserDocumentIdentity(page), pageUrl: page.url() }),
      }).catch(() => undefined);
      throwIfAborted(input.signal);
    }

    if (navigationNotes.length > 0) {
      visualCapture = {
        ...visualCapture,
        notes: unique([...visualCapture.notes, ...navigationNotes.map((note) => note.slice(0, 240))]),
      };
    }
    if (graphCapture && pendingResponseCaptures.size && remainingModuleBudgetMs() > 0) {
      await boundedCleanup(Promise.allSettled([...pendingResponseCaptures]), Math.min(100, remainingModuleBudgetMs()));
    }
    applyFinalDocumentPartyClassification({
      finalDocumentUrl: page.url() === "about:blank" ? effectiveNavigationUrl : page.url(),
      networkEvents,
      networkResponseEvents,
      cookieEvents,
      scriptEvents,
      iframeEvents,
    });
    await emitPassiveRuntimeCheckpoint();
    let formPixelWorkCompleted = true;
    let formVisualBudgetMs = 0;
    let crawlMetadataBudgetMs = 0;
    if (input.onInventoryPage) {
      const allowance = optionalEvidenceAllowance({ remainingMs: remainingModuleBudgetMs(),
        maximumMs: 250, requiredReserveMs: requiredTailReserveMs });
      crawlMetadataBudgetMs = allowance;
      if (allowance > 0) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try { await Promise.race([input.onInventoryPage(page), new Promise<void>(resolve => { timer = setTimeout(resolve, allowance); })]); }
        catch { /* The crawl fails closed if its comparable context is unavailable. */ }
        finally { if (timer) clearTimeout(timer); }
      }
    }
    const retainPolicyRecoverySession = input.retainRenderedPolicyRecoverySession === true &&
      retainedRenderedPolicyLinkEvidence.length > 0;
    retainOwnedBrowserForPolicyRecovery = ownsBrowser && retainPolicyRecoverySession;
    // Every privacy observer finishes before axe injection. Audit activity must
    // never become baseline requests, fingerprinting, storage or GPC evidence.
    const baselineDocumentIdentity = currentBrowserDocumentIdentity(page);
    const finalizedFormDestinationTrace = formTracing && !input.signal?.aborted ? formTracing.finish() : undefined;
    const finalizedProxyGraph = proxyDestinations || input.accessibilityScanId ? finishGraph() : undefined;
    if (input.accessibilityScanId) responseCaptureFinalized = true;
    if (input.accessibilityScanId) input.onPassiveCaptureComplete?.();
    const accessibilityBudgetMs = Math.max(0, Math.min(ACCESSIBILITY_AUDIT_BUDGET_MS,
      remainingModuleBudgetMs() - EVIDENCE_WORK_POLICY.finalizationReserveMs));
    const accessibilityAudit = requiredAccessibility
      ? accessibilityBudgetMs <= 0 ? unavailableAccessibilityAudit({ scanId: input.accessibilityScanId!,
          documentUrl: input.normalizedUrl, documentToken: baselineDocumentIdentity?.token, reason: "audit_budget_exhausted" })
      : await recordTiming(timingBreakdown, "required accessibility audit", "Bundled axe WCAG A/AA audit after frozen baseline capture, before single-result publication.", () =>
          runAccessibilityAudit({ page, scanId: input.accessibilityScanId!, documentIdentity: () => currentBrowserDocumentIdentity(page), signal: input.signal, budgetMs: accessibilityBudgetMs }))
      : undefined;
    // Optional form pixels cannot compete with the required audit on the same
    // renderer. Inventory/trace/graph and every privacy observer are frozen;
    // later visual work cannot add to the baseline or create a finding.
    let collectionSurfaceSnapshots: CollectionSurfaceSnapshot[] | undefined;
    if (input.formSnapshotReviewer && retainedCollectionSurfaceInventory) {
      const allowance = page.isClosed() ? 0 : optionalEvidenceAllowance({ remainingMs: remainingModuleBudgetMs(),
        maximumMs: FORM_SNAPSHOT_BUDGET_MS });
      formVisualBudgetMs = allowance;
      const optionalDeadline = Date.now() + allowance;
      const cleanupReserveMs = Math.min(250, allowance);
      let resolvePixelWork!: () => void;
      const pixelWork = new Promise<void>(resolve => { resolvePixelWork = resolve; });
      formPixelWorkCompleted = false;
      const imageStageMs = { bind_controls: 0, masked_pixels: 0, image_processing: 0, safety_review: 0 };
      const imageStartedAtMs = Date.now();
      collectionSurfaceSnapshots = await captureCollectionSurfaceSnapshots(page, retainedCollectionSurfaceInventory,
        input.formSnapshotReviewer, input.signal, undefined, optionalDeadline - cleanupReserveMs, {
          // Safety review uses immutable masked pixels and can overlap the
          // existing cleanup reserve. The absolute image allowance is unchanged.
          reviewDeadlineAtMs: optionalDeadline,
          onCaptureTiming(stage, durationMs) { imageStageMs[stage] += durationMs; },
          onPixelWorkCompleted() { formPixelWorkCompleted = true; resolvePixelWork(); },
        });
      // Cleanup stays inside the existing image allowance. Required browser
      // evidence is already frozen and audited before any masking begins.
      if (!formPixelWorkCompleted) await boundedCleanup(pixelWork, Math.max(0, optionalDeadline - Date.now()));
      recordInstantTiming(timingBreakdown, "pre-consent form images", JSON.stringify({
        allowanceMs: allowance, elapsedMs: Date.now() - imageStartedAtMs, stageMs: imageStageMs,
        forms: retainedCollectionSurfaceInventory.forms.length,
        available: collectionSurfaceSnapshots.filter(snapshot => snapshot.status === "available").length,
        pixelWorkCompleted: formPixelWorkCompleted,
      }));
    }
    if (cmpInitialization) recordInstantTiming(timingBreakdown, "passive CMP initialization", JSON.stringify(cmpInitialization.snapshot()));
    if (captureConsentEvidence && retainedCmpRuntimeObservations.length) {
      const cmpSourceIds = new Set(retainedCmpRuntimeObservations.flatMap(observation => observation.signals.flatMap(signal =>
        signal.sourceEventId ? [signal.sourceEventId] : [])));
      const cmpRequests = networkEvents.filter(request => cmpSourceIds.has(request.eventId));
      recordInstantTiming(timingBreakdown, "passive CMP guard", JSON.stringify({ version: "cmp_guard.v1",
        pending: cmpRequests.filter(request => guardPhases.get(request.requestId) === "validation_pending").length,
        validated: cmpRequests.filter(request => guardPhases.get(request.requestId) === "validated").length,
        denied: cmpRequests.filter(request => guardPhases.get(request.requestId) === "denied").length,
        unknown: cmpRequests.filter(request => !guardPhases.has(request.requestId)).length,
      }));
      recordInstantTiming(timingBreakdown, "passive CMP transport", JSON.stringify(summarizeCmpTransport({
        observations: retainedCmpRuntimeObservations, requests: networkEvents,
        responses: networkResponseEvents, failures: failedHttpRequests,
      })));
    }
    recordInstantTiming(timingBreakdown, "evidence work priority", JSON.stringify({
      policy: EVIDENCE_WORK_POLICY.version, requiredAccessibility,
      accessibilityBudgetMs: requiredAccessibility ? accessibilityBudgetMs : 0,
      finalizationReserveMs: EVIDENCE_WORK_POLICY.finalizationReserveMs,
      transportRefreshBudgetMs: transportSecurityRemainingMs, formVisualBudgetMs, crawlMetadataBudgetMs, formPixelWorkCompleted,
    }));
    if (captureScope === "consent_proof") {
      // Read the frozen original document before optional browser teardown.
      // A degraded visual transaction can leave the renderer busy. When the
      // DOM also hints at a sale/sharing choice, give the exact end-strip
      // witness work ahead of general footer traversal in the same allowance.
      responseCaptureFinalized = true;
      const prioritizeFundingChoicesStrip = (screenshotErrors.length > 0 || visualCapture.status === "placeholder") &&
        /(?:^|\n)\s*do not sell or share my personal information\s*(?:\n|$)/i.test(domText);
      const allowExtendedFooterReveal = !prioritizeFundingChoicesStrip && /(?:^|\n)\s*your (?:california )?privacy choices\s*(?:\n|$)/i.test(domText);
      const footerGeometry = consentGeometryArtifactRetained ? latestRetainedConsentGeometry : undefined;
      const boundFooterGeometry = allowExtendedFooterReveal && footerGeometry &&
        footerGeometry.pageUrl === domSnapshot.url && footerGeometry.documentIdentity?.source === "cdp_loader_id" &&
        domSnapshot.documentIdentity?.source === "cdp_loader_id" && footerGeometry.documentIdentity.token === domSnapshot.documentIdentity.token;
      const allowEnsightenFooterReveal = !!boundFooterGeometry && footerGeometry?.cmp.name === "Ensighten Privacy";
      const allowOneTrustCustomFooterReveal = !!boundFooterGeometry && footerGeometry?.cmp.name === "OneTrust";
      const allowance = optionalEvidenceAllowance({remainingMs: remainingModuleBudgetMs(),
        maximumMs: allowEnsightenFooterReveal ? ENSIGHTEN_FOOTER_REVEAL_MAX_MS :
          allowOneTrustCustomFooterReveal ? ONETRUST_CUSTOM_FOOTER_REVEAL_MAX_MS :
          allowExtendedFooterReveal ? FOOTER_OPACITY_REVEAL_READ_MAX_MS : FOOTER_OPT_OUT_READ_MAX_MS});
      const session = networkMetadataSession;
      const footer = await recordTiming(timingBreakdown,"starting-page footer choice capture",
        prioritizeFundingChoicesStrip ? "Prefer the reviewed end strip when the renderer had visual capture trouble." :
          "Read original-loader footer choices before browser cleanup.",
        () => captureConsentFooterOptOutWithOutcome({page, snapshot:domSnapshot, scanStartedAtMs:input.scanStartedAtMs,
          readBinding:() => ({url:page.url(), documentIdentity:currentBrowserDocumentIdentity(page)}),
          verifyOpenMainFrame:session ? async () => {
            const frame = (await session.send("Page.getFrameTree")).frameTree.frame;
            if (!frame.loaderId) return undefined;
            return {url:frame.url+(frame.urlFragment ?? ""), documentIdentity:{source:"cdp_loader_id",token:frame.loaderId}};
          } : undefined,
          budgetMs:allowance, signal:effectiveSignal, prioritizeFundingChoicesStrip, allowExtendedFooterReveal, allowEnsightenFooterReveal,
          allowOneTrustCustomFooterReveal}),
        result => result.footerOptOutCapture?.outcome === "timed_out" ? "timed_out" : "completed");
      Object.assign(domSnapshot,footer);
    }
    if (proxyDestinations && !retainOwnedBrowserForPolicyRecovery) {
      responseCaptureFinalized = true;
      await boundedCleanup(browser.close(), Math.min(1000, remainingModuleBudgetMs()));
      if (!browser.isConnected()) {
        const destinations = await proxyDestinations.resolve(moduleDeadlineAtMs, input.signal);
        for (const event of networkEvents) {
          const destination = destinations.get(event.requestId ?? "");
          if (destination && !event.networkDestination) {
            event.networkDestination = destination;
            if (event.networkConnection) event.networkConnection.status = "server_observed";
          }
        }
        for (const event of networkResponseEvents) {
          const destination = destinations.get(event.requestId ?? "");
          if (destination && !event.networkDestination) event.networkDestination = destination;
        }
      }
    }
    if (proxyDestinations && browser.isConnected()) console.info(JSON.stringify({event:"proxy_destination_skipped",reason:"browser_still_connected"}));
    // A bounded geometry task may return after its caller stopped awaiting it.
    // Do not publish its provisional proof unless the existing artifact was
    // actually written and contains this same document-bound observation.
    if (retainedBlockingChallengeSnapshot) {
      const snapshot = retainedBlockingChallengeSnapshot;
      const retainedGeometry: unknown = await readFile(snapshot.path, "utf8").then(value => JSON.parse(value)).catch(() => null);
      retainedBlockingChallengeSnapshot = isRetainedBlockingFrameChallengeBound(snapshot, retainedGeometry) ? snapshot : undefined;
    }
    // Freeze optional response enrichment before returning the canonical lane
    // artifact; a late server-address/size result must not mutate published rows.
    responseCaptureFinalized = true;
    consentObservation = finalizeConsentCaptureDiagnostic(consentObservation);
    input.onFirstLayerObservation?.(consentObservation);
    retainedConsentUiObservation = consentObservation;
    const gpcCookieReadBinding = captureScope === "runtime_evidence" ? buildGpcCookieReadBinding({
      scanId: input.gpcOptOutPrototype?.scanId ?? input.gpcImpactScanId ?? "", targetUrl: input.normalizedUrl,
      captureId: prototypeBinding?.captureId, session: retainedGpcObservationSession, impact: frozenImpactCapture, signal: retainedGpcSignalObservation,
      enabled: input.globalPrivacyControlEnabled === true, succeeded: cookieCaptureSucceeded, aborted: effectiveSignal?.aborted === true,
      before: cookieCaptureBefore, after: cookieCaptureAfter, startedAtMs: cookieCaptureStartedAtMs, completedAtMs: cookieCaptureCompletedAtMs,
      cookieRead: { cookies, scanStartedAtEpochMs: input.scanStartedAtMs },
      snapshot: cookieSnapshot,
    }) : undefined;
    return {
      accessibilityAudit,
      cmpBasicEvidence: currentCmpBasicEvidence(),
      collectionSurfaceSnapshots,
      runtimeEvidenceGraph: finalizedProxyGraph ?? finishGraph(),
      gpcIdentityVisit: graphCapture?.identityVisit(),
      runtimeScriptEvidence: graphCapture?.scriptEvidence(),
      storageReadTrace: graphCapture?.storageReadTrace(),
      moduleRun: {
        moduleName: "preConsentRuntimeScanner",
        status: runtimeErrors.length > 0 || screenshotErrors.length > 0 ? "partial" : "completed",
        startedAt: moduleStartedAt,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - moduleStartedAtMs,
        timingBreakdown: boundedPreConsentTimingBreakdown(timingBreakdown),
        recoveryDiagnostics: recoveryDiagnostics(),
        evidenceRefs: [],
        errors: [...runtimeErrors, ...screenshotErrors],
      },
      runtimeTimeline: [...networkEvents, ...networkResponseEvents, ...cookieEvents, ...scriptEvents, ...iframeEvents, ...browserApiAccessEvents],
      networkEvents,
      networkResponseEvents,
      automatedAccessObservation: buildAutomatedAccessObservation({
        providers: targetInfrastructureProviders,
        signalCodes: targetInfrastructureSignalCodes,
        webBotAuth: webBotAuthRoute.snapshot(),
      }),
      cookieEvents,
      cookieSnapshots: [{ ...cookieSnapshot, ...(gpcCookieReadBinding ? { gpcReadBinding: gpcCookieReadBinding } : {}) }],
      storageSnapshots: [storageSnapshot],
      gpcSignalObservation: retainedGpcSignalObservation,
      ...(frozenImpactCapture ? { gpcImpactCapture: frozenImpactCapture } : {}),
      ...(frozenNavigationRecovery ? { gpcNavigationRecovery: frozenNavigationRecovery } : {}),
      ...(retainedImpactSemanticObservation ? { gpcImpactSemanticObservation: retainedImpactSemanticObservation } : {}),
      scriptEvents,
      ...(retainedGpcOptOutObservation ? { gpcOptOutObservation: retainedGpcOptOutObservation } : {}),
      ...(retainedGpcObservationSession ? { gpcObservationSession: retainedGpcObservationSession } : {}),
      iframeEvents,
      consentUiObservations: retainOriginalBanner(captureConsentEvidence || captureCrawlConsentInventory ? [consentObservation] : []),
      ...("siteIntegrityObservation" in pageEvidence && pageEvidence.siteIntegrityObservation &&
        baselineDocumentIdentity?.token === pageEvidence.siteIntegrityObservation.documentToken &&
        !input.signal?.aborted ? { siteIntegrityObservation: pageEvidence.siteIntegrityObservation } : {}),
      ...(finalizedFormDestinationTrace ? { formDestinationTrace: finalizedFormDestinationTrace } : {}),
      ...(collectionSurfaceInventory ? { collectionSurfaceInventory } : {}),
      collectionSurfaceObservations,
      cmpRuntimeObservations: captureConsentEvidence ? cmpRuntimeObservations : [],
      transportSecurityObservations: input.executionProfile !== "inventory_only" && transportSecurityObservation ? [transportSecurityObservation] : [],
      screenshots,
      visualCapture,
      domSnapshots: [domSnapshot, ...(retainedBlockingChallengeSnapshot ? [retainedBlockingChallengeSnapshot] : [])],
      artifactRefs: transportSecurityArtifactRef ? [transportSecurityArtifactRef] : [],
      vendorResolverInputs,
      renderedPolicyLinks: captureRenderedPolicyEvidence ? retainedRenderedPolicyLinkEvidence : [],
      ...(retainPolicyRecoverySession ? { renderedPolicyRecoveryPage: page } : {}),
      ...(retainOwnedBrowserForPolicyRecovery
        ? { renderedPolicyRecoveryBrowser: browser }
        : {}),
    };
  } catch (error) {
    const parentCancellation = abortReason(parentSignal);
    if (parentCancellation) throw parentCancellation;
    // A failed later module stage must not erase already collected GPC facts.
    // Synchronous finalization retains an explicitly incomplete packet if the
    // terminal document/readback did not finish; no browser work is started here.
    if (gpcObservationSession && !retainedGpcObservationSession) {
      retainedGpcObservationSession = await gpcObservationSession.finish(retainedGpcOptOutObservation, gpcMonitorResult, input.signal?.aborted === true)
        .catch(() => undefined);
    }
    const softDeadlineCancellation = abortReason(softDeadlineSignal);
    const moduleBudgetEnded = softDeadlineCancellation !== null;
    const errorMessage = moduleBudgetEnded
      ? (softDeadlineCancellation instanceof Error
          ? softDeadlineCancellation.message
          : "Pre-consent runtime reached its module deadline.")
      : error instanceof Error ? error.message : String(error);
    if (captureConsentEvidence && !consentGeometryDiagnosticWritten && !consentGeometryArtifactRetained) {
      await writeConsentGeometryNoGoArtifact(input.artifactWriter, input.normalizedUrl, errorMessage, initialNavigationHttpStatus)
        .catch((artifactError: unknown) => {
          runtimeErrors.push(`Consent-control geometry no-go diagnostic failed: ${errorMessageFromUnknown(artifactError)}`);
        });
    }
    const failureReason = classifyVisualCaptureFailureReason(errorMessage);
    if (screenshots.length === 0) {
      visualCapture = {
        status: "failed",
        failureReason,
        artifactRefs: [],
        notes: [`Pre-consent visual capture did not retain a screenshot: ${boundedVisualCaptureNote(errorMessage)}`],
      };
    } else {
      visualCapture = {
        ...visualCapture,
        notes: unique([
          ...visualCapture.notes,
          `Runtime collection ended after visual capture: ${boundedVisualCaptureNote(errorMessage)}`,
        ]),
      };
    }
    if (!moduleBudgetEnded && captureConsentEvidence && screenshotMode !== "never" && screenshots.length === 0 && failureReason === "page_closed") {
      const retryCapture = await measureRecovery("fresh_context_screenshot_retry", () => retryPreConsentScreenshotInFreshContext({
        browser,
        input,
        navigationUrl: effectiveNavigationUrl,
        screenshotErrors,
        timingBreakdown,
      })).catch((retryError) => {
        const retryMessage = errorMessageFromUnknown(retryError);
        runtimeErrors.push(`Fresh-context screenshot retry failed: ${retryMessage}`);
        return null;
      });
      if (retryCapture) {
        screenshots.push(retryCapture.screenshot);
        notifyScreenshotCaptured(input, retryCapture.screenshot);
        visualCapture = retryCapture.visualCapture;
        if (retryCapture.consentUiObservation) {
          fallbackConsentUiObservations.push(retryCapture.consentUiObservation);
        }
        if (retryCapture.domSnapshot) {
          fallbackDomSnapshots.push(retryCapture.domSnapshot);
        }
      }
    }
    const retainedConsentUiObservations = retainOriginalBanner((captureConsentEvidence
      ? retainedConsentUiObservation
        ? [retainedConsentUiObservation, ...fallbackConsentUiObservations]
        : fallbackConsentUiObservations
      : []).map(finalizeConsentCaptureDiagnostic));
    const retainedEvidence =
      networkEvents.length > 0 ||
      networkResponseEvents.length > 0 ||
      cookieEvents.length > 0 ||
      scriptEvents.length > 0 ||
      iframeEvents.length > 0 ||
      screenshots.length > 0 ||
      retainedConsentUiObservations.length > 0 ||
      retainedCollectionSurfaceObservations.length > 0 ||
      retainedCmpRuntimeObservations.length > 0 ||
      retainedRenderedPolicyLinkEvidence.length > 0;
    applyFinalDocumentPartyClassification({
      finalDocumentUrl: safePageUrl(page, effectiveNavigationUrl),
      networkEvents,
      networkResponseEvents,
      cookieEvents,
      scriptEvents,
      iframeEvents,
    });
    await emitPassiveRuntimeCheckpoint();
    return {
      runtimeEvidenceGraph: finishGraph("runtime_capture_incomplete"),
      ...(input.accessibilityScanId ? { accessibilityAudit: unavailableAccessibilityAudit({
        scanId: input.accessibilityScanId, documentUrl: input.normalizedUrl,
        reason: moduleBudgetEnded ? "runtime_deadline" : "runtime_unavailable",
      }) } : {}),
      moduleRun: {
        moduleName: "preConsentRuntimeScanner",
        status: moduleBudgetEnded
          ? retainedEvidence ? "partial" : "skipped_budget"
          : "failed",
        startedAt: moduleStartedAt,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - moduleStartedAtMs,
        timingBreakdown: boundedPreConsentTimingBreakdown(timingBreakdown),
        recoveryDiagnostics: recoveryDiagnostics(),
        evidenceRefs: [],
        errors: [...runtimeErrors, errorMessage, ...screenshotErrors],
      },
      runtimeTimeline: [],
      networkEvents,
      networkResponseEvents,
      automatedAccessObservation: buildAutomatedAccessObservation({
        providers: targetInfrastructureProviders,
        signalCodes: targetInfrastructureSignalCodes,
        webBotAuth: webBotAuthRoute.snapshot(),
      }),
      cookieEvents,
      cookieSnapshots: retainedCookieSnapshot ? [retainedCookieSnapshot] : [],
      storageSnapshots: retainedStorageSnapshot ? [retainedStorageSnapshot] : [],
      gpcSignalObservation: retainedGpcSignalObservation,
      ...(impactCapture ? { gpcImpactCapture: impactCapture.finish() } : {}),
      ...(navigationRecovery ? { gpcNavigationRecovery: navigationRecovery.finishRecovery() } : {}),
      ...(retainedImpactSemanticObservation ? { gpcImpactSemanticObservation: retainedImpactSemanticObservation } : {}),
      scriptEvents,
      iframeEvents,
      ...(retainedGpcObservationSession ? { gpcObservationSession: retainedGpcObservationSession } : {}),
      ...(retainedGpcOptOutObservation ? { gpcOptOutObservation: retainedGpcOptOutObservation } : {}),
      consentUiObservations: retainedConsentUiObservations,
      cmpBasicEvidence: currentCmpBasicEvidence(),
      ...(retainedCollectionSurfaceInventory
        ? { collectionSurfaceInventory: retainedCollectionSurfaceInventory }
        : {}),
      collectionSurfaceObservations: retainedCollectionSurfaceObservations,
      cmpRuntimeObservations: captureConsentEvidence ? retainedCmpRuntimeObservations : [],
      transportSecurityObservations: input.executionProfile !== "inventory_only" && retainedTransportSecurityObservation
        ? [retainedTransportSecurityObservation]
        : [],
      screenshots,
      visualCapture,
      domSnapshots: captureScope === "consent_proof" ? fallbackDomSnapshots.map(s=>({...s,...footerCaptureStopped(s,input.scanStartedAtMs)})) : fallbackDomSnapshots,
      artifactRefs: retainedTransportSecurityArtifactRef
        ? [retainedTransportSecurityArtifactRef]
        : [],
      vendorResolverInputs,
      renderedPolicyLinks: captureRenderedPolicyEvidence ? retainedRenderedPolicyLinkEvidence : [],
    };
  } finally {
    finishGraph("runtime_capture_closed");
    if (gpcObservationSession) await boundedCleanup(gpcObservationSession.close(), 250);
    if (passiveRuntimeCheckpointTimer) clearTimeout(passiveRuntimeCheckpointTimer);
    if (passiveRuntimeCheckpointPromise) await passiveRuntimeCheckpointPromise;
    input.signal?.removeEventListener("abort", abortRuntime);
    page.off("crash", recordPageCrash);
    page.off("framenavigated", recordConsentFrameChange);
    page.off("frameattached", recordConsentFrameChange);
    page.off("framedetached", recordConsentFrameChange);
    termlyNetworkInventory?.close();
    if (networkMetadataSession) {
      await boundedCleanup(networkMetadataSession.detach(), 250);
    }
    if (ownsBrowser && !retainOwnedBrowserForPolicyRecovery) {
      await boundedCleanup(browser.close(), 1_000);
    }
    await proxyDestinations?.close();
  }
  })();

  if (!softDeadlineResultPromise) return scanPromise;
  return Promise.race([scanPromise, softDeadlineResultPromise]);

  async function captureResponse(response: Response): Promise<void> {
    const responseUrl = response.url();
    if (!isHttpUrl(responseUrl)) {
      return;
    }

    const request = response.request();
    if (!responseCompletionRecovery.begin(request)) return;
    const requestId = requestIds.get(request);
    const requestEvent = requestEvents.get(request);
    const hostname = getHostname(responseUrl) ?? undefined;
    const registrableDomain = getRegistrableDomain(hostname) ?? undefined;
    const party = classifyHostnameParty(hostname, firstPartyHostname);
    // Status and request identity are already observed by the response event.
    // Retain them before any asynchronous header/destination read can stall.
    // Empty metadata here is not proof that no Set-Cookie header was sent.
    const retainedUrl = retainIdentityUrl(responseUrl);
    const responseEvent: NetworkResponseEvent = {
      eventId: nextId("resp"), eventType: "network_response", requestId, metadataCapture: "pending",
      ...(requestEvent?.sharedRequestId ? { sharedRequestId: requestEvent.sharedRequestId } : {}),
      timestampMs: elapsed(input.scanStartedAtMs), sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO, consentStateAtTime: "pre_consent", pagePhase: "initial_navigation",
      url: retainedUrl, responseUrl: retainedUrl, hostname, registrableDomain,
      firstParty: party === "first_party", thirdParty: party === "third_party",
      topLevelUrl: page.url() === "about:blank" ? input.normalizedUrl : page.url(),
      documentUrl: requestEvent?.documentUrl, evidenceRefs: [], confidence: 0.95, directVsInferred: "direct",
      status: response.status(), setCookieHeaders: [], setCookieMetadata: [], cookieNamesSet: [],
      ...(response.headers()["cf-mitigated"] === "challenge" ? { responseHeaders: { cfMitigated: "challenge" as const } } : {}),
      cacheHeaders: {}, accessControlHeaders: {},
    };
    networkResponseEvents.push(responseEvent);
    let headersComplete = true;
    const headers = await response.allHeaders().catch(() => { headersComplete = false; return response.headers(); });
    // Retain the bounded main-frame navigation chain, including cross-registrable-domain
    // canonical redirects such as allegro.com -> allegro.pl. Subresources and child
    // frames remain excluded from target infrastructure attribution.
    if (shouldRetainTargetInfrastructureSignals({ isMainFrame: requestEvent?.isMainFrame === true })) {
      retainTargetInfrastructureSignals({
        headers,
        providers: targetInfrastructureProviders,
        signalCodes: targetInfrastructureSignalCodes,
      });
    }
    const setCookieHeaders = await response.headerValues("set-cookie").catch(() => {
      headersComplete = false;
      const setCookieHeader = headers["set-cookie"];
      return setCookieHeader ? [setCookieHeader] : [];
    });
    const fixtureSetCookieHeaders = (input.routeFulfillers ?? [])
      .filter((fulfiller) => fulfiller.urlPattern.test(responseUrl))
      .flatMap((fulfiller) => fulfiller.setCookieHeaders ?? []);
    const effectiveSetCookieHeaders = [...setCookieHeaders, ...fixtureSetCookieHeaders];
    if (responseCaptureFinalized) return;
    const setCookieMetadata = setCookieHeaders
      .concat(fixtureSetCookieHeaders)
      .map((header) => parseSetCookieMetadata(header, hostname, firstPartyHostname))
      .filter((metadata): metadata is SetCookieMetadata => Boolean(metadata))
      .filter((metadata) => isValidSetCookieDomainForResponse(metadata.domain, hostname));
    const safeHeaders = { ...responseEvent.responseHeaders, ...safeResponseHeaders(headers) };
    if (safeHeaders.location) safeHeaders.location = retainIdentityUrl(safeHeaders.location, responseUrl);
    const timing = responseTiming(response);
    Object.assign(responseEvent, {
      metadataCapture: headersComplete ? "complete" : "limited",
      normalizedUrl: normalizeUrlSafely(retainedUrl),
      status: response.status(),
      contentType: headers["content-type"],
      mimeType: headers["content-type"],
      setCookieHeaders: effectiveSetCookieHeaders.map(redactSetCookieHeader),
      setCookieMetadata,
      cookieNamesSet: setCookieMetadata.map((metadata) => metadata.name),
      networkDestination: requestEvent?.networkDestination,
      networkConnection: requestEvent?.networkConnection,
      responseHeaders: safeHeaders,
      cacheHeaders: pickHeaders(headers, ["cache-control", "expires"]),
      locationRedirectHeader: safeHeaders.location,
      accessControlHeaders: pickHeaders(headers, [
        "access-control-allow-origin",
        "access-control-allow-credentials",
        "access-control-expose-headers",
      ]),
      timing,
    });
    const enrichment = retainDirectResponseWithOptionalEnrichment({
      rows: networkResponseEvents, direct: responseEvent, finalized: () => responseCaptureFinalized,
      enrichments: [
        async commit => {
          const sizes = await response.request().sizes().then(normalizeResponseSizes).catch(() => undefined);
          if (sizes) commit({ sizes });
        },
        async commit => {
          // Playwright binds serverAddr to this exact response/request,
          // including redirects. Never correlate destinations by URL.
          const result = await captureResponseDestination(response);
          if (requestEvent) {
            const networkConnection = {
              source: "response_request_binding" as const, status: result.status,
              requestId: requestEvent.requestId,
              redirectedFromRequestId: request.redirectedFrom() ? requestIds.get(request.redirectedFrom()!) : undefined,
              fromServiceWorker: result.fromServiceWorker,
            };
            commit({ networkConnection }, () => {
              requestEvent.networkConnection = networkConnection;
              if ("connectionId" in result && typeof result.connectionId === "number") {
                proxyDestinations?.track(requestEvent.requestId, result.connectionId, responseUrl);
              }
            });
          }
          const networkDestination = await enrichNetworkDestination(result.destination);
          if (networkDestination) commit({ networkDestination }, () => {
            if (requestEvent) requestEvent.networkDestination = networkDestination;
          });
        },
      ],
    });

    for (const cookieMetadata of setCookieMetadata) {
      const initiatorChain = boundedInitiatorChain([
        ...(requestEvent?.initiatorStack ?? []),
        requestEvent?.responsibleScriptUrl,
      ]);
      const setterScriptUrl = graphCapture ? undefined : boundedInitiatorUrl(requestEvent?.responsibleScriptUrl) ??
        initiatorChain.find((value) => /^https?:\/\//i.test(value));
      const knowledge = resolveCanonicalCookieKnowledge(cookieMetadata.name, {
        purposePolicyVersion: COOKIE_PURPOSE_POLICY,
        cookieDomain: cookieMetadata.domain ?? hostname,
      });
      const cookieParty = classifyCookieParty(cookieMetadata.domain ?? hostname, firstPartyHostname);
      const cookieEvent: CookieEvent = {
        eventId: nextId("cookie"),
        eventType: "cookie",
        timestampMs: elapsed(input.scanStartedAtMs),
        sourceScanner: SOURCE_SCANNER,
        scenario: SCENARIO,
        consentStateAtTime: "pre_consent",
        pagePhase: "initial_navigation",
        url: responseUrl,
        hostname,
        registrableDomain,
        firstParty: party === "first_party",
        thirdParty: party === "third_party",
        topLevelUrl: page.url() === "about:blank" ? input.normalizedUrl : page.url(),
        documentUrl: request.frame().url() === "about:blank" ? undefined : request.frame().url(),
        evidenceRefs: [{ refId: `ref_${responseEvent.eventId}`, eventId: responseEvent.eventId }],
        confidence: 0.95,
        directVsInferred: "direct",
        cookieName: cookieMetadata.name,
        cookieDomain: cookieMetadata.domain ?? hostname,
        cookiePath: cookieMetadata.path,
        expires: cookieMetadata.expires,
        maxAge: cookieMetadata.maxAge,
        sameSite: cookieMetadata.sameSite,
        secure: cookieMetadata.secure,
        httpOnly: cookieMetadata.httpOnly,
        sourceRequestId: requestId,
        sourceResponseEventId: responseEvent.eventId,
        setByThirdPartyScript: Boolean(setterScriptUrl &&
          classifyParty(setterScriptUrl, page.url() === "about:blank" ? input.normalizedUrl : page.url()) === "third_party"),
        setterScriptUrl,
        initiatorChain,
        lifespanSeconds: cookieLifespanSeconds(cookieMetadata, Date.now()),
        lifespanSource: cookieLifespanSource(cookieMetadata),
        description: knowledge.description,
        dataTypes: knowledge.dataTypes,
        cookieParty,
        vendorAssociated: false,
        cookiePurpose: canonicalCookiePurpose(knowledge.category),
        cookieClassification: resolveCanonicalCookieClassification(cookieMetadata.name, { cookieDomain: cookieMetadata.domain ?? hostname }),
        cookieEssentiality: knowledge.essentiality,
        cookieEssentialityConfidence: knowledge.essentiality === "unknown" ? undefined : 0.98,
        cookieEssentialityReasonCodes: knowledge.category === "unknown"
          ? [knowledge.documentedPurposes?.length ? "canonical_cookie_purpose_unresolved" : "canonical_cookie_knowledge_no_match", `cookie_purpose_policy:${COOKIE_PURPOSE_POLICY}`]
          : [`canonical_cookie_kb:${knowledge.category}`, `cookie_purpose_policy:${COOKIE_PURPOSE_POLICY}`],
        cookieClassificationBasis: ["set_cookie_header", `canonical_cookie_kb:${knowledge.category}`],
        operation: "set_cookie_header",
        valueRedacted: true,
      };
      cookieEvents.push(cookieEvent);
      vendorResolverInputs.push({
        ...resolverInputForEvent(cookieEvent, cookieMetadata.name),
        type: "cookie",
        cookieName: cookieMetadata.name,
        hostname: cookieMetadata.domain ?? hostname,
        matchSource: "set_cookie",
      });
    }
    await enrichment;
  }

  function retainIdentityUrl(value: string, base?: string) {
    const safe = retainedIdentityEndpoint(value, base);
    if (input.runtimeGraph?.localGpcIdentity === undefined) return safe;
    return retainExpandedIdentityEndpoint(retainBeaconRequestUrl(safe, base), base);
  }
}

async function readSecurityChallengeMarkers(page: Page) {
  const text = await page.locator("body").innerText({ timeout: 600 }).catch(() => null);
  if (text === null) return "body_read_failed";
  const normalized = text.replace(/\s+/g, " ").trim().slice(0, 4_000);
  if (normalized.length > 1_200 && normalized.split(/\s+/).length > 170) return "substantive_body";
  return /checking (?:your )?browser|verify (?:you are|that you(?:'|’)re) human|performing security verification|cloudflare ray id|press and hold.{0,100}verif|security (?:check|challenge)|just a moment/i.test(normalized)
    ? "challenge_markers_detected"
    : "challenge_markers_absent";
}

async function waitForPassiveRuntimeDocumentReadiness(
  page: Page,
  timeoutMs: number,
): Promise<boolean> {
  if (timeoutMs <= 0) return false;
  const handle = await page.waitForFunction(() => {
    if (document.readyState === "interactive" || document.readyState === "complete") return true;
    const body = document.body;
    if (!body) return false;
    const text = (body.innerText || body.textContent || "").replace(/\s+/g, " ").trim();
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    return text.length >= 120 || wordCount >= 24 || body.querySelectorAll("*").length >= 8;
  }, undefined, {
    polling: 50,
    timeout: timeoutMs,
  }).catch(() => null);
  if (!handle) return false;
  await handle.dispose().catch(() => undefined);
  return true;
}

function boundedPreConsentTimingBreakdown(
  entries: NonNullable<ScanModuleRun["timingBreakdown"]>,
): NonNullable<ScanModuleRun["timingBreakdown"]> {
  if (entries.length <= 40) return entries;
  const redundantConsolidatedChildLabels = new Set([
    "page evidence: storage snapshot",
    "page evidence: script inventory",
    "page evidence: iframe inventory",
    "page evidence: browser API access",
    "page evidence: collection surfaces",
    "page evidence: body text",
  ]);
  const compacted = entries.filter((entry) => !redundantConsolidatedChildLabels.has(entry.label));
  if (compacted.length <= 40) return compacted;

  const requiredIndexes = new Set<number>();
  compacted.forEach((entry, index) => {
    if (
      /^(?:browser launch|browser context|page navigation|passive evidence quiet wait|runtime loading document settle|network idle wait|page evidence: consent UI|early screenshot capture|early consent control geometry|page evidence: consent UI CMP recapture|consent gate|bounded same-session consent packet recovery total|late consent control screenshot|DOM artifact write)/.test(entry.label)
    ) {
      requiredIndexes.add(index);
    }
  });
  for (let index = compacted.length - 1; index >= 0 && requiredIndexes.size < 40; index -= 1) {
    requiredIndexes.add(index);
  }
  return compacted.filter((_entry, index) => requiredIndexes.has(index)).slice(0, 40);
}

async function recordTiming<T>(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  label: string,
  detail: string,
  run: () => Promise<T>,
  outcomeFromResult?: (result: T) => NonNullable<ScanModuleRun["timingBreakdown"]>[number]["outcome"],
): Promise<T> {
  const startedAtMs = Date.now();
  let outcome: NonNullable<ScanModuleRun["timingBreakdown"]>[number]["outcome"] = "completed";
  try {
    const result = await run();
    outcome = outcomeFromResult?.(result) ?? "completed";
    return result;
  } catch (error) {
    outcome = "failed";
    throw error;
  } finally {
    timingBreakdown.push({
      label,
      detail,
      durationMs: Date.now() - startedAtMs,
      outcome,
    });
  }
}

async function recordParentTiming<T>(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  label: string,
  detail: string,
  run: () => Promise<T>,
): Promise<T> {
  const startedAtMs = Date.now();
  const timingIndex = timingBreakdown.length;
  timingBreakdown.push({ label, detail, durationMs: 0 });
  try {
    return await run();
  } catch (error) {
    timingBreakdown[timingIndex] = {
      label,
      detail,
      durationMs: Date.now() - startedAtMs,
      outcome: "failed",
    };
    throw error;
  } finally {
    if (timingBreakdown[timingIndex]?.outcome !== "failed") {
      timingBreakdown[timingIndex] = {
        label,
        detail,
        durationMs: Date.now() - startedAtMs,
        outcome: "completed",
      };
    }
  }
}

async function recordBoundedTiming<T>(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  label: string,
  detail: string,
  timeoutMs: number,
  run: () => Promise<T>,
  fallback: () => T,
): Promise<T> {
  const startedAtMs = Date.now();
  let outcome: NonNullable<ScanModuleRun["timingBreakdown"]>[number]["outcome"] = "completed";
  let failureMessage: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (timeoutMs <= 0) {
      outcome = "timed_out";
      return fallback();
    }
    return await Promise.race([
      run(),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => {
          outcome = "timed_out";
          resolve(fallback());
        }, timeoutMs);
      }),
    ]);
  } catch (error) {
    outcome = "failed";
    failureMessage = errorMessageFromUnknown(error).replace(/\s+/g, " ").slice(0, 300);
    return fallback();
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
    const outcomeDetail =
      outcome === "completed"
        ? detail
        : `${detail} (${outcome === "timed_out"
          ? `timed out after ${timeoutMs}ms`
          : `failed; fallback evidence retained${failureMessage ? `: ${failureMessage}` : ""}`}).`;
    timingBreakdown.push({
      label,
      detail: outcomeDetail,
      durationMs: Date.now() - startedAtMs,
      outcome,
    });
  }
}

function recordInstantTiming(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  label: string,
  detail: string,
): void {
  timingBreakdown.push({
    label,
    detail,
    durationMs: 0,
    outcome: /\bskipp?ed\b/i.test(label) ? "skipped" : "completed",
  });
}

function visualCaptureTimingOutcome(
  capture: VisualCaptureSummary,
): NonNullable<ScanModuleRun["timingBreakdown"]>[number]["outcome"] {
  if (capture.status === "placeholder" || capture.status === "unavailable") return "failed";
  return capture.notes.some((note) => /recover|fallback|retr(?:y|ies)/i.test(note))
    ? "recovered"
    : "completed";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isContextClosedError(error: unknown): boolean {
  return /target page, context or browser has been closed|browser has been closed|context has been closed/i.test(errorMessage(error));
}

function emptyStorageSnapshot(scanStartedAtMs: number, url: string): StorageSnapshot {
  return {
    scenario: SCENARIO,
    artifactId: "storage_snapshot_pre_consent",
    capturedAtMs: elapsed(scanStartedAtMs),
    consentStateAtTime: "pre_consent",
    url,
    localStorage: {},
    sessionStorage: {},
    localStorageKeys: [],
    sessionStorageKeys: [],
    valuesRedacted: true,
    evidenceRefs: [],
  };
}

function emptyConsentUiObservation(scanStartedAtMs: number, documentUrl: string): ConsentUiObservation {
  return {
    observationId: "consent_ui_pre_consent",
    observedAtMs: elapsed(scanStartedAtMs),
    documentUrl,
    captureStatus: "incomplete",
    inventoryOutcome: "timed_out",
    captureDiagnostics: {
      completedChannels: [],
      timedOutChannels: ["accessibility_tree", "dom_inventory"],
      failedChannels: [],
    },
    likelyPresent: false,
    basis: ["bounded_capture_timeout_or_failure"],
    textExcerpt: "",
    layerInspected: "unknown",
    visibleChoiceLabels: [],
    defaultToggleStatesObserved: null,
    nonEssentialDefaultsOff: null,
    defaultTogglePurposeLabels: [],
    necessaryPreferenceSelectionObserved: null,
    necessaryPreferenceLabels: [],
    precheckedOptionalPurposeCount: 0,
    precheckedOptionalPurposeLabels: [],
    acceptControlObserved: false,
    rejectControlObserved: false,
    managePreferencesControlObserved: false,
    controls: [],
    inventoryDiagnostics: {
      candidateContainerCount: 0,
      candidateControlCount: 0,
      retainedControlCount: 0,
      inventorySources: [],
      candidateLabels: [],
      rejectionReasons: ["timing_expired_before_controls_surfaced"],
      timingMarkers: ["bounded_capture_timeout_or_failure"],
    },
    evidenceRefs: [],
    confidence: 0.4,
  };
}

function isIncompleteConsentUiCapture(observation: ConsentUiObservation): boolean {
  const completedChannels = observation.captureDiagnostics?.completedChannels ?? [];
  const timedOutChannels = observation.captureDiagnostics?.timedOutChannels ?? [];
  const failedChannels = observation.captureDiagnostics?.failedChannels ?? [];
  const completedTypedInventory = completedChannels.some((channel) =>
    channel === "dom_inventory" || channel === "accessibility_tree"
  );
  const typedInventoryIncomplete = !completedTypedInventory && (
    timedOutChannels.some((channel) => channel === "dom_inventory" || channel === "accessibility_tree") ||
    failedChannels.some((channel) => channel === "dom_inventory" || channel === "accessibility_tree")
  );

  const activeTypedInventoryFailure = timedOutChannels.some((channel) =>
    channel === "dom_inventory" || channel === "accessibility_tree"
  ) || failedChannels.some((channel) =>
    channel === "dom_inventory" || channel === "accessibility_tree"
  );
  const blockingInaccessibleFrame =
    observation.inventoryOutcome === "frame_inaccessible" &&
    (observation.inventoryDiagnostics?.blockingInaccessibleFrameCount ?? 1) > 0;
  const pairedSameSessionCompletion =
    completedTypedInventory &&
    !activeTypedInventoryFailure &&
    !blockingInaccessibleFrame &&
    (observation.inventoryOutcome === "complete_empty" || observation.inventoryOutcome === "complete_with_controls") &&
    observation.basis.some((basis) =>
      basis === "inventory:paired_settled_frame_completed" ||
      basis === "recapture:paired_settled_frame_typed_controls"
    );
  if (pairedSameSessionCompletion || isVerifiedTerminalConsentPacket(observation)) {
    return false;
  }

  const retainedIncompleteBasis = observation.basis.some((basis) =>
    basis === "bounded_capture_timeout_or_failure" ||
    basis === "inventory:probe_failed" ||
    basis === "inventory:rapid_dom_timed_out" ||
    basis === "inventory:rapid_dom_failed" ||
    basis === "recapture:post_settle_inventory_incomplete" ||
    basis === "recapture:post_settled_screenshot_inventory_incomplete"
  );
  const finalInventoryIncompleteBasis = observation.basis.some((basis) =>
    basis === "recapture:post_settle_inventory_incomplete" ||
    basis === "recapture:post_settled_screenshot_inventory_incomplete"
  );

  return blockingInaccessibleFrame ||
    (activeTypedInventoryFailure && (!completedTypedInventory || finalInventoryIncompleteBasis)) ||
    (observation.captureStatus === "incomplete" && !completedTypedInventory) ||
    typedInventoryIncomplete ||
    (!completedTypedInventory && retainedIncompleteBasis);
}

export function canMarkSettledConsentInventoryCompleted(
  observation: ConsentUiObservation,
): boolean {
  return !observation.basis.includes("settled_control_inventory_completed") &&
    !observation.basis.includes("recapture:post_settle_inventory_incomplete") &&
    !observation.basis.includes("recapture:post_settled_screenshot_inventory_incomplete") &&
    !observation.basis.includes("geometry_capture_unavailable") &&
    !isIncompleteConsentUiCapture(observation);
}

export function shouldRunImmediateStructuredConsentRecovery(
  observation: ConsentUiObservation | undefined,
): boolean {
  return Boolean(
    observation &&
    isIncompleteConsentUiCapture(observation) &&
    !hasSufficientFirstLayerConsentControls(observation),
  );
}

export function shouldRunBoundedSameSessionConsentPacketRecovery(input: {
  observation: ConsentUiObservation;
  representativeScreenshotAvailable: boolean;
}): boolean {
  const completedChannels = input.observation.captureDiagnostics?.completedChannels ?? [];
  const terminalPacketCompletion = isVerifiedTerminalConsentPacket(input.observation);
  const geometryCompleted =
    completedChannels.includes("geometry") &&
    input.observation.inventoryOutcome !== "geometry_unavailable" &&
    input.observation.inventoryOutcome !== "document_mismatch" &&
    (terminalPacketCompletion || !input.observation.basis.some((basis) =>
        basis === "geometry_capture_unavailable" ||
        basis === "geometry:incomplete_not_authoritative" ||
        basis === "geometry:document_mismatch_not_authoritative"
      ));
  return isIncompleteConsentUiCapture(input.observation) ||
    !geometryCompleted ||
    !input.representativeScreenshotAvailable;
}

export function isStableConsentProofPacket(input: {
  geometryArtifactWritten: boolean;
  observation: ConsentUiObservation;
  representativeScreenshotAvailable: boolean;
}): boolean {
  return input.geometryArtifactWritten &&
    input.representativeScreenshotAvailable &&
    !shouldRunBoundedSameSessionConsentPacketRecovery({
      observation: input.observation,
      representativeScreenshotAvailable: input.representativeScreenshotAvailable,
    });
}

async function recoverIncompleteConsentUiObservation(input: {
  page: Page;
  scanStartedAtMs: number;
  timeoutMs: number;
}): Promise<ConsentUiObservation> {
  const startedAtMs = Date.now();
  const rapidTimeoutMs = Math.min(1_250, Math.max(500, Math.floor(input.timeoutMs * 0.4)));
  const rapidObservation = await readRapidFirstLayerConsentUiObservation(
    input.page,
    input.scanStartedAtMs,
    rapidTimeoutMs,
    "retry",
  );
  if (hasSufficientFirstLayerConsentControls(rapidObservation)) {
    return annotateConsentUiObservation(
      rapidObservation,
      "inventory:immediate_timeout_recovery_dom",
    );
  }

  const remainingMs = input.timeoutMs - (Date.now() - startedAtMs);
  if (remainingMs < 500) {
    return annotateConsentUiObservation(
      rapidObservation,
      "inventory:immediate_timeout_recovery_partial",
    );
  }
  const accessibilityObservation = await detectConsentUi(
    input.page,
    input.scanStartedAtMs,
    0,
    {
      accessibilityOnly: true,
      accessibilityTimeoutMs: Math.min(1_500, remainingMs),
    },
  );
  return annotateConsentUiObservation(
    mergeConsentUiObservations(
      rapidObservation,
      accessibilityObservation,
      "inventory:immediate_timeout_recovery_channels",
    ),
    "inventory:immediate_timeout_recovery_completed",
  );
}

export function reconcileConsentUiRecapture(input: {
  current: ConsentUiObservation;
  candidate: ConsentUiObservation;
  strongerBasis: string;
  completedWithoutControlsBasis: string;
}): {
  observation: ConsentUiObservation;
  strongerEvidenceRetained: boolean;
  completedNegativeRetained: boolean;
} {
  if (isStrongerConsentUiObservation(input.candidate, input.current)) {
    return {
      observation: mergeConsentUiObservations(input.current, input.candidate, input.strongerBasis),
      strongerEvidenceRetained: true,
      completedNegativeRetained: false,
    };
  }
  if (isIncompleteConsentUiCapture(input.current) && !isIncompleteConsentUiCapture(input.candidate)) {
    // A completed negative in one channel cannot erase a positive from an
    // independent channel in the same verified document. Later explicit
    // geometry visibility/conflict reconciliation remains authoritative.
    if (input.current.controls.some(control => control.visible === true) &&
      input.current.documentIdentity?.token && input.candidate.documentIdentity?.token &&
      input.current.documentUrl === input.candidate.documentUrl &&
      input.current.documentIdentity.source === input.candidate.documentIdentity.source &&
      input.current.documentIdentity.token === input.candidate.documentIdentity.token) {
      return {
        observation: {
          ...mergeConsentUiObservations(input.current, input.candidate,
            "recapture:completed_negative_preserved_same_document_controls"),
          captureStatus: input.current.captureStatus,
          inventoryOutcome: input.current.inventoryOutcome,
        },
        strongerEvidenceRetained: true,
        completedNegativeRetained: false,
      };
    }
    return {
      observation: annotateConsentUiObservation(input.candidate, input.completedWithoutControlsBasis),
      strongerEvidenceRetained: false,
      completedNegativeRetained: true,
    };
  }
  return {
    observation: input.current,
    strongerEvidenceRetained: false,
    completedNegativeRetained: false,
  };
}

export function reconcilePostSettleConsentUiObservation(input: {
  current: ConsentUiObservation;
  candidate: ConsentUiObservation;
}): ConsentUiObservation {
  const completedChannels = input.candidate.captureDiagnostics?.completedChannels ?? [];
  const timedOutChannels = input.candidate.captureDiagnostics?.timedOutChannels ?? [];
  const failedChannels = input.candidate.captureDiagnostics?.failedChannels ?? [];
  const completedTypedInventory = (["dom_inventory", "accessibility_tree"] as const).some((channel) =>
    completedChannels.includes(channel) &&
    !timedOutChannels.includes(channel) &&
    !failedChannels.includes(channel)
  );
  if (!completedTypedInventory) {
    return annotateConsentUiObservation(
      input.current,
      "recapture:post_settle_inventory_incomplete",
    );
  }
  return annotateConsentUiObservation(
    mergeConsentUiObservations(
      input.current,
      input.candidate,
      "recapture:post_settle_dom_inventory",
    ),
    "settled_control_inventory_completed",
  );
}

function resolverInputForEvent(
  event: RuntimeEvidenceEvent,
  label?: string,
): Pick<
  VendorResolverInput,
  | "evidenceId"
  | "evidenceRef"
  | "sourceEventType"
  | "sourceScanner"
  | "scenario"
  | "consentStateAtTime"
> {
  return {
    evidenceId: event.eventId,
    evidenceRef: {
      refId: `ref_${event.eventId}`,
      eventId: event.eventId,
      eventType: event.eventType,
      label,
      url: event.url,
    },
    sourceEventType: event.eventType,
    sourceScanner: event.sourceScanner,
    scenario: event.scenario,
    consentStateAtTime: event.consentStateAtTime,
  };
}

async function captureCmpRuntimeProbeInputs(input: {
  page: Page;
  storageSnapshot?: StorageSnapshot;
  scanStartedAtMs: number;
  onConfigurationReadiness?:(value:{url:string;token:string;apis:string[]})=>void;
}): Promise<VendorResolverInput[]> {
  // Reuse the canonical library inside the same bounded DOM/global pass.
  // A reviewed marker must not also need a scanner-local keyword whitelist.
  const exactMarkers = KNOWN_CMP_REGISTRY.flatMap(entry => entry.domSelectors ?? [])
    .filter(selector => /^[.#][\w-]+$/.test(selector)).map(selector => selector.slice(1));
  const exactGlobals = KNOWN_CMP_REGISTRY.flatMap(entry => entry.globalNames ?? [])
    .filter(name => !name.includes("."));
  const configurationApis=KNOWN_CMP_REGISTRY.flatMap(entry=>entry.passiveConfigurationApi?[entry.passiveConfigurationApi]:[]);
  const before={url:input.page.url(),documentIdentity:currentBrowserDocumentIdentity(input.page)};
  const observed = await input.page.evaluate(({ exactMarkers, exactGlobals, configurationApis }) => {
    const knownMarkers = new Set(exactMarkers), knownGlobals = new Set(exactGlobals);
    const markerPattern =
      /(consent|cookie|cmp|privacy|drupal|eu_cookie_compliance|sliding-popup|onetrust|optanon|didomi|truste|trustarc|usercentrics|cookiebot|cybot|sourcepoint|sp_message|osano|ketch|quantcast|iubenda|termly|cookieyes|cky|coi)|^(?:ensNotifyBanner|ensModalWrapper|tcf2__ensNotifyBanner|tcf2__ensModalWrapper|ccm-root|ccm-widget)$/i;
    const globalNames = Object.getOwnPropertyNames(window)
      .filter((name) => markerPattern.test(name) || knownGlobals.has(name))
      .slice(0, 150);
    const drupalSettings = (window as typeof window & {
      drupalSettings?: Record<string, unknown>;
    }).drupalSettings;
    if (drupalSettings && typeof drupalSettings.eu_cookie_compliance === "object") {
      globalNames.push("drupalSettings.eu_cookie_compliance");
    }
    const selectors = new Set<string>();
    for (const element of Array.from(document.querySelectorAll("[id],[class]")).slice(0, 1_000)) {
      const id = element.getAttribute("id");
      if (id && (markerPattern.test(id) || knownMarkers.has(id))) {
        selectors.add(`#${CSS.escape(id)}`);
      }
      for (const className of Array.from(element.classList)) {
        if (markerPattern.test(className) || knownMarkers.has(className)) {
          selectors.add(`.${CSS.escape(className)}`);
        }
      }
      if (selectors.size >= 150) {
        break;
      }
    }
    // Read callable data descriptors only, in the already-required probe. A
    // root object or wrapper stub is not the registered configuration method.
    const callableApis=configurationApis.filter(path=>{
      let candidate:unknown=window;
      const parts=path.split('.');
      for(const [position,part] of parts.entries()) {
        if(!candidate || (typeof candidate!=="object" && typeof candidate!=="function"))return false;
        let owner:object|null=candidate,descriptor=Object.getOwnPropertyDescriptor(owner,part);
        if(position===parts.length-1)for(let depth=0;!descriptor && owner && depth<4;depth++) {
          owner=Object.getPrototypeOf(owner);
          if(owner===Object.prototype || owner===Function.prototype)break;
          if(owner)descriptor=Object.getOwnPropertyDescriptor(owner,part);
        }
        if(!descriptor || !("value" in descriptor))return false;
        candidate=descriptor.value;
      }
      return typeof candidate==="function";
    });
    return {
      globalNames,
      selectors: [...selectors],
      callableApis,
    };
  }, { exactMarkers, exactGlobals, configurationApis }).catch(() => ({ globalNames: [], selectors: [],callableApis:[] }));
  if(before.documentIdentity?.token && sameDocumentCaptureBinding(before,{url:input.page.url(),documentIdentity:currentBrowserDocumentIdentity(input.page)}))
    input.onConfigurationReadiness?.({url:before.url,token:before.documentIdentity.token,apis:observed.callableApis});

  const storageKeys = unique([
    ...(input.storageSnapshot?.localStorageKeys ?? []),
    ...(input.storageSnapshot?.sessionStorageKeys ?? []),
  ]).slice(0, 150);
  const result: VendorResolverInput[] = [];
  for (const globalName of observed.globalNames) {
    const eventId = `cmp_global_${safeEvidenceId(globalName)}`;
    result.push({
      evidenceId: eventId,
      evidenceRef: {
        refId: `ref_${eventId}`,
        eventId,
        eventType: "cmp_runtime_probe",
        label: globalName,
      },
      type: "cmp_runtime",
      globalName,
      sourceEventType: "cmp_runtime_probe",
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      consentStateAtTime: "pre_consent",
      matchSource: "cmp_runtime_probe",
    });
  }
  for (const domSelector of observed.selectors) {
    const eventId = `cmp_dom_${safeEvidenceId(domSelector)}`;
    result.push({
      evidenceId: eventId,
      evidenceRef: {
        refId: `ref_${eventId}`,
        eventId,
        eventType: "cmp_runtime_probe",
        label: domSelector,
      },
      type: "cmp_runtime",
      domSelector,
      sourceEventType: "cmp_runtime_probe",
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      consentStateAtTime: "pre_consent",
      matchSource: "cmp_runtime_probe",
    });
  }
  for (const storageKey of storageKeys) {
    const eventId = `cmp_storage_${safeEvidenceId(storageKey)}`;
    result.push({
      evidenceId: eventId,
      evidenceRef: {
        refId: `ref_${eventId}`,
        eventId,
        eventType: "storage_snapshot",
        label: storageKey,
      },
      type: "cmp_runtime",
      storageKey,
      sourceEventType: "storage_snapshot",
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      consentStateAtTime: "pre_consent",
      matchSource: "storage_key",
    });
  }
  return result;
}

function buildCmpRuntimeObservations(
  vendorResolverInputs: VendorResolverInput[],
  scanStartedAtMs: number,
): CmpRuntimeObservation[] {
  const cmpVendorObservations = resolveVendorObservations(vendorResolverInputs)
    .filter((observation) => observation.purpose === "consent_management");

  return cmpVendorObservations.map((observation) => {
    const signals: CmpRuntimeObservation["signals"] = [];
    for (const source of observation.matchSources) {
      const signalType = signalTypeForMatchSource(
        source.source,
        source.matchedField,
      );
      if (!signalType || !source.matchedValueRedacted) {
        continue;
      }
      signals.push({
        signalType,
        matchedField: source.matchedField,
        matchedValueRedacted: source.matchedValueRedacted,
        ...(source.sourceEventId ? { sourceEventId: source.sourceEventId } : {}),
        ...(source.sourceEventType ? { sourceEventType: source.sourceEventType } : {}),
        ...(source.source === "network_request" ||
          source.source === "network_response" ||
          source.source === "script_url" ||
          source.source === "iframe_url"
          ? { url: source.matchedValueRedacted }
          : {}),
        resolverBasis: source.resolverBasis,
        confidence: source.confidence,
      });
    }
    return {
      observationId: `cmp_runtime_${safeEvidenceId(observation.observationId)}`,
      observedAtMs: elapsed(scanStartedAtMs),
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      consentStateAtTime: "pre_consent" as const,
      vendorObservationId: observation.observationId,
      entity: observation.entity,
      vendor: observation.vendor,
      product: observation.product,
      signals,
      evidenceRefs: observation.matchedEvidenceRefs,
      confidence: observation.confidence,
      directVsInferred: "direct" as const,
    };
  });
}

function signalTypeForMatchSource(
  source: string,
  matchedField: string,
): CmpRuntimeObservation["signals"][number]["signalType"] | undefined {
  if (source === "cmp_runtime_probe") {
    if (matchedField === "global_name") {
      return "global";
    }
    if (matchedField === "dom_selector") {
      return "dom_selector";
    }
    return undefined;
  }
  if (source === "storage_key") {
    return "storage_key";
  }
  if (source === "cookie_name" || source === "set_cookie" || source === "request_cookie") {
    return "cookie_name";
  }
  if (source === "script_url") {
    return "script_url";
  }
  if (source === "network_request" || source === "network_response") {
    return "network_request";
  }
  return undefined;
}

type ConsolidatedPageEvidenceSnapshot = {
  domTextCapture?:RuntimeTextCapture;
  documentLanguage?:string;
  workAllocation?: { version: string; inspectedFieldCount: number; totalFieldCandidates: number; discoveredAnchorCount: number;
    inspectedPolicyLinks: number; linkDiscoveryTruncated: boolean; localStorageKeyCount: number; sessionStorageKeyCount: number };
  documentReadyState: DocumentReadyState;
  siteIntegrityObservation?: SiteIntegrityObservation;
  apiAccesses: Array<{ apiName: string; category: string; timestampMs: number }>;
  collectionCapture: CollectionSurfaceCaptureSnapshot;
  domText: string;
  frames: Array<{ name?: string; src?: string }>;
  localStorageEntries: Record<string, string>;
  localStorageKeys: string[];
  sessionStorageKeys: string[];
  storageOrigin: string;
  localStorageReadComplete: boolean;
  sessionStorageReadComplete: boolean;
  pageUrl: string;
  links: Array<{
    linkVisibility?: "visible" | "hidden";
    accessibleNameSource?: RetainedRenderedPolicyLink["accessibleNameSource"];
    documentLanguage?: string;
    domLocation: "footer" | "header" | "nav" | "body";
    href: string;
    linkText: string;
    selector?: string;
  }>;
  scripts: Array<{ async: boolean; defer: boolean; src?: string }>;
  sessionStorageEntries: Record<string, string>;
};

async function captureConsentProofPageEvidence(input: {
  normalizedUrl: string;
  page: Page;
  scanStartedAtMs: number;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
}): Promise<{
  siteIntegrityObservation?: SiteIntegrityObservation;
  apiAccesses: RuntimeEvidenceEvent[];
  formDestinationTrace?: import("@certscore/contracts").FormDestinationTrace;
  collectionSurfaceInventory?: CollectionSurfaceInventory;
  collectionSurfaceObservations: CollectionSurfaceObservation[];
  domText: string;
  domTextCapture?: DocumentBoundCapture<string>;
  frames: IframeEvent[];
  scripts: ScriptEvent[];
  storageSnapshot: StorageSnapshot;
  renderedPolicyLinks: RetainedRenderedPolicyLink[];
}> {
  const domTextCapture = await captureDocumentBoundValue({
    readBinding: () => ({ url: input.page.url(), documentIdentity: currentBrowserDocumentIdentity(input.page) }),
    scanStartedAtMs: input.scanStartedAtMs,
    capture: () => recordBoundedTiming(
      input.timingBreakdown,
      "page evidence: consent-proof text snapshot",
      "One bounded visible-text read supports consent-surface reconciliation without running the broader runtime inventory.",
      1_000,
      () => input.page.locator("body").innerText({ timeout: 900 }),
      () => "",
    ),
  });
  recordInstantTiming(
    input.timingBreakdown,
    "page evidence: non-consent inventory skipped",
    "Dedicated consent-proof lane leaves storage, script, iframe, browser-API, collection-surface, and policy-link capture to parallel evidence lanes.",
  );
  return {
    apiAccesses: [],
    collectionSurfaceInventory: undefined,
    collectionSurfaceObservations: [],
    domText: domTextCapture.value,
    domTextCapture,
    frames: [],
    scripts: [],
    storageSnapshot: emptyStorageSnapshot(input.scanStartedAtMs, input.normalizedUrl),
    renderedPolicyLinks: [],
  };
}

async function captureStartingPageText(page: Page, readBinding: () => DocumentCaptureBinding, scanStartedAtMs: number) {
  const snapshot = await captureBoundRuntimeTextSnapshot({
    capture: () => page.evaluate(() => ({
      domText: (document.body?.innerText ?? "").slice(0, 100_000),
      pageUrl: location.href,
      documentReadyState: document.readyState,
      documentLanguage: document.documentElement.lang,
      documentTitle: document.title.slice(0, 240),
    })),
    readBinding,
    scanStartedAtMs,
  });
  return snapshot.domTextCapture;
}

async function capturePostSettlePageEvidence(input: {
  readRuntimeTextBinding?: () => DocumentCaptureBinding;
  captureRenderedPolicyLinks: boolean;
  firstPartyHostname: string | undefined;
  captureSiteIntegrity?: false | "starting_page_main_document" | "additional_page_main_document";
  normalizedUrl: string;
  page: Page;
  scanStartedAtMs: number;
  skipLegacyFallbackAfterAtomicTimeout?: boolean;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
  onIncompleteCapture: (reason?: string) => void;
}): Promise<{
  siteIntegrityObservation?: SiteIntegrityObservation;
  apiAccesses: RuntimeEvidenceEvent[];
  formDestinationTrace?: import("@certscore/contracts").FormDestinationTrace;
  collectionSurfaceInventory?: CollectionSurfaceInventory;
  collectionSurfaceObservations: CollectionSurfaceObservation[];
  domText: string;
  domTextCapture?:RuntimeTextCapture;
  frames: IframeEvent[];
  scripts: ScriptEvent[];
  storageSnapshot: StorageSnapshot;
  renderedPolicyLinks: RetainedRenderedPolicyLink[];
}> {
  const readSnapshot=()=>input.readRuntimeTextBinding?captureBoundRuntimeTextSnapshot({
    capture:()=>captureConsolidatedPageEvidenceSnapshot(input.page,input.captureSiteIntegrity,input.captureRenderedPolicyLinks),
    readBinding:input.readRuntimeTextBinding, scanStartedAtMs:input.scanStartedAtMs,
  }):captureConsolidatedPageEvidenceSnapshot(input.page,input.captureSiteIntegrity,input.captureRenderedPolicyLinks);
  const snapshot = await recordBoundedTiming(
    input.timingBreakdown,
    "page evidence: consolidated snapshot",
    "One read-only main-document snapshot for storage keys, scripts, iframes, API probes, public collection surfaces, and bounded visible text.",
    2_500,
    readSnapshot,
    () => undefined,
  );
  if (snapshot) {
    recordInstantTiming(input.timingBreakdown, "runtime detail allocation", JSON.stringify(snapshot.workAllocation));
    if (snapshot.documentReadyState === "loading") input.onIncompleteCapture(RUNTIME_PAGE_INVENTORY_LOADING);
    for (const [label, detail] of [
      ["page evidence: storage snapshot", "Local/session storage keys retained by the consolidated snapshot."],
      ["page evidence: script inventory", "DOM script inventory retained by the consolidated snapshot."],
      ["page evidence: iframe inventory", "DOM iframe inventory retained by the consolidated snapshot."],
      ["page evidence: browser API access", "Browser API probe rows retained by the consolidated snapshot."],
      ["page evidence: collection surfaces", "Public form/input rows retained by the consolidated snapshot."],
      ["page evidence: body text", "Bounded visible DOM text retained by the consolidated snapshot."],
    ] as const) {
      recordInstantTiming(input.timingBreakdown, label, detail);
    }
    const evidence = consolidatedPageEvidenceFromSnapshot(snapshot, input);
    return input.captureRenderedPolicyLinks
      ? evidence
      : { ...evidence, renderedPolicyLinks: [] };
  }

  if (input.skipLegacyFallbackAfterAtomicTimeout) {
    for (const [label, detail] of [
      ["page evidence: storage snapshot", "Skipped legacy storage evaluation after the atomic main-document snapshot timed out."],
      ["page evidence: script inventory", "Skipped legacy script evaluation after the atomic main-document snapshot timed out."],
      ["page evidence: iframe inventory", "Skipped legacy iframe evaluation after the atomic main-document snapshot timed out."],
      ["page evidence: browser API access", "Skipped legacy browser-API evaluation after the atomic main-document snapshot timed out."],
      ["page evidence: collection surfaces", "Skipped legacy collection-surface evaluation after the atomic main-document snapshot timed out."],
      ["page evidence: body text", "Skipped legacy visible-text evaluation after the atomic main-document snapshot timed out."],
    ] as const) {
      recordInstantTiming(input.timingBreakdown, label, detail);
    }
    recordInstantTiming(
      input.timingBreakdown,
      "page evidence: consolidated fallback skipped",
      "Fast mode did not queue six separate renderer evaluations after the atomic snapshot timed out; one short consolidated retry preserves evidence when transient page contention clears.",
    );
    const retrySnapshot = await recordBoundedTiming(
      input.timingBreakdown,
      "page evidence: consolidated snapshot retry",
      "One short atomic retry preserves storage, script, iframe, browser-API, collection-surface, and text evidence without restoring the six-call legacy fallback.",
      1_000,
      readSnapshot,
      () => undefined,
    );
    if (retrySnapshot) recordInstantTiming(input.timingBreakdown, "runtime detail allocation", JSON.stringify(retrySnapshot.workAllocation));
    if (!retrySnapshot) input.onIncompleteCapture();
    else if (retrySnapshot.documentReadyState === "loading") input.onIncompleteCapture(RUNTIME_PAGE_INVENTORY_LOADING);
    const retryEvidence = retrySnapshot
      ? (() => {
          const evidence = consolidatedPageEvidenceFromSnapshot(retrySnapshot, input);
          return input.captureRenderedPolicyLinks
            ? evidence
            : { ...evidence, renderedPolicyLinks: [] };
        })()
      : {
          apiAccesses: [],
          collectionSurfaceInventory: undefined,
          collectionSurfaceObservations: [],
          domText: "",
          frames: [],
          scripts: [],
          storageSnapshot: emptyStorageSnapshot(input.scanStartedAtMs, input.normalizedUrl),
          renderedPolicyLinks: [],
        };
    const [frames, apiAccesses, renderedPolicyLinks] = await Promise.all([
      retryEvidence.frames.length > 0
        ? Promise.resolve(retryEvidence.frames)
        : recordBoundedTiming(
            input.timingBreakdown,
            "page evidence: bounded iframe fallback",
            "A bounded iframe-only read preserves embedded-content evidence when both atomic snapshots omit it.",
            750,
            () => captureIframeEvents(input.page, input.scanStartedAtMs, input.firstPartyHostname),
            () => [],
          ),
      retryEvidence.apiAccesses.length > 0
        ? Promise.resolve(retryEvidence.apiAccesses)
        : recordBoundedTiming(
            input.timingBreakdown,
            "page evidence: bounded browser API fallback",
            "A bounded browser-API-only read preserves installed runtime probes when both atomic snapshots omit them.",
            750,
            () => captureBrowserApiAccessEvents(input.page, input.scanStartedAtMs, input.normalizedUrl),
            () => [],
          ),
      !input.captureRenderedPolicyLinks
        ? Promise.resolve([])
        : retryEvidence.renderedPolicyLinks.length > 0
        ? Promise.resolve(retryEvidence.renderedPolicyLinks)
        : recordBoundedTiming(
            input.timingBreakdown,
            "page evidence: bounded rendered policy links fallback",
            "A bounded canonical link-only read preserves obvious privacy, cookie, and privacy-choice surfaces when both atomic snapshots omit them.",
            1_000,
            () => captureRenderedPolicyLinks(input.page),
            () => [],
          ),
    ]);
    return {
      ...retryEvidence,
      apiAccesses,
      frames,
      renderedPolicyLinks,
    };
  }

  const readBinding = input.readRuntimeTextBinding;
  const fallbackBinding = readBinding?.();
  const [storageSnapshot, scripts, frames, apiAccesses, collectionSurfaceInventory, text, renderedPolicyLinks] = await Promise.all([
    recordBoundedTiming(
      input.timingBreakdown,
      "page evidence: storage snapshot",
      "Legacy bounded storage-key capture retained after the consolidated snapshot was unavailable.",
      1_500,
      () => captureStorageSnapshot(input.page, input.scanStartedAtMs, input.normalizedUrl),
      () => emptyStorageSnapshot(input.scanStartedAtMs, input.normalizedUrl),
    ),
    recordBoundedTiming(
      input.timingBreakdown,
      "page evidence: script inventory",
      "Legacy bounded script inventory retained after the consolidated snapshot was unavailable.",
      1_500,
      () => captureScriptEvents(input.page, input.scanStartedAtMs, input.firstPartyHostname),
      () => [],
    ),
    recordBoundedTiming(
      input.timingBreakdown,
      "page evidence: iframe inventory",
      "Legacy bounded iframe inventory retained after the consolidated snapshot was unavailable.",
      1_500,
      () => captureIframeEvents(input.page, input.scanStartedAtMs, input.firstPartyHostname),
      () => [],
    ),
    recordBoundedTiming(
      input.timingBreakdown,
      "page evidence: browser API access",
      "Legacy bounded browser API probe capture retained after the consolidated snapshot was unavailable.",
      1_500,
      () => captureBrowserApiAccessEvents(input.page, input.scanStartedAtMs, input.normalizedUrl),
      () => [],
    ),
    recordBoundedTiming(
      input.timingBreakdown,
      "page evidence: collection surfaces",
      "Legacy bounded public collection-surface capture retained after the consolidated snapshot was unavailable.",
      1_500,
      () => captureCollectionSurfaceInventory(input.page, input.scanStartedAtMs, input.normalizedUrl),
      () => undefined,
    ),
    recordBoundedTiming<string | RuntimeTextCapture>(
      input.timingBreakdown,
      "page evidence: body text",
      "Legacy bounded visible-text capture retained after the consolidated snapshot was unavailable.",
      readBinding ? 2_000 : 2_500,
      () => readBinding ? captureStartingPageText(input.page, readBinding, input.scanStartedAtMs)
        : input.page.locator("body").innerText({ timeout: 2_000 }),
      () => "",
    ),
    input.captureRenderedPolicyLinks
      ? recordBoundedTiming(
          input.timingBreakdown,
          "page evidence: rendered policy links",
          "Bounded canonical policy-link inventory retained from the successfully rendered pre-consent document.",
          1_000,
          () => captureRenderedPolicyLinks(input.page),
          () => [],
        )
      : Promise.resolve([]),
  ]);
  recordInstantTiming(
    input.timingBreakdown,
    "page evidence: consolidated fallback",
    "The atomic snapshot was unavailable; legacy read-only evidence collectors retained coverage.",
  );
  const domTextCapture = typeof text !== "string" && fallbackBinding && readBinding &&
    sameDocumentCaptureBinding(fallbackBinding, text) && sameDocumentCaptureBinding(text, readBinding()) ? text : undefined;
  return {
    apiAccesses,
    collectionSurfaceInventory,
    collectionSurfaceObservations: collectionSurfaceInventory
      ? legacyCollectionSurfaceObservationsFromInventory(collectionSurfaceInventory)
      : [],
    domText: typeof text === "string" ? text : text.value,
    domTextCapture,
    frames,
    scripts,
    storageSnapshot,
    renderedPolicyLinks,
  };
}

export async function captureConsolidatedPageEvidenceSnapshot(page: Page, captureSiteIntegrity: false | "starting_page_main_document" | "additional_page_main_document" = false, captureRenderedPolicyLinks = true): Promise<ConsolidatedPageEvidenceSnapshot> {
  const before = currentBrowserDocumentIdentity(page);
  const cmpSelectors = KNOWN_CMP_REGISTRY.flatMap((definition) => definition.formExclusionSelectors ?? definition.domSelectors ?? []).slice(0, 100);
  const snapshot = await page.evaluate(withFormReviewCapture(({ cmpSelectors, maxFieldCandidates, captureSiteIntegrity, captureRenderedPolicyLinks, integrityLimits, privacyHints, workLimits, workPolicyVersion }, createReview) => {
    // tsx/esbuild can preserve nested browser-callback names by emitting calls to
    // its module-scoped __name helper. Playwright serializes only this callback,
    // so provide the no-op helper in the page before any nested callback runs.
    const globalWithNameHelper = globalThis as typeof globalThis & { __name?: <T>(target: T) => T };
    globalWithNameHelper.__name ??= function(target) {
      return target;
    };
    const localStorageEntries: Record<string, string> = Object.create(null);
    const sessionStorageEntries: Record<string, string> = Object.create(null);
    let localStorageReadComplete = false;
    let sessionStorageReadComplete = false;
    const storageDeadline = performance.now() + workLimits.storageBudgetMs;
    const storageAreas = [
      { store: () => window.localStorage, entries: localStorageEntries, total: 0 },
      { store: () => window.sessionStorage, entries: sessionStorageEntries, total: 0 },
    ];
    const stores = storageAreas.map(area => { try { const store = area.store(); area.total = store.length; return store; } catch { return null; } });
    for (let index = 0; index < workLimits.storageKeysPerArea && performance.now() < storageDeadline; index++) {
      let pending = false;
      for (const [areaIndex, area] of storageAreas.entries()) {
        const store = stores[areaIndex];
        if (!store || index >= area.total) continue;
        pending = true;
        try { const key = store.key(index); if (key !== null) area.entries[key] = "[redacted]"; } catch { stores[areaIndex] = null; }
      }
      if (!pending) break;
    }
    const readComplete = (index: number) => {
      try { return stores[index] !== null && stores[index]!.length === storageAreas[index]!.total &&
        Object.keys(storageAreas[index]!.entries).length === storageAreas[index]!.total; } catch { return false; }
    };
    localStorageReadComplete = readComplete(0);
    sessionStorageReadComplete = readComplete(1);
    // Read cheap baseline facts before layout/style-heavy optional details.
    const core = {
      apiAccesses: ((window as typeof window & { __certscoreBrowserApiAccesses?: Array<{ apiName: string; category: string; timestampMs: number }> }).__certscoreBrowserApiAccesses ?? []).slice(0, 60),
      domText: document.body?.innerText ?? "",
      frames: Array.from(document.querySelectorAll("iframe"), frame => ({ src: frame.src || undefined, name: frame.name || undefined })),
      scripts: Array.from(document.scripts, script => ({ src: script.src || undefined, async: script.async, defer: script.defer })),
    };
    const allFieldCandidates = document.querySelectorAll('input, textarea, select, [role="checkbox"], [role="switch"]');
    const fieldGroups = new Map<Element | null, Array<{ element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement; domOrder: number }>>();
    const discoveryDeadline = performance.now() + workLimits.fieldDiscoveryBudgetMs;
    for (let index = 0; index < Math.min(allFieldCandidates.length, workLimits.fieldDiscoveryCandidates); index++) {
      if (performance.now() >= discoveryDeadline) break;
      const element = allFieldCandidates[index] as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      const group = (element as HTMLInputElement).form ?? element.closest('form, [role="form"]');
      let candidates = fieldGroups.get(group);
      if (!candidates) {
        if (fieldGroups.size >= workLimits.fieldGroups) continue;
        candidates = []; fieldGroups.set(group, candidates);
      }
      if (candidates.length < maxFieldCandidates) candidates.push({ element, domOrder: index });
    }
    const inspectedFieldCandidates: Array<{ element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement; domOrder: number }> = [];
    for (let round = 0; round < maxFieldCandidates && inspectedFieldCandidates.length < maxFieldCandidates; round++) {
      let added = false;
      for (const candidates of fieldGroups.values()) {
        if (candidates[round]) { inspectedFieldCandidates.push(candidates[round]!); added = true; }
        if (inspectedFieldCandidates.length === maxFieldCandidates) break;
      }
      if (!added) break;
    }
    const groupRefs = new WeakMap<Element, string>();
    let nextGroupRef = 0;
    const groupRefFor = (element: Element) => {
      const nativeForm = (element as HTMLInputElement).form ?? element.closest("form");
      const roleForm = nativeForm ? null : element.closest('[role="form"]');
      const group = nativeForm ?? roleForm;
      if (!group) return "unassociated_controls";
      const existing = groupRefs.get(group);
      if (existing) return existing;
      const value = `${nativeForm ? "native_form" : "role_form"}_${nextGroupRef++}`;
      groupRefs.set(group, value);
      return value;
    };
    const isVisible = (element: Element) => {
      if (element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity || "1") > 0 && rect.width > 0 && rect.height > 0;
    };
    const isCmpOwned = (element: Element) => cmpSelectors.some((selector) => {
      try {
        return Boolean(element.closest(selector));
      } catch {
        return false;
      }
    });
    const boundedText = (value: string | null | undefined, maxLength: number) => {
      const normalized = value?.replace(/\s+/g, " ").trim() ?? "";
      return normalized ? normalized.slice(0, maxLength) : undefined;
    };
    const labelFor = (element: Element) => {
      const labelledBy = boundedText((element.getAttribute("aria-labelledby") ?? "").split(/\s+/).slice(0, 4)
        .map(id => id ? document.getElementById(id)?.textContent ?? "" : "").join(" "), 120);
      if (labelledBy) return labelledBy;
      const ariaLabel = boundedText(element.getAttribute("aria-label"), 120);
      if (ariaLabel) return ariaLabel;
      const labels: string[] = [];
      const id = element.getAttribute("id");
      if (id) {
        try {
          document.querySelectorAll(`label[for="${CSS.escape(id)}"]`).forEach((label) => {
            const text = boundedText(label.textContent, 120);
            if (text) labels.push(text);
          });
        } catch {}
      }
      for (const value of [
        element.closest("label")?.textContent,
        element.getAttribute("aria-label"),
        element.getAttribute("placeholder"),
        element.getAttribute("name"),
      ]) {
        const text = boundedText(value, 120);
        if (text) labels.push(text);
      }
      return [...new Set(labels)][0];
    };
    const titleFor = (group: Element | null) => {
      if (!group) return undefined;
      return boundedText(
        group.getAttribute("aria-label") ??
        group.querySelector("legend")?.textContent ??
        group.querySelector("h1, h2, h3, h4")?.textContent,
        120,
      );
    };
    const formReview = createReview(isCmpOwned);
    // Public notice text only: never read entered values or page-wide footer text.
    let disclosureBytes = 0;
    let disclosureRemainingMs = 5;
    const disclosureCache = new WeakMap<Element, { version: 2; excerpts: Array<{ text: string; association: "inside_form" | "adjacent_notice" | "described_by"; links: Array<{ label: string; url: string }> }>; truncated: boolean }>();
    const disclosureFor = (group: Element | null) => {
      if (!group) return undefined;
      const cached = disclosureCache.get(group);
      if (cached) return cached;
      const result: NonNullable<ReturnType<typeof disclosureCache.get>> = { version: 2, excerpts: [], truncated: false };
      disclosureCache.set(group, result);
      if (disclosureRemainingMs <= 0) { result.truncated = true; return result; }
      const disclosureStarted = performance.now();
      const disclosureDeadline = disclosureStarted + disclosureRemainingMs;
      try {
        const candidates: Array<{ node: Element; association: "inside_form" | "adjacent_notice" | "described_by" }> = [];
        const blocks = group.querySelectorAll('p, label, small, [role="note"], a[href]');
        for (let i = 0; i < Math.min(blocks.length, 40); i++) candidates.push({ node: blocks[i]!, association: "inside_form" });
        result.truncated = blocks.length > 40;
        const describedByIds=(group.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
        if(describedByIds.length>4) result.truncated=true;
        for (const id of describedByIds.slice(0, 4)) {
          const node = document.getElementById(id);
          if (node) candidates.push({ node, association: "described_by" });
        }
        const parent = group.parentElement;
        if (parent && !parent.matches("body, main, header, footer, nav") && parent.querySelectorAll('form, [role="form"]').length === 1) {
          for (const node of [group.previousElementSibling, group.nextElementSibling]) {
            if (node?.matches('p, small, [role="note"]')) candidates.push({ node, association: "adjacent_notice" });
          }
        }
        const retained: Element[] = [];
        for (const { node, association } of candidates) {
          if (performance.now() >= disclosureDeadline) { result.truncated = true; break; }
          if (!isVisible(node) || isCmpOwned(node) || node.closest('footer, nav, [contenteditable="true"]') || retained.some(other => other.contains(node))) continue;
          const owner = node.closest('form, [role="form"]');
          if (owner && owner !== group) continue;
          const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
          const pieces: string[] = [];
          let visited = 0;
          while (walker.nextNode() && visited++ < 80) {
            const textNode = walker.currentNode;
            const parentNode = textNode.parentElement;
            if (!parentNode || parentNode.closest('input, textarea, select, script, style, [contenteditable="true"]') || !isVisible(parentNode)) continue;
            pieces.push((textNode.textContent ?? "").slice(0, 700));
          }
          const original = pieces.join(" ").replace(/\s+/g, " ").trim();
          if (visited >= 80) result.truncated = true;
          const normalized = original.toLocaleLowerCase();
          if (!original || !privacyHints.some(hint => normalized.includes(hint))) continue;
          if (result.excerpts.length >= 2) { result.truncated = true; break; }
          const text = original.slice(0, 600).replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[email redacted]");
          const links: Array<{ label: string; url: string }> = [];
          const anchors = node.matches('a[href]') ? [node] : Array.from(node.querySelectorAll('a[href]')).slice(0, 6);
          for (const anchor of anchors) {
            try {
              const url = new URL(anchor.getAttribute("href") ?? "", location.href);
              const label = (anchor.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
              const normalizedLabel = label.toLocaleLowerCase();
              if (!/^https?:$/.test(url.protocol) || !label || !privacyHints.some(hint => normalizedLabel.includes(hint))) continue;
              url.search = ""; url.hash = ""; url.username = ""; url.password = "";
              if (url.href.length <= 500 && links.length < 2) links.push({ label, url: url.href });
            } catch {}
          }
          const submitDomPosition = formReview.noticePosition(group, node, disclosureDeadline);
          const excerpt = { text, association, links, ...(submitDomPosition ? { submitDomPosition } : {}) };
          const previousSize = new TextEncoder().encode(JSON.stringify(result)).length;
          const next = { ...result, excerpts: [...result.excerpts, excerpt], truncated: result.truncated || original.length > 600 || visited >= 80 };
          const nextSize = new TextEncoder().encode(JSON.stringify(next)).length;
          const increase = result.excerpts.length ? nextSize - previousSize : nextSize;
          if (disclosureBytes + increase > 1024) { result.truncated = true; break; }
          disclosureBytes += increase;
          result.excerpts = next.excerpts;
          result.truncated = next.truncated;
          retained.push(node);
        }
        // Preserve a completed empty inspection separately from unavailable or
        // truncated capture. This is scoped form evidence, not a legal finding.
        return result;
      } finally {
        // Share five milliseconds of disclosure work across forms. Layout and
        // ordinary field inspection between calls must not spend that budget.
        disclosureRemainingMs = Math.max(0, disclosureRemainingMs - (performance.now() - disclosureStarted));
      }
    };
    const fieldDeadline = performance.now() + workLimits.fieldDetailBudgetMs;
    let inspectedFieldCount = 0;
    const rows = inspectedFieldCandidates.flatMap(({ element, domOrder }) => {
      if (performance.now() >= fieldDeadline) return [];
      inspectedFieldCount++;
      const type = (element.getAttribute("type") || element.tagName.toLowerCase()).toLowerCase();
      // Styled native choices may have a zero-sized transparent input while
      // their browser-associated label is the visible control. Retain the
      // native checked state without interacting or guessing a custom widget.
      const visibleNativeChoiceLabel = element instanceof HTMLInputElement &&
        ["checkbox", "radio"].includes(type) && element.form !== null &&
        !element.closest('[hidden], [inert], [aria-hidden="true"]') &&
        Array.from(element.labels ?? []).slice(0, 4).some(label => {
          if (label.control !== element || label.closest("form") !== element.form ||
            !isVisible(label) || isCmpOwned(label)) return false;
          let ancestor: Element | null = label.parentElement;
          for (let depth = 0; ancestor && depth < 12; depth++, ancestor = ancestor.parentElement) {
            const style = window.getComputedStyle(ancestor);
            if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity || "1") === 0) return false;
            if (ancestor === document.body) return true;
          }
          return false;
        });
      if ((["hidden", "submit", "button", "reset", "image"].includes(type) && !["checkbox", "switch"].includes(element.getAttribute("role") ?? "")) || (!isVisible(element) && !visibleNativeChoiceLabel) || isCmpOwned(element)) {
        return [];
      }
      const nativeForm = (element as HTMLInputElement).form ?? element.closest("form");
      const roleForm = nativeForm ? null : element.closest('[role="form"]');
      const group = nativeForm ?? roleForm;
      const action = nativeForm?.getAttribute("action")?.trim();
      let actionHostname: string | undefined;
      // Native omitted/empty actions resolve to the current document. A
      // JavaScript action URL remains unresolved rather than implying no send.
      if (nativeForm && !action && Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, "method")?.get?.call(nativeForm) !== "dialog") actionHostname = window.location.hostname || undefined;
      if (action) {
        try {
          actionHostname = new URL(action, window.location.href).hostname || undefined;
        } catch {}
      }
      const input = element as HTMLInputElement;
      const role = element.getAttribute("role");
      const controlKind = role === "switch" ? "switch" as const : type === "checkbox" || role === "checkbox" ? "checkbox" as const : type === "radio" ? "radio" as const : undefined;
      const ariaChecked = element.getAttribute("aria-checked");
      const checkedState = element instanceof HTMLInputElement && ["checkbox", "radio"].includes(type) ? input.indeterminate ? "mixed" as const : input.checked ? "checked" as const : "unchecked" as const : ariaChecked === "true" ? "checked" as const : ariaChecked === "false" ? "unchecked" as const : ariaChecked === "mixed" ? "mixed" as const : "unknown" as const;
      return [{
        ...(controlKind ? { controlKind, checkedState } : {}),
        privacyDisclosure: disclosureFor(group),
        groupKey: groupRefFor(element),
        structure: nativeForm ? "native_form" as const : roleForm ? "role_form" as const : "unassociated_controls" as const,
        title: titleFor(group),
        // Read the native reflected method, including HTML's missing/invalid GET
        // default. The prototype getter avoids named controls shadowing form.method.
        method: nativeForm ? Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, "method")?.get?.call(nativeForm) : undefined,
        actionHostname,
        elementType: (["input", "textarea", "select"].includes(element.tagName.toLowerCase()) ? element.tagName.toLowerCase() : "custom_control") as "input" | "textarea" | "select" | "custom_control",
        inputType: type || element.tagName.toLowerCase(),
        label: labelFor(element),
        autocompleteToken: boundedText(element.getAttribute("autocomplete"), 80),
        required: input.required === true || element.getAttribute("aria-required") === "true",
        disabled: input.disabled === true || element.getAttribute("aria-disabled") === "true",
        readOnly: "readOnly" in input && input.readOnly === true,
        domOrder,
        ...formReview.field(element, group, fieldDeadline),
      }];
    });
    const collectionCapture = {
      documentReadyState: document.readyState,
      pageUrl: window.location.href,
      rows,
      inspectedFieldCandidateCount: inspectedFieldCount,
      candidateScanTruncated: allFieldCandidates.length > inspectedFieldCount,
    };
    const anchorGroups: HTMLAnchorElement[][] = [];
    let discoveredAnchorCount = 0;
    let linkDiscoveryTruncated = false;
    const collectAnchors = (root: Document | ShadowRoot) => {
      const elements = root.querySelectorAll<HTMLAnchorElement>("a[href]");
      discoveredAnchorCount += elements.length;
      const half = workLimits.anchors / 2;
      const selected: HTMLAnchorElement[] = [];
      for (let index = 0; index < Math.min(elements.length, half); index++) selected.push(elements[index]!);
      for (let index = Math.max(half, elements.length - half); index < elements.length; index++) selected.push(elements[index]!);
      anchorGroups.push(selected);
      return selected;
    };
    const mainAnchors = collectAnchors(document);
    const mainDocumentAnchorCount = discoveredAnchorCount;
    // Policy link traversal belongs to the policy lane in sharded scans. The
    // baseline/GPC snapshot must not pay for unused names, styles or shadow walks.
    if (captureRenderedPolicyLinks) {
      const deadline = performance.now() + workLimits.shadowDiscoveryBudgetMs;
      const pendingRoots: Array<Document | ShadowRoot> = [document];
      let visitedElements = 0;
      let discoveryExhausted = false;
      for (let rootIndex = 0; rootIndex < pendingRoots.length; rootIndex++) {
        const root = pendingRoots[rootIndex]!;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
        while (walker.nextNode()) {
          if (++visitedElements > workLimits.shadowElements || performance.now() >= deadline) {
            linkDiscoveryTruncated = true; discoveryExhausted = true; break;
          }
          const element = walker.currentNode as Element;
          if (element.shadowRoot) {
            if (pendingRoots.length < workLimits.shadowRoots) {
              pendingRoots.push(element.shadowRoot);
              // Keep proof from each discovered root before spending its next
              // turn searching for still-deeper roots.
              collectAnchors(element.shadowRoot);
            } else linkDiscoveryTruncated = true;
          }
        }
        if (discoveryExhausted) break;
      }
    }
    const selectedAnchors: HTMLAnchorElement[] = [];
    if (captureRenderedPolicyLinks) {
      const selected = new Set<HTMLAnchorElement>();
      // A shadow-rich page must not displace the document's footer/header proof.
      for (const element of mainAnchors.filter(element => element.closest("footer, header")).slice(0, 100)) {
        selected.add(element); selectedAnchors.push(element);
      }
      for (let round = 0; round < workLimits.anchors && selectedAnchors.length < workLimits.anchors; round++) {
        let added = false;
        for (const group of anchorGroups) {
          const element = group[round];
          if (element && !selected.has(element)) { selected.add(element); selectedAnchors.push(element); added = true; }
          if (selectedAnchors.length === workLimits.anchors) break;
        }
        if (!added && anchorGroups.every(group => round >= group.length)) break;
      }
    }
    if (captureRenderedPolicyLinks && discoveredAnchorCount > selectedAnchors.length) linkDiscoveryTruncated = true;
    const renderedLinkDeadline = performance.now() + workLimits.renderedLinkBudgetMs;
    let inspectedPolicyLinks = 0;
    const policyAnchors = !captureRenderedPolicyLinks ? [] : selectedAnchors
      .map(element => ({ element, rank: element.closest("footer") ? 0 : element.closest("header") ? 1 : 2 }))
      .sort((a, b) => a.rank - b.rank).map(row => row.element);
    const renderedLinks = policyAnchors.flatMap((element) => {
      if (performance.now() >= renderedLinkDeadline) { linkDiscoveryTruncated = true; return []; }
      inspectedPolicyLinks++;
      const href = element.getAttribute("href")?.trim();
      if (!href) return [];
      const labelledBy = element.getAttribute("aria-labelledby")?.split(/\s+/).slice(0, 4)
        .map((id) => (element.getRootNode() as Document | ShadowRoot).getElementById(id)?.textContent ?? "")
        .join(" ");
      const names = [
        ["aria_label", element.getAttribute("aria-label")],
        ["aria_labelledby", labelledBy],
        ["text", element.innerText],
        ["image_alt", [...element.querySelectorAll("img[alt]")].map((img) => img.getAttribute("alt")).join(" ")],
        ["svg_title", element.querySelector("svg title")?.textContent],
        ["title", element.getAttribute("title")],
      ] as const;
      const named = names.find(([, value]) => value?.trim());
      const linkText = (named?.[1] ?? "").replace(/\s+/g, " ").trim().slice(0, 220);
      const accessibleNameSource: RetainedRenderedPolicyLink["accessibleNameSource"] = named?.[0] ?? "none";
      let linkVisibility: "visible" | "hidden" = "visible";
      for (let current: Element | null = element; current; current = current.parentElement ?? (current.getRootNode() as ShadowRoot).host ?? null) {
        if (performance.now() >= renderedLinkDeadline) { linkDiscoveryTruncated = true; return []; }
        const style = getComputedStyle(current);
        if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || Number(style.opacity) === 0 ||
            current.getAttribute("aria-hidden") === "true" || current.hasAttribute("inert")) {
          linkVisibility = "hidden";
          break;
        }
      }
      if (!element.getClientRects().length || ![...element.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0)) linkVisibility = "hidden";
      const domLocation = element.closest("footer")
        ? "footer" as const
        : element.closest("header")
          ? "header" as const
          : element.closest("nav")
            ? "nav" as const
            : "body" as const;
      const id = element.getAttribute("id")?.trim();
      return [{
        documentLanguage: document.documentElement.lang || undefined,
        domLocation,
        href,
        linkText,
        linkVisibility,
        accessibleNameSource,
        ...(id ? { selector: `#${id.replace(/[^a-zA-Z0-9_-]/g, "")}` } : {}),
      }];
    });
    // Bounded passive main-document observation. Do not inspect or follow destinations.
    const hiddenLinks: SiteIntegrityObservation["links"] = [];
    let inspectedLinks = 0;
    let codeProofBytes = 0;
    let integrityTruncated = mainDocumentAnchorCount > integrityLimits.inspectedLinks;
    if (captureSiteIntegrity) {
      const stopAt = performance.now() + integrityLimits.captureBudgetMs;
      for (const element of mainAnchors) {
        if (performance.now() >= stopAt || hiddenLinks.length >= integrityLimits.retainedLinks) { integrityTruncated = true; break; }
        const index = inspectedLinks++;
        if (element.ownerDocument !== document || !element.textContent?.trim() ||
            element.childElementCount > 0 ||
            element.closest('nav, [role="navigation"], [role="menu"], [role="menubar"], [hidden], [inert], [aria-hidden="true"], template')) continue;
        let target: URL;
        try { target = new URL(element.getAttribute("href") ?? "", location.href); } catch { continue; }
        if (!/^https?:$/.test(target.protocol) || target.hostname === location.hostname || target.username || target.password) continue;
        let concealment: SiteIntegrityObservation["links"][number]["concealment"] | undefined;
        let proofTarget: { element: Element; style: CSSStyleDeclaration; rect: DOMRect } | undefined;
        const ancestry: Element[] = [];
        let excluded = false;
        let positionedDescendant = false;
        const linkRect = element.getBoundingClientRect();
        let ancestor: Element | null = element;
        for (let depth = 0; ancestor && ancestor !== document.body && depth < integrityLimits.ancestorDepth; depth++, ancestor = ancestor.parentElement) {
          ancestry.push(ancestor);
          const style = getComputedStyle(ancestor);
          // Hidden menus, collapsed widgets and conventional screen-reader-only content are not integrity evidence.
          if (style.display === "none" || style.visibility !== "visible" || style.clip !== "auto" || style.clipPath !== "none" ||
              /(?:^|\s)(?:sr-only|screen-reader-text|visually-hidden)(?:\s|$)/i.test(ancestor.className?.toString() ?? "") ||
              ancestor.matches('[aria-expanded="false"], [role="dialog"], details:not([open])')) { excluded = true; break; }
          const rect = ancestor.getBoundingClientRect();
          const previousConcealment = concealment;
          if ((style.position === "absolute" || style.position === "fixed") && (rect.right < -1000 || rect.bottom < -1000) &&
              (linkRect.right < -1000 || linkRect.bottom < -1000)) concealment ??= "offscreen_position";
          if (!positionedDescendant && rect.width <= 0 && rect.height <= 0 && ["hidden", "clip"].includes(style.overflow)) concealment ??= "zero_size_container";
          if (depth === 0 && parseFloat(style.fontSize) === 0) {
            // Zero-sized label text can accompany a visible CSS icon. Retain
            // independent offscreen/clipping evidence, but do not call the
            // whole link concealed solely because its text has zero font size.
            const hasGraphic = style.backgroundImage !== "none" || style.maskImage !== "none";
            const hasGeneratedGraphic = ["::before", "::after"].some(pseudo => {
              const generated = getComputedStyle(element, pseudo);
              return generated.display !== "none" && generated.visibility === "visible" && Number(generated.opacity) > 0 &&
                generated.content !== "none" && generated.content !== "normal" &&
                (parseFloat(generated.fontSize) > 0 && generated.content !== '""' && generated.content !== "''" ||
                 generated.backgroundImage !== "none" || generated.maskImage !== "none" || generated.content.startsWith("url("));
            });
            if (!hasGraphic && !hasGeneratedGraphic) concealment ??= "zero_font_size";
          }
          if (!previousConcealment && concealment) proofTarget = { element: ancestor, style, rect };
          positionedDescendant ||= style.position === "absolute" || style.position === "fixed";
        }
        if (!excluded && concealment) {
          let codeProof: SiteIntegrityObservation["links"][number]["codeProof"];
          // Serialize a bounded ancestor path, never arbitrary outerHTML, text,
          // URL paths/queries, scripts, event handlers, IDs or data attributes.
          if (proofTarget && performance.now() < stopAt) {
            const targetIndex = ancestry.indexOf(proofTarget.element);
            const context = ancestry.slice(0, targetIndex + 2).reverse();
            const lines: string[] = [];
            let highlightedLine = 0;
            for (const node of context) {
              const tag = /^[a-z][a-z0-9-]*$/.test(node.localName) ? node.localName : "[element]";
              const inline = (node as HTMLElement).style;
              const declarations = ["position", "left", "top", "right", "bottom", "width", "height", "overflow", "font-size"]
                .flatMap(property => {
                  const value = inline?.getPropertyValue(property) ?? "";
                  return /^(?:-?\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw)?|absolute|fixed|relative|static|sticky|hidden|clip|visible|auto|scroll)$/.test(value)
                    ? [`${property}:${value}`] : [];
                }).join(";");
              if (node === proofTarget.element) highlightedLine = lines.length;
              const attributes = `${node === element ? ` href="${target.protocol}//${target.hostname}/[redacted]"` : ""}${declarations ? ` style="${declarations}"` : ""}`;
              lines.push(`${"  ".repeat(lines.length)}<${tag}${attributes}>${node === element ? "[link text omitted]</a>" : ""}`);
            }
            for (let depth = context.length - 2; depth >= 0; depth--) lines.push(`${"  ".repeat(depth)}</${context[depth]!.localName}>`);
            const rect = (value: DOMRect) => Object.fromEntries(["left", "top", "right", "bottom", "width", "height"].map(key => [key, Math.round(value[key as keyof DOMRect] as number * 100) / 100])) as {left:number;top:number;right:number;bottom:number;width:number;height:number};
            const candidate = {
              contractVersion: "certscore.site-integrity-code-proof.v1" as const,
              format: "sanitized_dom_excerpt" as const, lines, highlightedLine, sanitized: true as const, truncated: false,
              computedStyle: { position: proofTarget.style.position as "static" | "relative" | "absolute" | "fixed" | "sticky", overflow: proofTarget.style.overflow, fontSizePx: parseFloat(proofTarget.style.fontSize) },
              concealingRect: rect(proofTarget.rect), linkRect: rect(linkRect),
            };
            const bytes = new TextEncoder().encode(JSON.stringify(candidate)).length;
            if (performance.now() < stopAt && bytes <= integrityLimits.codeProofBytes && codeProofBytes + bytes <= integrityLimits.codeProofPageBytes) {
              codeProof = candidate;
              codeProofBytes += bytes;
            }
          }
          hiddenLinks.push({ evidenceRef: `site_integrity:link:${index}`, destinationDomain: target.hostname.toLowerCase(), concealment, ...(codeProof ? { codeProof } : { codeProofUnavailableReason: "capture_limit" as const }) });
        }
      }
    }
    return {
      ...core,
      documentReadyState: document.readyState,
      documentLanguage: document.documentElement?.lang ?? "",
      workAllocation: { version: workPolicyVersion, inspectedFieldCount, totalFieldCandidates: allFieldCandidates.length,
        discoveredAnchorCount, inspectedPolicyLinks, linkDiscoveryTruncated,
        localStorageKeyCount: storageAreas[0]!.total, sessionStorageKeyCount: storageAreas[1]!.total },
      integrityCapture: { links: hiddenLinks, inspectedLinks, truncated: integrityTruncated, capturedAt: new Date().toISOString() },
      collectionCapture,
      localStorageEntries,
      localStorageKeys: Object.keys(localStorageEntries),
      sessionStorageKeys: Object.keys(sessionStorageEntries),
      storageOrigin: window.location.origin,
      localStorageReadComplete, sessionStorageReadComplete,
      pageUrl: window.location.href,
      links: renderedLinks,
      sessionStorageEntries,
    };
  }), { cmpSelectors, maxFieldCandidates: MAX_COLLECTION_SURFACE_INSPECTED_FIELDS, captureSiteIntegrity, captureRenderedPolicyLinks, workLimits: EVIDENCE_WORK_POLICY.runtimeSnapshot, workPolicyVersion: EVIDENCE_WORK_POLICY.version, integrityLimits: SITE_INTEGRITY_LIMITS, privacyHints: [...new Set(PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap(entry => [...entry.privacyPolicyLabels, ...entry.contextHints]).map(hint => hint.toLocaleLowerCase()))] });
  const identity = stableBrowserDocumentIdentity(before, currentBrowserDocumentIdentity(page));
  const { integrityCapture, ...evidence } = snapshot;
  if (!captureSiteIntegrity || !identity || snapshot.pageUrl !== page.url()) return evidence;
  const pageUrl = new URL(snapshot.pageUrl); pageUrl.search = ""; pageUrl.hash = ""; pageUrl.username = ""; pageUrl.password = "";
  const observation = siteIntegrityObservationSchema.safeParse({
    ...integrityCapture, links: integrityCapture.links.filter(link => classifyHostnameParty(link.destinationDomain, pageUrl.hostname) === "third_party").map(link => {
      // Optional presentation proof must not discard an otherwise valid observation.
      const { codeProof, ...observation } = link;
      const parsed = siteIntegrityCodeProofSchema.safeParse(codeProof);
      return { ...observation, ...(parsed.success ? { codeProof: parsed.data } : {}) };
    }),
    contractVersion: captureSiteIntegrity === "additional_page_main_document" ? "certscore.site-integrity-observation.v2" : "certscore.site-integrity-observation.v1", sourceLane: "runtime_evidence", scope: captureSiteIntegrity,
    documentUrl: pageUrl.href, documentToken: identity.token,
  });
  return { ...evidence, ...(observation.success ? { siteIntegrityObservation: observation.data } : {}) };
}

function consolidatedPageEvidenceFromSnapshot(
  snapshot: ConsolidatedPageEvidenceSnapshot,
  input: {
    firstPartyHostname: string | undefined;
    normalizedUrl: string;
    scanStartedAtMs: number;
  },
) {
  const storageSnapshot: StorageSnapshot = {
    scenario: SCENARIO,
    artifactId: "storage_snapshot_pre_consent",
    capturedAtMs: elapsed(input.scanStartedAtMs),
    consentStateAtTime: "pre_consent",
    url: snapshot.pageUrl,
    captureContext: storageCaptureContextSchema.safeParse({ contractVersion: "storage-capture-context.v1", origin: snapshot.storageOrigin, localStorageReadComplete: snapshot.localStorageReadComplete, sessionStorageReadComplete: snapshot.sessionStorageReadComplete }).data,
    localStorage: snapshot.localStorageEntries,
    sessionStorage: snapshot.sessionStorageEntries,
    localStorageKeys: snapshot.localStorageKeys,
    sessionStorageKeys: snapshot.sessionStorageKeys,
    valuesRedacted: true,
    evidenceRefs: [],
  };
  const collectionSurfaceInventory = buildCollectionSurfaceInventory(
    snapshot.collectionCapture,
    input.scanStartedAtMs,
  );
  return {
    siteIntegrityObservation: snapshot.siteIntegrityObservation,
    storageSnapshot,
    scripts: scriptEventsFromRows(snapshot.scripts, input.scanStartedAtMs, input.firstPartyHostname),
    frames: iframeEventsFromRows(snapshot.frames, input.scanStartedAtMs, input.firstPartyHostname),
    apiAccesses: browserApiAccessEventsFromRows(snapshot.apiAccesses, input.scanStartedAtMs, input.normalizedUrl),
    collectionSurfaceInventory,
    collectionSurfaceObservations: legacyCollectionSurfaceObservationsFromInventory(collectionSurfaceInventory),
    domText: snapshot.domText,
    ...(snapshot.domTextCapture?{domTextCapture:snapshot.domTextCapture}:{}),
    renderedPolicyLinks: retainedRenderedPolicyLinks(snapshot.links, snapshot.pageUrl || input.normalizedUrl),
  };
}

function retainedRenderedPolicyLinks(
  rows: ConsolidatedPageEvidenceSnapshot["links"],
  pageUrl: string,
): RetainedRenderedPolicyLink[] {
  const retained: RetainedRenderedPolicyLink[] = [];
  const seen = new Map<string, number>();
  for (const row of rows) {
    let href: string;
    try {
      const parsed = new URL(row.href, pageUrl);
      if (!/^https?:$/.test(parsed.protocol)) continue;
      parsed.hash = "";
      href = parsed.toString();
    } catch {
      continue;
    }
    const classification = classifyPrivacySurface({ linkText: row.linkText, url: href });
    if (classification.surfaceType === "unknown" || classification.confidence <= 0.2) continue;
    const key = `${classification.surfaceType}:${href}`;
    const existingIndex = seen.get(key);
    if (existingIndex !== undefined) {
      if (retained[existingIndex]?.linkVisibility !== "visible" && row.linkVisibility === "visible")
        retained[existingIndex] = { ...row, href, pageUrl };
      continue;
    }
    if (retained.length >= 40) continue;
    seen.set(key, retained.length);
    retained.push({ ...row, href, pageUrl });
  }
  return retained;
}

export function mergeRetainedRenderedPolicyLinks(
  ...groups: RetainedRenderedPolicyLink[][]
): RetainedRenderedPolicyLink[] {
  const retained: RetainedRenderedPolicyLink[] = [];
  const seen = new Map<string, number>();
  for (const link of groups.flat()) {
    const key = `${classifyPrivacySurface({ linkText: link.linkText, url: link.href }).surfaceType}:${link.href}`;
    const existingIndex = seen.get(key);
    if (existingIndex !== undefined) {
      if (retained[existingIndex]?.linkVisibility !== "visible" && link.linkVisibility === "visible")
        retained[existingIndex] = link;
      continue;
    }
    if (retained.length >= 40) continue;
    seen.set(key, retained.length);
    retained.push(link);
  }
  return retained;
}

export async function captureRenderedPolicyLinks(page: Page, runtimePreview = false): Promise<RetainedRenderedPolicyLink[]> {
  const snapshot = await page.evaluate((runtimePreview) => {
    const elements: HTMLAnchorElement[] = [];
    const pendingRoots: Array<Document | ShadowRoot> = [document];
    const seenRoots = new Set<Document | ShadowRoot>();
    while (pendingRoots.length > 0) {
      const root = pendingRoots.shift();
      if (!root || seenRoots.has(root)) continue;
      seenRoots.add(root);
      const anchors = root.querySelectorAll<HTMLAnchorElement>("a[href]");
      if (runtimePreview && anchors.length > 160) {
        for (let i = 0; i < 80; i += 1) elements.push(anchors.item(i));
        for (let i = anchors.length - 80; i < anchors.length; i += 1) elements.push(anchors.item(i));
      } else {
        for (const anchor of anchors) elements.push(anchor);
      }
      if (!runtimePreview) {
        for (const element of root.querySelectorAll("*")) {
          if (element.shadowRoot) pendingRoots.push(element.shadowRoot);
        }
      }
    }
    const selected = elements.length > 1_000
      ? [...elements.slice(0, 500), ...elements.slice(-500)]
      : elements;
    return {
      pageUrl: window.location.href,
      title: runtimePreview ? document.title : "",
      links: selected.flatMap((element) => {
        const href = element.getAttribute("href")?.trim();
        if (!href || (runtimePreview && element.hash)) return [];
        const labelledBy = element.getAttribute("aria-labelledby")?.split(/\s+/).slice(0, 4)
          .map((id) => (element.getRootNode() as Document | ShadowRoot).getElementById(id)?.textContent ?? "")
          .join(" ");
        const names = [
          ["aria_label", element.getAttribute("aria-label")],
          ["aria_labelledby", labelledBy],
          ["text", element.innerText],
          ["image_alt", [...element.querySelectorAll("img[alt]")].map((img) => img.getAttribute("alt")).join(" ")],
          ["svg_title", element.querySelector("svg title")?.textContent],
          ["title", element.getAttribute("title")],
        ] as const;
        const named = names.find(([, value]) => value?.trim());
        const linkText = (named?.[1] ?? "").replace(/\s+/g, " ").trim().slice(0, 220);
        const accessibleNameSource: RetainedRenderedPolicyLink["accessibleNameSource"] = named?.[0] ?? "none";
        let linkVisibility: "visible" | "hidden" = "visible";
        for (let current: Element | null = element; current; current = current.parentElement ?? (current.getRootNode() as ShadowRoot).host ?? null) {
          const style = getComputedStyle(current);
          if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || Number(style.opacity) === 0 ||
              current.getAttribute("aria-hidden") === "true" || current.hasAttribute("inert")) {
            linkVisibility = "hidden";
            break;
          }
        }
        if (!element.getClientRects().length || ![...element.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0)) linkVisibility = "hidden";
        const domLocation = element.closest("footer")
          ? "footer" as const
          : element.closest("header")
            ? "header" as const
            : element.closest("nav")
              ? "nav" as const
              : "body" as const;
        return [{
          documentLanguage: document.documentElement.lang || undefined,
          domLocation,
          href: runtimePreview ? element.href : href,
          linkText,
          linkVisibility,
          accessibleNameSource,
        }];
      }),
    };
  }, runtimePreview);
  if (runtimePreview && /just a moment|access denied|attention required|verify (?:you are|that you are)|captcha|security check/i.test(snapshot.title)) return [];
  return retainedRenderedPolicyLinks(snapshot.links, snapshot.pageUrl);
}

async function captureStorageSnapshot(
  page: Page,
  scanStartedAtMs: number,
  url: string,
): Promise<StorageSnapshot> {
  const storage = await page.evaluate(() => {
    const localStorageEntries: Record<string, string> = Object.create(null);
    const sessionStorageEntries: Record<string, string> = Object.create(null);
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key !== null) {
        localStorageEntries[key] = "[redacted]";
      }
    }
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);
      if (key !== null) {
        sessionStorageEntries[key] = "[redacted]";
      }
    }
    return { localStorageEntries, sessionStorageEntries, localStorageKeys: Object.keys(localStorageEntries), sessionStorageKeys: Object.keys(sessionStorageEntries), pageUrl: window.location.href, storageOrigin: window.location.origin };
  }).catch(() => ({ localStorageEntries: {}, sessionStorageEntries: {}, localStorageKeys: [] as string[], sessionStorageKeys: [] as string[], pageUrl: url, storageOrigin: null }));

  return {
    scenario: SCENARIO,
    artifactId: "storage_snapshot_pre_consent",
    capturedAtMs: elapsed(scanStartedAtMs),
    consentStateAtTime: "pre_consent",
    url: storage.pageUrl,
    captureContext: storageCaptureContextSchema.safeParse({ contractVersion: "storage-capture-context.v1", origin: storage.storageOrigin, localStorageReadComplete: true, sessionStorageReadComplete: true }).data,
    localStorage: storage.localStorageEntries,
    sessionStorage: storage.sessionStorageEntries,
    localStorageKeys: storage.localStorageKeys,
    sessionStorageKeys: storage.sessionStorageKeys,
    valuesRedacted: true,
    evidenceRefs: [],
  };
}

async function captureScriptEvents(
  page: Page,
  scanStartedAtMs: number,
  firstPartyHostname: string | undefined,
): Promise<ScriptEvent[]> {
  const scripts = await page.evaluate(() =>
    [...document.scripts].map((script) => ({
      src: script.src || undefined,
      async: script.async,
      defer: script.defer,
    })),
  ).catch(() => []);

  return scriptEventsFromRows(scripts, scanStartedAtMs, firstPartyHostname);
}

function scriptEventsFromRows(
  scripts: Array<{ async: boolean; defer: boolean; src?: string }>,
  scanStartedAtMs: number,
  firstPartyHostname: string | undefined,
): ScriptEvent[] {
  return scripts.map((script) => {
    const hostname = getHostname(script.src) ?? undefined;
    const registrableDomain = getRegistrableDomain(hostname) ?? undefined;
    const party = classifyHostnameParty(hostname, firstPartyHostname);
    return {
      eventId: nextId("script"),
      eventType: "script",
      timestampMs: elapsed(scanStartedAtMs),
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      consentStateAtTime: "pre_consent",
      pagePhase: "dom_content_loaded",
      url: script.src,
      hostname,
      registrableDomain,
      firstParty: party === "first_party",
      thirdParty: party === "third_party",
      evidenceRefs: [],
      confidence: script.src ? 0.9 : 0.65,
      directVsInferred: "direct",
      scriptUrl: script.src,
      inline: !script.src,
      async: script.async,
      defer: script.defer,
    };
  });
}

async function captureIframeEvents(
  page: Page,
  scanStartedAtMs: number,
  firstPartyHostname: string | undefined,
): Promise<IframeEvent[]> {
  const frames = await page.evaluate(() =>
    [...document.querySelectorAll("iframe")].map((frame) => ({
      src: frame.src || undefined,
      name: frame.name || undefined,
    })),
  ).catch(() => []);

  return iframeEventsFromRows(frames, scanStartedAtMs, firstPartyHostname);
}

function iframeEventsFromRows(
  frames: Array<{ name?: string; src?: string }>,
  scanStartedAtMs: number,
  firstPartyHostname: string | undefined,
): IframeEvent[] {
  return frames.map((frame) => {
    const hostname = getHostname(frame.src) ?? undefined;
    const registrableDomain = getRegistrableDomain(hostname) ?? undefined;
    const party = classifyHostnameParty(hostname, firstPartyHostname);
    return {
      eventId: nextId("iframe"),
      eventType: "iframe",
      timestampMs: elapsed(scanStartedAtMs),
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      consentStateAtTime: "pre_consent",
      pagePhase: "dom_content_loaded",
      url: frame.src,
      hostname,
      registrableDomain,
      firstParty: party === "first_party",
      thirdParty: party === "third_party",
      evidenceRefs: [],
      confidence: frame.src ? 0.9 : 0.6,
      directVsInferred: "direct",
      frameUrl: frame.src,
      frameName: frame.name,
    };
  });
}

async function installBrowserApiAccessProbe(browserContext: BrowserContext, observeActiveLoads: boolean): Promise<void> {
  await browserContext.addInitScript({
    content: `(() => {
      const globalTarget = window;
      if (${observeActiveLoads} && window === window.top && location.protocol === "https:") {
        const loads = new Map();
        const readLoads = () => Array.from(loads, ([url, kind]) => ({ url, kind }));
        Object.defineProperty(window, "__certscoreReadActiveHttpLoads", { value: readLoads });
        document.addEventListener("load", event => {
          const node = event.target;
          if (!event.isTrusted || loads.size >= 25 || !node || node.getRootNode?.() !== document || node.integrity) return;
          const script = node instanceof HTMLScriptElement &&
            ["", "module", "text/javascript", "application/javascript", "text/ecmascript", "application/ecmascript"].includes(node.type.trim().toLowerCase());
          const stylesheet = node instanceof HTMLLinkElement && node.relList.contains("stylesheet") &&
            node.sheet && !node.sheet.disabled && (!node.media || matchMedia(node.media).matches);
          if (!script && !stylesheet) return;
          const url = script ? node.src : node.href;
          if (!url.startsWith("http://") || url.length > 500) return;
          const resource = new URL(url);
          if (!resource.username && !resource.password) loads.set(url, script ? "script" : "stylesheet");
        }, true);
      }
      const accesses = Array.isArray(globalTarget.__certscoreBrowserApiAccesses)
        ? globalTarget.__certscoreBrowserApiAccesses
        : [];
      globalTarget.__certscoreBrowserApiAccesses = accesses;
      globalTarget.__certscoreBrowserApiProbeInstalled = true;
      globalTarget.__certscoreBrowserApiProbeErrors = [];
      const record = (apiName, category) => {
        if (accesses.length >= 60 || accesses.some((entry) => entry.apiName === apiName)) {
          return;
        }
        accesses.push({
          apiName,
          category,
          timestampMs: Math.max(0, Math.round(performance.now())),
        });
      };
      const recordError = (label, error) => {
        try {
          globalTarget.__certscoreBrowserApiProbeErrors.push(label + ":" + String(error && error.message ? error.message : error));
        } catch {}
      };
      const wrapMethod = (target, methodName, apiName, category) => {
        try {
          const descriptor = target ? Object.getOwnPropertyDescriptor(target, methodName) : undefined;
          if (!descriptor || typeof descriptor.value !== "function" || !descriptor.configurable) {
            return;
          }
          const original = descriptor.value;
          Object.defineProperty(target, methodName, {
            ...descriptor,
            value: function wrappedBrowserApiAccess(...args) {
              record(apiName, category);
              return original.apply(this, args);
            },
          });
        } catch (error) {
          recordError(apiName, error);
        }
      };
      const wrapGetter = (target, propertyName, apiName, category) => {
        try {
          const descriptor = target ? Object.getOwnPropertyDescriptor(target, propertyName) : undefined;
          if (!descriptor || typeof descriptor.get !== "function" || !descriptor.configurable) {
            return;
          }
          const original = descriptor.get;
          Object.defineProperty(target, propertyName, {
            ...descriptor,
            get: function wrappedBrowserApiGetter() {
              record(apiName, category);
              return original.call(this);
            },
          });
        } catch (error) {
          recordError(apiName, error);
        }
      };

      wrapMethod(window.HTMLCanvasElement && window.HTMLCanvasElement.prototype, "toDataURL", "HTMLCanvasElement.toDataURL", "canvas");
      wrapMethod(window.HTMLCanvasElement && window.HTMLCanvasElement.prototype, "toBlob", "HTMLCanvasElement.toBlob", "canvas");
      wrapMethod(window.CanvasRenderingContext2D && window.CanvasRenderingContext2D.prototype, "getImageData", "CanvasRenderingContext2D.getImageData", "canvas");
      wrapMethod(window.WebGLRenderingContext && window.WebGLRenderingContext.prototype, "getParameter", "WebGLRenderingContext.getParameter", "webgl");
      wrapMethod(window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype, "getParameter", "WebGL2RenderingContext.getParameter", "webgl");
      wrapMethod(window.AudioContext && window.AudioContext.prototype, "createOscillator", "AudioContext.createOscillator", "audio");
      wrapMethod(window.OfflineAudioContext && window.OfflineAudioContext.prototype, "startRendering", "OfflineAudioContext.startRendering", "audio");
      wrapGetter(window.Navigator && window.Navigator.prototype, "plugins", "Navigator.plugins", "plugins");
      wrapGetter(window.Navigator && window.Navigator.prototype, "mimeTypes", "Navigator.mimeTypes", "plugins");

      try {
        const userAgentData = navigator.userAgentData;
        if (userAgentData && typeof userAgentData.getHighEntropyValues === "function") {
          const original = userAgentData.getHighEntropyValues.bind(userAgentData);
          userAgentData.getHighEntropyValues = (hints) => {
            record("NavigatorUAData.getHighEntropyValues:" + hints.slice(0, 8).join(","), "high_entropy_client_hints");
            return original(hints);
          };
        }
      } catch (error) {
        recordError("NavigatorUAData.getHighEntropyValues", error);
      }
    })();`
  });
}

async function captureBrowserApiAccessEvents(
  page: Page,
  scanStartedAtMs: number,
  normalizedUrl: string,
): Promise<RuntimeEvidenceEvent[]> {
  const rows = await page.evaluate(() => {
    const globalTarget = window as unknown as {
      __certscoreBrowserApiAccesses?: Array<{ apiName: string; category: string; timestampMs: number }>;
    };
    return globalTarget.__certscoreBrowserApiAccesses ?? [];
  }).catch(() => []);

  return browserApiAccessEventsFromRows(rows, scanStartedAtMs, normalizedUrl);
}

function browserApiAccessEventsFromRows(
  rows: Array<{ apiName: string; category: string; timestampMs: number }>,
  scanStartedAtMs: number,
  normalizedUrl: string,
): RuntimeEvidenceEvent[] {
  const hostname = getHostname(normalizedUrl) ?? undefined;
  const registrableDomain = getRegistrableDomain(hostname) ?? undefined;

  return rows.slice(0, 60).map((row, index) => ({
    eventId: nextId("browser_api"),
    eventType: "browser_api_access",
    timestampMs: Math.max(0, elapsed(scanStartedAtMs) - Math.max(0, rows.length - index - 1)),
    sourceScanner: SOURCE_SCANNER,
    scenario: SCENARIO,
    consentStateAtTime: "pre_consent",
    pagePhase: "dom_content_loaded",
    url: normalizedUrl,
    hostname,
    registrableDomain,
    firstParty: true,
    thirdParty: false,
    evidenceRefs: [{
      refId: `browser_api_${index}`,
      eventType: "browser_api_access",
      label: `Browser API access: ${row.apiName}`,
      excerpt: row.category,
      url: normalizedUrl,
    }],
    confidence: 0.82,
    directVsInferred: "direct",
  }));
}

type ConsentGateSnapshot = {
  cmpFrameKeys: string[];
  cmpScriptKeys: string[];
  mutationCount: number;
  metadataComplete: boolean;
  observation: ConsentUiObservation;
  pageAgeMs: number;
};

type ConsentGateProgress =
  | "reject_control_retained"
  | "accept_control_retained"
  | "preferences_control_retained"
  | "classified_control_inventory_increased"
  | "consent_surface_became_likely"
  | "text_backed_consent_surface_retained"
  | "canonical_cmp_frame_appeared"
  | "canonical_cmp_script_appeared";

type ConsentGateLabel = "4s" | "6s" | "8s" | "10s" | "12s" | "14s" | "16s" | "18s" | "20s" | "22s" | "24s";

type ConsentGateShadowExitCandidate = {
  gate: ConsentGateLabel;
  gateMs: number;
  mode: "early_shadow" | "audit_holdout";
  proofStableAfterGateWork: boolean;
  snapshot: ConsentGateSnapshot;
};

export function hasConsentGateReachedHardCap(pageAgeMs: number) {
  return Math.max(0, pageAgeMs) >= CONSENT_GATE_HARD_CAP_MS;
}

export function shouldExtendConsentGateToHardCap(progress: ConsentGateProgress | undefined) {
  return progress !== undefined && progress !== "canonical_cmp_script_appeared";
}

export function shouldExitStablePartialConsentGate(input: {
  controlCount: number;
  progressObserved: boolean;
  proofStable: boolean;
  stableForMs: number;
}) {
  return input.proofStable &&
    input.controlCount > 0 &&
    input.stableForMs >= CONSENT_GATE_STABILITY_MS &&
    !input.progressObserved;
}

export function consentGateStablePartialDisposition(
  checkpointMs: number,
  auditHoldout: boolean,
): "early_shadow" | "audit_holdout" | "exit" {
  if (checkpointMs < CONSENT_GATE_LIVE_PARTIAL_EXIT_FLOOR_MS) {
    return "early_shadow";
  }
  if (auditHoldout && checkpointMs < CONSENT_GATE_STRONG_CMP_FLOOR_MS) {
    return "audit_holdout";
  }
  return "exit";
}

export function consentGateAuditBucket(value: string) {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0) % CONSENT_GATE_AUDIT_BUCKETS;
}

export function consentGateCheckpointSchedule(entryPageAgeMs: number) {
  const normalizedEntryAgeMs = Math.max(0, entryPageAgeMs);
  const lastExpiredCheckpoint = [...CONSENT_GATE_CHECKPOINTS_MS]
    .reverse()
    .find((checkpointMs) => checkpointMs <= normalizedEntryAgeMs);
  return [
    ...(lastExpiredCheckpoint === undefined ? [] : [lastExpiredCheckpoint]),
    ...CONSENT_GATE_CHECKPOINTS_MS.filter((checkpointMs) => checkpointMs > normalizedEntryAgeMs),
  ];
}

export function consentGateProbeBudget(remainingToGateMs: number) {
  const totalBudgetMs = Math.max(0, Math.floor(remainingToGateMs));
  if (totalBudgetMs <= 0) {
    return {
      accessibilityTimeoutMs: 100,
      rapidInventoryTimeoutMs: 100,
      returnAfterRapidSnapshot: true,
      waitForControlTimeoutMs: 0,
    } as const;
  }

  const rapidInventoryTimeoutMs = Math.min(300, Math.max(100, Math.floor(totalBudgetMs * 0.15)));
  const accessibilityTimeoutMs = Math.min(750, Math.max(100, Math.floor(totalBudgetMs * 0.25)));
  const finishingReserveMs = Math.min(250, Math.max(50, Math.floor(totalBudgetMs * 0.1)));
  return {
    accessibilityTimeoutMs,
    rapidInventoryTimeoutMs,
    returnAfterRapidSnapshot: false,
    waitForControlTimeoutMs: Math.max(
      0,
      totalBudgetMs - rapidInventoryTimeoutMs - accessibilityTimeoutMs - finishingReserveMs,
    ),
  } as const;
}

function consentGateLabel(gateMs: number): ConsentGateLabel {
  return `${Math.round(gateMs / 1_000)}s` as ConsentGateLabel;
}

function isTypedConsentControlProgress(progress: ConsentGateProgress | undefined) {
  return progress === "reject_control_retained" ||
    progress === "accept_control_retained" ||
    progress === "preferences_control_retained" ||
    progress === "classified_control_inventory_increased";
}

export function createConsentCheckpointRetention(input: {
  current: ConsentUiObservation;
  deadlineAtMs: number;
  scanStartedAtMs: number;
  readBinding: () => { url: string; documentIdentity?: BrowserDocumentIdentity };
}) {
  const initial = input.readBinding();
  const binding = { ...initial, documentIdentity: initial.documentIdentity ? { ...initial.documentIdentity } : undefined };
  const unknown = (live: ReturnType<typeof input.readBinding>): ConsentUiObservation => ({
    ...emptyConsentUiObservation(input.scanStartedAtMs, live.url), documentIdentity: live.documentIdentity,
    inventoryOutcome: "document_mismatch", basis: ["inventory:semantic_checkpoint_document_mismatch"],
    captureDiagnostics: { completedChannels: [], timedOutChannels: [], failedChannels: [] },
  });
  let retained = sameDocumentCaptureBinding(binding, { url: input.current.documentUrl ?? "", documentIdentity: input.current.documentIdentity })
    ? input.current : unknown(binding);
  let open = true;
  return {
    observe(observation: ConsentUiObservation) {
      if (!open || Date.now() >= input.deadlineAtMs ||
        !observation.controls.some(control => control.visible === true) ||
        !sameDocumentCaptureBinding(binding, input.readBinding()) ||
        !sameDocumentCaptureBinding(binding, { url: observation.documentUrl ?? "", documentIdentity: observation.documentIdentity })) return;
      const controls = observation.controls.filter(control => control.visible === true);
      retained = mergeConsentUiObservations(retained, { ...observation, controls,
        visibleChoiceLabels: controls.map(control => control.label),
        acceptControlObserved: controls.some(control => control.actionType === "accept_all"),
        rejectControlObserved: controls.some(control => control.actionType === "reject_all"),
        managePreferencesControlObserved: controls.some(control => control.actionType === "manage_preferences" || control.actionType === "save_preferences"),
      }, "inventory:completed_semantic_channel_retained");
    },
    fallback() {
      const live = input.readBinding();
      if (!sameDocumentCaptureBinding(binding, live)) return unknown(live);
      if (retained === input.current || retained.controls.length === 0) return retained;
      // The completed subchannel is factual; the interrupted aggregate probe
      // must not claim its later enrichment/inspection finished.
      return { ...retained, captureStatus: "incomplete" as const,
        inventoryOutcome: retained.inventoryOutcome === "frame_inaccessible" ? "frame_inaccessible" as const : "partial" as const,
        basis: unique([...retained.basis, "inventory:bounded_semantic_partial_channels"]) };
    },
    close() { open = false; },
  };
}

async function readConsentGateSemanticCheckpoint(input: {
  current: ConsentUiObservation;
  page: Page;
  scanStartedAtMs: number;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
  timeoutMs: number;
  label: string;
  accessibilityTimeoutMs: number;
  rapidInventoryTimeoutMs: number;
}): Promise<ConsentUiObservation> {
  const retention = createConsentCheckpointRetention({ current: input.current,
    deadlineAtMs: Date.now() + input.timeoutMs,
    scanStartedAtMs: input.scanStartedAtMs,
    readBinding: () => ({ url: input.page.url(), documentIdentity: currentBrowserDocumentIdentity(input.page) }) });
  try {
    return await recordBoundedTiming(input.timingBreakdown, input.label,
      "Bounded semantic read retains completed same-document channels if later enrichment exhausts the existing deadline.",
      input.timeoutMs, () => detectConsentUi(input.page, input.scanStartedAtMs, 0, {
        accessibilityTimeoutMs: input.accessibilityTimeoutMs,
        rapidInventoryTimeoutMs: input.rapidInventoryTimeoutMs,
        returnAfterRapidSnapshot: false,
        onEarlyInventory: observation => retention.observe(observation),
      }), () => retention.fallback());
  } finally { retention.close(); }
}

export async function detectConsentUiWithAdaptiveCmpGates(input: {
  auditHoldout?: boolean;
  cmpRuntimeObservations: CmpRuntimeObservation[];
  initialObservation: ConsentUiObservation;
  navigationStartedAtMs: number;
  settlePendingCmpInitialization?: (deadlineAtMs: number) => Promise<{ outcome: string; durationMs: number }>;
  stablePartialProofPacket: boolean;
  resolveStablePartialProofPacket?: (observation: ConsentUiObservation) => boolean;
  onTenSecondGate?: () => Promise<ConsentUiObservation>;
  beforeInventory?: () => Promise<void>;
  page: Page;
  scanStartedAtMs: number;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
  deadlineAtMs: number;
}): Promise<ConsentUiObservation> {
  let current = input.initialObservation;
  let previous = await captureConsentGateSnapshot(input, current);
  let shadowExitCandidate: ConsentGateShadowExitCandidate | undefined;
  const navigationOffsetFromScanMs = Math.max(0, input.navigationStartedAtMs - input.scanStartedAtMs);
  let lastTypedControlProgressAtMs = current.controls.length > 0
    ? Math.max(0, current.observedAtMs - navigationOffsetFromScanMs)
    : undefined;
  const auditHoldout = input.auditHoldout ?? consentGateAuditBucket(
    `${safePageUrl(input.page, "about:blank")}|${input.scanStartedAtMs}`,
  ) === 0;
  const finish = (
    snapshot: ConsentGateSnapshot,
    gate: ConsentGateLabel,
    decision: string,
    progress: ConsentGateProgress | undefined,
    telemetry: "record" | "marker_only" = "record",
  ) => {
    const result = recordConsentGateDecision(
      input.timingBreakdown,
      current,
      snapshot,
      gate,
      decision,
      progress,
      telemetry,
    );
    if (shadowExitCandidate) {
      recordConsentGateShadowOutcome(
        input.timingBreakdown,
        shadowExitCandidate,
        snapshot,
        gate,
      );
    }
    return result;
  };

  if (previous.pageAgeMs >= CONSENT_GATE_HARD_CAP_MS) {
    return finish(
      previous,
      "24s",
      hasSufficientFirstLayerConsentControls(current) ? "complete_exit" : "late_entry_hard_cap_exit",
      undefined,
    );
  }

  const checkpointSchedule = consentGateCheckpointSchedule(previous.pageAgeMs);
  for (const checkpointMs of checkpointSchedule) {
    const gate = consentGateLabel(checkpointMs);
    const remainingToCheckpointMs = Math.max(
      0,
      checkpointMs - (Date.now() - input.navigationStartedAtMs),
    );
    const remainingModuleBudgetMs = Math.max(0, input.deadlineAtMs - Date.now());
    const waitMs = Math.min(remainingToCheckpointMs, remainingModuleBudgetMs);
    if (waitMs > 0) {
      await input.page.waitForTimeout(waitMs).catch(() => undefined);
    }

    if (Date.now() >= input.deadlineAtMs) {
      const deadlineObservation = await readRapidFirstLayerConsentUiObservation(
        input.page,
        input.scanStartedAtMs,
        250,
        "retry",
      );
      current = mergeConsentUiObservations(
        current,
        deadlineObservation,
        "adaptive_gate_inventory:module_deadline_final_read",
      );
      const deadlineSemanticObservation = await readConsentGateSemanticCheckpoint({
        ...input, current, label: "consent gate deadline typed inventory", timeoutMs: 500,
        accessibilityTimeoutMs: 350, rapidInventoryTimeoutMs: 150,
      });
      current = mergeConsentUiObservations(
        current,
        deadlineSemanticObservation,
        "adaptive_gate_semantic_inventory:module_deadline_final_read",
      );
      const deadlineSnapshot = await captureConsentGateSnapshot(input, current);
      return finish(
        deadlineSnapshot,
        gate,
        hasSufficientFirstLayerConsentControls(current) ? "complete_exit" : "module_deadline_exit",
        meaningfulConsentGateProgress(previous, deadlineSnapshot),
      );
    }

    await input.beforeInventory?.();
    const rapidObservation = await readRapidFirstLayerConsentUiObservation(
      input.page,
      input.scanStartedAtMs,
      Math.min(250, Math.max(100, input.deadlineAtMs - Date.now())),
      "retry",
    );
    current = mergeConsentUiObservations(
      current,
      rapidObservation,
      `adaptive_gate_inventory:${gate}`,
    );
    let snapshot = await captureConsentGateSnapshot(input, current);
    let progress = meaningfulConsentGateProgress(previous, snapshot);

    if (checkpointMs === 10_000 && !hasSufficientFirstLayerConsentControls(current) && input.onTenSecondGate) {
      const postCaptureObservation = await input.onTenSecondGate();
      current = mergeConsentUiObservations(
        current,
        postCaptureObservation,
        "adaptive_gate_inventory:10s_supplemental_capture",
      );
      snapshot = await captureConsentGateSnapshot(input, current);
      progress = meaningfulConsentGateProgress(previous, snapshot);
    }

    const topologyProgress = progress === "canonical_cmp_frame_appeared" ||
      progress === "canonical_cmp_script_appeared";
    const shouldRunSemanticCheckpoint = (
      checkpointMs === 18_000 ||
      (checkpointMs === 12_000 && current.controls.length === 0) ||
      isTypedConsentControlProgress(progress) ||
      topologyProgress
    ) && input.deadlineAtMs - Date.now() >= 250;
    if (shouldRunSemanticCheckpoint) {
      const semanticBudgetMs = Math.min(750, Math.max(250, input.deadlineAtMs - Date.now()));
      const semanticObservation = await readConsentGateSemanticCheckpoint({
        ...input, current, label: "consent gate semantic checkpoint", timeoutMs: semanticBudgetMs,
        accessibilityTimeoutMs: semanticBudgetMs, rapidInventoryTimeoutMs: Math.min(200, semanticBudgetMs),
      });
      current = mergeConsentUiObservations(
        current,
        semanticObservation,
        `adaptive_gate_semantic_inventory:${gate}`,
      );
      snapshot = await captureConsentGateSnapshot(input, current);
      progress = meaningfulConsentGateProgress(previous, snapshot);
    }

    if (isTypedConsentControlProgress(progress)) {
      lastTypedControlProgressAtMs = snapshot.pageAgeMs;
    } else if (lastTypedControlProgressAtMs === undefined && current.controls.length > 0) {
      lastTypedControlProgressAtMs = Math.max(
        0,
        current.observedAtMs - navigationOffsetFromScanMs,
      );
    }

    if (hasSufficientFirstLayerConsentControls(current)) {
      return finish(snapshot, gate, "complete_exit", progress);
    }
    if (hasConsentGateReachedHardCap(snapshot.pageAgeMs) || checkpointMs === CONSENT_GATE_HARD_CAP_MS) {
      return finish(snapshot, gate, "hard_cap_exit", progress);
    }

    const proofStable = snapshot.metadataComplete && previous.metadataComplete &&
      (input.resolveStablePartialProofPacket?.(current) ?? input.stablePartialProofPacket);
    const stableForMs = lastTypedControlProgressAtMs === undefined
      ? 0
      : Math.max(0, snapshot.pageAgeMs - lastTypedControlProgressAtMs);
    const stablePartialExitEligible = shouldExitStablePartialConsentGate({
      controlCount: current.controls.length,
      progressObserved: isTypedConsentControlProgress(progress),
      proofStable,
      stableForMs,
    });
    const stablePartialDisposition = stablePartialExitEligible
      ? consentGateStablePartialDisposition(checkpointMs, auditHoldout)
      : undefined;
    if (stablePartialExitEligible) {
      if (
        stablePartialDisposition === "early_shadow" &&
        !shadowExitCandidate
      ) {
        shadowExitCandidate = {
          gate,
          gateMs: checkpointMs,
          mode: "early_shadow",
          proofStableAfterGateWork: proofStable,
          snapshot,
        };
        recordConsentGateShadowCandidate(input.timingBreakdown, shadowExitCandidate);
      }
      if (stablePartialDisposition === "exit") {
        return finish(
          snapshot,
          gate,
          auditHoldout ? "calibrated_audit_complete_exit" : "calibrated_stable_partial_exit",
          progress,
        );
      }
      if (
        stablePartialDisposition === "audit_holdout" &&
        !shadowExitCandidate
      ) {
        shadowExitCandidate = {
          gate,
          gateMs: checkpointMs,
          mode: "audit_holdout",
          proofStableAfterGateWork: proofStable,
          snapshot,
        };
        recordConsentGateShadowCandidate(input.timingBreakdown, shadowExitCandidate);
      }
    }

    if (
      checkpointMs >= CONSENT_GATE_STRONG_CMP_FLOOR_MS &&
      current.controls.length === 0
    ) {
      if (input.settlePendingCmpInitialization) {
        const settled = await input.settlePendingCmpInitialization(Math.min(
          input.deadlineAtMs, input.navigationStartedAtMs + CONSENT_GATE_HARD_CAP_MS,
        ));
        if (settled.durationMs > 0) input.timingBreakdown.push({
          label: "conditional CMP initialization settle",
          durationMs: settled.durationMs,
          outcome: settled.outcome === "settled" ? "completed" : settled.outcome === "budget_exhausted" ? "timed_out" : "skipped",
          detail: `${CMP_INITIALIZATION_SETTLE_POLICY.version}; outcome=${settled.outcome}; maximumWaitMs=${CMP_INITIALIZATION_SETTLE_POLICY.maxWaitMs}; hardCapMs=${CONSENT_GATE_HARD_CAP_MS}`,
        });
      }
      return finish(snapshot, gate, "strong_cmp_no_control_progress_exit", progress);
    }
    if (
      checkpointMs >= CONSENT_GATE_STRONG_CMP_FLOOR_MS &&
      current.controls.length > 0 &&
      !proofStable &&
      !isTypedConsentControlProgress(progress)
    ) {
      return finish(snapshot, gate, "partial_proof_incomplete_safety_exit", progress);
    }

    const decision = stablePartialDisposition === "early_shadow"
      ? "early_partial_shadow_continue_8s"
      : stablePartialDisposition === "audit_holdout"
        ? "probability_audit_holdout_continue_18s"
        : isTypedConsentControlProgress(progress)
          ? "typed_progress_reset_2s_stability"
          : current.controls.length > 0
            ? proofStable
              ? "partial_wait_for_2s_stability"
              : "partial_proof_incomplete_continue"
            : "strong_cmp_no_control_progress_continue_18s";
    current = recordConsentGateDecision(
      input.timingBreakdown,
      current,
      snapshot,
      gate,
      decision,
      progress,
    );
    previous = snapshot;
  }

  const finalSnapshot = await captureConsentGateSnapshot(input, current);
  return finish(finalSnapshot, "24s", "hard_cap_exit", undefined);
}

export async function captureConsentGateSnapshot(
  input: {
    cmpRuntimeObservations: CmpRuntimeObservation[];
    navigationStartedAtMs: number;
    page: Page;
  },
  observation: ConsentUiObservation,
): Promise<ConsentGateSnapshot> {
  const cmpHostnames = cmpSignalHostnames(input.cmpRuntimeObservations);
  const frameKeys = input.page.frames()
    .map((frame) => frame.url())
    .filter((url) => matchesConsentGateCmpHostname(url, cmpHostnames))
    .sort();
  // Scheduling metadata must not consume the control-proof capture window.
  // One bounded browser call replaces an unbounded install + locator + read.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const metadata = await Promise.race([
    input.page.evaluate(() => {
      const scope = window as typeof window & {
        __certscoreConsentGateMutations?: { count: number; lastMutationAtMs: number };
      };
      if (!scope.__certscoreConsentGateMutations) {
        scope.__certscoreConsentGateMutations = { count: 0, lastMutationAtMs: Date.now() };
        new MutationObserver(mutations => {
          const state = scope.__certscoreConsentGateMutations;
          if (state) { state.count += mutations.length; state.lastMutationAtMs = Date.now(); }
        }).observe(document.documentElement, { attributes: true, childList: true, subtree: true });
      }
      return {
        scriptUrls: Array.from(document.scripts).slice(0, 200).map(script => script.src).filter(Boolean),
        mutationCount: scope.__certscoreConsentGateMutations.count,
      };
    }).catch(() => null),
    new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 300); }),
  ]).finally(() => { if (timer) clearTimeout(timer); });
  const scriptUrls = metadata?.scriptUrls ?? [];
  const mutationCount = metadata?.mutationCount ?? 0;
  return {
    cmpFrameKeys: unique(frameKeys),
    cmpScriptKeys: unique(
      scriptUrls.filter((url) => matchesConsentGateCmpHostname(url, cmpHostnames)),
    ),
    mutationCount,
    metadataComplete: metadata !== null,
    observation,
    pageAgeMs: Math.max(0, Date.now() - input.navigationStartedAtMs),
  };
}

function cmpSignalHostnames(observations: CmpRuntimeObservation[]): Set<string> {
  const hostnames = new Set<string>();
  for (const observation of observations) {
    for (const signal of observation.signals) {
      const hostname = getHostname(signal.url ?? signal.matchedValueRedacted);
      if (hostname) {
        hostnames.add(hostname);
      }
    }
  }
  return hostnames;
}

function matchesConsentGateCmpHostname(value: string, cmpHostnames: Set<string>): boolean {
  const hostname = getHostname(value);
  if (!hostname) {
    return false;
  }
  return [...cmpHostnames].some((cmpHostname) =>
    hostname === cmpHostname || hostname.endsWith(`.${cmpHostname}`) || cmpHostname.endsWith(`.${hostname}`)
  );
}

function meaningfulConsentGateProgress(
  previous: ConsentGateSnapshot,
  current: ConsentGateSnapshot,
): ConsentGateProgress | undefined {
  if (!previous.observation.rejectControlObserved && current.observation.rejectControlObserved) {
    return "reject_control_retained";
  }
  if (!previous.observation.acceptControlObserved && current.observation.acceptControlObserved) {
    return "accept_control_retained";
  }
  if (!previous.observation.managePreferencesControlObserved && current.observation.managePreferencesControlObserved) {
    return "preferences_control_retained";
  }
  if (current.observation.controls.length > previous.observation.controls.length) {
    return "classified_control_inventory_increased";
  }
  if (!previous.observation.likelyPresent && current.observation.likelyPresent) {
    return "consent_surface_became_likely";
  }
  if (!hasTextBackedConsentSurface(previous.observation) && hasTextBackedConsentSurface(current.observation)) {
    return "text_backed_consent_surface_retained";
  }
  if (current.cmpFrameKeys.some((key) => !previous.cmpFrameKeys.includes(key))) {
    return "canonical_cmp_frame_appeared";
  }
  if (current.cmpScriptKeys.some((key) => !previous.cmpScriptKeys.includes(key))) {
    return "canonical_cmp_script_appeared";
  }
  return undefined;
}

function consentGateTypedState(snapshot: ConsentGateSnapshot) {
  const intents = unique(snapshot.observation.controls.map((control) => control.actionType)).sort();
  const aro = [
    snapshot.observation.acceptControlObserved ? "A" : "-",
    snapshot.observation.rejectControlObserved ? "R" : "-",
    snapshot.observation.managePreferencesControlObserved ? "O" : "-",
  ].join("");
  return [
    aro,
    intents.join("+") || "none",
    `n${snapshot.observation.controls.length}`,
    snapshot.observation.likelyPresent ? "surface" : "no_surface",
  ].join("|");
}

function recordConsentGateShadowCandidate(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  candidate: ConsentGateShadowExitCandidate,
) {
  timingBreakdown.push({
    label: "consent gate shadow exit candidate",
    detail: [
      candidate.mode,
      `candidate=${candidate.gate}@${candidate.snapshot.pageAgeMs}`,
      `proof=${candidate.proofStableAfterGateWork}`,
      `from=${consentGateTypedState(candidate.snapshot)}`,
    ].join("; ").slice(0, 240),
    durationMs: 0,
  });
}

function recordConsentGateShadowOutcome(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  candidate: ConsentGateShadowExitCandidate,
  finalSnapshot: ConsentGateSnapshot,
  finalGate: ConsentGateLabel,
) {
  const lateProgress = meaningfulConsentGateProgress(candidate.snapshot, finalSnapshot);
  const candidateEntry = [...timingBreakdown].reverse().find((entry) =>
    entry.label === "consent gate shadow exit candidate"
  );
  const outcome = {
    label: "consent gate shadow exit outcome",
    detail: [
      candidate.mode,
      `candidate=${candidate.gate}@${candidate.snapshot.pageAgeMs}`,
      `proof=${candidate.proofStableAfterGateWork}`,
      `from=${consentGateTypedState(candidate.snapshot)}`,
      `final=${finalGate}@${finalSnapshot.pageAgeMs}`,
      `saveMs=${Math.max(0, finalSnapshot.pageAgeMs - candidate.snapshot.pageAgeMs)}`,
      `late=${lateProgress ?? "none"}`,
      `to=${consentGateTypedState(finalSnapshot)}`,
    ].join("; ").slice(0, 240),
    durationMs: 0,
  };
  if (candidateEntry) {
    Object.assign(candidateEntry, outcome);
    return;
  }
  timingBreakdown.push(outcome);
}

function hasPartialConsentGateEvidence(observation: ConsentUiObservation): boolean {
  return observation.likelyPresent ||
    observation.controls.length > 0 ||
    observation.visibleChoiceLabels.length > 0 ||
    hasTextBackedConsentSurface(observation);
}

function recordConsentGateDecision(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  observation: ConsentUiObservation,
  snapshot: ConsentGateSnapshot,
  gate: ConsentGateLabel,
  decision: string,
  progress: ConsentGateProgress | undefined,
  telemetry: "record" | "marker_only" = "record",
): ConsentUiObservation {
  const marker = `gate_${gate}:${decision}`;
  if (telemetry === "record") {
    const decisionCode = consentGateDecisionCode(decision);
    const token = [
      `${gate}:${decisionCode}`,
      `n${snapshot.observation.controls.length}`,
      `@${snapshot.pageAgeMs}`,
      progress && progress !== "canonical_cmp_script_appeared"
        ? `p=${progress.replaceAll("_control_retained", "").replaceAll("classified_control_inventory_increased", "inventory")}`
        : null,
    ].filter(Boolean).join(":");
    const existing = timingBreakdown.find((entry) => entry.label === "consent gate checkpoints");
    const tokens = [...(existing?.detail?.split(" | ").filter(Boolean) ?? []), token];
    while (tokens.join(" | ").length > 240 && tokens.length > 1) {
      tokens.shift();
    }
    if (existing) {
      existing.detail = tokens.join(" | ");
    } else {
      timingBreakdown.push({
        label: "consent gate checkpoints",
        detail: tokens.join(" | "),
        durationMs: 0,
      });
    }
  }
  return annotateConsentInventoryTimingMarkers(observation, [
    marker,
    ...(progress ? [`gate_progress:${progress}`] : []),
  ]);
}

function consentGateDecisionCode(decision: string) {
  switch (decision) {
    case "complete_exit": return "complete";
    case "hard_cap_exit": return "hard_cap";
    case "late_entry_hard_cap_exit": return "late_hard_cap";
    case "module_deadline_exit": return "deadline";
    case "calibrated_stable_partial_exit": return "stable_exit";
    case "calibrated_audit_complete_exit": return "audit_exit";
    case "early_partial_shadow_continue_8s": return "early_shadow";
    case "probability_audit_holdout_continue_18s": return "audit_hold";
    case "typed_progress_reset_2s_stability": return "progress";
    case "partial_wait_for_2s_stability": return "stabilize";
    case "partial_proof_incomplete_continue": return "proof_wait";
    case "partial_proof_incomplete_safety_exit": return "limited_exit";
    case "strong_cmp_no_control_progress_continue_18s": return "no_control";
    case "strong_cmp_no_control_progress_exit": return "no_control_exit";
    default: return decision.slice(0, 32);
  }
}

export function canReuseCommittedConsentInventory(observation: ConsentUiObservation | undefined,
  pageUrl: string, identity: BrowserDocumentIdentity | undefined): boolean {
  return Boolean(observation && observation.documentUrl === pageUrl && observation.captureStatus === "observed" &&
    observation.inventoryOutcome === "complete_with_controls" && observation.layerInspected === "first_layer" &&
    stableBrowserDocumentIdentity(observation.documentIdentity, identity) &&
    observation.documentIdentity?.source === identity?.source &&
    observation.acceptControlObserved && observation.rejectControlObserved && observation.managePreferencesControlObserved &&
    !observation.inventoryDiagnostics?.timingMarkers.includes("rapid_inventory_toggle_present"));
}

export async function detectConsentUi(
  page: Page,
  scanStartedAtMs: number,
  waitForControlTimeoutMs = 3_500,
  options: {
    accessibilityOnly?: boolean;
    accessibilityTimeoutMs?: number;
    allowFullDocumentCmpControls?: boolean;
    rapidInventoryTimeoutMs?: number;
    waitForActionableChoiceControls?: boolean;
    waitForCompleteChoiceControls?: boolean;
    waitForControlsOnTextOnlySurface?: boolean;
    returnAfterCheapNoEvidence?: boolean;
    returnAfterRapidSnapshot?: boolean;
    initialObservation?: ConsentUiObservation;
    onEarlyInventory?: (observation: ConsentUiObservation) => void;
  } = {},
): Promise<ConsentUiObservation> {
  if (options.accessibilityOnly === true) {
    const accessibilityInventory = await readAccessibilityConsentInventory(
      page,
      options.accessibilityTimeoutMs,
    );
    return annotateConsentInventoryTimingMarkers(
      consentUiObservationFromAccessibilityInventory(
        accessibilityInventory,
        scanStartedAtMs,
        page.url(),
        currentBrowserDocumentIdentity(page),
      ),
      ["accessibility_tree_bounded_retry"],
    );
  }
  const rapidInventoryTimeoutMs = Math.max(
    100,
    Math.min(options.rapidInventoryTimeoutMs ?? 750, 1_500),
  );
  // Run the bounded canonical DOM inventory before the full accessibility
  // tree. Large native trees can consume almost the entire caller budget even
  // when the already-rendered first-layer controls are cheap to read.
  const reusableInitial = canReuseCommittedConsentInventory(options.initialObservation, page.url(), currentBrowserDocumentIdentity(page));
  let rapidObservation = reusableInitial ? options.initialObservation! : await readRapidFirstLayerConsentUiObservation(
    page,
    scanStartedAtMs,
    rapidInventoryTimeoutMs,
    "initial",
  );
  options.onEarlyInventory?.(rapidObservation);
  let rapidInventoryHasPotentialToggle = rapidObservation.inventoryDiagnostics?.timingMarkers.includes(
    "rapid_inventory_toggle_present",
  ) === true;
  if (
    hasSufficientFirstLayerConsentControls(rapidObservation) &&
    !rapidInventoryHasPotentialToggle
  ) {
    return annotateConsentInventoryTimingMarkers(rapidObservation, [
      "rapid_first_layer_inventory",
      "early_exit_controls_found",
    ]);
  }

  if (
    options.returnAfterRapidSnapshot === true &&
    !rapidInventoryHasPotentialToggle
  ) {
    // The initial capture is deliberately bounded to the rapid DOM channel.
    // A completed empty inventory remains factual, while an incomplete
    // inventory is returned immediately and remains unknown. Post-settle DOM
    // text and later recovery passes retain the slower semantic channels
    // without promoting generic page text into an initial consent surface.
    return annotateConsentInventoryTimingMarkers(
      rapidObservation,
      rapidObservation.controls.length > 0
        ? ["rapid_snapshot", "early_exit_controls_found"]
        : ["rapid_snapshot"],
    );
  }

  // Accessibility remains an independent fallback and augmentation channel.
  // Its timeout is bounded so a post-accessibility rapid retry still has an
  // opportunity to inspect the rendered document.
  const earlyAccessibilityInventory = await readAccessibilityConsentInventory(
    page,
    options.accessibilityTimeoutMs ?? 4_500,
  );
  const earlyAccessibilityObservation = consentUiObservationFromAccessibilityInventory(
    earlyAccessibilityInventory,
    scanStartedAtMs,
    page.url(),
    currentBrowserDocumentIdentity(page),
  );
  let earlyChannelObservation = mergeConsentUiObservations(
    earlyAccessibilityObservation,
    rapidObservation,
    "inventory:rapid_before_accessibility",
  );
  options.onEarlyInventory?.(earlyChannelObservation);
  if (
    hasSufficientFirstLayerConsentControls(earlyChannelObservation) &&
    !earlyAccessibilityInventory.hasPotentialToggle &&
    !rapidInventoryHasPotentialToggle
  ) {
    return annotateConsentInventoryTimingMarkers(earlyChannelObservation, [
      "accessibility_tree_early_inventory",
      "early_exit_controls_found",
    ]);
  }

  if (!hasSufficientFirstLayerConsentControls(earlyChannelObservation)) {
    const postAccessibilityRapidObservation = await readRapidFirstLayerConsentUiObservation(
      page,
      scanStartedAtMs,
      rapidInventoryTimeoutMs,
      "post_accessibility",
    );
    rapidObservation = mergeConsentUiObservations(
      rapidObservation,
      postAccessibilityRapidObservation,
      "inventory:rapid_post_accessibility",
    );
    rapidInventoryHasPotentialToggle = rapidObservation.inventoryDiagnostics?.timingMarkers.includes(
      "rapid_inventory_toggle_present",
    ) === true;
    earlyChannelObservation = mergeConsentUiObservations(
      earlyAccessibilityObservation,
      rapidObservation,
      "inventory:rapid_after_accessibility",
    );
    options.onEarlyInventory?.(earlyChannelObservation);
    if (
      hasSufficientFirstLayerConsentControls(earlyChannelObservation) &&
      !earlyAccessibilityInventory.hasPotentialToggle &&
      !rapidInventoryHasPotentialToggle
    ) {
      return annotateConsentInventoryTimingMarkers(earlyChannelObservation, [
        "post_accessibility_rapid_inventory",
        "early_exit_controls_found",
      ]);
    }
  }

  const waitStartedAtMs = Date.now();
  const cheapTextObservation = earlyChannelObservation.controls.length === 0
    ? await readCheapConsentTextObservation(page, scanStartedAtMs)
    : undefined;
  const immediateDomObservation = earlyChannelObservation.controls.length > 0 || cheapTextObservation?.likelyPresent
    ? await readConsentUiObservation(page, scanStartedAtMs, {
        allowFullDocumentCmpControls: options.allowFullDocumentCmpControls,
      })
    : cheapTextObservation ?? earlyChannelObservation;
  const mergedImmediateObservation = mergeConsentUiObservations(
    immediateDomObservation,
    earlyChannelObservation,
    "inventory:prioritized_early_channels",
  );
  const shouldWaitForRequestedRecapture =
    options.waitForActionableChoiceControls === true ||
    options.waitForCompleteChoiceControls === true ||
    options.waitForControlsOnTextOnlySurface === true ||
    options.allowFullDocumentCmpControls === true;
  const requestedControlSetRetained = options.waitForCompleteChoiceControls
    ? hasSufficientFirstLayerConsentControls(mergedImmediateObservation)
    : !options.waitForActionableChoiceControls || hasActionableConsentChoiceControl(mergedImmediateObservation);
  if (
    mergedImmediateObservation.controls.length > 0 && (
      requestedControlSetRetained
    ) ||
    (mergedImmediateObservation.likelyPresent && !options.waitForControlsOnTextOnlySurface) ||
    (!shouldWaitForRequestedRecapture && !mergedImmediateObservation.likelyPresent && page.frames().length <= 1) ||
    (options.returnAfterCheapNoEvidence === true && !mergedImmediateObservation.likelyPresent) ||
    waitForControlTimeoutMs <= 0
  ) {
    return annotateConsentInventoryTimingMarkers(
      mergedImmediateObservation,
      mergedImmediateObservation.controls.length > 0
        ? ["immediate_inventory", "early_exit_controls_found"]
        : ["immediate_inventory"],
    );
  }

  const requireActionableChoiceControl = options.waitForActionableChoiceControls === true ||
    options.waitForCompleteChoiceControls === true
    ? "true"
    : "false";
  await page.waitForFunction(`(() => {
    const requireActionableChoiceControl = ${requireActionableChoiceControl};
    const isVisible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.visibility !== "hidden" &&
        style.display !== "none" &&
        element.getAttribute("aria-hidden") !== "true" &&
        Number.parseFloat(style.opacity || "1") > 0.05
      );
    };
    const isFirstLayerPosition = (element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight &&
          rect.bottom > 0 && rect.left < window.innerWidth && rect.right > 0;
    };
    const hasConsentContext = (element) => {
      let current = element;
      for (let depth = 0; current && depth < 5; depth += 1) {
        if (current === document.body || current === document.documentElement) {
          current = current.parentElement;
          continue;
        }
        const contextText = (current.textContent || "").replace(/\s+/g, " ").trim();
        const contextAttrs = [
          current.getAttribute("aria-label"),
          current.getAttribute("role"),
          current.getAttribute("id"),
          current.getAttribute("class"),
        ].filter(Boolean).join(" ");
        if (/cookie|cookies|privacy|consent|preference|preferences|optanon|onetrust|cmp|trustarc|didomi|usercentrics|cookiebot/i.test(contextText + " " + contextAttrs)) {
          return true;
        }
        current = current.parentElement;
      }
      return false;
    };
    const visibleConsentControls = Array.from(document.querySelectorAll("button, [role='button'], a, input[type='button'], input[type='submit']")).filter((element) => {
      const label = (
        element.getAttribute("aria-label") ||
        element.getAttribute("title") ||
        (element instanceof HTMLInputElement ? element.value : "") ||
        element.textContent ||
        ""
      ).replace(/\s+/g, " ").trim();
      return isVisible(element) &&
        isFirstLayerPosition(element) &&
        label.length > 0 &&
        label.length <= 140 &&
        hasConsentContext(element) &&
        (!requireActionableChoiceControl || label.length <= 80);
    });
    return requireActionableChoiceControl ? visibleConsentControls.length >= 2 : visibleConsentControls.length > 0;
  })()`, undefined, { timeout: waitForControlTimeoutMs }).catch(() => undefined);

  const postWaitRapidObservation = await readRapidFirstLayerConsentUiObservation(page, scanStartedAtMs);
  if (hasSufficientFirstLayerConsentControls(postWaitRapidObservation)) {
    return annotateConsentInventoryTimingMarkers(
      postWaitRapidObservation,
      ["rapid_first_layer_inventory", "post_wait_inventory", "early_exit_controls_found"],
    );
  }

  const postWaitInventory = await readConsentUiObservation(page, scanStartedAtMs, {
    allowFullDocumentCmpControls: options.allowFullDocumentCmpControls,
  });
  const postWaitObservation = rapidObservation.controls.length > 0
    ? mergeConsentUiObservations(postWaitInventory, rapidObservation, "inventory:rapid_first_layer_controls")
    : postWaitInventory;
  const postWaitControlSetRetained = options.waitForCompleteChoiceControls
    ? hasSufficientFirstLayerConsentControls(postWaitObservation)
    : !options.waitForActionableChoiceControls || hasActionableConsentChoiceControl(postWaitObservation);
  if (postWaitControlSetRetained) {
    return annotateConsentInventoryTimingMarkers(
      postWaitObservation,
      postWaitObservation.controls.length > 0
        ? ["immediate_inventory", "post_wait_inventory", "early_exit_controls_found"]
        : ["immediate_inventory", "post_wait_inventory"],
    );
  }

  const remainingWaitMs = waitForControlTimeoutMs - (Date.now() - waitStartedAtMs);
  if (remainingWaitMs > 50) {
    await page.waitForTimeout(remainingWaitMs).catch(() => undefined);
  }

  const finalRapidObservation = await readRapidFirstLayerConsentUiObservation(page, scanStartedAtMs);
  if (hasSufficientFirstLayerConsentControls(finalRapidObservation)) {
    return annotateConsentInventoryTimingMarkers(
      finalRapidObservation,
      ["rapid_first_layer_inventory", "final_inventory", "early_exit_controls_found"],
    );
  }

  const finalInventory = await readConsentUiObservation(page, scanStartedAtMs, {
    allowFullDocumentCmpControls: options.allowFullDocumentCmpControls,
  });
  const finalObservation = rapidObservation.controls.length > 0
    ? mergeConsentUiObservations(finalInventory, rapidObservation, "inventory:rapid_first_layer_controls")
    : finalInventory;
  return annotateConsentInventoryTimingMarkers(
    finalObservation,
    finalObservation.controls.length > 0
      ? ["immediate_inventory", "post_wait_inventory", "final_inventory"]
      : ["immediate_inventory", "post_wait_inventory", "final_inventory", "timing_expired_before_controls_surfaced"],
  );
}

async function readCheapConsentTextObservation(
  page: Page,
  scanStartedAtMs: number,
): Promise<ConsentUiObservation> {
  const text = await page.evaluate(() =>
    (document.body?.innerText ?? document.body?.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12_000)
  ).catch(() => "");
  const observation = buildConsentUiObservationFromEvidence({
    scanStartedAtMs,
    documentUrl: page.url(),
    documentIdentity: currentBrowserDocumentIdentity(page),
    text,
    controls: [],
    fallbackBasis: ["inventory:cheap_text_prefilter"],
    inventoryDiagnostics: {
      candidateContainerCount: 0,
      candidateControlCount: 0,
      retainedControlCount: 0,
      inventorySources: [],
      candidateLabels: [],
      rejectionReasons: [],
      timingMarkers: ["cheap_text_prefilter_completed"],
    },
  });
  // No inventory outcome: a text read neither proves absence nor supersedes
  // a completed typed inventory from this document.
  observation.captureStatus = "incomplete";
  observation.layerInspected = "unknown";
  const canonicalSurfaceText = classifyConsentSurfaceText({ text });
  return canonicalSurfaceText.recoveryHintObserved && !observation.likelyPresent
    ? {
        ...observation,
        basis: [...observation.basis, "canonical_multilingual_consent_recovery_hint"],
        confidence: Math.max(observation.confidence, canonicalSurfaceText.confidence),
      }
    : observation;
}

async function readDirectCmpSemanticConsentUiObservation(
  page: Page,
  scanStartedAtMs: number,
): Promise<ConsentUiObservation> {
  type DirectCmpSemanticInventory = {
    controls: Array<{
      label: string;
      linkHref?: string;
      contextText: string;
      scopeText?: string;
      scopeKind?: "paragraph" | "dialog";
      adjacentText?: string;
      cmpScoped: boolean;
      role?: string;
      selectorHint: string;
      tagName: string;
      semanticallyInteractive?: boolean;
      visible: true;
    }>;
  };
  const snapshot = await page.evaluate<DirectCmpSemanticInventory, {
    canonicalCmpContainerSelectors: string[];
    canonicalConsentInventoryLabels: string[];
  }>((input) => {
    const normalize = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
    const canonicalLabels = new Set(
      input.canonicalConsentInventoryLabels.map((value) => normalize(value).toLowerCase().replace(/\u0307/g, "")),
    );
    const embeddedLabels = [...canonicalLabels].filter((value) => value.length >= 8);
    const semanticControls = document.querySelectorAll<HTMLElement>(
      "button, [role='button'], a, input[type='button'], input[type='submit']",
    );
    const closestCmpContainer = (element: HTMLElement) => {
      for (const selector of input.canonicalCmpContainerSelectors) {
        try {
          const container = element.closest<HTMLElement>(selector);
          if (container) return container;
        } catch {
          // A malformed third-party selector must not fail the bounded probe.
        }
      }
      return null;
    };
    const controls: DirectCmpSemanticInventory["controls"] = [];
    const seen = new Set<string>();
    let visited = 0;
    for (const element of semanticControls) {
      visited += 1;
      if (visited > 5_000) break;
      const label = normalize(
        element.getAttribute("aria-label") ||
        element.getAttribute("title") ||
        (element instanceof HTMLInputElement ? element.value : "") ||
        element.textContent,
      ).slice(0, 120);
      const normalizedLabel = label.toLowerCase().replace(/\u0307/g, "");
      if (!label || !(
        canonicalLabels.has(normalizedLabel) ||
        embeddedLabels.some((phrase) => normalizedLabel.length <= 80 && normalizedLabel.includes(phrase))
      )) {
        continue;
      }
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      if (
        rect.width <= 0 || rect.height <= 0 ||
        rect.top >= window.innerHeight || rect.bottom <= 0 ||
        rect.left >= window.innerWidth || rect.right <= 0 ||
        style.visibility === "hidden" || style.display === "none" ||
        element.getAttribute("aria-hidden") === "true" ||
        Number.parseFloat(style.opacity || "1") <= 0.05
      ) {
        continue;
      }
      const key = `${element.tagName}:${normalizedLabel}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const id = element.getAttribute("id");
      const dataTestId = element.getAttribute("data-testid");
      const cmpContainer = closestCmpContainer(element);
      const contextContainer = cmpContainer ??
        element.closest<HTMLElement>("[role='dialog'],dialog,[aria-modal='true']") ?? element.parentElement;
      const contextParts: string[] = [];
      if (contextContainer && contextContainer !== document.body && contextContainer !== document.documentElement &&
        !contextContainer.closest("footer,header,nav,aside,[role='navigation'],[role='contentinfo']")) {
        const walker = document.createTreeWalker(contextContainer, NodeFilter.SHOW_TEXT);
        for (let inspected = 0, node = walker.nextNode(); node && inspected < 160; inspected += 1, node = walker.nextNode()) {
          if (!element.contains(node) && !node.parentElement?.closest("button, [role='button'], a, input[type='button'], input[type='submit']")) {
            contextParts.push(node.textContent || "");
          }
        }
      }
      const localContext = normalize(contextParts.join(" ")).slice(0, 2_000);
      controls.push({
        label,
        contextText: localContext,
        scopeText: normalize(element.closest<HTMLElement>("p,li,[role=dialog],[role=alertdialog],dialog")?.innerText).slice(0, 2_000),
        scopeKind: element.closest("p,li") ? "paragraph" : "dialog",
        adjacentText: element.nextSibling?.nodeType === Node.TEXT_NODE ? (element.nextSibling.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160) : undefined,
        linkHref: element.localName === "a" && element.namespaceURI === "http://www.w3.org/1999/xhtml"
          ? (element.getAttribute("href")?.trim() && (element as HTMLAnchorElement).href) || "" : undefined,
        cmpScoped: Boolean(cmpContainer),
        role: element.getAttribute("role") || undefined,
        selectorHint: id
          ? `#${id}`
          : dataTestId
            ? `[data-testid="${dataTestId}"]`
            : element.tagName.toLowerCase(),
        tagName: element.tagName.toLowerCase(),
        semanticallyInteractive: element.matches("button,[role='button'],a,[role='link'],input[type='button'],input[type='submit'],summary") || element.hasAttribute("onclick") ||
          element.hasAttribute("tabindex") && Number(element.getAttribute("tabindex")) >= 0,
        visible: true,
      });
      if (controls.length >= 12) break;
    }
    return { controls };
  }, {
    canonicalCmpContainerSelectors: CANONICAL_CMP_CONTAINER_SELECTORS,
    canonicalConsentInventoryLabels: CANONICAL_CONSENT_INVENTORY_LABELS,
  }).catch((): DirectCmpSemanticInventory => ({ controls: [] }));

  let navigationLimited = false;
  const controls = snapshot.controls.map(control => normalizeConsentControlLink(control, page.url())).flatMap((control) => {
    if (hasMultipleCanonicalConsentIntents(control.label)) return [];
    const classification = classifyConsentControlLabel({
      label: control.label,
      linkRole: control.role,
      scopeText: control.scopeText,
      scopeKind: control.scopeKind,
      adjacentText: control.adjacentText,
      linkDestination: control.linkDestination,
      contextText: control.contextText,
      hasConsentContext: control.cmpScoped,
    });
    navigationLimited ||= classification.reasonCodes.includes("unverified_preferences_navigation");
    const actionType = consentUiControlActionTypeFromClassification(classification);
    if (!actionType || (actionType === "other" && !isPaidDeclineClassification(classification))) return [];
    // A directly observed CMP script does not make every generic page
    // "Settings" control a consent control. Contextual and weak labels are
    // retained only when their local DOM surface satisfies canonical consent
    // context. Direct/equivalent labels remain eligible.
    if (!isDirectCmpSemanticControlClassificationEligible(classification)) return [];
    const { contextText: _contextText, scopeText: _scopeText, scopeKind: _scopeKind, cmpScoped: _cmpScoped, ...retainedControl } = control;
    return [{
      ...retainedControl,
      actionType,
      matchedTerm: classification.matchedTerm,
      matchedLocale: classification.matchedLocale,
      matchStrength: classification.matchStrength,
      classifierRegistryVersion: classification.registryVersion,
      classifierReasonCodes: classification.reasonCodes,
      ...retainedAdjacentLabelBinding(control, classification.reasonCodes),
      classifierVariant: classification.variant,
    }];
  });
  return buildConsentUiObservationFromEvidence({
    scanStartedAtMs,
    documentUrl: page.url(),
    documentIdentity: currentBrowserDocumentIdentity(page),
    text: snapshot.controls.map((control) => `${control.contextText} ${control.label}`).join(" ").slice(0, 12_000),
    controls,
    fallbackBasis: [...(controls.length > 0 ? ["inventory:direct_cmp_semantic_controls"] : []), ...(navigationLimited ? [UNRESOLVED_CONSENT_DECISION] : [])],
    inventoryDiagnostics: {
      candidateContainerCount: controls.length > 0 ? 1 : 0,
      candidateControlCount: snapshot.controls.length,
      retainedControlCount: controls.length,
      inventorySources: controls.length > 0 ? ["viewport"] : [],
      candidateLabels: snapshot.controls.map((control) => control.label),
      rejectionReasons: [],
      timingMarkers: [
        "post_screenshot_direct_cmp_inventory_completed",
        ...(controls.length > 0 ? ["early_exit_controls_found"] : []),
      ],
    },
  });
}

export async function readRapidFirstLayerConsentUiObservation(
  page: Page,
  scanStartedAtMs: number,
  timeoutMs = 750,
  phase: "initial" | "post_accessibility" | "post_settle" | "retry" = "retry",
): Promise<ConsentUiObservation> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const boundedTimeoutMs = Math.max(100, Math.min(timeoutMs, 1_500));
  let captureStage = "probe_presence";
  try {
    return await Promise.race([
      readRapidFirstLayerConsentUiObservationUnbounded(page, scanStartedAtMs, phase, Date.now() + boundedTimeoutMs - 25, (stage) => { captureStage = stage; }),
      new Promise<ConsentUiObservation>((resolve) => {
        timer = setTimeout(() => {
          resolve({
            ...emptyConsentUiObservation(scanStartedAtMs, page.url()),
            captureDiagnostics: {
              completedChannels: [],
              timedOutChannels: ["dom_inventory"],
              failedChannels: [],
            },
            basis: ["inventory:rapid_dom_timed_out", `inventory:rapid_timeout_stage:${captureStage}`],
            inventoryDiagnostics: {
              candidateContainerCount: 0,
              candidateControlCount: 0,
              retainedControlCount: 0,
              inventorySources: [],
              candidateLabels: [],
              rejectionReasons: ["timing_expired_before_controls_surfaced"],
              timingMarkers: [`rapid_inventory_${phase}_timed_out`],
            },
          });
        }, boundedTimeoutMs);
      }),
    ]);
  } catch {
    return {
      ...emptyConsentUiObservation(scanStartedAtMs, page.url()),
      captureDiagnostics: {
        completedChannels: [],
        timedOutChannels: [],
        failedChannels: ["dom_inventory"],
      },
      basis: ["inventory:rapid_dom_failed"],
      inventoryDiagnostics: {
        candidateContainerCount: 0,
        candidateControlCount: 0,
        retainedControlCount: 0,
        inventorySources: [],
        candidateLabels: [],
        rejectionReasons: ["inventory_probe_failed"],
        timingMarkers: [`rapid_inventory_${phase}_failed`],
      },
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

async function readRapidFirstLayerConsentUiObservationUnbounded(
  page: Page,
  scanStartedAtMs: number,
  phase: "initial" | "post_accessibility" | "post_settle" | "retry",
  deadlineAtMs: number,
  onStage: (stage: string) => void,
): Promise<ConsentUiObservation> {
  type RapidConsentInventory = {
    documentReadyState: DocumentReadyState;
    inventoryTruncated?: boolean;
    controls: Array<{
      cmpScoped: boolean;
      scopeText?: string;
      scopeKind?: "paragraph" | "dialog";
      adjacentText?: string;
      contextText?: string;
      label: string;
      linkHref?: string;
      role?: string;
      selectorHint: string;
      exactNativeButtonSelector?: string;
      tagName: string;
      semanticallyInteractive?: boolean;
      visible: true;
    }>;
    contextText: string;
    defaultTogglePurposeLabels: string[];
    defaultToggleStatesObserved: boolean | null;
    hasPotentialToggle: boolean;
    nonEssentialDefaultsOff: boolean | null;
    necessaryPreferenceLabels: string[];
    necessaryPreferenceSelectionObserved: boolean | null;
    precheckedOptionalPurposeCount: number;
    precheckedOptionalPurposeLabels: string[];
    rejectedNoContextLabels: string[];
  };
  type RapidConsentInventoryInput = {
    nonFirstLayerSurfaceSelector: string;
    canonicalCmpContainerSelectors: string[];
    canonicalConsentInventoryLabels: string[];
    canonicalConsentContextHints: string[];
    canonicalNecessaryPreferenceLabels: string[];
    canonicalOptionalPreferenceLabels: string[];
  };
  onStage("main_inventory");
  // One self-contained browser call avoids installation/probe round trips and stale page globals.
  const inventorySource = String.raw`(input) => {
    const __name = (fn) => fn;
    const exactNativeButtonSelector = ${exactAcceptSelectorCaptureEnabled() || exactRejectSelectorCaptureEnabled() ||
      page.url() === "https://caiacosmetics.se/" ? exactNativeConsentButtonSelector.toString() : "undefined"};
    const isNonVisitorSurface = ${isNonVisitorConsentSurface.toString()};
    const nonVisitorSurfaces = ${JSON.stringify(CONSENT_NON_VISITOR_SURFACES)};
    const normalize = (value) => (value ?? "").replace(/\s+/g, " ").trim();
    const canonicalLabels = new Set(input.canonicalConsentInventoryLabels.map((value) => normalize(value).toLowerCase().replace(/\u0307/g, "")));
    const embeddedLabels = [...canonicalLabels].filter((value) => value.length >= 8);
    const necessaryPreferenceLabels = input.canonicalNecessaryPreferenceLabels.map((value) => normalize(value).toLowerCase());
    const optionalPreferenceLabels = input.canonicalOptionalPreferenceLabels.map((value) => normalize(value).toLowerCase());
    const contextHints = input.canonicalConsentContextHints.map((value) => normalize(value).toLowerCase());
    const contextPattern = /cookie|cookies|privacy|consent|preference|preferences|tracking|analytics|marketing|data protection/i;
    const labelFor = (element) => normalize(
      element.getAttribute("aria-label") ||
      element.getAttribute("title") ||
      (element instanceof HTMLInputElement ? element.value : "") ||
      element.textContent
    );
    const visibleInFirstLayer = (element) => {
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      const centerX = Math.max(0, Math.min(window.innerWidth - 1, rect.left + rect.width / 2));
      const centerY = Math.max(0, Math.min(window.innerHeight - 1, rect.top + rect.height / 2));
      const centerHit = document.elementFromPoint(centerX, centerY);
      const opacity = Number.parseFloat(style.opacity || "1");
      const hitTestableTransparentOverlay =
        opacity <= 0.05 &&
        style.pointerEvents !== "none" &&
        Boolean(centerHit && (centerHit === element || element.contains(centerHit)));
      return rect.width > 0 && rect.height > 0 &&
        rect.top < window.innerHeight && rect.bottom > 0 &&
        rect.left < window.innerWidth && rect.right > 0 &&
        style.visibility !== "hidden" && style.display !== "none" &&
        style.pointerEvents !== "none" &&
        element.getAttribute("aria-hidden") !== "true" &&
        (opacity > 0.05 || hitTestableTransparentOverlay) &&
        (!centerHit || centerHit === element || element.contains(centerHit));
    };
    const consentContextFor = (element) => {
      let current = element.parentElement;
      for (let depth = 0; current && depth < 8; depth += 1) {
        if (current === document.body || current === document.documentElement ||
          /^(?:nav|footer|header|aside)$/i.test(current.tagName) ||
          /^(?:navigation|contentinfo|menu|menubar)$/i.test(current.getAttribute("role") || "")) return "";
        {
          const attrs = normalize([
            current.getAttribute("id"),
            current.getAttribute("class"),
            current.getAttribute("role"),
            current.getAttribute("aria-label"),
            current.getAttribute("data-testid"),
          ].filter(Boolean).join(" "));
          const contextParts = [];
          const walker = current.ownerDocument.createTreeWalker(current, NodeFilter.SHOW_TEXT);
          for (let inspected = 0, node = walker.nextNode(); node && inspected < 160; inspected += 1, node = walker.nextNode()) {
            if (!element.contains(node) && !node.parentElement?.closest("button, [role='button'], a, input[type='button'], input[type='submit']")) {
              contextParts.push(node.textContent || "");
            }
          }
          const text = normalize(contextParts.join(" ")).slice(0, 4_000);
          const normalizedContext = text.toLowerCase();
          if (
            contextPattern.test(normalizedContext) ||
            contextHints.some((hint) => normalizedContext.includes(hint)) ||
            combinedCmpContainers.some((container) => container === current && container.contains(element))
          ) {
            return normalize(current.textContent).slice(0, 4_000);
          }
        }
        if (/^(?:dialog|alertdialog)$/i.test(current.getAttribute("role") || "") || current.tagName === "DIALOG") return "";
        current = current.parentElement;
      }
      return "";
    };
    const selectorHintFor = (element) => {
      const id = element.getAttribute("id");
      if (id) return "#" + id;
      const dataTestId = element.getAttribute("data-testid");
      if (dataTestId) return '[data-testid="' + dataTestId + '"]';
      return element.tagName.toLowerCase();
    };
    const controls = [];
    const strongConsentSurfaces = new Set();
    const contexts = [];
    const rejectedNoContextLabels = [];
    const seen = new Set();
    const caiaControlSelectors = location.href === "https://caiacosmetics.se/"
      ? ", #cookie_consent_manager_wrapper > #cookie_consent span#cookie_consent_manage_rec, #cookie_consent_manager_wrapper > #cookie_consent span#cookie_consent_manage"
      : "";
    const semanticControlSelector = "button, [role='button'], a, input[type='button'], input[type='submit']" + caiaControlSelectors;
    const probeStartedAt = performance.now();
    const probeBudgetExpired = () => performance.now() - probeStartedAt >= 180;
    const scopedCandidates = [];
    const scopedSeen = new Set();
    const combinedCmpContainers = [];
    const combinedCmpContainerSet = new Set();
    // Query canonical selectors in registry order so exact control selectors
    // are not displaced by a broad family selector that matches dozens of
    // earlier CMP descendants (for example an id-prefix family selector).
    for (const selector of input.canonicalCmpContainerSelectors || []) {
      if (combinedCmpContainers.length >= 128 || probeBudgetExpired()) break;
      let matches = [];
      try {
        matches = Array.from(document.querySelectorAll(selector)).slice(0, 12);
      } catch {
        continue;
      }
      for (const match of matches) {
        if (combinedCmpContainerSet.has(match)) continue;
        combinedCmpContainerSet.add(match);
        combinedCmpContainers.push(match);
        if (combinedCmpContainers.length >= 128) break;
      }
    }
    const collectScopedControls = (containers) => {
      for (const container of containers) {
        if (probeBudgetExpired()) break;
        const containerLabel = labelFor(container).slice(0, 120);
        const normalizedContainerLabel = containerLabel.toLowerCase().replace(/\u0307/g, "");
        const directlyMatchedCanonicalControl = containerLabel.length > 0 && (
          canonicalLabels.has(normalizedContainerLabel) ||
          embeddedLabels.some((phrase) => normalizedContainerLabel.length <= 80 && normalizedContainerLabel.includes(phrase))
        );
        const values = [
          ...(container.matches?.(semanticControlSelector) || directlyMatchedCanonicalControl ? [container] : []),
          ...Array.from(container.querySelectorAll?.(semanticControlSelector) || []).slice(0, 100),
        ];
        for (const value of values) {
          if (probeBudgetExpired()) break;
          if (!scopedSeen.has(value)) {
            scopedSeen.add(value);
            scopedCandidates.push(value);
          }
        }
      }
    };
    collectScopedControls(combinedCmpContainers);
    for (const selector of scopedCandidates.length > 0 ? [] : (input.canonicalCmpContainerSelectors || [])) {
      if (probeBudgetExpired()) break;
      let containers = [];
      try {
        containers = Array.from(document.querySelectorAll(selector)).slice(0, 8);
      } catch {
        continue;
      }
      collectScopedControls(containers);
    }
    const hasCanonicalControlLabel = (element, label) => {
      const normalizedLabel = label.toLowerCase().replace(/\u0307/g, "");
      return label.length > 0 && label.length <= 120 && (
        canonicalLabels.has(normalizedLabel) ||
        (normalizedLabel === "click here" && element.nextSibling?.nodeType === Node.TEXT_NODE && canonicalLabels.has(normalize(label + " " + element.nextSibling.textContent).toLowerCase().replace(/[.!]$/, ""))) ||
        embeddedLabels.some((phrase) => normalizedLabel.length <= 80 && normalizedLabel.includes(phrase))
      );
    };
    // A retained hidden CMP template is not a usable scoped inventory. Inspect
    // controls, not wrapper boxes: zero-size roots may have visible children.
    // Charge this selection check to the same candidate/time budgets as the
    // existing fallback; it adds no capture window or extra candidate allowance.
    let visitedCandidates = 0;
    let hasVisibleScopedControl = false;
    for (const element of scopedCandidates) {
      if (probeBudgetExpired() || ++visitedCandidates > 5_000) break;
      if (element.closest(input.nonFirstLayerSurfaceSelector) || isNonVisitorSurface(element, nonVisitorSurfaces)) continue;
      const interactive = element.matches(semanticControlSelector) || element.hasAttribute("onclick") ||
        element.hasAttribute("tabindex") && Number(element.getAttribute("tabindex")) >= 0;
      if (interactive && hasCanonicalControlLabel(element, labelFor(element).slice(0, 120)) && visibleInFirstLayer(element)) {
        hasVisibleScopedControl = true;
        break;
      }
    }
    const candidates = hasVisibleScopedControl
      ? scopedCandidates
      : document.querySelectorAll(semanticControlSelector);
    for (const element of candidates) {
      if (element.closest(input.nonFirstLayerSurfaceSelector) || isNonVisitorSurface(element, nonVisitorSurfaces)) continue;
      if (probeBudgetExpired()) break;
      visitedCandidates += 1;
      if (visitedCandidates > 5_000) break;
      if (element.localName === "span" && (element.id === "cookie_consent_manage_rec" ||
          element.id === "cookie_consent_manage") && !exactNativeButtonSelector?.(element)) continue;
      const label = labelFor(element).slice(0, 120);
      const normalizedLabel = label.toLowerCase().replace(/\u0307/g, "");
      if (!hasCanonicalControlLabel(element, label)) continue;
      // CMPs are commonly appended after large navigation trees. Filter by
      // canonical labels before forcing expensive layout/style reads, and
      // bound total semantic candidates instead of truncating the first 800.
      if (!visibleInFirstLayer(element)) continue;
      const contextText = consentContextFor(element);
      if (!contextText) {
        if (rejectedNoContextLabels.length < 24) rejectedNoContextLabels.push(label);
        continue;
      }
      const key = element.tagName + ":" + normalizedLabel;
      if (seen.has(key)) continue;
      seen.add(key);
      contexts.push(contextText);
      const strongConsentSurface = element.closest("[role='dialog'],[aria-modal='true'],[class*='cookie' i],[class*='consent' i],[id*='cookie' i],[id*='consent' i]");
      const sameSurfaceCanonicalControlCount = strongConsentSurface
        ? Array.from(strongConsentSurface.querySelectorAll(semanticControlSelector)).slice(0, 60).filter((candidate) => {
            const candidateLabel = labelFor(candidate).slice(0, 120).toLowerCase().replace(/\u0307/g, "");
            return canonicalLabels.has(candidateLabel) ||
              embeddedLabels.some((phrase) => candidateLabel.length <= 80 && candidateLabel.includes(phrase));
          }).length
        : 0;
      if (strongConsentSurface && sameSurfaceCanonicalControlCount >= 2) {
        strongConsentSurfaces.add(strongConsentSurface);
      }
      controls.push({
        contextText,
        scopeText: normalize(element.closest("p,li,[role=dialog],[role=alertdialog],dialog")?.innerText).slice(0, 2_000),
        scopeKind: element.closest("p,li") ? "paragraph" : "dialog",
        adjacentText: element.nextSibling?.nodeType === Node.TEXT_NODE ? (element.nextSibling.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160) : undefined,
        cmpScoped: scopedSeen.has(element) || sameSurfaceCanonicalControlCount >= 2,
        linkHref: element.localName === "a" && element.namespaceURI === "http://www.w3.org/1999/xhtml"
          ? (element.getAttribute("href")?.trim() && element.href) || "" : undefined,
        label,
        role: element.getAttribute("role") || undefined,
        selectorHint: selectorHintFor(element),
        exactNativeButtonSelector: exactNativeButtonSelector?.(element),
        tagName: element.tagName.toLowerCase(),
        semanticallyInteractive: element.matches(semanticControlSelector) || element.hasAttribute("onclick") ||
          element.hasAttribute("tabindex") && Number(element.getAttribute("tabindex")) >= 0,
        visible: true,
      });
      if (controls.length >= 12) break;
    }
    const hasPotentialToggle = controls.length > 0 && Array.from(document.querySelectorAll(
      "input[type='checkbox'], input[type='radio'], [role='switch'], [role='checkbox'], [aria-checked]"
    )).slice(0, 100).some((element) => {
      if (probeBudgetExpired()) return false;
      return visibleInFirstLayer(element) && Boolean(consentContextFor(element));
    });
    const preferenceRows = Array.from(document.querySelectorAll(
      "input[type='checkbox'], input[type='radio'], [role='switch'], [role='checkbox'], [aria-checked]"
    )).slice(0, 200).flatMap((element) => {
      const id = element.getAttribute("id");
      const explicitLabel = id ? document.querySelector('label[for="' + CSS.escape(id) + '"]') : null;
      const implicitLabel = element.closest("label");
      // Custom CMP checkboxes commonly make the native input transparent and
      // render the associated label as the visible, hit-testable first-layer
      // control. Retain the state only when the input or its bound label is
      // visibly present, so styled controls are observed without converting a
      // hidden preference into evidence.
      if (![
        element,
        explicitLabel,
        implicitLabel,
      ].some((candidate) => candidate && visibleInFirstLayer(candidate))) return [];
      const label = normalize(
        element.getAttribute("aria-label") ||
        implicitLabel?.textContent ||
        explicitLabel?.textContent ||
        element.parentElement?.textContent ||
        ""
      ).slice(0, 120);
      const normalizedLabel = label.toLowerCase();
      const necessary = necessaryPreferenceLabels.some((phrase) =>
        normalizedLabel === phrase || normalizedLabel.includes(phrase)
      );
      const optional = optionalPreferenceLabels.some((phrase) =>
        normalizedLabel === phrase || normalizedLabel.includes(phrase)
      );
      const canonicalCmpScoped = combinedCmpContainers.some((container) =>
        container === element || container.contains?.(element)
      );
      const strongConsentSurface = element.closest("[role='dialog'],[aria-modal='true'],[class*='cookie' i],[class*='consent' i],[id*='cookie' i],[id*='consent' i]");
      const strongSurfaceScoped = Boolean(strongConsentSurface && strongConsentSurfaces.has(strongConsentSurface));
      if (!label || necessary === optional || (!canonicalCmpScoped && !strongSurfaceScoped)) return [];
      const checked = element instanceof HTMLInputElement
        ? element.checked
        : element.getAttribute("aria-checked") === "true";
      return [{ category: necessary ? "necessary" : "optional", checked, label }];
    });
    const necessaryPreferenceRows = preferenceRows.filter((row) => row.category === "necessary");
    const optionalPreferenceRows = preferenceRows.filter((row) => row.category === "optional");
    const precheckedOptionalPreferenceRows = optionalPreferenceRows.filter((row) => row.checked);
    return {
      controls,
      documentReadyState: document.readyState,
      inventoryTruncated: probeBudgetExpired() || visitedCandidates > 5_000 || controls.length >= 12 || combinedCmpContainers.length >= 128,
      contextText: [...new Set(contexts)].join(" ").slice(0, 12_000),
      defaultTogglePurposeLabels: [...new Set(optionalPreferenceRows.map((row) => row.label))].slice(0, 12),
      defaultToggleStatesObserved: optionalPreferenceRows.length > 0 ? true : null,
      hasPotentialToggle,
      nonEssentialDefaultsOff: optionalPreferenceRows.length > 0
        ? precheckedOptionalPreferenceRows.length === 0
        : null,
      necessaryPreferenceLabels: [...new Set(necessaryPreferenceRows.map((row) => row.label))].slice(0, 8),
      necessaryPreferenceSelectionObserved: necessaryPreferenceRows.length > 0
        ? necessaryPreferenceRows.some((row) => row.checked)
        : null,
      precheckedOptionalPurposeCount: precheckedOptionalPreferenceRows.length,
      precheckedOptionalPurposeLabels: [...new Set(precheckedOptionalPreferenceRows.map((row) => row.label))].slice(0, 10),
      rejectedNoContextLabels: [...new Set(rejectedNoContextLabels)],
    };
  }`;
  const inventoryInput: RapidConsentInventoryInput = {
    nonFirstLayerSurfaceSelector: NON_FIRST_LAYER_SURFACE_SELECTOR,
    canonicalCmpContainerSelectors: CANONICAL_CMP_CONTAINER_SELECTORS,
    canonicalConsentInventoryLabels: CANONICAL_CONSENT_INVENTORY_LABELS,
    canonicalConsentContextHints: CANONICAL_CONSENT_CONTEXT_HINTS,
    canonicalNecessaryPreferenceLabels: CANONICAL_NECESSARY_PREFERENCE_CATEGORY_LABELS,
    canonicalOptionalPreferenceLabels: CANONICAL_OPTIONAL_PREFERENCE_CATEGORY_LABELS,
  };
  const snapshot = await page.evaluate<RapidConsentInventory>(`(${inventorySource})(${JSON.stringify(inventoryInput)})`);

  onStage("control_classification");
  const classifiedControls = snapshot.controls.map(control => normalizeConsentControlLink(control, page.url())).map((control) => ({
    control,
    classification: classifyConsentControlLabel({
      label: control.label,
      linkRole: control.role,
      scopeText: control.scopeText,
      scopeKind: control.scopeKind,
      adjacentText: control.adjacentText,
      linkDestination: control.linkDestination,
      contextText: control.contextText,
      hasConsentContext: Boolean(control.contextText),
    }),
  }));
  const hasCanonicalAcceptRejectCluster =
    classifiedControls.some(({ classification }) => classification.intent === "accept") &&
    classifiedControls.some(({ classification }) => classification.intent === "reject");
  const controls = classifiedControls.flatMap(({ control, classification }) => {
    if (!isConsentControlInteractionEligible(control)) return [];
    if (hasMultipleCanonicalConsentIntents(control.label)) return [];
    const actionType = consentUiControlActionTypeFromClassification(classification);
    if (!actionType || (actionType === "other" && !isPaidDeclineClassification(classification))) return [];
    if (
      classification.matchStrength === "contextual" &&
      !control.cmpScoped &&
      !(
        isPaidDeclineClassification(classification) &&
        hasCanonicalAcceptRejectCluster
      ) &&
      !(
        hasCanonicalAcceptRejectCluster &&
        (actionType === "manage_preferences" || actionType === "save_preferences")
      )
    ) return [];
    const { cmpScoped: _cmpScoped, scopeText: _scopeText, scopeKind: _scopeKind, contextText: _contextText,
      exactNativeButtonSelector: exactSelector, ...retainedControl } = control;
    const retainExactSelector = actionType === "accept_all" && exactAcceptSelectorCaptureEnabled() ||
      actionType === "reject_all" && (!classification.variant || classification.variant === "necessary_only" &&
        !classification.reasonCodes.includes("observation_only_label")) && exactRejectSelectorCaptureEnabled();
    return [{
      ...retainedControl,
      ...(retainExactSelector && exactSelector ? { selectorHint: exactSelector } : {}),
      actionType,
      matchedTerm: classification.matchedTerm,
      matchedLocale: classification.matchedLocale,
      matchStrength: classification.matchStrength,
      classifierRegistryVersion: classification.registryVersion,
      classifierReasonCodes: classification.reasonCodes,
      ...retainedAdjacentLabelBinding(control, classification.reasonCodes),
      classifierVariant: classification.variant,
    }];
  });
  const observation = buildConsentUiObservationFromEvidence({
    scanStartedAtMs,
    documentUrl: page.url(),
    documentIdentity: currentBrowserDocumentIdentity(page),
    text: snapshot.contextText,
    controls,
    defaultToggleEvidence: {
      defaultTogglePurposeLabels: snapshot.defaultTogglePurposeLabels,
      defaultToggleStatesObserved: snapshot.defaultToggleStatesObserved,
      necessaryPreferenceLabels: snapshot.necessaryPreferenceLabels,
      necessaryPreferenceSelectionObserved: snapshot.necessaryPreferenceSelectionObserved,
      nonEssentialDefaultsOff: snapshot.nonEssentialDefaultsOff,
      precheckedOptionalPurposeCount: snapshot.precheckedOptionalPurposeCount,
      precheckedOptionalPurposeLabels: snapshot.precheckedOptionalPurposeLabels,
    },
    fallbackBasis: [...(controls.length > 0 ? ["inventory:rapid_first_layer_controls"] : []), ...(classifiedControls.some(({ classification }) => classification.reasonCodes.includes("unverified_preferences_navigation")) ? [UNRESOLVED_CONSENT_DECISION] : [])],
    inventoryDiagnostics: {
      candidateContainerCount: snapshot.contextText ? 1 : 0,
      candidateControlCount: snapshot.controls.length,
      retainedControlCount: controls.length,
      inventorySources: controls.length > 0 ? ["viewport"] : [],
      candidateLabels: unique([
        ...snapshot.controls.map((control) => control.label),
        ...snapshot.rejectedNoContextLabels,
      ]).slice(0, 24),
      rejectionReasons: snapshot.rejectedNoContextLabels.length > 0 ? ["no_consent_context"] : [],
      timingMarkers: [
        `rapid_inventory_${phase}_completed`,
        ...(snapshot.inventoryTruncated ? ["rapid_inventory_truncated"] : []),
        ...(controls.length > 0 ? ["rapid_first_layer_inventory"] : []),
        ...(snapshot.hasPotentialToggle ? ["rapid_inventory_toggle_present"] : []),
      ],
    },
  });
  const mainFrameObservation: ConsentUiObservation = {
    ...observation,
    documentReadyState: snapshot.documentReadyState,
    inventoryOutcome: snapshot.inventoryTruncated || observation.basis.includes(UNRESOLVED_CONSENT_DECISION) ? "partial" : controls.length > 0 ? "complete_with_controls"
      : snapshot.documentReadyState === "loading" ? "partial" : "complete_empty",
    captureStatus: snapshot.inventoryTruncated || observation.basis.includes(UNRESOLVED_CONSENT_DECISION) || controls.length === 0 && snapshot.documentReadyState === "loading"
      ? "incomplete" : observation.captureStatus,
    captureDiagnostics: {
      completedChannels: ["dom_inventory"],
      timedOutChannels: [],
      failedChannels: [],
    },
  };
  if (controls.length > 0 || page.frames().length <= 1) {
    return mainFrameObservation;
  }

  // A retained browser frame can paint a cross-origin CMP surface into the
  // screenshot while remaining absent from the top-level document. Keep this
  // recovery structured and passive: inspect a bounded set of child frames and
  // classify only their visible DOM controls through the canonical registry.
  onStage("child_inventory");
  const frameInventory = await readRapidChildFrameConsentInventory(page, deadlineAtMs);
  const frameContextText = frameInventory.textExcerpts.join(" ").slice(0, 12_000);
  let frameNavigationLimited = false;
  const frameControls = frameInventory.controls.map(control => normalizeConsentControlLink(control, control.frameUrl ?? page.url())).flatMap((control) => {
    if (hasMultipleCanonicalConsentIntents(control.label)) return [];
    const classification = classifyConsentControlLabel({
      label: control.label,
      linkRole: control.role,
      scopeText: control.scopeText,
      scopeKind: control.scopeKind,
      adjacentText: control.adjacentText,
      linkDestination: control.linkDestination,
      contextText: control.nearbyConsentText,
      hasConsentContext: control.consentContextEvidence === "local_surface",
    });
    frameNavigationLimited ||= classification.reasonCodes.includes("unverified_preferences_navigation");
    const actionType = consentUiControlActionTypeFromClassification(classification);
    if (!actionType || (actionType === "other" && !isPaidDeclineClassification(classification))) return [];
    return [{
      ...control,
      actionType,
      matchedTerm: classification.matchedTerm,
      matchedLocale: classification.matchedLocale,
      matchStrength: classification.matchStrength,
      classifierRegistryVersion: classification.registryVersion,
      classifierReasonCodes: classification.reasonCodes,
      ...retainedAdjacentLabelBinding(control, classification.reasonCodes),
      classifierVariant: classification.variant,
    }];
  });
  const frameObservation = buildConsentUiObservationFromEvidence({
    scanStartedAtMs,
    documentUrl: page.url(),
    documentIdentity: currentBrowserDocumentIdentity(page),
    text: frameContextText,
    controls: frameControls,
    fallbackBasis: [...(frameControls.length > 0 ? ["inventory:same_origin_frame_controls", "inventory:rapid_child_frame_controls"] : []), ...(frameNavigationLimited ? [UNRESOLVED_CONSENT_DECISION] : [])],
    inventoryDiagnostics: {
      candidateContainerCount: frameControls.length > 0 ? 1 : 0,
      candidateControlCount: frameInventory.controls.length,
      retainedControlCount: frameControls.length,
      inspectedFrameCount: frameInventory.inspectedFrameCount,
      inaccessibleFrameCount:
        frameInventory.frameInaccessibleCount + frameInventory.nonBlockingFrameInaccessibleCount,
      blockingInaccessibleFrameCount: frameInventory.frameInaccessibleCount,
      nonBlockingInaccessibleFrameCount: frameInventory.nonBlockingFrameInaccessibleCount,
      nonBlockingInaccessibleFrameReasonCodes: frameInventory.nonBlockingFrameReasonCodes,
      inventorySources: frameControls.length > 0 ? ["same_origin_frame"] : [],
      candidateLabels: frameInventory.controls.map((control) => control.label),
      rejectionReasons: frameInventory.frameInaccessibleCount > 0 ? ["frame_inaccessible"] : [],
      timingMarkers: [
        `rapid_inventory_${phase}_child_frames_completed`,
        ...(frameControls.length > 0 ? ["rapid_child_frame_inventory"] : []),
      ],
    },
  });
  return mergeConsentUiObservations(
    mainFrameObservation,
    {
      ...frameObservation,
      inventoryOutcome: frameInventory.frameInaccessibleCount > 0
        ? "frame_inaccessible"
        : frameControls.length > 0
          ? "complete_with_controls"
          : "complete_empty",
      captureDiagnostics: {
        completedChannels: ["dom_inventory"],
        timedOutChannels: [],
        failedChannels: [],
      },
    },
    frameControls.length > 0
      ? "inventory:rapid_child_frame_controls"
      : "inventory:rapid_child_frames_checked",
  );
}

async function readRapidChildFrameConsentInventory(
  page: Page,
  deadlineAtMs: number,
): Promise<{
  controls: ConsentUiInventoryControl[];
  frameInaccessibleCount: number;
  nonBlockingFrameInaccessibleCount: number;
  nonBlockingFrameReasonCodes: Array<"detached_frame" | "canonical_embedded_media">;
  inspectedFrameCount: number;
  textExcerpts: string[];
}> {
  const frames = page.frames()
    .filter((frame) => frame !== page.mainFrame())
    .slice(0, 8);
  const rows = await Promise.all(frames.map(async (frame) => {
    // An unrelated stalled frame must not erase the completed main-document
    // inventory. Preserve explicit inaccessible-frame coverage in its place.
    const remainingMs = Math.min(200, deadlineAtMs - Date.now());
    if (remainingMs <= 0) return null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let expired = false;
    try { return await Promise.race([(async () => {
    const installed = await frame.evaluate(CONSENT_INVENTORY_PROBE_SCRIPT)
      .then(() => true)
      .catch(() => false);
    if (!installed || expired) return null;
    const row = await frame.evaluate<{
      controls: ConsentUiInventoryControl[];
      textExcerpt: string;
    }, {
      canonicalConsentInventoryLabels: string[];
      canonicalConsentContextHints: string[];
      canonicalCmpControlSelectors: string[];
    }>((input) => {
      const scope = window as typeof window & {
        __certscoreConsentInventory: (
          allowFullDocumentCmpControls: boolean,
          canonicalConsentInventoryLabels?: string[],
          canonicalConsentContextHints?: string[],
          canonicalCmpControlSelectors?: string[],
        ) => { controls: ConsentUiInventoryControl[] };
      };
      return {
        controls: scope.__certscoreConsentInventory(
          false,
          input.canonicalConsentInventoryLabels,
          input.canonicalConsentContextHints,
          input.canonicalCmpControlSelectors,
        ).controls,
        textExcerpt: (document.body?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 2_000),
      };
    }, {
      canonicalConsentInventoryLabels: CANONICAL_CONSENT_INVENTORY_LABELS,
      canonicalConsentContextHints: CANONICAL_CONSENT_CONTEXT_HINTS,
      canonicalCmpControlSelectors: CANONICAL_CMP_CONTAINER_SELECTORS,
    }).catch(() => null);
    if (!row) return null;
    return {
      ...row,
      controls: row.controls.map((control) => ({
        ...control,
        frameUrl: frame.url(),
        inventoryContainerKey: `same_origin_frame:${frame.url()}`,
        inventoryRootSource: "document" as const,
        inventorySource: "same_origin_frame" as const,
      })),
    };
    })(), new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), remainingMs); })]);
    } finally { expired = true; if (timer) clearTimeout(timer); }
  }));
  const completed = rows.filter((row): row is NonNullable<typeof row> => row !== null);
  const failedFrames = frames.filter((_, index) => rows[index] === null);
  const failedFrameRelevance = failedFrames.map((frame) => classifyInaccessibleConsentFrame({
    detached: frame.isDetached(),
    url: frame.url(),
  }));
  return {
    controls: completed.flatMap((row) => row.controls).slice(0, 12),
    frameInaccessibleCount: failedFrameRelevance.filter((row) => row.blocksConsentCompleteness).length,
    nonBlockingFrameInaccessibleCount: failedFrameRelevance.filter((row) => !row.blocksConsentCompleteness).length,
    nonBlockingFrameReasonCodes: unique(failedFrameRelevance
      .map((row) => row.reasonCode)
      .filter((reason): reason is "detached_frame" | "canonical_embedded_media" =>
        reason === "detached_frame" || reason === "canonical_embedded_media"
      )) as Array<"detached_frame" | "canonical_embedded_media">,
    inspectedFrameCount: frames.length,
    textExcerpts: completed.flatMap((row) => row.controls.map(control => control.nearbyConsentText ?? "")).filter(Boolean),
  };
}

export async function readConsentUiObservation(
  page: Page,
  scanStartedAtMs: number,
  options: {
    allowFullDocumentCmpControls?: boolean;
  } = {},
): Promise<ConsentUiObservation> {
  // Surface detection is visibility-scoped. textContent includes script,
  // style, template, and other non-rendered payloads; those strings can name
  // cookies or consent APIs without any user-visible consent surface.
  const text = await page.evaluate(() =>
    (document.body?.innerText ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 12_000)
  ).catch(() => "");
  const allowFullDocumentCmpControls = options.allowFullDocumentCmpControls === true;
  const inventoryProbeInstallSucceeded = await page.evaluate(CONSENT_INVENTORY_PROBE_SCRIPT)
    .then(() => true)
    .catch(() => false);
  const inventory = await page.evaluate<{
    documentReadyState?: DocumentReadyState;
    controls: ConsentUiInventoryControl[];
    diagnostics?: ConsentInventoryProbeDiagnostics;
    frameInaccessibleCount: number;
    probeSucceeded: boolean;
  }, {
    allowFullDocumentCmpControls: boolean;
    canonicalConsentInventoryLabels: string[];
    canonicalConsentContextHints: string[];
    canonicalCmpControlSelectors: string[];
    captureExactSelectors: boolean;
  }>((input) => {
    const certscoreWindow = window as typeof window & {
      __certscoreConsentInventory: (
        allowFullDocumentCmpControls: boolean,
        canonicalConsentInventoryLabels?: string[],
        canonicalConsentContextHints?: string[],
        canonicalCmpControlSelectors?: string[],
        captureExactSelectors?: boolean,
      ) => {
        controls: ConsentUiInventoryControl[];
        diagnostics?: ConsentInventoryProbeDiagnostics;
      };
    };
    return {
      ...certscoreWindow.__certscoreConsentInventory(
        input.allowFullDocumentCmpControls,
        input.canonicalConsentInventoryLabels,
        input.canonicalConsentContextHints,
        input.canonicalCmpControlSelectors,
        input.captureExactSelectors,
      ),
      frameInaccessibleCount: 0,
      probeSucceeded: true,
      documentReadyState: document.readyState,
    };
  }, {
    allowFullDocumentCmpControls,
    canonicalConsentInventoryLabels: CANONICAL_CONSENT_INVENTORY_LABELS,
    canonicalConsentContextHints: CANONICAL_CONSENT_CONTEXT_HINTS,
    canonicalCmpControlSelectors: CANONICAL_CMP_CONTAINER_SELECTORS,
    captureExactSelectors: exactAcceptSelectorCaptureEnabled() || exactRejectSelectorCaptureEnabled(),
  }).catch((): {
    documentReadyState?: DocumentReadyState;
    controls: ConsentUiInventoryControl[];
    diagnostics?: ConsentInventoryProbeDiagnostics;
    frameInaccessibleCount: number;
    probeSucceeded: boolean;
  } => {
    return { controls: [], diagnostics: undefined, frameInaccessibleCount: 0, probeSucceeded: false };
  });
  const frameInventory = inventory.controls.some((control) => control.inventorySource === "same_origin_frame")
    ? {
        controls: [],
        frameInaccessibleCount: 0,
        nonBlockingFrameInaccessibleCount: 0,
        nonBlockingFrameReasonCodes: [] as Array<"detached_frame" | "canonical_embedded_media">,
        inspectedFrameCount: 0,
        textExcerpts: [],
      }
    : await readAccessibleFrameConsentInventory(page);
  const accessibilityInventory = await readAccessibilityConsentInventory(page);
  const combinedControls = [
    ...inventory.controls,
    ...frameInventory.controls,
    ...accessibilityInventory.controls,
  ];
  const combinedText = [
    text,
    ...frameInventory.textExcerpts,
    ...accessibilityInventory.textExcerpts,
  ].filter(Boolean).join(" ").slice(0, 12_000);
  const defaultToggleEvidence = await readConsentDefaultToggleEvidence(page);
  const frameInaccessibleCount = inventory.frameInaccessibleCount + frameInventory.frameInaccessibleCount;
  const probeDiagnostics = inventory.diagnostics;
  const classifiedControls = combinedControls.map(control => normalizeConsentControlLink(control, control.frameUrl ?? page.url())).map((control) => {
    const classification = classifyConsentControlLabel({
      label: control.label,
      linkRole: control.role,
      scopeText: control.scopeText,
      scopeKind: control.scopeKind,
      adjacentText: control.adjacentText,
      linkDestination: control.linkDestination,
      contextText: control.nearbyConsentText,
      hasConsentContext: control.consentContextEvidence === "local_surface",
    });
    const actionType = consentUiControlActionTypeFromClassification(classification);
    const { exactNativeButtonSelector, ...captured } = control;
    const useExact = actionType === "accept_all" && exactAcceptSelectorCaptureEnabled() ||
      actionType === "reject_all" && exactRejectSelectorCaptureEnabled() &&
      (!classification.variant || classification.variant === "necessary_only" && !classification.reasonCodes.includes("observation_only_label"));
    return {
      ...captured,
      ...(useExact && exactNativeButtonSelector ? { selectorHint: exactNativeButtonSelector } : {}),
      actionType: actionType ?? control.actionType,
      semanticRole: classification.semanticRole,
      confidence: classification.confidence,
      matchedTerm: classification.matchedTerm,
      matchedLocale: classification.matchedLocale,
      matchStrength: classification.matchStrength,
      classifierRegistryVersion: classification.registryVersion,
      classifierReasonCodes: classification.reasonCodes,
      ...retainedAdjacentLabelBinding(control, classification.reasonCodes),
      classifierVariant: classification.variant,
    };
  });
  const classifiedConsentSurfaceControlsByContainer = new Map<string, Set<string>>();
  for (const control of classifiedControls) {
    if (
      control.inventorySource !== "full_document_consent_surface" ||
      (
        control.actionType === "other" &&
        control.semanticRole !== "dismiss" &&
        !isPaidDeclineVariant(control.classifierVariant)
      )
    ) {
      continue;
    }
    const key = control.inventoryContainerKey ?? "unknown";
    const controls = classifiedConsentSurfaceControlsByContainer.get(key) ?? new Set<string>();
    controls.add([
      control.actionType,
      control.label.trim().toLowerCase(),
      control.frameUrl ?? "main",
    ].join(":"));
    classifiedConsentSurfaceControlsByContainer.set(key, controls);
  }
  const retainedInventorySources = new Set<string>();
  const retainedRootSources = new Set<string>();
  const rejectedReasons = new Set<NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["rejectionReasons"][number]>();
  if (frameInaccessibleCount > 0) {
    rejectedReasons.add("frame_inaccessible");
  }
  if (!inventoryProbeInstallSucceeded || !inventory.probeSucceeded) {
    rejectedReasons.add("inventory_probe_failed");
  }
  const hasEligibleActionableControlInSameSurface = (candidate: typeof classifiedControls[number]) =>
    classifiedControls.some((control) =>
      control !== candidate &&
      (control.actionType === "accept_all" || control.actionType === "reject_all") &&
      !isStaticTextConsentInventoryControl(control) &&
      !isCompositeConsentInventoryControl(control) &&
      (control.frameUrl ?? "main") === (candidate.frameUrl ?? "main") &&
      (control.inventoryContainerKey ?? "unknown") === (candidate.inventoryContainerKey ?? "unknown")
    );
  const retainedControlKeys = new Set<string>();
  const enrichedControls = classifiedControls.filter((control) => {
    if (
      control.actionType === "other" &&
      control.semanticRole !== "dismiss" &&
      !isPaidDeclineVariant(control.classifierVariant)
    ) {
      rejectedReasons.add("classifier_other_unknown");
      return false;
    }
    if (isStaticTextConsentInventoryControl(control)) {
      rejectedReasons.add("outside_eligible_surface");
      return false;
    }
    if (isCompositeConsentInventoryControl(control)) {
      rejectedReasons.add("composite_control_container");
      return false;
    }
    if (
      control.actionType === "manage_preferences" &&
      (control.matchStrength === "contextual" || control.matchStrength === "weak") &&
      control.inventorySource !== "full_document_cmp" &&
      !hasEligibleActionableControlInSameSurface(control)
    ) {
      rejectedReasons.add("no_consent_context");
      return false;
    }
    if (
      control.inventorySource === "accessibility_tree" &&
      control.actionType === "manage_preferences" &&
      !hasEligibleActionableControlInSameSurface(control) &&
      probeDiagnostics?.rejectionReasons?.includes("footer_nav_page_chrome")
    ) {
      rejectedReasons.add("footer_nav_page_chrome");
      return false;
    }
    const isContextConfirmedApprovalControl =
      control.actionType === "accept_all" &&
      control.matchStrength === "contextual" &&
      control.classifierReasonCodes?.includes("context_satisfied") === true &&
      control.classifierVariant === "approval_acknowledgment";
    const isContextConfirmedDismissControl =
      control.actionType === "other" &&
      control.semanticRole === "dismiss" &&
      control.matchStrength === "direct" &&
      control.classifierReasonCodes?.includes("matched_dismiss") === true;
    if (
      control.inventorySource === "full_document_consent_surface" &&
      (classifiedConsentSurfaceControlsByContainer.get(control.inventoryContainerKey ?? "unknown")?.size ?? 0) < 2 &&
      !isContextConfirmedApprovalControl &&
      !isContextConfirmedDismissControl
    ) {
      rejectedReasons.add("generic_container_fewer_than_two_classified_controls");
      return false;
    }
    const dedupeKey = [
      control.actionType,
      control.label.trim().toLowerCase(),
      control.frameUrl ?? "main",
    ].join(":");
    if (retainedControlKeys.has(dedupeKey)) {
      if (control.inventorySource) {
        retainedInventorySources.add(control.inventorySource);
      }
      if (control.inventoryRootSource) {
        retainedRootSources.add(control.inventoryRootSource);
      }
      return false;
    }
    retainedControlKeys.add(dedupeKey);
    return true;
  }).map((control) => {
    if (control.inventorySource) {
      retainedInventorySources.add(control.inventorySource);
    }
    if (control.inventoryRootSource) {
      retainedRootSources.add(control.inventoryRootSource);
    }
    const {
      scopeText: _scopeText, scopeKind: _scopeKind,
      frameUrl: _frameUrl,
      inventoryContainerKey: _inventoryContainerKey,
      inventoryRootSource: _inventoryRootSource,
      inventorySource: _inventorySource,
      ...retainedControl
    } = control;
    return retainedControl;
  });
  if (
    enrichedControls.length === 0 &&
    (combinedControls.length > 0 || (probeDiagnostics?.candidateControlCount ?? 0) > 0) &&
    !likelyLateFirstLayerConsentSurfaceText(combinedText)
  ) {
    // Preserve why label-shaped controls were rejected. This is diagnostic
    // evidence only; it must not promote ordinary page actions into consent
    // controls or otherwise change the typed inventory outcome.
    rejectedReasons.add("no_consent_context");
  }
  const diagnostics: NonNullable<ConsentUiObservation["inventoryDiagnostics"]> = {
    candidateContainerCount: Math.max(
      probeDiagnostics?.candidateContainerCount ?? 0,
      new Set(
        combinedControls
          .map((control) => `${control.frameUrl ?? "main"}:${control.inventoryContainerKey ?? "unknown"}`)
          .filter(Boolean),
      ).size,
    ),
    candidateControlCount: Math.max(probeDiagnostics?.candidateControlCount ?? 0, combinedControls.length),
    retainedControlCount: enrichedControls.length,
    inspectedFrameCount: frameInventory.inspectedFrameCount,
    inaccessibleFrameCount:
      frameInventory.frameInaccessibleCount + frameInventory.nonBlockingFrameInaccessibleCount,
    blockingInaccessibleFrameCount: frameInventory.frameInaccessibleCount,
    nonBlockingInaccessibleFrameCount: frameInventory.nonBlockingFrameInaccessibleCount,
    nonBlockingInaccessibleFrameReasonCodes: frameInventory.nonBlockingFrameReasonCodes,
    inventorySources: consentInventoryDiagnosticSources(retainedInventorySources, retainedRootSources),
    candidateLabels: unique([
      ...safeStringArray(probeDiagnostics?.candidateLabels, 24),
      ...combinedControls.map((control) => control.label).filter((label): label is string => typeof label === "string" && Boolean(label)),
    ]).slice(0, 24),
    rejectionReasons: uniqueRejectionReasons([
      ...safeConsentInventoryRejectionReasons(probeDiagnostics?.rejectionReasons),
      ...rejectedReasons,
    ]),
    timingMarkers: [],
  };
  const observation = buildConsentUiObservationFromEvidence({
    scanStartedAtMs,
    documentUrl: page.url(),
    documentIdentity: currentBrowserDocumentIdentity(page),
    text: combinedText,
    controls: enrichedControls,
    defaultToggleEvidence,
    fallbackBasis: [
      ...(classifiedControls.some(control => control.classifierReasonCodes.includes("unverified_preferences_navigation")) ? [UNRESOLVED_CONSENT_DECISION] : []),
      ...(retainedInventorySources.has("full_document_cmp") ? ["inventory:full_document_cmp_controls"] : []),
      ...(retainedInventorySources.has("full_document_consent_surface") ? ["inventory:full_document_consent_surface_controls"] : []),
      ...(retainedInventorySources.has("same_origin_frame") ? ["inventory:same_origin_frame_controls"] : []),
      ...(retainedInventorySources.has("accessibility_tree") ? ["inventory:accessibility_tree_controls"] : []),
      ...(retainedRootSources.has("shadow_root") ? ["inventory:open_shadow_root_controls"] : []),
      ...(accessibilityInventory.captureStatus === "timed_out" ? ["inventory:accessibility_tree_timed_out"] : []),
      ...(accessibilityInventory.captureStatus === "failed" ? ["inventory:accessibility_tree_failed"] : []),
      ...(!inventoryProbeInstallSucceeded || !inventory.probeSucceeded ? ["inventory:probe_failed"] : []),
    ],
    inventoryDiagnostics: diagnostics,
  });
  const domInventoryCompleted = inventoryProbeInstallSucceeded && inventory.probeSucceeded;
  const completedChannels = [
    ...(domInventoryCompleted ? ["dom_inventory" as const] : []),
    ...(accessibilityInventory.captureStatus === "completed" ? ["accessibility_tree" as const] : []),
  ];
  return {
    ...observation,
    documentReadyState: inventory.documentReadyState,
    inventoryOutcome:
      observation.inventoryOutcome === "document_mismatch" ? "document_mismatch" : observation.basis.includes(UNRESOLVED_CONSENT_DECISION) ? "partial" : frameInaccessibleCount > 0
        ? "frame_inaccessible"
        : enrichedControls.length > 0
          ? "complete_with_controls"
          : domInventoryCompleted && inventory.documentReadyState !== "loading"
            ? "complete_empty"
            : accessibilityInventory.captureStatus === "timed_out"
              ? "timed_out"
              : "partial",
    captureStatus:
      observation.inventoryOutcome === "document_mismatch" ? "incomplete" : observation.basis.includes(UNRESOLVED_CONSENT_DECISION) ? "incomplete" : observation.controls.length > 0
        ? "observed"
        : domInventoryCompleted || accessibilityInventory.captureStatus === "completed"
          ? observation.captureStatus
          : "incomplete",
    captureDiagnostics: {
      completedChannels: observation.inventoryOutcome === "document_mismatch" ? completedChannels.filter(channel=>channel!=="accessibility_tree") : completedChannels,
      timedOutChannels: accessibilityInventory.captureStatus === "timed_out"
        ? ["accessibility_tree"]
        : [],
      failedChannels: [
        ...(!domInventoryCompleted ? ["dom_inventory" as const] : []),
        ...(accessibilityInventory.captureStatus === "failed" || observation.inventoryOutcome === "document_mismatch" ? ["accessibility_tree" as const] : []),
      ],
    },
  };
}

function retainedAdjacentLabelBinding(
  control: { label: string; adjacentText?: string },
  reasonCodes: string[],
): Pick<ConsentUiObservation["controls"][number], "labelBinding"> {
  return reasonCodes.includes("adjacent_text_node_label_binding") && control.adjacentText
    ? { labelBinding: { version: "adjacent_text_node.v1", text: `${control.label} ${control.adjacentText}`.slice(0, 320) } }
    : {};
}

function normalizeConsentControlLink<T extends { linkHref?: string; linkDestination?: ConsentUiObservation["controls"][number]["linkDestination"] }>(control: T, documentUrl: string) {
  const { linkHref, ...retained } = control;
  return { ...retained, ...(linkHref !== undefined ? { linkDestination: classifyConsentControlLinkDestination(linkHref, documentUrl) } : {}) };
}

type ConsentUiInventoryControl = ConsentUiObservation["controls"][number] & {
  exactNativeButtonSelector?: string;
  linkHref?: string;
  scopeText?: string;
  scopeKind?: "paragraph" | "dialog";
  adjacentText?: string;
  frameUrl?: string;
  inventorySource?: "first_layer" | "full_document_cmp" | "full_document_consent_surface" | "same_origin_frame" | "accessibility_tree";
  inventoryContainerKey?: string;
  inventoryRootSource?: "document" | "shadow_root";
};

type ConsentDefaultToggleEvidence = Pick<
  ConsentUiObservation,
  | "defaultTogglePurposeLabels"
  | "defaultToggleStatesObserved"
  | "nonEssentialDefaultsOff"
  | "necessaryPreferenceLabels"
  | "necessaryPreferenceSelectionObserved"
  | "precheckedOptionalPurposeCount"
  | "precheckedOptionalPurposeLabels"
>;

type ConsentInventoryProbeDiagnostics = Pick<
  NonNullable<ConsentUiObservation["inventoryDiagnostics"]>,
  "candidateContainerCount" | "candidateControlCount" | "candidateLabels" | "rejectionReasons"
>;

const CONSENT_INVENTORY_REJECTION_REASONS = new Set([
  "hidden",
  "outside_eligible_surface",
  "no_consent_context",
  "footer_nav_page_chrome",
  "classifier_other_unknown",
  "composite_control_container",
  "generic_container_fewer_than_two_classified_controls",
  "frame_inaccessible",
  "inventory_probe_failed",
  "timing_expired_before_controls_surfaced",
]);

function safeConsentInventoryRejectionReasons(input: unknown): NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["rejectionReasons"] {
  return (Array.isArray(input) ? input : []).filter(
    (value): value is string => typeof value === "string" && CONSENT_INVENTORY_REJECTION_REASONS.has(value),
  ) as NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["rejectionReasons"];
}

function safeStringArray(input: unknown, maxLength: number): string[] {
  return (Array.isArray(input) ? input : [])
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, maxLength);
}

function isStaticTextConsentInventoryControl(control: ConsentUiInventoryControl): boolean {
  return !isConsentControlInteractionEligible(control);
}

function isCompositeConsentInventoryControl(control: ConsentUiInventoryControl): boolean {
  return hasMultipleCanonicalConsentIntents(control.label);
}

function hasMultipleCanonicalConsentIntents(label: string): boolean {
  const normalizedLabel = label.replace(/\s+/g, " ").trim().toLowerCase().replace(/\u0307/g, "");
  if (!normalizedLabel || normalizedLabel.length > 160) {
    return false;
  }
  // A complete canonical label such as "Accept essential cookies" or
  // "Save consent" legitimately contains a shorter canonical token with a
  // different intent. The exact phrase is the actionable control; composite
  // suppression is reserved for parent containers that concatenate controls.
  // A trailing direction glyph is presentation. Preserve the original caption
  // for selector binding and the worker’s exact-label recheck.
  const phraseLabel = normalizedLabel.replace(/\s*→$/u, "").trimEnd();
  if (CANONICAL_CONSENT_INVENTORY_TERMS.some((term) => term.phrase === phraseLabel)) {
    return false;
  }
  const fullLabelClassification = classifyConsentControlLabel({
    label: normalizedLabel,
    hasConsentContext: true,
    hasPreferenceContext: true,
  });
  if (
    fullLabelClassification.variant === "necessary_only" ||
    fullLabelClassification.variant === "save_preferences"
  ) {
    return false;
  }
  const matchedIntents = new Set<string>();
  for (const term of CANONICAL_CONSENT_INVENTORY_TERMS) {
    if (term.phrase.length < 6) {
      continue;
    }
    if (normalizedLabel === term.phrase || normalizedLabel.includes(term.phrase)) {
      matchedIntents.add(term.intent);
    }
  }
  return matchedIntents.size >= 2;
}

const CONSENT_DEFAULT_TOGGLE_PROBE_SCRIPT = String.raw`(() => {
  const normalize = (value) => (value ?? "").replace(/\s+/g, " ").trim();
  const normalizedLower = (value) => normalize(value).normalize("NFKC").toLocaleLowerCase();
  const consentContextHints = ${JSON.stringify(CANONICAL_CONSENT_CONTEXT_HINTS)};
  const canonicalCmpSelectors = ${JSON.stringify(CANONICAL_CMP_CONTAINER_SELECTORS)};
  const optionalCategoryLabels = ${JSON.stringify(CANONICAL_OPTIONAL_PREFERENCE_CATEGORY_LABELS)};
  const necessaryCategoryLabels = ${JSON.stringify(CANONICAL_NECESSARY_PREFERENCE_CATEGORY_LABELS)};
  const includesCanonicalPhrase = (value, phrases) => {
    const normalized = normalizedLower(value);
    return phrases.some((phrase) => normalized === phrase || normalized.includes(phrase));
  };
  const selectorHintFor = (element) => {
    const id = element.getAttribute("id");
    const dataTestId = element.getAttribute("data-testid");
    if (id) return "#" + id;
    if (dataTestId) return "[data-testid=\"" + dataTestId + "\"]";
    return element.tagName.toLowerCase();
  };
  const isVisible = (element) => {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      element.getAttribute("aria-hidden") !== "true" &&
      Number.parseFloat(style.opacity || "1") > 0.05
    );
  };
  const isFirstLayerPosition = (element) => {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight &&
          rect.bottom > 0 && rect.left < window.innerWidth && rect.right > 0;
  };
  const isWithinVisibleScrollableConsentSurface = (element) => {
    let current = element?.parentElement ?? null;
    for (let depth = 0; current && depth < 10; depth += 1) {
      if (current === document.body || current === document.documentElement) break;
      const style = window.getComputedStyle(current);
      const rect = current.getBoundingClientRect();
      const intersectsViewport = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
      const scrollable = current.scrollHeight > current.clientHeight + 4 && /auto|scroll/.test(style.overflowY);
      const context = normalize([
        current.getAttribute("aria-label"),
        current.getAttribute("id"),
        current.getAttribute("class"),
        current.getAttribute("role"),
        current.textContent,
      ].filter(Boolean).join(" ")).slice(0, 4_000);
      if (intersectsViewport && scrollable && /cookie|cookies|privacy|consent|preference|preferences|cmp|onetrust|usercentrics/i.test(context)) {
        return true;
      }
      current = current.parentElement;
    }
    return false;
  };
  const labeledByText = (element) => {
    const ids = normalize(element.getAttribute("aria-labelledby")).split(/\s+/).filter(Boolean);
    return ids.map((id) => normalize(document.getElementById(id)?.textContent)).filter(Boolean).join(" ");
  };
  const labelElementFor = (element) => {
    const id = element.getAttribute("id");
    return id ? document.querySelector("label[for=\"" + CSS.escape(id) + "\"]") : null;
  };
  const contextElementFor = (element) =>
    element.closest("label,[role='group'],[role='row'],li,tr,fieldset,.category,.purpose,.preference,.toggle,.switch,.option,[class*='category' i],[class*='purpose' i],[class*='preference' i],[class*='toggle' i],[class*='switch' i],[class*='option' i]") ??
    labelElementFor(element) ??
    element;
  const labelFor = (element) => {
    const context = contextElementFor(element);
    const purposeLabel = element.parentElement?.querySelector("label,strong,b,h1,h2,h3,h4,h5,h6,[class*='label' i],[class*='title' i]");
    const ancestorText = [];
    let current = element.parentElement;
    for (let depth = 0; current && depth < 6; depth += 1) {
      if (current === document.body || current === document.documentElement) break;
      const text = normalize(current.textContent);
      if (text && text.length <= 300) ancestorText.push(text);
      current = current.parentElement;
    }
    const values = [
      element.getAttribute("aria-label"),
      labeledByText(element),
      labelElementFor(element)?.textContent,
      element.closest("label")?.textContent,
      purposeLabel && purposeLabel !== element ? purposeLabel.textContent : null,
      context?.textContent,
      ...ancestorText,
      element.getAttribute("title"),
      element.textContent,
    ].map(normalize).filter(Boolean);
    const meaningful = values.find((value) => !/^(?:on|off|enabled|disabled|true|false|yes|no|0|1)$/i.test(value));
    return normalize(meaningful ?? values[0]).slice(0, 120);
  };
  const hasConsentContext = (element) => {
    let current = contextElementFor(element);
    for (let depth = 0; current && depth < 8; depth += 1) {
      if (current === document.body || current === document.documentElement) {
        current = current.parentElement;
        continue;
      }
      const contextText = normalize(current.textContent);
      const contextAttrs = [
        current.getAttribute("aria-label"),
        current.getAttribute("role"),
        current.getAttribute("id"),
        current.getAttribute("class"),
      ].map(normalize).filter(Boolean).join(" ");
      try {
        if (canonicalCmpSelectors.some((selector) => current.matches?.(selector))) {
          return true;
        }
      } catch {
      }
      if (includesCanonicalPhrase(contextText + " " + contextAttrs, consentContextHints)) {
        return true;
      }
      current = current.parentElement;
    }
    return false;
  };
  const checkedState = (element) => {
    if (element instanceof HTMLInputElement && (element.type === "checkbox" || element.type === "radio")) {
      return element.checked;
    }
    const ariaChecked = element.getAttribute("aria-checked");
    if (ariaChecked === "true") return true;
    if (ariaChecked === "false") return false;
    const ariaPressed = element.getAttribute("aria-pressed");
    if (ariaPressed === "true") return true;
    if (ariaPressed === "false") return false;
    return null;
  };
  const categoryForLabel = (label) => {
    const optional = includesCanonicalPhrase(label, optionalCategoryLabels);
    const necessaryOnly = includesCanonicalPhrase(label, necessaryCategoryLabels);
    if (optional && !necessaryOnly) return "optional";
    if (necessaryOnly && !optional) return "necessary";
    return null;
  };
  const roots = [document];
  const seen = new Set(roots);
  const visit = (root) => {
    for (const element of Array.from(root.querySelectorAll("*")).slice(0, 1_500)) {
      if (element.shadowRoot && !seen.has(element.shadowRoot)) {
        seen.add(element.shadowRoot);
        roots.push(element.shadowRoot);
        visit(element.shadowRoot);
      }
    }
  };
  visit(document);
  const controls = roots.flatMap((root) =>
    Array.from(root.querySelectorAll("input[type='checkbox'], input[type='radio'], [role='switch'], [role='checkbox'], [role='radio'], [aria-checked], [aria-pressed]"))
  ).slice(0, 200);
  const candidates = controls.flatMap((element) => {
    const checked = checkedState(element);
    if (checked === null) return [];
    const context = contextElementFor(element);
    const visible = isVisible(element) || isVisible(labelElementFor(element)) || isVisible(context);
    const firstLayer = isFirstLayerPosition(element) || isFirstLayerPosition(context) || isWithinVisibleScrollableConsentSurface(element);
    if (!visible || !firstLayer || !hasConsentContext(element)) return [];
    const label = labelFor(element);
    const category = categoryForLabel(label);
    if (!label || !category) return [];
    return [{ category, checked, label, selectorHint: selectorHintFor(element) }];
  });
  const byLabel = new Map();
  for (const candidate of candidates) {
    const key = candidate.label.toLowerCase();
    if (!byLabel.has(key)) byLabel.set(key, candidate);
  }
  const categoryToggles = Array.from(byLabel.values()).slice(0, 20);
  const nonEssentialToggles = categoryToggles.filter((toggle) => toggle.category === "optional").slice(0, 12);
  const necessaryToggles = categoryToggles.filter((toggle) => toggle.category === "necessary").slice(0, 8);
  const checkedOptional = nonEssentialToggles.filter((toggle) => toggle.checked);
  const checkedNecessary = necessaryToggles.filter((toggle) => toggle.checked);
  return {
    defaultTogglePurposeLabels: nonEssentialToggles.map((toggle) => toggle.label),
    defaultToggleStatesObserved: nonEssentialToggles.length > 0 ? true : null,
    nonEssentialDefaultsOff: nonEssentialToggles.length > 0 ? checkedOptional.length === 0 : null,
    necessaryPreferenceLabels: necessaryToggles.map((toggle) => toggle.label),
    necessaryPreferenceSelectionObserved: necessaryToggles.length > 0 ? checkedNecessary.length > 0 : null,
    precheckedOptionalPurposeCount: checkedOptional.length,
    precheckedOptionalPurposeLabels: checkedOptional.map((toggle) => toggle.label).slice(0, 10),
  };
})()`;

async function readConsentDefaultToggleEvidence(page: Page): Promise<ConsentDefaultToggleEvidence> {
  const perFrame = await Promise.all(
    page.frames().slice(0, 8).map((frame) =>
      frame.evaluate<ConsentDefaultToggleEvidence>(CONSENT_DEFAULT_TOGGLE_PROBE_SCRIPT).catch((): ConsentDefaultToggleEvidence => ({
        defaultTogglePurposeLabels: [],
        defaultToggleStatesObserved: null,
        nonEssentialDefaultsOff: null,
        necessaryPreferenceLabels: [],
        necessaryPreferenceSelectionObserved: null,
        precheckedOptionalPurposeCount: 0,
        precheckedOptionalPurposeLabels: [],
      }))
    )
  );
  const defaultTogglePurposeLabels = unique(perFrame.flatMap((row) => safeStringArray(row.defaultTogglePurposeLabels, 12))).slice(0, 12);
  const necessaryPreferenceLabels = unique(perFrame.flatMap((row) => safeStringArray(row.necessaryPreferenceLabels, 8))).slice(0, 8);
  const precheckedOptionalPurposeLabels = unique(perFrame.flatMap((row) => safeStringArray(row.precheckedOptionalPurposeLabels, 10))).slice(0, 10);
  return {
    defaultTogglePurposeLabels,
    defaultToggleStatesObserved: defaultTogglePurposeLabels.length > 0 ? true : null,
    nonEssentialDefaultsOff: defaultTogglePurposeLabels.length > 0 ? precheckedOptionalPurposeLabels.length === 0 : null,
    necessaryPreferenceLabels,
    necessaryPreferenceSelectionObserved: necessaryPreferenceLabels.length > 0
      ? perFrame.some((row) => row.necessaryPreferenceSelectionObserved === true)
      : null,
    precheckedOptionalPurposeCount: precheckedOptionalPurposeLabels.length,
    precheckedOptionalPurposeLabels,
  };
}

async function readAccessibleFrameConsentInventory(
  page: Page,
): Promise<{
  controls: ConsentUiInventoryControl[];
  frameInaccessibleCount: number;
  nonBlockingFrameInaccessibleCount: number;
  nonBlockingFrameReasonCodes: Array<"detached_frame" | "canonical_embedded_media">;
  inspectedFrameCount: number;
  textExcerpts: string[];
}> {
  const frames = page.frames()
    .filter((frame) => frame !== page.mainFrame())
    .slice(0, 8);
  const controls: ConsentUiInventoryControl[] = [];
  const textExcerpts: string[] = [];
  let frameInaccessibleCount = 0;
  let nonBlockingFrameInaccessibleCount = 0;
  const nonBlockingFrameReasonCodes = new Set<"detached_frame" | "canonical_embedded_media">();
  for (const frame of frames) {
    await frame.waitForLoadState("domcontentloaded", { timeout: 250 }).catch(() => undefined);
    const frameInventory = await boundedFrameInventoryRead(frame).catch(() => {
      return null;
    });
    if (!frameInventory) {
      const relevance = classifyInaccessibleConsentFrame({
        detached: frame.isDetached(),
        url: frame.url(),
      });
      if (relevance.blocksConsentCompleteness) {
        frameInaccessibleCount += 1;
      } else {
        nonBlockingFrameInaccessibleCount += 1;
        if (relevance.reasonCode === "detached_frame" || relevance.reasonCode === "canonical_embedded_media") {
          nonBlockingFrameReasonCodes.add(relevance.reasonCode);
        }
      }
      continue;
    }
    controls.push(...frameInventory.controls.slice(0, 8));
    textExcerpts.push(...frameInventory.controls.map(control => control.nearbyConsentText ?? "").filter(Boolean));
    if (controls.length >= 12) {
      break;
    }
  }
  return {
    controls: controls.slice(0, 12),
    frameInaccessibleCount,
    nonBlockingFrameInaccessibleCount,
    nonBlockingFrameReasonCodes: [...nonBlockingFrameReasonCodes],
    inspectedFrameCount: frames.length,
    textExcerpts,
  };
}

export function classifyInaccessibleConsentFrame(input: {
  detached: boolean;
  url: string;
}): {
  blocksConsentCompleteness: boolean;
  reasonCode: "detached_frame" | "canonical_embedded_media" | "known_cmp_frame" | "unknown_frame";
} {
  if (input.detached) {
    return { blocksConsentCompleteness: false, reasonCode: "detached_frame" };
  }
  const url = input.url.trim();
  const hostname = getHostname(url);
  const knownCmp = KNOWN_CMP_REGISTRY.some((definition) =>
    definition.domains.some((domain) => hostname === domain || hostname?.endsWith(`.${domain}`) === true) ||
    definition.iframePatterns?.some((pattern) => pattern.test(url)) === true ||
    definition.urlPatterns?.some((pattern) => pattern.test(url)) === true
  );
  if (knownCmp) {
    return { blocksConsentCompleteness: true, reasonCode: "known_cmp_frame" };
  }
  const vendor = resolveVendorObservations([{
    type: "iframe",
    url,
    ...(hostname ? { hostname } : {}),
    sourceScanner: SOURCE_SCANNER,
    scenario: SCENARIO,
  }]).find((observation) =>
    observation.confidence >= 0.9 &&
    observation.purpose === "infrastructure" &&
    observation.regulatoryRelevance.includes("embedded_content") &&
    !observation.regulatoryRelevance.some((value) => value === "consent" || value === "consent_management")
  );
  if (vendor) {
    return { blocksConsentCompleteness: false, reasonCode: "canonical_embedded_media" };
  }
  return { blocksConsentCompleteness: true, reasonCode: "unknown_frame" };
}

function boundedFrameInventoryRead(frame: Frame): Promise<{
  controls: ConsentUiInventoryControl[];
  textExcerpt: string;
} | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    frame.evaluate<{
      controls: ConsentUiInventoryControl[];
      textExcerpt: string;
    }, typeof CONSENT_NON_VISITOR_SURFACES>(input => {
      const controlSelector = "button, [role='button'], a, input[type='button'], input[type='submit']";
      const consentContextPattern = /cookie|cookies|privacy|consent|preference|preferences|optanon|onetrust|cmp|trustarc|didomi|usercentrics|cookiebot/i;
      const labelFor = (element: Element) => {
        const aria = element.getAttribute("aria-label");
        const title = element.getAttribute("title");
        const value = element instanceof HTMLInputElement ? element.value : null;
        const textContent = element.textContent;
        return (aria || title || value || textContent || "").replace(/\s+/g, " ").trim();
      };
      const selectorHintFor = (element: Element) => {
        const id = element.getAttribute("id");
        const dataTestId = element.getAttribute("data-testid");
        if (id) return `#${id}`;
        if (dataTestId) return `[data-testid="${dataTestId}"]`;
        return element.tagName.toLowerCase();
      };
      const isVisible = (element: Element) => {
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          rect.top < window.innerHeight && rect.bottom > 0 &&
          rect.left < window.innerWidth && rect.right > 0 &&
          style.visibility !== "hidden" &&
          style.display !== "none" &&
          element.getAttribute("aria-hidden") !== "true" &&
          Number.parseFloat(style.opacity || "1") > 0.05
        );
      };
      const localConsentContext = (element: Element) => {
        let current: Element | null = element.parentElement;
        for (let depth = 0; current && depth < 6; depth += 1) {
          if (current === document.body || current === document.documentElement ||
            /^(?:nav|footer|header|aside)$/i.test(current.tagName) ||
            /^(?:navigation|contentinfo|menu|menubar)$/i.test(current.getAttribute("role") || "")) return "";
          const contextParts: string[] = [];
          const walker = current.ownerDocument.createTreeWalker(current, NodeFilter.SHOW_TEXT);
          for (let inspected = 0, node = walker.nextNode(); node && inspected < 160; inspected += 1, node = walker.nextNode()) {
            if (!element.contains(node) && !node.parentElement?.closest(controlSelector)) {
              contextParts.push(node.textContent || "");
            }
          }
          const contextText = contextParts.join(" ").replace(/\s+/g, " ").trim();
          const contextAttrs = [
            current.getAttribute("aria-label"),
            current.getAttribute("role"),
            current.getAttribute("id"),
            current.getAttribute("class"),
          ].filter(Boolean).join(" ");
          if (contextText.length <= 4_000 && consentContextPattern.test(contextText)) {
            return `${current.textContent || ""} ${contextAttrs}`.replace(/\s+/g, " ").trim().slice(0, 500);
          }
          if (/^(?:dialog|alertdialog)$/i.test(current.getAttribute("role") || "") || current.tagName === "DIALOG") return "";
          current = current.parentElement;
        }
        return "";
      };
      const controls = Array.from(document.querySelectorAll(controlSelector))
        .slice(0, 80)
        .flatMap((element) => {
          const view = element.ownerDocument.defaultView;
          if (view && view !== view.top && input.some(rule =>
            view.location.origin === rule.origin && element.closest(rule.selector))) return [];
          const label = labelFor(element).slice(0, 120);
          if (!label || label.length > 120 || !isVisible(element) || !localConsentContext(element)) {
            return [];
          }
          return [{
            actionType: "other" as const,
            label,
            role: element.getAttribute("role") || undefined,
            selectorHint: selectorHintFor(element),
            tagName: element.tagName.toLowerCase(),
            linkHref: element.localName === "a" && element.namespaceURI === "http://www.w3.org/1999/xhtml"
              ? (element.getAttribute("href")?.trim() && (element as HTMLAnchorElement).href) || "" : undefined,
            visible: true,
            consentContextEvidence: "local_surface" as const,
            nearbyConsentText: localConsentContext(element),
            scopeText: (element.closest("p,li,[role=dialog],[role=alertdialog],dialog")?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 2_000),
            scopeKind: element.closest("p,li") ? "paragraph" as const : "dialog" as const,
            adjacentText: element.nextSibling?.nodeType === Node.TEXT_NODE ? (element.nextSibling.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160) : undefined,
            frameUrl: window.location.href,
            inventoryContainerKey: `same_origin_frame:${window.location.href}`,
            inventoryRootSource: "document" as const,
            inventorySource: "same_origin_frame" as const,
          }];
        })
        .slice(0, 8);
      return {
        controls,
        textExcerpt: (document.body?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 2_000),
      };
    }, CONSENT_NON_VISITOR_SURFACES),
    new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), 500);
    }),
  ]).finally(() => {
    if (timer) {
      clearTimeout(timer);
    }
  });
}

type AccessibilityNodeValue = {
  value?: unknown;
};

export type ConsentAccessibilityTreeNode = {
  domBinding?: ConsentUiObservation["controls"][number]["domBinding"];
  visibilityEvidence?: "box_model_verified" | "unverified";
  backendDOMNodeId?: number;
  properties?: Array<{ name: string; value?: AccessibilityNodeValue }>;
  childIds?: string[];
  ignored?: boolean;
  name?: AccessibilityNodeValue;
  nodeId: string;
  role?: AccessibilityNodeValue;
};

const AX_CONSENT_CONTEXT_PATTERN =
  /cookie|cookies|privacy|consent|preference|preferences|analytics|optanon|onetrust|cmp|trustarc|didomi|usercentrics|cookiebot/i;

const AX_CONSENT_CONTAINER_ROLE_PATTERN =
  /^(?:alertdialog|dialog|region|banner)$/i;

type AccessibilityConsentInventory = {
  controls: ConsentUiInventoryControl[];
  hasPotentialToggle: boolean;
  textExcerpts: string[];
  captureStatus: "completed" | "timed_out" | "failed";
};

async function readAccessibilityConsentInventory(page: Page, timeoutMs = 6_000): Promise<AccessibilityConsentInventory> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clientRef: { current: CDPSession | null } = { current: null };
  try {
    return await Promise.race([
    (async () => {
      const client = await page.context().newCDPSession(page);
      clientRef.current = client;
      const documentBefore = {url: page.url(), identity: currentBrowserDocumentIdentity(page)};
      const result = await client.send("Accessibility.getFullAXTree", {} as never) as {
        nodes?: ConsentAccessibilityTreeNode[];
      };
      const firstLayerNodes = await filterAccessibilityTreeToFirstLayer(
        client,
        result.nodes ?? [],
        page.viewportSize(),
      );
      const boundNodes = await bindAccessibilityNodesToDom(client, firstLayerNodes, documentBefore);
      const documentAfter = currentBrowserDocumentIdentity(page);
      if (page.url() !== documentBefore.url || documentBefore.identity?.source !== documentAfter?.source ||
          documentBefore.identity?.token !== documentAfter?.token) throw new Error("Accessibility document changed during capture.");
      return {
        ...consentControlsFromAccessibilityTree(boundNodes, page.url()),
        captureStatus: "completed" as const,
      };
    })(),
    new Promise<AccessibilityConsentInventory>((resolve) => {
      // Large commerce accessibility trees can take longer than a DOM probe
      // even though they remain the only responsive structured surface. Keep
      // this within the caller's bounded consent budget while allowing Chrome to
      // finish a bounded native-tree read.
      timer = setTimeout(() => resolve({
        controls: [],
        hasPotentialToggle: false,
        textExcerpts: [],
        captureStatus: "timed_out",
      }), timeoutMs);
    }),
    ]);
  } catch {
    return {
      controls: [],
      hasPotentialToggle: false,
      textExcerpts: [],
      captureStatus: "failed",
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
    if (clientRef.current) {
      await boundedCleanup(clientRef.current.detach(), 250);
    }
  }
}

export async function filterAccessibilityTreeToFirstLayer(
  client: CDPSession,
  nodes: ConsentAccessibilityTreeNode[],
  viewport: { width: number; height: number } | null,
): Promise<ConsentAccessibilityTreeNode[]> {
  if (!viewport) return nodes.map((node) => ({ ...node, visibilityEvidence: "unverified" }));
  const canonicalLabels = CANONICAL_CONSENT_INVENTORY_LABELS.map((label) => label.toLowerCase());
  const candidates = nodes.filter((node) => {
    if (!node.backendDOMNodeId || node.ignored === true) return false;
    const role = axStringValue(node.role).toLowerCase();
    if (!["button", "link", "checkbox", "switch", "radio"].includes(role)) return false;
    const label = axStringValue(node.name).replace(/\s+/g, " ").trim().toLowerCase();
    return role === "checkbox" || role === "switch" || role === "radio" || canonicalLabels.some(
      (canonicalLabel) => label === canonicalLabel || (canonicalLabel.length >= 6 && label.includes(canonicalLabel)),
    );
  }).slice(0, 40);
  if (candidates.length === 0) return nodes.map((node) => ({ ...node, visibilityEvidence: "unverified" }));
  const firstLayerByNodeId = new Map(await Promise.all(candidates.map(async (node) => {
    const box = await client.send("DOM.getBoxModel", {
      backendNodeId: node.backendDOMNodeId,
    } as never).catch(() => null) as { model?: { border?: number[] } } | null;
    const quad = box?.model?.border ?? [];
    const xs = quad.filter((_, index) => index % 2 === 0);
    const ys = quad.filter((_, index) => index % 2 === 1);
    const hasBox = xs.length >= 4 && ys.length >= 4 && quad.every(Number.isFinite);
    if (!hasBox) return [node.nodeId, undefined] as const;
    const inFirstLayer = hasBox &&
      Math.max(...xs) > Math.min(...xs) &&
      Math.max(...ys) > Math.min(...ys) &&
      Math.max(...xs) > 0 &&
      Math.min(...xs) < viewport.width &&
      Math.max(...ys) > 0 &&
      Math.min(...ys) < viewport.height;
    return [node.nodeId, inFirstLayer] as const;
  })));
  return nodes.map((node) => ({
    ...node,
    visibilityEvidence: firstLayerByNodeId.get(node.nodeId) === true ? "box_model_verified" : "unverified",
    ...(firstLayerByNodeId.get(node.nodeId) === false ? { ignored: true } : {}),
  }));
}

export function consentUiObservationFromAccessibilityInventory(
  inventory: AccessibilityConsentInventory,
  scanStartedAtMs: number,
  documentUrl: string,
  documentIdentity?: BrowserDocumentIdentity,
): ConsentUiObservation {
  const contextText = inventory.textExcerpts.join(" ").slice(0, 12_000);
  const classifiedControls = inventory.controls.flatMap((control) => {
    const classification = classifyConsentControlLabel({
      label: control.label,
      linkRole: control.role,
      scopeText: control.scopeText,
      scopeKind: control.scopeKind,
      adjacentText: control.adjacentText,
      linkDestination: control.linkDestination,
      contextText: control.nearbyConsentText,
      hasConsentContext: control.consentContextEvidence === "local_surface",
    });
    const actionType = consentUiControlActionTypeFromClassification(classification);
    if (!actionType || (actionType === "other" && !isPaidDeclineClassification(classification))) return [];
    const {
      scopeText: _scopeText, scopeKind: _scopeKind,
      frameUrl: _frameUrl,
      inventoryContainerKey: _inventoryContainerKey,
      inventoryRootSource: _inventoryRootSource,
      inventorySource: _inventorySource,
      ...retainedControl
    } = control;
    return [{
      ...retainedControl,
      actionType,
      matchedTerm: classification.matchedTerm,
      matchedLocale: classification.matchedLocale,
      matchStrength: classification.matchStrength,
      classifierRegistryVersion: classification.registryVersion,
      classifierReasonCodes: classification.reasonCodes,
      ...retainedAdjacentLabelBinding(control, classification.reasonCodes),
      classifierVariant: classification.variant,
      _matchStrength: classification.matchStrength,
    }];
  });
  const hasActionableClassifiedControl = classifiedControls.some((control) =>
    control.actionType === "accept_all" || control.actionType === "reject_all"
  );
  const controls = classifiedControls.flatMap((control) => {
    if (
      control.actionType === "manage_preferences" &&
      (control._matchStrength === "contextual" || control._matchStrength === "weak") &&
      !hasActionableClassifiedControl &&
      !inventory.hasPotentialToggle
    ) {
      return [];
    }
    const { _matchStrength: _discardedMatchStrength, ...retainedControl } = control;
    return [retainedControl];
  });
  const observation = buildConsentUiObservationFromEvidence({
    scanStartedAtMs,
    documentUrl,
    documentIdentity,
    text: contextText,
    controls,
    fallbackBasis: [
      ...(inventory.controls.some(control => control.visible && control.classifierReasonCodes?.includes("unverified_preferences_navigation")) ? [UNRESOLVED_CONSENT_DECISION] : []),
      ...(controls.length > 0 ? ["inventory:accessibility_tree"] : []),
      ...(inventory.captureStatus === "timed_out" ? ["inventory:accessibility_tree_timed_out"] : []),
      ...(inventory.captureStatus === "failed" ? ["inventory:accessibility_tree_failed"] : []),
    ],
    inventoryDiagnostics: {
      candidateContainerCount: new Set(
        inventory.controls.map((control) => control.inventoryContainerKey ?? "accessibility_tree"),
      ).size,
      candidateControlCount: inventory.controls.length,
      retainedControlCount: controls.length,
      inventorySources: controls.length > 0 ? ["accessibility_tree"] : [],
      candidateLabels: inventory.controls.map((control) => control.label).slice(0, 24),
      rejectionReasons: controls.length < classifiedControls.length
        ? ["generic_container_fewer_than_two_classified_controls"]
        : [],
      timingMarkers: [
        inventory.captureStatus === "completed"
          ? "accessibility_tree_inventory_completed"
          : inventory.captureStatus === "timed_out"
            ? "accessibility_tree_inventory_timed_out"
            : "accessibility_tree_inventory_failed",
      ],
    },
  });
  return {
    ...observation,
    inventoryOutcome: observation.basis.includes(UNRESOLVED_CONSENT_DECISION) ? "partial" : observation.inventoryOutcome,
    captureStatus:
      observation.basis.includes(UNRESOLVED_CONSENT_DECISION) ? "incomplete" : inventory.captureStatus === "completed"
        ? observation.captureStatus
        : controls.length > 0
          ? "observed"
          : "incomplete",
    captureDiagnostics: {
      completedChannels: observation.inventoryOutcome !== "document_mismatch" && inventory.captureStatus === "completed" ? ["accessibility_tree"] : [],
      timedOutChannels: inventory.captureStatus === "timed_out" ? ["accessibility_tree"] : [],
      failedChannels: observation.inventoryOutcome === "document_mismatch" || inventory.captureStatus === "failed" ? ["accessibility_tree"] : [],
    },
  };
}

export function consentControlsFromAccessibilityTree(
  nodes: ConsentAccessibilityTreeNode[],
  documentUrl?: string,
): {
  controls: ConsentUiInventoryControl[];
  hasPotentialToggle: boolean;
  textExcerpts: string[];
} {
  const nodesById = new Map(nodes.map((node) => [node.nodeId, node]));
  const parentById = new Map<string, string>();
  for (const node of nodes) {
    for (const childId of node.childIds ?? []) {
      parentById.set(childId, node.nodeId);
    }
  }
  const textExcerpts: string[] = [];
  const controls: ConsentUiInventoryControl[] = [];
  const seen = new Set<string>();
  const hasPotentialToggle = nodes.some((node) => {
    if (node.ignored === true) return false;
    const role = axStringValue(node.role).toLowerCase();
    if (role !== "checkbox" && role !== "switch" && role !== "radio") return false;
    return nearestAccessibilityConsentContainer(node, nodesById, parentById) !== null;
  });

  for (const node of nodes) {
    if (node.ignored === true) {
      continue;
    }
    const role = axStringValue(node.role).toLowerCase();
    if (role !== "button" && role !== "link") {
      continue;
    }
    const label = axStringValue(node.name).replace(/\s+/g, " ").trim().slice(0, 120);
    if (!label || label.length > 120) {
      continue;
    }
    const normalizedLabel = label.toLowerCase().replace(/\u0307/g, "");
    const isCanonicalConsentCandidate = CANONICAL_CONSENT_INVENTORY_LABELS.some(
      (candidate) => normalizedLabel === candidate || (candidate.length >= 6 && normalizedLabel.includes(candidate)),
    );
    if (!isCanonicalConsentCandidate) {
      continue;
    }
    const container = nearestAccessibilityConsentContainer(node, nodesById, parentById);
    if (!container) {
      continue;
    }
    const contextText = collectAccessibilitySubtreeText(container, nodesById, 80);
    let scopeText = "";
    let scopeKind: "paragraph" | "dialog" | undefined;
    let scopeId = parentById.get(node.nodeId);
    for (let depth = 0; scopeId && depth < 8; depth += 1) {
      const scope = nodesById.get(scopeId);
      if (!scope || scope.nodeId === container.nodeId) break;
      if (/^(?:paragraph|dialog|alertdialog)$/i.test(axStringValue(scope.role))) {
        scopeText = collectAccessibilitySubtreeText(scope, nodesById, 40);
        scopeKind = axStringValue(scope.role) === "paragraph" ? "paragraph" : "dialog";
        break;
      }
      scopeId = parentById.get(scopeId);
    }
    if (!AX_CONSENT_CONTEXT_PATTERN.test(contextText)) {
      continue;
    }
    const href = node.properties?.find(property => property.name === "url")?.value?.value;
    const linkDestination = role === "link"
      ? classifyConsentControlLinkDestination(typeof href === "string" ? href : undefined, documentUrl) : undefined;
    const classification = classifyConsentControlLabel({
      label,
      linkRole: role,
      scopeText,
      scopeKind,
      linkDestination,
      contextText,
      hasConsentContext: true,
    });
    if (classification.intent === "unknown" && !classification.reasonCodes.includes("unverified_preferences_navigation")) {
      continue;
    }
    const containerIntents = accessibilitySubtreeConsentIntents(container, nodesById);
    if (
      classification.intent === "options" &&
      !/\b(?:we use cookies|use cookies|consent|accept|agree|allow|reject|decline|deny|refuse|analytics|tracking|marketing|privacy settings|privacy preferences|cookie preferences|similar techniques)\b/i.test(contextText) &&
      !(containerIntents.has("accept") && containerIntents.has("reject"))
    ) {
      continue;
    }
    const dedupeKey = `${container.nodeId}:${role}:${label.toLowerCase()}`;
    if (seen.has(dedupeKey)) {
      continue;
    }
    seen.add(dedupeKey);
    if (contextText && textExcerpts.length < 4 && !textExcerpts.includes(contextText)) {
      textExcerpts.push(contextText.slice(0, 2_000));
    }
    controls.push({
      actionType: "other",
      linkDestination,
      classifierReasonCodes: classification.reasonCodes,
      label,
      role,
      selectorHint: `ax:${node.nodeId}`,
      tagName: node.domBinding?.tagName ?? "ax-node",
      domBinding: node.domBinding,
      visible: node.visibilityEvidence === "box_model_verified",
      visibilityEvidence: node.visibilityEvidence ?? "unverified",
      consentContextEvidence: "local_surface",
      nearbyConsentText: contextText.slice(0, 500),
      scopeText,
      scopeKind,
      inventoryContainerKey: `accessibility_tree:${container.nodeId}`,
      inventoryRootSource: "document",
      inventorySource: "accessibility_tree",
    });
    if (controls.length >= 12) {
      break;
    }
  }

  return {
    controls,
    hasPotentialToggle,
    textExcerpts,
  };
}

function nearestAccessibilityConsentContainer(
  node: ConsentAccessibilityTreeNode,
  nodesById: Map<string, ConsentAccessibilityTreeNode>,
  parentById: Map<string, string>,
) {
  let currentId: string | undefined = node.nodeId;
  for (let depth = 0; currentId && depth < 8; depth += 1) {
    const current = nodesById.get(currentId);
    if (!current) {
      return null;
    }
    const role = axStringValue(current.role);
    const name = axStringValue(current.name);
    const subtreeText = collectAccessibilitySubtreeText(current, nodesById, 60);
    if (/^(?:RootWebArea|WebArea|navigation|contentinfo|menubar|menu)$/i.test(role)) return null;
    const isLikelyConsentContainer = (
      AX_CONSENT_CONTAINER_ROLE_PATTERN.test(role) ||
      AX_CONSENT_CONTEXT_PATTERN.test(`${name} ${role}`)
    );
    const clusteredIntents = accessibilitySubtreeConsentIntents(current, nodesById);
    const hasBoundedConsentChoiceCluster =
      clusteredIntents.has("accept") &&
      clusteredIntents.has("reject") &&
      subtreeText.length <= 12_000;
    if (
      current.nodeId !== node.nodeId &&
      (isLikelyConsentContainer || hasBoundedConsentChoiceCluster) &&
      AX_CONSENT_CONTEXT_PATTERN.test(`${name} ${subtreeText}`) &&
      subtreeText.length <= (hasBoundedConsentChoiceCluster ? 12_000 : 4_000)
    ) {
      return current;
    }
    if (/^(?:dialog|alertdialog)$/i.test(role)) return null;
    currentId = parentById.get(currentId);
  }
  return null;
}

function accessibilitySubtreeConsentIntents(
  root: ConsentAccessibilityTreeNode,
  nodesById: Map<string, ConsentAccessibilityTreeNode>,
): Set<string> {
  const intents = new Set<string>();
  const pending = [...(root.childIds ?? [])];
  let visited = 0;
  while (pending.length > 0 && visited < 120) {
    const nodeId = pending.shift();
    if (!nodeId) break;
    const node = nodesById.get(nodeId);
    if (!node) continue;
    visited += 1;
    pending.push(...(node.childIds ?? []));
    const role = axStringValue(node.role).toLowerCase();
    if (node.ignored === true || (role !== "button" && role !== "link")) continue;
    const label = axStringValue(node.name).replace(/\s+/g, " ").trim().slice(0, 120);
    if (!label) continue;
    const classification = classifyConsentControlLabel({
      label,
      contextText: "cookie consent privacy preferences",
      hasConsentContext: true,
    });
    if (classification.intent !== "unknown") {
      intents.add(classification.intent);
    }
  }
  return intents;
}

function collectAccessibilitySubtreeText(
  root: ConsentAccessibilityTreeNode,
  nodesById: Map<string, ConsentAccessibilityTreeNode>,
  limit: number,
) {
  const values: string[] = [];
  const stack = [root.nodeId];
  const visited = new Set<string>();
  while (stack.length > 0 && values.length < limit) {
    const nodeId = stack.shift();
    if (!nodeId || visited.has(nodeId)) {
      continue;
    }
    visited.add(nodeId);
    const node = nodesById.get(nodeId);
    if (!node || node.ignored === true) {
      continue;
    }
    const name = axStringValue(node.name);
    if (name) {
      values.push(name);
    }
    for (const childId of node.childIds ?? []) {
      stack.push(childId);
    }
  }
  return unique(values).join(" ").replace(/\s+/g, " ").trim().slice(0, 4_000);
}

function axStringValue(value: AccessibilityNodeValue | undefined) {
  return typeof value?.value === "string" ? value.value : "";
}

const CONSENT_INVENTORY_PROBE_SCRIPT = String.raw`(() => {
    const __name = fn => fn;
    const selectExactButton = ${exactNativeConsentButtonSelector.toString()};
    const isNonVisitorSurface = ${isNonVisitorConsentSurface.toString()};
    const nonVisitorSurfaces = ${JSON.stringify(CONSENT_NON_VISITOR_SURFACES)};
    const nonFirstLayerSurfaceSelector = ${JSON.stringify(NON_FIRST_LAYER_SURFACE_SELECTOR)};
    window.__certscoreConsentInventory = (allowFullDocumentCmpControls, canonicalConsentInventoryLabels = [], canonicalConsentContextHints = [], canonicalCmpControlSelectors = [], captureExactSelectors = false) => {
      const controlSelector = "button, [role='button'], a, input[type='button'], input[type='submit']";
      const customControlSelectors = [
        "[role='link']",
        "[tabindex='0']",
        "[onclick]",
        "[id*='button' i]",
        "[id*='btn' i]",
        "[id*='choice' i]",
        "[id*='option' i]",
        "[id*='preference' i]",
        "[id*='purpose' i]",
        "[class*='button' i]",
        "[class*='btn' i]",
        "[class*='choice' i]",
        "[class*='option' i]",
        "[class*='preference' i]",
        "[class*='purpose' i]",
      ].join(",");
      const strongCmpContainerPattern = /(?:^|[\s_-])(?:onetrust|optanon|ot-sdk|trustarc|didomi|usercentrics|cookiebot|consentmanager|cmp)(?:$|[\s_-])/i;
      const strongCmpIdPattern = /(?:onetrust|optanon|ot-sdk|trustarc|didomi|usercentrics|cookiebot|consentmanager|cmp)/i;
      const consentContextPattern = /cookie|cookies|privacy|consent|analytics|tracking|marketing|preference|preferences|optanon|onetrust|cmp|trustarc|didomi|usercentrics|cookiebot/i;
      const consentSurfaceTextPattern = /cookie|cookies|privacy settings|privacy preferences|analytics preferences|consent preferences|tracking preferences/i;
      const consentSurfaceActionPattern = /consent|privacy|preference|preferences|setting|settings|choice|choices|accept|reject|decline|allow|manage|ablehnen|akzeptieren|zustimmen|einstellungen|accepter|refuser|param[eè]tres|g[eé]rer/i;
      const normalizeActionLabel = (value) =>
        String(value || "")
          .replace(/[‘’]/g, "'")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase()
          .replace(/\u0307/g, "");
      const canonicalActionLabelSet = new Set(
        Array.isArray(canonicalConsentInventoryLabels)
          ? canonicalConsentInventoryLabels
            .map((value) => normalizeActionLabel(value))
            .filter((value) => value.length >= 4 && value.length <= 80)
          : []
      );
      const canonicalEmbeddedActionLabels = Array.from(canonicalActionLabelSet)
        .filter((phrase) => phrase.length >= 8);
      const canonicalActionLabelMatchCache = new Map();
      const canonicalContextHintSet = new Set(
        Array.isArray(canonicalConsentContextHints)
          ? canonicalConsentContextHints
            .map((value) => String(value || "").replace(/\s+/g, " ").trim().toLowerCase())
            .filter((value) => value.length >= 4 && value.length <= 80)
          : []
      );
      const labelFor = (element) => {
        const aria = element.getAttribute("aria-label");
        const title = element.getAttribute("title");
        const value = element instanceof HTMLInputElement ? element.value : null;
        const textContent = element.textContent;
        return (aria || title || value || textContent || "").replace(/\s+/g, " ").trim();
      };
      const isCanonicalActionLabel = (label) => {
        const normalizedLabel = normalizeActionLabel(label);
        if (canonicalActionLabelMatchCache.has(normalizedLabel)) {
          return canonicalActionLabelMatchCache.get(normalizedLabel);
        }
        const matched = canonicalActionLabelSet.has(normalizedLabel) || (
          normalizedLabel.length <= 80 && canonicalEmbeddedActionLabels.some((phrase) =>
            normalizedLabel.includes(phrase)
          )
        );
        canonicalActionLabelMatchCache.set(normalizedLabel, matched);
        return matched;
      };
      const isExactCanonicalActionLabel = (label) => {
        const normalizedLabel = normalizeActionLabel(label);
        return canonicalActionLabelSet.has(normalizedLabel);
      };
      const hasCanonicalContextHint = (text) => {
        const normalizedText = String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
        return normalizedText.length > 0 && Array.from(canonicalContextHintSet).some((phrase) =>
          normalizedText.includes(phrase)
        );
      };
      const hasStrongCmpContainerContext = (element) => {
        let current = parentFor(element);
        let depth = 0;
        while (current && depth < 5) {
          const attrs = [
            current.getAttribute("id"),
            current.getAttribute("class"),
            current.getAttribute("role"),
            current.getAttribute("aria-label"),
            current.getAttribute("data-testid"),
          ].filter(Boolean).join(" ");
          if (/(?:optanon|onetrust|cmp|cookiebot|didomi|usercentrics|trustarc|consent|cookie|privacy)/i.test(attrs)) {
            return true;
          }
          current = parentFor(current);
          depth += 1;
        }
        return false;
      };
      const isSafeCanonicalTextCandidate = (element, label) => {
        if (isExactCanonicalActionLabel(label)) {
          return true;
        }
        return String(label || "").replace(/\s+/g, " ").trim().length <= 40 &&
          hasStrongCmpContainerContext(element) &&
          isCanonicalActionLabel(label);
      };
      const selectorHintFor = (element) => {
        const id = element.getAttribute("id");
        const dataTestId = element.getAttribute("data-testid");
        const className = typeof element.getAttribute("class") === "string"
          ? element.getAttribute("class")?.split(/\s+/).filter(Boolean).slice(0, 3).join(".")
          : null;
        if (id) return "#" + id;
        if (dataTestId) return '[data-testid="' + dataTestId + '"]';
        if (className) return element.tagName.toLowerCase() + "." + className;
        return element.tagName.toLowerCase();
      };
      const parentFor = (element) => {
        if (element.parentElement) {
          return element.parentElement;
        }
        const root = element.getRootNode?.();
        return root && root.host instanceof Element ? root.host : null;
      };
      const isSameOriginFrameElement = (element) => element.ownerDocument !== document;
      const rootSourceFor = (element) => element.getRootNode?.() instanceof ShadowRoot ? "shadow_root" : "document";
      const collectRoots = () => {
        const roots = [document];
        const seen = new Set(roots);
        const visit = (root) => {
          const elements = Array.from(root.querySelectorAll?.("*") || []).slice(0, 1_500);
          for (const element of elements) {
            if (element.shadowRoot && !seen.has(element.shadowRoot)) {
              seen.add(element.shadowRoot);
              roots.push(element.shadowRoot);
              visit(element.shadowRoot);
            }
          }
        };
        visit(document);
        for (const iframe of Array.from(document.querySelectorAll("iframe")).slice(0, 8)) {
          try {
            const frameDocument = iframe.contentDocument;
            if (frameDocument?.body && !seen.has(frameDocument)) {
              seen.add(frameDocument);
              roots.push(frameDocument);
              visit(frameDocument);
            }
          } catch {
          }
        }
        return roots.slice(0, 40);
      };
      const queryAllRoots = (roots, selector, limit) => {
        const values = [];
        for (const root of roots) {
          values.push(...Array.from(root.querySelectorAll?.(selector) || []));
          if (values.length >= limit) {
            break;
          }
        }
        return values.slice(0, limit);
      };
      const isVisible = (element) => {
        const rect = element.getBoundingClientRect();
        const style = element.ownerDocument.defaultView.getComputedStyle(element);
        let ancestor = element;
        for (let depth = 0; ancestor && depth < 64; depth += 1) {
          const view = ancestor.ownerDocument.defaultView;
          const ancestorStyle = view.getComputedStyle(ancestor);
          if (ancestor.matches("[hidden],[inert],[aria-hidden='true' i]") ||
              ancestorStyle.display === "none" || ancestorStyle.visibility === "hidden" ||
              Number.parseFloat(ancestorStyle.opacity || "1") <= 0.05) return false;
          // Full-document inspection may include normal content below the fold.
          // A fixed panel translated outside its viewport cannot be revealed by
          // scrolling; its descendants must not become observed banner controls.
          if (ancestorStyle.position === "fixed") {
            const panel = ancestor.getBoundingClientRect();
            // A zero-size positioning wrapper may have visible descendants.
            if (panel.width > 0 && panel.height > 0 &&
                (panel.bottom <= 0 || panel.top >= view.innerHeight ||
                 panel.right <= 0 || panel.left >= view.innerWidth)) return false;
          }
          if (ancestor.parentElement) ancestor = ancestor.parentElement;
          else {
            try { ancestor = view.frameElement; } catch { ancestor = null; }
          }
        }
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.visibility !== "hidden" &&
          style.display !== "none" &&
          element.getAttribute("aria-hidden") !== "true" &&
          Number.parseFloat(style.opacity || "1") > 0.05
        );
      };
      const isFirstLayerPosition = (element) => {
        const rect = element.getBoundingClientRect();
        const view = element.ownerDocument.defaultView;
        return Boolean(view && rect.width > 0 && rect.height > 0 && rect.top < view.innerHeight &&
          rect.bottom > 0 && rect.left < view.innerWidth && rect.right > 0);
      };
      const containerKindFor = (element) => {
        if (isFirstLayerPosition(element)) {
          const pageChrome = element.closest?.("footer,header,nav,aside,[role='navigation']");
          if (pageChrome) {
            const id = pageChrome.getAttribute("id") || "";
            const className = pageChrome.getAttribute("class") || "";
            const aria = pageChrome.getAttribute("aria-label") || "";
            const role = (pageChrome.getAttribute("role") || "").toLowerCase();
            const pageChromeText = (pageChrome.textContent || "").replace(/\s+/g, " ").trim();
            const pageChromeControlCount = pageChrome.querySelectorAll(controlSelector + ", [tabindex='0']").length;
            const pageChromeHasCmpIdentity = (
              strongCmpIdPattern.test(id) ||
              strongCmpContainerPattern.test(className) ||
              strongCmpContainerPattern.test(aria) ||
              pageChrome.matches?.("#onetrust-banner-sdk, #onetrust-consent-sdk, #onetrust-pc-sdk, .ot-sdk-container, .ot-sdk-row, [id^='onetrust-'], [id^='optanon'], [class*='onetrust' i], [class*='optanon' i], [class*='ot-sdk' i]")
            );
            const pageChromeLooksLikeConsentSurface = (
              pageChromeControlCount >= 2 &&
              !/^(?:navigation)$/i.test(role) &&
              consentSurfaceTextPattern.test(pageChromeText) &&
              consentSurfaceActionPattern.test(pageChromeText)
            );
            if (!pageChromeHasCmpIdentity && !pageChromeLooksLikeConsentSurface) {
              return { key: "ineligible", source: "ineligible" };
            }
          }
          return { key: "first_layer", source: "first_layer" };
        }
        if (!allowFullDocumentCmpControls) {
          return { key: "ineligible", source: "ineligible" };
        }
        let current = element;
        for (let depth = 0; current && depth < 8; depth += 1) {
          const id = current.getAttribute("id") || "";
          const className = current.getAttribute("class") || "";
          const aria = current.getAttribute("aria-label") || "";
          const role = (current.getAttribute("role") || "").toLowerCase();
          const dataAttrs = Array.from(current.attributes || [])
            .filter((attribute) => /^data-/i.test(attribute.name))
            .map((attribute) => attribute.name + "=" + attribute.value)
            .join(" ");
          const strongCmpContainer = (
            strongCmpIdPattern.test(id) ||
            strongCmpContainerPattern.test(className) ||
            strongCmpContainerPattern.test(aria) ||
            strongCmpContainerPattern.test(dataAttrs) ||
            current.matches?.("#onetrust-banner-sdk, #onetrust-consent-sdk, #onetrust-pc-sdk, .ot-sdk-container, .ot-sdk-row, [id^='onetrust-'], [id^='optanon'], [class*='onetrust' i], [class*='optanon' i], [class*='ot-sdk' i]")
          );
          if (strongCmpContainer) {
            return { key: selectorHintFor(current), source: "full_document_cmp" };
          }
          if (current === document.body || current === document.documentElement) {
            current = parentFor(current);
            continue;
          }
          const contextText = (current.textContent || "").replace(/\s+/g, " ").trim();
          if (contextText.length < 80 || contextText.length > 4_000) {
            current = parentFor(current);
            continue;
          }
          const tagName = current.tagName.toLowerCase();
          const style = window.getComputedStyle(current);
          const zIndex = Number.parseInt(style.zIndex || "0", 10);
          const dialogish = (
            role === "dialog" ||
            role === "alertdialog" ||
            role === "banner" ||
            current.getAttribute("aria-modal") === "true" ||
            style.position === "fixed" ||
            style.position === "sticky" ||
            Number.isFinite(zIndex) && zIndex >= 10
          );
          const genericPageChrome = /^(?:footer|header|nav|aside)$/i.test(tagName) || /(?:footer|header|navbar|navigation|breadcrumb|menu)/i.test(id + " " + className + " " + role);
          const controlCount = current.querySelectorAll(controlSelector + ", [tabindex='0']").length;
          const singleCanonicalContextualControl = (
            controlCount === 1 &&
            isExactCanonicalActionLabel(labelFor(element))
          );
          if (
            (controlCount >= 2 || singleCanonicalContextualControl) &&
            !genericPageChrome &&
            (dialogish || controlCount <= 8) &&
            consentSurfaceTextPattern.test(contextText) &&
            (consentSurfaceActionPattern.test(contextText) || singleCanonicalContextualControl)
          ) {
            return { key: selectorHintFor(current), source: "full_document_consent_surface" };
          }
          current = parentFor(current);
        }
        return { key: "ineligible", source: "ineligible" };
      };
      const localConsentContext = (element) => {
        let current = parentFor(element);
        for (let depth = 0; current && depth < 8; depth += 1) {
          if (current === document.body || current === document.documentElement ||
            /^(?:nav|footer|header|aside)$/i.test(current.tagName) ||
            /^(?:navigation|contentinfo|menu|menubar)$/i.test(current.getAttribute("role") || "")) return "";
          const contextParts = [];
          const walker = current.ownerDocument.createTreeWalker(current, NodeFilter.SHOW_TEXT);
          for (let inspected = 0, node = walker.nextNode(); node && inspected < 160; inspected += 1, node = walker.nextNode()) {
            if (!element.contains(node) && !node.parentElement?.closest(controlSelector)) {
              contextParts.push(node.textContent || "");
            }
          }
          const contextText = contextParts.join(" ").replace(/\s+/g, " ").trim();
          const contextAttrs = [
            current.getAttribute("aria-label"),
            current.getAttribute("role"),
            current.getAttribute("id"),
            current.getAttribute("class"),
          ].filter(Boolean).join(" ");
          if (
            contextText.length <= 4_000 && (consentContextPattern.test(contextText) ||
            hasCanonicalContextHint(contextText))
          ) {
            return ((current.textContent || "") + " " + contextAttrs).replace(/\s+/g, " ").trim().slice(0, 500);
          }
          if (/^(?:dialog|alertdialog)$/i.test(current.getAttribute("role") || "") || current.tagName === "DIALOG") return "";
          current = parentFor(current);
        }
        return "";
      };
      const hasConsentContext = (element) => Boolean(localConsentContext(element));
      const isPotentialCustomControl = (element) => {
        const role = (element.getAttribute("role") || "").toLowerCase();
        const tabIndex = element.getAttribute("tabindex");
        const className = element.getAttribute("class") || "";
        const id = element.getAttribute("id") || "";
        const tagName = element.tagName.toLowerCase();
        const staticTextElement = /^(?:p|span|strong|em|small|h[1-6]|li|dt|dd)$/i.test(tagName);
        const hasExplicitControlSignal = (
          role === "button" ||
          role === "link" ||
          element.hasAttribute("onclick") ||
          isCanonicalActionLabel(labelFor(element)) ||
          /\b(?:btn|button|choice|option|preference|purpose)\b/i.test(className) ||
          /(?:btn|button|choice|option|preference|purpose)/i.test(id)
        );
        if (staticTextElement && !hasExplicitControlSignal) {
          return false;
        }
        return (
          role === "button" ||
          role === "link" ||
          tabIndex === "0" ||
          element.hasAttribute("onclick") ||
          /\b(?:btn|button|choice|option|preference|purpose)\b/i.test(className) ||
          /(?:btn|button|choice|option|preference|purpose)/i.test(id)
        );
      };
      const candidatePriority = (element) => {
        const label = labelFor(element).toLowerCase();
        const pageChrome = element.closest?.("footer,header,nav,aside,[role='navigation']");
        return (
          (isVisible(element) ? 100 : 0) +
          (hasConsentContext(element) ? 80 : 0) +
          (isFirstLayerPosition(element) ? 40 : 0) +
          (isCanonicalActionLabel(label) ? 110 : 0) +
          (/\b(?:accept|reject|decline|allow|agree|settings|preferences|options|choices|cookie|cookies|consent|ablehnen|akzeptieren|accepter|refuser)\b/i.test(label) ? 70 : 0) -
          (pageChrome ? 30 : 0)
        );
      };
      const roots = collectRoots();
      let canonicalCmpCandidates = [];
      try {
        canonicalCmpCandidates = queryAllRoots(
          roots,
          (canonicalCmpControlSelectors || []).join(","),
          500,
        );
      } catch {
        canonicalCmpCandidates = [];
      }
      const allDirectCandidates = queryAllRoots(roots, controlSelector, 2_500);
      const cheapDirectCandidatePriority = (element) => {
        const label = labelFor(element).toLowerCase();
        const tagName = element.tagName.toLowerCase();
        const role = (element.getAttribute("role") || "").toLowerCase();
        const insideDialog = Boolean(element.closest?.("[role='dialog'],[role='alertdialog'],[aria-modal='true']"));
        const insidePageChrome = Boolean(element.closest?.("footer,header,nav,aside,[role='navigation']"));
        return (
          (isCanonicalActionLabel(label) ? 400 : 0) +
          (/^(?:button|input|select|textarea)$/.test(tagName) || role === "button" ? 120 : 0) +
          (insideDialog ? 180 : 0) +
          (/\b(?:accept|reject|decline|allow|agree|settings|preferences|options|choices|cookie|cookies|consent|ablehnen|akzeptieren|accepter|refuser)\b/i.test(label) ? 100 : 0) -
          (insidePageChrome ? 80 : 0)
        );
      };
      const directCandidates = allDirectCandidates.length > 320
        ? [...allDirectCandidates]
            .sort((left, right) => cheapDirectCandidatePriority(right) - cheapDirectCandidatePriority(left))
            .slice(0, 320)
        : allDirectCandidates;
      const directSet = new Set(allDirectCandidates);
      const rejectedReasons = new Set();
      const diagnosticLabels = [];
      const diagnosticContainers = new Set();
      const rememberCandidate = (element, label, reason) => {
        const safeLabel = (label || labelFor(element) || "").replace(/\s+/g, " ").trim().slice(0, 120);
        if (safeLabel && diagnosticLabels.length < 24 && !diagnosticLabels.includes(safeLabel)) {
          diagnosticLabels.push(safeLabel);
        }
        if (reason) {
          rejectedReasons.add(reason);
        }
        const containerHint = selectorHintFor(element.closest?.("footer,header,nav,aside,[role='dialog'],[role='banner'],section,div") || element);
        diagnosticContainers.add(containerHint);
      };
      const textCandidates = queryAllRoots(roots, customControlSelectors, 350)
        .filter((element) => !directSet.has(element))
        .slice(0, 250)
        .filter((element) => {
          if (element.querySelector(controlSelector)) {
            return false;
          }
          if (!isPotentialCustomControl(element)) {
            return false;
          }
          const label = labelFor(element);
          if (!label || label.length > 140 || !hasConsentContext(element)) {
            rememberCandidate(element, label, element.closest?.("footer,header,nav,aside,[role='navigation'],[role='contentinfo']") ? "footer_nav_page_chrome" : "no_consent_context");
            return false;
          }
          return !Array.from(element.children).slice(0, 20).some((child) => {
            const childLabel = labelFor(child);
            return childLabel && childLabel !== label && childLabel.length <= 140;
          });
        });
      const canonicalTextCandidates = queryAllRoots(roots, "*", 3_500)
        .filter((element) => !directSet.has(element))
        .filter((element) => {
          const label = labelFor(element);
          if (!label || label.length > 80 || !isSafeCanonicalTextCandidate(element, label) || !hasConsentContext(element)) {
            return false;
          }
          return !Array.from(element.children || []).slice(0, 20).some((child) => {
            const childLabel = labelFor(child);
            return childLabel && childLabel !== label && childLabel.length <= 80;
          });
        })
        .slice(0, 80);
      const candidates = [...canonicalCmpCandidates, ...directCandidates, ...textCandidates, ...canonicalTextCandidates]
        .sort((left, right) => candidatePriority(right) - candidatePriority(left))
        .slice(0, 1_200);
      const seen = new Set();
      let retainedCount = 0;
      const controls = candidates.flatMap((element) => {
        if (element.closest?.(nonFirstLayerSurfaceSelector) || isNonVisitorSurface(element, nonVisitorSurfaces)) return [];
        if (!isVisible(element)) {
          rememberCandidate(element, "", "hidden");
          return [];
        }
        const label = labelFor(element).slice(0, 120);
        if (!label || label.length > 120 || !hasConsentContext(element)) {
          rememberCandidate(element, label, element.closest?.("footer,header,nav,aside,[role='navigation'],[role='contentinfo']") ? "footer_nav_page_chrome" : "no_consent_context");
          return [];
        }
        if (isSameOriginFrameElement(element) && !isFirstLayerPosition(element)) {
          rememberCandidate(element, label, "outside_eligible_surface");
          return [];
        }
        const container = containerKindFor(element);
        if (container.source === "ineligible") {
          const pageChrome = element.closest?.("footer,header,nav,aside,[role='navigation']");
          rememberCandidate(element, label, pageChrome ? "footer_nav_page_chrome" : "outside_eligible_surface");
          return [];
        }
        rememberCandidate(element, label, undefined);
        diagnosticContainers.add(container.key);
        const dedupeKey = label.toLowerCase() + ":" + container.key;
        if (seen.has(dedupeKey)) {
          return [];
        }
        seen.add(dedupeKey);
        const sameOriginFrameControl = isSameOriginFrameElement(element);
        retainedCount++;
        return [{
          exactNativeButtonSelector: captureExactSelectors && retainedCount <= 12 && !sameOriginFrameControl ? selectExactButton(element) : undefined,
          actionType: "other",
          label,
          role: element.getAttribute("role") || undefined,
          selectorHint: selectorHintFor(element),
          tagName: element.tagName.toLowerCase(),
          semanticallyInteractive: element.matches(controlSelector + ",[role='link'],summary") ||
            element.hasAttribute("onclick") || element.hasAttribute("tabindex") && Number(element.getAttribute("tabindex")) >= 0,
          linkHref: element.localName === "a" && element.namespaceURI === "http://www.w3.org/1999/xhtml"
            ? (element.getAttribute("href")?.trim() && element.href) || "" : undefined,
          visible: true,
          consentContextEvidence: "local_surface",
          nearbyConsentText: localConsentContext(element),
          scopeText: (element.closest("p,li,[role=dialog],[role=alertdialog],dialog")?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 2_000),
          scopeKind: element.closest("p,li") ? "paragraph" : "dialog",
          adjacentText: element.nextSibling?.nodeType === Node.TEXT_NODE ? (element.nextSibling.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160) : undefined,
          frameUrl: sameOriginFrameControl ? element.ownerDocument.location?.href : undefined,
          inventoryContainerKey: sameOriginFrameControl ? "same_origin_frame:" + (element.ownerDocument.location?.href || "about:blank") : container.key,
          inventoryRootSource: rootSourceFor(element),
          inventorySource: sameOriginFrameControl ? "same_origin_frame" : container.source,
        }];
      }).slice(0, 12);
      return {
        controls,
        diagnostics: {
          candidateContainerCount: diagnosticContainers.size,
          candidateControlCount: candidates.length,
          candidateLabels: diagnosticLabels,
          rejectionReasons: Array.from(rejectedReasons),
        },
      };
    };
  })()`;

async function installConsentInventoryProbe(context: BrowserContext): Promise<void> {
  await context.addInitScript(CONSENT_INVENTORY_PROBE_SCRIPT);
}

function consentInventoryDiagnosticSources(
  inventorySources: Set<string>,
  rootSources: Set<string>,
): NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["inventorySources"] {
  const sources: NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["inventorySources"] = [];
  if (inventorySources.has("first_layer")) {
    sources.push("viewport");
  }
  if (inventorySources.has("full_document_cmp")) {
    sources.push("cmp_container");
  }
  if (inventorySources.has("full_document_consent_surface")) {
    sources.push("generic_consent_surface");
  }
  if (rootSources.has("shadow_root")) {
    sources.push("shadow_root");
  }
  if (inventorySources.has("same_origin_frame")) {
    sources.push("same_origin_frame");
  }
  if (inventorySources.has("accessibility_tree")) {
    sources.push("accessibility_tree");
  }
  return unique(sources) as typeof sources;
}

export function consentUiControlActionTypeFromClassification(
  classification: ReturnType<typeof classifyConsentControlLabel>,
): ConsentUiObservation["controls"][number]["actionType"] | null {
  switch (classification.intent) {
    case "accept":
      return "accept_all";
    case "reject":
      if (
        classification.variant === "reject_with_subscription" ||
        classification.variant === "reject_with_payment"
      ) {
        return "other";
      }
      return "reject_all";
    case "options":
      return classification.variant === "save_preferences" ? "save_preferences" : "manage_preferences";
    case "privacy_opt_out":
      return "do_not_sell_share";
    case "unknown":
      return null;
  }
}

function isPaidDeclineClassification(
  classification: ReturnType<typeof classifyConsentControlLabel>,
): boolean {
  return classification.intent === "reject" && isPaidDeclineVariant(classification.variant);
}

export function isDirectCmpSemanticControlClassificationEligible(
  classification: ReturnType<typeof classifyConsentControlLabel>,
): boolean {
  return classification.intent !== "unknown" && (
    classification.matchStrength !== "contextual" && classification.matchStrength !== "weak" ||
    classification.contextSatisfied === true
  );
}

function isPaidDeclineVariant(variant: string | null | undefined): boolean {
  return variant === "reject_with_subscription" || variant === "reject_with_payment";
}

export function buildConsentUiObservationFromEvidence(input: {
  controls: ConsentUiObservation["controls"];
  defaultToggleEvidence?: ConsentDefaultToggleEvidence;
  documentIdentity?: BrowserDocumentIdentity;
  documentUrl: string;
  fallbackBasis?: string[];
  inventoryDiagnostics?: ConsentUiObservation["inventoryDiagnostics"];
  scanStartedAtMs: number;
  text: string;
}): ConsentUiObservation {
  const { defaultToggleEvidence, documentIdentity, documentUrl, inventoryDiagnostics, scanStartedAtMs, text } = input;
  // Native AX observations carry their own exact document proof. A same-loader
  // history/hash URL transition can happen after AX capture and before the DOM
  // inventory finishes. Never relabel those controls as belonging to that URL.
  const documentBoundControls=input.controls.filter(control=>!control.domBinding ||
    control.domBinding.documentUrl===documentUrl && control.domBinding.documentIdentity.source===documentIdentity?.source &&
    control.domBinding.documentIdentity.token===documentIdentity?.token);
  const staleNativeControls=documentBoundControls.length!==input.controls.length;
  const controls=documentBoundControls.filter(isConsentControlInteractionEligible);
  const fallbackBasis=[...(input.fallbackBasis??[]),...(staleNativeControls?["inventory:native_ax_document_mismatch"]:[])];
  const canonicalSurfaceText = classifyConsentSurfaceText({ text });
  const visibleChoiceLabels = controls.filter((control) => control.visible !== false).map((control) => control.label);
  const acceptControlObserved = controls.some((control) => control.visible !== false && control.actionType === "accept_all");
  const rejectControlObserved = controls.some((control) => control.visible !== false && control.actionType === "reject_all");
  const managePreferencesControlObserved = controls.some((control) =>
    control.visible !== false && (control.actionType === "manage_preferences" || control.actionType === "save_preferences")
  );
  const controlBasis = controls.map((control) => `control:${control.actionType}:${control.label}`);
  const surfaceTextBasis = canonicalSurfaceText.matches.map((match) =>
    match.kind === "context"
      ? `canonical_consent_context:${match.locale}:${match.phrase}`
      : `canonical_consent_control:${match.locale}:${match.intent ?? "unknown"}:${match.phrase}`
  );
  const likelyPresent = canonicalSurfaceText.likelyPresent || controls.length > 0;
  const incomplete = fallbackBasis.some((basis) =>
    basis === "bounded_capture_timeout_or_failure" || basis === "inventory:probe_failed" || basis === "inventory:native_ax_document_mismatch"
  );
  return {
    observationId: "consent_ui_pre_consent",
    observedAtMs: elapsed(scanStartedAtMs),
    documentUrl,
    ...(documentIdentity ? { documentIdentity } : {}),
    captureStatus: incomplete ? "incomplete" : likelyPresent ? "observed" : "no_evidence",
    ...(staleNativeControls?{inventoryOutcome:"document_mismatch" as const}:{}),
    captureDiagnostics: {
      completedChannels: !staleNativeControls && inventoryDiagnostics?.inventorySources?.includes("accessibility_tree")
        ? ["accessibility_tree"]
        : [],
      timedOutChannels: incomplete ? ["dom_inventory"] : [],
      failedChannels: [...(fallbackBasis.includes("inventory:probe_failed") ? ["dom_inventory" as const] : []),...(staleNativeControls?["accessibility_tree" as const]:[])],
    },
    likelyPresent,
    basis: likelyPresent ? [
      ...fallbackBasis,
      ...canonicalSurfaceText.reasonCodes,
      ...surfaceTextBasis,
      ...controlBasis,
    ] : [...fallbackBasis, "insufficient_banner_keywords"],
    textExcerpt: text.slice(0, 2_000),
    // This probe inventories first-layer consent controls. A completed empty
    // inventory is still a first-layer observation; `unknown` is reserved for
    // timed-out or failed capture where absence cannot be established.
    layerInspected: incomplete ? "unknown" : "first_layer",
    visibleChoiceLabels,
    defaultToggleStatesObserved: defaultToggleEvidence?.defaultToggleStatesObserved ?? null,
    nonEssentialDefaultsOff: defaultToggleEvidence?.nonEssentialDefaultsOff ?? null,
    defaultTogglePurposeLabels: defaultToggleEvidence?.defaultTogglePurposeLabels ?? [],
    necessaryPreferenceSelectionObserved: defaultToggleEvidence?.necessaryPreferenceSelectionObserved ?? null,
    necessaryPreferenceLabels: defaultToggleEvidence?.necessaryPreferenceLabels ?? [],
    precheckedOptionalPurposeCount: defaultToggleEvidence?.precheckedOptionalPurposeCount ?? 0,
    precheckedOptionalPurposeLabels: defaultToggleEvidence?.precheckedOptionalPurposeLabels ?? [],
    acceptControlObserved,
    rejectControlObserved,
    managePreferencesControlObserved,
    controls,
    inventoryDiagnostics: staleNativeControls && inventoryDiagnostics ? {...inventoryDiagnostics,retainedControlCount:controls.length} : inventoryDiagnostics,
    evidenceRefs: [],
    confidence: controls.length > 0 ? 0.86 : likelyPresent ? canonicalSurfaceText.confidence : 0.5,
  };
}

export function shouldRecaptureConsentUiAfterTimeout(
  observation: ConsentUiObservation,
  options: { evidenceHint?: boolean; fastWait: boolean },
): boolean {
  if (options.fastWait && options.evidenceHint === false) {
    return false;
  }
  const timedOut =
    observation.basis.includes("bounded_capture_timeout_or_failure") ||
    observation.basis.includes("inventory:rapid_dom_timed_out") ||
    (observation.captureDiagnostics?.timedOutChannels.length ?? 0) > 0;
  return timedOut &&
    (
      !observation.likelyPresent ||
      observation.controls.length === 0 ||
      observation.visibleChoiceLabels.length === 0
    );
}

function shouldRecaptureConsentUiAfterScreenshot(
  observation: ConsentUiObservation,
  domText = "",
  options: {
    fastWait?: boolean;
    visualCaptureAvailable?: boolean;
  } = {},
): boolean {
  if (isTerminalVisualErrorShellText(domText)) {
    return false;
  }
  if (
    options.fastWait &&
    options.visualCaptureAvailable &&
    hasTextBackedConsentSurface(observation)
  ) {
    return false;
  }
  return (observation.likelyPresent && observation.controls.length === 0) ||
    shouldRecaptureConsentUiAfterTimeout(observation, { fastWait: options.fastWait === true });
}

function shouldRecaptureConsentUiAfterCmpRuntime(
  observation: ConsentUiObservation,
  domText: string,
  cmpRuntimeObservations: CmpRuntimeObservation[],
): boolean {
  if (cmpRuntimeObservations.length === 0 || hasSufficientFirstLayerConsentControls(observation)) {
    return false;
  }
  if (isTerminalVisualErrorShellText(domText || observation.textExcerpt || "")) {
    return false;
  }
  if (hasRetainedSettingsPreferencesControl(observation)) {
    return true;
  }
  if (hasStrongTextBackedFirstLayerConsentSurface(observation)) {
    return true;
  }
  if (hasHighConfidenceDirectCmpRuntimeEvidence(cmpRuntimeObservations)) {
    return true;
  }
  return observation.controls.length === 0 &&
    likelyFirstLayerConsentBannerHintText(domText || observation.textExcerpt || "");
}

function shouldRecaptureConsentUiAfterSupplementalScreenshot(
  observation: ConsentUiObservation,
  cmpRuntimeObservations: CmpRuntimeObservation[],
): boolean {
  if (hasHighConfidenceDirectCmpRuntimeEvidence(cmpRuntimeObservations)) {
    return true;
  }
  if (hasSufficientFirstLayerConsentControls(observation)) {
    return false;
  }
  return hasTextBackedConsentSurface(observation) ||
    likelyFirstLayerConsentBannerHintText(observation.textExcerpt ?? "");
}

function hasHighConfidenceDirectCmpRuntimeEvidence(
  cmpRuntimeObservations: CmpRuntimeObservation[],
): boolean {
  return cmpRuntimeObservations.some((observation) =>
    observation.confidence >= 0.9 &&
    observation.directVsInferred === "direct" &&
    observation.signals.some((signal) =>
      signal.confidence >= 0.85 &&
      (
        signal.signalType === "script_url" ||
        signal.signalType === "global" ||
        signal.signalType === "dom_selector" ||
        signal.signalType === "network_request"
      )
    )
  );
}

function shouldRecaptureTextBackedConsentUiAfterSettle(
  observation: ConsentUiObservation,
  domText = "",
): boolean {
  if (observation.controls.length > 0 || observation.visibleChoiceLabels.length > 0) {
    return false;
  }
  if (isTerminalVisualErrorShellText(domText || observation.textExcerpt || "")) {
    return false;
  }
  return hasTextBackedConsentSurface(observation) ||
    likelyLateFirstLayerConsentSurfaceText(domText);
}

function likelyLateFirstLayerConsentSurfaceText(text: string): boolean {
  const normalized = text.replace(/\s+/g, " ").trim().toLowerCase();
  if (!normalized || normalized.length > 12_000) {
    return false;
  }
  const hasConsentSubject =
    /\b(?:cookie|cookies|cookie-einstellungen|consent|analytics preferences|privacy settings|privacy preferences|privacy choices)\b/i.test(normalized) ||
    containsCanonicalPhrase(normalized, CANONICAL_CONSENT_CONTEXT_HINTS);
  const hasChoiceLanguage =
    /\b(?:accept|agree|allow|reject|decline|deny|refuse|setting|settings|preferences|choices|choose|options|necessary|essential|akzeptieren|ablehnen|zustimmen|einstellungen|accepter|refuser|param[eè]tres|g[eé]rer)\b/i.test(normalized) ||
    containsCanonicalPhrase(normalized, CANONICAL_CONSENT_INVENTORY_LABELS);
  return hasConsentSubject && hasChoiceLanguage;
}

function hasActionableConsentChoiceControl(observation: ConsentUiObservation): boolean {
  return observation.controls.some((control) =>
    control.actionType === "accept_all" || control.actionType === "reject_all"
  );
}

function hasSufficientFirstLayerConsentControls(observation: ConsentUiObservation): boolean {
  const hasAccept = observation.controls.some((control) => control.visible !== false && control.actionType === "accept_all");
  const hasReject = observation.controls.some((control) => control.visible !== false && control.actionType === "reject_all");
  const hasManage = observation.controls.some((control) =>
    control.visible !== false && (control.actionType === "manage_preferences" || control.actionType === "save_preferences")
  );
  return hasReject && (hasAccept || hasManage);
}

export function shouldConfirmSparsePageCandidate(input: {
  bodyText: string;
  hasSufficientFirstLayerControls: boolean;
}): boolean {
  const normalizedText = input.bodyText.replace(/\s+/g, " ").trim();
  const explicitLoadingState =
    /^(?:loading(?:\.{0,3})?|please wait|establishing (?:a )?secure connection(?:\.{0,3})?|initializing(?:\.{0,3})?)$/i
      .test(normalizedText);
  if (explicitLoadingState) {
    return true;
  }
  return normalizedText.length <= 60 && !input.hasSufficientFirstLayerControls;
}

function hasRetainedSettingsPreferencesControl(observation: ConsentUiObservation): boolean {
  return observation.controls.some((control) => control.actionType === "manage_preferences");
}

function hasStrongTextBackedFirstLayerConsentSurface(observation: ConsentUiObservation): boolean {
  return hasTextBackedConsentSurface(observation) &&
    likelyFirstLayerConsentBannerHintText(observation.textExcerpt ?? "");
}

function hasTextBackedConsentSurface(observation: ConsentUiObservation): boolean {
  if (!observation.likelyPresent || observation.controls.length > 0) {
    return false;
  }
  const keywordBasisCount = observation.basis.filter((basis) => basis.startsWith("keyword:")).length;
  const canonicalContextObserved = observation.basis.some((basis) => basis.startsWith("canonical_consent_context:"));
  const canonicalControlIntentCount = new Set(
    observation.basis
      .filter((basis) => basis.startsWith("canonical_consent_control:"))
      .map((basis) => basis.split(":")[2])
      .filter(Boolean),
  ).size;
  return (
    keywordBasisCount >= 2 ||
    canonicalContextObserved && canonicalControlIntentCount >= 2
  ) && (observation.textExcerpt ?? "").trim().length >= 80;
}

function likelyFirstLayerConsentBannerHintText(text: string): boolean {
  const normalized = text.replace(/\s+/g, " ").trim().toLowerCase();
  if (!normalized || normalized.length > 12_000) {
    return false;
  }
  const hasConsentSubject =
    /\b(?:cookie|cookies|cookie-einstellungen|consent|analytics preferences|privacy settings|privacy preferences|privacy choices)\b/i.test(normalized) ||
    containsCanonicalPhrase(normalized, CANONICAL_CONSENT_CONTEXT_HINTS);
  const hasChoiceLanguage =
    /\b(?:accept|agree|allow|reject|decline|deny|refuse|setting|settings|preferences|choices|choose|manage|options|necessary|essential|akzeptieren|ablehnen|zustimmen|einstellungen|accepter|refuser|param[eè]tres|g[eé]rer)\b/i.test(normalized) ||
    containsCanonicalPhrase(normalized, CANONICAL_CONSENT_INVENTORY_LABELS);
  const hasBannerUseLanguage =
    /\bwe use (?:cookies|similar technologies)\b/i.test(normalized) ||
    /\buse cookies\b/i.test(normalized) ||
    /\byour cookie(?:s)?\b/i.test(normalized) ||
    /\banalytics preferences\b/i.test(normalized) ||
    /\bcookie preferences\b/i.test(normalized) ||
    /\bconsent setting\b/i.test(normalized) ||
    /\bprivacy settings\b/i.test(normalized) ||
    /\bprivacy preferences\b/i.test(normalized);
  return hasConsentSubject && (hasChoiceLanguage || hasBannerUseLanguage);
}

function containsCanonicalPhrase(normalizedText: string, phrases: readonly string[]): boolean {
  return phrases.some((phrase) => normalizedText.includes(phrase));
}

function isTerminalVisualErrorShellText(text: string): boolean {
  const normalized = text.replace(/\s+/g, " ").trim().toLowerCase();
  if (!normalized || normalized.length > 500) {
    return false;
  }
  return /^(?:unknown error|access denied|access to this site has been denied|forbidden|internal server error|service unavailable|request blocked)$/i.test(normalized) ||
    /\b(?:access denied|access to this site has been denied|request blocked|bot protection|forbidden|http 403|403 forbidden)\b/i.test(normalized);
}

function isStrongerConsentUiObservation(
  candidate: ConsentUiObservation,
  current: ConsentUiObservation,
): boolean {
  if (candidate.basis.some((basis) =>
    (basis.startsWith("inventory:full_document_") || basis === "inventory:open_shadow_root_controls") &&
    !current.basis.includes(basis)
  )) {
    return true;
  }
  if (candidate.controls.length > current.controls.length) {
    return true;
  }
  if (candidate.visibleChoiceLabels.length > current.visibleChoiceLabels.length) {
    return true;
  }
  if (!current.rejectControlObserved && candidate.rejectControlObserved) {
    return true;
  }
  if (!current.acceptControlObserved && candidate.acceptControlObserved) {
    return true;
  }
  if (!current.managePreferencesControlObserved && candidate.managePreferencesControlObserved) {
    return true;
  }
  if (current.defaultToggleStatesObserved !== true && candidate.defaultToggleStatesObserved === true) {
    return true;
  }
  if (
    current.necessaryPreferenceSelectionObserved !== true &&
    candidate.necessaryPreferenceSelectionObserved === true
  ) {
    return true;
  }
  return !current.likelyPresent && candidate.likelyPresent;
}

export function mergeConsentUiObservations(
  current: ConsentUiObservation,
  candidate: ConsentUiObservation,
  basis: string,
): ConsentUiObservation {
  const currentDocumentToken = current.documentIdentity?.token;
  const candidateDocumentToken = candidate.documentIdentity?.token;
  // Native AX controls already bind an exact URL and loader. An incomplete
  // inventory cannot borrow those controls or inherit the earlier binding.
  const nativeMergeUnbound = (!currentDocumentToken || !candidateDocumentToken || !current.documentUrl || !candidate.documentUrl) &&
    (current.controls.some(control => control.domBinding) || candidate.controls.some(control => control.domBinding));
  if (
    nativeMergeUnbound ||
    (currentDocumentToken && candidateDocumentToken &&
      (currentDocumentToken !== candidateDocumentToken || current.documentIdentity?.source !== candidate.documentIdentity?.source)) ||
    (current.documentUrl && candidate.documentUrl && current.documentUrl !== candidate.documentUrl)
  ) {
    const latestDocumentObservation = candidate.observedAtMs >= current.observedAtMs
      ? candidate
      : current;
    const latestUnbound = nativeMergeUnbound && (!latestDocumentObservation.documentIdentity?.token || !latestDocumentObservation.documentUrl);
    return {
      ...latestDocumentObservation,
      ...(latestUnbound && latestDocumentObservation.inventoryOutcome !== "no_go"
        ? { captureStatus: "incomplete", inventoryOutcome: "document_mismatch", layerInspected: "unknown" } : {}),
      basis: unique([
        ...latestDocumentObservation.basis,
        latestUnbound ? "inventory:native_ax_document_mismatch" : "document_identity_transition_discarded_other_document_evidence",
      ]),
    };
  }
  const controls = uniqueConsentObservationControls([
    ...current.controls,
    ...candidate.controls,
  ]);
  const visibleChoiceLabels = unique([
    ...current.visibleChoiceLabels,
    ...candidate.visibleChoiceLabels,
    ...controls.map((control) => control.label),
  ]).slice(0, 24);
  const completedChannels = unique([
    ...(current.captureDiagnostics?.completedChannels ?? []),
    ...(candidate.captureDiagnostics?.completedChannels ?? []),
  ]) as NonNullable<ConsentUiObservation["captureDiagnostics"]>["completedChannels"];
  const timedOutChannels = unique([
    ...(current.captureDiagnostics?.timedOutChannels ?? []),
    ...(candidate.captureDiagnostics?.timedOutChannels ?? []),
  ]) as NonNullable<ConsentUiObservation["captureDiagnostics"]>["timedOutChannels"];
  const failedChannels = unique([
    ...(current.captureDiagnostics?.failedChannels ?? []),
    ...(candidate.captureDiagnostics?.failedChannels ?? []),
  ]) as NonNullable<ConsentUiObservation["captureDiagnostics"]>["failedChannels"];
  const completedTypedInventoryRetained = completedChannels.some((channel) =>
    channel === "dom_inventory" || channel === "accessibility_tree"
  ) || current.inventoryOutcome === "complete_empty" ||
    current.inventoryOutcome === "complete_with_controls" ||
    candidate.inventoryOutcome === "complete_empty" ||
    candidate.inventoryOutcome === "complete_with_controls";
  const activeTimedOutChannels = timedOutChannels.filter((channel) => !completedChannels.includes(channel));
  const activeFailedChannels = failedChannels.filter((channel) => !completedChannels.includes(channel));
  const inventoryDiagnostics = mergeConsentInventoryDiagnostics(
    current.inventoryDiagnostics,
    candidate.inventoryDiagnostics,
    controls.length,
  );
  const blockingFrameInaccessible =
    (current.inventoryOutcome === "frame_inaccessible" || candidate.inventoryOutcome === "frame_inaccessible") &&
    (inventoryDiagnostics.blockingInaccessibleFrameCount ?? 0) > 0;
  const latestObservation = candidate.observedAtMs >= current.observedAtMs ? candidate : current;
  const latestIncomplete = ["partial", "timed_out", "document_mismatch", "geometry_unavailable"].includes(latestObservation.inventoryOutcome ?? "");
  const inventoryOutcome: ConsentUiObservation["inventoryOutcome"] =
    latestIncomplete
      ? latestObservation.inventoryOutcome
      : activeTimedOutChannels.length > 0
      ? "timed_out"
      : activeFailedChannels.length > 0
        ? "partial"
        : blockingFrameInaccessible
          ? "frame_inaccessible"
          : completedTypedInventoryRetained
            ? controls.length > 0
              ? "complete_with_controls"
              : (candidate.documentReadyState ?? current.documentReadyState) === "loading"
                ? "partial" : "complete_empty"
            : candidate.inventoryOutcome ?? current.inventoryOutcome;
  return {
    ...candidate,
    observedAtMs: Math.max(current.observedAtMs, candidate.observedAtMs),
    documentReadyState: candidate.documentReadyState ?? current.documentReadyState,
    boundedSameSessionRecoveryOutcome:
      candidate.boundedSameSessionRecoveryOutcome ?? current.boundedSameSessionRecoveryOutcome,
    inventoryOutcome,
    captureStatus: current.captureStatus === "observed" || candidate.captureStatus === "observed"
      ? "observed"
      : completedTypedInventoryRetained &&
          (current.captureStatus === "no_evidence" || candidate.captureStatus === "no_evidence")
        ? "no_evidence"
      : current.captureStatus === "incomplete" || candidate.captureStatus === "incomplete"
        ? "incomplete"
        : candidate.captureStatus ?? current.captureStatus,
    captureDiagnostics: {
      completedChannels,
      timedOutChannels: activeTimedOutChannels,
      failedChannels: activeFailedChannels,
    },
    acceptControlObserved: current.acceptControlObserved || candidate.acceptControlObserved ||
      controls.some((control) => control.visible !== false && control.actionType === "accept_all"),
    basis: unique([
      ...current.basis,
      ...candidate.basis,
      basis,
    ]),
    controls,
    defaultTogglePurposeLabels: unique([
      ...(current.defaultTogglePurposeLabels ?? []),
      ...(candidate.defaultTogglePurposeLabels ?? []),
    ]).slice(0, 12),
    defaultToggleStatesObserved: candidate.defaultToggleStatesObserved ?? current.defaultToggleStatesObserved ?? null,
    confidence: Math.max(current.confidence, candidate.confidence),
    evidenceRefs: uniqueEvidenceRefs([
      ...current.evidenceRefs,
      ...candidate.evidenceRefs,
    ]),
    inventoryDiagnostics,
    layerInspected:
      current.layerInspected === "first_layer" || candidate.layerInspected === "first_layer"
        ? "first_layer"
        : candidate.layerInspected,
    likelyPresent: current.likelyPresent || candidate.likelyPresent || controls.length > 0,
    nonEssentialDefaultsOff: candidate.nonEssentialDefaultsOff ?? current.nonEssentialDefaultsOff ?? null,
    necessaryPreferenceLabels: unique([
      ...(current.necessaryPreferenceLabels ?? []),
      ...(candidate.necessaryPreferenceLabels ?? []),
    ]).slice(0, 8),
    necessaryPreferenceSelectionObserved:
      candidate.necessaryPreferenceSelectionObserved ??
      current.necessaryPreferenceSelectionObserved ??
      null,
    managePreferencesControlObserved: current.managePreferencesControlObserved || candidate.managePreferencesControlObserved ||
      controls.some((control) => control.actionType === "manage_preferences" || control.actionType === "save_preferences"),
    precheckedOptionalPurposeCount: unique([
      ...(current.precheckedOptionalPurposeLabels ?? []),
      ...(candidate.precheckedOptionalPurposeLabels ?? []),
    ]).length,
    precheckedOptionalPurposeLabels: unique([
      ...(current.precheckedOptionalPurposeLabels ?? []),
      ...(candidate.precheckedOptionalPurposeLabels ?? []),
    ]).slice(0, 10),
    rejectControlObserved: current.rejectControlObserved || candidate.rejectControlObserved ||
      controls.some((control) => control.visible !== false && control.actionType === "reject_all"),
    visibleChoiceLabels,
  };
}

function mergeConsentInventoryDiagnostics(
  current: ConsentUiObservation["inventoryDiagnostics"],
  candidate: ConsentUiObservation["inventoryDiagnostics"],
  retainedControlCount: number,
): NonNullable<ConsentUiObservation["inventoryDiagnostics"]> {
  const candidateCompletedFrameInventory =
    (candidate?.timingMarkers ?? []).some((marker) =>
      marker.includes("child_frames_completed") || marker === "bounded_same_session_frame_inventory_completed"
    );
  const currentBlockingFrameCount = current?.blockingInaccessibleFrameCount ?? 0;
  const candidateBlockingFrameCount = candidate?.blockingInaccessibleFrameCount ?? 0;
  const blockingFrameRecovered =
    candidateCompletedFrameInventory &&
    currentBlockingFrameCount > 0 &&
    candidateBlockingFrameCount === 0;
  return {
    candidateContainerCount: Math.max(
      current?.candidateContainerCount ?? 0,
      candidate?.candidateContainerCount ?? 0,
    ),
    candidateControlCount: Math.max(
      current?.candidateControlCount ?? 0,
      candidate?.candidateControlCount ?? 0,
    ),
    retainedControlCount,
    inspectedFrameCount: Math.max(
      current?.inspectedFrameCount ?? 0,
      candidate?.inspectedFrameCount ?? 0,
    ),
    inaccessibleFrameCount: Math.max(
      current?.inaccessibleFrameCount ?? 0,
      candidate?.inaccessibleFrameCount ?? 0,
    ),
    // This count describes the active final inventory, not the maximum ever
    // seen. A later completed same-session frame pass can clear a transient
    // inaccessible frame while the timing marker below preserves the history.
    blockingInaccessibleFrameCount: candidateCompletedFrameInventory
      ? candidateBlockingFrameCount
      : Math.max(currentBlockingFrameCount, candidateBlockingFrameCount),
    nonBlockingInaccessibleFrameCount: Math.max(
      current?.nonBlockingInaccessibleFrameCount ?? 0,
      candidate?.nonBlockingInaccessibleFrameCount ?? 0,
    ),
    nonBlockingInaccessibleFrameReasonCodes: unique([
      ...(current?.nonBlockingInaccessibleFrameReasonCodes ?? []),
      ...(candidate?.nonBlockingInaccessibleFrameReasonCodes ?? []),
    ]) as NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["nonBlockingInaccessibleFrameReasonCodes"],
    inventorySources: unique([
      ...(current?.inventorySources ?? []),
      ...(candidate?.inventorySources ?? []),
    ]) as NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["inventorySources"],
    candidateLabels: unique([
      ...(current?.candidateLabels ?? []),
      ...(candidate?.candidateLabels ?? []),
    ]).slice(0, 24),
    rejectionReasons: unique([
      ...(current?.rejectionReasons ?? []),
      ...(candidate?.rejectionReasons ?? []),
    ]) as NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["rejectionReasons"],
    timingMarkers: unique([
      ...(current?.timingMarkers ?? []),
      ...(candidate?.timingMarkers ?? []),
      ...(blockingFrameRecovered ? ["blocking_inaccessible_frame_recovered"] : []),
    ]),
  };
}

function uniqueConsentObservationControls(
  controls: ConsentUiObservation["controls"],
): ConsentUiObservation["controls"] {
  const seen = new Set<string>();
  const uniqueControls: ConsentUiObservation["controls"] = [];
  for (const control of controls) {
    const key = [
      control.actionType,
      control.label.trim().toLowerCase(),
    ].join("|");
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    uniqueControls.push(control);
  }
  return uniqueControls.slice(0, 24);
}

function annotateConsentUiObservation(
  observation: ConsentUiObservation,
  basis: string,
): ConsentUiObservation {
  return {
    ...observation,
    basis: unique([
      ...observation.basis,
      basis,
    ]),
  };
}

function annotateConsentInventoryTimingMarkers(
  observation: ConsentUiObservation,
  markers: string[],
): ConsentUiObservation {
  const currentDiagnostics = observation.inventoryDiagnostics;
  return {
    ...observation,
    inventoryDiagnostics: {
      candidateContainerCount: currentDiagnostics?.candidateContainerCount ?? 0,
      candidateControlCount: currentDiagnostics?.candidateControlCount ?? 0,
      retainedControlCount: currentDiagnostics?.retainedControlCount ?? observation.controls.length,
      inventorySources: currentDiagnostics?.inventorySources ?? [],
      candidateLabels: currentDiagnostics?.candidateLabels ?? [],
      rejectionReasons: currentDiagnostics?.rejectionReasons ?? [],
      timingMarkers: unique([
        ...(currentDiagnostics?.timingMarkers ?? []),
        ...markers,
      ]),
    },
  };
}

function uniqueRejectionReasons(
  values: Iterable<NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["rejectionReasons"][number]>,
): NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["rejectionReasons"] {
  return unique([...values]) as NonNullable<ConsentUiObservation["inventoryDiagnostics"]>["rejectionReasons"];
}

export async function captureCollectionSurfaceInventory(
  page: Page,
  scanStartedAtMs: number,
  pageUrl: string,
): Promise<CollectionSurfaceInventory> {
  const snapshot = await captureConsolidatedPageEvidenceSnapshot(page, false, false);
  return buildCollectionSurfaceInventory({
    ...snapshot.collectionCapture,
    pageUrl: snapshot.collectionCapture.pageUrl || pageUrl,
  }, scanStartedAtMs);
}

async function captureTransportSecurityObservation(input: {
  activeHttpResponses: ReadonlyMap<string, { requestId: string; kind: string; documentUrl?: string } | null>;
  artifactWriter: ArtifactWriter;
  collectionSurfaceObservations: CollectionSurfaceObservation[];
  failedHttpRequests: Array<{ url: string; resourceType?: string; failureText?: string; pageUrl?: string }>;
  mixedContentConsoleMessages: string[];
  networkEvents: NetworkEvent[];
  networkProbes: TransportNetworkProbes;
  normalizedUrl: string;
  page: Page;
  requestedUrl: string;
  scanStartedAtMs: number;
}): Promise<{ observation: TransportSecurityObservation; artifactRef?: ArtifactRef }> {
  const pageUrl = safePageUrl(input.page, input.normalizedUrl);
  const pageFormCapture = await captureFormTransportObservations(input.page, pageUrl)
    .catch(() => ({ forms: [], complete: false, activeLoads: [] }));
  const collectionSurfaceForms = input.collectionSurfaceObservations.map((surface, index) =>
    formTransportFromCollectionSurface(surface, index, pageUrl)
  );
  const combinedFormTransports = dedupeFormTransports([...pageFormCapture.forms, ...collectionSurfaceForms]);
  const formTransports = combinedFormTransports.slice(0, 40);
  const loadedHttpSubresources = input.networkEvents
    .filter((event) => isMixedContentNetworkEvent(event))
    .map((event) => ({
      disposition: "loaded" as const,
      evidenceSource: "network_request" as const,
      hostname: event.hostname,
      pageUrl: sanitizeTransportUrl(event.documentUrl ?? event.topLevelUrl ?? pageUrl),
      resourceType: event.resourceType,
      url: sanitizeTransportUrl(event.requestUrl),
    }));
  const blockedHttpSubresources = [
    ...input.failedHttpRequests
      .filter((request) =>
        schemeOf(request.url) === "http" &&
        schemeOf(request.pageUrl ?? pageUrl) === "https" &&
        /mixed|blocked|insecure|not allowed|upgrade/i.test(request.failureText ?? "")
      )
      .map((request) => ({
        disposition: "blocked" as const,
        evidenceSource: "request_failed" as const,
        hostname: getHostname(request.url) ?? undefined,
        pageUrl: sanitizeTransportUrl(request.pageUrl ?? pageUrl),
        resourceType: request.resourceType,
        url: sanitizeTransportUrl(request.url),
      })),
    ...input.mixedContentConsoleMessages.flatMap((message) => {
      const url = extractMixedContentHttpUrl(message);
      return url
        ? [{
          disposition: "blocked" as const,
          evidenceSource: "console" as const,
          hostname: getHostname(url) ?? undefined,
          pageUrl: sanitizeTransportUrl(pageUrl),
          resourceType: "unknown",
          url: sanitizeTransportUrl(url),
        }]
        : [];
    }),
  ];
  const mixedContent = consolidateMixedContentSubresources(loadedHttpSubresources, blockedHttpSubresources);
  const { httpProbe, tlsProbe, tlsCertificateObservations } = input.networkProbes;
  const observation: TransportSecurityObservation = {
    observationId: "transport_security_pre_consent",
    observedAtMs: elapsed(input.scanStartedAtMs),
    sourceScanner: SOURCE_SCANNER,
    scenario: SCENARIO,
    requestedUrl: sanitizeTransportUrl(input.requestedUrl),
    normalizedUrl: sanitizeTransportUrl(input.normalizedUrl),
    requestedScheme: schemeOf(input.requestedUrl),
    finalUrl: sanitizeTransportUrl(pageUrl),
    finalScheme: schemeOf(pageUrl),
    sampledPageUrls: unique([input.normalizedUrl, pageUrl].map((url) => sanitizeTransportUrl(url))).slice(0, 20),
    pageHttpsObserved: schemeOf(pageUrl) === "https",
    httpProbe,
    tlsProbe,
    tlsCertificateObservations,
    mixedContent: { ...mixedContent, activeFormResources: pageFormCapture.activeLoads.flatMap(load => {
      const response = input.activeHttpResponses.get(load.url);
      return response?.kind === load.kind && response.documentUrl === pageUrl ? [{ resourceUrl: sanitizeTransportUrl(load.url), kind: load.kind,
        requestId: response.requestId, documentUrl: sanitizeTransportUrl(pageUrl) }] : [];
    }) },
    formTransports,
    summary: {
      formInventoryState: pageFormCapture.complete && combinedFormTransports.length <= 40 ? "complete" : "limited",
      scannedPagesUseHttps: schemeOf(pageUrl) === "https",
      validTlsCertificate: tlsProbe.validCertificate,
      httpRedirectsToHttps: httpProbe.redirectedToHttps,
      httpProbeOutcome: httpProbe.outcome,
      mixedContentObserved: mixedContent.observedCount > 0,
      insecureFormTransportObserved: formTransports.some((form) => form.insecureTransportObserved),
    },
    evidenceRefs: [{ refId: "ref_transport_security", artifactId: "transport_security_observation" }],
    confidence: 0.94,
    directVsInferred: "direct",
  };
  const path = await input.artifactWriter.writeJsonArtifact("TransportSecurityObservation.json", observation);
  return {
    observation,
    artifactRef: {
      artifactId: "transport_security_observation",
      artifactType: "json",
      path,
      createdAt: new Date().toISOString(),
      observedAtMs: observation.observedAtMs,
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      relatedEventIds: [],
      sensitivity: "redacted",
      redactionStatus: "redacted",
      label: "Transport security observation",
    },
  };
}

type TransportNetworkProbes = {
  durationMs: number;
  httpProbe: TransportSecurityObservation["httpProbe"];
  tlsProbe: TransportSecurityObservation["tlsProbe"];
  tlsCertificateObservations: TransportSecurityObservation["tlsCertificateObservations"];
};

function availableTransportSecurityObservation(input: {
  networkProbes: TransportNetworkProbes;
  normalizedUrl: string;
  pageUrl: string;
  requestedUrl: string;
  scanStartedAtMs: number;
}): TransportSecurityObservation {
  const pageScheme = schemeOf(input.pageUrl);
  return {
    observationId: "transport_security_pre_consent",
    observedAtMs: elapsed(input.scanStartedAtMs),
    sourceScanner: SOURCE_SCANNER,
    scenario: SCENARIO,
    requestedUrl: sanitizeTransportUrl(input.requestedUrl),
    normalizedUrl: sanitizeTransportUrl(input.normalizedUrl),
    requestedScheme: schemeOf(input.requestedUrl),
    finalUrl: sanitizeTransportUrl(input.pageUrl),
    finalScheme: pageScheme,
    sampledPageUrls: unique([input.normalizedUrl, input.pageUrl].map((url) => sanitizeTransportUrl(url))).slice(0, 20),
    pageHttpsObserved: pageScheme === "https",
    httpProbe: input.networkProbes.httpProbe,
    tlsProbe: input.networkProbes.tlsProbe,
    tlsCertificateObservations: input.networkProbes.tlsCertificateObservations,
    mixedContent: {
      loadedHttpSubresources: [],
      blockedHttpSubresources: [],
      observedCount: 0,
    },
    formTransports: [],
    summary: {
      scannedPagesUseHttps: pageScheme === "https",
      validTlsCertificate: input.networkProbes.tlsProbe.validCertificate,
      httpRedirectsToHttps: input.networkProbes.httpProbe.redirectedToHttps,
      httpProbeOutcome: input.networkProbes.httpProbe.outcome,
      mixedContentObserved: false,
      insecureFormTransportObserved: false,
    },
    evidenceRefs: [],
    confidence: 0.9,
    directVsInferred: "direct",
  };
}

async function startTransportNetworkProbes(
  normalizedUrl: string,
  signal?: AbortSignal,
  deadlineAtMs = Date.now() + 10_000,
): Promise<TransportNetworkProbes> {
  const startedAtMs = Date.now();
  throwIfAborted(signal);
  const [httpProbe, tlsProbe] = await Promise.all([
    probeHttpRedirect(normalizedUrl, signal, deadlineAtMs),
    probeStrictTls(normalizedUrl, signal, deadlineAtMs),
  ]);
  const tlsRedirectProbe = httpProbe.finalUrl && httpProbe.finalScheme === "https" && httpProbe.finalUrl !== tlsProbe.inputUrl
    ? await probeStrictTls(httpProbe.finalUrl, signal, deadlineAtMs)
    : null;
  return {
    durationMs: Date.now() - startedAtMs,
    httpProbe,
    tlsProbe,
    tlsCertificateObservations: certificateObservationsFromTlsProbes(
      [tlsProbe, ...(tlsRedirectProbe ? [tlsRedirectProbe] : [])],
    ),
  };
}

function emptyTransportSecurityObservation(input: {
  normalizedUrl: string;
  reason: string;
  requestedUrl: string;
  scanStartedAtMs: number;
}): TransportSecurityObservation {
  return {
    observationId: "transport_security_pre_consent",
    observedAtMs: elapsed(input.scanStartedAtMs),
    sourceScanner: SOURCE_SCANNER,
    scenario: SCENARIO,
    requestedUrl: sanitizeTransportUrl(input.requestedUrl),
    normalizedUrl: sanitizeTransportUrl(input.normalizedUrl),
    requestedScheme: schemeOf(input.requestedUrl),
    finalScheme: "unknown",
    sampledPageUrls: [],
    pageHttpsObserved: false,
    httpProbe: {
      attempted: false,
      errorCategory: "unknown",
      errorMessage: input.reason,
      outcome: "probe_failed",
      redirectChain: [],
    },
    tlsProbe: {
      attempted: false,
      errorCategory: "unknown",
      errorMessage: input.reason,
    },
    tlsCertificateObservations: [],
    mixedContent: {
      loadedHttpSubresources: [],
      blockedHttpSubresources: [],
      observedCount: 0,
    },
    formTransports: [],
    summary: {
      httpProbeOutcome: "probe_failed",
      mixedContentObserved: false,
      insecureFormTransportObserved: false,
    },
    evidenceRefs: [],
    confidence: 0.4,
    directVsInferred: "direct",
  };
}

async function probeHttpRedirect(
  normalizedUrl: string,
  signal?: AbortSignal,
  deadlineAtMs = Date.now() + 10_000,
): Promise<TransportSecurityObservation["httpProbe"]> {
  const inputUrl = originProbeUrl(normalizedUrl, "http");
  if (!inputUrl) {
    return {
      attempted: false,
      errorCategory: "unsupported_url",
      outcome: "probe_failed",
      redirectChain: [],
    };
  }

  const redirectChain = [inputUrl];
  let currentUrl = inputUrl;
  try {
    for (let index = 0; index < 8; index += 1) {
      throwIfAborted(signal);
      const remainingMs = deadlineAtMs - Date.now();
      if (remainingMs <= 0) throw new Error("HTTP redirect probe module deadline reached");
      const response = await fetchWithTimeout(currentUrl, Math.min(8_000, remainingMs), signal);
      const location = response.headers.get("location");
      const isRedirect = response.status >= 300 && response.status < 400 && Boolean(location);
      if (!isRedirect || !location) {
        const finalScheme = schemeOf(currentUrl);
        const redirectedToHttps = redirectChain.some((url) => schemeOf(url) === "https") && redirectChain.length > 1;
        return {
          attempted: true,
          inputUrl: sanitizeTransportUrl(inputUrl),
          status: response.status,
          finalUrl: sanitizeTransportUrl(currentUrl),
          finalScheme,
          redirectChain: redirectChain.map((url) => sanitizeTransportUrl(url)).slice(0, 12),
          redirectedToHttps,
          outcome: classifyTransportHttpProbeOutcome({
            attempted: true,
            finalScheme,
            redirectedToHttps,
            status: response.status,
          }),
        };
      }

      const nextUrl = new URL(location, currentUrl).toString();
      redirectChain.push(nextUrl);
      currentUrl = nextUrl;
    }

    return {
      attempted: true,
      inputUrl: sanitizeTransportUrl(inputUrl),
      finalUrl: sanitizeTransportUrl(currentUrl),
      finalScheme: schemeOf(currentUrl),
      redirectChain: redirectChain.map((url) => sanitizeTransportUrl(url)).slice(0, 12),
      redirectedToHttps: redirectChain.some((url) => schemeOf(url) === "https") && redirectChain.length > 1,
      errorCategory: "http_error",
      errorMessage: "redirect_chain_limit_reached",
      outcome: "probe_failed",
    };
  } catch (error) {
    return {
      attempted: true,
      inputUrl: sanitizeTransportUrl(inputUrl),
      errorCategory: classifyTransportProbeError(error),
      errorMessage: boundedProbeError(error),
      finalUrl: sanitizeTransportUrl(currentUrl),
      finalScheme: schemeOf(currentUrl),
      outcome: "probe_failed",
      redirectChain: redirectChain.map((url) => sanitizeTransportUrl(url)).slice(0, 12),
    };
  }
}

export async function probeStrictTls(
  normalizedUrl: string,
  signal?: AbortSignal,
  deadlineAtMs = Date.now() + 5_000,
  env: Record<string, string | undefined> = process.env,
): Promise<TransportSecurityObservation["tlsProbe"]> {
  const inputUrl = originProbeUrl(normalizedUrl, "https");
  if (!inputUrl) {
    return { attempted: false, errorCategory: "unsupported_url" };
  }
  const parsed = new URL(inputUrl);

  return new Promise((resolve) => {
    let settled = false;
    const connectionController = new AbortController();
    let abortListener: (() => void) | undefined;
    const settle = (result: TransportSecurityObservation["tlsProbe"]) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      if (abortListener) signal?.removeEventListener("abort", abortListener);
      resolve(result);
    };
    let socket: ReturnType<typeof tlsConnect> | undefined;
    const onSecureConnect = () => {
      if (!socket) return;
      const certificate = readPeerCertificate(socket);
      settle({
        attempted: true,
        inputUrl: sanitizeTransportUrl(inputUrl),
        finalUrl: sanitizeTransportUrl(inputUrl),
        validCertificate: socket.authorized,
        ...certificate,
        ...(socket.authorized
          ? {}
          : {
            errorCategory: "tls_or_certificate_failure" as const,
            errorMessage: socket.authorizationError ? String(socket.authorizationError).slice(0, 240) : "certificate_not_authorized",
          }),
      });
      socket.end();
    };
    const startConnection = async () => {
      const servername = isIP(parsed.hostname) ? undefined : parsed.hostname;
      const proxySocket = await connectTlsThroughConfiguredProxy({
        hostname: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 443,
        ...(servername ? { servername } : {}),
      }, connectionController.signal, env);
      if (proxySocket) {
        socket = proxySocket;
        onSecureConnect();
        return;
      }
      socket = tlsConnect({
        host: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 443,
        // Complete the handshake so the presented certificate can be retained even
        // when Node reports an authorization failure. `socket.authorized` remains
        // the authoritative strict-verification result below.
        rejectUnauthorized: false,
        ...(servername ? { servername } : {}),
      }, onSecureConnect);
      socket.on("error", onSocketError);
    };
    const onSocketError = (error: unknown) => {
      const errorCategory = classifyTransportProbeError(error);
      const certificate = socket ? readPeerCertificate(socket) : {};
      settle({
        attempted: true,
        inputUrl: sanitizeTransportUrl(inputUrl),
        ...(errorCategory === "tls_or_certificate_failure" ? { validCertificate: false } : {}),
        ...certificate,
        errorCategory,
        errorMessage: boundedProbeError(error),
      });
    };
    abortListener = () => {
      connectionController.abort(abortReason(signal) ?? new Error("strict TLS probe aborted"));
      socket?.destroy(abortReason(signal) ?? new Error("strict TLS probe aborted"));
      settle({ attempted: true, inputUrl: sanitizeTransportUrl(inputUrl), errorCategory: "timeout", errorMessage: "strict TLS probe aborted" });
    };
    signal?.addEventListener("abort", abortListener, { once: true });
    const timeout = setTimeout(() => {
      connectionController.abort(new Error("strict TLS probe timed out"));
      socket?.destroy(new Error("strict TLS probe timed out"));
      settle({
        attempted: true,
        inputUrl: sanitizeTransportUrl(inputUrl),
        errorCategory: "timeout",
        errorMessage: "strict TLS probe timed out",
      });
    }, Math.max(1, Math.min(5_000, deadlineAtMs - Date.now())));
    void startConnection().catch(onSocketError);
  });
}

function readPeerCertificate(socket: ReturnType<typeof tlsConnect>): Pick<TransportSecurityObservation["tlsProbe"], "certificateSubject" | "certificateIssuer" | "certificateValidFrom" | "certificateValidTo" | "certificateChainCount"> {
  try {
    const peer = socket.getPeerCertificate(true) as {
      subject?: Record<string, unknown>;
      issuer?: Record<string, unknown>;
      valid_from?: unknown;
      valid_to?: unknown;
      issuerCertificate?: unknown;
    };
    if (!peer || typeof peer !== "object" || Object.keys(peer).length === 0) {
      return {};
    }

    let chainCertificateCount = 0;
    let current: typeof peer | null = peer;
    const seen = new Set<unknown>();
    while (current && chainCertificateCount < 32 && !seen.has(current)) {
      seen.add(current);
      chainCertificateCount += 1;
      current = current.issuerCertificate && typeof current.issuerCertificate === "object"
        ? current.issuerCertificate as typeof peer
        : null;
    }

    return {
      certificateSubject: certificateName(peer.subject),
      certificateIssuer: certificateName(peer.issuer),
      certificateValidFrom: boundedCertificateDate(peer.valid_from),
      certificateValidTo: boundedCertificateDate(peer.valid_to),
      certificateChainCount: chainCertificateCount,
    };
  } catch {
    return {};
  }
}

function certificateName(value: Record<string, unknown> | undefined) {
  if (!value) return undefined;
  const parts = ["CN", "O", "OU"]
    .map((key) => typeof value[key] === "string" ? `${key}=${value[key]}` : null)
    .filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(", ").slice(0, 240) : undefined;
}

function boundedCertificateDate(value: unknown) {
  return typeof value === "string" && value.length <= 40 ? value : undefined;
}

function certificateObservationsFromTlsProbes(
  probes: Array<TransportSecurityObservation["tlsProbe"]>,
): TransportSecurityObservation["tlsCertificateObservations"] {
  const seenUrls = new Set<string>();
  return probes
    .filter((probe): probe is typeof probe & { inputUrl: string } => Boolean(probe.inputUrl))
    .filter((probe) => {
      if (seenUrls.has(probe.inputUrl)) return false;
      seenUrls.add(probe.inputUrl);
      return true;
    })
    .map((probe) => {
      const validationError = definitiveTransportCertificateErrorSchema.safeParse(probe.errorMessage);
      return {
        inputUrl: probe.inputUrl,
        validCertificate: probe.validCertificate,
        ...(probe.validCertificate === false && probe.errorCategory === "tls_or_certificate_failure" && validationError.success
          ? { validationError: validationError.data } : {}),
        subject: probe.certificateSubject,
        issuer: probe.certificateIssuer,
        validFrom: probe.certificateValidFrom,
        validTo: probe.certificateValidTo,
        chainCertificateCount: probe.certificateChainCount,
      };
    })
    .filter((observation) => observation.subject || observation.issuer || observation.validFrom || observation.validTo)
    .slice(0, 4);
}

async function fetchWithTimeout(url: string, timeoutMs: number, signal?: AbortSignal) {
  const headResponse = await fetchOnceWithTimeout(url, Math.min(2_000, timeoutMs), "HEAD", signal).catch(() => null);
  if (headResponse) {
    return headResponse;
  }
  throwIfAborted(signal);
  return fetchOnceWithTimeout(url, timeoutMs, "GET", signal);
}

async function fetchOnceWithTimeout(url: string, timeoutMs: number, method: "GET" | "HEAD", parentSignal?: AbortSignal) {
  const controller = new AbortController();
  const abortFromParent = () => controller.abort(abortReason(parentSignal) ?? undefined);
  parentSignal?.addEventListener("abort", abortFromParent, { once: true });
  const timeout = setTimeout(() => controller.abort(new Error("HTTP redirect probe timed out")), timeoutMs);
  try {
    return await proxyFetch(url, {
      method,
      redirect: "manual",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
    parentSignal?.removeEventListener("abort", abortFromParent);
  }
}

type ActiveFormResource = { url: string; kind: "script" | "stylesheet" };
async function captureFormTransportObservations(page: Page, pageUrl: string): Promise<{
  activeLoads: ActiveFormResource[];
  complete: boolean;
  forms: TransportSecurityObservation["formTransports"];
}> {
  const capture = await page.evaluate(() => {
    const forms = document.querySelectorAll("form");
    return {
      documentUrl: window.location.href,
      activeLoads: forms.length ? (window as Window & { __certscoreReadActiveHttpLoads?: () => ActiveFormResource[] })
        .__certscoreReadActiveHttpLoads?.() ?? [] : [],
      formCount: forms.length,
      rows: Array.from({ length: Math.min(forms.length, 40) }, (_, index) => forms.item(index)!).map((form, index) => {
        const fields = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")].slice(0, 24).map((input) => {
          const inputType = input.type;
          const elementType = input instanceof HTMLInputElement ? "input" as const :
            input instanceof HTMLTextAreaElement ? "textarea" as const : "select" as const;
          return {
            type: (input.getAttribute("type") || input.tagName.toLowerCase()).toLowerCase(),
            inputType, elementType,
            autocompleteToken: input.getAttribute("autocomplete") ?? undefined,
            submitted: input.form === form && Boolean(input.name.trim()) && !input.matches(":disabled") &&
              !["hidden", "submit", "reset", "button", "image"].includes(inputType),
            label: [
              input.getAttribute("aria-label"),
              input.getAttribute("placeholder"),
              input.getAttribute("name"),
              input.getAttribute("id"),
            ].filter(Boolean).join(" "),
          };
        });
        return {
          action: form.getAttribute("action") || "",
          actionPresent: form.hasAttribute("action"),
          index,
          method: (form.getAttribute("method") || "get").toLowerCase(),
          resolvedAction: form.action || window.location.href,
          fields,
        };
      }),
    };
  });
  const documentMatches = capture.documentUrl === pageUrl;
  const complete = capture.formCount <= 40 && documentMatches;
  const forms = capture.rows.map((row) => {
    const haystack = row.fields.map((field) => `${field.type} ${field.label}`).join(" ").toLowerCase();
    const actionUrl = sanitizeTransportUrl(row.resolvedAction || pageUrl);
    const actionScheme = schemeOf(actionUrl);
    const pageScheme = schemeOf(pageUrl);
    return {
      formId: `form_${row.index}`,
      pageUrl: sanitizeTransportUrl(pageUrl),
      pageScheme,
      method: row.method.slice(0, 16),
      actionPresent: row.actionPresent,
      actionUrl,
      actionScheme,
      resolvesToHttps: actionScheme === "https" || (!row.actionPresent && pageScheme === "https"),
      insecureTransportObserved: actionScheme === "http" || pageScheme === "http",
      fieldTypes: unique(row.fields.map((field) => field.type).filter(Boolean)).slice(0, 24),
      personalDataFieldCategories: [...new Set(row.fields.filter(field => field.submitted)
        .map(field => classifyCollectionSurfaceSemanticCategory({ ...field, label: field.label.slice(0, 180) }))
        .filter((category): category is (typeof transportPersonalDataCategories)[number] =>
          transportPersonalDataCategories.some(personal => personal === category)))],
      hasEmailField: /\bemail|e-mail\b/.test(haystack),
      hasSensitiveFieldHint: /password|ssn|social security|credit card|card number|health|medical|birth|date of birth/.test(haystack),
    };
  });
  return { complete, forms: documentMatches ? forms : [], activeLoads: documentMatches ? capture.activeLoads : [] };
}

function formTransportFromCollectionSurface(
  surface: CollectionSurfaceObservation,
  index: number,
  fallbackPageUrl: string,
): TransportSecurityObservation["formTransports"][number] {
  const pageUrl = sanitizeTransportUrl(surface.pageUrl || fallbackPageUrl);
  const pageScheme = schemeOf(pageUrl);
  return {
    formId: `collection_surface_${index}`,
    pageUrl,
    pageScheme,
    method: "unknown",
    actionPresent: false,
    actionUrl: pageUrl,
    actionScheme: pageScheme,
    resolvesToHttps: pageScheme === "https",
    insecureTransportObserved: pageScheme === "http",
    fieldTypes: unique(surface.fieldTypes ?? []).slice(0, 24),
    hasEmailField: surface.hasEmailField,
    hasSensitiveFieldHint: surface.hasSensitiveFieldHint,
  };
}

function dedupeFormTransports(forms: TransportSecurityObservation["formTransports"]) {
  const byDestination = new Map<string, TransportSecurityObservation["formTransports"][number]>();
  for (const form of forms) {
    const key = `${form.pageUrl}|${form.actionUrl ?? ""}|${form.method}|${form.fieldTypes.join(",")}`;
    const existing = byDestination.get(key);
    if (!existing) {
      byDestination.set(key, form);
    } else if (form.personalDataFieldCategories?.length) {
      existing.personalDataFieldCategories = [...new Set([
        ...existing.personalDataFieldCategories ?? [],
        ...form.personalDataFieldCategories,
      ])];
    }
  }
  return [...byDestination.values()];
}

export function consolidateMixedContentSubresources(
  loaded: TransportSecurityObservation["mixedContent"]["loadedHttpSubresources"],
  blocked: TransportSecurityObservation["mixedContent"]["blockedHttpSubresources"],
): TransportSecurityObservation["mixedContent"] {
  const resourceKey = (resource: { pageUrl?: string; url: string }) => `${resource.pageUrl ?? ""}\n${resource.url}`;
  const dedupe = <T extends { pageUrl?: string; url: string }>(resources: T[]) => {
    const seen = new Set<string>();
    return resources.filter((resource) => {
      const key = resourceKey(resource);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 25);
  };
  const loadedHttpSubresources = dedupe(loaded);
  const blockedHttpSubresources = dedupe(blocked);
  const observedCount = new Set(
    [...loadedHttpSubresources, ...blockedHttpSubresources].map(resourceKey),
  ).size;
  return { loadedHttpSubresources, blockedHttpSubresources, observedCount };
}

function isMixedContentNetworkEvent(event: NetworkEvent) {
  if (event.isMainFrame || schemeOf(event.requestUrl) !== "http") {
    return false;
  }
  return schemeOf(event.documentUrl ?? event.topLevelUrl ?? "") === "https";
}

function originProbeUrl(value: string, scheme: "http" | "https") {
  try {
    const parsed = new URL(value);
    if (!parsed.hostname) {
      return undefined;
    }
    return `${scheme}://${parsed.host}/`;
  } catch {
    return undefined;
  }
}

export function extractMixedContentHttpUrl(value: string) {
  // Chromium names the HTTPS document before the insecure resource in mixed-content warnings.
  return value.match(/https?:\/\/[^\s"'<>)]{1,500}/gi)?.find(url => /^http:\/\//i.test(url));
}

function safePageUrl(page: Page, fallbackUrl: string) {
  try {
    const pageUrl = page.url();
    return pageUrl === "about:blank" ? fallbackUrl : pageUrl;
  } catch {
    return fallbackUrl;
  }
}

function sanitizeTransportUrl(value: string): string;
function sanitizeTransportUrl(value: undefined): undefined;
function sanitizeTransportUrl(value: string | undefined) {
  if (!value) {
    return undefined;
  }
  try {
    const parsed = new URL(value);
    parsed.hash = "";
    for (const key of [...parsed.searchParams.keys()]) {
      parsed.searchParams.set(key, "[redacted]");
    }
    return parsed.toString().slice(0, 500);
  } catch {
    return value.replace(/\s+/g, " ").slice(0, 500);
  }
}

function schemeOf(value: string | undefined): TransportSecurityObservation["requestedScheme"] {
  if (!value) {
    return "unknown";
  }
  try {
    const protocol = new URL(value).protocol.replace(":", "");
    return protocol === "http" || protocol === "https" ? protocol : "other";
  } catch {
    return "unknown";
  }
}

function classifyTransportProbeError(error: unknown): NonNullable<TransportSecurityObservation["httpProbe"]["errorCategory"]> {
  const message = errorMessageFromUnknown(error).toLowerCase();
  if (/cert|ssl|tls|authority|common name|date invalid|err_cert/.test(message)) {
    return "tls_or_certificate_failure";
  }
  if (/name_not_resolved|dns|enotfound|nxdomain/.test(message)) {
    return "dns_failure";
  }
  if (/timed? out|timeout/.test(message)) {
    return "timeout";
  }
  if (/connection|conn(?:ection)?_refused|econnrefused|reset|closed/.test(message)) {
    return "connection_failure";
  }
  if (/http|status/.test(message)) {
    return "http_error";
  }
  return "unknown";
}

function boundedProbeError(error: unknown) {
  return errorMessageFromUnknown(error).replace(/\s+/g, " ").slice(0, 240);
}

function isHttpUrl(url: string): boolean {
  return url.startsWith("http://") || url.startsWith("https://");
}

function normalizeUrlSafely(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function pathFromUrl(url: string): string | undefined {
  try {
    return new URL(url).pathname;
  } catch {
    return undefined;
  }
}

export function querySignalsFromUrl(url: string): {
  queryParamNames: string[];
  identifierParamNames: string[];
  advertisingClickIdParamNames: string[];
  tagContainerParamNames: string[];
} {
  const identifierLike = new Set([
    "cid",
    "client_id",
    "clientid",
    "email",
    "em",
    "external_id",
    "first_party_id",
    "fbp",
    "fbc",
    "id",
    "uid",
    "user",
    "user_id",
    "userid",
    "visitor",
    "visitor_id",
  ]);
  const clickIds = new Set([
    "dclid",
    "fbclid",
    "gclid",
    "gbraid",
    "li_fat_id",
    "msclkid",
    "ttclid",
    "twclid",
    "wbraid",
  ]);

  try {
    const parsed = new URL(url);
    const queryParamNames = unique([...parsed.searchParams.keys()]);
    const normalizedNames = queryParamNames.map((name) => name.toLowerCase());
    const isTagContainerParam = (name: string): boolean => {
      const values = parsed.searchParams.getAll(name);
      return values.some((value) =>
        /^(?:GTM|G|UA|AW|DC)-[A-Z0-9_.-]+$/i.test(value),
      );
    };
    return {
      queryParamNames,
      identifierParamNames: queryParamNames.filter((name, index) =>
        !isTagContainerParam(name) &&
        (identifierLike.has(normalizedNames[index] ?? "") ||
          /(?:^|_)(?:email|user|uid|visitor|client)(?:_|$)/i.test(name)),
      ),
      advertisingClickIdParamNames: queryParamNames.filter((name, index) =>
        clickIds.has(normalizedNames[index] ?? ""),
      ),
      tagContainerParamNames: queryParamNames.filter(isTagContainerParam),
    };
  } catch {
    return {
      queryParamNames: [],
      identifierParamNames: [],
      advertisingClickIdParamNames: [],
      tagContainerParamNames: [],
    };
  }
}

function safeRequestHeaders(headers: Record<string, string>): NonNullable<NetworkEvent["requestHeaders"]> {
  const cookieNames = parseCookieNames(headers.cookie);
  return {
    userAgent: headers["user-agent"],
    referer: headers.referer,
    origin: headers.origin,
    secFetchSite: headers["sec-fetch-site"],
    secFetchMode: headers["sec-fetch-mode"],
    secFetchDest: headers["sec-fetch-dest"],
    secGpc: headers["sec-gpc"],
    dnt: headers.dnt,
    cookieHeaderPresent: cookieNames.length > 0,
    cookieNames,
    authorizationHeaderPresent: Boolean(headers.authorization),
  };
}

export function retainTargetInfrastructureSignals(input: {
  headers: Record<string, string>;
  providers: Set<AutomatedAccessObservation["targetInfrastructure"]["providerCandidates"][number]>;
  signalCodes: Set<string>;
}) {
  const classification = classifyBlockedResponse({
    headers: input.headers,
    serverHeader: input.headers.server,
  });
  if (classification.vendorGuess === "unknown") return;
  input.providers.add(classification.vendorGuess);
  input.signalCodes.add(`main_document_provider:${classification.vendorGuess}`);

  const serverHeader = input.headers.server?.toLowerCase() ?? "";
  if (classification.vendorGuess === "cloudflare") {
    if (input.headers["cf-ray"]) input.signalCodes.add("cloudflare_cf_ray_header");
    if (input.headers["cf-cache-status"]) input.signalCodes.add("cloudflare_cf_cache_status_header");
    if (serverHeader.includes("cloudflare")) input.signalCodes.add("cloudflare_server_header");
  } else if (classification.vendorGuess === "akamai") {
    if (serverHeader.includes("akamai")) input.signalCodes.add("akamai_server_header");
    if (Object.keys(input.headers).some((name) => name.toLowerCase().startsWith("akamai"))) {
      input.signalCodes.add("akamai_header_marker");
    }
  } else if (serverHeader.includes(classification.vendorGuess)) {
    input.signalCodes.add(`${classification.vendorGuess}_server_header`);
  }
}

export function shouldRetainTargetInfrastructureSignals(input: { isMainFrame: boolean }) {
  return input.isMainFrame;
}

export function buildAutomatedAccessObservation(input: {
  providers: Set<AutomatedAccessObservation["targetInfrastructure"]["providerCandidates"][number]>;
  signalCodes: Set<string>;
  webBotAuth: {
    enabled: boolean;
    signedHttpsRequestCount: number;
    signedNavigationRequestCount: number;
  };
}): AutomatedAccessObservation {
  const signedHttpsRequestCount = Math.min(100_000, input.webBotAuth.signedHttpsRequestCount);
  const signedNavigationRequestCount = Math.min(10_000, input.webBotAuth.signedNavigationRequestCount);
  return {
    status: "available",
    version: "automated-access-observation-v1",
    productionProjectable: false,
    webBotAuth: {
      enabled: input.webBotAuth.enabled,
      signingOutcome: !input.webBotAuth.enabled
        ? "disabled"
        : signedHttpsRequestCount > 0
          ? "applied"
          : "configured_no_https_request",
      signedHttpsRequestCount,
      signedNavigationRequestCount,
    },
    targetInfrastructure: {
      cloudflareObserved: input.providers.has("cloudflare"),
      providerCandidates: [...input.providers].sort(),
      signalCodes: [...input.signalCodes].sort().slice(0, 16),
    },
  };
}

export function safeResponseHeaders(headers: Record<string, string>): NonNullable<NetworkResponseEvent["responseHeaders"]> {
  return {
    ...(headers["cf-mitigated"] === "challenge" ? { cfMitigated: "challenge" as const } : {}),
    contentType: headers["content-type"],
    cacheControl: headers["cache-control"],
    retryAfter: headers["retry-after"]?.slice(0,120),
    expires: headers.expires,
    etagPresent: Boolean(headers.etag),
    location: headers.location,
    accessControlAllowOrigin: headers["access-control-allow-origin"],
    accessControlAllowCredentials: headers["access-control-allow-credentials"],
    accessControlExposeHeaders: headers["access-control-expose-headers"],
  };
}

export function pickHeaders(headers: Record<string, string>, names: string[]): Record<string, string> {
  const picked: Record<string, string> = {};
  for (const name of names) {
    const value = headers[name];
    if (value) {
      picked[name] = value;
    }
  }
  return picked;
}

export function responseTiming(response: Response): NetworkResponseEvent["timing"] {
  const maybeTimed = response as unknown as {
    timing?: () => NetworkResponseEvent["timing"];
  };
  return maybeTimed.timing?.();
}

export function normalizeResponseSizes(
  sizes: NetworkResponseEvent["sizes"],
): NetworkResponseEvent["sizes"] {
  if (!sizes) {
    return undefined;
  }
  return {
    requestBodySize: nonNegativeOrUndefined(sizes.requestBodySize),
    requestHeadersSize: nonNegativeOrUndefined(sizes.requestHeadersSize),
    responseBodySize: nonNegativeOrUndefined(sizes.responseBodySize),
    responseHeadersSize: nonNegativeOrUndefined(sizes.responseHeadersSize),
  };
}

function nonNegativeOrUndefined(value: number | undefined): number | undefined {
  return value !== undefined && value >= 0 ? value : undefined;
}

function parseCookieNames(cookieHeader: string | undefined): string[] {
  if (!cookieHeader) {
    return [];
  }
  return unique(
    cookieHeader
      .split(";")
      .map((part) => part.split("=")[0]?.trim())
      .filter((name): name is string => Boolean(name)),
  );
}

type RetainedCookieWriteProbeRow = {
  initiatorChain: string[];
  name: string;
  scriptUrl?: string;
};

async function installCookieWriteProbe(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    type CookieWriteWindow = Window & {
      __certscoreCookieWrites?: Array<{ initiatorChain: string[]; name: string; scriptUrl?: string }>;
    };
    const target = window as CookieWriteWindow;
    target.__certscoreCookieWrites = [];
    const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
    if (!descriptor?.get || !descriptor.set) return;
    Object.defineProperty(document, "cookie", {
      configurable: true,
      enumerable: descriptor.enumerable,
      get: descriptor.get.bind(document),
      set(value: string) {
        const name = value.split("=", 1)[0]?.trim().slice(0, 160);
        if (name && (target.__certscoreCookieWrites?.length ?? 0) < 250) {
          const stack = new Error().stack ?? "";
          const initiatorChain = [...new Set(
            [...stack.matchAll(/https?:\/\/[^\s)]+/g)]
              .map((match) => match[0]?.replace(/:\d+:\d+$/, "").split(/[?#]/, 1)[0])
              .filter((entry): entry is string => Boolean(entry))
          )].slice(0, 12);
          target.__certscoreCookieWrites?.push({
            initiatorChain,
            name,
            scriptUrl: initiatorChain[0],
          });
        }
        descriptor.set?.call(document, value);
      },
    });
  });
}

async function readCookieWriteProbe(page: Page): Promise<RetainedCookieWriteProbeRow[]> {
  const rows = await page.evaluate(() => {
    const rows = (window as Window & {
      __certscoreCookieWrites?: RetainedCookieWriteProbeRow[];
    }).__certscoreCookieWrites;
    return Array.isArray(rows) ? rows.slice(0, 250) : [];
  }).catch(() => []);
  return rows.map((row) => {
    const initiatorChain = boundedInitiatorChain(row.initiatorChain);
    return {
      initiatorChain,
      name: row.name.slice(0, 160),
      scriptUrl: boundedInitiatorUrl(row.scriptUrl) ??
        initiatorChain.find((value) => /^https?:\/\//i.test(value)),
    };
  });
}

async function installCdpNetworkMetadataCapture(
  page: Page,
  stores: {
    initiatorsByUrl: Map<string, string[][]>;
    documentIdentityState: BrowserDocumentIdentityState;
    trackRuntimeDocument?: boolean;
    onSessionReady?:(session:CDPSession,mainFrameId:string|undefined)=>void;
    impactCapture?: ReturnType<typeof createGpcImpactCapture>;
  },
): Promise<CDPSession> {
  const session = await page.context().newCDPSession(page);
  await Promise.all([
    session.send("Network.enable"),
    session.send("Page.enable"),
  ]);
  const retainMainFrameDocumentIdentity = (frame: {
    id?: string;
    loaderId?: string;
    parentId?: string;
    url?: string;
  } | undefined) => {
    if (!frame || frame.parentId || !frame.loaderId || frame.loaderId.length > 160) return;
    if (stores.documentIdentityState.current?.token !== frame.loaderId)
      stores.documentIdentityState.mainDocumentRevision = (stores.documentIdentityState.mainDocumentRevision ?? 0) + 1;
    if (stores.trackRuntimeDocument) {
      stores.documentIdentityState.routeRevision = (stores.documentIdentityState.routeRevision ?? 0) + 1;
      stores.documentIdentityState.committedUrl = frame.url;
      stores.documentIdentityState.sameDocumentUrl = undefined;
    }
    stores.documentIdentityState.current = {
      source: "cdp_loader_id",
      token: frame.loaderId,
    };
    browserDocumentIdentityByPage.set(page, stores.documentIdentityState.current);
  };
  session.on("Page.frameNavigated", (raw: unknown) => {
    const frame = (raw as { frame?: { id?: string; loaderId?: string; parentId?: string; url?: string } }).frame;
    retainMainFrameDocumentIdentity(frame);
    if (frame) stores.impactCapture?.documentCommitted(frame);
  });
  const initialFrameTree = await session.send("Page.getFrameTree").catch(() => null) as {
    frameTree?: { frame?: { id?: string; loaderId?: string; parentId?: string; url?: string } };
  } | null;
  retainMainFrameDocumentIdentity(initialFrameTree?.frameTree?.frame);
  const mainFrameId = initialFrameTree?.frameTree?.frame?.id;
  session.on("Page.navigatedWithinDocument", (p: { frameId?: string; url?: string; navigationType?: string }) => {
    if (!mainFrameId || p.frameId !== mainFrameId) return;
    stores.impactCapture?.navigatedWithinDocument(p, stores.documentIdentityState.current?.token);
    if (stores.trackRuntimeDocument) {
      stores.documentIdentityState.routeRevision = (stores.documentIdentityState.routeRevision ?? 0) + 1;
      stores.documentIdentityState.sameDocumentUrl = p.url;
    }
  });
  if (stores.trackRuntimeDocument && mainFrameId) {
    session.on("Network.responseReceived", (event: {
      frameId?: string; loaderId?: string; type?: string; hasExtraInfo?: boolean;
      response?: { url?: string; status?: number; headers?: unknown; securityState?: string; fromServiceWorker?: boolean;
        fromDiskCache?: boolean; fromPrefetchCache?: boolean };
    }) => {
      const { url, status, headers, securityState, fromServiceWorker, fromDiskCache, fromPrefetchCache } = event.response ?? {};
      if (event.frameId !== mainFrameId || event.type !== "Document" || !event.loaderId ||
          event.loaderId.length > 160 || !url || url.length > 2048 ||
          typeof status !== "number" || !Number.isInteger(status) || status < 100 || status > 599) return;
      const networkDocument = status >= 200 && status < 300 && event.hasExtraInfo === true &&
        !fromServiceWorker && !fromDiskCache && !fromPrefetchCache;
      stores.documentIdentityState.mainResponse = { url, status, documentToken: event.loaderId,
        securityHeaders: captureDocumentSecurityHeaders(headers, { url, eligible: networkDocument, securityState }) };
    });
  }
  session.on("Network.requestWillBeSent", (raw: unknown) => {
    const params = raw as {
      type?: string; frameId?: string; loaderId?: string;
      request?: { url?: string; headers?: Record<string, unknown> };
      initiator?: { url?: string; stack?: { callFrames?: Array<{ url?: string }>; parent?: unknown } };
    };
    const url = params.request?.url;
    if (mainFrameId) stores.impactCapture?.documentRequested(params, mainFrameId);
    if (!url) return;
    const chain = boundedInitiatorChain([
      params.initiator?.url,
      ...flattenCdpInitiatorStack(params.initiator?.stack),
    ]).filter((value) => /^https?:\/\//i.test(value));
    if (chain.length > 0) pushQueuedValue(stores.initiatorsByUrl, url, chain);
  });
  stores.onSessionReady?.(session,mainFrameId);
  return session;
}

function boundRuntimeDocumentResponse(state: BrowserDocumentIdentityState, binding: DocumentCaptureBinding) {
  const response = state.mainResponse;
  if (!response || response.documentToken !== binding.documentIdentity?.token || !state.committedUrl) return;
  try {
    const committed = new URL(state.committedUrl);
    const observed = new URL(response.url);
    const current = new URL(binding.url);
    if (![committed, observed, current].every(url => ["http:", "https:"].includes(url.protocol) && !url.username && !url.password)) return;
    committed.hash = "";
    observed.hash = "";
    if (observed.href !== committed.href || current.origin !== committed.origin) return;
    const route: "committed" | "same_document" | undefined = current.pathname === observed.pathname && current.search === observed.search ? "committed" :
      state.sameDocumentUrl === current.href ? "same_document" : undefined;
    if (!route) return;
    return { origin: observed.origin, requestUrlSha256: createHash("sha256").update(observed.href).digest("hex"),
      status: response.status, documentToken: response.documentToken, route, securityHeaders: response.securityHeaders };
  } catch { return; }
}

function flattenCdpInitiatorStack(
  stack: { callFrames?: Array<{ url?: string }>; parent?: unknown } | undefined,
): string[] {
  const values: string[] = [];
  let current: { callFrames?: Array<{ url?: string }>; parent?: unknown } | undefined = stack;
  for (let depth = 0; current && depth < 6; depth += 1) {
    values.push(...(current.callFrames ?? []).map((frame) => frame.url).filter((url): url is string => Boolean(url)));
    current = current.parent && typeof current.parent === "object"
      ? current.parent as { callFrames?: Array<{ url?: string }>; parent?: unknown }
      : undefined;
  }
  return values;
}

function pushQueuedValue<T>(map: Map<string, T[]>, key: string, value: T) {
  const queue = map.get(key) ?? [];
  queue.push(value);
  map.set(key, queue.slice(-20));
}

function shiftQueuedValue<T>(map: Map<string, T[]>, key: string): T | undefined {
  const queue = map.get(key);
  const value = queue?.shift();
  if (queue?.length === 0) map.delete(key);
  return value;
}

function canonicalCookiePurpose(
  category: ReturnType<typeof resolveCanonicalCookieKnowledge>["category"],
): CookieEvent["cookiePurpose"] {
  return category;
}

function cookieLifespanSeconds(metadata: SetCookieMetadata, observedAtMs: number): number | undefined {
  const maxAge = Number(metadata.maxAge);
  if (Number.isFinite(maxAge) && maxAge >= 0) return Math.round(maxAge);
  if (metadata.expires) {
    const expiresAt = Date.parse(metadata.expires);
    if (Number.isFinite(expiresAt)) return Math.max(0, Math.round((expiresAt - observedAtMs) / 1_000));
  }
  return 0;
}

function cookieLifespanSource(metadata: SetCookieMetadata): CookieEvent["lifespanSource"] {
  if (metadata.maxAge !== undefined) return "max_age";
  if (metadata.expires !== undefined) return "expires";
  return "session";
}

export function parseSetCookieMetadata(
  setCookieHeader: string,
  fallbackHostname: string | undefined,
  firstPartyHostname: string | undefined,
): SetCookieMetadata | undefined {
  const parts = setCookieHeader.split(";").map((part) => part.trim()).filter(Boolean);
  const firstPair = parts[0];
  const name = firstPair?.split("=")[0]?.trim();
  if (!name) {
    return undefined;
  }

  const attributes = new Map<string, string | true>();
  for (const part of parts.slice(1)) {
    const [rawKey, ...rest] = part.split("=");
    const key = rawKey?.trim().toLowerCase();
    if (!key) {
      continue;
    }
    attributes.set(key, rest.length > 0 ? rest.join("=").trim() : true);
  }

  const domain = stringAttribute(attributes.get("domain"))?.replace(/^\./, "") ?? fallbackHostname;
  const cookieParty = classifyCookieParty(domain, firstPartyHostname);
  const firstParty = cookieParty === "first_party";
  const thirdParty = cookieParty === "third_party";

  return {
    name,
    domain,
    path: stringAttribute(attributes.get("path")),
    expires: stringAttribute(attributes.get("expires")),
    maxAge: stringAttribute(attributes.get("max-age")),
    sameSite: stringAttribute(attributes.get("samesite")),
    secure: attributes.has("secure"),
    httpOnly: attributes.has("httponly"),
    firstParty,
    thirdParty,
  };
}

export function isValidSetCookieDomainForResponse(
  cookieDomain: string | undefined,
  responseHostname: string | undefined,
): boolean {
  if (!cookieDomain || !responseHostname) return true;
  const normalizedCookieDomain = cookieDomain.replace(/^\./, "").toLowerCase();
  const normalizedResponseHostname = responseHostname.replace(/^\./, "").toLowerCase();
  if (
    normalizedResponseHostname === normalizedCookieDomain ||
    normalizedResponseHostname.endsWith(`.${normalizedCookieDomain}`)
  ) {
    return true;
  }
  const cookieRegistrableDomain = getRegistrableDomain(normalizedCookieDomain);
  const responseRegistrableDomain = getRegistrableDomain(normalizedResponseHostname);
  return Boolean(cookieRegistrableDomain && responseRegistrableDomain && cookieRegistrableDomain === responseRegistrableDomain);
}

export function redactSetCookieHeader(setCookieHeader: string): string {
  const metadata = parseSetCookieMetadata(setCookieHeader, undefined, undefined);
  if (!metadata) {
    return "[redacted_set_cookie]";
  }
  const attributes = [
    metadata.domain ? `Domain=${metadata.domain}` : undefined,
    metadata.path ? `Path=${metadata.path}` : undefined,
    metadata.expires ? "Expires=[redacted]" : undefined,
    metadata.maxAge ? `Max-Age=${metadata.maxAge}` : undefined,
    metadata.sameSite ? `SameSite=${metadata.sameSite}` : undefined,
    metadata.secure ? "Secure" : undefined,
    metadata.httpOnly ? "HttpOnly" : undefined,
  ].filter((value): value is string => Boolean(value));
  return `${metadata.name}=[redacted]${attributes.length > 0 ? `; ${attributes.join("; ")}` : ""}`;
}

function stringAttribute(value: string | true | undefined): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function classifyKnownCookiePurpose(name: string): CookieEvent["cookiePurpose"] {
  const knowledge = resolveCanonicalCookieKnowledge(name);
  if (knowledge.category !== "unknown") return canonicalCookiePurpose(knowledge.category);
  if (/^(OptanonConsent|OptanonAlertBoxClosed|CookieConsent|didomi_token|euconsent-v2)$/i.test(name)) {
    return "consent_management";
  }
  if (/^(_abck|bm_sz|ak_bmsc|akaas_|akamai_|__cf_bm)/i.test(name)) {
    return "security";
  }
  if (/^_ga(?:_.+)?$|^_gid$|^_gat|^_lfa(?:_.*)?$/i.test(name)) {
    return "analytics";
  }
  return "unknown";
}

// Kept as the runtime API; classification lives in the canonical resolver.
export const isCollectionEndpoint = classifyCanonicalCollectionEndpoint;

function classifyEndpointAttribution(input: {
  url: string;
  hostname: string | undefined;
  registrableDomain: string | undefined;
  firstPartyDomain: string | undefined;
  resourceType: string | undefined;
  collectionEndpoint: { observed: boolean; category?: string };
}): {
  status: NonNullable<NetworkEvent["attributionStatus"]>;
  reason: string;
  basis: string[];
  subtype?: NetworkEvent["endpointSubtype"];
} {
  const hostname = input.hostname ?? "";
  const path = pathFromUrl(input.url) ?? "";
  const queryParamNames = querySignalsFromUrl(input.url).queryParamNames;
  const basis = [
    hostname ? `hostname:${hostname}` : undefined,
    path ? `path:${path}` : undefined,
    input.resourceType ? `resource_type:${input.resourceType}` : undefined,
    input.collectionEndpoint.category ? `endpoint_category:${input.collectionEndpoint.category}` : undefined,
    ...queryParamNames.map((name) => `query_param:${name}`),
  ].filter((value): value is string => Boolean(value));

  const googleSubtype = classifyGoogleEndpointSubtype({
    hostname,
    path,
    queryParamNames,
    resourceType: input.resourceType,
    collectionEndpoint: input.collectionEndpoint,
  });
  if (googleSubtype) {
    if (googleSubtype === "google_ads_or_measurement" || googleSubtype === "google_analytics_collection") {
      return {
        status: "resolved",
        reason: `resolved_to_${googleSubtype}`,
        basis: [...basis, `google_endpoint_subtype:${googleSubtype}`],
        subtype: googleSubtype,
      };
    }
    if (googleSubtype === "google_owned_unresolved_meaningful") {
      return {
        status: "unresolved_meaningful",
        reason: "google_owned_collection_like_endpoint_without_product_attribution",
        basis: [...basis, `google_endpoint_subtype:${googleSubtype}`],
        subtype: googleSubtype,
      };
    }
    return {
      status: "site_owned_infrastructure",
      reason: googleSubtype,
      basis: [...basis, `google_endpoint_subtype:${googleSubtype}`],
      subtype: googleSubtype,
    };
  }

  if (/\.clarity\.ms$/i.test(hostname) && /^\/(?:collect|tag)\b/i.test(path)) {
    return {
      status: "resolved",
      reason: "resolved_to_microsoft_clarity_collection_endpoint",
      basis: [...basis, "known_vendor_endpoint:microsoft_clarity"],
      subtype: undefined,
    };
  }

  if (/\.demdex\.net$/i.test(hostname) && /^\/(?:id(?:\/rd)?|event|ibs:|demconf\.jpg)\b/i.test(path)) {
    return {
      status: "resolved",
      reason: "resolved_to_adobe_audience_manager_endpoint",
      basis: [...basis, "known_vendor_endpoint:adobe_demdex_audience_manager"],
      subtype: undefined,
    };
  }

  const knownEndpoint = classifyKnownNonGoogleEndpoint(hostname);
  if (knownEndpoint) {
    return {
      status: "resolved",
      reason: knownEndpoint.reason,
      basis: [...basis, knownEndpoint.basis],
      subtype: undefined,
    };
  }

  if (/\.doubleclick\.net$/i.test(hostname) && input.collectionEndpoint.observed) {
    return {
      status: "resolved",
      reason: "resolved_to_google_ads_doubleclick_endpoint",
      basis: [...basis, "known_vendor_endpoint:doubleclick"],
      subtype: "google_ads_or_measurement",
    };
  }

  if (
    hostname === "video-ads-module.ad-tech.nbcuni.com" ||
    (hostname.endsWith(".ad-tech.nbcuni.com") && /video/i.test(hostname))
  ) {
    return {
      status: "site_owned_infrastructure",
      reason: "nbcuniversal_video_ad_infrastructure_without_third_party_vendor_attribution",
      basis: [...basis, "site_owned_affiliate:nbcuniversal"],
    };
  }

  if (
    input.registrableDomain !== undefined &&
    input.firstPartyDomain !== undefined &&
    input.registrableDomain === input.firstPartyDomain
  ) {
    return {
      status: input.collectionEndpoint.observed ? "site_owned_infrastructure" : "ignored_noise",
      reason: input.collectionEndpoint.observed
        ? "first_party_collection_like_endpoint"
        : "first_party_request_without_collection_or_vendor_signal",
      basis,
      subtype: input.collectionEndpoint.observed ? undefined : undefined,
    };
  }

  if (input.collectionEndpoint.observed) {
    return {
      status: "unresolved_meaningful",
      reason: "collection_like_endpoint_without_confident_vendor_mapping",
      basis,
      subtype: undefined,
    };
  }

  return {
    status: "ignored_noise",
    reason: "request_without_collection_or_vendor_signal",
    basis,
    subtype: undefined,
  };
}

function classifyKnownNonGoogleEndpoint(hostname: string): { reason: string; basis: string } | undefined {
  const mappings: Array<[RegExp, string, string]> = [
    [/^ct\.pinterest\.com$/i, "resolved_to_pinterest_tag_endpoint", "known_vendor_endpoint:pinterest_tag"],
    [/^analytics\.tiktok\.com$/i, "resolved_to_tiktok_pixel_endpoint", "known_vendor_endpoint:tiktok_pixel"],
    [/\.amazon-adsystem\.com$/i, "resolved_to_amazon_ads_endpoint", "known_vendor_endpoint:amazon_ads"],
    [/^ara\.paa-reporting-advertising\.amazon$/i, "resolved_to_amazon_ads_reporting_endpoint", "known_vendor_endpoint:amazon_ads_reporting"],
    [/^prod\.tahoe-analytics\.publishers\.advertising\.a2z\.com$/i, "resolved_to_amazon_ads_reporting_endpoint", "known_vendor_endpoint:amazon_ads_reporting"],
    [/\.doubleverify\.com$/i, "resolved_to_doubleverify_endpoint", "known_vendor_endpoint:doubleverify"],
    [/\.adsrvr\.org$/i, "resolved_to_trade_desk_endpoint", "known_vendor_endpoint:the_trade_desk"],
    [/\.criteo\.(?:com|net)$/i, "resolved_to_criteo_endpoint", "known_vendor_endpoint:criteo"],
    [/\.crwdcntrl\.net$/i, "resolved_to_lotame_endpoint", "known_vendor_endpoint:lotame"],
    [/\.rlcdn\.com$/i, "resolved_to_liveramp_endpoint", "known_vendor_endpoint:liveramp"],
    [/\.openx\.net$/i, "resolved_to_openx_endpoint", "known_vendor_endpoint:openx"],
    [/\.rubiconproject\.com$/i, "resolved_to_magnite_rubicon_endpoint", "known_vendor_endpoint:magnite_rubicon"],
    [/\.casalemedia\.com$/i, "resolved_to_index_exchange_endpoint", "known_vendor_endpoint:index_exchange"],
    [/\.pubmatic\.com$/i, "resolved_to_pubmatic_endpoint", "known_vendor_endpoint:pubmatic"],
    [/\.taboola\.com$/i, "resolved_to_taboola_endpoint", "known_vendor_endpoint:taboola"],
    [/\.quantserve\.com$/i, "resolved_to_quantcast_endpoint", "known_vendor_endpoint:quantcast"],
    [/\.adsafeprotected\.com$/i, "resolved_to_integral_ad_science_endpoint", "known_vendor_endpoint:integral_ad_science"],
    [/^px\.ads\.linkedin\.com$/i, "resolved_to_linkedin_insight_endpoint", "known_vendor_endpoint:linkedin_insight"],
    [/^ep\d+\.adtrafficquality\.google$/i, "resolved_to_google_ad_traffic_quality_endpoint", "known_vendor_endpoint:google_ad_traffic_quality"],
    [/\.attentivemobile\.com$/i, "resolved_to_attentive_event_endpoint", "known_vendor_endpoint:attentive"],
    [/\.agkn\.com$/i, "resolved_to_neustar_agkn_endpoint", "known_vendor_endpoint:neustar_agkn"],
    [/\.revjet\.com$/i, "resolved_to_revjet_endpoint", "known_vendor_endpoint:revjet"],
    [/^(?:pixel\.byspotify\.com|pixels\.spotify\.com)$/i, "resolved_to_spotify_pixel_endpoint", "known_vendor_endpoint:spotify_pixel"],
    [/\.digital-cloud\.medallia\.com$/i, "resolved_to_medallia_digital_endpoint", "known_vendor_endpoint:medallia_digital"],
    [/\.brightline\.tv$/i, "resolved_to_brightline_video_ad_endpoint", "known_vendor_endpoint:brightline_video_ad_measurement"],
    [/\.fullstory\.com$/i, "resolved_to_fullstory_endpoint", "known_vendor_endpoint:fullstory"],
    [/^pixel-config\.reddit\.com$/i, "resolved_to_reddit_pixel_endpoint", "known_vendor_endpoint:reddit_pixel"],
    [/\.tapad\.com$/i, "resolved_to_tapad_endpoint", "known_vendor_endpoint:tapad"],
    [/\.singular\.net$/i, "resolved_to_singular_attribution_endpoint", "known_vendor_endpoint:singular_attribution"],
    [/\.px-cloud\.net$/i, "resolved_to_human_perimeterx_security_endpoint", "known_vendor_endpoint:human_perimeterx_security"],
    [/\.go-mpulse\.net$/i, "resolved_to_akamai_mpulse_endpoint", "known_vendor_endpoint:akamai_mpulse"],
    [/\.nr-data\.net$/i, "resolved_to_new_relic_monitoring_endpoint", "known_vendor_endpoint:new_relic"],
    [/\.newrelic\.com$/i, "resolved_to_new_relic_monitoring_endpoint", "known_vendor_endpoint:new_relic"],
    [/\.forter\.com$/i, "resolved_to_forter_security_endpoint", "known_vendor_endpoint:forter_security"],
    [/^(?:prod\d+-)?live-chat\.sprinklr\.com$/i, "resolved_to_sprinklr_live_chat_endpoint", "known_vendor_endpoint:sprinklr_live_chat"],
  ];
  const match = mappings.find(([pattern]) => pattern.test(hostname));
  return match ? { reason: match[1], basis: match[2] } : undefined;
}

function classifyGoogleEndpointSubtype(input: {
  hostname: string;
  path: string;
  queryParamNames: string[];
  resourceType: string | undefined;
  collectionEndpoint: { observed: boolean; category?: string };
}): NetworkEvent["endpointSubtype"] | undefined {
  const hostname = input.hostname.toLowerCase();
  const path = input.path.toLowerCase();
  const params = new Set(input.queryParamNames.map((name) => name.toLowerCase()));
  if (/google-analytics\.com$/i.test(hostname) && /^\/(?:g\/collect|collect|j\/collect)\b/i.test(path)) {
    return "google_analytics_collection";
  }
  if (
    (/doubleclick\.net$/i.test(hostname) || /googleadservices\.com$/i.test(hostname) || hostname === "pagead2.googlesyndication.com") &&
    (/\/(?:pagead|gampad|activityi)\b/i.test(path) || /\/conversion\b/i.test(path) || /^\/pcs\/activeview\b/i.test(path))
  ) {
    return "google_ads_or_measurement";
  }
  if (isGoogleStaticAssetHost(hostname, path, input.resourceType)) {
    return "google_owned_infrastructure";
  }
  const isGoogleHost =
    hostname === "google.com" ||
    hostname.endsWith(".google.com") ||
    hostname === "gstatic.com" ||
    hostname.endsWith(".gstatic.com");
  if (!isGoogleHost) {
    return undefined;
  }
  if (path.startsWith("/recaptcha/")) {
    return "google_recaptcha_or_security";
  }
  if (path.startsWith("/ccm/collect") || params.has("gcd") || params.has("gtm") || params.has("tag_exp")) {
    return "google_consent_or_tag_support";
  }
  if (
    path.startsWith("/pagead/") ||
    path.startsWith("/ads/") ||
    path.startsWith("/gmp/conversion") ||
    path.startsWith("/aclk") ||
    path.includes("/conversion")
  ) {
    return "google_ads_or_measurement";
  }
  if (input.collectionEndpoint.observed) {
    return "google_owned_unresolved_meaningful";
  }
  return "google_owned_infrastructure";
}

function isGoogleStaticAssetHost(
  hostname: string,
  path: string,
  resourceType: string | undefined,
) {
  if (hostname !== "gstatic.com" && !hostname.endsWith(".gstatic.com")) {
    return false;
  }
  if (/^\/recaptcha\//i.test(path)) {
    return false;
  }
  if (resourceType && ["document", "xhr", "fetch", "beacon", "websocket", "eventsource"].includes(resourceType)) {
    return /\.(?:avif|css|gif|ico|jpe?g|js|mjs|png|svg|webp|woff2?|ttf|otf)(?:$|[?#])/i.test(path);
  }
  return true;
}

function redirectChainIds(
  request: Request,
  requestIds: WeakMap<Request, string>,
): string[] {
  const ids: string[] = [];
  let current = request.redirectedFrom();
  while (current) {
    const id = requestIds.get(current);
    if (id) {
      ids.unshift(id);
    }
    current = current.redirectedFrom();
  }
  return ids;
}

function stableFrameId(frameUrl: string | undefined): string | undefined {
  if (!frameUrl || frameUrl === "about:blank") {
    return undefined;
  }
  let hash = 0;
  for (const char of frameUrl) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return `frame_${hash.toString(16)}`;
}

function shouldCapturePreConsentScreenshot(input: {
  cmpRuntimeObservations: CmpRuntimeObservation[];
  consentObservation: ConsentUiObservation;
  screenshotMode: "always" | "selective" | "never";
}) {
  if (input.screenshotMode === "never") {
    return false;
  }
  if (input.screenshotMode === "always") {
    return true;
  }
  return input.consentObservation.likelyPresent || input.cmpRuntimeObservations.length > 0;
}

export function shouldCaptureSettledPreConsentScreenshot(input: {
  settledBodyText: string;
}) {
  const settledText = input.settledBodyText.replace(/\s+/g, " ").trim();
  return settledText.length >= 240;
}

function shouldCaptureSupplementalFullPageScreenshot(input: {
  cmpRuntimeObservations: CmpRuntimeObservation[];
  consentObservation: ConsentUiObservation;
  screenshotErrors: string[];
  visualCapture: VisualCaptureSummary;
}): boolean {
  // An unknown layer can mean the banner is late-rendered or below the
  // viewport. Preserve a bounded full-page artifact so visual review can
  // distinguish "not present" from "not in the initial viewport".
  return input.visualCapture.status !== "available" ||
    input.screenshotErrors.length > 0 ||
    input.cmpRuntimeObservations.length > 0 ||
    input.consentObservation.likelyPresent ||
    input.consentObservation.layerInspected === "unknown" ||
    input.consentObservation.basis.includes("settled_control_inventory_completed") ||
    input.consentObservation.controls.length > 0 ||
    hasTextBackedConsentSurface(input.consentObservation);
}

type SupplementalFullPageScreenshotResult = {
  errorMessage?: string;
  screenshot?: ScreenshotArtifact;
  viewportDiagnostic?: SupplementalScreenshotViewportDiagnostic;
  visualCapture?: VisualCaptureSummary;
};

type SupplementalScreenshotViewportSnapshot = {
  configuredHeight: number | null;
  configuredWidth: number | null;
  innerHeight: number | null;
  innerWidth: number | null;
};

type SupplementalScreenshotViewportDiagnostic = {
  after: SupplementalScreenshotViewportSnapshot | null;
  before: SupplementalScreenshotViewportSnapshot | null;
  final: SupplementalScreenshotViewportSnapshot | null;
  restoreAttempted: boolean;
  restored: boolean;
};

async function captureSupplementalFullPagePreConsentScreenshot(
  page: Page,
  input: PreConsentRuntimeScannerInput,
  options: { timeoutMs: number },
): Promise<SupplementalFullPageScreenshotResult | null> {
  const screenshotPath = input.artifactWriter.artifactPath("screenshot-pre-consent-full-page.jpg");
  let viewportDiagnostic: SupplementalScreenshotViewportDiagnostic | undefined;
  try {
    await captureScaledFullPageScreenshotWithCdp(
      page,
      screenshotPath,
      options.timeoutMs,
      (diagnostic) => {
        viewportDiagnostic = diagnostic;
      },
    );
    const screenshot: ScreenshotArtifact = {
      artifactId: "screenshot_pre_consent_full_page",
      capturedAtMs: elapsed(input.scanStartedAtMs),
      captureMethod: "primary_full_page",
      path: screenshotPath,
      url: page.url(),
      documentIdentity: currentBrowserDocumentIdentity(page),
      pagePhase: "dom_content_loaded",
      consentStateAtTime: "pre_consent",
    };
    return {
      screenshot,
      viewportDiagnostic,
      visualCapture: visualCaptureFromScreenshotSummary(
        {
          status: "available",
          captureMethod: "primary_full_page",
          artifactRefs: [],
          notes: ["Full-page pre-consent screenshot retained by bounded same-page supplemental capture."],
        },
        screenshotPath,
        screenshot.artifactId,
      ),
    };
  } catch (error) {
    const message = errorMessageFromUnknown(error);
    if (classifyVisualCaptureFailureReason(message) === "screenshot_timeout") {
      return viewportDiagnostic ? { viewportDiagnostic } : null;
    }
    return {
      errorMessage: `Supplemental full-page screenshot failed: ${message}`,
      viewportDiagnostic,
    };
  }
}

export async function captureScaledFullPageScreenshotWithCdp(
  page: Page,
  screenshotPath: string,
  timeoutMs: number,
  onViewportDiagnostic?: (diagnostic: SupplementalScreenshotViewportDiagnostic) => void,
): Promise<void> {
  const deadlineAtMs = Date.now() + Math.max(1, timeoutMs);
  const before = await readSupplementalScreenshotViewportSnapshot(page);
  const client = await acquireCdpSessionBeforeDeadline(
    page,
    deadlineAtMs,
    "Supplemental full-page CDP session acquisition timed out",
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  let captureActive = true;
  try {
    const remainingMs = Math.max(1, deadlineAtMs - Date.now());
    const screenshot = await Promise.race([
      (async () => {
        const metrics = await client.send("Page.getLayoutMetrics");
        // An expired layout read must not dispatch a late screenshot after
        // viewport cleanup has already run.
        if (!captureActive || Date.now() >= deadlineAtMs) throw new Error("Supplemental full-page screenshot timed out");
        const contentSize = metrics.cssContentSize ?? metrics.contentSize;
        const outputScale = Math.max(
          0.5,
          Math.min(0.75, 16_000 / Math.max(1, contentSize.height), 2_000 / Math.max(1, contentSize.width)),
        );
        return client.send("Page.captureScreenshot", {
          captureBeyondViewport: true,
          clip: {
            height: Math.max(1, contentSize.height),
            scale: outputScale,
            width: Math.max(1, contentSize.width),
            x: 0,
            y: 0,
          },
          format: "jpeg",
          fromSurface: true,
          quality: 72,
        });
      })(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("Supplemental full-page screenshot timed out")), remainingMs);
      }),
    ]);
    await writeFile(screenshotPath, Buffer.from(screenshot.data, "base64"));
  } finally {
    captureActive = false;
    if (timer) {
      clearTimeout(timer);
    }
    await boundedCleanup(client.detach(), Math.min(250, Math.max(1, deadlineAtMs - Date.now())));
    const after = await readSupplementalScreenshotViewportSnapshot(page);
    // Same-size page.setViewportSize can be a Playwright cache hit while
    // Chromium still has full-page capture emulation. Also restore when the
    // first diagnostic looks unchanged or times out: capture effects can lag.
    const restoration = await restoreSupplementalViewport(page, chromiumContextOptions(), 250);
    const final = await readSupplementalScreenshotViewportSnapshot(page);
    onViewportDiagnostic?.({
      after,
      before,
      final,
      restoreAttempted: restoration.attempted,
      restored: restoration.completed && supplementalScreenshotViewportMatchesConfigured(final),
    });
  }
}

async function readSupplementalScreenshotViewportSnapshot(
  page: Page,
): Promise<SupplementalScreenshotViewportSnapshot | null> {
  const configured = page.viewportSize();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const viewport = await Promise.race([
      page.evaluate(() => ({
        innerHeight: window.innerHeight,
        innerWidth: window.innerWidth,
      })),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("Viewport diagnostic timed out")), 150);
      }),
    ]);
    return {
      configuredHeight: configured?.height ?? null,
      configuredWidth: configured?.width ?? null,
      innerHeight: viewport.innerHeight,
      innerWidth: viewport.innerWidth,
    };
  } catch {
    return configured
      ? {
          configuredHeight: configured.height,
          configuredWidth: configured.width,
          innerHeight: null,
          innerWidth: null,
        }
      : null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function supplementalScreenshotViewportMatchesConfigured(
  snapshot: SupplementalScreenshotViewportSnapshot | null,
): boolean {
  return snapshot?.innerHeight !== null && snapshot?.innerHeight !== undefined &&
    snapshot.innerWidth !== null && snapshot.innerWidth !== undefined &&
    snapshot.configuredHeight !== null && snapshot.configuredWidth !== null &&
    Math.abs(snapshot.innerHeight - snapshot.configuredHeight) <= 2 &&
    Math.abs(snapshot.innerWidth - snapshot.configuredWidth) <= 25;
}

function recordSupplementalViewportDiagnostic(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  result: SupplementalFullPageScreenshotResult | null | undefined,
): void {
  const diagnostic = result?.viewportDiagnostic;
  if (!diagnostic) return;
  const format = (snapshot: SupplementalScreenshotViewportSnapshot | null) => snapshot
    ? `${snapshot.innerWidth ?? "unknown"}x${snapshot.innerHeight ?? "unknown"} (configured ${snapshot.configuredWidth ?? "unknown"}x${snapshot.configuredHeight ?? "unknown"})`
    : "unavailable";
  recordInstantTiming(
    timingBreakdown,
    "supplemental full-page viewport diagnostic",
    `before=${format(diagnostic.before)}; after=${format(diagnostic.after)}; restoreAttempted=${diagnostic.restoreAttempted}; restored=${diagnostic.restored}; final=${format(diagnostic.final)}`,
  );
}

function mergeVisualCaptureWithFullPageArtifact(
  existing: VisualCaptureSummary,
  fullPage: VisualCaptureSummary | undefined,
): VisualCaptureSummary {
  if (!fullPage) {
    return existing;
  }
  return {
    ...fullPage,
    artifactRefs: uniqueEvidenceRefs([
      ...fullPage.artifactRefs,
      ...existing.artifactRefs,
    ]),
    notes: unique([
      ...fullPage.notes,
      ...existing.notes,
      "Viewport pre-consent screenshot retained as fallback before the bounded full-page attempt.",
    ]),
  };
}

export async function capturePreConsentScreenshot(
  page: Page,
  screenshotPath: string,
  options: {
    /** Already attached to this consent page; capture must never detach it. */
    borrowedCdpSession?: CDPSession;
    captureMode: "full_page_first" | "viewport_first";
    fallbackMode?: "resilient" | "bounded_viewport";
    screenshotErrors: string[];
    timeoutMs: number;
  },
  captureMethods: {
    fullPage: NonNullable<VisualCaptureSummary["captureMethod"]>;
    placeholder: NonNullable<VisualCaptureSummary["captureMethod"]>;
    viewportFallback: NonNullable<VisualCaptureSummary["captureMethod"]>;
    viewportPrimary: NonNullable<VisualCaptureSummary["captureMethod"]>;
  } = {
    fullPage: "primary_full_page",
    placeholder: "primary_placeholder",
    viewportFallback: "primary_viewport_fallback",
    viewportPrimary: "primary_viewport_fallback",
  },
): Promise<VisualCaptureSummary> {
  const captureStartedAtMs = Date.now();
  const captureDeadlineAtMs = captureStartedAtMs + Math.max(1, options.timeoutMs);
  const remainingCaptureMs = () => Math.max(0, captureDeadlineAtMs - Date.now());
  const nextCaptureTimeoutMs = (maximumMs: number) => {
    const remainingMs = remainingCaptureMs();
    return remainingMs > 0 ? Math.max(1, Math.min(maximumMs, remainingMs)) : null;
  };
  const boundedViewportOnly = options.fallbackMode === "bounded_viewport";
  const viewportAttemptMaximumMs = boundedViewportOnly
    ? Math.max(1, Math.min(900, Math.floor(options.timeoutMs * 0.55)))
    : Math.max(1, Math.min(options.timeoutMs, 4_000));
  const deferredViewportAttemptErrors: string[] = [];
  if (options.captureMode === "viewport_first") {
    let cdpViewportFailure: string | undefined;
    const cdpTimeoutMs = nextCaptureTimeoutMs(Math.min(viewportAttemptMaximumMs, Math.max(1, Math.floor(options.timeoutMs / 2))));
    if (cdpTimeoutMs !== null) {
      try {
        // Capture the live view first. A stalled surface/compositor request can
        // otherwise occupy Chromium's screenshot queue for the entire budget,
        // preventing the compatible view path from ever starting usefully.
        await captureViewportScreenshotWithCdp(page, screenshotPath, cdpTimeoutMs, false, options.borrowedCdpSession);
        return {
          status: "available",
          captureMethod: captureMethods.viewportPrimary,
          artifactRefs: [],
          notes: ["Viewport pre-consent screenshot retained through the low-latency browser capture path."],
        };
      } catch (error) {
        const errorMessage = errorMessageFromUnknown(error);
        cdpViewportFailure = `CDP viewport screenshot failed: ${errorMessage}`;
        if (isTerminalScreenshotTargetFailure(errorMessage)) {
          options.screenshotErrors.push(cdpViewportFailure);
          return retainScreenshotPlaceholder({
            failureReason: classifyVisualCaptureFailureReason(errorMessage),
            notes: ["A 1x1 screenshot placeholder was retained after the Chromium target became unavailable during CDP capture."],
            options,
            screenshotPath,
            captureMethod: captureMethods.placeholder,
          });
        }
        // The surface path is still CDP; reserve time for Playwright as well.
      }
    }
    // A Promise.race timeout does not cancel Chromium's capture command. Do
    // not let a second CDP request consume the entire transaction while the
    // independent Playwright viewport fallback remains unreachable. Give it
    // at least half of the remaining time, within the original deadline.
    const compatibleViewportTimeoutMs = nextCaptureTimeoutMs(Math.min(
      viewportAttemptMaximumMs,
      Math.max(1, Math.floor(remainingCaptureMs() / 2)),
    ));
    if (compatibleViewportTimeoutMs !== null) {
      try {
        // Try the surface path inside its share of the same transaction.
        await captureViewportScreenshotWithCdp(page, screenshotPath, compatibleViewportTimeoutMs, true, options.borrowedCdpSession);
        return {
          status: "available",
          captureMethod: captureMethods.viewportPrimary,
          artifactRefs: [],
          notes: [
            "Viewport pre-consent screenshot retained for fast planned-DAG evidence capture.",
            ...(cdpViewportFailure
              ? ["The compatible viewport capture recovered an earlier low-latency capture timeout."]
              : []),
          ],
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (cdpViewportFailure) {
          deferredViewportAttemptErrors.push(cdpViewportFailure);
        }
        deferredViewportAttemptErrors.push(`Viewport screenshot failed: ${errorMessage}`);
        if (isTerminalScreenshotTargetFailure(errorMessage)) {
          options.screenshotErrors.push(...deferredViewportAttemptErrors);
          return retainScreenshotPlaceholder({
            failureReason: classifyVisualCaptureFailureReason(errorMessage),
            notes: ["A 1x1 screenshot placeholder was retained after the Chromium target became unavailable during viewport capture."],
            options,
            screenshotPath,
            captureMethod: captureMethods.placeholder,
          });
        }
      }
    }
    if (compatibleViewportTimeoutMs === null && cdpViewportFailure) deferredViewportAttemptErrors.push(cdpViewportFailure);
    const playwrightViewportTimeoutMs = nextCaptureTimeoutMs(viewportAttemptMaximumMs);
    if (playwrightViewportTimeoutMs !== null) {
      try {
        // A viewport is the required artifact here. Try it before optional
        // full-page work, which can otherwise exhaust the fallback reserve.
        await captureScreenshotWithPlaywright(page, screenshotPath, playwrightViewportTimeoutMs, false);
        return {
          status: "available",
          captureMethod: captureMethods.viewportFallback,
          artifactRefs: [],
          notes: ["Pre-consent viewport retained through the same-page Playwright fallback after CDP capture failed."],
        };
      } catch (error) {
        const errorMessage = errorMessageFromUnknown(error);
        deferredViewportAttemptErrors.push(`Playwright viewport screenshot failed: ${errorMessage}`);
        if (isTerminalScreenshotTargetFailure(errorMessage)) {
          options.screenshotErrors.push(...deferredViewportAttemptErrors);
          return retainScreenshotPlaceholder({
            failureReason: classifyVisualCaptureFailureReason(errorMessage),
            notes: ["A 1x1 screenshot placeholder was retained after the Chromium target became unavailable during Playwright viewport capture."],
            options,
            screenshotPath,
            captureMethod: captureMethods.placeholder,
          });
        }
      }
    }
    if (boundedViewportOnly) {
      options.screenshotErrors.push(...deferredViewportAttemptErrors);
      return retainScreenshotPlaceholder({
        failureReason: deferredViewportAttemptErrors.some((message) => /timed out|timeout/i.test(message))
          ? "screenshot_timeout"
          : "placeholder_used",
        notes: [
          "A bounded control-synchronized screenshot was attempted through CDP and same-page Playwright viewport capture paths.",
        ],
        options,
        screenshotPath,
        captureMethod: captureMethods.placeholder,
      });
    }
  }
  // Reserve a quarter of a full-page-first transaction for the existing viewport fallback.
  const fullPageTimeoutMs = nextCaptureTimeoutMs(options.captureMode === "full_page_first"
    ? Math.max(1, options.timeoutMs - Math.min(viewportAttemptMaximumMs, Math.ceil(options.timeoutMs / 4)))
    : options.timeoutMs);
  if (fullPageTimeoutMs !== null) {
    try {
      await captureScreenshotWithPlaywright(page, screenshotPath, fullPageTimeoutMs, true);
      return {
        status: "available",
        captureMethod: captureMethods.fullPage,
        artifactRefs: [],
        notes: ["Full-page pre-consent screenshot retained."],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const fullPageFailure = `Full-page screenshot failed: ${errorMessage}`;
      if (options.captureMode === "viewport_first") {
        deferredViewportAttemptErrors.push(fullPageFailure);
      } else {
        options.screenshotErrors.push(fullPageFailure);
      }
      if (isTerminalScreenshotTargetFailure(errorMessage)) {
        if (options.captureMode === "viewport_first") {
          options.screenshotErrors.push(...deferredViewportAttemptErrors);
        }
        return retainScreenshotPlaceholder({
          failureReason: classifyVisualCaptureFailureReason(errorMessage),
          notes: ["A 1x1 screenshot placeholder was retained after the Chromium target became unavailable during full-page capture."],
          options,
          screenshotPath,
          captureMethod: captureMethods.placeholder,
        });
      }
    }
  }
  const finalViewportTimeoutMs = options.captureMode === "full_page_first"
    ? nextCaptureTimeoutMs(viewportAttemptMaximumMs)
    : null;
  if (finalViewportTimeoutMs !== null) {
    try {
      await captureScreenshotWithPlaywright(page, screenshotPath, finalViewportTimeoutMs, false);
      options.screenshotErrors.push("Viewport screenshot fallback used after full-page screenshot failure.");
      return {
        status: "available",
        captureMethod: captureMethods.viewportFallback,
        artifactRefs: [],
        notes: ["Viewport pre-consent screenshot retained after full-page screenshot failure."],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      options.screenshotErrors.push(`Viewport screenshot fallback failed: ${errorMessage}`);
    }
  } else {
    options.screenshotErrors.push(...deferredViewportAttemptErrors);
    if (remainingCaptureMs() === 0) {
      options.screenshotErrors.push(`Screenshot transaction deadline exhausted after ${Date.now() - captureStartedAtMs}ms.`);
    }
  }
  return retainScreenshotPlaceholder({
    failureReason: "placeholder_used",
    notes: ["A 1x1 screenshot placeholder was retained after the bounded screenshot capture paths failed."],
    options,
    screenshotPath,
    captureMethod: captureMethods.placeholder,
  });
}

async function captureScreenshotWithPlaywright(
  page: Page,
  screenshotPath: string,
  timeoutMs: number,
  fullPage: boolean,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const bytes = await Promise.race([
      // Do not give Playwright the artifact path: a late result must never
      // overwrite a placeholder or a newer document-bound capture.
      page.screenshot({ type: "png", fullPage, timeout: timeoutMs }),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`Playwright ${fullPage ? "full-page" : "viewport"} screenshot timed out`)), timeoutMs);
      }),
    ]);
    await writeFile(screenshotPath, bytes);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function retainScreenshotPlaceholder(input: {
  captureMethod: NonNullable<VisualCaptureSummary["captureMethod"]>;
  failureReason: NonNullable<VisualCaptureSummary["failureReason"]>;
  notes: string[];
  options: { screenshotErrors: string[] };
  screenshotPath: string;
}): Promise<VisualCaptureSummary> {
  await writeFile(input.screenshotPath, ONE_PIXEL_TRANSPARENT_PNG);
  input.options.screenshotErrors.push(
    `1x1 screenshot placeholder used after ${input.failureReason === "renderer_crash" ? "a renderer crash" : "screenshot capture failures"}.`,
  );
  return {
    status: "placeholder",
    failureReason: input.failureReason,
    captureMethod: input.captureMethod,
    artifactRefs: [],
    notes: input.notes,
  };
}

function isTerminalScreenshotTargetFailure(message: string): boolean {
  const failureReason = classifyVisualCaptureFailureReason(message);
  return failureReason === "renderer_crash" ||
    failureReason === "browser_crash" ||
    failureReason === "page_closed";
}

async function captureViewportScreenshotWithCdp(
  page: Page,
  screenshotPath: string,
  timeoutMs: number,
  fromSurface = true,
  borrowedSession?: CDPSession,
): Promise<void> {
  const deadlineAtMs = Date.now() + Math.max(1, timeoutMs);
  const client = borrowedSession ?? await acquireCdpSessionBeforeDeadline(
    page,
    deadlineAtMs,
    "Viewport CDP session acquisition timed out",
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const remainingMs = Math.max(1, deadlineAtMs - Date.now());
    const screenshot = await Promise.race([
      client.send("Page.captureScreenshot", {
        captureBeyondViewport: false,
        format: "png",
        fromSurface,
      }),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("Viewport screenshot timed out")), remainingMs);
      }),
    ]);
    await writeFile(screenshotPath, Buffer.from(screenshot.data, "base64"));
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
    // The scanner owns its network/document session. A screenshot timeout must
    // not detach that session or invalidate independently captured evidence.
    if (!borrowedSession) {
      const cleanupRemainingMs = deadlineAtMs - Date.now();
      if (cleanupRemainingMs > 0) {
        await boundedCleanup(client.detach(), Math.min(250, cleanupRemainingMs));
      } else {
        void client.detach().catch(() => undefined);
      }
    }
  }
}

export async function acquireCdpSessionBeforeDeadline(
  page: Page,
  deadlineAtMs: number,
  timeoutMessage = "CDP session acquisition timed out",
): Promise<CDPSession> {
  const sessionPromise = page.context().newCDPSession(page);
  const remainingMs = Math.max(1, deadlineAtMs - Date.now());
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  try {
    return await Promise.race([
      sessionPromise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          reject(new Error(timeoutMessage));
        }, remainingMs);
      }),
    ]);
  } catch (error) {
    if (timedOut) {
      void sessionPromise
        .then((session) => boundedCleanup(session.detach(), 250))
        .catch(() => undefined);
    }
    throw error;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function visualCaptureFromScreenshotSummary(
  summary: VisualCaptureSummary,
  screenshotPath: string,
  artifactId = "screenshot_pre_consent",
): VisualCaptureSummary {
  return {
    status: summary.status,
    failureReason: summary.failureReason,
    captureMethod: summary.captureMethod,
    artifactRefs: [{
      artifactId,
      artifactType: "screenshot",
      path: screenshotPath,
      label: artifactId === "screenshot_pre_consent_settled"
        ? "Settled pre-consent screenshot"
        : "Pre-consent screenshot",
      sensitivity: "safe",
      redactionStatus: "not_needed",
      relatedEventIds: [],
    }],
    notes: summary.notes,
  };
}

async function captureLateConsentGeometryShadow(input: {
  artifactWriter: ArtifactWriter;
  cmpRuntimeObservations: CmpRuntimeObservation[];
  consentObservation: ConsentUiObservation;
  page: Page;
  scanStartedAtMs: number;
  screenshotArtifactRef?: string;
}) {
  const startedAtMs = Date.now();
  const shadowTiming: NonNullable<ScanModuleRun["timingBreakdown"]> = [];
  const capture = await recordBoundedTiming<{
    access: Awaited<ReturnType<typeof collectConsentGeometryPageAccess>>;
    geometry: ConsentControlGeometryArtifact;
  } | null>(
    shadowTiming,
    "late consent geometry shadow",
    "Auxiliary same-session geometry for high-confidence CMP/no-control calibration; never returned as canonical evidence or projected.",
    LATE_CONSENT_GEOMETRY_SHADOW_CAPTURE_MS,
    async () => {
      const geometry = await captureConsentControlGeometry(input.page, {
        screenshotArtifactRef: input.screenshotArtifactRef,
        timeoutMs: 900,
      });
      const access = await collectConsentGeometryPageAccess(input.page, undefined, {
        frameTextTimeoutMs: 100,
        supplementalBodyText: input.consentObservation.textExcerpt,
      });
      return { access, geometry };
    },
    () => null,
  );
  await input.artifactWriter.writeJsonArtifact(
    "ConsentControlLateGeometryShadow.json",
    buildLateConsentGeometryShadowArtifact({
      ...(capture ? { geometry: capture.geometry, access: capture.access } : {}),
      cmpRuntimeObservations: input.cmpRuntimeObservations,
      consentObservation: input.consentObservation,
      capturedAtMs: elapsed(input.scanStartedAtMs),
      durationMs: Date.now() - startedAtMs,
      timing: shadowTiming,
    }),
  );
}

function hasConfirmedFirstLayerGeometryControls(geometry: ConsentControlGeometryArtifact): boolean {
  return confirmedFirstLayerGeometryControlCount(geometry) > 0;
}

function confirmedFirstLayerGeometryControlCount(geometry: ConsentControlGeometryArtifact): number {
  return geometry.candidates.filter((candidate) =>
    isAroGeometryAction(candidate.actionType) &&
    isConsentControlInteractionEligible(candidate) &&
    candidate.layer === "first_layer" &&
    candidate.decisionStatus === "confirmed_visible"
  ).length;
}

function hasBelowFoldFirstLayerGeometryControls(geometry: ConsentControlGeometryArtifact): boolean {
  return geometry.candidates.some((candidate) =>
    isAroGeometryAction(candidate.actionType) &&
    candidate.layer === "first_layer" &&
    candidate.decisionStatus === "dom_present_not_visible" &&
    candidate.reasons.includes("outside_viewport") &&
    candidate.boundingBox.width > 0 &&
    candidate.boundingBox.height > 0 &&
    candidate.boundingBox.top >= geometry.viewport.height &&
    candidate.boundingBox.top <= geometry.viewport.height + 2_400
  );
}

function hasInternallyClippedFirstLayerGeometryControls(geometry: ConsentControlGeometryArtifact): boolean {
  return geometry.candidates.some((candidate) =>
    isAroGeometryAction(candidate.actionType) &&
    candidate.layer === "first_layer" &&
    candidate.decisionStatus === "clipped" &&
    candidate.reasons.includes("clipped_by_scrollable_ancestor") &&
    Boolean(candidate.scrollableAncestor?.selectorHint) &&
    candidate.boundingBox.width > 0 &&
    candidate.boundingBox.height > 0
  );
}

type AroGeometryAction = Extract<
  ConsentControlGeometryArtifact["candidates"][number]["actionType"],
  "accept_all" | "reject_all" | "manage_preferences"
>;

const GEOMETRY_CONSENT_OBSERVATION_CONTEXT_PATTERN =
  /cookie|cookies|consent|privacy|preference|preferences|settings|choices|tracking|advertising|marketing|optanon|onetrust|cmp|trustarc|didomi|usercentrics|cookiebot|consentmanager|datenschutz|einwilligung|zustimmung|préférences|confidentialité|consentement|privacidad|preferencias|configuración|opciones|preferenze|impostazioni|pubblicitarie/i;

function hasVisibleFirstLayerConsentGeometrySurface(
  geometry: ConsentControlGeometryArtifact,
): boolean {
  return geometry.containers.some((container) =>
    container.layer === "first_layer" &&
    container.intersectsViewport &&
    container.boundingBox.width > 0 &&
    container.boundingBox.height > 0 &&
    GEOMETRY_CONSENT_OBSERVATION_CONTEXT_PATTERN.test([
      container.selectorHint,
      container.role,
      container.ariaLabel,
      container.id,
      container.classes,
      container.textExcerpt,
    ].filter(Boolean).join(" "))
  );
}

function hasOnlyRejectedNonSurfaceConsentCandidates(
  observation: ConsentUiObservation,
): boolean {
  const reasons = observation.inventoryDiagnostics?.rejectionReasons ?? [];
  return reasons.length > 0 && reasons.every((reason) =>
    reason === "footer_nav_page_chrome" ||
    reason === "hidden" ||
    reason === "no_consent_context"
  );
}

function isAroGeometryAction(
  actionType: ConsentControlGeometryArtifact["candidates"][number]["actionType"],
): actionType is AroGeometryAction {
  return actionType === "accept_all" ||
    actionType === "reject_all" ||
    actionType === "manage_preferences";
}

export function isSameConsentPacketDocument(input: {
  screenshotUrl: string | undefined;
  screenshotDocumentIdentity?: BrowserDocumentIdentity;
  inventoryDocumentUrl: string | undefined;
  inventoryDocumentIdentity?: BrowserDocumentIdentity;
  geometryPageUrl: string | undefined;
  geometryDocumentIdentity?: BrowserDocumentIdentity;
  currentPageUrl: string | undefined;
  currentDocumentIdentity?: BrowserDocumentIdentity;
}): boolean {
  const tokens = [
    input.screenshotDocumentIdentity?.token,
    input.inventoryDocumentIdentity?.token,
    input.geometryDocumentIdentity?.token,
    input.currentDocumentIdentity?.token,
  ];
  const retainedTokenCount = tokens.filter(Boolean).length;
  if (retainedTokenCount === tokens.length) {
    return tokens.every((token) => token === tokens[0]);
  }
  if (retainedTokenCount > 0) return false;
  const documentIds = [
    input.screenshotUrl,
    input.inventoryDocumentUrl,
    input.geometryPageUrl,
    input.currentPageUrl,
  ].map(strictConsentDocumentIdentity);
  const expectedDocumentId = documentIds[0];
  return expectedDocumentId !== null && documentIds.every((documentId) => documentId === expectedDocumentId);
}

function isSameBrowserDocumentOrExactUrl(
  leftUrl: string | undefined,
  leftIdentity: BrowserDocumentIdentity | undefined,
  rightUrl: string | undefined,
  rightIdentity: BrowserDocumentIdentity | undefined,
): boolean {
  if (leftIdentity?.token || rightIdentity?.token) {
    return Boolean(
      leftIdentity?.token &&
      rightIdentity?.token &&
      leftIdentity.token === rightIdentity.token,
    );
  }
  const leftDocumentId = strictConsentDocumentIdentity(leftUrl);
  return leftDocumentId !== null && leftDocumentId === strictConsentDocumentIdentity(rightUrl);
}

function strictConsentDocumentIdentity(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return null;
    url.hash = "";
    if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString();
  } catch {
    return null;
  }
}

function normalizeConsentControlIdentityLabel(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

/** Historical negative basis strings remain in the observation trail. They
 * must not trigger replacement of a newer, complete same-document positive
 * capture. This is capture scheduling only, never an assessment fallback. */
export function hasCurrentPositiveConsentGeometry(
  geometry: ConsentControlGeometryArtifact | undefined, pageUrl: string, documentToken: string | undefined,
): boolean {
  return Boolean(geometry && documentToken && geometry.documentIdentity?.source === "cdp_loader_id" &&
    geometry.documentIdentity.token === documentToken && geometry.pageUrl === pageUrl &&
    geometry.controlInspection?.structuralCoverage === "complete" &&
    hasConfirmedFirstLayerGeometryControls(geometry));
}

/** Preserve a unique fresh native selector when a DOM inventory named only
 * the element type. The report's coverage and the live click proof stay separate. */
function reconcileGenericNativeChoiceSelectors(
  current: ConsentUiObservation,
  geometryObservation: ConsentUiObservation,
  geometry: ConsentControlGeometryArtifact,
  scanStartedAtMs: number,
): ConsentUiObservation {
  if (current.documentIdentity?.source !== "cdp_loader_id" ||
      !sameDocumentCaptureBinding({url: current.documentUrl ?? "", documentIdentity: current.documentIdentity},
        {url: geometry.pageUrl, documentIdentity: geometry.documentIdentity}) ||
      !Number.isFinite(Date.parse(geometry.capturedAt)) ||
      Date.parse(geometry.capturedAt) < scanStartedAtMs + current.observedAtMs ||
      current.layerInspected !== "first_layer" || current.captureStatus !== "observed" ||
      !current.captureDiagnostics?.completedChannels.includes("dom_inventory") ||
      current.captureDiagnostics.timedOutChannels.length || current.captureDiagnostics.failedChannels.length ||
      current.inventoryDiagnostics?.blockingInaccessibleFrameCount) return current;
  const inspection = verifyConsentControlInspection(geometry.controlInspection, geometry.candidates);
  if (inspection?.structuralCoverage !== "complete") return current;

  // The inventory caps labels at 120 characters. Match the complete,
  // independently verified close caption to that same bounded representation.
  const dismiss = geometry.candidates.find(candidate =>
    candidate.classifierReasonCodes.includes("borlabs_explanatory_close") &&
    candidate.frameContext.frameKind === "main_frame" && candidate.frameContext.frameUrl === geometry.pageUrl &&
    inspection.candidates.some(row => row.candidateId === candidate.candidateId && row.role === "dismiss"));
  const inventory = current.controls.filter(control => !(dismiss && control.actionType === "reject_all" &&
    control.tagName === dismiss.tagName && control.selectorHint === dismiss.selectorHint &&
    (control.label === dismiss.label || control.label === dismiss.label.slice(0, 120))));
  const controls = inventory.map(control => {
    if (control.tagName !== "button" || control.selectorHint !== "button" || control.domBinding ||
        control.visible !== true || !isConsentControlInteractionEligible(control) ||
        (control.actionType !== "accept_all" && control.actionType !== "reject_all") ||
        inventory.filter(other => other.visible && other.actionType === control.actionType).length !== 1) return control;
    const isAccept = control.actionType === "accept_all";
    const matches = geometry.candidates.filter(candidate => candidate.actionType === control.actionType &&
      candidate.layer === "first_layer" && candidate.decisionStatus === "confirmed_visible");
    if (matches.length !== 1) return control;
    const match = matches[0]!;
    if (match.frameContext.frameKind !== "main_frame" || match.frameContext.frameUrl !== geometry.pageUrl ||
        match.tagName !== "button" || !match.selectorHint || match.selectorHint === "button" ||
        match.label !== control.label || (match.ariaLabel && match.ariaLabel !== control.label) ||
        match.consentContextConfirmed !== true || !match.enabled || !match.intersectsViewport || !match.occlusion.center ||
        (isAccept ? match.exactNativeAcceptSelectorVerified !== true : match.exactNativeRejectSelectorVerified !== true) ||
        !inspection.candidates.some(row => row.candidateId === match.candidateId && row.role === "decision" &&
          !row.unresolvedIntents.includes(isAccept ? "accept" : "reject")) ||
        !geometryObservation.controls.some(row => row.actionType === control.actionType &&
          row.label === control.label && row.selectorHint === match.selectorHint)) return control;
    return {...control, selectorHint: match.selectorHint, consentContextEvidence: "local_surface" as const};
  });
  return controls.length === current.controls.length && controls.every((control, index) => control === current.controls[index])
    ? current : {...current, controls};
}

export function reconcileConsentUiObservationWithCompletedGeometry(input: {
  artifactPath?: string;
  current: ConsentUiObservation;
  geometry: ConsentControlGeometryArtifact;
  geometryAccessLoaded: boolean;
  pageUrl: string;
  scanStartedAtMs: number;
  text?: string;
}): ConsentUiObservation {
  const geometryComplete =
    input.geometryAccessLoaded &&
    input.geometry.summary.confidence > 0 &&
    input.geometry.pageUrl !== "about:blank" &&
    input.geometry.viewport.width > 0 &&
    input.geometry.viewport.height > 0;
  if (!geometryComplete) {
    return annotateConsentUiObservation({
      ...input.current,
      inventoryOutcome: input.current.inventoryOutcome === "complete_with_controls"
        ? "complete_with_controls"
        : "geometry_unavailable",
    }, "geometry:incomplete_not_authoritative");
  }

  const geometryDocumentToken = input.geometry.documentIdentity?.token;
  const currentDocumentToken = input.current.documentIdentity?.token;
  const tokenMismatch = Boolean(
    geometryDocumentToken &&
    currentDocumentToken &&
    geometryDocumentToken !== currentDocumentToken,
  );
  const tokenMatched = Boolean(
    geometryDocumentToken &&
    currentDocumentToken &&
    geometryDocumentToken === currentDocumentToken,
  );
  const geometryDocument = strictConsentDocumentIdentity(input.geometry.pageUrl);
  const currentDocument = strictConsentDocumentIdentity(input.pageUrl);
  if (tokenMismatch || (!tokenMatched && geometryDocument && currentDocument && geometryDocument !== currentDocument)) {
    return {
      ...input.current,
      captureStatus: "incomplete",
      inventoryOutcome: "document_mismatch",
      captureDiagnostics: {
        completedChannels: unique([
          ...(input.current.captureDiagnostics?.completedChannels ?? []),
          "geometry",
        ]) as NonNullable<ConsentUiObservation["captureDiagnostics"]>["completedChannels"],
        timedOutChannels: input.current.captureDiagnostics?.timedOutChannels ?? [],
        failedChannels: input.current.captureDiagnostics?.failedChannels ?? [],
      },
      basis: unique([
        ...input.current.basis,
        "geometry:document_mismatch_not_authoritative",
      ]),
      inventoryDiagnostics: {
        candidateContainerCount: input.current.inventoryDiagnostics?.candidateContainerCount ?? 0,
        candidateControlCount: input.current.inventoryDiagnostics?.candidateControlCount ?? 0,
        retainedControlCount: input.current.inventoryDiagnostics?.retainedControlCount ??
          input.current.controls.length,
        inventorySources: input.current.inventoryDiagnostics?.inventorySources ?? [],
        candidateLabels: input.current.inventoryDiagnostics?.candidateLabels ?? [],
        rejectionReasons: input.current.inventoryDiagnostics?.rejectionReasons ?? [],
        timingMarkers: unique([
          ...(input.current.inventoryDiagnostics?.timingMarkers ?? []),
          "geometry_document_mismatch",
        ]),
      },
    };
  }

  const conflictingGeometryCandidates = input.geometry.candidates.filter((candidate) =>
    candidate.classifierReasonCodes.includes("visible_accessible_intent_conflict")
  );
  if (conflictingGeometryCandidates.length > 0) {
    const conflictingLabels = new Set(conflictingGeometryCandidates.flatMap((candidate) => [
      candidate.label,
      candidate.ariaLabel,
    ]).filter((label): label is string => Boolean(label)).map(normalizeConsentControlIdentityLabel));
    const retainedControls = input.current.controls.filter((control) =>
      !conflictingLabels.has(normalizeConsentControlIdentityLabel(control.label))
    );
    const conflictControls: ConsentUiObservation["controls"] = conflictingGeometryCandidates.map((candidate) => ({
      actionType: "other",
      artifactRef: input.artifactPath,
      classifierReasonCodes: candidate.classifierReasonCodes,
      confidence: candidate.classifierConfidence,
      label: candidate.label.slice(0, 120),
      matchStrength: candidate.matchStrength as ConsentUiObservation["controls"][number]["matchStrength"],
      matchedLocale: candidate.matchedLocale as ConsentUiObservation["controls"][number]["matchedLocale"],
      matchedTerm: candidate.matchedTerm,
      placementType: candidate.placementType,
      presentationType: candidate.presentationType,
      role: candidate.role,
      selectorHint: candidate.selectorHint,
      tagName: candidate.tagName.slice(0, 32),
      visible: true,
    }));
    const controls = uniqueConsentObservationControls([
      ...retainedControls,
      ...conflictControls,
    ]);
    return annotateConsentUiObservation({
      ...input.current,
      acceptControlObserved: controls.some((control) => control.visible !== false && control.actionType === "accept_all"),
      rejectControlObserved: controls.some((control) => control.visible !== false && control.actionType === "reject_all"),
      managePreferencesControlObserved: controls.some((control) => control.actionType === "manage_preferences"),
      captureStatus: "incomplete",
      inventoryOutcome: "partial",
      controls,
      visibleChoiceLabels: unique(controls.map((control) => control.label)).slice(0, 24),
      captureDiagnostics: {
        completedChannels: unique([
          ...(input.current.captureDiagnostics?.completedChannels ?? []),
          "geometry",
        ]) as NonNullable<ConsentUiObservation["captureDiagnostics"]>["completedChannels"],
        timedOutChannels: input.current.captureDiagnostics?.timedOutChannels ?? [],
        failedChannels: input.current.captureDiagnostics?.failedChannels ?? [],
      },
    }, "geometry:visible_accessible_intent_conflict");
  }

  const confirmedGeometryControlKeys = new Set(
    input.geometry.candidates
      .filter((candidate) =>
        isAroGeometryAction(candidate.actionType) &&
        candidate.layer === "first_layer" &&
        candidate.decisionStatus === "confirmed_visible"
      )
      .flatMap((candidate) => [candidate.label, candidate.ariaLabel]
        .filter((label): label is string => Boolean(label))
        .map((label) =>
          `${candidate.actionType}:${normalizeConsentControlIdentityLabel(label)}`
        )),
  );
  const explicitlyHiddenStructuredControlKeys = new Set(
    input.geometry.candidates
      .filter((candidate) =>
        isAroGeometryAction(candidate.actionType) &&
        candidate.layer === "first_layer" &&
        candidate.decisionStatus === "hidden" &&
        (
          candidate.boundingBox.width <= 0 ||
          candidate.boundingBox.height <= 0 ||
          !candidate.intersectsViewport ||
          candidate.computedStyle.display === "none" ||
          candidate.computedStyle.visibility === "hidden" ||
          candidate.computedStyle.visibility === "collapse" ||
          candidate.computedStyle.pointerEvents === "none"
        )
      )
      .flatMap((candidate) => [candidate.label, candidate.ariaLabel]
        .filter((label): label is string => Boolean(label))
        .map((label) =>
          `${candidate.actionType}:${normalizeConsentControlIdentityLabel(label)}`
        ))
      .filter((key) => !confirmedGeometryControlKeys.has(key)),
  );
  const explicitlyHiddenStructuredControls = input.current.controls.filter((control) =>
    explicitlyHiddenStructuredControlKeys.has(
      `${control.actionType}:${normalizeConsentControlIdentityLabel(control.label)}`,
    )
  );
  if (explicitlyHiddenStructuredControls.length > 0) {
    const retainedControls = input.current.controls.filter((control) =>
      !explicitlyHiddenStructuredControlKeys.has(
        `${control.actionType}:${normalizeConsentControlIdentityLabel(control.label)}`,
      )
    );
    const geometryObservation = consentUiObservationFromConfirmedGeometryControls({
      artifactPath: input.artifactPath,
      geometry: input.geometry,
      scanStartedAtMs: input.scanStartedAtMs,
      text: input.text,
    });
    const reconciled = geometryObservation
      ? mergeConsentUiObservations(
          { ...input.current, controls: retainedControls },
          geometryObservation,
          "geometry:confirmed_first_layer_controls",
        )
      : { ...input.current, controls: retainedControls };
    const controls = reconciled.controls;
    return annotateConsentUiObservation({
      ...reconciled,
      acceptControlObserved: controls.some((control) => control.visible !== false && control.actionType === "accept_all"),
      rejectControlObserved: controls.some((control) => control.visible !== false && control.actionType === "reject_all"),
      managePreferencesControlObserved: controls.some((control) => control.actionType === "manage_preferences"),
      captureStatus: "incomplete",
      inventoryOutcome: "partial",
      controls,
      visibleChoiceLabels: unique(controls.map((control) => control.label)).slice(0, 24),
      captureDiagnostics: {
        completedChannels: unique([
          ...(reconciled.captureDiagnostics?.completedChannels ?? []),
          "geometry",
        ]) as NonNullable<ConsentUiObservation["captureDiagnostics"]>["completedChannels"],
        timedOutChannels: reconciled.captureDiagnostics?.timedOutChannels ?? [],
        failedChannels: reconciled.captureDiagnostics?.failedChannels ?? [],
      },
      inventoryDiagnostics: {
        candidateContainerCount: input.current.inventoryDiagnostics?.candidateContainerCount ?? 0,
        candidateControlCount: input.current.inventoryDiagnostics?.candidateControlCount ?? 0,
        retainedControlCount: controls.length,
        inventorySources: input.current.inventoryDiagnostics?.inventorySources ?? [],
        candidateLabels: input.current.inventoryDiagnostics?.candidateLabels ?? [],
        rejectionReasons: [
          ...(input.current.inventoryDiagnostics?.rejectionReasons ?? []),
          ...((input.current.inventoryDiagnostics?.rejectionReasons ?? []).includes("hidden")
            ? []
            : ["hidden" as const]),
        ].slice(0, 24),
        timingMarkers: unique([
          ...(input.current.inventoryDiagnostics?.timingMarkers ?? []),
          ...explicitlyHiddenStructuredControls.map((control) =>
            `geometry_explicitly_hidden:${control.actionType}:${control.label}`
          ),
        ]).slice(0, 24),
      },
    }, "geometry:structured_control_explicitly_hidden");
  }

  const geometryObservation = consentUiObservationFromConfirmedGeometryControls({
    artifactPath: input.artifactPath,
    geometry: input.geometry,
    scanStartedAtMs: input.scanStartedAtMs,
    text: input.text,
  });
  if (geometryObservation) {
    return mergeConsentUiObservations(
      reconcileGenericNativeChoiceSelectors(input.current, geometryObservation, input.geometry, input.scanStartedAtMs),
      geometryObservation,
      "geometry:confirmed_first_layer_controls",
    );
  }

  const completedChannels = unique([
    ...(input.current.captureDiagnostics?.completedChannels ?? []),
    "geometry",
  ]) as NonNullable<ConsentUiObservation["captureDiagnostics"]>["completedChannels"];
  const unresolvedDecision = hasUnresolvedConsentDecision(input.geometry);
  const completedSettledEmptyInventory =
    !unresolvedDecision && input.current.documentReadyState !== "loading" &&
    input.current.controls.length === 0 &&
    input.current.inventoryOutcome === "complete_empty" &&
    (input.current.captureDiagnostics?.completedChannels ?? []).some((channel) =>
      channel === "dom_inventory" || channel === "accessibility_tree"
    ) &&
    (input.current.captureDiagnostics?.timedOutChannels.length ?? 0) === 0 &&
    (input.current.captureDiagnostics?.failedChannels.length ?? 0) === 0 &&
    input.current.basis.some((basis) =>
      basis === "settled_control_inventory_completed" ||
      basis === "recapture:paired_settled_frame_completed_without_first_layer_controls" ||
      basis === "inventory:paired_settled_frame_completed"
    ) &&
    Boolean(input.geometry.screenshotArtifactRef) &&
    !hasVisibleFirstLayerConsentGeometrySurface(input.geometry) &&
    (
      (input.current.captureStatus === "no_evidence" && !input.current.likelyPresent) ||
      hasOnlyRejectedNonSurfaceConsentCandidates(input.current)
    );
  return annotateConsentUiObservation(
    {
      ...input.current,
      captureStatus: completedSettledEmptyInventory
        ? "no_evidence"
        : input.current.captureStatus,
      likelyPresent: completedSettledEmptyInventory
        ? false
        : input.current.likelyPresent,
      basis: unique([...input.current.basis, ...(unresolvedDecision ? [UNRESOLVED_CONSENT_DECISION] : [])]),
      inventoryOutcome:
        unresolvedDecision || input.current.inventoryOutcome === "partial" || input.current.inventoryOutcome === "timed_out" ? "partial" : input.current.inventoryOutcome === "frame_inaccessible"
          ? "frame_inaccessible"
          : input.current.controls.length > 0
            ? "complete_with_controls"
            : completedChannels.includes("dom_inventory") && input.current.documentReadyState !== "loading"
              ? "complete_empty"
              : input.current.documentReadyState === "loading" ? "partial" : input.current.inventoryOutcome,
      captureDiagnostics: {
        completedChannels,
        timedOutChannels: (input.current.captureDiagnostics?.timedOutChannels ?? [])
          .filter((channel) => channel !== "geometry"),
        failedChannels: (input.current.captureDiagnostics?.failedChannels ?? [])
          .filter((channel) => channel !== "geometry"),
      },
    },
    completedSettledEmptyInventory && input.geometry.cmp.detected
      ? "geometry:hidden_cmp_markup_separated_from_visible_surface"
      : completedSettledEmptyInventory
        ? "geometry:no_visible_consent_surface"
        : input.current.controls.length > 0
      ? "geometry:did_not_corroborate_structured_controls"
      : "geometry:no_visible_first_layer_controls",
  );
}

export function finalizeBoundedSameSessionConsentPacket(input: {
  artifactPath: string;
  current: ConsentUiObservation;
  geometry: ConsentControlGeometryArtifact;
  pageUrl: string;
  recoveryInventory: ConsentUiObservation;
  scanStartedAtMs: number;
}): ConsentUiObservation {
  const completedRecoveryInventory = annotateConsentInventoryTimingMarkers({
    ...input.recoveryInventory,
    basis: unique([
      ...input.recoveryInventory.basis,
      ...(input.recoveryInventory.inventoryOutcome === "complete_empty"
        ? ["settled_control_inventory_completed"]
        : []),
      "recovery:bounded_same_session_inventory_completed",
    ]),
  }, ["bounded_same_session_frame_inventory_completed"]);
  const reconciledRecoveryInventory =
    input.current.controls.length > 0 &&
      isSameBrowserDocumentOrExactUrl(
        input.current.documentUrl,
        input.current.documentIdentity,
        completedRecoveryInventory.documentUrl,
        completedRecoveryInventory.documentIdentity,
      )
      ? mergeConsentUiObservations(
        input.current,
        completedRecoveryInventory,
        "recovery:bounded_same_session_inventory_completed",
      )
      : completedRecoveryInventory;
  const geometryReconciled = reconcileConsentUiObservationWithCompletedGeometry({
    artifactPath: input.artifactPath,
    current: reconciledRecoveryInventory,
    geometry: input.geometry,
    geometryAccessLoaded: true,
    pageUrl: input.pageUrl,
    scanStartedAtMs: input.scanStartedAtMs,
    text: input.recoveryInventory.textExcerpt,
  });
  const geometryPacketCompleted =
    geometryReconciled.captureStatus !== "incomplete" &&
    (
      geometryReconciled.inventoryOutcome === "complete_empty" ||
      geometryReconciled.inventoryOutcome === "complete_with_controls"
    ) &&
    (geometryReconciled.captureDiagnostics?.timedOutChannels.length ?? 0) === 0 &&
    (geometryReconciled.captureDiagnostics?.failedChannels.length ?? 0) === 0 &&
    (geometryReconciled.inventoryDiagnostics?.blockingInaccessibleFrameCount ?? 0) === 0;
  const outcome: NonNullable<ConsentUiObservation["boundedSameSessionRecoveryOutcome"]> =
    geometryPacketCompleted ? "completed" : "geometry_incomplete";
  return {
    ...annotateConsentUiObservation(
      geometryReconciled,
      `recovery:bounded_same_session_consent_packet_${outcome}`,
    ),
    boundedSameSessionRecoveryOutcome: outcome,
    evidenceRefs: uniqueEvidenceRefs([
      ...geometryReconciled.evidenceRefs,
      {
        artifactId: "consent_control_geometry",
        eventType: "consent_control_geometry",
        label: "Bounded final same-session consent-control geometry evidence",
        path: input.artifactPath,
        refId: "consent_control_geometry_evidence",
      },
    ]),
  };
}

export function consentUiObservationFromConfirmedGeometryControls(input: {
  artifactPath?: string;
  geometry: ConsentControlGeometryArtifact;
  scanStartedAtMs: number;
  text?: string;
}): ConsentUiObservation | null {
  const text = [
    input.text,
    ...input.geometry.containers.map((container) => container.textExcerpt),
  ].filter(Boolean).join(" ").slice(0, 12_000);
  if (
    input.geometry.cmp.detected !== true &&
    !GEOMETRY_CONSENT_OBSERVATION_CONTEXT_PATTERN.test(text)
  ) {
    return null;
  }

  const controls = input.geometry.candidates
    .flatMap((candidate): ConsentUiObservation["controls"] => {
      const actionType = candidate.actionType;
      if (
        (!isAroGeometryAction(actionType) && actionType !== "do_not_sell_share") ||
        (actionType === "do_not_sell_share" && !["button", "a"].includes(candidate.tagName.toLowerCase())) ||
        !isConsentControlInteractionEligible(candidate) ||
        // The bundle's simple control row cannot retain category-state proof.
        // Composite selected-only observations stay in the verified geometry
        // packet and are assessed there, never copied as an unqualified Reject.
        candidate.classifierReasonCodes.includes("initial_necessary_only_selection_observed") ||
        candidate.layer !== "first_layer" ||
        candidate.decisionStatus !== "confirmed_visible" ||
        isCompositeConfirmedGeometryControl(candidate, input.geometry.candidates)
      ) {
        return [];
      }
      return [{
        actionType,
        classifierRegistryVersion: candidate.classifierRegistryVersion,
        linkDestination: candidate.linkDestination,
        classifierReasonCodes: candidate.classifierReasonCodes,
        labelBinding: candidate.labelBinding,
        label: candidate.label.slice(0, 120),
        matchStrength: candidate.matchStrength as ConsentUiObservation["controls"][number]["matchStrength"],
        matchedLocale: candidate.matchedLocale as ConsentUiObservation["controls"][number]["matchedLocale"],
        matchedTerm: candidate.matchedTerm,
        placementType: candidate.placementType,
        presentationType: candidate.presentationType,
        role: candidate.role,
        selectorHint: candidate.selectorHint,
        tagName: candidate.tagName.slice(0, 32),
        semanticallyInteractive: candidate.semanticallyInteractive,
        ...(candidate.consentContextConfirmed === true ? {consentContextEvidence:"local_surface" as const} : {}),
        visible: true,
      }];
    })
    .filter((control) => control.label.length > 0);

  if (controls.length === 0) {
    return null;
  }

  const observation = buildConsentUiObservationFromEvidence({
    controls,
    documentIdentity: input.geometry.documentIdentity,
    documentUrl: input.geometry.pageUrl,
    fallbackBasis: ["geometry:confirmed_first_layer_controls"],
    scanStartedAtMs: input.scanStartedAtMs,
    text: [
      text,
      ...controls.map((control) => control.label),
    ].filter(Boolean).join(" ").slice(0, 12_000),
  });
  const geometryCapturedAtMs = Date.parse(input.geometry.capturedAt);
  if (Number.isFinite(geometryCapturedAtMs) && geometryCapturedAtMs >= input.scanStartedAtMs) {
    // Materializing retained geometry is not a new browser observation.
    observation.observedAtMs = geometryCapturedAtMs - input.scanStartedAtMs;
  }
  observation.inventoryOutcome = hasUnresolvedConsentDecision(input.geometry) ? "partial" : "complete_with_controls";
  if (hasUnresolvedConsentDecision(input.geometry)) observation.basis.push(UNRESOLVED_CONSENT_DECISION);
  observation.captureDiagnostics = {
    completedChannels: ["geometry"],
    timedOutChannels: [],
    failedChannels: [],
  };
  observation.evidenceRefs = [{
    artifactId: "consent_control_geometry",
    eventType: "consent_control_geometry",
    label: "Confirmed visible first-layer consent controls from bounded geometry evidence",
    path: input.artifactPath,
    refId: "consent_control_geometry_evidence",
  }];
  return observation;
}

function isCompositeConfirmedGeometryControl(
  candidate: ConsentControlGeometryArtifact["candidates"][number],
  candidates: ConsentControlGeometryArtifact["candidates"],
): boolean {
  if (hasMultipleCanonicalConsentIntents(candidate.label)) {
    return true;
  }
  if (["button", "a", "input", "select", "textarea"].includes(candidate.tagName.toLowerCase())) {
    return false;
  }

  return candidates.some((other) =>
    other.candidateId !== candidate.candidateId &&
    isAroGeometryAction(other.actionType) &&
    other.layer === "first_layer" &&
    other.decisionStatus === "confirmed_visible" &&
    geometryBoxContains(candidate.boundingBox, other.boundingBox)
  );
}

function geometryBoxContains(
  parent: ConsentControlGeometryArtifact["candidates"][number]["boundingBox"],
  child: ConsentControlGeometryArtifact["candidates"][number]["boundingBox"],
): boolean {
  if (parent.width <= 0 || parent.height <= 0 || child.width <= 0 || child.height <= 0) {
    return false;
  }
  const tolerancePx = 1;
  const parentArea = parent.width * parent.height;
  const childArea = child.width * child.height;
  return childArea < parentArea * 0.98 &&
    child.left >= parent.left - tolerancePx &&
    child.right <= parent.right + tolerancePx &&
    child.top >= parent.top - tolerancePx &&
    child.bottom <= parent.bottom + tolerancePx;
}

async function recaptureConsentGeometryAfterBoundedScroll(
  page: Page,
  geometry: ConsentControlGeometryArtifact,
  options: {
    screenshotArtifactRef?: string;
  },
): Promise<ConsentControlGeometryArtifact | null> {
  const target = geometry.candidates
    .filter((candidate) =>
      isAroGeometryAction(candidate.actionType) &&
      candidate.layer === "first_layer" &&
      (
        (
          candidate.decisionStatus === "clipped" &&
          candidate.reasons.includes("clipped_by_scrollable_ancestor") &&
          Boolean(candidate.scrollableAncestor?.selectorHint)
        ) ||
        (
          candidate.decisionStatus === "dom_present_not_visible" &&
          candidate.reasons.includes("outside_viewport")
        )
      ) &&
      candidate.boundingBox.width > 0 &&
      candidate.boundingBox.height > 0
    )
    .sort((left, right) =>
      (left.decisionStatus === "clipped" ? 0 : 1) -
        (right.decisionStatus === "clipped" ? 0 : 1) ||
      left.boundingBox.top - right.boundingBox.top
    )[0];
  if (!target) {
    return null;
  }

  const targetFrame = target.frameContext.frameKind === "main_frame"
    ? page.mainFrame()
    : page.frames().find((frame) => frame.url() === target.frameContext.frameUrl);
  if (!targetFrame) {
    return null;
  }

  const didScroll = target.decisionStatus === "clipped" && target.scrollableAncestor?.selectorHint
    ? await targetFrame.evaluate(({ ancestorSelector, controlSelector }) => {
        const ancestor = document.querySelector(ancestorSelector);
        const control = document.querySelector(controlSelector);
        if (!(ancestor instanceof HTMLElement) || !(control instanceof HTMLElement)) {
          return false;
        }
        const before = ancestor.scrollTop;
        const ancestorRect = ancestor.getBoundingClientRect();
        const controlRect = control.getBoundingClientRect();
        const relativeTop = controlRect.top - ancestorRect.top + ancestor.scrollTop;
        const maxTop = Math.max(0, ancestor.scrollHeight - ancestor.clientHeight);
        ancestor.scrollTop = Math.max(
          0,
          Math.min(maxTop, relativeTop - Math.max(16, ancestor.clientHeight / 2 - controlRect.height / 2)),
        );
        return Math.abs(ancestor.scrollTop - before) > 4;
      }, {
        ancestorSelector: target.scrollableAncestor.selectorHint,
        controlSelector: target.selectorHint,
      }).catch(() => false)
    : await targetFrame.evaluate((top) => {
        const before = window.scrollY;
        const maxTop = Math.max(0, (document.scrollingElement?.scrollHeight ?? document.body.scrollHeight) - window.innerHeight);
        const nextTop = Math.max(0, Math.min(maxTop, top - 96));
        window.scrollTo(0, nextTop);
        return Math.abs(window.scrollY - before) > 4;
      }, target.boundingBox.top).catch(() => false);

  if (!didScroll) {
    return null;
  }

  await page.waitForTimeout(350).catch(() => undefined);
  const recaptured = await captureConsentControlGeometry(page, {
    documentIdentity: currentBrowserDocumentIdentity(page),
    screenshotArtifactRef: options.screenshotArtifactRef,
    timeoutMs: 2_000,
  });
  return mergeConsentGeometryCaptures(geometry, recaptured);
}

function mergeConsentGeometryCaptures(
  before: ConsentControlGeometryArtifact,
  after: ConsentControlGeometryArtifact,
): ConsentControlGeometryArtifact {
  if (
    before.documentIdentity?.token &&
    after.documentIdentity?.token &&
    before.documentIdentity.token !== after.documentIdentity.token
  ) {
    return {
      ...after,
      summary: {
        ...after.summary,
        limitations: unique([
          ...after.summary.limitations,
          "document_identity_transition_discarded_other_document_geometry",
        ]).slice(0, 12),
      },
    };
  }
  const candidates = [...before.candidates, ...after.candidates]
    .sort((left, right) =>
      (left.decisionStatus === "confirmed_visible" ? 0 : 1) -
      (right.decisionStatus === "confirmed_visible" ? 0 : 1)
    )
    .filter((candidate, index, all) =>
      all.findIndex((other) =>
        other.actionType === candidate.actionType &&
        other.normalizedLabel === candidate.normalizedLabel &&
        other.selectorHint === candidate.selectorHint &&
        other.frameContext.frameUrl === candidate.frameContext.frameUrl
      ) === index
    )
    .slice(0, 96);
  const confirmed = candidates.filter((candidate) =>
    candidate.layer === "first_layer" &&
    candidate.decisionStatus === "confirmed_visible"
  );
  const limitations = candidates
    .filter((candidate) =>
      isAroGeometryAction(candidate.actionType) &&
      candidate.decisionStatus !== "confirmed_visible"
    )
    .map((candidate) => `${candidate.actionType}:${candidate.label}:${candidate.decisionStatus}`)
    .slice(0, 12);
  const cmp = after.cmp.confidence >= before.cmp.confidence ? after.cmp : before.cmp;
  return {
    ...after,
    // A union of captures is not the exact inventory inspected by either
    // packet. Preserve the existing whole-inventory assessment path without
    // attaching one capture's per-control proof to a different candidate set.
    controlInspection: undefined,
    cmp,
    containers: [...before.containers, ...after.containers]
      .filter((container, index, all) =>
        all.findIndex((other) =>
          other.selectorHint === container.selectorHint &&
          other.textExcerpt === container.textExcerpt
        ) === index
      )
      .slice(0, 24),
    candidates,
    summary: {
      firstLayerAccept: confirmed.some((candidate) => candidate.actionType === "accept_all"),
      firstLayerReject: confirmed.some((candidate) => candidate.actionType === "reject_all"),
      firstLayerOptions: confirmed.some((candidate) => candidate.actionType === "manage_preferences"),
      cmpDetected: cmp.detected,
      cmpName: cmp.name,
      confidence: confirmed.length > 0
        ? Math.max(before.summary.confidence, after.summary.confidence, 0.77)
        : Math.max(before.summary.confidence, after.summary.confidence),
      limitations,
    },
  };
}

async function captureConsentGeometryProofScreenshot(
  page: Page,
  input: PreConsentRuntimeScannerInput,
  options: {
    screenshotErrors: string[];
    timeoutMs: number;
  },
): Promise<ScreenshotArtifact | null> {
  const screenshotPath = input.artifactWriter.artifactPath("screenshot-pre-consent-geometry-proof.png");
  const deadlineAtMs = Date.now() + Math.max(2, options.timeoutMs);
  // Reserve time for both capture mechanisms. This preserves the CDP and
  // Playwright attempts while preventing their timeouts from stacking.
  const cdpTimeoutMs = consentGeometryProofCdpBudget(options.timeoutMs);
  const cdpDocumentIdentityBeforeCapture = currentBrowserDocumentIdentity(page);
  try {
    await captureViewportScreenshotWithCdp(page, screenshotPath, cdpTimeoutMs);
    return consentGeometryProofScreenshotArtifact(
      input,
      page,
      screenshotPath,
      "primary_viewport_fallback",
      stableBrowserDocumentIdentity(cdpDocumentIdentityBeforeCapture, currentBrowserDocumentIdentity(page)),
    );
  } catch (error) {
    options.screenshotErrors.push(`Consent geometry proof fast screenshot failed: ${errorMessageFromUnknown(error)}`);
  }
  const playwrightDocumentIdentityBeforeCapture = currentBrowserDocumentIdentity(page);
  try {
    const playwrightTimeoutMs = Math.max(1, deadlineAtMs - Date.now());
    await page.screenshot({
      animations: "disabled",
      fullPage: false,
      path: screenshotPath,
      timeout: playwrightTimeoutMs,
    });
    return consentGeometryProofScreenshotArtifact(
      input,
      page,
      screenshotPath,
      "independent_visual_fallback_viewport",
      stableBrowserDocumentIdentity(playwrightDocumentIdentityBeforeCapture, currentBrowserDocumentIdentity(page)),
    );
  } catch (error) {
    options.screenshotErrors.push(`Consent geometry proof Playwright screenshot failed: ${errorMessageFromUnknown(error)}`);
    return null;
  }
}

function consentGeometryProofScreenshotArtifact(
  input: PreConsentRuntimeScannerInput,
  page: Page,
  screenshotPath: string,
  captureMethod: ScreenshotArtifact["captureMethod"],
  documentIdentity?: BrowserDocumentIdentity,
): ScreenshotArtifact {
  return {
    artifactId: "screenshot_pre_consent_geometry_proof",
    capturedAtMs: elapsed(input.scanStartedAtMs),
    captureMethod,
    path: screenshotPath,
    url: page.url(),
    documentIdentity,
    pagePhase: "network_idle",
    consentStateAtTime: "pre_consent",
  };
}

async function writeConsentGeometryNoGoArtifact(
  artifactWriter: ArtifactWriter,
  normalizedUrl: string,
  errorMessage: string,
  httpStatus: number | undefined,
): Promise<void> {
  await artifactWriter.writeJsonArtifact("ConsentControlGeometryEvidence.json", {
    artifactVersion: "consent_control_geometry.v1",
    sourceScanner: "consent_control_geometry_diagnostic",
    pageUrl: normalizedUrl,
    capturedAt: new Date().toISOString(),
    viewport: {
      width: 0,
      height: 0,
    },
    cmp: {
      detected: false,
      confidence: 0,
      reasonCodes: [],
      matchedSignals: [],
      detections: [],
    },
    containers: [],
    candidates: [],
    summary: {
      firstLayerAccept: false,
      firstLayerReject: false,
      firstLayerOptions: false,
      cmpDetected: false,
      confidence: 0,
      limitations: ["A/R/O not evaluated because page access did not reach a loaded pre-consent state."],
    },
    access: classifyConsentGeometryAccess({
      errorMessage,
      httpStatus,
    }),
    egress: buildConsentGeometryEgressDiagnostic(),
    artifactOnly: true,
    productionFindingIntegration: false,
  });
}

async function retryPreConsentScreenshotInFreshContext(input: {
  browser: Browser;
  input: PreConsentRuntimeScannerInput;
  navigationUrl: string;
  screenshotErrors: string[];
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
}): Promise<{
  screenshot: ScreenshotArtifact;
  visualCapture: VisualCaptureSummary;
  consentUiObservation?: ConsentUiObservation;
  domSnapshot?: DomSnapshotArtifact;
} | null> {
  const screenshotPath = input.input.artifactWriter.artifactPath("screenshot-pre-consent.png");
  return recordTiming(
    input.timingBreakdown,
    "fresh-context screenshot retry",
    "One bounded screenshot-only retry in a fresh browser context after the primary page/context closed.",
    async () => {
      const retryContext = await createPassiveBrowserContext(
        input.browser,
        input.input.globalPrivacyControlEnabled === true,
      );
      try {
        await installConsentInventoryProbe(retryContext);
        for (const fulfiller of input.input.routeFulfillers ?? []) {
          await retryContext.route(fulfiller.urlPattern, async (route: Route) => {
            await route.fulfill({
              status: fulfiller.status ?? 200,
              contentType: fulfiller.contentType ?? "text/plain",
              body: fulfiller.body ?? "",
              headers: fulfiller.headers,
            });
          });
        }
        if (input.input.stubHeavyResources) {
          await retryContext.route("**/*", async (route) => {
            if (await maybeFulfillHeavyResource(route)) {
              return;
            }
            await route.continue();
          });
        }
        await installWebBotAuthRoute(retryContext);
        const retryPage = await retryContext.newPage();
        await retryPage.goto(input.navigationUrl, {
          waitUntil: "commit",
          timeout: Math.min(input.input.internalBudgetMs, input.input.screenshotTimeoutMs ?? 15_000),
        });
        await retryPage.waitForLoadState("domcontentloaded", { timeout: 1_500 }).catch(() => undefined);
        await retryPage.waitForLoadState("networkidle", { timeout: 1_000 }).catch(() => undefined);
        const capture = await capturePreConsentScreenshot(
          retryPage,
          screenshotPath,
          {
            captureMode: input.input.screenshotCaptureMode ?? "viewport_first",
            screenshotErrors: input.screenshotErrors,
            timeoutMs: Math.max(1_000, Math.min(input.input.screenshotTimeoutMs ?? 5_000, 15_000)),
          },
          {
            fullPage: "fresh_context_full_page",
            placeholder: "fresh_context_placeholder",
            viewportFallback: "fresh_context_viewport_fallback",
            viewportPrimary: "fresh_context_viewport_fallback",
          },
        );
        const domText = await retryPage.locator("body").innerText({ timeout: 2_000 }).catch(() => "");
        const domPath = domText
          ? await input.input.artifactWriter.writeTextArtifact(
            "dom-text-pre-consent.txt",
            domText.slice(0, 100_000),
          )
          : undefined;
        const documentLanguage = await readDeclaredDocumentLanguage(retryPage);
        const consentUiObservation = await detectConsentUi(
          retryPage,
          input.input.scanStartedAtMs,
          1_500,
        ).catch(() => undefined);
        if (consentUiObservation && domPath) {
          consentUiObservation.evidenceRefs = [
            { refId: "dom_text_pre_consent", artifactId: "dom_text_pre_consent", path: domPath },
          ];
        }
        return {
          screenshot: {
            artifactId: "screenshot_pre_consent",
            capturedAtMs: elapsed(input.input.scanStartedAtMs),
            captureMethod: capture.captureMethod,
            path: screenshotPath,
            url: retryPage.url(),
            pagePhase: "dom_content_loaded",
            consentStateAtTime: "pre_consent",
          },
          visualCapture: {
            ...visualCaptureFromScreenshotSummary(capture, screenshotPath),
            notes: unique([
              ...capture.notes,
              "Screenshot retained by a fresh-context retry after the primary page/context closed.",
            ]),
          },
          consentUiObservation,
          domSnapshot: domPath
            ? {
              artifactId: "dom_text_pre_consent",
              capturedAtMs: elapsed(input.input.scanStartedAtMs),
              path: domPath,
              url: retryPage.url(),
              ...(documentLanguage ? { documentLanguage } : {}),
              textExcerpt: domText.slice(0, 2_000),
              pagePhase: "dom_content_loaded",
              consentStateAtTime: "pre_consent",
            }
            : undefined,
        };
      } finally {
        await retryContext.close().catch(() => undefined);
      }
    },
    (result) => visualCaptureTimingOutcome(result.visualCapture),
  );
}

export function classifyVisualCaptureFailureReason(
  message: string,
): NonNullable<VisualCaptureSummary["failureReason"]> {
  const normalized = message.toLowerCase();
  if (/target crashed|renderer(?: process)? (?:has )?crashed|page crashed/.test(normalized)) {
    return "renderer_crash";
  }
  if (/browser has disconnected|browser process (?:has )?(?:crashed|closed)|browser closed/.test(normalized)) {
    return "browser_crash";
  }
  if (/target page, context or browser has been closed|page\/context closed|target closed|session closed/.test(normalized)) {
    return "page_closed";
  }
  if (/timeout|timed out/.test(normalized)) {
    return "screenshot_timeout";
  }
  if (/crash/.test(normalized)) {
    return "browser_crash";
  }
  return "unknown";
}

function boundedVisualCaptureNote(message: string): string {
  return message.replace(/\s+/g, " ").trim().slice(0, 180);
}

function errorMessageFromUnknown(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function uniqueEvidenceRefs<T extends { refId?: string; artifactId?: string; eventId?: string; path?: string }>(values: T[]): T[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.refId ?? value.artifactId ?? value.eventId ?? value.path;
    if (!key) {
      return true;
    }
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function safeEvidenceId(value: string): string {
  const normalized = value.replace(/[^a-z0-9_-]+/gi, "_").replace(/^_+|_+$/g, "");
  return (normalized || "unknown").slice(0, 80);
}

function elapsed(startMs: number): number {
  return Math.max(0, Date.now() - startMs);
}

let sequence = 0;
function nextId(prefix: string): string {
  sequence += 1;
  return `${prefix}_${sequence}`;
}
