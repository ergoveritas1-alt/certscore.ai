import type { BrowserPolicyLink } from "@certscore/contracts";
import { PolicyGuessStop } from "../policy-guess-stop.js";
import { retainedPolicyBodyDeclarations } from "../policy-body-declarations";
import { hasSubstantiveCookiePolicyText, isCookiePolicyAccessShell, isCookiePolicyDestination } from "../cookie-policy-content";
import { nonGoverningPolicyDocumentReason, type NonGoverningPolicyReason } from "../policy-document-purpose";
import { createPrivacyFrameContinuityProof } from "../privacy-frame-continuity";
import { buildPrivacyChoiceDiagnostics, createPrivacyChoiceDomDiagnostics } from "../privacy-choice-diagnostics";
import { canStartPolicyAnalysis, createPolicyAnalysisGate } from "../policy-analysis-gate";
import { boundedPdfText, pdfSourceLimitations } from "../policy-pdf-text";
import { locateCaliforniaReviewTopics } from "@certscore/contracts";
import { applyGoverningPolicySelection, mergePolicySurfaceObservations, canonicalPolicyUrlIdentity, policySurfaceObservationKey } from "../policy-surface-projection.js";
export { applyGoverningPolicySelection, mergePolicySurfaceObservations, canonicalPolicyUrlIdentity } from "../policy-surface-projection.js";
import {
  type ArtifactRef,
  privacyChoiceInspectionSchema,
  materializeSelfHiddenFrameInspection,
  classifyCaliforniaRightsMethod,
  californiaChoiceBarrierObservationSchema,
  findCaliforniaMandatoryAccountClause,
  type PrivacyChoiceInspection,
  extractPolicyUpdateDateText,
  decodeCommonHtmlEntities,
  article13DisclosureRejectReason as sharedArticle13DisclosureRejectReason,
  assessArticle13PolicyTextQuality,
  looksLikeArticle13CodeOrConfigText,


  classifyConsentSurfaceText,
  classifyConsentControlLabel,
  classifyGdprSupplementLink,
  classifyGdprTransparencyTopics,
  PERSONAL_CATEGORY_PURPOSE_RETENTION_PATTERN,
  type GdprTransparencyTopicMatch,
  classifyPrivacySurface,
  classifyLocalizedPolicyControllerScope,
  nonPolicyDocumentReason,
  hasSubstantiveProcessingPurposesEvidence,
  hasProcessingPurposeDataContext,
  NAMED_DATA_SERVICE_PURPOSE_PATTERN,
  STRUCTURED_DATA_PURPOSE_PATTERN,
  RESIDENCE_RELATIVE_TRANSFER_PATTERN,
  findGermanTransferDisclosure,
  findGermanOwnBasisStatement,
  findBoundedUsageOrRecruitmentPurpose,
  type DirectVsInferred,
  type EvidenceRef,
  isSupportedPrivacyEvidenceLocale,
  type PolicyCookieDisclosureObservation,
  type PolicySurfaceObservation,
  type PolicyPdfSourceCoverage,
  hasCompletePolicySourceCoverage,
  type PolicyNegativeSearchEvidence,
  type PrivacySurfaceClassification,
  type PrivacySurfaceMatchStrength,
  PRIVACY_EVIDENCE_LOCALE_REGISTRY,
  PRIVACY_SURFACE_PHRASE_REGISTRY,
  privacySurfacePathsForLocale,
  type ScanModuleRun,
  type SupportedPrivacyEvidenceLocale,
} from "@certscore/contracts";
import {
  getCrawlerUserAgent,
  isFreshPriorScanAccelerationSource,
} from "@website-signal-risk-scanner/shared";
import { chromium, type Browser, type Locator, type Page, type JSHandle } from "playwright";
import { createHash } from "node:crypto";
import { lookup, type LookupAddress } from "node:dns";
import { isIP } from "node:net";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import {
  brotliDecompressSync,
  gunzipSync,
  inflateSync,
} from "node:zlib";
import type { ArtifactWriter } from "../artifact-writer.js";
import {
  chromiumContextOptions,
  chromiumLaunchOptions,
  isAwsLambdaRuntime,
} from "../playwright-runtime.js";
import { configuredProxyServer, proxyFetch } from "../proxy-fetch.js";
import { abortReason, boundedCleanup, throwIfAborted } from "../abort.js";
import { getRegistrableDomainFromUrl } from "../domain-utils.js";
import { httpTransportFallbackUrl } from "../transport-fallback.js";
import { installWebBotAuthRoute } from "../web-bot-auth-routing.js";
import { installPublicNetworkGuardRoute } from "../public-network-guard.js";

import {
  CMP_POLICY_SCOPES, CMP_VENDOR_SCOPE_PATTERN, cmpPolicyProvenance,
  inspectCmpPolicyHtml, isCmpProviderPolicy, mergeCmpPolicyProvenance,
  readDidomiPublisherPolicy, didomiPolicyReference, type CmpPolicyReference,
} from "../cmp-policy-discovery.js";

const SOURCE_SCANNER = "policy_surface";
const SCENARIO = "policy_surface_review";
const MAX_CANDIDATES_TO_FETCH = 8;
const MAX_COMMON_PATH_CANDIDATES_TO_FETCH = 8;
const MAX_RENDERED_COMMON_PATH_LOW_QUALITY_FALLBACKS = 2;
const MAX_RENDERED_COMMON_PATH_FAILED_FETCH_FALLBACKS = 4;
const MAX_SECONDARY_CANDIDATES_TO_FETCH = 5;
const MAX_FAST_SECONDARY_CANDIDATES_TO_FETCH = 2;
const POLICY_FETCH_CONCURRENCY = 4;
const POLICY_RENDERED_FETCH_CONCURRENCY = 1;
const POLICY_FETCH_TIMEOUT_MS = 5_000;
const POLICY_SUPPLEMENTAL_FETCH_TIMEOUT_MS = 2_500;
// Owner-approved September 15: separate bounded page-declared text resolution,
// capped inside the existing policy-lane deadline (up to $15/month at 100k scans).
const POLICY_DECLARED_NOTICE_RESOLUTION_TIMEOUT_MS = 2_500;
// The policy module already has a five-second hard-deadline reserve. Use part
// of that existing reserve for one strong, actually observed privacy link
// that reached evaluation just after the soft budget; this does not extend
// the module's outer deadline or broaden common-path guessing.
const POLICY_PROTECTED_OBSERVED_FETCH_TIMEOUT_MS = 1_800;
const POLICY_PROTECTED_RENDERED_FETCH_TIMEOUT_MS = 8_000;
const POLICY_PROTECTED_RESERVE_MS = 4_500;
// Text resolution for a warmed policy document can legitimately consume most
// of eight seconds on a large notice. Preserve a bounded publication window so
// already-fetched evidence is not replaced by `skipped_budget` immediately
// before its observation is assembled.
const POLICY_CANDIDATE_PROCESSING_TIMEOUT_MS = 12_000;
const POLICY_CANDIDATE_PUBLICATION_GRACE_MS = 1_500;
const POLICY_FAST_RENDERED_DISCOVERY_TIMEOUT_MS = 10_000;
const MAX_RENDERED_POLICY_DISCOVERY_ELEMENTS = 1_000;
const MAX_RENDERED_POLICY_DISCOVERY_HTML_CHARS = 500_000;
const MAX_RENDERED_POLICY_DISCOVERY_TEXT_CHARS = 100_000;
export const POLICY_HOMEPAGE_FETCH_TIMEOUT_MS = 5_000;
const MAX_EXCERPT_CHARS = 6_000;
const MAX_NANO_POLICY_ANALYSIS_EXCERPT_CHARS = 40_000;
const MAX_POLICY_ANALYSIS_OPENING_CHARS = 4_000;
const MAX_POLICY_ANALYSIS_TOPIC_CHARS = 3_200;
const MIN_SUBSTANTIVE_POLICY_TEXT_CHARS = 2_500;
const MAX_CONSENT_SETTINGS_SHELL_TEXT_CHARS = 120;
const MAX_CANONICAL_POLICY_LINK_FETCHES = 2;
const MAX_POLICY_SURFACE_TEXT_ARTIFACT_CHARS = 256_000;
const MAX_POLICY_SURFACE_TEXT_ARTIFACT_TOTAL_CHARS = 1_000_000;
const MAX_FETCHED_TEXT_CHARS = 500_000;
const MAX_POLICY_TEXT_RESPONSE_BYTES = 2_500_000;
const MAX_POLICY_DECOMPRESSED_BYTES = 2_500_000;
const MAX_POLICY_PDF_BYTES = 2_500_000;
const MAX_POLICY_PDF_PAGES = 12;
const MAX_POLICY_FETCH_DIAGNOSTICS = 32;
const DEFAULT_POLICY_EXCERPT_KEYWORDS = [
  "personal data",
  "personal information",
  "personenbezogene daten",
  "données personnelles",
  "datos personales",
  "dati personali",
  "persoonsgegevens",
  "dane osobowe",
  "privacy policy",
  "privacy notice",
  "privacy reglement",
  "politique de confidentialité",
  "política de privacidad",
  "informativa sulla privacy",
  "privacybeleid",
  "polityka prywatności",
];

export interface PolicySurfaceScannerInput {
  url: string;
  normalizedUrl: string;
  /** Runtime-only cutoff for optional candidate recovery; never extends lane time. */
  candidateRecoveryDeadlineAtMs?: number;
  region?: string;
  scanStartedAtMs: number;
  internalBudgetMs: number;
  absoluteDeadlineAtMs?: number;
  artifactWriter: ArtifactWriter;
  browser?: Browser;
  enableNanoPolicyAssist?: boolean;
  nanoAssistProvider?: PolicyNanoAssistProvider;
  readBrowserPolicyLinks?: (signal: AbortSignal) => Promise<BrowserPolicyLink[]>;
  policySurfaceSeeds?: Array<{
    verifiedDocument?: true;
    confidence?: number;
    hintType: string;
    source: "prior_scan_hint" | "canonical_legal_surface_hint";
    sourceCompletedAt?: string;
    sourceScanId?: string;
    url: string;
  }>;
  discoveryMode?: "full" | "fast";
  /** Calibration contact ceiling; normal customer recovery is unchanged. */
  stopAfterAccessBlock?: boolean;
  /**
   * Ephemeral same-origin page used to establish the browser session before a
   * retained rendered policy link is retried. This is runtime-only recovery
   * context and is never projected as policy evidence.
   */
  renderedRecoverySessionPrimerUrl?: string;
  /**
   * Ephemeral retained-link context used only to reproduce the observed
   * same-session navigation path. It is not policy evidence or projected data.
   */
  renderedRecoveryLinkContexts?: RetainedRenderedPolicyLink[];
  /** Runtime-only same-session page; never retained as policy evidence. */
  renderedRecoveryPage?: Page;
  /** Published after the referenced excerpt or full document has been written. */
  onRetainedPolicyDocument?: (result: PolicySurfaceScannerResult) => void;
  signal?: AbortSignal;
}

export interface PolicySurfaceScannerResult {
  negativeSearchEvidence?: PolicyNegativeSearchEvidence;
  privacyChoiceInspection?: PrivacyChoiceInspection;
  moduleRun: ScanModuleRun;
  policySurfaceObservations: PolicySurfaceObservation[];
  artifactRefs: ArtifactRef[];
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

export function policySurfaceObservationsFromRetainedRenderedLinks(input: {
  links: RetainedRenderedPolicyLink[];
  evidenceRef?: EvidenceRef;
}): PolicySurfaceObservation[] {
  const observations = policySurfaceCandidatesFromRetainedRenderedLinks(input.links).map((candidate) =>
    observationFromCandidate(candidate, {
      status: "observed",
      confidence: Math.max(
        candidate.deterministicMatchStrength === "direct" ? 0.9 : 0.72,
        candidate.deterministicScore,
      ),
      evidenceRefs: input.evidenceRef ? [input.evidenceRef] : [],
    })
  );
  const combinedAliases = privacyAliasesForCombinedPrivacyCookieSurfaces(observations);
  return mergePolicySurfaceObservations([], [...observations, ...combinedAliases]);
}

/** Exact source identity is distinct from a sanitized report URL. Oversized
 * identities remain unbound; truncating them could bind a different document. */
function exactPolicySourceUrl(value: string): string | undefined {
  return value.length <= 800 ? value : undefined;
}

function policySurfaceCandidatesFromRetainedRenderedLinks(
  links: RetainedRenderedPolicyLink[],
  observationOnly = true,
): PolicySurfaceCandidate[] {
  return links.flatMap((link, index): PolicySurfaceCandidate[] => {
    if (nonPolicyDocumentReason({ url: link.href, linkText: link.linkText }) === "research_or_reference_not_policy_document") return [];
    const deterministicBase = classifySurface({
      linkText: link.linkText,
      url: link.href,
      localeHints: localeHintsFromDocumentLanguage(link.documentLanguage),
    });
    const deterministic = deterministicBase.surfaceType === "unknown"
      ? sameSiteGenericPolicyPdfClassification({
          baseUrl: link.pageUrl,
          candidateText: link.linkText,
          domLocation: link.domLocation,
          normalizedUrl: link.href,
        }) ?? (!observationOnly
          ? sameSitePolicyIndexClassification({
              baseUrl: link.pageUrl,
              candidateText: link.linkText,
              domLocation: link.domLocation,
              normalizedUrl: link.href,
            })
          : undefined) ?? deterministicBase
      : deterministicBase;
    if (deterministic.surfaceType === "unknown" || deterministic.score <= 0.2) return [];
    const candidate: PolicySurfaceCandidate = {
      candidateId: `policy_preconsent_rendered_candidate_${index}`,
      url: link.href,
      normalizedUrl: link.href,
      linkText: link.linkText || link.href,
      linkVisibility: link.linkVisibility,
      accessibleNameSource: link.accessibleNameSource,
      linkSourcePageUrl: exactPolicySourceUrl(link.pageUrl),
      selector: link.selector,
      renderedSourcePageUrl: link.pageUrl,
      domLocation: link.domLocation,
      sameOrigin: sameOrigin(link.pageUrl, link.href),
      fetchable: true,
      clickable: true,
      mayLeadToConsentControls: isPreferenceControlSurface(deterministic.surfaceType, link.linkText),
      observationOnly,
      deterministicSurfaceType: deterministic.surfaceType,
      deterministicScore: deterministic.score,
      deterministicKeywordMatches: deterministic.keywords,
      ...classifierCandidateFields(deterministic),
      discoveryMethod: link.domLocation === "footer"
        ? "footer_link"
        : link.domLocation === "header" || link.domLocation === "nav"
          ? "header_link"
          : "page_text_link",
    };
    return [candidate];
  });
}

export function countRecoveredPolicySurfaceObservations(
  primary: PolicySurfaceObservation[],
  supplemental: PolicySurfaceObservation[],
): number {
  const confirmedPrimaryKeys = new Set(
    primary
      .filter((observation) => observation.status === "observed" || observation.status === "fetched")
      .map(policySurfaceObservationKey),
  );
  return new Set(
    supplemental
      .filter((observation) => !confirmedPrimaryKeys.has(policySurfaceObservationKey(observation)))
      .map(policySurfaceObservationKey),
  ).size;
}

export interface PolicyNanoAssistProvider {
  classifyLinks?(input: NanoLinkClassificationInput): Promise<NanoLinkClassificationResult>;
  extractTopics?(input: NanoTopicExtractionInput): Promise<NanoTopicExtractionResult>;
  selectPrivacyDocumentLink?(
    input: PrivacyDocumentLinkSelectionInput,
  ): Promise<PrivacyDocumentLinkSelectionResult>;
}

export interface PrivacyDocumentLinkCandidate {
  candidateId: string;
  url: string;
  linkText: string;
  surroundingTextExcerpt?: string;
  deterministicScore: number;
  deterministicMatchStrength?: PrivacySurfaceMatchStrength;
  classifierReasonCodes: string[];
}

export interface PrivacyDocumentLinkSelectionInput {
  assistId: string;
  indexUrl: string;
  indexTitle?: string;
  indexTextExcerpt: string;
  candidates: PrivacyDocumentLinkCandidate[];
  signal?: AbortSignal;
}

export interface PrivacyDocumentLinkSelectionResult {
  assistId: string;
  selectedCandidateId: string | null;
  shouldFetch: boolean;
  confidence: number;
  reason: string;
  uncertaintyNotes?: string[];
}

export interface NanoLinkClassificationInput {
  assistId: string;
  pageUrl: string;
  candidates: PolicySurfaceCandidate[];
  signal?: AbortSignal;
}

export interface NanoLinkClassificationResult {
  assistId: string;
  rankedCandidates: Array<{
    candidateId: string;
    likelySurfaceType: PolicySurfaceObservation["surfaceType"];
    shouldFetch: boolean;
    priorityRank: number;
    confidence: number;
    reason: string;
    uncertaintyNotes?: string[];
  }>;
}

export interface NanoTopicExtractionInput {
  assistId: string;
  surfaceUrl: string;
  surfaceType: PolicySurfaceObservation["surfaceType"];
  title?: string;
  excerpt: string;
  deterministicTopicHits: string[];
  signal?: AbortSignal;
}

export interface NanoTopicExtractionResult {
  assistId: string;
  observedTopics: PolicySurfaceObservation["observedTopics"];
  article13DisclosureSignals?: PolicySurfaceObservation["article13DisclosureSignals"];
  discardedArticle13DisclosureSignals?: PolicySurfaceObservation["discardedArticle13DisclosureSignals"];
  mentionedVendors: string[];
  mentionedPurposes: string[];
  mentionedRights: string[];
  mentionedControls: string[];
  confidence: number;
  uncertaintyNotes?: string[];
}

export interface PolicySurfaceCandidate {
  linkVisibility?: "visible" | "hidden";
  accessibleNameSource?: RetainedRenderedPolicyLink["accessibleNameSource"];
  linkSourcePageUrl?: string;
  cmpDiscovery?: PolicySurfaceObservation["cmpDiscovery"];
  candidateId: string;
  url: string;
  normalizedUrl: string;
  linkText: string;
  selector?: string;
  renderedSourcePageUrl?: string;
  surroundingTextExcerpt?: string;
  domLocation: "footer" | "header" | "nav" | "body";
  sameOrigin: boolean;
  fetchable: boolean;
  clickable: boolean;
  mayLeadToConsentControls: boolean;
  observationOnly: boolean;
  deterministicSurfaceType: PolicySurfaceObservation["surfaceType"];
  deterministicScore: number;
  deterministicKeywordMatches: string[];
  deterministicMatchedConcept?: string;
  deterministicMatchedLocale?: SupportedPrivacyEvidenceLocale;
  deterministicMatchStrength?: PrivacySurfaceMatchStrength;
  deterministicClassifierReasonCodes: string[];
  deterministicClassifierProvenance: "privacy_surface_classifier.v1";
  discoveryMethod: PolicySurfaceObservation["discoveryMethod"];
  rankedFromCommonPath?: boolean;
  seedSource?: "prior_scan_hint" | "canonical_legal_surface_hint";
  verifiedDocument?: true;
  assisted?: NanoLinkClassificationResult["rankedCandidates"][number];
  parentObservationId?: string;
  parentSurfaceUrl?: string;
  traversalDepth?: 0 | 1;
  selectionReasonCodes?: string[];
  reviewSelection?: PrivacyDocumentLinkSelectionResult;
}

interface PolicyFacts {
  observedTopics: PolicySurfaceObservation["observedTopics"];
  article13DisclosureSignals: PolicySurfaceObservation["article13DisclosureSignals"];
  discardedArticle13DisclosureSignals: PolicySurfaceObservation["discardedArticle13DisclosureSignals"];
  gdprTransparencyTopicCandidates: PolicySurfaceObservation["gdprTransparencyTopicCandidates"];
  retainedArticle13SectionEvidence: PolicySurfaceObservation["retainedArticle13SectionEvidence"];
  mentionedVendors: string[];
  mentionedPurposes: string[];
  mentionedRights: string[];
  mentionedControls: string[];
  confidence: number;
  keywords: string[];
}

interface AssistedPolicyFacts extends PolicyFacts {
  assistMetadata: PolicySurfaceObservation["assistMetadata"];
}

interface PolicySurfaceTextArtifactBudget {
  remainingChars: number;
}

interface PolicyDocumentFetchCaches {
  guessStop?: PolicyGuessStop;
  earlyIndexChildClaimed?: boolean;
  warmedCaliforniaSupplement?: PolicySurfaceCandidate;
  collapsedCaliforniaRecoveryClaimed?: boolean;
  analysis: Map<string, unknown>;
  browserRuntime: PolicyBrowserRuntime;
  diagnostics: PolicyFetchDiagnosticsCollector;
  direct: Map<string, Promise<FetchTextResult>>;
  rendered: Map<string, Promise<FetchTextResult>>;
  runCandidate: <T>(run: () => Promise<T>) => Promise<T>;
  runRenderedFetch: <T>(run: () => Promise<T>) => Promise<T>;
  scanSignal?: AbortSignal;
}

type PolicyFetchAttemptOutcome =
  | "fetched"
  | "content_decoding_failed"
  | "decompressed_body_too_large"
  | "http_error"
  | "network_error"
  | "timeout"
  | "unsupported_content_type"
  | "oversized_pdf"
  | "low_quality_access_challenge"
  | "empty_rendered_body"
  | "navigation_no_response";

type RenderedPolicyFailureStage = "render_queue" | "browser_start" | "browser_context" | "session_primer" |
  "observed_link_lookup" | "observed_link_click" | "navigation_commit" | "document_readiness" | "text_capture" | "response_verification";

interface PolicyFetchAttemptDiagnostic {
  cfMitigated?: "challenge";
  mode: "direct" | "rendered";
  navigationMethod?: "direct_navigation" | "observed_link_click";
  failureStage?: RenderedPolicyFailureStage;
  requestedUrl: string;
  finalUrl?: string;
  firstResponseAt?: string;
  firstResponseStatus?: number;
  firstEffectiveUrl?: string;
  redirectCount?: number;
  outcome: PolicyFetchAttemptOutcome;
  httpStatus?: number;
  contentType?: string;
  contentEncoding?: string;
  compressedSizeBytes?: number;
  decompressedSizeBytes?: number;
  decodingOutcome?: "identity" | "gzip" | "br" | "deflate" | "failed" | "too_large";
}

type LegalDisclosureRecoveryDiagnostic = {
  version:"legal_disclosure_recovery.v1";
  stage:"browser_start"|"navigation"|"document_ready"|"disclosure_inventory"|"disclosure_binding"|"disclosure_click"|"disclosure_readback"|"text_capture"|"completed";
  candidateCount?:number; expanded?:boolean;
};

interface PolicyFetchDiagnostic {
  stage: "homepage" | "candidate_direct" | "candidate_rendered";
  candidateUrl?: string;
  discoveryMethod?: PolicySurfaceObservation["discoveryMethod"];
  surfaceType?: PolicySurfaceObservation["surfaceType"];
  ok: boolean;
  httpStatus?: number;
  failureReason?: Exclude<PolicyFetchAttemptOutcome, "fetched">;
  attempts: PolicyFetchAttemptDiagnostic[];
  recoveryDiagnostic?:LegalDisclosureRecoveryDiagnostic;
}

interface PolicyFetchDiagnosticsCollector {
  oneHopSelections?: Array<{
    policyVersion: "one_hop_selection.v2";
    parentUrl: string;
    selectedUrls: string[];
    candidates: Array<{
      url: string;
      surfaceType: PolicySurfaceObservation["surfaceType"];
      score: number;
      fetchable: boolean;
      traversalDepth?: number;
      parentOriginMatches: boolean;
      selected: boolean;
      reasonCodes: string[];
    }>;
  }>;
  deterministicAnalysisCacheHits?: number;
  homepageFetch?: PolicyFetchDiagnostic;
  failedFetches: PolicyFetchDiagnostic[];
  successfulFetches: PolicyFetchDiagnostic[];
  protectedObservedFetchAttempts: number;
  renderedRecoveryAttempts: number;
  renderedRecoverySuccesses: number;
  seenFailureKeys: Set<string>;
}

export function canonicalWwwPolicyUrlVariant(value: string) {
  try {
    const variant = new URL(value);
    if (variant.protocol !== "https:" || variant.hostname.startsWith("www.")) {
      return null;
    }
    const registrableDomain = getRegistrableDomainFromUrl(variant.toString());
    if (!registrableDomain || (variant.hostname !== registrableDomain && !variant.hostname.endsWith(`.${registrableDomain}`))) {
      return null;
    }
    variant.hostname = `www.${registrableDomain}`;
    return variant.toString();
  } catch {
    return null;
  }
}

export function shouldRetryCanonicalPolicyHost(
  candidateUrl: string,
  attempts: ReadonlyArray<Pick<PolicyFetchAttemptDiagnostic, "requestedUrl">>,
) {
  const variant = canonicalWwwPolicyUrlVariant(candidateUrl);
  return Boolean(variant) && !attempts.some((attempt) =>
    canonicalPolicyUrlIdentity(attempt.requestedUrl) === canonicalPolicyUrlIdentity(variant!)
  );
}

interface PolicyBrowserRuntime {
  close(): Promise<void>;
  getBrowser(): Promise<Browser>;
  getDiscoveryPage?(): Page | undefined;
  retainDiscoveryPage?(page: Page): boolean;
}

/** Redirects guide acquisition, never replace the original ownership target. */
export function policyInputAfterHomepageRedirect<T extends Pick<PolicySurfaceScannerInput, "url" | "normalizedUrl">>(
  input: T, finalUrl: string,
): T {
  return { ...input, normalizedUrl: finalUrl };
}

export async function policySurfaceScanner(
  input: PolicySurfaceScannerInput,
): Promise<PolicySurfaceScannerResult> {
  const requestedPolicyUrl = input.normalizedUrl;
  const parentSignal = input.signal;
  throwIfAborted(parentSignal);
  const moduleStartedAtMs = Date.now();
  const moduleStartedAt = new Date(moduleStartedAtMs).toISOString();
  const timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]> = [];
  const artifactRefs: ArtifactRef[] = [];
  const observations: PolicySurfaceObservation[] = [];
  let staticCandidateCount = 0;
  let renderedCandidateCount = 0;
  let observedCandidateCount = 0;
  let commonPathFallbackUsed = false;
  // Completed choice proof survives policy fetch/recovery exits independently
  // of whether optional policy-document work completes.
  let privacyChoiceInspection: PrivacyChoiceInspection | undefined;
  const policySurfaceTextArtifactBudget: PolicySurfaceTextArtifactBudget = {
    remainingChars: MAX_POLICY_SURFACE_TEXT_ARTIFACT_TOTAL_CHARS,
  };
  const policyFetchDiagnostics: PolicyFetchDiagnosticsCollector = {
    failedFetches: [],
    successfulFetches: [],
    protectedObservedFetchAttempts: 0,
    renderedRecoveryAttempts: 0,
    renderedRecoverySuccesses: 0,
    seenFailureKeys: new Set(),
  };
  const appendPolicyResults = (results: {
    observations: PolicySurfaceObservation[];
    artifactRefs: ArtifactRef[];
  }) => {
    const mergedObservations = mergePolicySurfaceObservations(
      observations,
      results.observations,
    );
    observations.splice(0, observations.length, ...applyGoverningPolicySelection(mergedObservations));
    for (const artifactRef of results.artifactRefs) {
      if (!artifactRefs.some((existing) =>
        existing.artifactId === artifactRef.artifactId &&
        existing.path === artifactRef.path
      )) {
        artifactRefs.push(artifactRef);
      }
    }
  };
  let siteFacingNavigation: ScanModuleRun["siteFacingNavigation"];
  const withSiteFacingNavigation = (run: ScanModuleRun): ScanModuleRun =>
    siteFacingNavigation ? { ...run, siteFacingNavigation } : run;
  const policyBrowserRuntime = createPolicyBrowserRuntime(input.browser);
  let policyModuleDeadlineReached = false;
  let externalPolicyDeadlineReached = false;
  const hasExternalPolicyDeadline = input.absoluteDeadlineAtMs !== undefined;
  const policyDeadlineAtMs = Math.max(
    moduleStartedAtMs + 10,
    Math.min(
      input.absoluteDeadlineAtMs ?? moduleStartedAtMs + input.internalBudgetMs + 5_000,
      moduleStartedAtMs + input.internalBudgetMs + 5_000,
    ),
  );
  const policyModuleDeadlineMs = Math.max(10, policyDeadlineAtMs - moduleStartedAtMs);
  const policyDeadlineController = new AbortController();
  const publishedDocuments: Parameters<typeof appendPolicyResults>[0][] = [];
  const onRetainedDocument = input.onRetainedPolicyDocument;
  input = {
    ...input,
    onRetainedPolicyDocument: (checkpoint) => {
      publishedDocuments.push({ observations: checkpoint.policySurfaceObservations, artifactRefs: checkpoint.artifactRefs });
      if (onRetainedDocument) onRetainedDocument(structuredClone(checkpoint));
    },
    url: requestedPolicyUrl,
    absoluteDeadlineAtMs: input.absoluteDeadlineAtMs === undefined ? undefined : policyDeadlineAtMs,
    signal: combineAbortSignals(parentSignal, policyDeadlineController.signal),
  };
  const policyModuleDeadlineTimer = setTimeout(() => {
    policyModuleDeadlineReached = true;
    if (hasExternalPolicyDeadline) {
      externalPolicyDeadlineReached = true;
      policyDeadlineController.abort(new Error(
        `Policy-surface lane reached its absolute ${policyModuleDeadlineMs}ms deadline; retained evidence is coverage-limited.`,
      ));
    }
    void policyBrowserRuntime.close();
  }, policyModuleDeadlineMs);
  const abortPolicyRuntime = () => {
    policyModuleDeadlineReached = true;
    void policyBrowserRuntime.close();
  };
  input.signal?.addEventListener("abort", abortPolicyRuntime, { once: true });
  const completedPolicyModuleRun = () => {
    if (hasExternalPolicyDeadline && Date.now() >= policyDeadlineAtMs) {
      policyModuleDeadlineReached = true;
      return withSiteFacingNavigation(moduleRun(
        observations.length > 0 ? "partial" : "skipped_budget",
        moduleStartedAt,
        moduleStartedAtMs,
        [`Policy-surface lane reached its absolute ${policyModuleDeadlineMs}ms deadline; retained evidence is coverage-limited.`],
        timingBreakdown,
      ));
    }
    return withSiteFacingNavigation(moduleRun("completed", moduleStartedAt, moduleStartedAtMs, [], timingBreakdown));
  };
  const policyDocumentFetchCaches: PolicyDocumentFetchCaches = {
    browserRuntime: policyBrowserRuntime,
    diagnostics: policyFetchDiagnostics,
    analysis: new Map(),
    direct: new Map(),
    rendered: new Map(),
    runCandidate: createConcurrencyLimiter(POLICY_FETCH_CONCURRENCY),
    runRenderedFetch: createConcurrencyLimiter(POLICY_RENDERED_FETCH_CONCURRENCY),
    scanSignal: input.signal,
  };

  if(input.stopAfterAccessBlock||process.env.CERTSCORE_CALIBRATION_STOP_AFTER_ACCESS_BLOCK==="1")blockBoundPolicyFetchCaches.add(policyDocumentFetchCaches.direct);

  const retainFailureDiagnostics = async () => {
    if (artifactRefs.some((artifactRef) => artifactRef.artifactId === "policy_surface_capture_diagnostics")) {
      return null;
    }
    try {
      artifactRefs.push(await writePolicyCaptureDiagnostics({
        input,
        moduleStartedAtMs,
        staticCandidateCount,
        renderedCandidateCount,
        observedCandidateCount,
        commonPathFallbackUsed,
        observations,
        policyFetchDiagnostics,
      }));
      return null;
    } catch (diagnosticError) {
      return diagnosticError instanceof Error ? diagnosticError.message : String(diagnosticError);
    }
  };

  let browserPreviewCandidate: PolicySurfaceCandidate | undefined;
  let browserPreviewRead = false;
  async function withBrowserPreviewCandidate(candidates: PolicySurfaceCandidate[]) {
    if (browserPreviewRead || !input.readBrowserPolicyLinks || !candidates.some(isCommonPathFallbackCandidate) ||
        blockBoundPolicyFetchCaches.has(policyDocumentFetchCaches.direct) ||
        remainingMs(input, moduleStartedAtMs) < 1_500) return candidates;
    browserPreviewRead = true;
    const signal = combineAbortSignals(input.signal, AbortSignal.timeout(150))!;
    const request = input.readBrowserPolicyLinks;
    const links = await new Promise<BrowserPolicyLink[]>(resolve => {
      const onAbort = () => resolve([]);
      signal.addEventListener("abort", onAbort, { once: true });
      void Promise.resolve().then(() => request(signal)).then(resolve, () => resolve([]))
        .finally(() => signal.removeEventListener("abort", onAbort));
    });
    if (signal.aborted) return candidates;
    browserPreviewCandidate = selectBrowserPolicyFallback(input.normalizedUrl, links, candidates, policyDocumentFetchCaches.direct);
    if (!browserPreviewCandidate) return candidates;
    const replace = candidates.length - 1 - [...candidates].reverse().findIndex(isCommonPathFallbackCandidate);
    return [browserPreviewCandidate, ...candidates.filter((_, index) => index !== replace)];
  }

  try {
    const seededCandidates = policySurfaceSeedCandidatesFor(input);
    const verifiedSeed = prioritizePolicyCandidateEvaluation(seededCandidates).find(candidate => candidate.verifiedDocument);
    if (verifiedSeed && !blockBoundPolicyFetchCaches.has(policyDocumentFetchCaches.direct)) {
      // Start the existing candidate request first and share its result with the
      // ordinary candidate pass. Homepage discovery can proceed in parallel.
      void fetchPolicyDocumentSingleFlight(policyDocumentFetchCaches, verifiedSeed.normalizedUrl,
        Math.min(POLICY_SUPPLEMENTAL_FETCH_TIMEOUT_MS, remainingPolicyFetchMs(input, moduleStartedAtMs)),
        input.signal, { allowWwwFallback: false }).catch(() => undefined);
    }
    const homepage = await recordPolicyTiming(
      timingBreakdown,
      "homepage fetch",
      "Fetch homepage HTML for static policy link discovery.",
      () => fetchText(
        input.normalizedUrl,
        Math.min(POLICY_HOMEPAGE_FETCH_TIMEOUT_MS, remainingMs(input, moduleStartedAtMs)),
        input.signal,
        { allowHttpTransportFallback: true },
      ),
    );
    policyDocumentFetchCaches.guessStop = new PolicyGuessStop();
    policyDocumentFetchCaches.guessStop.recordHomepage(homepage.status, homepage.attempts?.at(-1)?.finalUrl);
    const firstHomepageResponse = (homepage.attempts ?? []).find((attempt) =>
      attempt.firstResponseAt && attempt.firstResponseStatus !== undefined
    );
    const firstHomepageResponseMs = firstHomepageResponse?.firstResponseAt
      ? Date.parse(firstHomepageResponse.firstResponseAt)
      : Number.NaN;
    const terminalAccess = assessPolicyHomepageAccess(homepage);
    const homepageChallengeDetected = terminalAccess === "bot_challenge";
    siteFacingNavigation = {
      terminalHttpStatus: homepage.status ?? null,
      terminalAccess,
      requestedUrl: sanitizedSiteFacingUrl(input.normalizedUrl),
      firstResponseAt: firstHomepageResponse?.firstResponseAt ?? null,
      firstResponseOffsetMs: Number.isFinite(firstHomepageResponseMs)
        ? Math.max(0, firstHomepageResponseMs - input.scanStartedAtMs)
        : null,
      firstHttpStatus: firstHomepageResponse?.firstResponseStatus ?? null,
      firstEffectiveUrl: firstHomepageResponse?.firstEffectiveUrl
        ? sanitizedSiteFacingUrl(firstHomepageResponse.firstEffectiveUrl)
        : null,
      navigationCount: Math.max(1, homepage.attempts?.length ?? 0),
      challengeDetected: homepageChallengeDetected,
      challengeType: homepageChallengeDetected ? "captcha_or_challenge" : null,
    };
    recordPolicyFetchDiagnostic(policyFetchDiagnostics, {
      stage: "homepage",
      result: homepage,
    });
    if(blockBoundPolicyFetchCaches.has(policyDocumentFetchCaches.direct)&&isPolicyAccessBlock(homepage)){
      blockedPolicyFetchCaches.add(policyDocumentFetchCaches.direct);
      await retainFailureDiagnostics();
      return {artifactRefs,policySurfaceObservations:observations,moduleRun:withSiteFacingNavigation(moduleRun("partial",moduleStartedAt,moduleStartedAtMs,["Policy calibration contact stopped after an access block."],timingBreakdown))};
    }
    const homepageFinalUrl = [...(homepage.attempts ?? [])]
      .reverse()
      .find((attempt) => attempt.finalUrl)?.finalUrl;
    // The guarded HTTP redirect is a routing hint even when its final response
    // is denied. It establishes no policy body, ownership, or usable coverage.
    if (homepageFinalUrl && homepageFinalUrl !== input.normalizedUrl) {
      input = policyInputAfterHomepageRedirect(input, homepageFinalUrl);
    }
    if (!homepage.ok) {
      const fallbackCandidates = dedupeCandidates([
        ...seededCandidates,
        ...commonPathCandidatesFor(
          input.normalizedUrl,
          seededCandidates.length,
          commonPathLocaleHintsForUnavailableHomepage(input.normalizedUrl),
        ),
      ]);
      const speculativeCommonPathNanoAbortController = new AbortController();
      let speculativeCommonPathNanoRankingPromise: Promise<PolicySurfaceCandidate[]> | undefined;
      const rankCommonPathFallback = () => {
        speculativeCommonPathNanoRankingPromise ??= recordPolicyTiming(
          timingBreakdown,
          "homepage-failed common-path Nano ranking",
          `Rank ${fallbackCandidates.length} common policy paths only after observed recovery needs fallback.`,
          () => rankCandidatesWithRequiredNano(input, fallbackCandidates,
            combineAbortSignals(input.signal, speculativeCommonPathNanoAbortController.signal)),
        );
        void speculativeCommonPathNanoRankingPromise.catch(() => undefined);
        return speculativeCommonPathNanoRankingPromise;
      };
      const speculativeCommonPathRecoveryCandidates = deterministicCommonPathFetchFallback(fallbackCandidates)
        .filter((candidate) =>
          candidate.fetchable &&
          !candidate.observationOnly &&
          candidate.deterministicSurfaceType === "privacy_policy"
        )
        .slice(0, 1);
      const speculativeCommonPathRecoveryPromise = speculativeCommonPathRecoveryCandidates.length > 0
        ? (async () => {
          const primaryResults = await fetchPolicyCandidateGroup({
            input,
            fetchCaches: policyDocumentFetchCaches,
            timingBreakdown,
            moduleStartedAtMs,
            rankedCandidates: speculativeCommonPathRecoveryCandidates,
            labelPrefix: "homepage-failed speculative common-path recovery",
            policySurfaceTextArtifactBudget,
            directOnly: !speculativeCommonPathRecoveryCandidates.some(candidate => candidate.seedSource === "prior_scan_hint"),
          });
          const secondaryCandidates = mergeSupplementalPolicyCandidates(
            [],
            dedupeCandidates(primaryResults.secondaryCandidates),
            1,
            primaryResults.observations,
          );
          if (secondaryCandidates.length === 0) return primaryResults;
          const secondaryResults = await fetchPolicyCandidateGroup({
            input,
            fetchCaches: policyDocumentFetchCaches,
            timingBreakdown,
            moduleStartedAtMs,
            rankedCandidates: secondaryCandidates,
            labelPrefix: "homepage-failed speculative policy-index child",
            policySurfaceTextArtifactBudget,
            directOnly: !speculativeCommonPathRecoveryCandidates.some(candidate => candidate.seedSource === "prior_scan_hint"),
          });
          return {
            observations: [...primaryResults.observations, ...secondaryResults.observations],
            artifactRefs: [...primaryResults.artifactRefs, ...secondaryResults.artifactRefs],
            secondaryCandidates: secondaryResults.secondaryCandidates,
          };
        })()
        : undefined;
      void speculativeCommonPathRecoveryPromise?.catch(() => undefined);
      const renderedDiscoveryPromise = recordPolicyTiming(
        timingBreakdown,
        "homepage-failed rendered discovery",
        "Bounded browser-rendered policy link discovery after static homepage fetch failed.",
        () => extractRenderedCandidatesBeforeSoftDeadline(input, moduleStartedAtMs, policyBrowserRuntime, timingBreakdown),
      );
      void renderedDiscoveryPromise.catch(() => undefined);
      const governingPriorRecoveryPromise = speculativeCommonPathRecoveryPromise
        ? speculativeCommonPathRecoveryPromise
          .then((recovery) => hasRetainedGoverningPolicyIndexChild(recovery.observations)
            ? { kind: "governing_prior_recovery" as const, recovery }
            : new Promise<never>(() => undefined))
          .catch(() => new Promise<never>(() => undefined))
        : new Promise<never>(() => undefined);
      let renderedCandidates: PolicySurfaceCandidate[];
      try {
        const firstUsefulRecovery = await Promise.race([
          renderedDiscoveryPromise.then((renderedDiscovery) => ({
            kind: "rendered_discovery" as const,
            renderedDiscovery,
          })),
          governingPriorRecoveryPromise,
        ]);
        if (firstUsefulRecovery.kind === "governing_prior_recovery") {
          appendPolicyResults(firstUsefulRecovery.recovery);
          speculativeCommonPathNanoAbortController.abort();
          await speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
          recordInstantPolicyTiming(
            timingBreakdown,
            "homepage-failed rendered discovery superseded",
            "A freshly validated prior policy seed retained a governing policy child before rendered homepage discovery completed.",
          );
          await boundedCleanup(policyBrowserRuntime.close(), 500);
          await boundedCleanup(renderedDiscoveryPromise.catch(() => undefined), 500);
          artifactRefs.push(await writePolicyCaptureDiagnostics({
            input,
            moduleStartedAtMs,
            staticCandidateCount,
            renderedCandidateCount,
            observedCandidateCount,
            commonPathFallbackUsed: true,
            observations,
            candidates: fallbackCandidates,
            policyFetchDiagnostics,
          }));
          return {
            moduleRun: completedPolicyModuleRun(),
            policySurfaceObservations: observations,
            privacyChoiceInspection,
            artifactRefs,
          };
        }
        renderedCandidates = firstUsefulRecovery.renderedDiscovery.candidates;
        privacyChoiceInspection = firstUsefulRecovery.renderedDiscovery.privacyChoiceInspection;
      } catch (error) {
        speculativeCommonPathNanoAbortController.abort();
        await speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
        throw error;
      }
      renderedCandidateCount = renderedCandidates.length;
      const speculativeCommonPathRecovery = await speculativeCommonPathRecoveryPromise?.catch(() => undefined);
      // Keep completed observations and failure provenance even when the child
      // was not usable. Success controls early exit, never evidence retention.
      if (speculativeCommonPathRecovery) appendPolicyResults(speculativeCommonPathRecovery);
      if (
        speculativeCommonPathRecovery &&
        hasRetainedGoverningPolicyIndexChild(speculativeCommonPathRecovery.observations)
      ) {
        speculativeCommonPathNanoAbortController.abort();
        await speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
        artifactRefs.push(await writePolicyCaptureDiagnostics({
          input,
          moduleStartedAtMs,
          staticCandidateCount,
          renderedCandidateCount,
          observedCandidateCount,
          commonPathFallbackUsed: true,
          observations,
          candidates: fallbackCandidates,
          policyFetchDiagnostics,
        }));
        return {
          moduleRun: completedPolicyModuleRun(),
          policySurfaceObservations: observations,
          privacyChoiceInspection,
          artifactRefs,
        };
      }
      if (renderedCandidates.length > 0) {
        observedCandidateCount = renderedCandidates.length;
        const deterministicRenderedCoreCandidates = deterministicFetchFallback(renderedCandidates)
          .filter((candidate) =>
            candidate.fetchable &&
            candidate.clickable &&
            !candidate.observationOnly &&
            (candidate.deterministicSurfaceType === "privacy_policy" ||
              candidate.deterministicSurfaceType === "cookie_policy")
          )
          .slice(0, 1);
        // Rank observed routes while the first deterministic document is in
        // flight. The shared candidate/render limiters preserve existing caps.
        const renderedResultsPromise = fetchRankedPolicyCandidates({
          input, fetchCaches: policyDocumentFetchCaches, timingBreakdown, moduleStartedAtMs,
          candidates: renderedCandidates.map(candidate => ({ ...candidate })),
          excludedCandidates: deterministicRenderedCoreCandidates,
          labelPrefix: "homepage-failed rendered", policySurfaceTextArtifactBudget,
        });
        void renderedResultsPromise.catch(() => undefined);
        if (deterministicRenderedCoreCandidates.length > 0) {
          const deterministicRenderedResults = await fetchPolicyCandidateGroup({
            input, fetchCaches: policyDocumentFetchCaches, timingBreakdown, moduleStartedAtMs,
            rankedCandidates: deterministicRenderedCoreCandidates,
            labelPrefix: "homepage-failed deterministic rendered", policySurfaceTextArtifactBudget,
          });
          appendPolicyResults(deterministicRenderedResults);
        }
        let renderedResults: Awaited<ReturnType<typeof fetchRankedPolicyCandidates>>;
        try {
          renderedResults = await renderedResultsPromise;
        } catch (error) {
          speculativeCommonPathNanoAbortController.abort();
          await speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
          throw error;
        }
        appendPolicyResults(renderedResults);
        if (hasRetainedGoverningPolicyOrControlSurface(observations)) {
          speculativeCommonPathNanoAbortController.abort();
          await speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
          artifactRefs.push(await writePolicyCaptureDiagnostics({
            input,
            moduleStartedAtMs,
            staticCandidateCount,
            renderedCandidateCount,
            observedCandidateCount,
            commonPathFallbackUsed,
            observations,
            candidates: renderedCandidates,
            policyFetchDiagnostics,
          }));
          return {
            moduleRun: completedPolicyModuleRun(),
            policySurfaceObservations: observations,
            privacyChoiceInspection,
            artifactRefs,
          };
        }
      }
      if (
        renderedCandidates.length > 0 &&
        speculativeCommonPathRecovery &&
        hasRetainedGoverningPolicyOrControlSurface([
          ...observations,
          ...speculativeCommonPathRecovery.observations,
        ])
      ) {
        appendPolicyResults(speculativeCommonPathRecovery);
        speculativeCommonPathNanoAbortController.abort();
        await speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
        artifactRefs.push(await writePolicyCaptureDiagnostics({
          input,
          moduleStartedAtMs,
          staticCandidateCount,
          renderedCandidateCount,
          observedCandidateCount,
          commonPathFallbackUsed: true,
          observations,
          candidates: dedupeCandidates([...renderedCandidates, ...fallbackCandidates]),
          policyFetchDiagnostics,
        }));
        return {
          moduleRun: completedPolicyModuleRun(),
          policySurfaceObservations: observations,
          privacyChoiceInspection,
          artifactRefs,
        };
      }
      commonPathFallbackUsed = true;
      const nanoRankedFallbackCandidates = await rankCommonPathFallback();
      const fallbackResults = await fetchPolicyCandidateGroup({
        input,
        fetchCaches: policyDocumentFetchCaches,
        timingBreakdown,
        moduleStartedAtMs,
        rankedCandidates: await withBrowserPreviewCandidate(mergeCommonPathFallbackCandidates(
          deterministicCommonPathFetchFallback(fallbackCandidates),
          nanoRankedFallbackCandidates,
        )),
        labelPrefix: "homepage-failed common-path",
        policySurfaceTextArtifactBudget,
      });
      appendPolicyResults(fallbackResults);
      if (hasRetainedGoverningPolicyOrControlSurface(observations)) {
        artifactRefs.push(await writePolicyCaptureDiagnostics({
          input,
          moduleStartedAtMs,
          staticCandidateCount,
          renderedCandidateCount,
          observedCandidateCount,
          commonPathFallbackUsed,
          observations,
          candidates: dedupeCandidates([
            ...(browserPreviewCandidate ? [browserPreviewCandidate] : []),
            ...renderedCandidates,
            ...fallbackCandidates,
          ]),
          policyFetchDiagnostics,
        }));
        return {
          moduleRun: completedPolicyModuleRun(),
          policySurfaceObservations: observations,
          privacyChoiceInspection,
          artifactRefs,
        };
      }
      artifactRefs.push(await writePolicyCaptureDiagnostics({
        input,
        moduleStartedAtMs,
        staticCandidateCount,
        renderedCandidateCount,
        observedCandidateCount,
        commonPathFallbackUsed,
        observations,
        candidates: dedupeCandidates([
          ...seededCandidates,
          ...(browserPreviewCandidate ? [browserPreviewCandidate] : []),
          ...renderedCandidates,
          ...fallbackCandidates,
        ]),
        policyFetchDiagnostics,
      }));
      return {
        moduleRun: withSiteFacingNavigation(moduleRun(
          observations.length > 0 ? "partial" : "failed",
          moduleStartedAt,
          moduleStartedAtMs,
          [
            observations.length > 0
              ? `Homepage fetch failed with status ${homepage.status ?? "unknown"}; rendered discovery retained no observed core policy surface and common-path recovery retained only failed or skipped candidates.`
              : `Homepage fetch failed with status ${homepage.status ?? "unknown"} and common-path fallback retained no policy surfaces.`,
          ],
          timingBreakdown,
        )),
        policySurfaceObservations: observations,
        privacyChoiceInspection,
        artifactRefs,
      };
    }

    const { candidateHtml, homepageText } = await recordPolicyTiming(
      timingBreakdown,
      "homepage parse",
      "Decode homepage text and embedded HTML.",
      async () => ({
        homepageText: htmlToVisibleText(homepage.text),
        candidateHtml: `${homepage.text}\n${decodeEmbeddedHtml(homepage.text)}`,
      }),
    );
    const staticCandidates = await recordPolicyTiming(
      timingBreakdown,
      "candidate extraction/dedupe",
      "Static and control policy candidate extraction plus dedupe.",
      async () => dedupeCandidates([
        ...seededCandidates,
        ...extractCandidates(input.normalizedUrl, candidateHtml, homepageText),
        ...extractControlCandidates(input.normalizedUrl, candidateHtml, homepageText),
        ...extractEmbeddedConsentConfigCandidates(input.normalizedUrl, candidateHtml, homepageText),
      ]),
    );
    staticCandidateCount = staticCandidates.length;
    const fastStaticCoverage =
      input.discoveryMode === "fast" &&
      hasCompleteFetchableStaticCoreCoverage(staticCandidates);
    const commonPathCandidates = commonPathCandidatesFor(
      input.normalizedUrl,
      staticCandidates.length,
      commonPathLocaleHints(input.normalizedUrl, homepage.text, homepageText),
    );
    const shouldStartSpeculativeCommonPathRanking =
      input.discoveryMode === "fast" &&
      !fastStaticCoverage &&
      commonPathCandidates.length > 0 &&
      deterministicFetchFallback(staticCandidates).length === 0;
    const deterministicStaticFetchCandidates = input.discoveryMode === "fast" && !fastStaticCoverage
      ? deterministicFetchFallback(staticCandidates)
        .filter((candidate) => candidate.fetchable && !candidate.observationOnly)
      : [];
    const observedStaticFetchCandidates = deterministicStaticFetchCandidates.filter((candidate) =>
      policyCandidateDiscoveryPriority(candidate) === 0
    );
    const primaryLocaleCommonPathFetchCandidates = deterministicCommonPathFetchFallback(commonPathCandidates)
      .filter((candidate) =>
        candidate.fetchable &&
        !candidate.observationOnly &&
        candidate.deterministicClassifierReasonCodes.includes("common_path_primary_locale_privacy")
      )
      .slice(0, 1);
    const speculativeStaticFetchCandidates = (
      observedStaticFetchCandidates.length > 0
        ? observedStaticFetchCandidates
        : dedupeCandidates([
          ...primaryLocaleCommonPathFetchCandidates,
          ...deterministicStaticFetchCandidates,
        ])
    ).slice(0, POLICY_FETCH_CONCURRENCY);
    // Keep guarded fetches overlapping capture, but do not let speculative
    // synchronous section/fact work compete with the choice inspection.
    const policyAnalysisGate = createPolicyAnalysisGate(input.signal);
    const speculativeStaticFetchPromise = speculativeStaticFetchCandidates.length > 0
      ? recordPolicyTiming(
        timingBreakdown,
        "static policy fetch warmup",
        `Warm ${speculativeStaticFetchCandidates.length} deterministic policy fetches in parallel with rendered discovery; final ranking and projection remain authoritative.`,
        () => warmPolicyDocumentFetchCache({
          fetchCaches: policyDocumentFetchCaches,
          timingBreakdown,
          candidates: speculativeStaticFetchCandidates,
          input,
          moduleStartedAtMs,
          analysisPermission: policyAnalysisGate.permission,
          analysisDeadlineAtMs: policyDeadlineAtMs,
        }),
      )
      : undefined;
    void speculativeStaticFetchPromise?.catch(() => undefined);
    const speculativeCommonPathNanoAbortController = shouldStartSpeculativeCommonPathRanking
      ? new AbortController()
      : undefined;
    const speculativeCommonPathCandidates = shouldStartSpeculativeCommonPathRanking
      ? commonPathCandidates.map((candidate) => ({ ...candidate }))
      : [];
    const speculativeCommonPathNanoRankingPromise = speculativeCommonPathNanoAbortController
      ? recordPolicyTiming(
        timingBreakdown,
        "Nano common-path ranking",
        `Rank ${commonPathCandidates.length} common policy paths in parallel with rendered discovery.`,
        () => rankCandidatesWithRequiredNano(
          input,
          speculativeCommonPathCandidates,
          combineAbortSignals(input.signal, speculativeCommonPathNanoAbortController.signal),
        ),
      )
      : undefined;
    // The speculative call is consumed only if rendered discovery still leaves no
    // deterministic fetch candidates. Observe rejection immediately so a slow or
    // failed Nano call cannot become an unhandled rejection while Chromium runs.
    void speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
    let renderedCandidates: PolicySurfaceCandidate[];
    let renderedDiscoveryDeadlineReached = false;
    let renderedInspection: RenderedPolicyDiscoveryResult["inspection"];
    try {
      if (fastStaticCoverage) {
        renderedCandidates = await recordPolicyTiming(
          timingBreakdown,
          "rendered discovery skipped",
          "Skipped rendered policy discovery because static planned-DAG candidates covered required surfaces.",
          async () => [] as PolicySurfaceCandidate[],
        );
      } else {
        const renderedDiscovery = await recordPolicyTiming(
          timingBreakdown,
          "rendered discovery",
          "Optional browser-rendered footer/header policy link discovery.",
          () => extractRenderedCandidatesBeforeSoftDeadline(input, moduleStartedAtMs, policyBrowserRuntime, timingBreakdown),
        );
        renderedCandidates = renderedDiscovery.candidates;
        renderedInspection = renderedDiscovery.inspection;
        privacyChoiceInspection = renderedDiscovery.privacyChoiceInspection;
        renderedDiscoveryDeadlineReached = renderedDiscovery.deadlineReached;
        policyAnalysisGate.finish(!renderedDiscovery.deadlineReached && Boolean(renderedDiscovery.privacyChoiceInspection));
      }
    } catch (error) {
      policyAnalysisGate.discard();
      speculativeCommonPathNanoAbortController?.abort();
      await speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
      await speculativeStaticFetchPromise?.catch(() => undefined);
      throw error;
    } finally {
      // No inspection, skipped capture, failure and deadline exits must release
      // waiters without flushing the speculative CPU queue. First decision wins.
      policyAnalysisGate.discard();
    }
    await speculativeStaticFetchPromise?.catch(() => undefined);
    renderedCandidateCount = renderedCandidates.length;
    const linkCandidates = fastStaticCoverage
      ? staticCandidates
      : await recordPolicyTiming(
        timingBreakdown,
        "candidate extraction/dedupe rendered merge",
        "Merge static, rendered, and control policy candidates plus dedupe.",
        async () => dedupeCandidates([
          ...seededCandidates,
          ...staticCandidates,
          ...renderedCandidates,
        ]),
      );
    observedCandidateCount = linkCandidates.length;
    const initialCandidates = linkCandidates.length > 0
      ? linkCandidates
      : commonPathCandidates;
    let speculativeCommonPathRankedCandidates: PolicySurfaceCandidate[] | undefined;
    let primaryRankedCandidatesFromCommonPath = false;
    let rankedCandidates = input.discoveryMode === "fast"
      ? await recordPolicyTiming(
        timingBreakdown,
        "deterministic link ranking",
        `Rank ${initialCandidates.length} policy candidates deterministically for planned-DAG fast mode.`,
        async () => deterministicFetchFallback(initialCandidates),
      )
      : await recordPolicyTiming(
        timingBreakdown,
        "Nano link ranking",
        `Rank ${initialCandidates.length} policy candidates for supported surfaces.`,
        () => rankCandidatesWithRequiredNano(input, initialCandidates),
      );
    const shouldConsumeSpeculativeCommonPathRanking =
      rankedCandidates.length === 0 &&
      input.discoveryMode === "fast" &&
      shouldSpeculateCommonPathNanoRanking(linkCandidates, commonPathCandidates);
    if (speculativeCommonPathNanoRankingPromise && !shouldConsumeSpeculativeCommonPathRanking) {
      speculativeCommonPathNanoAbortController?.abort();
      await speculativeCommonPathNanoRankingPromise?.catch(() => undefined);
    }
    if (input.discoveryMode !== "fast" && linkCandidates.length === 0 && rankedCandidates.length > 0) {
      rankedCandidates = mergeCommonPathFallbackCandidates(
        deterministicCommonPathFetchFallback(commonPathCandidates),
        rankedCandidates,
      );
    }
    if (rankedCandidates.length === 0 && input.discoveryMode === "fast") {
      if (shouldSpeculateCommonPathNanoRanking(linkCandidates, commonPathCandidates)) {
        const [linkNanoRanked, commonPathNanoRanked] = await Promise.allSettled([
          recordPolicyTiming(
            timingBreakdown,
            "Nano link ranking",
            `Rank ${initialCandidates.length} policy candidates for supported surfaces after deterministic fast-path found no fetchable candidates.`,
            () => rankCandidatesWithRequiredNano(input, initialCandidates),
          ),
          speculativeCommonPathNanoRankingPromise ?? recordPolicyTiming(
            timingBreakdown,
            "Nano common-path ranking",
            `Rank ${commonPathCandidates.length} common policy paths in parallel with fallback link ranking.`,
            () => rankCandidatesWithRequiredNano(
              input,
              commonPathCandidates,
            ),
          ),
        ]);
        if (linkNanoRanked.status === "rejected") {
          throw linkNanoRanked.reason;
        }
        rankedCandidates = linkNanoRanked.value;
        speculativeCommonPathRankedCandidates = mergeCommonPathFallbackCandidates(
          deterministicCommonPathFetchFallback(commonPathCandidates),
          commonPathNanoRanked.status === "fulfilled" ? commonPathNanoRanked.value : [],
        );
      } else {
        rankedCandidates = await recordPolicyTiming(
          timingBreakdown,
          "Nano link ranking",
          `Rank ${initialCandidates.length} policy candidates for supported surfaces after deterministic fast-path found no fetchable candidates.`,
          () => rankCandidatesWithRequiredNano(input, initialCandidates),
        );
      }
    }
    if (rankedCandidates.length === 0 && linkCandidates.length > 0) {
      rankedCandidates = deterministicFetchFallback(linkCandidates);
      if (rankedCandidates.length === 0) {
        if (speculativeCommonPathRankedCandidates) {
          rankedCandidates = speculativeCommonPathRankedCandidates;
        } else {
          const deterministicCommonPathRanked = deterministicCommonPathFetchFallback(commonPathCandidates);
          const nanoCommonPathRanked = await recordPolicyTiming(
            timingBreakdown,
            "Nano common-path ranking",
            `Rank ${commonPathCandidates.length} common policy paths after empty first pass.`,
            () => rankCandidatesWithRequiredNano(
              input,
              commonPathCandidates,
            ),
          );
          rankedCandidates = mergeCommonPathFallbackCandidates(
            deterministicCommonPathRanked,
            nanoCommonPathRanked,
          );
        }
        commonPathFallbackUsed = true;
        primaryRankedCandidatesFromCommonPath = true;
        if (rankedCandidates.length === 0) {
          rankedCandidates = deterministicFetchFallback(commonPathCandidates);
        }
      }
    }
    if (rankedCandidates.length === 0) {
      rankedCandidates = deterministicFetchFallback(initialCandidates);
    }
    rankedCandidates = mergeSupplementalPolicyCandidates(
      rankedCandidates,
      initialCandidates,
      rankedCandidates.every(isCommonPathFallbackCandidate)
        ? MAX_COMMON_PATH_CANDIDATES_TO_FETCH
        : policyFetchLimit(input),
    );
    // Do not discard an observed governing-policy candidate already fetched during
    // discovery just because later footer candidates fill the bounded list.
    // The normal ownership, text and retention checks still decide its result.
    const warmedPrimaryCandidates=(await Promise.all(speculativeStaticFetchCandidates.map(async candidate=>{
      // A warmed guessed path must not displace observed locale documents or
      // suppress the normal bounded common-path fallback.
      if(candidate.deterministicSurfaceType!=="privacy_policy" || isCommonPathFallbackCandidate(candidate))return null;
      const promise=policyDocumentFetchCaches.direct.get(policyDocumentFetchCacheKey(candidate.normalizedUrl));
      const fetched=await promise?.catch(()=>undefined);
      const visibleText = fetched?.ok
        ? resolvePrefetchedPolicyVisibleText(fetched.text)
        : "";
      return fetched?.ok && assessPolicyTextQuality(visibleText).usable?candidate:null;
    }))).filter((candidate):candidate is PolicySurfaceCandidate=>candidate!==null);
    if(warmedPrimaryCandidates.length) {
      const limit=rankedCandidates.every(isCommonPathFallbackCandidate)?MAX_COMMON_PATH_CANDIDATES_TO_FETCH:policyFetchLimit(input);
      rankedCandidates=capPolicyCandidatesWithSurfaceDiversity(dedupeCandidates([...warmedPrimaryCandidates,...rankedCandidates]),limit);
    }
    if (verifiedSeed) {
      const limit = rankedCandidates.every(isCommonPathFallbackCandidate) ? MAX_COMMON_PATH_CANDIDATES_TO_FETCH : policyFetchLimit(input);
      rankedCandidates = prioritizePolicyCandidateEvaluation(dedupeCandidates([verifiedSeed, ...rankedCandidates])).slice(0, limit);
    }
    const policyResults = await fetchPolicyCandidateGroup({
      input,
      fetchCaches: policyDocumentFetchCaches,
      timingBreakdown,
      moduleStartedAtMs,
      rankedCandidates: !renderedDiscoveryDeadlineReached && rankedCandidates.every(candidate => candidate.verifiedDocument || isCommonPathFallbackCandidate(candidate))
        ? await withBrowserPreviewCandidate(rankedCandidates) : rankedCandidates,
      labelPrefix: "policy",
      policySurfaceTextArtifactBudget,
      prefetchedOnly: renderedDiscoveryDeadlineReached,
    });
    observations.push(...policyResults.observations);
    artifactRefs.push(...policyResults.artifactRefs);

    if (
      linkCandidates.length > 0 &&
      !primaryRankedCandidatesFromCommonPath &&
      !hasRetainedCorePolicyOrControlSurface(observations) &&
      commonPathCandidates.length > 0
    ) {
      commonPathFallbackUsed = true;
      const commonPathRankedCandidates = speculativeCommonPathRankedCandidates ??
        deterministicCommonPathFetchFallback(commonPathCandidates);
      const commonPathResults = await fetchPolicyCandidateGroup({
        input,
        fetchCaches: policyDocumentFetchCaches,
        timingBreakdown,
        moduleStartedAtMs,
        rankedCandidates: renderedDiscoveryDeadlineReached ? commonPathRankedCandidates
          : await withBrowserPreviewCandidate(commonPathRankedCandidates),
        labelPrefix: "common-path policy",
        policySurfaceTextArtifactBudget,
        prefetchedOnly: renderedDiscoveryDeadlineReached,
      });
      observations.push(...commonPathResults.observations);
      artifactRefs.push(...commonPathResults.artifactRefs);
    }

    const secondaryCandidates = retainAtMostOneBoundedPolicySupplement(
      mergeSupplementalPolicyCandidates(
        [],
        dedupeCandidates(policyResults.secondaryCandidates),
        input.discoveryMode === "fast"
          ? MAX_FAST_SECONDARY_CANDIDATES_TO_FETCH
          : MAX_SECONDARY_CANDIDATES_TO_FETCH,
        observations,
      ),
    );
    if (secondaryCandidates.length > 0) {
      const secondaryResults = await fetchPolicyCandidateGroup({
        input,
        fetchCaches: policyDocumentFetchCaches,
        timingBreakdown,
        moduleStartedAtMs,
        rankedCandidates: secondaryCandidates,
        labelPrefix: "secondary policy",
        policySurfaceTextArtifactBudget,
      });
      observations.push(...secondaryResults.observations);
      artifactRefs.push(...secondaryResults.artifactRefs);
    }

    observations.push(...privacyAliasesForCombinedPrivacyCookieSurfaces(observations));
    observations.splice(
      0,
      observations.length,
      ...applyGoverningPolicySelection(observations),
    );

    artifactRefs.push(await writePolicyCaptureDiagnostics({
      input,
      moduleStartedAtMs,
      staticCandidateCount,
      renderedCandidateCount,
      observedCandidateCount,
      commonPathFallbackUsed,
      observations,
      candidates: browserPreviewCandidate ? [browserPreviewCandidate, ...linkCandidates] : linkCandidates,
      policyFetchDiagnostics,
    }));

    const staticDocumentUrl = successfulPolicyFetchFinalUrl(homepage, input.normalizedUrl);
    const negativeSearchEvidence: PolicyNegativeSearchEvidence | undefined =
      terminalAccess === "representative_page" && homepage.bodyTruncated === false &&
      renderedInspection && staticDocumentUrl === renderedInspection.documentUrl &&
      !renderedDiscoveryDeadlineReached &&
      !linkCandidates.some((candidate) => candidate.discoveryMethod !== "guessed_common_path" &&
        candidate.deterministicSurfaceType === "privacy_policy")
        ? {
          contractVersion: "certscore.policy-negative-search.v1",
          requestedUrl: requestedPolicyUrl,
          staticDocumentUrl,
          renderedDocumentUrl: renderedInspection.documentUrl,
          staticDocumentHash: createHash("sha256").update(homepage.text).digest("hex"),
          renderedInspectionHash: renderedInspection.sourceHash,
          staticInspectionComplete: true,
          renderedInspectionComplete: true,
          representativeDocuments: true,
          observedPrivacyCandidateCount: 0,
          uninspectedFrameCount: 0,
          uninspectedShadowRootCount: 0,
          candidateEnumerationTruncated: false,
        } : undefined;
    return {
      moduleRun: completedPolicyModuleRun(),
      negativeSearchEvidence,
      policySurfaceObservations: observations,
      privacyChoiceInspection,
      artifactRefs,
    };
  } catch (error) {
    // One interrupted worker can reject the group after a sibling has published.
    for (const result of publishedDocuments) appendPolicyResults(result);
    const diagnosticWriteError = await retainFailureDiagnostics();
    const parentCancellation = abortReason(parentSignal);
    if (parentCancellation) throw parentCancellation;
    if (externalPolicyDeadlineReached || policyDeadlineController.signal.aborted) {
      return {
        moduleRun: withSiteFacingNavigation(moduleRun(
          observations.length > 0 ? "partial" : "skipped_budget",
          moduleStartedAt,
          moduleStartedAtMs,
          [
            `Policy-surface lane reached its absolute ${policyModuleDeadlineMs}ms deadline; retained evidence is coverage-limited.`,
            ...(diagnosticWriteError ? [`Policy-surface failure diagnostics could not be retained: ${diagnosticWriteError}`] : []),
          ],
          timingBreakdown,
        )),
        policySurfaceObservations: observations,
        privacyChoiceInspection,
        artifactRefs,
      };
    }
    return {
      moduleRun: withSiteFacingNavigation(moduleRun("failed", moduleStartedAt, moduleStartedAtMs, [
        policyModuleDeadlineReached
          ? `Policy-surface module exceeded its ${policyModuleDeadlineMs}ms hard deadline; retained evidence may be incomplete.`
          : error instanceof Error ? error.message : String(error),
        ...(diagnosticWriteError ? [`Policy-surface failure diagnostics could not be retained: ${diagnosticWriteError}`] : []),
      ], timingBreakdown)),
      policySurfaceObservations: observations,
      privacyChoiceInspection,
      artifactRefs,
    };
  } finally {
    clearTimeout(policyModuleDeadlineTimer);
    input.signal?.removeEventListener("abort", abortPolicyRuntime);
    policyDeadlineController.abort(new Error("Policy-surface lane completed; cancel remaining background work."));
    await boundedCleanup(Promise.allSettled([
      ...policyDocumentFetchCaches.direct.values(),
      ...policyDocumentFetchCaches.rendered.values(),
    ]), 500);
    await boundedCleanup(policyBrowserRuntime.close());
  }
}

export async function recoverPolicyDocumentsFromRetainedRenderedLinks(input: {
  scannerInput: PolicySurfaceScannerInput;
  links: RetainedRenderedPolicyLink[];
  existingObservations: PolicySurfaceObservation[];
  evidenceRef?: EvidenceRef;
}): Promise<{
  artifactRefs: ArtifactRef[];
  observations: PolicySurfaceObservation[];
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
}> {
  if((input.scannerInput.stopAfterAccessBlock||process.env.CERTSCORE_CALIBRATION_STOP_AFTER_ACCESS_BLOCK==="1")&&
    input.existingObservations.some(row=>[401,403,429,451].includes(row.httpStatus??0)))return {artifactRefs:[],observations:[],timingBreakdown:[]};
  const targetSite = getRegistrableDomainFromUrl(input.scannerInput.normalizedUrl);
  const usableTargetPrivacyDocumentRetained = input.existingObservations.some((observation) =>
    observation.surfaceType === "privacy_policy" &&
    observation.status === "fetched" &&
    observation.documentEvaluationState !== "insufficient" &&
    (
      observation.targetRelationship === "target_controller" ||
      observation.targetRelationship === "first_party_brand" ||
      Boolean(
        targetSite &&
        getRegistrableDomainFromUrl(observation.normalizedUrl ?? observation.url) === targetSite
      )
    )
  );
  if (usableTargetPrivacyDocumentRetained || input.links.length === 0) {
    return { artifactRefs: [], observations: [], timingBreakdown: [] };
  }

  const moduleStartedAtMs = Date.now();
  const parentDeadlineRemainingMs = deadlineRemainingMs(input.scannerInput.absoluteDeadlineAtMs);
  if (parentDeadlineRemainingMs < 1_500) {
    return { artifactRefs: [], observations: [], timingBreakdown: [] };
  }
  const timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]> = [];
  const diagnostics: PolicyFetchDiagnosticsCollector = {
    failedFetches: [],
    successfulFetches: [],
    protectedObservedFetchAttempts: 0,
    renderedRecoveryAttempts: 0,
    renderedRecoverySuccesses: 0,
    seenFailureKeys: new Set(),
  };
  const browserRuntime = createPolicyBrowserRuntime(input.scannerInput.browser);
  const recoveryInput: PolicySurfaceScannerInput = {
    ...input.scannerInput,
    absoluteDeadlineAtMs: Math.min(
      moduleStartedAtMs + 12_000,
      input.scannerInput.absoluteDeadlineAtMs ?? Number.POSITIVE_INFINITY,
    ),
    internalBudgetMs: Math.min(12_000, parentDeadlineRemainingMs),
    renderedRecoverySessionPrimerUrl: input.links.find((link) =>
      isPolicySessionPrimerCompatible(input.scannerInput.normalizedUrl, link.pageUrl)
    )?.pageUrl ?? input.scannerInput.normalizedUrl,
    renderedRecoveryLinkContexts: input.links,
  };
  const fetchCaches: PolicyDocumentFetchCaches = {
    browserRuntime,
    diagnostics,
    analysis: new Map(),
    direct: new Map(),
    rendered: new Map(),
    runCandidate: createConcurrencyLimiter(POLICY_FETCH_CONCURRENCY),
    runRenderedFetch: createConcurrencyLimiter(POLICY_RENDERED_FETCH_CONCURRENCY),
    scanSignal: input.scannerInput.signal,
  };
  if(input.scannerInput.stopAfterAccessBlock||process.env.CERTSCORE_CALIBRATION_STOP_AFTER_ACCESS_BLOCK==="1")blockBoundPolicyFetchCaches.add(fetchCaches.direct);
  try {
    const existingKeys = new Set(input.existingObservations
      .filter((observation) => observation.status === "fetched")
      .map(policySurfaceObservationKey));
    const candidates = prioritizePolicyCandidateEvaluation(
      policySurfaceCandidatesFromRetainedRenderedLinks(input.links, false)
        .map((candidate) => ({
          ...candidate,
          normalizedUrl: canonicalPolicyUrlIdentity(candidate.normalizedUrl),
        })),
    )
      .filter((candidate) =>
        candidate.deterministicSurfaceType === "privacy_policy" ||
        candidate.deterministicSurfaceType === "cookie_policy"
      )
      .filter((candidate) =>
        !existingKeys.has(`${candidate.deterministicSurfaceType}:${canonicalPolicyUrlIdentity(candidate.normalizedUrl)}`)
      )
      .slice(0, 3);
    if (candidates.length === 0) {
      return { artifactRefs: [], observations: [], timingBreakdown };
    }
    const recovered = await fetchPolicyCandidateGroup({
      input: recoveryInput,
      fetchCaches,
      timingBreakdown,
      moduleStartedAtMs,
      rankedCandidates: candidates,
      labelPrefix: "rendered-link recovery",
      policySurfaceTextArtifactBudget: {
        remainingChars: MAX_POLICY_SURFACE_TEXT_ARTIFACT_TOTAL_CHARS,
      },
    });
    const recoveredFacets = [...recovered.observations, ...privacyAliasesForCombinedPrivacyCookieSurfaces(recovered.observations)];
    const observations = recoveredFacets.map((observation) => ({
      ...observation,
      evidenceRefs: input.evidenceRef
        ? uniqueEvidenceRefs([...(observation.evidenceRefs ?? []), input.evidenceRef])
        : observation.evidenceRefs,
    }));
    const diagnosticsPath = await input.scannerInput.artifactWriter.writeJsonArtifact(
      "PolicyRenderedLinkRecoveryDiagnostics.json",
      {
        artifactVersion: "policy_rendered_link_recovery_diagnostics.v1",
        generatedAt: new Date().toISOString(),
        candidateCount: candidates.length,
        fetchedCount: observations.filter((observation) => observation.status === "fetched").length,
        usableDocumentCount: observations.filter((observation) =>
          observation.documentEvaluationState === "usable"
        ).length,
        protectedObservedFetchAttempts: diagnostics.protectedObservedFetchAttempts,
        renderedRecoveryAttempts: diagnostics.renderedRecoveryAttempts,
        renderedRecoverySuccesses: diagnostics.renderedRecoverySuccesses,
        failedFetches: diagnostics.failedFetches,
        successfulFetches: diagnostics.successfulFetches,
        durationMs: Date.now() - moduleStartedAtMs,
      },
    );
    return {
      observations,
      timingBreakdown,
      artifactRefs: [
        ...recovered.artifactRefs,
        {
          artifactId: "policy_rendered_link_recovery_diagnostics",
          artifactType: "json",
          path: diagnosticsPath,
          createdAt: new Date().toISOString(),
          sourceScanner: SOURCE_SCANNER,
          scenario: SCENARIO,
          sensitivity: "internal_only",
          redactionStatus: "internal_only",
          relatedEventIds: [],
          label: "Rendered policy-link recovery diagnostics",
        },
      ],
    };
  } finally {
    await boundedCleanup(Promise.allSettled([
      ...fetchCaches.direct.values(),
      ...fetchCaches.rendered.values(),
    ]), 500);
    await boundedCleanup(browserRuntime.close());
  }
}

function privacyAliasesForCombinedPrivacyCookieSurfaces(
  observations: PolicySurfaceObservation[],
): PolicySurfaceObservation[] {
  const existingPrivacyUrls = new Set(observations
    .filter((observation) =>
      observation.surfaceType === "privacy_policy" &&
      (observation.status === "fetched" || observation.status === "observed")
    )
    .map((observation) => observation.normalizedUrl ?? observation.url)
    .filter(Boolean));

  const privacyAliases = observations
    .filter((observation) =>
      observation.surfaceType === "cookie_policy" &&
      combinedPrivacyCookieSurfaceText(observation) &&
      !existingPrivacyUrls.has(observation.normalizedUrl ?? observation.url),
    )
    .map((observation) => ({
      ...observation,
      observationId: `${observation.observationId}_privacy_alias`,
      discoveryMethod: observation.discoveryMethod,
      surfaceType: "privacy_policy" as const,
      directVsInferred: "mixed" as const,
      classifierReasonCodes: uniqueStrings([
        ...(observation.classifierReasonCodes ?? []),
        "combined_privacy_cookie_surface",
      ]).slice(0, 16),
    }));
  // One canonical combined document supplies two surface facets, with one fetch
  // and one analysis. Keep the cookie facet without repeating paid extraction.
  const fetchedCookieUrls = new Set(observations.filter(row => row.surfaceType === "cookie_policy" && row.status === "fetched").map(row => row.normalizedUrl ?? row.url));
  const cookieAliases = observations.filter(row => row.surfaceType === "privacy_policy" && row.status === "fetched" &&
    row.classifierReasonCodes?.includes("variant_combined_privacy_cookie_surface") && !fetchedCookieUrls.has(row.normalizedUrl ?? row.url))
    .map(row => ({ ...row, observationId: `${row.observationId}_cookie_facet`, surfaceType: "cookie_policy" as const,
      // Shared document provenance, separate surface semantics: GDPR topics
      // remain exclusively on the privacy facet, never duplicated as cookie facts.
      article13DisclosureSignals: [], discardedArticle13DisclosureSignals: [], gdprTransparencyTopicCandidates: [],
      retainedArticle13SectionEvidence: [], gdprTransparencyTopicCoverageDiagnostics: [],
    }));
  return [...privacyAliases, ...cookieAliases];
}

function combinedPrivacyCookieSurfaceText(observation: PolicySurfaceObservation) {
  if (observation.classifierReasonCodes?.includes("variant_combined_privacy_cookie_surface")) {
    return true;
  }
  const value = [
    observation.normalizedUrl,
    observation.url,
    observation.linkText,
    observation.title,
    observation.surroundingTextExcerpt,
  ].join(" ");
  return /privacy[-\s&/]+cookie|privacy.*cookie statement|privacy and cookie|privacy & cookie/i.test(value);
}

async function writePolicyCaptureDiagnostics(input: {
  input: PolicySurfaceScannerInput;
  moduleStartedAtMs: number;
  staticCandidateCount: number;
  renderedCandidateCount: number;
  observedCandidateCount: number;
  commonPathFallbackUsed: boolean;
  observations: PolicySurfaceObservation[];
  candidates?: PolicySurfaceCandidate[];
  policyFetchDiagnostics: PolicyFetchDiagnosticsCollector;
}): Promise<ArtifactRef> {
  const fetchedObservations = input.observations.filter((observation) => observation.status === "fetched");
  const coreSurfaces = fetchedObservations.filter((observation) =>
    isCorePolicyOrControlSurface(observation) &&
    !isStateSpecificPrivacyPath(observation.normalizedUrl ?? observation.url)
  );
  const observedLinkCount = input.observations.filter((observation) =>
    observation.linkObservationState === "observed"
  ).length;
  const fetchStartedCount = input.observations.filter((observation) =>
    observation.documentFetchState === "fetched" || observation.documentFetchState === "failed"
  ).length;
  const skippedBudgetCount = input.observations.filter((observation) =>
    observation.documentFetchState === "skipped_budget" || observation.status === "skipped_budget"
  ).length;
  const usableDocumentCount = input.observations.filter((observation) =>
    observation.documentEvaluationState === "usable"
  ).length;
  const path = await input.input.artifactWriter.writeJsonArtifact("PolicySurfaceCaptureDiagnostics.json", {
    artifactVersion: "policy_surface_capture_diagnostics.v2",
    sourceScanner: SOURCE_SCANNER,
    generatedAt: new Date().toISOString(),
    normalizedUrl: input.input.normalizedUrl,
    corePolicySurfaceRetained: coreSurfaces.length > 0,
    coreSurfaceTypes: uniqueStrings(coreSurfaces.map((observation) => observation.surfaceType)),
    observedCandidateCount: input.observedCandidateCount,
    staticCandidateCount: input.staticCandidateCount,
    renderedCandidateCount: input.renderedCandidateCount,
    commonPathFallbackUsed: input.commonPathFallbackUsed,
    oneHopSelections: input.policyFetchDiagnostics.oneHopSelections ?? [],
    fetchedCount: fetchedObservations.length,
    failedCandidateCount: input.observations.filter((observation) => observation.status === "failed").length,
    funnel: {
      candidateDiscoveredCount: input.staticCandidateCount + input.renderedCandidateCount,
      candidateSelectedCount: input.observations.length,
      documentFetchStartedCount: fetchStartedCount,
      documentFetchedCount: fetchedObservations.length,
      documentUsableCount: usableDocumentCount,
      fetchFailedCount: input.observations.filter((observation) => observation.documentFetchState === "failed").length,
      observedLinkCount,
      protectedObservedFetchAttempts: input.policyFetchDiagnostics.protectedObservedFetchAttempts,
      renderedRecoveryAttempts: input.policyFetchDiagnostics.renderedRecoveryAttempts,
      renderedRecoverySuccesses: input.policyFetchDiagnostics.renderedRecoverySuccesses,
      skippedBudgetCount,
      skippedAfterSameOrigin403Count: input.observations.filter(observation =>
        observation.selectionReasonCodes?.includes("guess_skipped_after_same_origin_403s")).length,
    },
    homepageFetch: input.policyFetchDiagnostics.homepageFetch,
    failedFetches: input.policyFetchDiagnostics.failedFetches,
    successfulFetches: input.policyFetchDiagnostics.successfulFetches,
    candidateSummary: summarizePolicyCandidates(input.candidates ?? []),
    winningSurfaceUrls: coreSurfaces
      .map((observation) => observation.normalizedUrl ?? observation.url)
      .filter((value, index, values) => values.indexOf(value) === index)
      .slice(0, 8),
    policyCaptureDurationMs: Date.now() - input.moduleStartedAtMs,
    deterministicAnalysisCacheHits: input.policyFetchDiagnostics.deterministicAnalysisCacheHits ?? 0,
  });
  return {
    artifactId: "policy_surface_capture_diagnostics",
    artifactType: "json",
    path,
    createdAt: new Date().toISOString(),
    sourceScanner: SOURCE_SCANNER,
    scenario: SCENARIO,
    sensitivity: "internal_only",
    redactionStatus: "internal_only",
    relatedEventIds: [],
    label: "Policy surface capture diagnostics",
  };
}

function recordPolicyFetchDiagnostic(
  collector: PolicyFetchDiagnosticsCollector,
  input: {
    stage: PolicyFetchDiagnostic["stage"];
    result: FetchTextResult;
    candidate?: PolicySurfaceCandidate;
  },
): void {
  if (input.result.guessSkipped) return;
  const attempts = (input.result.attempts ?? []).map((attempt) => ({
    ...attempt,
    requestedUrl: boundedDiagnosticUrl(attempt.requestedUrl),
    ...(attempt.finalUrl ? { finalUrl: boundedDiagnosticUrl(attempt.finalUrl) } : {}),
    ...(attempt.firstEffectiveUrl
      ? { firstEffectiveUrl: sanitizedSiteFacingUrl(attempt.firstEffectiveUrl) }
      : {}),
    ...(attempt.contentType ? { contentType: attempt.contentType.slice(0, 120) } : {}),
  }));
  const failedAttempt = [...attempts].reverse().find((attempt) => attempt.outcome !== "fetched");
  const diagnostic: PolicyFetchDiagnostic = {
    stage: input.stage,
    ...(input.candidate
      ? {
          candidateUrl: boundedDiagnosticUrl(input.candidate.normalizedUrl),
          discoveryMethod: input.candidate.discoveryMethod,
          surfaceType: input.candidate.deterministicSurfaceType,
        }
      : {}),
    ok: input.result.ok,
    ...(input.result.status !== undefined ? { httpStatus: input.result.status } : {}),
    ...(!input.result.ok && failedAttempt
      ? { failureReason: failedAttempt.outcome as Exclude<PolicyFetchAttemptOutcome, "fetched"> }
      : {}),
    attempts,
    ...(input.result.recoveryDiagnostic ? {recoveryDiagnostic:input.result.recoveryDiagnostic} : {}),
  };
  if (input.stage === "homepage") {
    collector.homepageFetch = diagnostic;
  }
  if (input.result.ok) {
    if (input.stage !== "homepage" && collector.successfulFetches.length < MAX_POLICY_FETCH_DIAGNOSTICS) {
      collector.successfulFetches.push(diagnostic);
    }
    return;
  }
  if (collector.failedFetches.length >= MAX_POLICY_FETCH_DIAGNOSTICS) {
    return;
  }
  const failureKey = JSON.stringify([
    diagnostic.stage,
    diagnostic.candidateUrl,
    diagnostic.httpStatus,
    diagnostic.failureReason,
  ]);
  if (collector.seenFailureKeys.has(failureKey)) {
    return;
  }
  collector.seenFailureKeys.add(failureKey);
  collector.failedFetches.push(diagnostic);
}

function boundedDiagnosticUrl(value: string): string {
  try {
    return canonicalPolicyUrlIdentity(value).slice(0, 500);
  } catch {
    return value.replace(/[?#].*$/, "").slice(0, 500);
  }
}

function sanitizedSiteFacingUrl(value: string): string {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    url.hash = "";
    url.search = "";
    return url.toString().slice(0, 500);
  } catch {
    return value.replace(/[?#].*$/, "").slice(0, 500);
  }
}

interface ProcessPolicyCandidateInput {
  input: PolicySurfaceScannerInput;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
  moduleStartedAtMs: number;
  candidate: PolicySurfaceCandidate;
  candidateIndex: number;
  policySurfaceTextArtifactBudget: PolicySurfaceTextArtifactBudget;
  fetchCaches: PolicyDocumentFetchCaches;
  processingProgress?: PolicyCandidateProcessingProgress;
  prefetchedOnly?: boolean;
  suppressCommonPathRenderedRecovery?: boolean;
  directOnly?: boolean;
}

interface PolicyCandidateProcessingProgress {
  documentFetched: boolean;
  retentionStarted: boolean;
  fetchedCheckpoint?: ProcessPolicyCandidateResult;
}

interface ProcessPolicyCandidateResult {
  observation: PolicySurfaceObservation;
  artifactRefs: ArtifactRef[];
  secondaryCandidates: PolicySurfaceCandidate[];
  secondaryCandidateObservations?: PolicySurfaceObservation[];
}

async function fetchRankedPolicyCandidates(input: {
  input: PolicySurfaceScannerInput;
  fetchCaches: PolicyDocumentFetchCaches;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
  moduleStartedAtMs: number;
  candidates: PolicySurfaceCandidate[];
  excludedCandidates?: PolicySurfaceCandidate[];
  labelPrefix: string;
  policySurfaceTextArtifactBudget: PolicySurfaceTextArtifactBudget;
}): Promise<{ observations: PolicySurfaceObservation[]; artifactRefs: ArtifactRef[]; secondaryCandidates: PolicySurfaceCandidate[] }> {
  const deterministicCommonPathRanked = input.candidates.every((candidate) => candidate.discoveryMethod === "guessed_common_path")
    ? deterministicCommonPathFetchFallback(input.candidates)
    : [];
  let rankedCandidates = await recordPolicyTiming(
    input.timingBreakdown,
    `${input.labelPrefix} Nano ranking`,
    `Rank ${input.candidates.length} fallback policy candidates for supported surfaces.`,
    () => rankCandidatesWithRequiredNano(input.input, input.candidates),
  );
  if (deterministicCommonPathRanked.length > 0) {
    rankedCandidates = mergeCommonPathFallbackCandidates(
      deterministicCommonPathRanked,
      rankedCandidates,
    );
  } else if (rankedCandidates.length === 0) {
    rankedCandidates = deterministicFetchFallback(input.candidates);
  }
  if (input.excludedCandidates?.length) {
    const excluded = new Set(input.excludedCandidates.map(policyEvaluationCandidateKey));
    rankedCandidates = prioritizePolicyCandidateEvaluation(rankedCandidates)
      .slice(0, candidateGroupFetchLimit(rankedCandidates))
      .filter(candidate => !excluded.has(policyEvaluationCandidateKey(candidate)));
  }
  return fetchPolicyCandidateGroup({
    input: input.input,
    fetchCaches: input.fetchCaches,
    timingBreakdown: input.timingBreakdown,
    moduleStartedAtMs: input.moduleStartedAtMs,
    rankedCandidates,
    labelPrefix: input.labelPrefix,
    policySurfaceTextArtifactBudget: input.policySurfaceTextArtifactBudget,
  });
}

async function fetchPolicyCandidateGroup(input: {
  input: PolicySurfaceScannerInput;
  fetchCaches: PolicyDocumentFetchCaches;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
  moduleStartedAtMs: number;
  rankedCandidates: PolicySurfaceCandidate[];
  labelPrefix: string;
  policySurfaceTextArtifactBudget: PolicySurfaceTextArtifactBudget;
  prefetchedOnly?: boolean;
  suppressCommonPathRenderedRecovery?: boolean;
  directOnly?: boolean;
}): Promise<{ observations: PolicySurfaceObservation[]; artifactRefs: ArtifactRef[]; secondaryCandidates: PolicySurfaceCandidate[] }> {
  const ranked = prioritizePolicyCandidateEvaluation(input.rankedCandidates);
  // Keep the existing slots available for linked notices, validated seeds and
  // already-started documents when new guesses on this origin are suppressed.
  const stopped = (candidate: PolicySurfaceCandidate) => candidate.discoveryMethod === "guessed_common_path" &&
    input.fetchCaches.guessStop?.shouldSkipNewGuess(candidate.normalizedUrl) === true &&
    !input.fetchCaches.direct.has(policyDocumentFetchCacheKey(candidate.normalizedUrl));
  const toFetch = ranked.sort((a, b) => Number(stopped(a)) - Number(stopped(b)))
    .slice(0, candidateGroupFetchLimit(input.rankedCandidates));
  const hasObservedPrivacyPolicyCandidate = toFetch.some((candidate) =>
    candidate.deterministicSurfaceType === "privacy_policy" &&
    !isCommonPathFallbackCandidate(candidate) &&
    candidate.clickable === true
  );
  const policyResults = await recordPolicyTiming(
    input.timingBreakdown,
    `${input.labelPrefix} fetch group`,
    input.prefetchedOnly
      ? "Project warmed policy candidates sequentially until one fetched document is retained; this late rescue starts no new direct network work."
      : `Fetch and project up to ${toFetch.length} ranked policy candidates with concurrency ${POLICY_FETCH_CONCURRENCY}. Child fetch/topic timings may overlap and do not sum to wall time.`,
    () => input.prefetchedOnly
      ? processLatePrefetchedPolicyCandidates({ ...input, toFetch })
      : mapWithConcurrency(
          toFetch.map((candidate, candidateIndex) => ({ candidate, candidateIndex })),
          POLICY_FETCH_CONCURRENCY,
          async ({ candidate, candidateIndex }) => input.fetchCaches.runCandidate(async () => {
            const result = await processPolicyCandidateBeforeDeadline({
            input: input.input,
            fetchCaches: input.fetchCaches,
            timingBreakdown: input.timingBreakdown,
            moduleStartedAtMs: input.moduleStartedAtMs,
            candidate,
            candidateIndex,
            policySurfaceTextArtifactBudget: input.policySurfaceTextArtifactBudget,
            prefetchedOnly: input.prefetchedOnly,
            directOnly: input.directOnly,
            suppressCommonPathRenderedRecovery: hasObservedPrivacyPolicyCandidate || input.suppressCommonPathRenderedRecovery,
          });
          // The index has already selected this exact one-hop policy child.
          // Reuse this worker slot before unrelated guessed URLs consume the
          // shared deadline; remove it from the later supplemental queue.
          const child = result.secondaryCandidates.find(candidate => candidate.selectionReasonCodes?.includes("deterministic_california_supplement_selection"))
            ?? result.secondaryCandidates[0];
          const declaredInTerms = child?.selectionReasonCodes?.includes(TERMS_POLICY_REFERENCE);
          if (candidate.traversalDepth !== 1 && !input.fetchCaches.earlyIndexChildClaimed &&
              (result.observation.documentRole === "policy_index" ||
                declaredInTerms ||
                result.observation.documentRole === "policy_document" && child?.selectionReasonCodes?.includes("deterministic_california_supplement_selection")) &&
              result.secondaryCandidates.length === 1 && child &&
              (child.selectionReasonCodes?.includes("deterministic_california_supplement_selection") ||
                !toFetch.some(primary => policyDocumentFetchCacheKey(primary.normalizedUrl) === policyDocumentFetchCacheKey(child.normalizedUrl))) &&
              isBoundedSameOriginPolicySupplement(child)) {
            input.fetchCaches.earlyIndexChildClaimed = true;
            const childResult = await processPolicyCandidateBeforeDeadline({
              input: input.input, fetchCaches: input.fetchCaches,
              timingBreakdown: input.timingBreakdown, moduleStartedAtMs: input.moduleStartedAtMs,
              candidate: child, candidateIndex: 0,
              policySurfaceTextArtifactBudget: input.policySurfaceTextArtifactBudget,
              directOnly: input.directOnly,
              suppressCommonPathRenderedRecovery: true,
            });
            return { ...result, secondaryCandidates: result.secondaryCandidates.filter(candidate => candidate !== child),
              artifactRefs: [...result.artifactRefs, ...childResult.artifactRefs],
              secondaryCandidateObservations: [...(result.secondaryCandidateObservations ?? []), childResult.observation,
                ...(childResult.secondaryCandidateObservations ?? [])],
            };
          }
          return result;
          }),
        ),
  );
  return {
    artifactRefs: policyResults.flatMap((result) => result.artifactRefs),
    observations: [
      ...policyResults.map((result) => result.observation),
      ...policyResults.flatMap((result) => result.secondaryCandidateObservations ?? []),
    ],
    secondaryCandidates: policyResults.flatMap((result) => result.secondaryCandidates)
      .filter(candidate => !input.fetchCaches.earlyIndexChildClaimed || !isBoundedSameOriginPolicySupplement(candidate)),
  };
}

async function processLatePrefetchedPolicyCandidates(input: {
  input: PolicySurfaceScannerInput;
  fetchCaches: PolicyDocumentFetchCaches;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
  moduleStartedAtMs: number;
  policySurfaceTextArtifactBudget: PolicySurfaceTextArtifactBudget;
  toFetch: PolicySurfaceCandidate[];
}): Promise<ProcessPolicyCandidateResult[]> {
  const results: ProcessPolicyCandidateResult[] = [];
  for (const [candidateIndex, candidate] of input.toFetch.entries()) {
    const result = await processPolicyCandidateBeforeDeadline({
      input: input.input,
      fetchCaches: input.fetchCaches,
      timingBreakdown: input.timingBreakdown,
      moduleStartedAtMs: input.moduleStartedAtMs,
      candidate,
      candidateIndex,
      policySurfaceTextArtifactBudget: input.policySurfaceTextArtifactBudget,
      prefetchedOnly: true,
    });
    results.push(result);
    if (
      result.observation.status === "fetched" &&
      result.observation.documentEvaluationState === "usable"
    ) {
      const child=input.fetchCaches.warmedCaliforniaSupplement;
      if(child && !results.some(row=>row.observation.normalizedUrl===child.normalizedUrl) &&
         input.fetchCaches.direct.has(policyDocumentFetchCacheKey(child.normalizedUrl))) {
        results.push(await processPolicyCandidateBeforeDeadline({...input,candidate:child,candidateIndex:0,prefetchedOnly:true}));
      }
      break;
    }
    if (deadlineRemainingMs(input.input.absoluteDeadlineAtMs) < 1_000) {
      break;
    }
  }
  return results;
}

export function prioritizePolicyCandidateEvaluation(
  rankedCandidates: PolicySurfaceCandidate[],
): PolicySurfaceCandidate[] {
  const seen = new Set<string>();
  return rankedCandidates
    .filter((candidate) => !isObviousCommercePolicyFalsePositive(candidate))
    .map((candidate, originalIndex) => ({ candidate, originalIndex }))
    .sort((left, right) =>
      Number(Boolean(right.candidate.verifiedDocument)) - Number(Boolean(left.candidate.verifiedDocument)) ||
      Number(isBrowserPolicyFallback(right.candidate)) - Number(isBrowserPolicyFallback(left.candidate)) ||
      californiaDocumentPriority(left.candidate) - californiaDocumentPriority(right.candidate) ||
      observedPolicyDocumentPriority(left.candidate) - observedPolicyDocumentPriority(right.candidate) ||
      surfacePriority(left.candidate.deterministicSurfaceType) - surfacePriority(right.candidate.deterministicSurfaceType) ||
      policyCandidateDiscoveryPriority(left.candidate) - policyCandidateDiscoveryPriority(right.candidate) ||
      commonPathEvaluationPriority(left.candidate) - commonPathEvaluationPriority(right.candidate) ||
      policyDocumentScopePriority(left.candidate) - policyDocumentScopePriority(right.candidate) ||
      policyCandidateProtectionPriority(left.candidate) - policyCandidateProtectionPriority(right.candidate) ||
      policyCandidateQualityScore(right.candidate) - policyCandidateQualityScore(left.candidate) ||
      right.candidate.deterministicScore - left.candidate.deterministicScore ||
      left.originalIndex - right.originalIndex
    )
    .map(({ candidate }) => candidate)
    .filter((candidate) => {
      const key = policyEvaluationCandidateKey(candidate);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function commonPathEvaluationPriority(candidate: PolicySurfaceCandidate): number {
  return isCommonPathFallbackCandidate(candidate) ? commonPathPriority(candidate) : 0;
}

function policyDocumentScopePriority(candidate: PolicySurfaceCandidate): number {
  if (candidate.deterministicSurfaceType !== "privacy_policy") return 0;
  const label = normalizeWhitespace(candidate.linkText).toLowerCase();
  if (/^(?:privacy|data protection) (?:policy|notice)$/.test(label)) return 0;
  if (
    /\b(?:consumer health|health (?:privacy|data)|children(?:'s)?|child privacy|state privacy|biometric|employee|applicant|job candidate)\b/.test(label)
  ) {
    return 2;
  }
  return 1;
}

function policyEvaluationCandidateKey(candidate: PolicySurfaceCandidate): string {
  if (candidate.observationOnly && candidate.selector) {
    return `${candidate.normalizedUrl}#${candidate.selector}`;
  }
  try {
    const parsed = new URL(canonicalPolicyUrlIdentity(candidate.normalizedUrl));
    if (parsed.hash && classifyPrivacySurface({ url: parsed.toString() }).surfaceType === "unknown") {
      parsed.hash = "";
    }
    parsed.pathname = parsed.pathname.replace(/\/+$/, "") || "/";
    return parsed.toString();
  } catch {
    return candidate.normalizedUrl.replace(/\/+$/, "") || "/";
  }
}

export async function processPolicyCandidateBeforeDeadline(
  input: ProcessPolicyCandidateInput,
  processCandidate = processPolicyCandidate,
): Promise<ProcessPolicyCandidateResult> {
  const absoluteRemainingMs = deadlineRemainingMs(input.input.absoluteDeadlineAtMs);
  if (absoluteRemainingMs <= 10 || input.input.signal?.aborted) {
    return skippedBudgetCandidateResult(input.candidate);
  }
  const candidateController = new AbortController();
  const candidateSignal = combineAbortSignals(input.input.signal, candidateController.signal);
  const processingProgress: PolicyCandidateProcessingProgress = {
    documentFetched: false,
    retentionStarted: false,
  };
  const candidateInput: ProcessPolicyCandidateInput = {
    ...input,
    input: { ...input.input, signal: candidateSignal, candidateRecoveryDeadlineAtMs: Math.min(
      input.input.absoluteDeadlineAtMs ?? Infinity,
      Date.now() + POLICY_CANDIDATE_PROCESSING_TIMEOUT_MS,
    ) - POLICY_CANDIDATE_PUBLICATION_GRACE_MS },
    processingProgress,
  };
  let processingSettled = false;
  const processingPromise = processCandidate(candidateInput).finally(() => {
    processingSettled = true;
  });
  void processingPromise.catch(() => undefined);
  try {
    const settled = await settlePolicyCandidateProcessingBeforeDeadline({
      processingPromise,
      shouldAwaitPublication: () => processingProgress.documentFetched || processingProgress.retentionStarted,
      signal: input.input.signal,
      absoluteDeadlineAtMs: input.input.absoluteDeadlineAtMs,
    });
    if (settled.status === "completed") {
      if (settled.value.observation.documentFetchState === "fetched" && settled.value.artifactRefs.length > 0 &&
          !input.input.signal?.aborted) {
        input.input.onRetainedPolicyDocument?.(structuredClone({
          moduleRun: moduleRun("partial", new Date(input.moduleStartedAtMs).toISOString(), input.moduleStartedAtMs,
            ["policy_output_partial_completed_documents_checkpoint"], input.timingBreakdown),
          policySurfaceObservations: [settled.value.observation, ...(settled.value.secondaryCandidateObservations ?? [])],
          artifactRefs: settled.value.artifactRefs,
        }));
      }
      return settled.value;
    }
    candidateController.abort(new Error("Policy candidate processing budget exhausted."));
    return processingProgress.fetchedCheckpoint ?? skippedBudgetCandidateResult(input.candidate);
  } catch (error) {
    if (input.input.signal?.aborted && processingProgress.fetchedCheckpoint) return processingProgress.fetchedCheckpoint;
    throw error;
  } finally {
    candidateController.abort(new Error("Policy candidate processing settled."));
    if (!processingSettled) {
      await boundedCleanup(processingPromise, 250);
    }
  }
}

export async function settlePolicyCandidateProcessingBeforeDeadline<T>(input: {
  processingPromise: Promise<T>;
  shouldAwaitPublication: () => boolean;
  signal?: AbortSignal;
  absoluteDeadlineAtMs?: number;
  processingTimeoutMs?: number;
  publicationGraceMs?: number;
}): Promise<{ status: "completed"; value: T } | { status: "timed_out" | "aborted" }> {
  const processingTimeoutMs = input.processingTimeoutMs ?? POLICY_CANDIDATE_PROCESSING_TIMEOUT_MS;
  const publicationGraceMs = input.publicationGraceMs ?? POLICY_CANDIDATE_PUBLICATION_GRACE_MS;
  const initialRemainingMs = deadlineRemainingMs(input.absoluteDeadlineAtMs);
  const initialWaitMs = Math.max(
    1,
    Math.min(
      processingTimeoutMs,
      Math.max(1, initialRemainingMs - publicationGraceMs),
    ),
  );
  const timedOut = Symbol("policy_candidate_timed_out");
  const aborted = Symbol("policy_candidate_aborted");
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  let abortListener: (() => void) | undefined;
  const timeoutPromise = new Promise<typeof timedOut>((resolve) => {
    timeoutHandle = setTimeout(() => resolve(timedOut), initialWaitMs);
  });
  const abortPromise = new Promise<typeof aborted>((resolve) => {
    if (input.signal?.aborted) {
      resolve(aborted);
      return;
    }
    abortListener = () => resolve(aborted);
    input.signal?.addEventListener("abort", abortListener, { once: true });
  });

  try {
    const initialResult = await Promise.race([
      input.processingPromise.then((value) => ({ status: "completed" as const, value })),
      timeoutPromise,
      abortPromise,
    ]);
    if (initialResult === aborted) {
      if (!input.shouldAwaitPublication()) return { status: "aborted" };
    } else {
      if (initialResult !== timedOut) return initialResult;
      if (!input.shouldAwaitPublication()) return { status: "timed_out" };
    }

    const graceRemainingMs = Math.max(
      0,
      Math.min(publicationGraceMs, deadlineRemainingMs(input.absoluteDeadlineAtMs)),
    );
    if (graceRemainingMs <= 0) {
      return { status: initialResult === aborted ? "aborted" : "timed_out" };
    }
    const graceTimedOut = Symbol("policy_candidate_publication_grace_timed_out");
    const graceResult = await Promise.race([
      input.processingPromise.then((value) => ({ status: "completed" as const, value })),
      new Promise<typeof graceTimedOut>((resolve) => {
        timeoutHandle = setTimeout(() => resolve(graceTimedOut), graceRemainingMs);
      }),
      // Once retained evidence is ready for publication, a parent cancellation
      // must not win this race a second time and replace it with
      // `skipped_budget`. Candidate work already observes the aborted signal;
      // this bounded grace only lets its fail-closed fallback assemble and
      // return the retained observation.
      ...(initialResult === aborted ? [] : [abortPromise]),
    ]);
    if (graceResult === aborted) return { status: "aborted" };
    if (graceResult === graceTimedOut) {
      return { status: initialResult === aborted ? "aborted" : "timed_out" };
    }
    return graceResult;
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
    if (abortListener) input.signal?.removeEventListener("abort", abortListener);
  }
}

function skippedBudgetCandidateResult(candidate: PolicySurfaceCandidate): ProcessPolicyCandidateResult {
  return {
    observation: observationFromCandidate(candidate, {
      status: "skipped_budget",
      fetchFailureReason: "scan_budget_exhausted",
      confidence: candidate.assisted?.confidence ?? candidate.deterministicScore,
    }),
    artifactRefs: [],
    secondaryCandidates: [],
  };
}

/** A successful transport is not a completed policy evaluation. No body is copied. */
export function fetchedPolicyBudgetCheckpoint(
  candidate: PolicySurfaceCandidate, fetched: FetchTextResult,
): ProcessPolicyCandidateResult | undefined {
  if (!fetched.ok || !candidate.fetchable || candidate.observationOnly) return undefined;
  return {
    observation: {
      ...observationFromCandidate(candidate, {
        status: "failed", fetchFailureReason: "scan_budget_exhausted",
        httpStatus: fetched.status,
        finalUrl: successfulPolicyFetchFinalUrl(fetched, candidate.normalizedUrl),
        redirectChain: policyFetchRedirectChain(fetched),
        confidence: candidate.assisted?.confidence ?? candidate.deterministicScore,
      }),
      documentFetchState: "fetched", documentEvaluationState: "not_attempted",
    },
    artifactRefs: [], secondaryCandidates: [],
  };
}

async function processPolicyCandidate({
  input,
  timingBreakdown,
  moduleStartedAtMs,
  candidate,
  candidateIndex,
  policySurfaceTextArtifactBudget,
  fetchCaches,
  processingProgress,
  prefetchedOnly,
  suppressCommonPathRenderedRecovery,
  directOnly,
}: ProcessPolicyCandidateInput): Promise<ProcessPolicyCandidateResult> {
  if(blockedPolicyFetchCaches.has(fetchCaches.direct) && !fetchCaches.direct.has(policyDocumentFetchCacheKey(candidate.normalizedUrl))) {
    return {observation:observationFromCandidate(candidate,{status:"observed",confidence:candidate.deterministicScore,selectionReasonCodes:[...(candidate.selectionReasonCodes??[]),"not_attempted_after_access_block"]}),artifactRefs:[],secondaryCandidates:[]};
  }
  if (candidate.observationOnly) {
    return {
      observation: observationFromCandidate(candidate, {
        status: "observed",
        confidence: Math.max(0.58, candidate.assisted?.confidence ?? candidate.deterministicScore),
      }),
      artifactRefs: [],
      secondaryCandidates: [],
    };
  }
  const boundedSameOriginSupplement = isBoundedSameOriginPolicySupplement(candidate);
  const declaredInTerms = candidate.selectionReasonCodes?.includes(TERMS_POLICY_REFERENCE) === true;
  const exactBrowserLink = isBrowserPolicyFallback(candidate);
  const exactUrlOnly = declaredInTerms || exactBrowserLink;
  directOnly ||= exactBrowserLink;
  const approvedRegionalIndexChild = boundedSameOriginSupplement &&
    candidate.selectionReasonCodes?.includes("linked_from_retained_privacy_policy_index") &&
    candidate.selectionReasonCodes?.includes("scan_region_policy_route_match");
  const supplementalDocumentBudgetMs = POLICY_SUPPLEMENTAL_FETCH_TIMEOUT_MS +
    (approvedRegionalIndexChild ? POLICY_DECLARED_NOTICE_RESOLUTION_TIMEOUT_MS : 0);
  if (approvedRegionalIndexChild) candidate = { ...candidate, selectionReasonCodes: [
    ...(candidate.selectionReasonCodes ?? []).filter(reason => reason !== "supplement_fetch_cap_2500ms"),
    "supplement_total_fetch_resolution_cap_5000ms",
  ] };
  const hasPrefetchedDirectDocument = fetchCaches.direct.has(
    policyDocumentFetchCacheKey(candidate.normalizedUrl),
  );
  const protectedObservedFetch = shouldUseProtectedObservedPolicyFetch({
    candidate,
    candidateIndex,
    input,
    moduleStartedAtMs,
  });
  const prefetchedAfterSoftBudget =
    (Date.now() - moduleStartedAtMs > input.internalBudgetMs || prefetchedOnly === true) &&
    hasPrefetchedDirectDocument;
  if (
    (Date.now() - moduleStartedAtMs > input.internalBudgetMs || prefetchedOnly === true) &&
    !hasPrefetchedDirectDocument &&
    !protectedObservedFetch
  ) {
    return {
      observation: observationFromCandidate(candidate, {
        status: "skipped_budget",
        fetchFailureReason: "scan_budget_exhausted",
        confidence: candidate.assisted?.confidence ?? candidate.deterministicScore,
      }),
      artifactRefs: [],
      secondaryCandidates: [],
    };
  }

  if (protectedObservedFetch) {
    fetchCaches.diagnostics.protectedObservedFetchAttempts += 1;
  }
  const boundedAfterSoftBudget = prefetchedAfterSoftBudget || protectedObservedFetch;

  // Fast discovery warms deterministic static policy documents while the
  // rendered lane searches for additional controls. Keep that already-bounded
  // evidence when browser startup or rendered discovery consumes the soft
  // module budget; no new direct network work is started in this case.

  const documentFetchTimeoutMs = exactBrowserLink
    ? Math.min(POLICY_SUPPLEMENTAL_FETCH_TIMEOUT_MS, remainingPolicyFetchMs(input, moduleStartedAtMs))
    : protectedObservedFetch
    ? Math.min(
        POLICY_PROTECTED_OBSERVED_FETCH_TIMEOUT_MS,
        remainingProtectedPolicyFetchMs(input, moduleStartedAtMs),
      )
    : boundedSameOriginSupplement
      ? Math.min(
          supplementalDocumentBudgetMs,
          remainingPolicyFetchMs(input, moduleStartedAtMs),
        )
      : remainingPolicyFetchMs(input, moduleStartedAtMs);
  const documentFetchStartedAtMs = Date.now();
  const prefetchedSupplement = boundedSameOriginSupplement && fetchCaches.direct.has(
    policyDocumentFetchCacheKey(candidate.normalizedUrl),
  );
  let fetched = await recordPolicyTiming(
    timingBreakdown,
    `${protectedObservedFetch ? "policy protected fetch" : "policy fetch"} ${candidateIndex + 1}`,
    `Fetch ${candidate.deterministicSurfaceType} candidate document.`,
    () => {
      const fetchPromise = fetchPolicyDocumentSingleFlight(
        fetchCaches,
        candidate.normalizedUrl,
        documentFetchTimeoutMs,
        input.signal,
        { allowWwwFallback: !exactUrlOnly && !isObservedFetchablePrivacyCandidate(candidate),
          guessed: candidate.discoveryMethod === "guessed_common_path", exactUrlOnly },
      );
      return prefetchedSupplement
        ? settlePrefetchedPolicyChild(fetchPromise, Math.min(
            supplementalDocumentBudgetMs,
            remainingPolicyFetchMs(input, moduleStartedAtMs),
          ), candidate.normalizedUrl)
        : fetchPromise;
    },
  );
  if (fetched.guessSkipped) {
    return {
      observation: observationFromCandidate(candidate, {
        status: "observed",
        confidence: candidate.deterministicScore,
        selectionReasonCodes: [...(candidate.selectionReasonCodes ?? []), "guess_skipped_after_same_origin_403s"],
      }),
      artifactRefs: [],
      secondaryCandidates: [],
    };
  }
  recordPolicyFetchDiagnostic(fetchCaches.diagnostics, {
    stage: "candidate_direct",
    result: fetched,
    candidate,
  });
  const explicitChallenge = fetched.attempts?.at(-1)?.cfMitigated === "challenge";
  const stoppedGuess = candidate.discoveryMethod === "guessed_common_path" &&
    fetchCaches.guessStop?.shouldSkipNewGuess(candidate.normalizedUrl);
  if (!fetched.ok && !explicitChallenge && !stoppedGuess && !exactUrlOnly && !boundedSameOriginSupplement && !blockedPolicyFetchCaches.has(fetchCaches.direct)) {
    const canonicalHostVariant = canonicalWwwPolicyUrlVariant(candidate.normalizedUrl);
    const remainingDirectFetchMs = documentFetchTimeoutMs - (Date.now() - documentFetchStartedAtMs);
    if (canonicalHostVariant && remainingDirectFetchMs >= 500 && shouldRetryCanonicalPolicyHost(candidate.normalizedUrl, fetched.attempts ?? [])) {
      const variantFetched = await recordPolicyTiming(
        timingBreakdown,
        `policy canonical host retry ${candidateIndex + 1}`,
        `Retry the retained policy candidate through its canonical www host variant.`,
        () => fetchPolicyDocumentSingleFlight(
          fetchCaches,
          canonicalHostVariant!,
          Math.min(remainingDirectFetchMs, remainingPolicyFetchMs(input, moduleStartedAtMs)),
          input.signal,
          { guessed: candidate.discoveryMethod === "guessed_common_path" },
        ),
      );
      recordPolicyFetchDiagnostic(fetchCaches.diagnostics, {
        stage: "candidate_direct",
        result: variantFetched,
        candidate,
      });
      if (variantFetched.ok || variantFetched.attempts?.at(-1)?.cfMitigated === "challenge") fetched = variantFetched;
    }
  }

  if (processingProgress && fetched.ok) {
    processingProgress.documentFetched = true;
    processingProgress.fetchedCheckpoint = fetchedPolicyBudgetCheckpoint(candidate, fetched);
  }
  if (!fetched.ok && fetched.attempts?.at(-1)?.cfMitigated !== "challenge" && !directOnly && !(suppressCommonPathRenderedRecovery && isCommonPathFallbackCandidate(candidate)) &&
      !blockedPolicyFetchCaches.has(fetchCaches.direct) && shouldTryRenderedPolicyDocumentFetch({
    candidate,
    candidateIndex,
    input,
    moduleStartedAtMs,
    protectedObservedFetch,
    status: fetched.status,
  })) {
    fetchCaches.diagnostics.renderedRecoveryAttempts += 1;
    const renderedFetched = await recordPolicyTiming(
      timingBreakdown,
      `${protectedObservedFetch ? "policy protected rendered fetch fallback" : "policy rendered fetch fallback"} ${candidateIndex + 1}`,
      `Fetch ${candidate.deterministicSurfaceType} candidate document through bounded browser-rendered navigation after direct fetch failed.`,
      () => fetchRenderedPolicyDocumentSingleFlight(fetchCaches, {
        input,
        linkContext: renderedPolicyLinkContext(input, candidate),
        primeSession: Boolean(input.renderedRecoverySessionPrimerUrl),
        url: candidate.normalizedUrl,
        timeoutMs: protectedObservedFetch
          ? Math.min(
              POLICY_PROTECTED_RENDERED_FETCH_TIMEOUT_MS,
              remainingProtectedPolicyFetchMs(input, moduleStartedAtMs),
            )
          : Math.min(4_000, remainingMs(input, moduleStartedAtMs)),
      }),
    );
    recordPolicyFetchDiagnostic(fetchCaches.diagnostics, {
      stage: "candidate_rendered",
      result: renderedFetched,
      candidate,
    });
    if (renderedFetched.ok) {
      fetchCaches.diagnostics.renderedRecoverySuccesses += 1;
      fetched = renderedFetched;
    }
  }
  if (!fetched.ok) {
    if(fetched.accessBlockedEarlier)return {observation:observationFromCandidate(candidate,{status:"observed",confidence:candidate.deterministicScore,selectionReasonCodes:[...(candidate.selectionReasonCodes??[]),"not_attempted_after_access_block"]}),artifactRefs:[],secondaryCandidates:[]};
    const failedAttempt = [...(fetched.attempts ?? [])].reverse().find((attempt) => attempt.outcome !== "fetched");
    const exactMissingDestination = failedAttempt?.outcome === "http_error" &&
      [404, 410].includes(failedAttempt.httpStatus ?? 0) &&
      failedAttempt.requestedUrl === candidate.normalizedUrl &&
      failedAttempt.finalUrl === candidate.normalizedUrl &&
      failedAttempt.redirectCount === 0;
    return {
      observation: observationFromCandidate(candidate, {
        status: "failed",
        httpStatus: fetched.status,
        ...(exactMissingDestination ? { finalUrl: failedAttempt.finalUrl } : {}),
        fetchFailureReason: failedAttempt?.outcome === "fetched" ? undefined : failedAttempt?.outcome,
        redirectChain: policyFetchRedirectChain(fetched),
        confidence: Math.max(0.35, candidate.assisted?.confidence ?? candidate.deterministicScore),
      }),
      artifactRefs: [],
      secondaryCandidates: [],
    };
  }

  if (processingProgress && !processingProgress.fetchedCheckpoint) {
    processingProgress.documentFetched = true;
    processingProgress.fetchedCheckpoint = fetchedPolicyBudgetCheckpoint(candidate, fetched);
  }
  let fetchedFinalUrl = successfulPolicyFetchFinalUrl(fetched, candidate.normalizedUrl);
  if (exactUrlOnly && (fetchedFinalUrl !== candidate.normalizedUrl || (fetched.attempts?.at(-1)?.redirectCount ?? 0) > 0)) {
    // Single-flight may already contain a response from a regular candidate.
    // Keep its status and ancestry, but only the named document qualifies here.
    return {
      observation: observationFromCandidate(candidate, {
        status: "failed", httpStatus: fetched.status, finalUrl: fetchedFinalUrl,
        redirectChain: policyFetchRedirectChain(fetched),
        fetchFailureReason: "http_error", confidence: candidate.deterministicScore,
      }),
      artifactRefs: [], secondaryCandidates: [],
    };
  }
  let effectiveCandidate = fetchedFinalUrl === candidate.normalizedUrl
    ? candidate
    : {
        ...candidate,
        url: fetchedFinalUrl,
        normalizedUrl: fetchedFinalUrl,
        sameOrigin: sameOrigin(input.normalizedUrl, fetchedFinalUrl),
        fetchable: true,
      };
  // Classify the privacy facet before topic extraction, rather than adding a
  // display-only privacy alias to a document analysed solely as a cookie policy.
  const combinedPrivacyFacet = effectiveCandidate.deterministicSurfaceType === "cookie_policy" && effectiveCandidate.deterministicClassifierReasonCodes.includes("variant_combined_privacy_cookie_surface");
  effectiveCandidate = privacyIndexPrivacyChildCandidate(effectiveCandidate) ?? effectiveCandidate;
  let fetchedHtml = fetched.html ?? fetched.text;
  const secondaryCandidateHtmlInputs = [{ html: fetchedHtml, baseUrl: effectiveCandidate.normalizedUrl }];
  const recoveredShellObservations: PolicySurfaceObservation[] = [];
  let recoveredShellCandidate: PolicySurfaceCandidate | undefined;
  let recoveredShellText: string | undefined;
  let title = titleFromHtml(fetchedHtml);
  let explicitPrimaryPolicyIndex = false;
  if (!combinedPrivacyFacet && !boundedAfterSoftBudget && !boundedSameOriginSupplement &&
      effectiveCandidate.deterministicSurfaceType === "privacy_policy") {
    const earlyChildren = highValueSecondaryCandidatesFromPolicyPage(
      effectiveCandidate.normalizedUrl,
      fetchedHtml,
      fetched.text,
    );
    const exactPrivacyLinks = new Set(earlyChildren
      .filter((child) => child.clickable && isExactPrivacyPolicyLinkLabel(child.linkText))
      .map((child) => child.normalizedUrl));
    const directPrimaryLinks = earlyChildren.filter((child) =>
      child.clickable && child.url.startsWith("/") && !child.url.startsWith("//") &&
      isExactPrivacyPolicyLinkLabel(child.linkText) && child.sameOrigin &&
      child.deterministicScore >= 0.72
    );
    const indexShape = directPrimaryLinks.length === 1 && exactPrivacyLinks.size >= 3 &&
      /\b(?:privacy|policy)\s+center\b/i.test(`${title ?? ""} ${fetched.text.slice(0, 1_000)}`);
    if (indexShape) {
      const earlySelection = await selectOneHopPolicyIndexChildren({
        diagnostics: fetchCaches.diagnostics,
        input,
        indexCandidate: effectiveCandidate,
        indexTitle: title,
        indexText: fetched.text,
        candidates: earlyChildren,
      });
      const primaryChild = earlySelection.fetchCandidates.find((child) =>
        child.selectionReasonCodes?.includes("unique_primary_privacy_document_link")
      );
      explicitPrimaryPolicyIndex = Boolean(primaryChild);
      if (explicitPrimaryPolicyIndex && primaryChild &&
          !fetchCaches.direct.has(policyDocumentFetchCacheKey(primaryChild.normalizedUrl))) {
        // This is the same one-hop request later consumed by the child worker.
        // A clear regional index needs its selected document, not another
        // attempt to treat the index as policy text. Start that one request
        // before retaining the index, within the existing lane deadline.
        void fetchPolicyDocumentSingleFlight(
          fetchCaches,
          primaryChild.normalizedUrl,
          Math.min(POLICY_FETCH_TIMEOUT_MS, deadlineRemainingMs(input.absoluteDeadlineAtMs)),
          fetchCaches.scanSignal,
        ).catch(() => undefined);
      }
    }
  }
  let visibleText = exactBrowserLink || boundedAfterSoftBudget || boundedSameOriginSupplement || explicitPrimaryPolicyIndex
    ? await recordPolicyTiming(
      timingBreakdown,
      `policy prefetched text resolution ${candidateIndex + 1}`,
      `Resolve retained visible text once from the already-fetched ${candidate.deterministicSurfaceType} document without starting follow-up network work.`,
      async () => resolvePrefetchedPolicyVisibleText(fetched.html ? fetched.text : fetchedHtml),
    )
    : await recordPolicyTiming(
      timingBreakdown,
      `policy text resolution ${candidateIndex + 1}`,
      `Resolve bounded direct, OneTrust, and canonical document text for ${candidate.deterministicSurfaceType}.`,
      () => resolvePolicyVisibleText({
        html: fetchedHtml,
        retainedText: fetched.html ? fetched.text : undefined,
        allowCanonicalPolicyLinkRecovery: (effectiveCandidate.traversalDepth ?? 0) === 0,
        onResolvedPolicyHtml: (html) => secondaryCandidateHtmlInputs.push({ html, baseUrl: effectiveCandidate.normalizedUrl }),
        onResolvedPolicyDocument: (document) => {
          recoveredShellCandidate = effectiveCandidate;
          recoveredShellText = document.sourceText;
          recoveredShellObservations.push(observationFromCandidate(effectiveCandidate, {
            status: "observed", title, finalUrl: fetchedFinalUrl, documentRole: "policy_index", confidence: effectiveCandidate.deterministicScore,
          }));
          fetched = document.fetched;
          fetchedFinalUrl = document.url;
          effectiveCandidate = resolvedCanonicalPolicyCandidate(document, effectiveCandidate, input.normalizedUrl);
          fetchedHtml = document.fetched.html ?? document.fetched.text;
          // Keep shell links with their original base, separately from the
          // recovered document's section extraction and metadata.
          secondaryCandidateHtmlInputs.push({ html: fetchedHtml, baseUrl: document.url });
          title = titleFromHtml(fetchedHtml);
        },
        baseUrl: effectiveCandidate.normalizedUrl,
        surfaceType: candidate.deterministicSurfaceType,
        timeoutMs: Math.max(4_000, remainingPolicyFetchMs(input, moduleStartedAtMs)),
        deadlineAtMs: input.absoluteDeadlineAtMs,
        signal: input.signal,
      }),
    );
  if (boundedSameOriginSupplement && !declaredInTerms && !prefetchedAfterSoftBudget &&
      extractOneTrustNoticeUrls(fetchedHtml, effectiveCandidate.normalizedUrl).length > 0 &&
      !shouldUseDirectPolicyDocumentText(visibleText)) {
    const deadlineAtMs = Math.min(
      input.absoluteDeadlineAtMs ?? Infinity,
      documentFetchStartedAtMs + supplementalDocumentBudgetMs,
      Date.now() + POLICY_DECLARED_NOTICE_RESOLUTION_TIMEOUT_MS,
      Date.now() + remainingPolicyFetchMs(input, moduleStartedAtMs),
    );
    if (deadlineAtMs - Date.now() > 10) {
      const resolved = await resolveOneTrustNoticeDocument({
        html: fetchedHtml,
        baseUrl: effectiveCandidate.normalizedUrl,
        timeoutMs: deadlineAtMs - Date.now(),
        deadlineAtMs,
        signal: input.signal,
        depth: 0,
        declaredNoticeOnly: true,
      });
      if (resolved && shouldAdoptPolicyDocumentText(resolved.text, visibleText, { allowTopicDominant: true })) {
        visibleText = resolved.text;
        secondaryCandidateHtmlInputs.push({ html: resolved.html, baseUrl: effectiveCandidate.normalizedUrl });
      }
    }
  }
  // A completed direct challenge response is terminal for this candidate.
  // Do not spend the rendered-recovery slot or follow its privacy footer links.
  if (assessPolicyTextQuality(visibleText).reason === "low_quality_access_challenge") {
    return {
      observation: observationFromCandidate(candidate, {
        status: "failed", httpStatus: fetched.status, finalUrl: fetchedFinalUrl,
        redirectChain: policyFetchRedirectChain(fetched), fetchFailureReason: "low_quality_access_challenge",
        title, textExcerpt: boundedExcerpt(visibleText, []),
        confidence: Math.max(0.35, candidate.assisted?.confidence ?? candidate.deterministicScore),
      }), artifactRefs: [], secondaryCandidates: [],
    };
  }
  const urlOnlyStubResolution = exactBrowserLink || boundedAfterSoftBudget || boundedSameOriginSupplement || explicitPrimaryPolicyIndex
    ? undefined
    : await recordPolicyTiming(
      timingBreakdown,
      `policy url-stub follow ${candidateIndex + 1}`,
      `Follow ${candidate.deterministicSurfaceType} candidate when fetched policy body only points to a canonical policy URL.`,
      () => resolveUrlOnlyPolicyStub({
        currentUrl: effectiveCandidate.normalizedUrl,
        visibleText,
        surfaceType: candidate.deterministicSurfaceType,
        timeoutMs: remainingPolicyFetchMs(input, moduleStartedAtMs),
        deadlineAtMs: input.absoluteDeadlineAtMs,
        signal: input.signal,
      }),
    );
  if (urlOnlyStubResolution) {
    fetched = urlOnlyStubResolution.fetched;
    fetchedFinalUrl = urlOnlyStubResolution.url;
    effectiveCandidate = {
      ...candidate,
      url: urlOnlyStubResolution.url,
      normalizedUrl: urlOnlyStubResolution.url,
      sameOrigin: sameOrigin(input.normalizedUrl, urlOnlyStubResolution.url),
      fetchable: true,
    };
    fetchedHtml = urlOnlyStubResolution.html;
    secondaryCandidateHtmlInputs.push({ html: fetchedHtml, baseUrl: effectiveCandidate.normalizedUrl });
    title = titleFromHtml(fetchedHtml);
    visibleText = urlOnlyStubResolution.visibleText;
  }
  const preservedLinkedShortPolicyBody = hasUsableShortGoverningPolicyBody(visibleText) &&
    canonicalPolicyDocumentUrlsFromHtml(fetchedHtml, effectiveCandidate.normalizedUrl).length > 0;
  const renderedLowQualityFallbackWithinBudget = shouldUseRenderedLowQualityFallbackSlot({
    candidateIsCommonPath: isCommonPathFallbackCandidate(effectiveCandidate),
    candidateIndex,
    hasObservedPrivacyPolicyCandidate: suppressCommonPathRenderedRecovery === true,
  });
  const recoveryMemoryMb = Number(process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE ??
    (process.env.AWS_LAMBDA_FUNCTION_NAME ? "NaN" : "3008"));
  // At most 14.6875 GB-seconds including the 200 ms cleanup reserve: below
  // the approved $25/month ceiling even if all 100,000 scans need recovery.
  const collapsedRecoveryTotalMs = Number.isFinite(recoveryMemoryMb) && recoveryMemoryMb >= 512
    ? Math.floor(Math.min(5_000, 5_000 * 3008 / recoveryMemoryMb, remainingMs(input, moduleStartedAtMs))) : 0;
  const collapsedCaliforniaRecovery = collapsedRecoveryTotalMs >= 1_000 && !fetchCaches.collapsedCaliforniaRecoveryClaimed &&
    !boundedAfterSoftBudget && !protectedObservedFetch && !boundedSameOriginSupplement &&
    effectiveCandidate.deterministicSurfaceType === "privacy_policy" &&
    remainingMs(input, moduleStartedAtMs) >= 2_000 &&
    (hasCollapsedCaliforniaDisclosure(fetchedHtml) || hasCaliforniaNoticeOutline(visibleText));
  // Redirect normalization can recompute sameOrigin against the scan target.
  // Preserve the original child budget instead of reopening browser recovery.
  if (!directOnly && !boundedSameOriginSupplement && !explicitPrimaryPolicyIndex && renderedLowQualityFallbackWithinBudget && (collapsedCaliforniaRecovery || !preservedLinkedShortPolicyBody && shouldTryRenderedPolicyDocumentTextFallback({
    candidate: effectiveCandidate,
    documentFormat: fetched.documentFormat,
    input,
    moduleStartedAtMs,
    protectedObservedFetch,
    visibleText,
  }))) {
    if (collapsedCaliforniaRecovery) fetchCaches.collapsedCaliforniaRecoveryClaimed = true;
    fetchCaches.diagnostics.renderedRecoveryAttempts += 1;
    const renderedFetched = await recordPolicyTiming(
      timingBreakdown,
      `${protectedObservedFetch ? "policy protected rendered low-quality text fallback" : "policy rendered low-quality text fallback"} ${candidateIndex + 1}`,
      `Fetch ${effectiveCandidate.deterministicSurfaceType} candidate document through bounded browser-rendered navigation after direct fetch retained only low-quality text.`,
      () => fetchRenderedPolicyDocumentSingleFlight(fetchCaches, {
        input,
        linkContext: collapsedCaliforniaRecovery ? undefined : renderedPolicyLinkContext(input, effectiveCandidate),
        url: effectiveCandidate.normalizedUrl,
        ...(collapsedCaliforniaRecovery ? { hardDeadlineAtMs: Date.now() + collapsedRecoveryTotalMs - 200 } : {}),
        timeoutMs: collapsedCaliforniaRecovery ? collapsedRecoveryTotalMs - 200 : protectedObservedFetch
          ? Math.min(
              POLICY_PROTECTED_RENDERED_FETCH_TIMEOUT_MS,
              remainingProtectedPolicyFetchMs(input, moduleStartedAtMs),
            )
          : Math.max(5_000, Math.min(6_000, remainingMs(input, moduleStartedAtMs))),
      }),
    );
    recordPolicyFetchDiagnostic(fetchCaches.diagnostics, {
      stage: "candidate_rendered",
      result: renderedFetched,
      candidate: effectiveCandidate,
    });
    if (renderedFetched.ok) {
      fetchCaches.diagnostics.renderedRecoverySuccesses += 1;
      let resolvedRenderedDocument: ResolvedCanonicalPolicyDocument | undefined;
      const renderedVisibleText = await recordPolicyTiming(
        timingBreakdown,
        `policy rendered text resolution ${candidateIndex + 1}`,
        `Resolve bounded rendered document text for ${effectiveCandidate.deterministicSurfaceType}.`,
        () => resolveRenderedPolicyVisibleText({
          html: renderedFetched.html,
          text: renderedFetched.text,
          allowCanonicalPolicyLinkRecovery: (effectiveCandidate.traversalDepth ?? 0) === 0,
          onResolvedPolicyDocument: (document) => { resolvedRenderedDocument = document; },
          onResolvedPolicyHtml: (html) => secondaryCandidateHtmlInputs.push({ html, baseUrl: effectiveCandidate.normalizedUrl }),
          baseUrl: effectiveCandidate.normalizedUrl,
          surfaceType: effectiveCandidate.deterministicSurfaceType,
          timeoutMs: Math.max(1_000, Math.min(3_000, remainingPolicyFetchMs(input, moduleStartedAtMs))),
          deadlineAtMs: input.absoluteDeadlineAtMs,
          signal: input.signal,
        }),
      );
      if (shouldAdoptPolicyDocumentText(renderedVisibleText, visibleText, { allowTopicDominant: true })) {
        if (resolvedRenderedDocument) {
          recoveredShellCandidate = effectiveCandidate;
          recoveredShellText = resolvedRenderedDocument.sourceText;
          recoveredShellObservations.push(observationFromCandidate(effectiveCandidate, {
            status: "observed", title, finalUrl: fetchedFinalUrl, documentRole: "policy_index", confidence: effectiveCandidate.deterministicScore,
          }));
        }
        fetched = resolvedRenderedDocument?.fetched ?? renderedFetched;
        fetchedFinalUrl = resolvedRenderedDocument?.url ?? successfulPolicyFetchFinalUrl(fetched, effectiveCandidate.normalizedUrl);
        effectiveCandidate = resolvedRenderedDocument
          ? resolvedCanonicalPolicyCandidate(resolvedRenderedDocument, effectiveCandidate, input.normalizedUrl)
          : {
          ...effectiveCandidate,
          url: fetchedFinalUrl,
          normalizedUrl: fetchedFinalUrl,
          sameOrigin: sameOrigin(input.normalizedUrl, fetchedFinalUrl),
          fetchable: true,
        };
        fetchedHtml = fetched.html ?? fetched.text;
        secondaryCandidateHtmlInputs.push({ html: fetchedHtml, baseUrl: effectiveCandidate.normalizedUrl });
        title = resolvedRenderedDocument ? titleFromHtml(fetchedHtml) : titleFromHtml(fetchedHtml) ?? title;
        visibleText = renderedVisibleText;
      }
    }
  }
  const retainedVisibleText = visibleText;
  const analysisVisibleText = boundedAfterSoftBudget
    ? boundedPrefetchedPolicyAnalysisText(retainedVisibleText)
    : retainedVisibleText;
  const policyTextQuality = assessPolicyTextQuality(analysisVisibleText);
  if (policyTextQuality.reason === "low_quality_access_challenge") {
    const excerpt = boundedExcerpt(analysisVisibleText, []);
    return {
      observation: observationFromCandidate(effectiveCandidate, {
        status: "failed",
        httpStatus: fetched.status,
        finalUrl: fetchedFinalUrl,
        redirectChain: policyFetchRedirectChain(fetched),
        fetchFailureReason: "low_quality_access_challenge",
        title,
        textExcerpt: excerpt,
        confidence: Math.max(0.35, candidate.assisted?.confidence ?? candidate.deterministicScore),
      }),
      artifactRefs: [],
      secondaryCandidates: [],
    };
  }
  const ownership = classifyPolicyDocumentOwnership({
    directlyLinkedFromScannedPage: isDirectlyLinkedPolicyCandidate(effectiveCandidate),
    linkSourcePageUrl: effectiveCandidate.linkSourcePageUrl,
    documentTitle: title, documentUrl: effectiveCandidate.normalizedUrl,
    observedAt: new Date(input.scanStartedAtMs).toISOString(), targetUrl: input.url,
    text: analysisVisibleText,
  });
  const linkedChoiceCandidate = candidate;
  const bannerPolicyLink = isIrelandCookiePolicyLink(candidate) &&
    candidate.linkSourcePageUrl === exactPolicySourceUrl(input.normalizedUrl);
  const irelandFooterLink = hasExplicitFooterPrivacyLabel(candidate) &&
    candidate.linkSourcePageUrl !== undefined &&
    candidate.linkSourcePageUrl === exactPolicySourceUrl(input.normalizedUrl) &&
    isIrelandPolicyRoute(input.normalizedUrl);
  const irelandFooterScopeVerified = irelandFooterLink &&
    !fetched.bodyTruncated && ["target_controller", "first_party_brand"].includes(ownership.targetRelationship ?? "") &&
    retainedPolicyCoversIreland(retainedVisibleText, {
      localFooterDocument: candidate.linkVisibility !== "hidden" && isIrelandPolicyRoute(fetchedFinalUrl) &&
        isPolicySessionPrimerCompatible(input.normalizedUrl, fetchedFinalUrl),
    });
  const retainedPrivacyDocumentCandidate = privacyDocumentCandidateFromRetainedBody({
    candidate: effectiveCandidate, title, text: retainedVisibleText,
    targetRelationship: ownership.targetRelationship,
    scannedPageUrl: input.normalizedUrl,
    completeTextRetentionAvailable: (!bannerPolicyLink || (fetched.bodyTruncated === false && policyTextQuality.usable)) &&
      normalizeWhitespace(retainedVisibleText).length <= Math.min(
        MAX_POLICY_SURFACE_TEXT_ARTIFACT_CHARS, policySurfaceTextArtifactBudget.remainingChars,
      ),
  });
  if (retainedPrivacyDocumentCandidate) effectiveCandidate = retainedPrivacyDocumentCandidate;
  if (irelandFooterLink && !irelandFooterScopeVerified) {
    return {
      observation: observationFromCandidate(effectiveCandidate, {
        ...ownership,
        status: "failed", httpStatus: fetched.status, finalUrl: fetchedFinalUrl, title,
        redirectChain: policyFetchRedirectChain(fetched),
        fetchFailureReason: "insufficient_policy_text",
        documentRoleReasonCodes: ["ireland_website_policy_scope_or_ownership_unverified"],
        textExcerpt: boundedExcerpt(analysisVisibleText, []),
        confidence: Math.min(0.55, candidate.deterministicScore),
      }),
      artifactRefs: [], secondaryCandidates: [],
    };
  }
  const cookieTable = effectiveCandidate.deterministicSurfaceType === "cookie_policy" && !boundedAfterSoftBudget
    ? extractPolicyCookieDisclosuresFromHtml(fetchedHtml, effectiveCandidate.normalizedUrl)
    : [];
  const documentSubstance = assessPolicyDocumentSubstance({
    surfaceType: effectiveCandidate.deterministicSurfaceType,
    text: analysisVisibleText,
    title,
    finalUrl: fetchedFinalUrl,
    hasCookieTable: cookieTable.some(row => row.purpose || row.duration),
  });
  // The generic privacy-text quality gate can reject real cookie PDFs that
  // lack Article 13 topics. Only a linked, owned PDF with cookie-specific
  // evidence can resolve that particular mismatch.
  const retainedCookiePdf = policyTextQuality.reason === "low_quality_non_policy_text" &&
    fetched.documentFormat === "pdf" && isObservedFetchableCookieCandidate(candidate) &&
    effectiveCandidate.deterministicSurfaceType === "cookie_policy" &&
    ["target_controller", "first_party_brand"].includes(ownership.targetRelationship ?? "") &&
    documentSubstance.matchesExpectedSurface;
  const textQuality = retainedCookiePdf ? { ...policyTextQuality, usable: true } : policyTextQuality;
  const californiaChoiceBarrier = !boundedAfterSoftBudget && documentSubstance.reasonCode !== "soft_404" &&
    ["do_not_sell_or_share", "your_privacy_choices"].includes(linkedChoiceCandidate.deterministicSurfaceType) &&
    linkedChoiceCandidate.deterministicClassifierProvenance === "privacy_surface_classifier.v1" &&
    linkedChoiceCandidate.linkVisibility === "visible" && linkedChoiceCandidate.clickable &&
    linkedChoiceCandidate.accessibleNameSource && linkedChoiceCandidate.accessibleNameSource !== "none" &&
    isDirectlyLinkedPolicyCandidate(linkedChoiceCandidate) && !linkedChoiceCandidate.parentObservationId &&
    (sameOrigin(input.normalizedUrl, fetchedFinalUrl) ||
      ["target_controller", "first_party_brand"].includes(ownership.targetRelationship ?? "")) &&
    fetched.bodyTruncated === false && fetched.documentFormat === "text" &&
    fetched.status !== undefined && fetched.status >= 200 && fetched.status < 300 &&
    (successfulPolicyFetchSizes(fetched).decompressedSizeBytes ?? Infinity) <= 32_000 &&
    fetchedFinalUrl === linkedChoiceCandidate.normalizedUrl &&
    policyFetchRedirectChain(fetched).every(url => url === fetchedFinalUrl)
    ? retainCaliforniaChoiceBarrier(fetchedHtml, linkedChoiceCandidate.linkSourcePageUrl, fetchedFinalUrl)
    : undefined;
  const guessedThinPrivacyDocument = shouldTreatGuessedPrivacyDocumentAsInsufficient({
    surfaceType: effectiveCandidate.deterministicSurfaceType,
    discoveryMethod: effectiveCandidate.discoveryMethod,
    clickable: effectiveCandidate.clickable,
    text: analysisVisibleText,
  });
  if (!textQuality.usable || !documentSubstance.matchesExpectedSurface || guessedThinPrivacyDocument) {
    // Keep the fetched candidate and its source, but do not extract disclosures
    // or chase supposed policy supplements from an identified article/product.
    // This is capture-only: historical packets and report reads are unchanged.
    if (documentSubstance.reasonCode.startsWith("policy_document_purpose.v1-")) {
      return {
        observation: observationFromCandidate(effectiveCandidate, {
          status: "failed", documentRole: "unknown", californiaChoiceBarrier,
          documentRoleReasonCodes: [documentSubstance.reasonCode],
          httpStatus: fetched.status, finalUrl: fetchedFinalUrl,
          redirectChain: policyFetchRedirectChain(fetched),
          fetchFailureReason: "insufficient_policy_text", title,
          textExcerpt: boundedExcerpt(analysisVisibleText, []),
          confidence: Math.max(0.35, Math.min(0.55, candidate.deterministicScore)),
        }),
        artifactRefs: [], secondaryCandidates: [],
      };
    }
    const childSelection = await selectOneHopPolicyIndexChildren({
      diagnostics: fetchCaches.diagnostics,
      input,
      indexCandidate: recoveredShellCandidate ?? effectiveCandidate,
      indexTitle: recoveredShellCandidate ? recoveredShellObservations[0]?.title : title,
      indexText: recoveredShellText ?? analysisVisibleText,
      allowModelSelection: !recoveredShellCandidate && !preservedLinkedShortPolicyBody,
      candidates: boundedAfterSoftBudget
        ? []
        : secondaryCandidateHtmlInputs.filter(row => !recoveredShellCandidate || row.baseUrl === recoveredShellCandidate.normalizedUrl)
          .flatMap(({html, baseUrl}) => highValueSecondaryCandidatesFromPolicyPage(baseUrl, html, resolvePrefetchedPolicyVisibleText(html)))
          .filter(row => row.normalizedUrl !== effectiveCandidate.normalizedUrl),
    });
    const documentRoleAssessment = assessPolicyDocumentRoleForChildSelection(
      effectiveCandidate,
      childSelection,
    );
    return {
      observation: observationFromCandidate(effectiveCandidate, {
        status: "failed",
        californiaChoiceBarrier,
      documentRole: documentRoleAssessment.role,
        documentRoleReasonCodes: documentRoleAssessment.reasonCodes,
        httpStatus: fetched.status,
        finalUrl: fetchedFinalUrl,
        redirectChain: policyFetchRedirectChain(fetched),
        fetchFailureReason:
          documentSubstance.reasonCode === "consent_settings_shell"
            ? "consent_settings_shell"
            : documentSubstance.reasonCode === "soft_404"
              ? "soft_404"
              : "insufficient_policy_text",
        title,
        textExcerpt: boundedExcerpt(analysisVisibleText, []),
        confidence: Math.max(0.35, Math.min(0.55, candidate.assisted?.confidence ?? candidate.deterministicScore)),
      }),
      artifactRefs: [],
      secondaryCandidates: childSelection.fetchCandidates,
      secondaryCandidateObservations: [...recoveredShellObservations, ...observationsForUnselectedPrivacyIndexChildren(
        childSelection.observedChildCandidates,
      )],
    };
  }
  const policySections = textQuality.usable
    ? await recordPolicyTiming(
      timingBreakdown,
      `policy section extraction ${candidateIndex + 1}`,
      `Extract bounded retained sections from ${effectiveCandidate.deterministicSurfaceType}.`,
      async () => preparedPolicySections(fetchCaches, boundedAfterSoftBudget ? "" : fetchedHtml,
        effectiveCandidate.normalizedUrl, retainedVisibleText),
    )
    : [];
  const policyCookieDisclosures = textQuality.usable
    ? extractPolicyCookieDisclosures({
        html: boundedAfterSoftBudget ? "" : fetchedHtml,
        retainedPolicySections: policySections,
        sourceUrl: effectiveCandidate.normalizedUrl,
        tableRows: effectiveCandidate.deterministicSurfaceType === "cookie_policy" ? cookieTable : undefined,
      })
    : [];
  const retainedPolicySections = retainedPolicySectionsForObservation(policySections);
  const contentCoverage = policyContentCoverage({
    extractedSections: policySections,
    retainedSections: retainedPolicySections,
    sourceText: analysisVisibleText,
  });
  const allowLegacyArticle13Extraction = fetched.documentFormat !== "pdf";
  const sectionEvidence = textQuality.usable && effectiveCandidate.deterministicSurfaceType === "privacy_policy"
    ? retainedArticle13SectionEvidenceFromSections(policySections, effectiveCandidate.normalizedUrl)
    : [];
  const deterministic = textQuality.usable
    ? await recordPolicyTiming(
      timingBreakdown,
      `policy deterministic analysis ${candidateIndex + 1}`,
      `Classify bounded deterministic facts for ${effectiveCandidate.deterministicSurfaceType}.`,
      async () => preparedPolicyFacts(fetchCaches, analysisVisibleText, sectionEvidence, allowLegacyArticle13Extraction),
    )
    : emptyPolicyFacts();
  const finalGdprTransparencyTopicCandidates = effectiveCandidate.deterministicSurfaceType === "privacy_policy"
    ? mergeGdprTransparencyTopicCandidates(
        gdprTransparencyTopicCandidatesFromText(retainedVisibleText),
        gdprTransparencyTopicCandidatesFromRetainedPolicySections(policySections),
      )
    : [];
  // Classifier quotes must come from the retained document, never the
  // synthetic bounded analysis packet used by routine extraction.
  deterministic.gdprTransparencyTopicCandidates = finalGdprTransparencyTopicCandidates;
  if (finalGdprTransparencyTopicCandidates.length > 0) {
    deterministic.confidence = Math.max(deterministic.confidence, 0.62);
  }
  const excerpt = boundedExcerpt(analysisVisibleText, prioritizedExcerptKeywords(deterministic));
  const nanoAnalysisExcerpt = textQuality.usable && !boundedAfterSoftBudget && !boundedSameOriginSupplement
    ? boundedPolicyAnalysisExcerpt(analysisVisibleText)
    : "";
  const excerptId = `policy_excerpt_${stableHash(effectiveCandidate.normalizedUrl)}_${stableHash(excerpt)}`;
  throwIfAborted(input.signal);
  if (processingProgress) {
    processingProgress.retentionStarted = true;
  }
  const artifactPath = await recordPolicyTiming(
    timingBreakdown,
    `policy artifact ${candidateIndex + 1}`,
    `Write bounded ${effectiveCandidate.deterministicSurfaceType} excerpt artifact.`,
    () => input.artifactWriter.writeTextArtifact(`${excerptId}.txt`, excerpt),
  );
  const artifactRef: ArtifactRef = {
    artifactId: excerptId,
    artifactType: "other",
    path: artifactPath,
    observedAtMs: elapsed(input.scanStartedAtMs),
    sourceScanner: SOURCE_SCANNER,
    scenario: SCENARIO,
    sensitivity: "redacted",
    redactionStatus: "redacted",
    relatedEventIds: [],
    label: `${effectiveCandidate.deterministicSurfaceType} excerpt`,
  };
  // The excerpt is durable here. An output deadline during the full-text
  // write or topic analysis can still return this source-bound partial capture.
  // Leave ownership, governing role, and disclosure assessments to the full result.
  const hasDisclosure = candidate.deterministicSurfaceType === "privacy_policy"
    ? sectionEvidence.some(section => section.signalObserved === "observed")
    : candidate.deterministicSurfaceType === "cookie_policy" &&
      /\bwe (?:use|set) (?:[^.!?]{1,60} )?cookies\b/i.test(excerpt);
  if (processingProgress && hasDisclosure &&
      !input.signal?.aborted && deadlineRemainingMs(input.absoluteDeadlineAtMs) > 0 &&
      isDirectlyLinkedPolicyCandidate(candidate) && candidate.clickable &&
      candidate.deterministicMatchStrength === "direct" &&
      candidate.deterministicSurfaceType === effectiveCandidate.deterministicSurfaceType &&
      sameOrigin(input.normalizedUrl, fetchedFinalUrl) &&
      fetched.status !== undefined && fetched.status >= 200 && fetched.status < 300 &&
      !explicitPrimaryPolicyIndex && !recoveredShellCandidate && !retainedPrivacyDocumentCandidate) {
    const limitation = "policy_excerpt_only_checkpoint";
    const partial = observationFromCandidate(effectiveCandidate, {
      status: "fetched", title, httpStatus: fetched.status, finalUrl: fetchedFinalUrl,
      redirectChain: policyFetchRedirectChain(fetched), documentRole: "unknown",
      selectionReasonCodes: [...(effectiveCandidate.selectionReasonCodes ?? []), limitation],
      textExcerpt: excerpt, boundedTextExcerptIds: [excerptId], artifactRefs: [artifactRef],
      evidenceRefs: [{ refId: `ref_${excerptId}`, artifactId: excerptId, eventType: "policy_surface", url: fetchedFinalUrl, excerpt }],
      documentTextCoverage: { status: "unavailable", sourceTextChars: retainedVisibleText.length,
        retainedTextChars: 0, limitationKeys: [limitation] },
      confidence: candidate.deterministicScore,
    });
    processingProgress.fetchedCheckpoint = { observation: partial, artifactRefs: [artifactRef], secondaryCandidates: [] };
    if (input.onRetainedPolicyDocument) {
      input.onRetainedPolicyDocument(structuredClone({
        moduleRun: moduleRun("partial", new Date(moduleStartedAtMs).toISOString(), moduleStartedAtMs, [limitation], timingBreakdown),
        policySurfaceObservations: [partial], artifactRefs: [artifactRef],
      }));
    }
  }
  throwIfAborted(input.signal);
  const policySurfaceTextArtifact = await recordPolicyTiming(
    timingBreakdown,
    `policy surface text artifact ${candidateIndex + 1}`,
    `Write normalized text-only ${effectiveCandidate.deterministicSurfaceType} policy surface artifact when budget allows.`,
    () => writePolicySurfaceTextArtifact({
      artifactWriter: input.artifactWriter,
      candidate: effectiveCandidate,
      visibleText: retainedVisibleText,
      pdfSourceCoverage: fetched.pdfSourceCoverage,
      scanStartedAtMs: input.scanStartedAtMs,
      policySurfaceTextArtifactBudget,
    }),
  );
  const policySurfaceTextArtifactRef = policySurfaceTextArtifact.artifactRef;
  const artifactRefs = [
    artifactRef,
    ...(policySurfaceTextArtifactRef ? [policySurfaceTextArtifactRef] : []),
  ];
  const topicAssist = textQuality.usable && !exactBrowserLink && !boundedAfterSoftBudget && !boundedSameOriginSupplement
    ? await recordPolicyTiming(
        timingBreakdown,
        `Nano topic extraction ${candidateIndex + 1}`,
        `Extract bounded topics for ${effectiveCandidate.deterministicSurfaceType} candidate.`,
        () => maybeExtractTopics(input, effectiveCandidate, {
          title,
          excerpt: nanoAnalysisExcerpt,
          deterministicTopics: deterministic.observedTopics,
        }),
      )
    : undefined;
  const merged = mergePolicyFacts(deterministic, topicAssist);
  if (effectiveCandidate.deterministicSurfaceType !== "privacy_policy") {
    // GDPR Transparency evidence belongs to the verified governing privacy
    // notice. Terms, cookie, and general legal surfaces may contain similar
    // vocabulary, but retaining Article 13 signals on those observations
    // creates noisy evidence that must later be discarded. Keep their general
    // policy topics while preventing non-governing surfaces from entering the
    // GDPR evidence contract.
    merged.article13DisclosureSignals = [];
    merged.gdprTransparencyTopicCandidates = [];
    merged.discardedArticle13DisclosureSignals = [];
  }

  const childSelection = await selectOneHopPolicyIndexChildren({
    diagnostics: fetchCaches.diagnostics,
    input,
    indexCandidate: recoveredShellCandidate ?? effectiveCandidate,
    indexTitle: recoveredShellCandidate ? recoveredShellObservations[0]?.title : title,
    indexText: recoveredShellText ?? analysisVisibleText,
    allowModelSelection: !recoveredShellCandidate && !preservedLinkedShortPolicyBody,
    // Reuse the combined document analysis, without adding index-link model
    // selection or child retrieval previously unavailable to its cookie facet.
    candidates: exactBrowserLink || boundedAfterSoftBudget || combinedPrivacyFacet || retainedPrivacyDocumentCandidate
      ? []
      : secondaryCandidateHtmlInputs.filter(row => !recoveredShellCandidate || row.baseUrl === recoveredShellCandidate.normalizedUrl)
        .flatMap(({html, baseUrl}) => highValueSecondaryCandidatesFromPolicyPage(baseUrl, `${html}\n${decodeEmbeddedHtml(html)}`, resolvePrefetchedPolicyVisibleText(html)))
        .filter(row => row.normalizedUrl !== effectiveCandidate.normalizedUrl),
  });
  const evidenceBoundObservedTopicCount = new Set(sectionEvidence
    .filter((evidence) =>
      evidence.signalObserved === "observed" &&
      /^[a-f0-9]{64}$/.test(evidence.evidenceTextSha256 ?? "") &&
      /^[a-f0-9]{64}$/.test(evidence.sourceDocumentTextSha256 ?? "")
    )
    .map((evidence) => evidence.coverageArea)).size;
  const substantiveDisclosureSignalCount = merged.article13DisclosureSignals.filter((signal) =>
    signal.status === "observed"
  ).length;
  const lastFetchAttempt = fetched.attempts?.at(-1);
  const documentOwnership = policySurfaceTextArtifactRef &&
    policySurfaceTextArtifact.documentTextCoverage.status === "complete" &&
    fetched.documentFormat === "text" && fetched.bodyTruncated === false && fetched.status === 200 &&
    lastFetchAttempt?.outcome === "fetched" && lastFetchAttempt.mode === "direct" &&
    lastFetchAttempt.requestedUrl === fetchedFinalUrl && lastFetchAttempt.finalUrl === fetchedFinalUrl &&
    lastFetchAttempt.redirectCount === 0
    ? reviewedArmorAllPolicyOwnership(candidate, input.url, fetchedFinalUrl, title, retainedVisibleText) ?? ownership
    : ownership;
  const bodyAssessment = assessGoverningPolicyBodyEvidence({
    candidate: effectiveCandidate,
    documentSubstance,
    documentTextChars: policySurfaceTextArtifact.documentTextCoverage.retainedTextChars,
    documentTextCoverageStatus: policySurfaceTextArtifact.documentTextCoverage.status,
    evidenceBoundObservedTopicCount,
    substantiveDisclosureSignalCount,
    targetRelationship: documentOwnership.targetRelationship,
    documentOwnerEntity: documentOwnership.documentOwnerEntity,
    text: retainedVisibleText,
    title,
  });
  const visitorScopeExcluded = Boolean(effectiveCandidate.deterministicSurfaceType === "privacy_policy" && retainedPolicyExplicitlyExcludesWebsiteVisitors(retainedVisibleText));
  const governingPolicyBodyAssessment = bodyAssessment;
  const documentRoleAssessment = assessPolicyDocumentRoleForChildSelection(
    effectiveCandidate,
    childSelection,
    {
      substantiveDisclosureSignalCount,
      evidenceBoundObservedTopicCount,
      contentCoverageStatus: contentCoverage.status,
      governingPolicyBodyAssessment,
    },
  );
  const gdprTransparencyTopicCoverageDiagnostics =
    effectiveCandidate.deterministicSurfaceType === "privacy_policy"
      ? buildGdprTransparencyTopicCoverageDiagnostics({
          contentCoverage,
          documentRole: documentRoleAssessment.role,
          documentTextCoverage: policySurfaceTextArtifact.documentTextCoverage,
          ownership: documentOwnership,
          sectionEvidence,
        })
      : [];
  const retainedObservation = observationFromCandidate(effectiveCandidate, {
      status: "fetched",
      californiaChoiceBarrier: retainedPrivacyDocumentCandidate ? undefined : californiaChoiceBarrier,
      documentLanguage: /<html\b[^>]*\slang\s*=\s*["']([a-zA-Z-]{2,40})["']/i.exec(fetchedHtml)?.[1]?.toLowerCase(),
      documentRole: documentRoleAssessment.role,
      documentRoleReasonCodes: documentRoleAssessment.reasonCodes,
      governingPolicyBodyAssessment,
      httpStatus: fetched.status,
      finalUrl: fetchedFinalUrl,
      redirectChain: policyFetchRedirectChain(fetched),
      documentFormat: fetched.documentFormat === "pdf" ? "pdf" : "text",
      contentType: successfulPolicyFetchContentType(fetched),
      ...successfulPolicyFetchSizes(fetched),
      title,
      textExcerpt: excerpt,
      boundedTextExcerptIds: [excerptId],
      observedTopics: merged.observedTopics,
      article13DisclosureSignals: merged.article13DisclosureSignals,
      gdprTransparencyTopicCandidates: merged.gdprTransparencyTopicCandidates,
      discardedArticle13DisclosureSignals: merged.discardedArticle13DisclosureSignals,
      retainedPolicySections,
      policyCookieDisclosures,
      retainedArticle13SectionEvidence: sectionEvidence,
      gdprTransparencyTopicCoverageDiagnostics,
      ...documentOwnership,
      contentCoverage,
      documentTextCoverage: policySurfaceTextArtifact.documentTextCoverage,
      mentionedVendors: merged.mentionedVendors,
      mentionedPurposes: merged.mentionedPurposes,
      mentionedRights: merged.mentionedRights,
      mentionedControls: merged.mentionedControls,
      lastUpdatedText: lastUpdatedText(analysisVisibleText),
      retrievedAt: new Date().toISOString(),
      effectiveDate: effectiveDateText(analysisVisibleText),
      translationApplied: false,
      evidenceRefs: [{
        refId: `ref_${excerptId}`,
        artifactId: excerptId,
        eventType: "policy_surface",
        url: effectiveCandidate.normalizedUrl,
        excerpt,
      }],
      artifactRefs,
      assistMetadata: topicAssist?.assistMetadata ?? [],
      confidence: Math.max(candidate.assisted?.confidence ?? 0, deterministic.confidence),
    });
  if (visitorScopeExcluded) {
    retainedObservation.article13DisclosureSignals = [];
    retainedObservation.gdprTransparencyTopicCandidates = [];
    retainedObservation.discardedArticle13DisclosureSignals = [];
    retainedObservation.retainedArticle13SectionEvidence = [];
    retainedObservation.gdprTransparencyTopicCoverageDiagnostics = [];
  }
  const choiceObservation = retainedPrivacyDocumentCandidate && bannerPolicyLink
    ? observationFromCandidate(linkedChoiceCandidate, {
        status: "observed", title, httpStatus: fetched.status, finalUrl: fetchedFinalUrl,
        redirectChain: policyFetchRedirectChain(fetched),
        selectionReasonCodes: ["linked_destination_evaluated_as_privacy_document"],
        confidence: linkedChoiceCandidate.deterministicScore,
      })
    : retainedPrivacyDocumentCandidate ? observationFromCandidate(linkedChoiceCandidate, {
    ...retainedObservation, californiaChoiceBarrier, documentRole: "unknown", documentRoleReasonCodes: [],
    governingPolicyBodyAssessment: undefined, governingPolicySelection: undefined,
    article13DisclosureSignals: [], gdprTransparencyTopicCandidates: [],
    discardedArticle13DisclosureSignals: [], retainedArticle13SectionEvidence: [], gdprTransparencyTopicCoverageDiagnostics: [],
  }) : undefined;
  const documentFacetVerified = retainedPrivacyDocumentCandidate &&
    (bodyAssessment.state === "substantive" || visitorScopeExcluded) && policySurfaceTextArtifact.documentTextCoverage.status === "complete";
  if (documentFacetVerified) retainedObservation.observationId += "_privacy_document";
  const termsPrivacy = retainedObservation.surfaceType !== "terms" || fetched.bodyTruncated || !policySurfaceTextArtifactRef
    ? undefined
    : inspectFirstPartyTerms({
      terms: retainedObservation,
      targetUrl: input.normalizedUrl,
      text: normalizeWhitespace(retainedVisibleText),
      textArtifact: policySurfaceTextArtifactRef,
    });
  const primaryObservation = choiceObservation && !documentFacetVerified ? choiceObservation : retainedObservation;
  const cookieDocument = verifyRetainedCookiePolicyDocument(primaryObservation, retainedVisibleText);
  return {
    observation: primaryObservation.surfaceType === "cookie_policy" ? cookieDocument ?? primaryObservation : primaryObservation,
    artifactRefs,
    secondaryCandidates: termsPrivacy?.candidate && !prefetchedOnly
      ? [termsPrivacy.candidate, ...childSelection.fetchCandidates] : childSelection.fetchCandidates,
    secondaryCandidateObservations: [...(cookieDocument && primaryObservation.surfaceType !== "cookie_policy" ? [cookieDocument] : []),
      ...(termsPrivacy?.observation ? [termsPrivacy.observation] : []),
      ...(choiceObservation && documentFacetVerified ? [choiceObservation] : []), ...recoveredShellObservations, ...observationsForUnselectedPrivacyIndexChildren(
      childSelection.observedChildCandidates,
    )],
  };
}

const TERMS_POLICY_REFERENCE = "exact_privacy_policy_url_in_first_party_terms";
const EMBEDDED_PRIVACY_NOTICE = "privacy_notice_in_first_party_terms";
const privacyNoticeLabels = uniqueStrings(PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap(locale => [...locale.privacyPolicyLabels]))
  .sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");

/** Inspect the exact normalized text already saved by the terms capture. */
export function inspectFirstPartyTerms(input: {
  terms: PolicySurfaceObservation;
  targetUrl: string;
  text: string;
  textArtifact: ArtifactRef;
}): { observation?: PolicySurfaceObservation; candidate?: PolicySurfaceCandidate } | undefined {
  const { terms, text, targetUrl, textArtifact } = input;
  const sourceUrl = terms.finalUrl;
  if (terms.surfaceType !== "terms" || terms.status !== "fetched" || terms.documentEvaluationState !== "usable" ||
      !terms.directlyLinkedFromScannedPage || terms.traversalDepth !== 0 ||
      !["target_controller", "first_party_brand"].includes(terms.targetRelationship ?? "") ||
      !sourceUrl || !terms.linkSourcePageUrl || !sameOrigin(sourceUrl, terms.linkSourcePageUrl) ||
      !sameOrigin(sourceUrl, targetUrl) || !sourceUrl.startsWith("https://") ||
      sourceUrl.length > 500 || terms.httpStatus === undefined || terms.httpStatus < 200 || terms.httpStatus >= 300 ||
      !hasCompletePolicySourceCoverage(terms.documentTextCoverage) ||
      terms.documentTextCoverage?.retainedTextChars !== text.length ||
      text.length > MAX_POLICY_SURFACE_TEXT_ARTIFACT_CHARS ||
      !terms.artifactRefs.some(ref => ref.artifactId === textArtifact.artifactId && ref.path === textArtifact.path)) {
    return;
  }

  const section = embeddedPrivacyNoticeInTerms(text, sourceUrl);
  if (section) {
    const { heading, excerpt } = section;
    const classification = classifyPrivacySurface({ linkText: heading });
    const observationId = `${terms.observationId}_embedded_privacy`;
    return { observation: {
      observationId, sourceScanner: SOURCE_SCANNER, scenario: SCENARIO, consentStateAtTime: "not_applicable",
      surfaceType: "privacy_policy", status: "fetched", documentFetchState: "fetched", documentEvaluationState: "usable",
      documentRole: "policy_document", documentRoleReasonCodes: [EMBEDDED_PRIVACY_NOTICE],
      discoveryMethod: "deterministic_keyword_match", selectionReasonCodes: [EMBEDDED_PRIVACY_NOTICE],
      url: sourceUrl, normalizedUrl: sourceUrl, finalUrl: sourceUrl, httpStatus: terms.httpStatus,
      parentObservationId: terms.observationId, parentSurfaceUrl: sourceUrl,
      linkSourcePageUrl: sourceUrl, linkObservationState: "not_observed", directlyLinkedFromScannedPage: false,
      traversalDepth: 0, clickable: false, fetchable: false,
      title: heading, matchedLocale: classification.matchedLocale,
      documentFormat: terms.documentFormat, retrievedAt: terms.retrievedAt,
      documentOwnerEntity: terms.documentOwnerEntity, targetRelationship: terms.targetRelationship,
      ownershipConfidence: terms.ownershipConfidence, ownershipReasonCodes: terms.ownershipReasonCodes,
      contentCoverage: {
        status: "partial", sourceTextChars: text.length, extractedSectionCount: 1, retainedSectionCount: 1,
        retainedTableRowCount: 0, limitationKeys: [EMBEDDED_PRIVACY_NOTICE],
      },
      documentTextCoverage: {
        status: "unavailable", sourceTextChars: section.length, retainedTextChars: 0,
        limitationKeys: ["no_standalone_policy_text_artifact", EMBEDDED_PRIVACY_NOTICE],
      },
      textExcerpt: excerpt,
      retainedPolicySections: [{
        sourceUrl, heading, textExcerpt: excerpt, sourceOffsetBasis: "normalized_visible_text",
        charStart: section.offset, charEnd: section.offset + excerpt.length, sourceTextChars: text.length,
        documentTextSha256: sha256Text(text), evidenceTextSha256: sha256Text(excerpt),
        extractionMethod: "visible_text_heading", quality: "strong",
        extractionState: excerpt.length < section.length ? "truncated" : "complete",
      }],
      evidenceRefs: [{ refId: observationId, artifactId: textArtifact.artifactId, eventType: "policy_surface", url: sourceUrl, excerpt }],
      artifactRefs: [textArtifact], confidence: classification.confidence, translationApplied: false,
      boundedTextExcerptIds: [], observedTopics: [], article13DisclosureSignals: [], gdprTransparencyTopicCandidates: [],
      discardedArticle13DisclosureSignals: [], gdprTransparencyTopicCoverageDiagnostics: [],
      policyCookieDisclosures: [], retainedArticle13SectionEvidence: [],
      mentionedVendors: [], mentionedPurposes: [], mentionedRights: [], mentionedControls: [],
      assistMetadata: [], directVsInferred: "direct",
    } };
  }
  const declaration = new RegExp(
    `(?:^|[\\s.!?])(${privacyNoticeLabels})(?:,?\\s+(?:located|available)\\s+at\\s+|\\s*:\\s*)(https://[^\\s<>"”]+)`, "giu",
  );
  const references = new Map<string, string>();
  for (const [, label, rawUrl] of text.matchAll(declaration)) {
    const url = rawUrl!.replace(/[.,;)]*$/, "");
    if (url.length > 500 || !URL.canParse(url)) continue;
    const parsed = new URL(url);
    if (parsed.username || parsed.password || parsed.search || parsed.hash ||
        !sameOrigin(sourceUrl, parsed.href) || isStateSpecificPrivacyPath(parsed.href) ||
        canonicalPolicyUrlIdentity(parsed.href).replace(/\/+$/, "") === canonicalPolicyUrlIdentity(sourceUrl).replace(/\/+$/, "") ||
        classifyPrivacySurface({ url: parsed.href }).surfaceType !== "privacy_policy") continue;
    references.set(parsed.href, label!);
  }
  const reference = references.size === 1 ? references.entries().next().value : undefined;
  if (!reference) return;
  const [url, label] = reference;
  const classification = classifySurface({ linkText: label, url });
  return { candidate: {
    candidateId: `policy_terms_reference_${stableHash(url)}`,
    url, normalizedUrl: url, linkText: label, linkSourcePageUrl: sourceUrl,
    parentObservationId: terms.observationId, parentSurfaceUrl: sourceUrl,
    traversalDepth: 1, selectionReasonCodes: [TERMS_POLICY_REFERENCE],
    domLocation: "body", sameOrigin: true, fetchable: true, clickable: false, observationOnly: false,
    mayLeadToConsentControls: false, discoveryMethod: "deterministic_keyword_match",
    deterministicSurfaceType: "privacy_policy", deterministicScore: Math.max(0.72, classification.score),
    deterministicKeywordMatches: classification.keywords, deterministicMatchedLocale: classification.matchedLocale,
    deterministicMatchStrength: classification.matchStrength,
    deterministicClassifierReasonCodes: classification.classifierReasonCodes,
    deterministicClassifierProvenance: classification.classifierProvenance,
  } };
}

function embeddedPrivacyNoticeInTerms(text: string, sourceUrl: string) {
  // Retained text is whitespace-normalized. A numbered heading preserves the
  // section boundary even when the original line breaks have been flattened.
  const headings = new RegExp(`(?:^| )(\\d{1,2})\\. +(${privacyNoticeLabels})(?=[ :.]|$)`, "giu");
  const host = new URL(sourceUrl).hostname.replace(/^www\./, "");
  const scope = new RegExp(`(?:^|[^\\w.-])(?:www\\.)?${escapeRegExp(host)}(?=$|[^\\w.-])`, "i");
  const lastHeadingByNumber = new Map<string, RegExpExecArray>();
  for (const match of text.matchAll(headings)) lastHeadingByNumber.set(match[1]!, match);
  for (const match of lastHeadingByNumber.values()) {
    const [, ordinal, heading] = match;
    const offset = match.index + (match[0].startsWith(" ") ? 1 : 0);
    const start = match.index + match[0].length;
    const nextHeading = new RegExp(` ${Number(ordinal) + 1}\\. +\\p{Lu}`, "u").exec(text.slice(start));
    const end = nextHeading ? start + nextHeading.index : text.length;
    const body = text.slice(offset, end);
    const opening = text.slice(start, Math.min(end, start + 1_000));
    // A summary or table-of-contents heading is insufficient. Require the
    // policy's own opening to identify the site or state concrete practices.
    const identifiesSite = opening.split(/[.!?。！？]\s+/u).some(sentence =>
      sentence.toLowerCase().includes(heading!.toLowerCase()) && scope.test(sentence) &&
      !/\b(?:example|sample|template|does not apply|doesn't apply)\b/i.test(sentence),
    );
    if (body.length < MIN_SUBSTANTIVE_POLICY_TEXT_CHARS ||
        new RegExp(`^ *${Number(ordinal) + 1}\\. +`, "u").test(opening) ||
        (!identifiesSite && !retainedPolicyBodyDeclarations(opening).eligible) ||
        retainedPolicyExplicitlyExcludesWebsiteVisitors(body) ||
        !assessPolicyTextQuality(body).usable ||
        assessPolicyDocumentSubstance({ surfaceType: "privacy_policy", text: body, title: heading, finalUrl: sourceUrl }).reasonCode !== "substantive_topic_match") continue;
    return { heading: heading!, offset, length: body.length, excerpt: completePolicyExcerpt(body, 1_200) };
  }
}

export function retainedPolicyExplicitlyExcludesWebsiteVisitors(text: string): boolean {
  const normalized = normalizeWhitespace(text);
  return /\b(?:does? not|do not|doesn['’]t)\s+(?:cover|apply to|include)\b[^.!?]{0,240}\b(?:website|site) visitors\b|\b(?:website|site) visitors\b[^.!?]{0,100}\b(?:not covered|excluded|outside (?:the )?scope)\b/i.test(normalized);
}

function isIrelandPolicyRoute(url: string): boolean {
  return /^\/(?:eu\/ireland|ireland|en[-_]ie|ie)(?:\/|$)/i.test(safeUrlPath(url));
}

function retainedPolicyCoversIreland(text: string, input: { localFooterDocument: boolean }): boolean {
  if (retainedPolicyExplicitlyExcludesWebsiteVisitors(text)) return false;
  // Match a geographic declaration within a clause of the notice. A rights
  // list, EU representative address or URL market suffix supplies no scope.
  const normalized = normalizeWhitespace(text).replace(/\bU\.S\.(?:A\.)?/gi, "US");
  const clauses = normalized.split(/[.!?;](?:\s+|$)/);
  const irelandOrEu = /\b(?:Ireland|Irish|European (?:Union|Economic Area)|EU(?:\s*\/\s*EEA)?|EEA)\b/i;
  const notice = /\b(?:this|our|the) (?:website |global )?(?:privacy )?(?:policy|notice|statement)\b/i;
  const scope = /\b(?:applies? to|covers?|governs?|is (?:intended )?for|sets? out how we (?:collect|process|use))\b/i;
  const exclusive = /\b(?:only|solely|exclusively|limited to|does not (?:apply|cover)|excludes?|except|outside)\b/i;
  const otherMarket = /\b(?:United States|Canada|California|North America)\b/i;
  if (clauses.some(clause => {
    // The heading limits the legal-basis section to EEA visitors. It does not
    // limit the website notice to, or exclude it from, a market.
    const statement = clause.replace(/^LEGAL BASIS FOR OUR USE \(EEA Visitors Only\)\s+(?=If you are in the European Economic Area\b)/i, "");
    return (notice.test(statement) || /\b(?:websites?|sites?|visitors|users)\b/i.test(statement)) &&
      exclusive.test(statement) && (irelandOrEu.test(statement) || otherMarket.test(statement) || /\bUSA?\b/.test(statement));
  })) return false;
  const websiteScope = /\bThis privacy notice explains how our websites?\b[^.!?;]{0,350}\buse your personal (?:information|data)\b/i
    .test(normalized.slice(0, 2_000));
  const eeaController = /(?:^|(?<=[.!?] ))(?!No |Not |Neither )[\p{Lu}][\p{L}&’'-]*(?: [\p{Lu}][\p{L}&’'-]*){0,6} is the [Dd]ata [Cc]ontroller of all personal (?:information|data) collected in the (?:EEA|European Economic Area)(?=\b[.,;])/u
    .test(normalized);
  return input.localFooterDocument || (websiteScope && eeaController) || clauses.some(clause => {
    if (clause.length > 500 || exclusive.test(clause)) return false;
    const scopeStart = scope.exec(clause);
    if (!scopeStart || !notice.test(clause.slice(0, scopeStart.index))) return false;
    const audience = clause.slice(scopeStart.index + scopeStart[0].length);
    const geographicAudience = /\b(?:visitors|users|people|individuals|residents|customers|you|use of (?:our|the) websites?)\b[^.!?;]{0,90}?\b(?:in|from|of|including|located in|based in|residing in|living in)\s+(?:the\s+)?/gi;
    if (/\b(?:website (?:visitors|users)|use of (?:our|the) websites?)\s+(?:worldwide|globally|in all countries)\b/i.test(audience)) return true;
    return [...audience.matchAll(geographicAudience)].some(match =>
      audience.slice((match.index ?? 0) + match[0].length).search(irelandOrEu) === 0);
  });
}

/** A fetched privacy document may sit behind a different observed link label.
 * Promote only when the retained body, title and ownership support it. */
export function privacyDocumentCandidateFromRetainedBody(input: {
  candidate: PolicySurfaceCandidate;
  title?: string;
  text: string;
  targetRelationship?: PolicySurfaceObservation["targetRelationship"];
  scannedPageUrl?: string;
  completeTextRetentionAvailable: boolean;
}): PolicySurfaceCandidate | undefined {
  const cookieLink = Boolean(input.scannedPageUrl && isIrelandCookiePolicyLink(input.candidate) &&
    input.candidate.linkSourcePageUrl === exactPolicySourceUrl(input.scannedPageUrl));
  if (!(cookieLink || ["do_not_sell_or_share", "your_privacy_choices"].includes(input.candidate.deterministicSurfaceType)) ||
      !isDirectlyLinkedPolicyCandidate(input.candidate) || !input.completeTextRetentionAvailable ||
      !["target_controller", "first_party_brand"].includes(input.targetRelationship ?? "") ||
      normalizeWhitespace(input.text).length < MIN_SUBSTANTIVE_POLICY_TEXT_CHARS) return undefined;
  if (cookieLink && !retainedPolicyCoversIreland(input.text, { localFooterDocument: false })) return undefined;
  const titleClassification = classifySurface({ linkText: input.title ?? "", url: "" });
  if (titleClassification.surfaceType !== "privacy_policy" || titleClassification.matchStrength !== "direct" ||
      gdprTransparencyTopicMatchCount(input.text) < 2) return undefined;
  const substance = assessPolicyDocumentSubstance({ surfaceType: "privacy_policy", text: input.text, title: input.title });
  if (!substance.matchesExpectedSurface || !["substantive_topic_match", "substantive_privacy_signals"].includes(substance.reasonCode)) return undefined;
  return { ...input.candidate, deterministicSurfaceType: "privacy_policy",
    deterministicScore: titleClassification.score, deterministicKeywordMatches: titleClassification.keywords,
    ...classifierCandidateFields(titleClassification),
    selectionReasonCodes: uniqueStrings([...(input.candidate.selectionReasonCodes ?? []), cookieLink
      ? "retained_owned_ireland_privacy_document_behind_cookie_link"
      : "retained_owned_privacy_document_behind_choice_link"]),
  };
}

export function shouldUseRenderedLowQualityFallbackSlot(input: {
  candidateIsCommonPath: boolean;
  candidateIndex: number;
  hasObservedPrivacyPolicyCandidate: boolean;
}): boolean {
  if (!input.candidateIsCommonPath) return true;
  return !input.hasObservedPrivacyPolicyCandidate &&
    input.candidateIndex < MAX_RENDERED_COMMON_PATH_LOW_QUALITY_FALLBACKS;
}

/** A retained legal-disclosure control is a capture cue, never a rights claim. */
export function hasCollapsedCaliforniaDisclosure(html: string): boolean {
  return [...html.matchAll(/<(button|summary)\b([^>]*)>([\s\S]*?)<\/\1>/gi)].some(([, tag, attributes, body]) =>
    (tag?.toLowerCase() === "summary" || /\baria-controls\s*=/.test(attributes ?? "") &&
      /\baria-expanded\s*=\s*["']false["']/i.test(attributes ?? "")) &&
    /\bCalifornia\b/i.test(htmlToVisibleText(body ?? "")) &&
    /\b(?:privacy|CCPA|consumer|rights|notice)\b/i.test(htmlToVisibleText(body ?? "")));
}

/** Adjacent regional headings without the intervening notice body indicate a
 * document-capture opportunity. They never establish missing disclosures. */
export function hasCaliforniaNoticeOutline(text: string): boolean {
  return /\bCalifornia\s+Consumer\s+Privacy\s+Act\s*(?:\(CCPA\))?\s+Notice\s+\d+[.)]?\s+General\s+Data\s+Protection\s+Regulation\s*(?:\(GDPR\))?\s+Notice/i.test(normalizeWhitespace(text));
}

/** Expands one legal-text disclosure, never a privacy preference or form. */
export async function expandCaliforniaNoticeText(page: Page, deadlineAtMs: number, diagnostic?:LegalDisclosureRecoveryDiagnostic): Promise<boolean> {
  if (deadlineAtMs - Date.now() < 300) return false;
  // A substantive introduction can arrive before the streamed regional
  // accordions. Wait for the exact disclosure, not merely 500 body characters.
  await page.waitForFunction(() => [...document.querySelectorAll('main button,article button,[role="main"] button')].some(node =>
    !node.closest('form,nav,header,footer,[role="dialog"],[role="alertdialog"]') &&
    node.getAttribute('aria-expanded')==='false' &&
    /^(?:\d+[.)]?\s*)?California\s+Consumer\s+Privacy\s+Act\s*(?:\(CCPA\))?\s+Notice\s*$/i.test((node.textContent??'').replace(/\s+/g,' ').trim()) &&
    node.getBoundingClientRect().height>0),undefined,
    {timeout:Math.max(1,Math.min(2000,deadlineAtMs-Date.now()-750))}).catch(()=>undefined);
  if(diagnostic)diagnostic.stage="disclosure_inventory";
  const candidates = await page.locator('main button[aria-expanded="false"], article button[aria-expanded="false"], [role="main"] button[aria-expanded="false"]')
    .evaluateAll(nodes => nodes.length > 100 ? [] : nodes.flatMap(node => {
      const label=(node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (node.closest('form, nav, header, footer, [role="dialog"], [role="alertdialog"]') ||
        !/^(?:\d+[.)]?\s*)?California\s+Consumer\s+Privacy\s+Act\s*(?:\(CCPA\))?\s+Notice\s*$/i.test(label)) return [];
      const controls=node.getAttribute('aria-controls');
      if(controls) return [{label,controls,itemValue:null as string|null}];
      // Some Radix accordions override the generated trigger ID and omit
      // aria-controls. Require the exact owning item, stable value/trigger ID,
      // and one closed region; a nearby heading alone cannot authorize a click.
      const item=node.closest('[data-slot="accordion-item"][data-accordion-section="true"]');
      const value=item?.getAttribute('data-accordion-value');
      const regions=item?.querySelectorAll(':scope > [data-slot="accordion-content"][role="region"][hidden][data-state="closed"]');
      return node.getAttribute('data-slot')==='accordion-trigger' && value && value===node.id &&
        item?.querySelectorAll('[data-slot="accordion-trigger"]').length===1 && regions?.length===1 && regions[0]?.id
        ? [{label,controls:regions[0].id,itemValue:value}] : [];
    }));
  if(diagnostic){diagnostic.candidateCount=candidates.length;diagnostic.stage="disclosure_binding";}
  if (candidates.length !== 1 || !candidates[0]?.controls || deadlineAtMs - Date.now() < 250) return false;
  const candidate = candidates[0];
  const control = page.getByRole('button', { name: candidate.label, exact: true });
  if (await control.count() !== 1 || !await control.isVisible() || !await control.isEnabled()) return false;
  const url = page.url();
  const session = await page.context().newCDPSession(page);
  try {
    const loader = (await session.send('Page.getFrameTree')).frameTree.frame.loaderId;
    if (candidate.itemValue === null) {
      if (await control.getAttribute('aria-controls') !== candidate.controls) return false;
    } else if (!await control.evaluate((node, expected) => {
      const item=node.closest('[data-slot="accordion-item"][data-accordion-section="true"]');
      const regions=item?.querySelectorAll(':scope > [data-slot="accordion-content"][role="region"][hidden]');
      return node.id===expected.itemValue && item?.getAttribute('data-accordion-value')===expected.itemValue &&
        regions?.length===1 && regions[0]?.id===expected.controls;
    },candidate)) return false;
    if(diagnostic)diagnostic.stage="disclosure_click";
    // Long policy pages can enable smooth scrolling. Its animation can consume
    // the entire actionability allowance before this exact legal-text trigger
    // reaches the viewport. Scroll instantly, then keep the ordinary visible,
    // enabled and hit-target checks for the single permitted click.
    await control.evaluate(node=>node.scrollIntoView({behavior:"instant",block:"center"}));
    await control.click({timeout:Math.max(1,Math.min(500,deadlineAtMs-Date.now()))});
    if (page.url() !== url || (await session.send('Page.getFrameTree')).frameTree.frame.loaderId !== loader)
      throw new Error('policy_disclosure_document_changed');
    if(diagnostic)diagnostic.stage="disclosure_readback";
    await page.waitForFunction(label=>[...document.querySelectorAll('button')].some(node=>
      (node.textContent??'').replace(/\s+/g,' ').trim()===label && node.getAttribute('aria-expanded')==='true'),candidate.label,
      {timeout:Math.max(1,Math.min(1000,deadlineAtMs-Date.now()-200))}).catch(()=>undefined);
    if(page.url()!==url || (await session.send('Page.getFrameTree')).frameTree.frame.loaderId!==loader)
      throw new Error('policy_disclosure_document_changed');
    const expanded=await control.getAttribute('aria-expanded') === 'true';
    if(diagnostic)diagnostic.expanded=expanded;
    return expanded;
  } finally { await session.detach().catch(()=>undefined); }
}

export function policyDocumentMatchesExpectedSurface(input: {
  surfaceType: PolicySurfaceObservation["surfaceType"];
  text: string;
  title?: string;
}) {
  return assessPolicyDocumentSubstance(input).matchesExpectedSurface;
}

export type PolicyDocumentSubstanceAssessment = {
  matchesExpectedSurface: boolean;
  reasonCode:
    | NonGoverningPolicyReason
    | "consent_settings_shell"
    | "application_error_shell"
    | "cookie_policy_body_unverified"
    | "multilingual_policy_reviewable"
    | "obvious_navigation_shell"
    | "soft_404"
    | "substantive_privacy_signals"
    | "substantive_topic_match"
    | "surface_specific_signal"
    | "unrestricted_surface"
    | "regional_notice_substance_unverified";
};

/**
 * Separates an observed privacy-looking link from the substance of the fetched
 * document. This consumes canonical multilingual consent and GDPR topic
 * classifiers and deliberately does not create findings or policy credit.
 */
export function assessPolicyDocumentSubstance(input: {
  surfaceType: PolicySurfaceObservation["surfaceType"];
  text: string;
  title?: string;
  finalUrl?: string;
  hasCookieTable?: boolean;
}): PolicyDocumentSubstanceAssessment {
  const normalized = normalizeWhitespace(`${input.title ?? ""}\n${input.text}`);
  if (looksLikePolicyDocumentSoft404({
    finalUrl: input.finalUrl,
    text: normalized,
    title: input.title,
  })) {
    return { matchesExpectedSurface: false, reasonCode: "soft_404" };
  }
  if (["privacy_policy", "cookie_policy", "california_notice", "notice_at_collection"].includes(input.surfaceType)) {
    const nonGoverning = nonGoverningPolicyDocumentReason(input);
    if (nonGoverning) return { matchesExpectedSurface: false, reasonCode: nonGoverning };
  }
  // An HTTP 200 application error plus navigation is not a policy body.
  // Keep substantive policies containing incidental error/help wording eligible.
  if (normalized.length < 500 && /\b(?:processing error|unable to load|failed to load|something went wrong)\b/i.test(normalized)) {
    return { matchesExpectedSurface: false, reasonCode: "application_error_shell" };
  }
  const obviousNavigationShellSignals = [
    /\bexplore (?:our|the)\b/i,
    /\bbuild your\b/i,
    /\bfind (?:a|an|your) (?:retailer|dealer|store)\b/i,
    /\boffers? and finance\b/i,
    /\bshop (?:now|our|the)\b/i,
    /\bview (?:all )?(?:products|models|offers)\b/i,
  ].filter((pattern) => pattern.test(normalized)).length;
  if (input.surfaceType === "privacy_policy") {
    // Consent-shell classification cannot affect a document at or above this
    // existing length threshold. Avoid running the full multilingual control
    // registry over a long policy whose result would be discarded.
    if (normalized.length < MAX_CONSENT_SETTINGS_SHELL_TEXT_CHARS) {
      const consentSurface = classifyConsentSurfaceText({ text: normalized });
      const canonicalConsentControlIntents = canonicalConsentControlIntentsInText(normalized);
      const consentControlIntentObserved = hasCanonicalConsentControlIntent(consentSurface) ||
        canonicalConsentControlIntents.size >= 2;
      if (
        consentControlIntentObserved &&
        (
          consentSurface.likelyPresent ||
          consentSurface.recoveryHintObserved ||
          canonicalConsentControlIntents.size >= 2
        )
      ) {
        return { matchesExpectedSurface: false, reasonCode: "consent_settings_shell" };
      }
    }
    const topicMatches = gdprTransparencyTopicMatchCount(normalized);
    const substantivePrivacySignals = [
      /\b(?:we|the (?:company|controller|organization))\s+(?:collect|process|use|share|disclose|retain|transfer)\b/i,
      /\b(?:personal data|personal information)\b/i,
      /\b(?:your privacy rights|right to access|right to delete|data controller|legal basis|retention period)\b/i,
      /\b(?:privacy policy|privacy notice|data protection notice)\b/i,
    ].filter((pattern) => pattern.test(normalized)).length;
    if (topicMatches > 0) {
      return { matchesExpectedSurface: true, reasonCode: "substantive_topic_match" };
    }
    if (substantivePrivacySignals >= 2) {
      return { matchesExpectedSurface: true, reasonCode: "substantive_privacy_signals" };
    }
    // This is a mismatch guard, not a second policy classifier. Retained
    // multilingual or unusually-worded policy text should remain reviewable
    // unless the fetched document is clearly a commercial/navigation shell.
    return obviousNavigationShellSignals < 2
      ? { matchesExpectedSurface: true, reasonCode: "multilingual_policy_reviewable" }
      : { matchesExpectedSurface: false, reasonCode: "obvious_navigation_shell" };
  }
  if (["california_notice", "notice_at_collection"].includes(input.surfaceType)) {
    const topics = locateCaliforniaReviewTopics(input.text, { californiaNotice: input.surfaceType === "california_notice" }).topics;
    const substantive = new Set(topics.map(row => row.topic)).size >= 2;
    return { matchesExpectedSurface: substantive, reasonCode: substantive ? "substantive_privacy_signals" : "regional_notice_substance_unverified" };
  }
  if (input.surfaceType === "cookie_policy") {
    return !isCookiePolicyAccessShell(input.finalUrl ?? "", input.title) &&
      (input.hasCookieTable || hasSubstantiveCookiePolicyText(normalized))
      ? { matchesExpectedSurface: true, reasonCode: "surface_specific_signal" }
      : { matchesExpectedSurface: false, reasonCode: "cookie_policy_body_unverified" };
  }
  if (input.surfaceType === "terms") {
    const termsSignal = /\b(?:terms of (?:use|service)|conditions of (?:use|service)|agreement)\b/i.test(normalized);
    return termsSignal || obviousNavigationShellSignals < 2
      ? { matchesExpectedSurface: true, reasonCode: "surface_specific_signal" }
      : { matchesExpectedSurface: false, reasonCode: "obvious_navigation_shell" };
  }
  return { matchesExpectedSurface: true, reasonCode: "unrestricted_surface" };
}

/** Retain a verified cookie document without changing the meaning of a link
 * originally observed as an opt-out or privacy-choice control. */
export function verifyRetainedCookiePolicyDocument(
  observation: PolicySurfaceObservation,
  text: string,
): PolicySurfaceObservation | undefined {
  const cookieDocument = observation.surfaceType === "cookie_policy";
  const finalUrl = observation.finalUrl ?? observation.normalizedUrl ?? observation.url;
  const choiceDestination = ["your_privacy_choices", "do_not_sell_or_share"].includes(observation.surfaceType) &&
    observation.directlyLinkedFromScannedPage === true &&
    isCookiePolicyDestination(finalUrl);
  if ((!cookieDocument && !choiceDestination) ||
    observation.status !== "fetched" || observation.documentFetchState !== "fetched" ||
    observation.documentEvaluationState !== "usable" ||
    (observation.httpStatus ?? 0) < 200 || (observation.httpStatus ?? 0) >= 300 ||
    !["target_controller", "first_party_brand"].includes(observation.targetRelationship ?? "") ||
    observation.documentTextCoverage?.status !== "complete" ||
    observation.documentTextCoverage.retainedTextChars !== normalizeWhitespace(text).length ||
    !assessPolicyDocumentSubstance({
      surfaceType: "cookie_policy", title: observation.title, text, finalUrl,
      hasCookieTable: observation.policyCookieDisclosures?.some(row => row.purpose || row.duration),
    }).matchesExpectedSurface) return undefined;

  const verified = { ...observation,
    documentRole: "policy_document" as const,
    documentRoleReasonCodes: ["substantive_cookie_policy_body_retained"],
    governingPolicyBodyAssessment: undefined,
    governingPolicySelection: undefined,
  };
  if (cookieDocument) return verified;
  return {
    ...verified,
    observationId: `${observation.observationId}_verified_cookie_document`,
    surfaceType: "cookie_policy",
    californiaChoiceBarrier: undefined,
    mayLeadToConsentControls: false,
    mentionedControls: [],
    article13DisclosureSignals: [],
    discardedArticle13DisclosureSignals: [],
    gdprTransparencyTopicCandidates: [],
    retainedArticle13SectionEvidence: [],
    gdprTransparencyTopicCoverageDiagnostics: [],
  };
}

export function looksLikePolicyDocumentSoft404(input: {
  finalUrl?: string;
  text: string;
  title?: string;
}): boolean {
  const finalUrl = input.finalUrl ?? "";
  const bounded = normalizeWhitespace(`${input.title ?? ""} ${input.text}`).slice(0, 2_500);
  const urlMarker = /(?:^|[\/_-])(?:404|410|page[-_]?not[-_]?found|pagenotfound|not[-_]?found)(?:[\/_?&=.-]|$)/i.test(finalUrl);
  const contentMarker = /\b(?:404|410|page not found|the page (?:you requested|you are looking for) (?:was not|could not be) found|seite nicht gefunden|page non trouv[eé]e|pagina non trovata|p[aá]gina no encontrada)\b/i.test(bounded) ||
    /ページが見つかりません/.test(bounded);
  return contentMarker || (urlMarker && /\b(?:not found|nicht gefunden|non trouv[eé]e|non trovata|no encontrada|見つかりません|error)\b/i.test(bounded));
}

function canonicalConsentControlIntentsInText(value: string) {
  const normalized = value.normalize("NFKC").toLowerCase();
  const intents = new Set<"accept" | "reject" | "options" | "necessary_only">();
  for (const entry of PRIVACY_EVIDENCE_LOCALE_REGISTRY) {
    const candidates = [
      ["accept", [...entry.consentControls.accept, ...(entry.contextualConsentControls?.accept ?? [])]],
      ["reject", [...entry.consentControls.reject, ...(entry.contextualConsentControls?.reject ?? [])]],
      ["options", [...entry.consentControls.options, ...(entry.contextualConsentControls?.options ?? [])]],
      ["necessary_only", [...entry.consentControls.necessaryOnly, ...(entry.contextualConsentControls?.necessaryOnly ?? [])]],
    ] as const;
    for (const [intent, phrases] of candidates) {
      if (phrases.some((phrase) => normalized.includes(phrase.normalize("NFKC").toLowerCase()))) {
        intents.add(intent);
      }
    }
  }
  return intents;
}

function hasCanonicalConsentControlIntent(input: { reasonCodes: readonly string[] }) {
  return input.reasonCodes.some((reasonCode) =>
    reasonCode === "single_canonical_control_intent_matched" ||
    reasonCode === "multiple_canonical_control_intents_matched"
  );
}

function shouldTryRenderedPolicyDocumentFetch(input: {
  candidate: PolicySurfaceCandidate;
  candidateIndex: number;
  input: PolicySurfaceScannerInput;
  moduleStartedAtMs: number;
  protectedObservedFetch: boolean;
  status: number | undefined;
}): boolean {
  if (isBoundedSameOriginPolicySupplement(input.candidate)) {
    return false;
  }
  if (
    isCommonPathFallbackCandidate(input.candidate) &&
    input.candidateIndex >= MAX_RENDERED_COMMON_PATH_FAILED_FETCH_FALLBACKS
  ) {
    return false;
  }
  const recoverableStatus = input.status === undefined ||
    [401, 403, 408, 425, 429, 500, 502, 503, 504].includes(input.status);
  const remainingRecoveryMs = input.protectedObservedFetch
    ? remainingProtectedPolicyFetchMs(input.input, input.moduleStartedAtMs)
    : remainingMs(input.input, input.moduleStartedAtMs);
  const minimumRecoveryMs = input.protectedObservedFetch ? 1_000 : 2_500;
  return recoverableStatus && remainingRecoveryMs >= minimumRecoveryMs;
}

function shouldUseProtectedObservedPolicyFetch(input: {
  candidate: PolicySurfaceCandidate;
  candidateIndex: number;
  input: PolicySurfaceScannerInput;
  moduleStartedAtMs: number;
}): boolean {
  const elapsedMs = Date.now() - input.moduleStartedAtMs;
  return input.candidateIndex === 0 &&
    elapsedMs >= input.input.internalBudgetMs &&
    elapsedMs < input.input.internalBudgetMs + POLICY_PROTECTED_RESERVE_MS &&
    input.candidate.deterministicSurfaceType === "privacy_policy" &&
    input.candidate.clickable === true &&
    !input.candidate.observationOnly &&
    !isCommonPathFallbackCandidate(input.candidate) &&
    ["footer_link", "header_link", "page_text_link", "nano_assisted_link_classification"].includes(
      input.candidate.discoveryMethod,
    ) &&
    Math.max(
      input.candidate.assisted?.confidence ?? 0,
      input.candidate.deterministicScore,
    ) >= 0.72;
}

function shouldTryRenderedPolicyDocumentTextFallback(input: {
  candidate: PolicySurfaceCandidate;
  documentFormat?: "pdf" | "text";
  input: PolicySurfaceScannerInput;
  moduleStartedAtMs: number;
  protectedObservedFetch: boolean;
  visibleText: string;
}): boolean {
  if (isBoundedSameOriginPolicySupplement(input.candidate)) {
    return false;
  }
  const remainingRecoveryMs = input.protectedObservedFetch
    ? remainingProtectedPolicyFetchMs(input.input, input.moduleStartedAtMs)
    : remainingMs(input.input, input.moduleStartedAtMs);
  if (
    input.documentFormat === "pdf" ||
    input.candidate.deterministicSurfaceType !== "privacy_policy" ||
    remainingRecoveryMs < (input.protectedObservedFetch ? 1_000 : 2_000)
  ) {
    return false;
  }
  const normalized = normalizeWhitespace(input.visibleText);
  const topicMatchCount = gdprTransparencyTopicMatchCount(normalized);
  const textQuality = assessPolicyTextQuality(normalized);
  // A protected late-link attempt is for preserving the strongest observed
  // surface, not for spending the reserve re-rendering an already substantive
  // direct response. Reserve browser recovery here for genuinely thin shells.
  if (input.protectedObservedFetch && normalized.length >= 100) {
    return false;
  }
  const looksLikeLocalizedPolicyShell =
    topicMatchCount === 0 &&
    normalized.length < MIN_SUBSTANTIVE_POLICY_TEXT_CHARS &&
    /privacy|confidentialit[ée]|datenschutz|privacidad|protecci[oó]n de datos|informativa privacy|privacybeleid|privacyverklaring|prywatno[śs]ci/i.test(normalized);
  const looksLikeShortThinText =
    normalized.length < 500 &&
    topicMatchCount === 0 &&
    textQuality.policyTermCount < 2;
  const looksLikeIncompleteSubstantivePolicy =
    normalized.length < MIN_SUBSTANTIVE_POLICY_TEXT_CHARS &&
    topicMatchCount < 9;
  return looksLikeShortThinText ||
    looksLikeIncompleteSubstantivePolicy ||
    looksLikePrivacyCenterShell(normalized) ||
    looksLikeLocalizedPolicyShell ||
    !textQuality.usable;
}

function renderedPolicyLinkContext(
  input: PolicySurfaceScannerInput,
  candidate: PolicySurfaceCandidate,
): {
  href: string;
  linkText: string;
  pageUrl: string;
  selector?: string;
} | undefined {
  const retainedLink = input.renderedRecoveryLinkContexts?.find((link) =>
    canonicalPolicyUrlIdentity(link.href) === canonicalPolicyUrlIdentity(candidate.normalizedUrl)
  );
  const pageUrl = candidate.renderedSourcePageUrl ?? retainedLink?.pageUrl;
  if (!pageUrl || !isPolicySessionPrimerCompatible(pageUrl, candidate.normalizedUrl)) {
    return undefined;
  }
  return {
    href: retainedLink?.href ?? candidate.url,
    linkText: retainedLink?.linkText ?? candidate.linkText,
    pageUrl,
    selector: retainedLink?.selector ?? candidate.selector,
  };
}

export function policyRenderedRecoveryDeadline(input: {
  nowMs: number; timeoutMs: number; absoluteDeadlineAtMs?: number;
  candidateRecoveryDeadlineAtMs?: number; hardDeadlineAtMs?: number;
}): number {
  return Math.min(input.nowMs + Math.max(0, input.timeoutMs),
    input.absoluteDeadlineAtMs === undefined ? Infinity : input.absoluteDeadlineAtMs - POLICY_CANDIDATE_PUBLICATION_GRACE_MS,
    input.candidateRecoveryDeadlineAtMs ?? Infinity, input.hardDeadlineAtMs ?? Infinity);
}

export async function fetchRenderedPolicyDocumentText(input: {
  browserRuntime: PolicyBrowserRuntime;
  input: PolicySurfaceScannerInput;
  linkContext?: {
    href: string;
    linkText: string;
    pageUrl: string;
    selector?: string;
  };
  primeSession?: boolean;
  url: string;
  timeoutMs: number;
  hardDeadlineAtMs?: number;
  allowRetainedPageRetry?: boolean;
  /** Shared across retries; does not enable legal-disclosure expansion. */
  recoveryDeadlineAtMs?: number;
}): Promise<FetchTextResult> {
  let context: Awaited<ReturnType<Browser["newContext"]>> | undefined;
  let sameContextRecoveryPage: Page | undefined;
  let releaseAbortContext: (() => void) | undefined;
  let retainedRecoveryPage: Page | undefined;
  let page: Page | undefined;
  let failureStage: RenderedPolicyFailureStage = "browser_start";
  const recoveryDiagnostic:LegalDisclosureRecoveryDiagnostic|undefined=input.hardDeadlineAtMs===undefined?undefined:{version:"legal_disclosure_recovery.v1",stage:"browser_start"};
  const recoveryDeadlineAtMs = Math.min(input.recoveryDeadlineAtMs ?? Infinity, policyRenderedRecoveryDeadline({
    nowMs: Date.now(), timeoutMs: input.timeoutMs,
    absoluteDeadlineAtMs: input.input.absoluteDeadlineAtMs,
    candidateRecoveryDeadlineAtMs: input.input.candidateRecoveryDeadlineAtMs,
    hardDeadlineAtMs: input.hardDeadlineAtMs,
  }));
  const captureController = new AbortController();
  const remainingRecoveryMs = (cap: number): number => {
    captureController.signal.throwIfAborted();
    input.input.signal?.throwIfAborted();
    const remaining = recoveryDeadlineAtMs - Date.now();
    if (remaining <= 0) throw new Error("Policy rendered recovery timeout");
    return Math.max(1, Math.min(cap, remaining));
  };
  const captureTimer = setTimeout(() => {
    captureController.abort(new Error("Policy rendered recovery timeout"));
    // Cancel outstanding browser work too; a borrowed page must not keep
    // navigating after recovery expires. Other pages in its context survive.
    void (context ? context.close() : page?.close())?.catch(() => undefined);
  }, Math.max(1, recoveryDeadlineAtMs - Date.now()));
  try {
    remainingRecoveryMs(input.timeoutMs);
    const browser = await input.browserRuntime.getBrowser();
    remainingRecoveryMs(input.timeoutMs);
    const discoveryPage = input.browserRuntime.getDiscoveryPage?.();
    const matchingDiscoveryPage = discoveryPage && !discoveryPage.isClosed() && input.linkContext &&
      canonicalPolicyUrlIdentity(discoveryPage.url()) === canonicalPolicyUrlIdentity(input.linkContext.pageUrl)
      ? discoveryPage : undefined;
    retainedRecoveryPage = input.linkContext
      ? input.input.renderedRecoveryPage ?? matchingDiscoveryPage
      : undefined;
    failureStage = "browser_context";
    if (!retainedRecoveryPage) {
      context = await browser.newContext(chromiumContextOptions());
      releaseAbortContext = bindAbortSignalToBrowserContext(context,
        AbortSignal.any([captureController.signal, ...(input.input.signal ? [input.input.signal] : [])]));
      await installWebBotAuthRoute(context);
      await installPublicNetworkGuardRoute(context);
      page = await context.newPage();
    } else if (retainedRecoveryPage.isClosed()) {
      // A late visual-capture failure can close the original page after the
      // canonical policy link inventory has already been retained. Reopen a
      // page in the same browser context so session cookies and connection
      // state survive; a new context would turn valid retained evidence into
      // an unrelated fresh-session fetch.
      sameContextRecoveryPage = await retainedRecoveryPage.context().newPage();
      page = sameContextRecoveryPage;
    } else {
      page = retainedRecoveryPage;
    }
    const navigationDeadlineAtMs = recoveryDeadlineAtMs;
    const sessionPrimerUrl = input.linkContext?.pageUrl ?? (
      input.primeSession ? input.input.renderedRecoverySessionPrimerUrl : undefined
    );
    if (
      sessionPrimerUrl &&
      isPolicySessionPrimerCompatible(sessionPrimerUrl, input.url) &&
      canonicalPolicyUrlIdentity(sessionPrimerUrl) !== canonicalPolicyUrlIdentity(input.url) &&
      canonicalPolicyUrlIdentity(sessionPrimerUrl) !== canonicalPolicyUrlIdentity(page.url())
    ) {
      failureStage = "session_primer";
      const primerTimeoutMs = Math.min(
        3_500,
        Math.max(1_000, Math.floor(input.timeoutMs * 0.45)),
      );
      await page.goto(sessionPrimerUrl, {
        waitUntil: "commit",
        timeout: remainingRecoveryMs(primerTimeoutMs),
      }).catch(() => null);
      await page.waitForLoadState("domcontentloaded", {
        timeout: remainingRecoveryMs(750),
      }).catch(() => undefined);
    }
    if(recoveryDiagnostic)recoveryDiagnostic.stage="navigation";
    const targetNavigationTimeoutMs = remainingRecoveryMs(input.timeoutMs);
    const clickNavigation = input.linkContext &&
      sessionPrimerUrl &&
      isPolicySessionPrimerCompatible(input.linkContext.pageUrl, input.url)
      ? await clickObservedPolicyLink(page, {
          ...input.linkContext,
          targetUrl: input.url,
          timeoutMs: targetNavigationTimeoutMs,
          deadlineAtMs: navigationDeadlineAtMs,
          onStage: stage => { failureStage = stage; },
        })
      : null;
    const navigationMethod = clickNavigation?.clicked
      ? "observed_link_click" as const
      : "direct_navigation" as const;
    input.input.signal?.throwIfAborted();
    failureStage = "navigation_commit";
    const response = clickNavigation?.clicked
      ? clickNavigation.response
      : await page.goto(input.url, {
          // A committed main-document response is sufficient provenance for
          // the bounded text and substance checks below. Waiting for every
          // parser-blocking resource can discard an otherwise usable policy.
          waitUntil: "commit",
          timeout: remainingRecoveryMs(targetNavigationTimeoutMs),
        });
    if (response?.headers()["cf-mitigated"] === "challenge") {
      return {
        ok: false, text: "", status: response.status(), recoveryDiagnostic,
        attempts: [{ mode: "rendered", navigationMethod, requestedUrl: input.url, finalUrl: response.url(),
          httpStatus: response.status(), cfMitigated: "challenge", outcome: "low_quality_access_challenge" }],
      };
    }
    failureStage = "document_readiness";
    if(recoveryDiagnostic)recoveryDiagnostic.stage="document_ready";
    // Unrelated requests must not consume recovery time before the policy
    // body readiness check. Keep that semantic check and its settle interval.
    await page.waitForFunction(
      () => {
        // Keep browser callbacks self-contained: transpiled named helpers can
        // reference an esbuild __name shim that is absent in the page.
        const semanticPolicyBodyReady = [
          ...document.querySelectorAll("article, main, [role='main']"),
        ].some((element) =>
          ((element as HTMLElement).innerText ?? "").replace(/\s+/g, " ").trim().length >= 500);

        // Header, navigation, and footer chrome can exceed the old whole-body
        // threshold before a client-rendered policy article exists. Prefer a
        // substantive semantic content region, while retaining the bounded
        // timeout/fallback for documents without semantic containers.
        return semanticPolicyBodyReady;
      },
      undefined,
      { timeout: remainingRecoveryMs(1_500) },
    ).catch(() => undefined);
    remainingRecoveryMs(input.timeoutMs);
    if (input.hardDeadlineAtMs !== undefined) await expandCaliforniaNoticeText(page, navigationDeadlineAtMs,recoveryDiagnostic);
    await page.waitForTimeout(remainingRecoveryMs(input.hardDeadlineAtMs === undefined ? 750
      : Math.max(0, Math.min(250, navigationDeadlineAtMs - Date.now() - 250))));
    remainingRecoveryMs(input.timeoutMs);
    failureStage = "text_capture";
    if(recoveryDiagnostic)recoveryDiagnostic.stage="text_capture";
    const html = await page.content().catch(() => "");
    const bodyText = await page.locator("body").innerText({ timeout: remainingRecoveryMs(1_000) }).catch(() => "");
    const semanticTextCandidates = await renderedPolicySemanticTextCandidates(page);
    remainingRecoveryMs(input.timeoutMs);
    const text = bestRenderedPolicyDocumentText(html, [
      bodyText,
      ...semanticTextCandidates,
    ]);
    if(recoveryDiagnostic)recoveryDiagnostic.stage="completed";
    failureStage = "response_verification";
    const status = response?.status();
    const attemptBase = {
      mode: "rendered" as const,
      navigationMethod,
      requestedUrl: input.url,
      finalUrl: page.url() || input.url,
      ...(status !== undefined ? { httpStatus: status } : {}),
    };
    if (!text) {
      return {
        recoveryDiagnostic,
      attempts: [{
          ...attemptBase,
          outcome: response ? "empty_rendered_body" : "navigation_no_response",
          failureStage,
        }],
        ok: false,
        status,
        text: "",
      };
    }
    const ok = Boolean(response?.ok());
    const responseSizes = response
      ? normalizeRenderedPolicyResponseSizes(await response.request().sizes().catch(() => undefined))
      : {};
    return {
      recoveryDiagnostic,
      attempts: [{
        ...attemptBase,
        ...responseSizes,
        ...(!ok ? { failureStage } : {}),
        outcome: ok
          ? "fetched"
          : response
            ? "http_error"
            : "navigation_no_response",
      }],
      ok,
      status,
      html: html.slice(0, MAX_POLICY_TEXT_RESPONSE_BYTES),
      text: text.slice(0, 500_000),
    };
  } catch (error) {
    if (
      input.hardDeadlineAtMs === undefined && input.allowRetainedPageRetry !== false &&
      !captureController.signal.aborted && !input.input.signal?.aborted && recoveryDeadlineAtMs > Date.now() &&
      retainedRecoveryPage &&
      page === retainedRecoveryPage
    ) {
      const retryPage = await retainedRecoveryPage.context().newPage().catch(() => null);
      if (retryPage) {
        try {
          const retried = await fetchRenderedPolicyDocumentText({
            ...input,
            input: {
              ...input.input,
              renderedRecoveryPage: retryPage,
            },
            allowRetainedPageRetry: false,
            recoveryDeadlineAtMs,
          });
          return {
            ...retried,
            attempts: [
              {
                mode: "rendered",
                requestedUrl: input.url,
                failureStage,
                outcome: error instanceof Error && /timeout/i.test(`${error.name} ${error.message}`)
                  ? "timeout"
                  : "network_error",
              },
              ...(retried.attempts ?? []),
            ],
          };
        } finally {
          await retryPage.close().catch(() => undefined);
        }
      }
    }
    return {
      recoveryDiagnostic,
      attempts: [{
        mode: "rendered",
        requestedUrl: input.url,
        failureStage,
        outcome: error instanceof Error && /timeout/i.test(`${error.name} ${error.message}`)
          ? "timeout"
          : "network_error",
      }],
      ok: false,
      text: "",
    };
  } finally {
    if (captureTimer) clearTimeout(captureTimer);
    releaseAbortContext?.();
    const close = Promise.all([sameContextRecoveryPage?.close().catch(() => undefined),
      context?.close().catch(() => undefined)]);
    let cleanupTimer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([close, new Promise<void>(resolve => { cleanupTimer = setTimeout(resolve, 200); })]);
    if (cleanupTimer) clearTimeout(cleanupTimer);
  }
}

function normalizeRenderedPolicyResponseSizes(
  sizes: { responseBodySize: number } | undefined,
) {
  return sizes && sizes.responseBodySize >= 0
    ? { compressedSizeBytes: sizes.responseBodySize }
    : {};
}

async function clickObservedPolicyLink(
  page: Page,
  input: {
    href: string;
    linkText: string;
    selector?: string;
    targetUrl: string;
    timeoutMs: number;
    deadlineAtMs: number;
    onStage?: (stage: "observed_link_lookup" | "observed_link_click" | "navigation_commit") => void;
  },
): Promise<{ clicked: boolean; response: Awaited<ReturnType<Page["waitForNavigation"]>> }> {
  const marker = "data-certscore-policy-recovery-target";
  input.onStage?.("observed_link_lookup");
  const locator = await observedPolicyLinkLocator(page, input);
  if (!locator || Date.now() >= input.deadlineAtMs) return { clicked: false, response: null };
  const marked = await locator.evaluate((element, attributeName) => {
    element.setAttribute(attributeName, "true");
    if (element.tagName.toLowerCase() === "a") element.setAttribute("target", "_self");
    return true;
  }, marker, { timeout: Math.max(1, input.deadlineAtMs - Date.now()) }).catch(() => false);
  if (!marked || Date.now() >= input.deadlineAtMs) return { clicked: false, response: null };

  const markedLocator = page.locator(`[${marker}="true"]`);
  const expectedDestination = policyClickUrlIdentity(input.targetUrl, page.url());
  const expectedWwwVariant = canonicalWwwPolicyUrlVariant(input.targetUrl);
  const matchesCommittedDestination = (response: Awaited<ReturnType<Page["waitForNavigation"]>>) => {
    if (!response || response.frame() !== page.mainFrame() || !response.request().isNavigationRequest()) return false;
    let request = response.request();
    // Preserve ordinary HTTP redirects while requiring the initiating main-
    // document request to match the retained anchor destination.
    for (let redirects = 0; request.redirectedFrom() && redirects < 10; redirects++) {
      request = request.redirectedFrom()!;
    }
    const destination = policyClickUrlIdentity(request.url(), input.targetUrl);
    return destination === expectedDestination || Boolean(expectedWwwVariant &&
      destination === policyClickUrlIdentity(expectedWwwVariant, input.targetUrl));
  };
  let committedResponse: Awaited<ReturnType<Page["waitForNavigation"]>> = null;
  let clickCompleted = false;
  try {
    input.onStage?.("observed_link_click");
    const timeoutMs = Math.max(1, Math.min(input.timeoutMs, input.deadlineAtMs - Date.now()));
    const [response] = await Promise.all([
      page.waitForNavigation({
        // Bind the clicked main-document destination at commit; unrelated
        // resources must not erase this response while completing their load.
        waitUntil: "commit",
        timeout: timeoutMs,
      }).then(response => {
        committedResponse = matchesCommittedDestination(response) ? response : null;
        return committedResponse;
      }).catch(() => null),
      // The explicit navigation waiter owns response proof. The default click
      // wait can otherwise time out on resources after the response committed.
      markedLocator.click({ timeout: timeoutMs, noWaitAfter: true })
        .then(() => { clickCompleted = true; input.onStage?.("navigation_commit"); }),
    ]);
    return { clicked: clickCompleted, response };
  } catch {
    // A URL change alone is not proof that this click navigated successfully.
    return { clicked: clickCompleted || Boolean(committedResponse), response: committedResponse };
  }
}

async function observedPolicyLinkLocator(
  page: Page,
  input: { href: string; linkText: string; selector?: string; targetUrl: string },
): Promise<Locator | null> {
  const expectedIdentities = new Set([
    policyClickUrlIdentity(input.href, page.url()),
    policyClickUrlIdentity(input.targetUrl, page.url()),
  ].filter(Boolean));
  const matchesExpectedHref = async (candidate: Locator) => {
    const candidateHref = await candidate.getAttribute("href").catch(() => null) ??
      await candidate.getAttribute("data-href").catch(() => null) ??
      await candidate.getAttribute("data-url").catch(() => null);
    return Boolean(
      candidateHref && expectedIdentities.has(policyClickUrlIdentity(candidateHref, page.url())),
    );
  };

  if (input.selector) {
    try {
      const selectorCandidate = page.locator(input.selector);
      if (
        await selectorCandidate.count() === 1 &&
        await matchesExpectedHref(selectorCandidate)
      ) return selectorCandidate;
    } catch {
      // Retained selectors are hints only. Invalid or stale selectors fall
      // back to the exact retained accessible link label below.
    }
  }
  const namedCandidate = page.getByRole("link", { name: input.linkText, exact: true });
  if (
    await namedCandidate.count().catch(() => 0) === 1 &&
    await matchesExpectedHref(namedCandidate)
  ) return namedCandidate;

  // Retained pre-consent text can concatenate textContent, aria-label, and
  // title, so the exact accessible label may legitimately differ. Resolve
  // the observed destination itself before giving up on same-session click
  // navigation. The inventory is bounded to the scanner's capture ceiling.
  const hrefCandidates = page.locator('a[href], [role="link"][data-href], [role="link"][data-url]');
  const matchingIndex = await hrefCandidates.evaluateAll((elements, { expected, baseUrl }) => {
    const identities = new Set(expected);
    for (let index = 0; index < Math.min(elements.length, 1_000); index++) {
      const element = elements[index]!;
      const href = element.getAttribute("href") ?? element.getAttribute("data-href") ?? element.getAttribute("data-url");
      if (!href) continue;
      try {
        const url = new URL(href, baseUrl);
        const identity = `${url.origin}${url.pathname.replace(/\/+$/, "") || "/"}`;
        if (identities.has(identity)) return index;
      } catch { /* Malformed observed href is not an actionable policy route. */ }
    }
    return -1;
  }, { expected: [...expectedIdentities], baseUrl: page.url() }).catch(() => -1);
  return matchingIndex >= 0 ? hrefCandidates.nth(matchingIndex) : null;
}

function policyClickUrlIdentity(value: string, baseUrl: string): string {
  try {
    const url = new URL(value, baseUrl);
    return `${url.origin}${url.pathname.replace(/\/+$/, "") || "/"}`;
  } catch {
    return "";
  }
}

function directPolicyVisibleText(html: string, retainedText?: string) {
  return retainedText !== undefined ? bestRenderedPolicyDocumentText(html, [retainedText])
    : bestPolicyDocumentText(html, htmlToVisibleText(html));
}

export async function resolvePolicyVisibleText(input: {
  html: string;
  retainedText?: string;
  baseUrl: string;
  surfaceType: PolicySurfaceObservation["surfaceType"];
  timeoutMs: number;
  deadlineAtMs?: number;
  signal?: AbortSignal;
  onResolvedPolicyHtml?: (html: string) => void;
  onResolvedPolicyDocument?: (document: ResolvedCanonicalPolicyDocument) => void;
  allowCanonicalPolicyLinkRecovery?: boolean;
}): Promise<string> {
  throwIfAborted(input.signal);
  let bestText = directPolicyVisibleText(input.html, input.retainedText);
  if (shouldUseDirectPolicyDocumentText(bestText)) {
    return bestText;
  }
  const shouldSpeculateCanonicalPolicyLink =
    Boolean(input.onResolvedPolicyDocument) && input.allowCanonicalPolicyLinkRecovery !== false && input.surfaceType === "privacy_policy" &&
    shouldFollowCanonicalPolicyDocumentLink(input.html, input.baseUrl, bestText);
  const [oneTrustText, speculativeCanonicalPolicyText] = await Promise.all([
    resolveOneTrustNoticeDocument({
      html: input.html,
      baseUrl: input.baseUrl,
      timeoutMs: input.timeoutMs,
      depth: 0,
      deadlineAtMs: input.deadlineAtMs,
      signal: input.signal,
    }),
    shouldSpeculateCanonicalPolicyLink
      ? fetchBestCanonicalPolicyDocumentText({
        html: input.html,
        baseUrl: input.baseUrl,
        currentText: bestText,
        timeoutMs: input.timeoutMs,
        deadlineAtMs: input.deadlineAtMs,
        signal: input.signal,
      })
      : Promise.resolve(undefined),
  ]);
  if (oneTrustText && policyTextQualityScore(oneTrustText.text) > policyTextQualityScore(bestText)) {
    bestText = oneTrustText.text;
    input.onResolvedPolicyHtml?.(oneTrustText.html);
  }

  const shouldTryCanonicalPolicyLink =
    Boolean(input.onResolvedPolicyDocument) && input.allowCanonicalPolicyLinkRecovery !== false && input.surfaceType === "privacy_policy" &&
    shouldFollowCanonicalPolicyDocumentLink(input.html, input.baseUrl, bestText);
  if (shouldTryCanonicalPolicyLink) {
    const linkedPolicyText = shouldSpeculateCanonicalPolicyLink
      ? speculativeCanonicalPolicyText
      : await fetchBestCanonicalPolicyDocumentText({
        html: input.html,
        baseUrl: input.baseUrl,
        currentText: bestText,
        timeoutMs: input.timeoutMs,
        deadlineAtMs: input.deadlineAtMs,
        signal: input.signal,
      });
    if (linkedPolicyText && policyTextQualityScore(linkedPolicyText.text) > policyTextQualityScore(bestText)) {
      bestText = linkedPolicyText.text;
      input.onResolvedPolicyDocument?.(linkedPolicyText);
    }
  }

  return bestText;
}

export async function resolveRenderedPolicyVisibleText(input: {
  onResolvedPolicyDocument?: (document: ResolvedCanonicalPolicyDocument) => void;
  allowCanonicalPolicyLinkRecovery?: boolean;
  onResolvedPolicyHtml?: (html: string) => void;
  html?: string;
  text: string;
  baseUrl: string;
  surfaceType: PolicySurfaceObservation["surfaceType"];
  timeoutMs: number;
  deadlineAtMs?: number;
  signal?: AbortSignal;
}): Promise<string> {
  return resolvePolicyVisibleText({
    ...input,
    html: input.html ?? input.text,
    retainedText: input.text,
  });
}

export function shouldUseDirectPolicyDocumentText(value: string): boolean {
  const normalized = normalizeWhitespace(value);
  if (normalized.length < MIN_SUBSTANTIVE_POLICY_TEXT_CHARS) {
    return false;
  }

  const quality = assessPolicyTextQuality(normalized);
  return quality.usable && (
    quality.policyTermCount >= 2 ||
    gdprTransparencyTopicMatchCount(normalized) > 0
  );
}

export function shouldTreatGuessedPrivacyDocumentAsInsufficient(input: {
  clickable: boolean;
  discoveryMethod: PolicySurfaceCandidate["discoveryMethod"];
  surfaceType: PolicySurfaceObservation["surfaceType"];
  text: string;
}): boolean {
  return input.surfaceType === "privacy_policy" &&
    input.discoveryMethod === "guessed_common_path" &&
    !input.clickable &&
    normalizeWhitespace(input.text).length < MAX_CONSENT_SETTINGS_SHELL_TEXT_CHARS;
}

async function resolveUrlOnlyPolicyStub(input: {
  currentUrl: string;
  visibleText: string;
  surfaceType: PolicySurfaceObservation["surfaceType"];
  timeoutMs: number;
  deadlineAtMs?: number;
  signal?: AbortSignal;
}): Promise<{ url: string; html: string; visibleText: string; fetched: FetchTextResult } | undefined> {
  throwIfAborted(input.signal);
  const targetUrl = policyUrlOnlyStubTargetUrl({
    text: input.visibleText,
    currentUrl: input.currentUrl,
    surfaceType: input.surfaceType,
  });
  if (!targetUrl) {
    return undefined;
  }

  const fetched = await fetchText(
    targetUrl,
    deadlineBoundTimeoutMs(Math.max(800, Math.min(2_500, input.timeoutMs)), input.deadlineAtMs),
    input.signal,
  );
  if (!fetched.ok) {
    return undefined;
  }
  let resolvedDocument: ResolvedCanonicalPolicyDocument | undefined;
  const visibleText = await resolvePolicyVisibleText({
    html: fetched.text,
    onResolvedPolicyDocument: (document) => { resolvedDocument = document; },
    baseUrl: targetUrl,
    surfaceType: input.surfaceType,
    timeoutMs: Math.max(800, Math.min(2_500, input.timeoutMs)),
    deadlineAtMs: input.deadlineAtMs,
    signal: input.signal,
  });
  if (policyUrlOnlyStubTargetUrl({
    text: visibleText,
    currentUrl: targetUrl,
    surfaceType: input.surfaceType,
  })) {
    return undefined;
  }

  const currentScore = policyTextQualityScore(input.visibleText);
  const resolvedScore = policyTextQualityScore(visibleText);
  const enoughSubstantiveText = normalizeWhitespace(visibleText).length >= MIN_SUBSTANTIVE_POLICY_TEXT_CHARS;
  if (!enoughSubstantiveText && resolvedScore <= currentScore + 8) {
    return undefined;
  }

  const resolvedFetch = resolvedDocument?.fetched ?? fetched;
  return { url: resolvedDocument?.url ?? successfulPolicyFetchFinalUrl(fetched, targetUrl),
    html: resolvedFetch.html ?? resolvedFetch.text, visibleText, fetched: resolvedFetch };
}

function policyUrlOnlyStubTargetUrl(input: {
  text: string;
  currentUrl: string;
  surfaceType: PolicySurfaceObservation["surfaceType"];
}): string | undefined {
  const normalized = normalizeWhitespace(input.text);
  if (!normalized || normalized.length > 320) {
    return undefined;
  }

  const matches = Array.from(normalized.matchAll(/https?:\/\/[^\s<>"']+/gi))
    .map((match) => match[0]?.replace(/[),.;]+$/g, ""))
    .filter((value): value is string => Boolean(value));
  const uniqueMatches = uniqueStrings(matches);
  if (uniqueMatches.length !== 1) {
    return undefined;
  }

  const urlText = uniqueMatches[0];
  if (!urlText) {
    return undefined;
  }
  const remainingText = normalizeWhitespace(normalized.replace(urlText, "").replace(/[()[\]{}:;.,\-–—|/\\]+/g, " "));
  if (remainingText.length > 24) {
    return undefined;
  }

  const targetUrl = normalizeUrl(urlText, input.currentUrl);
  if (!targetUrl || targetUrl === input.currentUrl) {
    return undefined;
  }
  if (!isFetchablePolicyUrlForPolicySurface(input.currentUrl, targetUrl, input.surfaceType)) {
    return undefined;
  }
  if (input.surfaceType === "terms" && !/terms|legal|conditions|service/i.test(targetUrl)) {
    return undefined;
  }
  if (input.surfaceType === "privacy_policy" && !/privacy|policy|notice/i.test(targetUrl)) {
    return undefined;
  }

  return targetUrl;
}

async function writePolicySurfaceTextArtifact(input: {
  artifactWriter: ArtifactWriter;
  candidate: PolicySurfaceCandidate;
  visibleText: string;
  pdfSourceCoverage?: PolicyPdfSourceCoverage;
  scanStartedAtMs: number;
  policySurfaceTextArtifactBudget: PolicySurfaceTextArtifactBudget;
}): Promise<{
  artifactRef?: ArtifactRef;
  documentTextCoverage: {
    status: "complete" | "truncated" | "unavailable";
    sourceTextChars: number;
    retainedTextChars: number;
    limitationKeys: string[];
    pdfSourceCoverage?: PolicyPdfSourceCoverage;
  };
}> {
  const normalizedText = normalizeWhitespace(input.visibleText);
  if (input.policySurfaceTextArtifactBudget.remainingChars <= 0) {
    return {
      documentTextCoverage: {
        status: "unavailable",
        sourceTextChars: normalizedText.length,
        retainedTextChars: 0,
        limitationKeys: ["policy_surface_text_total_budget_exhausted", ...pdfSourceLimitations(input.pdfSourceCoverage)],
        ...(input.pdfSourceCoverage ? {pdfSourceCoverage:input.pdfSourceCoverage} : {}),
      },
    };
  }

  if (!normalizedText) {
    return {
      documentTextCoverage: {
        status: "unavailable",
        sourceTextChars: 0,
        retainedTextChars: 0,
        limitationKeys: ["policy_surface_text_empty", ...pdfSourceLimitations(input.pdfSourceCoverage)],
        ...(input.pdfSourceCoverage ? {pdfSourceCoverage:input.pdfSourceCoverage} : {}),
      },
    };
  }

  const maxChars = Math.min(
    MAX_POLICY_SURFACE_TEXT_ARTIFACT_CHARS,
    input.policySurfaceTextArtifactBudget.remainingChars,
  );
  if (maxChars < 512) {
    return {
      documentTextCoverage: {
        status: "unavailable",
        sourceTextChars: normalizedText.length,
        retainedTextChars: 0,
        limitationKeys: ["policy_surface_text_remaining_budget_too_small", ...pdfSourceLimitations(input.pdfSourceCoverage)],
        ...(input.pdfSourceCoverage ? {pdfSourceCoverage:input.pdfSourceCoverage} : {}),
      },
    };
  }
  const truncated = normalizedText.length > maxChars;
  const retainedText = truncated
    ? `${normalizedText.slice(0, Math.max(0, maxChars - 96)).trimEnd()}\n\n[Policy surface text truncated by CertScore artifact retention budget.]`
    : normalizedText;
  input.policySurfaceTextArtifactBudget.remainingChars = Math.max(
    0,
    input.policySurfaceTextArtifactBudget.remainingChars - retainedText.length,
  );

  // The same URL can be inspected more than once in a bounded policy pass.
  // Bind the filename to its bytes so a later shell cannot overwrite a
  // substantive document while the earlier observation retains its pointer.
  const artifactId = `policy_surface_text_${stableHash(input.candidate.normalizedUrl)}_${stableHash(retainedText)}`;
  const path = await input.artifactWriter.writeTextArtifact(`${artifactId}.txt`, retainedText);
  return {
    artifactRef: {
      artifactId,
      artifactType: "other",
      path,
      observedAtMs: elapsed(input.scanStartedAtMs),
      sourceScanner: SOURCE_SCANNER,
      scenario: SCENARIO,
      sensitivity: "redacted",
      redactionStatus: "redacted",
      relatedEventIds: [],
      label: `${input.candidate.deterministicSurfaceType} normalized text`,
    },
    documentTextCoverage: {
      status: truncated ? "truncated" : "complete",
      sourceTextChars: normalizedText.length,
      retainedTextChars: retainedText.length,
      limitationKeys: [...(truncated ? ["policy_surface_text_artifact_truncated"] : []), ...pdfSourceLimitations(input.pdfSourceCoverage)],
      ...(input.pdfSourceCoverage ? {pdfSourceCoverage:input.pdfSourceCoverage} : {}),
    },
  };
}

function moduleRun(
  status: ScanModuleRun["status"],
  startedAt: string,
  startedAtMs: number,
  errors: string[] = [],
  timingBreakdown?: ScanModuleRun["timingBreakdown"],
): ScanModuleRun {
  return {
    moduleName: "policySurfaceScanner",
    status,
    startedAt,
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAtMs,
    timingBreakdown,
    evidenceRefs: [],
    errors,
  };
}

async function recordPolicyTiming<T>(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  label: string,
  detail: string,
  run: () => Promise<T>,
): Promise<T> {
  const startedAtMs = Date.now();
  console.info(`[v2-policy-timing] ${label} started`);
  try {
    return await run();
  } finally {
    console.info(`[v2-policy-timing] ${label} completed in ${Date.now() - startedAtMs}ms`);
    timingBreakdown.push({
      label,
      detail,
      durationMs: Date.now() - startedAtMs,
    });
  }
}

function recordInstantPolicyTiming(
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>,
  label: string,
  detail: string,
): void {
  timingBreakdown.push({
    label,
    detail,
    durationMs: 0,
    outcome: /superseded|skipp?ed/i.test(label) ? "skipped" : "completed",
  });
}

async function mapWithConcurrency<TInput, TOutput>(
  inputs: TInput[],
  concurrency: number,
  mapper: (input: TInput) => Promise<TOutput>,
): Promise<TOutput[]> {
  const results = new Array<TOutput>(inputs.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), inputs.length);

  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (nextIndex < inputs.length) {
      const currentIndex = nextIndex++;
      const input = inputs[currentIndex];
      if (input === undefined) {
        continue;
      }
      results[currentIndex] = await mapper(input);
    }
  }));

  return results;
}

function createConcurrencyLimiter(concurrency: number) {
  const pending: Array<() => void> = [];
  let active = 0;

  const release = () => {
    active = Math.max(0, active - 1);
    pending.shift()?.();
  };

  return async function runLimited<T>(run: () => Promise<T>): Promise<T> {
    if (active >= concurrency) {
      await new Promise<void>((resolve) => pending.push(resolve));
    }
    active += 1;
    try {
      return await run();
    } finally {
      release();
    }
  };
}

function createPolicyBrowserRuntime(existingBrowser: Browser | undefined): PolicyBrowserRuntime {
  let ownedBrowserPromise: Promise<Browser> | undefined;
  let discoveryPage: Page | undefined;
  let closed = false;
  return {
    getDiscoveryPage: () => discoveryPage,
    retainDiscoveryPage(page) {
      if (closed || page.isClosed()) return false;
      discoveryPage = page;
      return true;
    },
    async getBrowser() {
      if (closed) throw new Error("Policy browser runtime is closed");
      const browser = existingBrowser ?? await (ownedBrowserPromise ??=
        chromium.launch(chromiumLaunchOptions({ headless: true })));
      if (closed) throw new Error("Policy browser runtime is closed");
      return browser;
    },
    async close() {
      closed = true;
      const retainedPage = discoveryPage;
      discoveryPage = undefined;
      // Own the discovery context even when the browser itself was borrowed.
      await retainedPage?.context().close().catch(() => undefined);
      if (!existingBrowser && ownedBrowserPromise) {
        const browser = await ownedBrowserPromise.catch(() => undefined);
        await browser?.close().catch(() => undefined);
      }
    },
  };
}

async function warmPolicyDocumentFetchCache(input: {
  fetchCaches: PolicyDocumentFetchCaches;
  timingBreakdown: NonNullable<ScanModuleRun["timingBreakdown"]>;
  candidates: PolicySurfaceCandidate[];
  input: PolicySurfaceScannerInput;
  moduleStartedAtMs: number;
  analysisPermission: Promise<boolean>;
  analysisDeadlineAtMs: number;
}): Promise<void> {
  await mapWithConcurrency(
    input.candidates,
    POLICY_FETCH_CONCURRENCY,
    async (candidate) => {
      const fetched = await fetchPolicyDocumentSingleFlight(
        input.fetchCaches,
        candidate.normalizedUrl,
        remainingPolicyFetchMs(input.input, input.moduleStartedAtMs),
        input.input.signal,
        { allowWwwFallback: !isObservedFetchablePrivacyCandidate(candidate), guessed: candidate.discoveryMethod === "guessed_common_path" },
      );
      // A unique deterministic California child uses the existing one-hop
      // slot while footer discovery runs, rather than losing that selected
      // fetch when discovery reaches its soft deadline. No model or new slot.
      if (!fetched.ok || input.input.signal?.aborted || deadlineRemainingMs(input.input.absoluteDeadlineAtMs) < 250) return;
      if(candidate.deterministicSurfaceType==="privacy_policy" && !input.fetchCaches.warmedCaliforniaSupplement && !isCommonPathFallbackCandidate(candidate)) {
        const parentUrl=successfulPolicyFetchFinalUrl(fetched,candidate.normalizedUrl);
        const children=highValueSecondaryCandidatesFromPolicyPage(parentUrl,fetched.html??fetched.text,fetched.text);
        if(children.some(child=>californiaDocumentPriority({...child,traversalDepth:1})===0) && !children.some(isMaterialGdprNoticeSupplementCandidate)) {
          const selected=await selectOneHopPolicyIndexChildren({input:input.input,indexCandidate:{...candidate,normalizedUrl:parentUrl},indexText:fetched.text,candidates:children});
          const child=selected.fetchCandidates.find(child=>child.selectionReasonCodes?.includes("deterministic_california_supplement_selection"));
          if(child && !input.fetchCaches.warmedCaliforniaSupplement) {
            input.fetchCaches.warmedCaliforniaSupplement=child;
            await fetchPolicyDocumentSingleFlight(input.fetchCaches,child.normalizedUrl,
              Math.min(POLICY_SUPPLEMENTAL_FETCH_TIMEOUT_MS,remainingPolicyFetchMs(input.input,input.moduleStartedAtMs)),input.input.signal).catch(()=>undefined);
          }
        }
      }
      if (!(await input.analysisPermission) ||
          !canStartPolicyAnalysis(input.input.signal, input.analysisDeadlineAtMs)) return;
      await recordPolicyTiming(input.timingBreakdown, "static policy analysis warmup",
        "Content-bound deterministic section/fact preparation after retained choice inspection; selected document and analysis mode must match before reuse.", async () => {
          const late = input.input.internalBudgetMs <= POLICY_FAST_RENDERED_DISCOVERY_TIMEOUT_MS;
          const html = fetched.html ?? fetched.text;
          const text = late ? resolvePrefetchedPolicyVisibleText(fetched.html ? fetched.text : html)
            : directPolicyVisibleText(html, fetched.html ? fetched.text : undefined);
          if ((!late && !shouldUseDirectPolicyDocumentText(text)) || !assessPolicyTextQuality(text).usable) return;
          const url = successfulPolicyFetchFinalUrl(fetched, candidate.normalizedUrl);
          const sections = preparedPolicySections(input.fetchCaches, late ? "" : html, url, text);
          const sectionEvidence = candidate.deterministicSurfaceType === "privacy_policy"
            ? retainedArticle13SectionEvidenceFromSections(sections, url) : [];
          preparedPolicyFacts(input.fetchCaches, late ? boundedPrefetchedPolicyAnalysisText(text) : text,
            sectionEvidence, fetched.documentFormat !== "pdf");
        });
    },
  );
}

function preparedPolicySections(caches: PolicyDocumentFetchCaches, html: string, sourceUrl: string, visibleText: string) {
  return cachedPolicyAnalysis(caches, "sections", [html, sourceUrl, visibleText],
    () => extractPolicySections({ html, sourceUrl, visibleText }));
}

function preparedPolicyFacts(caches: PolicyDocumentFetchCaches, text: string,
  evidence: ReturnType<typeof retainedArticle13SectionEvidenceFromSections>, allowLegacyArticle13Extraction: boolean) {
  // Downstream topic merging mutates facts; never mutate the immutable cached preparation.
  return structuredClone(cachedPolicyAnalysis(caches, "facts", [text, JSON.stringify(evidence), String(allowLegacyArticle13Extraction)],
    () => policyFactsForFetchedDocument(extractPolicyFacts(text), evidence, { allowLegacyArticle13Extraction })));
}

function cachedPolicyAnalysis<T>(caches: PolicyDocumentFetchCaches, stage: string, values: string[], prepare: () => T): T {
  const hash = createHash("sha256");
  for (const value of values) hash.update(String(Buffer.byteLength(value))).update(":").update(value);
  const key = `${stage}:${hash.digest("hex")}`;
  if (caches.analysis.has(key)) {
    caches.diagnostics.deterministicAnalysisCacheHits = (caches.diagnostics.deterministicAnalysisCacheHits ?? 0) + 1;
    return caches.analysis.get(key) as T;
  }
  const value = prepare();
  caches.analysis.set(key, value);
  if (caches.analysis.size > 24) caches.analysis.delete(caches.analysis.keys().next().value!);
  return value;
}

export function extractCandidates(baseUrl: string, html: string, visibleText: string, allowGdprNoticeSupplement = false): PolicySurfaceCandidate[] {
  const candidates: PolicySurfaceCandidate[] = [];
  const visibleTextLower = visibleText.toLowerCase();
  const cmpInspection = inspectCmpPolicyHtml(html, baseUrl);
  const anchorPattern = /<a\b([^>]*)>((?:(?!<a\b)[\s\S])*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = anchorPattern.exec(html))) {
    const attrs = match[1] ?? "";
    if (!cmpInspection.anchorOffsets.has(match.index)) continue;
    const cmpContext = cmpInspection.anchors.get(match.index);
    if (cmpContext?.vendor) continue;
    const href = attr(attrs, "href");
    if (!href) {
      continue;
    }
    const linkText = htmlToVisibleText(match[2] ?? "").slice(0, 160);
    const attributeText = [attr(attrs, "aria-label"), attr(attrs, "title")].filter(Boolean).join(" ");
    const domLocation = domLocationFor(html, match.index);
    const footerLabel = normalizeWhitespace(attr(attrs, "aria-label") || linkText || attr(attrs, "title") || "");
    const candidateText = domLocation === "footer" && isExactPrivacyPolicyLinkLabel(footerLabel)
      ? footerLabel
      : normalizeWhitespace(`${linkText} ${attributeText}`).slice(0, 220) || href;
    const normalizedUrl = normalizeUrl(href, baseUrl);
    if (!normalizedUrl) {
      continue;
    }
    // Explicit research/reference identity must not enter assisted discovery
    // or be revived by the generic PDF/index fallback.
    if (nonPolicyDocumentReason({ url: normalizedUrl, linkText: candidateText }) === "research_or_reference_not_policy_document") continue;
    const surroundingTextExcerpt = surroundingText(visibleText, linkText, visibleTextLower);
    const deterministicBase = classifySurface({
      linkText: candidateText,
      url: normalizedUrl,
      surroundingText: surroundingTextExcerpt,
    });
    const deterministic = allowGdprNoticeSupplement && !["california_notice", "notice_at_collection"].includes(deterministicBase.surfaceType) && isGdprNoticeSupplementLink(candidateText, normalizedUrl, surroundingTextExcerpt ?? "")
      ? {
          ...deterministicBase,
          surfaceType: "privacy_policy" as const,
          score: Math.max(deterministicBase.score, 0.78),
          keywords: [...deterministicBase.keywords, "gdpr_notice_link", "one_hop_privacy_supplement"],
          matchedConcept: "GDPR notice",
          classifierReasonCodes: [...deterministicBase.classifierReasonCodes, "gdpr_notice_link", "one_hop_privacy_supplement"],
        }
      : deterministicBase.surfaceType === "unknown"
        ? sameSiteGenericPolicyPdfClassification({
            baseUrl,
            candidateText,
            domLocation,
            normalizedUrl,
          }) ?? sameSitePolicyIndexClassification({
            baseUrl,
            candidateText,
            domLocation,
            normalizedUrl,
          }) ?? deterministicBase
        : deterministicBase;
    if (isExternalUrlOnlyPolicyCandidate(baseUrl, normalizedUrl, candidateText, deterministic.surfaceType)) {
      continue;
    }
    if (cmpContext && isCmpProviderPolicy(normalizedUrl, baseUrl)) continue;
    const placeholderHref = isPlaceholderHref(href);
    if (isExternalPoweredByAttributionLink(baseUrl, normalizedUrl, candidateText)) {
      continue;
    }
    const fetchable = !placeholderHref && isFetchablePolicyCandidateForPolicySurface({
      baseUrl,
      href,
      normalizedUrl,
      surfaceType: deterministic.surfaceType,
      matchStrength: deterministic.matchStrength,
      linkText: candidateText,
    });
    const preferenceControl = isPreferenceControlSurface(deterministic.surfaceType, candidateText);
    if (!fetchable && !preferenceControl) {
      continue;
    }
    const observationOnly = !fetchable || isObservationOnlyPreferenceControl(deterministic.surfaceType, candidateText);
    candidates.push({
      candidateId: `policy_candidate_${index++}`,
      cmpDiscovery: cmpContext ? [cmpPolicyProvenance("cmp_dom", cmpContext.provider, baseUrl, cmpContext.locator)] : undefined,
      url: href,
      normalizedUrl,
      linkText: candidateText,
      linkSourcePageUrl: deterministic.surfaceType === "terms" ||
        (domLocation === "footer" && isExactPrivacyPolicyLinkLabel(candidateText))
        ? exactPolicySourceUrl(baseUrl)
        : undefined,
      surroundingTextExcerpt,
      domLocation,
      sameOrigin: sameOrigin(baseUrl, normalizedUrl),
      fetchable,
      clickable: true,
      mayLeadToConsentControls: observationOnly || preferenceControl,
      observationOnly,
      deterministicSurfaceType: deterministic.surfaceType,
      deterministicScore: deterministic.score,
      deterministicKeywordMatches: deterministic.keywords,
      ...classifierCandidateFields(deterministic),
      discoveryMethod: domLocation === "footer"
        ? "footer_link"
        : domLocation === "header" || domLocation === "nav"
          ? "header_link"
          : "page_text_link",
    });
  }
  return [...candidates, ...cmpConfigCandidates(cmpInspection.configReferences, baseUrl)];
}

export function cmpConfigCandidates(references: CmpPolicyReference[], baseUrl: string): PolicySurfaceCandidate[] {
  return references.flatMap((reference): PolicySurfaceCandidate[] => {
    const normalizedUrl = normalizeUrl(reference.url, baseUrl);
    if (!normalizedUrl || isCmpProviderPolicy(normalizedUrl, baseUrl)) return [];
    // The exact adapter field supplies a declared type, never an observed label or ownership.
    const deterministic = classifySurface({ linkText: "Privacy Policy", url: normalizedUrl });
    return [{
      candidateId: `policy_cmp_config_${stableHash(normalizedUrl)}`,
      url: reference.url, normalizedUrl, linkText: "", domLocation: "body",
      renderedSourcePageUrl: baseUrl, fetchable: true, clickable: false,
      sameOrigin: sameOrigin(baseUrl, normalizedUrl), mayLeadToConsentControls: false,
      observationOnly: false, deterministicSurfaceType: "privacy_policy",
      deterministicScore: Math.min(0.85, deterministic.score),
      deterministicKeywordMatches: deterministic.keywords, ...classifierCandidateFields(deterministic),
      discoveryMethod: "deterministic_keyword_match", cmpDiscovery: [reference.provenance],
    }];
  });
}

function sameSiteGenericPolicyPdfClassification(input: {
  baseUrl: string;
  candidateText: string;
  domLocation: PolicySurfaceCandidate["domLocation"];
  normalizedUrl: string;
}): ReturnType<typeof classifySurface> | undefined {
  if (nonPolicyDocumentReason({ url: input.normalizedUrl, linkText: input.candidateText }) === "research_or_reference_not_policy_document") return undefined;
  if (!sameOrigin(input.baseUrl, input.normalizedUrl)) return undefined;
  if (!["footer", "header", "body"].includes(input.domLocation)) return undefined;
  let pathname: string;
  try {
    pathname = new URL(input.normalizedUrl).pathname;
  } catch {
    return undefined;
  }
  const fileName = pathname.split("/").pop() ?? "";
  if (!/\.pdf$/i.test(fileName) || !/(?:^|[_-])(?:privacy|policy|politic|politika)(?:[_-]|\.)/i.test(fileName)) {
    return undefined;
  }
  return {
    surfaceType: "privacy_policy",
    score: 0.52,
    keywords: ["same_site_generic_policy_pdf"],
    matchedConcept: "same_site_policy_pdf",
    matchStrength: "contextual",
    classifierReasonCodes: [
      "matched_privacy_policy",
      "match_strength_contextual",
      "same_site_generic_policy_pdf",
      "policy_pdf_requires_content_validation",
    ],
    classifierProvenance: "privacy_surface_classifier.v1",
  };
}

function sameSitePolicyIndexClassification(input: {
  baseUrl: string;
  candidateText: string;
  domLocation: PolicySurfaceCandidate["domLocation"];
  normalizedUrl: string;
}): ReturnType<typeof classifySurface> | undefined {
  if (!sameOrigin(input.baseUrl, input.normalizedUrl)) return undefined;
  if (!["footer", "header", "body"].includes(input.domLocation)) return undefined;

  const normalizedLabel = normalizeWhitespace(input.candidateText).normalize("NFKC").toLowerCase();
  const matchedEntry = PRIVACY_EVIDENCE_LOCALE_REGISTRY.find((entry) =>
    (entry.policyIndexLabels ?? []).some((label) =>
      normalizedLabel === label.normalize("NFKC").toLowerCase()
    )
  );
  if (!matchedEntry) return undefined;

  return {
    surfaceType: "privacy_policy",
    score: 0.56,
    keywords: ["matched_policy_index_label", `locale_${matchedEntry.locale}`],
    matchedConcept: "privacy_policy_index",
    matchedLocale: matchedEntry.locale,
    matchStrength: "contextual",
    classifierReasonCodes: [
      "matched_privacy_policy",
      "match_strength_contextual",
      "matched_policy_index_label",
      "policy_index_requires_content_validation",
    ],
    classifierProvenance: "privacy_surface_classifier.v1",
  };
}

function extractControlCandidates(baseUrl: string, html: string, visibleText: string): PolicySurfaceCandidate[] {
  const candidates: PolicySurfaceCandidate[] = [];
  const visibleTextLower = visibleText.toLowerCase();
  const controlPattern = /<(button|[^>]+\brole=["'](?:button|link)["'][^>]*)\b([^>]*)>([\s\S]*?)<\/(?:button|[^>]+)>/gi;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = controlPattern.exec(html))) {
    const fullTag = match[0] ?? "";
    const attrs = `${match[1] ?? ""} ${match[2] ?? ""}`;
    const href = attr(attrs, "href") ?? attr(attrs, "data-href") ?? attr(attrs, "data-url");
    const normalizedUrl = href ? normalizeUrl(href, baseUrl) : baseUrl;
    if (!normalizedUrl) {
      continue;
    }
    const text = normalizeWhitespace([
      htmlToVisibleText(match[3] ?? ""),
      attr(attrs, "aria-label"),
      attr(attrs, "title"),
      attr(attrs, "id"),
      href,
    ].filter(Boolean).join(" ")).slice(0, 220);
    const surroundingTextExcerpt = surroundingText(visibleText, text, visibleTextLower);
    const deterministic = classifySurface({
      linkText: text,
      url: normalizedUrl,
      surroundingText: surroundingTextExcerpt,
    });
    if (deterministic.surfaceType === "unknown" || !isPreferenceControlSurface(deterministic.surfaceType, text)) {
      continue;
    }
    const selector = attr(attrs, "id") ? `#${attr(attrs, "id")}` : undefined;
    const domLocation = domLocationFor(html, match.index);
    const fetchable = Boolean(href) && isFetchablePolicyCandidateForPolicySurface({
      baseUrl,
      href: href ?? "",
      normalizedUrl,
      surfaceType: deterministic.surfaceType,
      matchStrength: deterministic.matchStrength,
      linkText: text,
    });
    candidates.push({
      candidateId: `policy_control_candidate_${index++}`,
      url: href ?? baseUrl,
      normalizedUrl,
      linkText: text || normalizedUrl,
      selector,
      surroundingTextExcerpt,
      domLocation,
      sameOrigin: sameOrigin(baseUrl, normalizedUrl),
      fetchable,
      clickable: /<button\b|role=["'](?:button|link)["']/i.test(fullTag),
      mayLeadToConsentControls: true,
      observationOnly: !fetchable || isObservationOnlyPreferenceControl(deterministic.surfaceType, text),
      deterministicSurfaceType: deterministic.surfaceType,
      deterministicScore: deterministic.score,
      deterministicKeywordMatches: deterministic.keywords,
      ...classifierCandidateFields(deterministic),
      discoveryMethod: domLocation === "footer"
        ? "footer_link"
        : domLocation === "header" || domLocation === "nav"
          ? "header_link"
          : "page_text_link",
    });
  }
  return candidates;
}

function extractEmbeddedConsentConfigCandidates(baseUrl: string, html: string, visibleText: string): PolicySurfaceCandidate[] {
  const candidates: PolicySurfaceCandidate[] = [];
  const patterns = [
    /consentLinkTitle\s*:\s*\{[^}]*\ben\s*:\s*["']([^"']*manage cookies\+?[^"']*)["'][^}]*\}/gi,
    /["']consentLinkTitle["']\s*:\s*\{[^}]*["']en["']\s*:\s*["']([^"']*manage cookies\+?[^"']*)["'][^}]*\}/gi,
  ];
  let index = 0;
  for (const pattern of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(html))) {
      const label = normalizeWhitespace(match[1] ?? "").slice(0, 160);
      if (!label) {
        continue;
      }
      const deterministic = classifySurface({ linkText: label });
      if (deterministic.surfaceType !== "cookie_settings") {
        continue;
      }
      candidates.push({
        candidateId: `policy_embedded_consent_candidate_${index++}`,
        url: baseUrl,
        normalizedUrl: baseUrl,
        linkText: label,
        surroundingTextExcerpt: surroundingText(visibleText, label),
        domLocation: "body",
        sameOrigin: true,
        fetchable: false,
        clickable: false,
        mayLeadToConsentControls: true,
        observationOnly: true,
        deterministicSurfaceType: deterministic.surfaceType,
        deterministicScore: deterministic.score,
        deterministicKeywordMatches: deterministic.keywords,
        ...classifierCandidateFields(deterministic),
        discoveryMethod: "page_text_link",
      });
    }
  }
  return candidates;
}

async function extractRenderedCandidates(
  input: PolicySurfaceScannerInput,
  moduleStartedAtMs: number,
  browserRuntime: PolicyBrowserRuntime,
  timingBreakdown?: ScanModuleRun["timingBreakdown"],
  progress?: RenderedPolicyDiscoveryProgress,
  diagnosticOnly = false,
): Promise<RenderedPolicyDiscoveryResult> {
  if (remainingMs(input, moduleStartedAtMs) < 1_500) {
    return { candidates: [], deadlineReached: false };
  }
  let context: Awaited<ReturnType<Browser["newContext"]>> | undefined;
  let releaseAbortContext: (() => void) | undefined;
  let frameCheckpointHandle: JSHandle | undefined;
  let checkpointAborted = false;
  const releaseFrameCheckpoint = () => {
    const handle = frameCheckpointHandle;
    frameCheckpointHandle = undefined;
    if (handle) void handle.dispose().catch(() => undefined);
  };
  const abortCheckpoint = () => { checkpointAborted = true; releaseFrameCheckpoint(); };
  input.signal?.addEventListener("abort", abortCheckpoint, { once: true });
  let retainedForPolicyRecovery = false;
  let stage = "browser launch";
  let stageStartedAtMs = Date.now();
  const nextStage = (next: string) => {
    const now = Date.now();
    timingBreakdown?.push({ label: `rendered discovery: ${stage}`, durationMs: now - stageStartedAtMs,
      detail: "Substage of rendered discovery; included in its wall time, not additive." });
    stage = next;
    stageStartedAtMs = now;
    if (progress && !progress.closed) { progress.stage = stage; progress.startedAtMs = now; }
  };
  try {
    const browser = await browserRuntime.getBrowser();
    if (progress?.closed || input.signal?.aborted) throw new Error("Policy capture is terminal");
    nextStage("browser context");
    context = await browser.newContext(chromiumContextOptions());
    releaseAbortContext = bindAbortSignalToBrowserContext(context, input.signal);
    if (progress?.closed || input.signal?.aborted) throw new Error("Policy capture is terminal");
    if (progress) progress.cancelCapture = () => {
      abortCheckpoint();
      void context?.close().catch(() => undefined);
    };
    await installWebBotAuthRoute(context);
    await installPublicNetworkGuardRoute(context);
    const page = await context.newPage();
    nextStage("navigation");
    const navigationTimeoutMs = input.discoveryMode === "fast" ? 4_000 : 8_000;
    const navigationResponse = await page.goto(input.normalizedUrl, {
      // Retain the committed document promptly, then let the bounded waits
      // below look for policy controls. Large publisher pages can keep
      // DOMContentLoaded blocked on non-policy resources even after their
      // footer and legal links are already present in the live DOM.
      waitUntil: "commit",
      timeout: Math.min(navigationTimeoutMs, Math.max(1_000, remainingMs(input, moduleStartedAtMs))),
    });
    nextStage("initial settle and footer reveal");
    await page.waitForTimeout(Math.min(400, Math.max(250, remainingMs(input, moduleStartedAtMs))));
    // Trigger lazy footer links before waiting for them. Keep the existing
    // network and link-settle bounds so genuinely late links retain coverage.
    await page.evaluate(() => {
      window.scrollTo(0, document.body?.scrollHeight ?? 0);
    }).catch(() => undefined);
    nextStage("network settle");
    await page.waitForLoadState("networkidle", {
      timeout: Math.min(1_000, Math.max(500, remainingMs(input, moduleStartedAtMs))),
    }).catch(() => undefined);
    // Retain positive footer routes before optional readiness/coverage work can
    // consume the existing soft deadline. Replace the redundant second scroll
    // with this bounded read; this checkpoint never proves inventory absence.
    nextStage("positive footer checkpoint");
    const footerCheckpoint = await page.evaluate(({ maxChars, cmpSelectors }) => ({
      documentUrl: document.URL,
      bodyPresent: Boolean(document.body),
      text: ((document.querySelector("main") ?? document.body)?.textContent ?? "").slice(0, 4_000),
      html: Array.from(document.querySelectorAll("footer"))
        .filter(footer => !cmpSelectors.some(selector => footer.closest(selector))).slice(-4)
        .map(footer => footer.outerHTML.slice(-maxChars)).join("\n").slice(-maxChars),
    }), { maxChars: 100_000, cmpSelectors: CMP_POLICY_SCOPES.flatMap(scope => scope.selectors) }).catch(() => undefined);
    if (progress && !progress.closed && !input.signal?.aborted && footerCheckpoint?.bodyPresent && footerCheckpoint.documentUrl === page.url() &&
        assessPolicyHomepageAccess({ ok: navigationResponse?.ok() ?? false,
          status: navigationResponse?.status(), text: footerCheckpoint.text }) === "representative_page") {
      progress.candidates = extractCandidates(footerCheckpoint.documentUrl, footerCheckpoint.html,
        htmlToVisibleText(footerCheckpoint.html))
        .filter(candidate => candidate.discoveryMethod === "footer_link")
        .map(candidate => ({ ...candidate,
          linkSourcePageUrl: exactPolicySourceUrl(footerCheckpoint.documentUrl),
          renderedSourcePageUrl: footerCheckpoint.documentUrl }));
    }
    nextStage("policy link readiness");
    await waitForRenderedPolicySurfaceCandidate(page, input, moduleStartedAtMs);
    nextStage("footer settle");
    await page.waitForTimeout(Math.min(300, Math.max(150, remainingMs(input, moduleStartedAtMs))));
    nextStage("visible text");
    const renderedBaseUrl = /^https?:\/\//i.test(page.url()) ? page.url() : input.normalizedUrl;
    const textInspection = await page.evaluate((maxChars) => {
      const text = document.body?.innerText ?? "";
      const headChars = Math.floor(maxChars * 0.65);
      return { documentUrl: document.URL, timeOrigin: performance.timeOrigin,
        text: text.length <= maxChars ? text
          : `${text.slice(0, headChars)}\n\n[CertScore retained tail of oversized rendered text.]\n\n${text.slice(-(maxChars - headChars))}` };
    }, MAX_RENDERED_POLICY_DISCOVERY_TEXT_CHARS).catch(() => undefined);
    const visibleText = textInspection?.text ?? "";
    nextStage("DOM policy links");
    const collectPolicyCandidates = ({ maxCandidates, cmpScopes, vendorPattern, priorityPhrases, privacyPolicyLabels }: {
      maxCandidates: number;
      cmpScopes: typeof CMP_POLICY_SCOPES;
      vendorPattern: string;
      priorityPhrases: string[];
      privacyPolicyLabels: string[];
    }, diagnostics: ReturnType<typeof createPrivacyChoiceDomDiagnostics>) => {
      type RawCandidate = {
        cmpProvider?: string;
        cmpVendor?: boolean;
        href?: string;
        text: string;
        accessibleName?: string;
        accessibleNameSource?: RetainedRenderedPolicyLink["accessibleNameSource"];
        linkVisibility?: "visible" | "hidden";
        linkSourcePageUrl?: string;
        selector?: string;
        domLocation: "footer" | "header" | "nav" | "body";
        clickable: boolean;
      };

      const vendorScope = new RegExp(vendorPattern, "i");
      const contextCache = new WeakMap<Element, { provider?: string; vendor: boolean }>();
      function cmpContextFor(element: Element): { provider?: string; vendor: boolean } {
        const cached = contextCache.get(element);
        if (cached) return cached;
        const root = element.getRootNode();
        const parent = element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
        const inherited = parent ? cmpContextFor(parent) : { provider: undefined, vendor: false };
        const provider = inherited.provider ?? cmpScopes.find(cmp => cmp.selectors.some(selector => element.matches(selector)))?.provider;
        const vendor = inherited.vendor || Boolean(provider) && vendorScope.test([element.id, element.getAttribute("class"), element.getAttribute("aria-label"), element.getAttribute("data-testid")].filter(Boolean).join(" "));
        const context = { provider, vendor };
        contextCache.set(element, context);
        return context;
      }

      function normalizeText(value: string | null | undefined): string {
        return (value ?? "").replace(/\s+/g, " ").trim();
      }

      function domLocationForElement(element: Element): RawCandidate["domLocation"] {
        if (element.closest("footer, [role='contentinfo']")) return "footer";
        if (element.closest("header")) return "header";
        if (element.closest("nav")) return "nav";
        return "body";
      }

      function selectorFor(element: Element): string | undefined {
        const cssEscape = (value: string): string => value.replace(/["\\]/g, "\\$&");
        const id = element.getAttribute("id");
        if (id) return `#${cssEscape(id)}`;
        const testId = element.getAttribute("data-testid");
        if (testId) return `[data-testid="${cssEscape(testId)}"]`;
        const aria = element.getAttribute("aria-label");
        const tag = element.tagName.toLowerCase();
        if (aria) return `${tag}[aria-label="${cssEscape(aria)}"]`;
        return tag;
      }

      function hrefFromElement(element: Element): string | undefined {
        const direct = element.getAttribute("href") ??
          element.getAttribute("data-href") ??
          element.getAttribute("data-url") ??
          element.getAttribute("data-link");
        if (direct) return direct;
        const onclick = element.getAttribute("onclick") ?? "";
        return /(?:location\.href|window\.location|document\.location)\s*=\s*['"]([^'"]+)['"]/i.exec(onclick)?.[1];
      }

      let candidateEnumerationTruncated = false;
      let unnamedControlCount = 0;
      let hiddenUnnamedControlCount = 0;
      const seenRoots = new Set<ParentNode>();
      function isVisible(element: Element): boolean {
        for (let current: Element | null = element; current; current = current.parentElement ?? (current.getRootNode() as ShadowRoot).host ?? null) {
          const style = current.ownerDocument.defaultView?.getComputedStyle(current);
          if (!style) return false;
          if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || Number(style.opacity) === 0 ||
              current.getAttribute("aria-hidden") === "true" || current.hasAttribute("inert")) return false;
        }
        return [...element.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0);
      }
      let svgNameReadCount = 0;
      let svgNameWorkMs = 0;
      function renderedNameText(element: Element): string | undefined {
        const htmlText = (element as HTMLElement).innerText;
        if (typeof htmlText === "string") return htmlText;
        // SVG has no innerText. Admit only a leaf text/tspan, or one direct
        // leaf <text> in an SVG anchor. Never flatten metadata, hidden spans,
        // multiple graphics or an arbitrary subtree into a visible name.
        if (element.namespaceURI !== "http://www.w3.org/2000/svg") return undefined;
        const text = element.localName === "a" && element.childElementCount === 1
          ? element.firstElementChild : element;
        if (!text || text.namespaceURI !== "http://www.w3.org/2000/svg" ||
            !(text.localName === "text" || text === element && text.localName === "tspan") ||
            text.childElementCount !== 0) return undefined;
        // A new fallback must not turn a large SVG inventory into unbounded
        // work. Share eight attempts / 2 ms across this existing read (including
        // frames), inside its original absolute and frame budgets. Unresolved
        // controls still enter the existing unnamed-control limitation.
        if (svgNameReadCount >= 8 || svgNameWorkMs >= 2) return undefined;
        svgNameReadCount++;
        const started = performance.now();
        try { return isVisible(text) ? text.textContent ?? undefined : undefined; }
        finally { svgNameWorkMs += performance.now() - started; }
      }
      function collect(root: ParentNode, output: RawCandidate[]): void {
        if (seenRoots.has(root)) return;
        if (output.length >= maxCandidates) { candidateEnumerationTruncated = true; return; }
        seenRoots.add(root);
        const allElements = [
          ...root.querySelectorAll("a[href], button, [role='button'], [role='link'], [aria-label], [title]"),
        ];
        const remaining = maxCandidates - output.length;
        let elements = allElements;
        if (allElements.length > remaining) {
          candidateEnumerationTruncated = true;
          // Preserve bounded first/last discovery, but reserve a few slots for
          // registered privacy-choice labels buried in a large middle section.
          // Classification and visible proof still happen below; this only
          // prevents the sampling cap from dropping those candidates outright.
          const priorityMatches = allElements.filter((element) => {
            if (!element.matches("a[href], button, [role='button'], [role='link']")) return false;
            const label = normalizeText([
              element.textContent?.slice(0, 250),
              element.getAttribute("aria-label"),
              element.getAttribute("title"),
              element.querySelector("img[alt]")?.getAttribute("alt"),
            ].filter(Boolean).join(" ")).normalize("NFKC").toLowerCase();
            return priorityPhrases.some((phrase) => label.includes(phrase));
          });
          const isRectVisible = (element: Element) => [...element.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0);
          const footerPolicyLink = allElements.find(element => element.matches("a[href]") &&
            domLocationForElement(element) === "footer" && isRectVisible(element) &&
            privacyPolicyLabels.includes(normalizeText(
              element.getAttribute("aria-label") || element.textContent || element.getAttribute("title"),
            ).normalize("NFKC").toLowerCase()));
          const priority = [
            ...(footerPolicyLink ? [footerPolicyLink] : []),
            ...priorityMatches.filter(isRectVisible),
            ...priorityMatches.filter((element) => !isRectVisible(element)),
          ].slice(0, Math.min(40, remaining));
          const selected = new Set(priority);
          const headCount = Math.ceil((remaining - priority.length) / 2);
          const tailCount = remaining - priority.length - headCount;
          for (const element of allElements.slice(0, headCount)) selected.add(element);
          if (tailCount > 0) {
            for (const element of allElements.slice(-tailCount)) selected.add(element);
          }
          if (selected.size < remaining) {
            for (const element of allElements) {
              selected.add(element);
              if (selected.size >= remaining) break;
            }
          }
          elements = [...selected].slice(0, remaining);
        }
        for (const element of elements) {
          if (output.length >= maxCandidates) break;
          const cmpContext = cmpContextFor(element);
          const href = hrefFromElement(element);
          const directAnchor = element.matches("a[href]") && Boolean(element.getAttribute("href")?.trim());
          // A named navigation/container is not its descendant privacy link.
          // Retain the child in this same bounded read, with its own locator.
          if (!href && !element.matches("button, [role='button'], [role='link']") &&
              element.querySelector("a[href], button, [role='button'], [role='link']")) continue;
          const labelledBy = element.getAttribute("aria-labelledby")?.trim().split(/\s+/).slice(0, 4)
            .map((id) => (element.getRootNode() as Document | ShadowRoot).getElementById(id)?.textContent ?? "")
            .join(" ");
          const names = [
            ["aria_label", element.getAttribute("aria-label")],
            ["aria_labelledby", labelledBy],
            ["text", renderedNameText(element)],
            ["image_alt", [...element.querySelectorAll("img[alt]")].map((img) => img.getAttribute("alt")).join(" ")],
            ["svg_title", element.querySelector("svg title")?.textContent],
            ["title", element.getAttribute("title")],
          ] as const;
          const named = names.find(([, value]) => value?.trim());
          const accessibleName = normalizeText(named?.[1]).slice(0, 220);
          const interactive = element.matches("a[href],button,[role='button'],[role='link']");
          // A named privacy-choice button needs the same retained visibility
          // proof as a link before WC01 can treat it as an observed control.
          const namedActionableControl = interactive && Boolean(accessibleName) &&
            !element.matches(":disabled, [aria-disabled='true']") &&
            !(element.matches("button") && element.closest("form"));
          const visibility = directAnchor || namedActionableControl || (interactive && !accessibleName) ? isVisible(element) : true;
          if (!accessibleName && interactive) {
            if (visibility) { unnamedControlCount++; diagnostics.unnamed(element, names, "main"); }
            else hiddenUnnamedControlCount++;
          }
          const linkVisibility: "visible" | "hidden" = visibility ? "visible" : "hidden";
          const text = normalizeText([
            element.textContent,
            element.getAttribute("aria-label"),
            element.getAttribute("title"),
            element.getAttribute("data-testid"),
            href,
          ].filter(Boolean).join(" "));
          // Referenced labels and image/SVG names may be the only text on an
          // actionable control. Do not count it as named and then drop it from
          // the candidate inventory used to decide whether a choice was seen.
          if (!text && !href && !accessibleName) continue;
          output.push({
            href,
            cmpProvider: cmpContext.provider,
            cmpVendor: cmpContext.vendor,
            text: (text || accessibleName).slice(0, 220),
            ...(directAnchor || namedActionableControl ? {
              accessibleName,
              accessibleNameSource: named?.[0] ?? "none",
              linkVisibility,
              linkSourcePageUrl: document.URL,
            } : {}),
            selector: selectorFor(element),
            domLocation: domLocationForElement(element),
            clickable: element.matches("button, a, [role='button'], [role='link']"),
          });
          const shadowRoot = (element as HTMLElement).shadowRoot;
          if (shadowRoot && output.length < maxCandidates) collect(shadowRoot, output);
        }
      }

      const output: RawCandidate[] = [];
      // Registered CMP shadow hosts need not be links/buttons themselves.
      // Visit their existing open roots first so the page-wide cap cannot hide them.
      for (const cmp of cmpScopes) {
        for (const selector of cmp.selectors) {
          for (const host of Array.from(document.querySelectorAll(selector)).slice(0, 4)) {
            if (host.shadowRoot) collect(host.shadowRoot, output);
          }
        }
      }
      collect(document, output);
      // Inspect coverage in the same DOM read; never treat swallowed read failures
      // or sampled candidates as a completed negative search.
      let uninspectedShadowRootCount = 0;
      let uninspectedFrameCount = 0;
      let frameCount = 0;
      let inspectedSameOriginFrameCount = 0;
      let hiddenUninspectedFrameCount = 0;
      let inaccessibleFrameCount = 0;
      let unreadyFrameCount = 0;
      let unprojectableFrameCount = 0;
      let frameBudgetLimitedCount = 0;
      let namedFrameChoiceCandidateCount = 0;
      let frameInspectionWorkMs = 0;
      const frameProofs: string[] = [];
      let frameInspectionStartedAt = -1;
      // Same-origin frames are read inside this existing page.evaluate. No new
      // navigation, browser session, protocol round trip, or wait is introduced.
      const inspectFrame = (element: Element): void => {
        const frameWorkStartedAt = performance.now();
        try {
          if (frameInspectionStartedAt < 0) frameInspectionStartedAt = performance.now();
          frameCount++;
          diagnostics.frame(element, frameCount - 1, frameInspectionStartedAt + 20);
          if (!isVisible(element)) { hiddenUninspectedFrameCount++; uninspectedFrameCount++; frameProofs.push("uninspected"); return; }
          if (frameCount > 4 || performance.now() - frameInspectionStartedAt > 20) {
            frameBudgetLimitedCount++; uninspectedFrameCount++; frameProofs.push("uninspected"); return;
          }
          let frameDocument: Document | null = null;
          try { frameDocument = (element as HTMLIFrameElement).contentDocument; } catch { /* Cross-origin frame. */ }
          if (!frameDocument || !frameDocument.defaultView) {
            inaccessibleFrameCount++; uninspectedFrameCount++; frameProofs.push("uninspected"); return;
          }
          const declaredSource = element.getAttribute("src");
          if (frameDocument.readyState !== "complete" || !frameDocument.body ||
              (declaredSource && !/^about:blank(?:#|$)/i.test(declaredSource) &&
                !element.hasAttribute("srcdoc") && frameDocument.URL === "about:blank")) {
            unreadyFrameCount++; uninspectedFrameCount++; frameProofs.push("uninspected"); return;
          }
          let visited = 0;
          let complete = true;
          let hasInteractiveControl = false;
          const visit = (root: ParentNode): void => {
            const walker = frameDocument!.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              if (++visited > 400 || performance.now() - frameInspectionStartedAt > 20) { complete = false; return; }
              const child = node as Element;
              if (child.matches("iframe, frame")) {
                // A nested document needs its own proof; never infer absence from
                // the outer frame's readable DOM.
                frameCount++; frameBudgetLimitedCount++; uninspectedFrameCount++;
              }
              const interactive = child.matches("a[href], button, [role='button'], [role='link']") || Boolean(hrefFromElement(child));
              if (interactive) hasInteractiveControl = true;
              if (child.matches("a[href], button, [role='button'], [role='link'], [aria-label], [title]")) {
                const names = [
                  ["aria_label", child.getAttribute("aria-label")],
                  ["aria_labelledby", child.getAttribute("aria-labelledby")?.trim().split(/\s+/).slice(0, 4)
                    .map(id => child.getRootNode() instanceof Document
                      ? frameDocument!.getElementById(id)?.textContent ?? ""
                      : (child.getRootNode() as ShadowRoot).getElementById(id)?.textContent ?? "").join(" ")],
                  ["text", renderedNameText(child)],
                  ["image_alt", child.querySelector("img[alt]")?.getAttribute("alt")],
                  ["svg_title", child.querySelector("svg title")?.textContent],
                  ["title", child.getAttribute("title")],
                ] as const;
                const label = normalizeText(names.map(([,value])=>value).filter(Boolean).join(" ")).normalize("NFKC").toLowerCase();
                if (!label && interactive && isVisible(child)) { unnamedControlCount++; diagnostics.unnamed(child, names, "frame", frameInspectionStartedAt + 20); }
                else if (!label && interactive) hiddenUnnamedControlCount++;
                else if (priorityPhrases.some(phrase => label.includes(phrase))) namedFrameChoiceCandidateCount++;
              }
              if (child.shadowRoot) {
                // Open shadow content is seen here, but frame-owned controls do
                // not yet have retained positive projection provenance.
                hasInteractiveControl = true;
                visit(child.shadowRoot);
                if (!complete) return;
              }
            }
          };
          visit(frameDocument);
          if (complete && !hasInteractiveControl && (element as HTMLIFrameElement).contentDocument === frameDocument &&
              frameDocument.readyState === "complete") {
            inspectedSameOriginFrameCount++;
            frameProofs.push(`${frameDocument.URL}|${frameDocument.defaultView!.performance.timeOrigin}`);
          } else {
            if (complete && hasInteractiveControl) unprojectableFrameCount++;
            else frameBudgetLimitedCount++;
            uninspectedFrameCount++; frameProofs.push("uninspected");
          }
        } finally { frameInspectionWorkMs += performance.now() - frameWorkStartedAt; }
      };
      let inspectedElementCount = 0;
      let coverageTraversalTruncated = false;
      const inspectCoverage = (root: ParentNode): void => {
        for (const element of root.querySelectorAll("*")) {
          if (coverageTraversalTruncated) return;
          if (++inspectedElementCount > 20_000) { candidateEnumerationTruncated = true; coverageTraversalTruncated = true; return; }
          if (element.matches("iframe, frame")) inspectFrame(element);
          if (element.shadowRoot) {
            // Open roots can be inspected in this same bounded DOM read. The
            // old search only entered roots on named link/button hosts.
            if (!seenRoots.has(element.shadowRoot)) collect(element.shadowRoot, output);
            if (!seenRoots.has(element.shadowRoot)) uninspectedShadowRootCount++;
            inspectCoverage(element.shadowRoot);
          }
        }
      };
      inspectCoverage(document);
      return { candidates: output, documentUrl: document.URL, timeOrigin: performance.timeOrigin,
        diagnostic: diagnostics.result(),
        language: document.documentElement.lang, unnamedControlCount, hiddenUnnamedControlCount,
        documentReady: document.readyState === "complete" && Boolean(document.body),
        documentReadyState: document.readyState,
        bodyPresent: Boolean(document.body),
        candidateEnumerationTruncated, uninspectedShadowRootCount, uninspectedFrameCount,
        frameCount, inspectedSameOriginFrameCount, hiddenUninspectedFrameCount,
        inaccessibleFrameCount, unreadyFrameCount, unprojectableFrameCount, frameBudgetLimitedCount,
        namedFrameChoiceCandidateCount, frameInspectionWorkMs: Math.ceil(frameInspectionWorkMs), frameProofs };
    };
    // tsx/esbuild can emit a module-scoped function-name helper. Bind it only
    // within this serialized read, without installing anything on the target.
    const discoveryArgs = JSON.stringify({
      maxCandidates: MAX_RENDERED_POLICY_DISCOVERY_ELEMENTS,
      cmpScopes: CMP_POLICY_SCOPES,
      vendorPattern: CMP_VENDOR_SCOPE_PATTERN.source,
      priorityPhrases: PRIVACY_SURFACE_PHRASE_REGISTRY
        .filter((phrase) => ["do_not_sell_or_share", "your_privacy_choices"].includes(phrase.surfaceType) && ["direct", "equivalent"].includes(phrase.strength))
        .map((phrase) => phrase.phrase.normalize("NFKC").toLowerCase()),
      privacyPolicyLabels: PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap(entry => entry.privacyPolicyLabels)
        .map(label => normalizeWhitespace(label).normalize("NFKC").toLowerCase()),
    });
    frameCheckpointHandle = await page.evaluateHandle(
      `(() => { const __name = (fn) => fn;
        const proof = (${createPrivacyFrameContinuityProof.toString()})();
        const data = (${collectPolicyCandidates.toString()})(${discoveryArgs}, (${createPrivacyChoiceDomDiagnostics.toString()})(proof, "first"));
        return { data, proof };
      })()`,
    ).catch(() => undefined);
    // This is the single additional serialization read. It copies only data,
    // never DOM references, and finishes before the second checkpoint starts.
    if (checkpointAborted || input.signal?.aborted || progress?.closed) {
      releaseFrameCheckpoint();
      throw new Error("Policy checkpoint capture is terminal");
    }
    const domInspection = frameCheckpointHandle ? await page.evaluate(
      (held: { data: ReturnType<typeof collectPolicyCandidates> }) => held.data, frameCheckpointHandle,
    ).catch(() => undefined) : undefined;
    let auxiliaryReadsComplete = true;

    const readPolicyRegion = (maxChars: number, diagnostics: ReturnType<typeof createPrivacyChoiceDomDiagnostics>) => {
      const regionHtml = [
        document.head?.outerHTML ?? "",
        ...Array.from(document.querySelectorAll("header, nav, footer"), (element) => element.outerHTML),
      ].join("\n");
      const frameProofStartedAt = performance.now();
      const frameProofs = Array.from(document.querySelectorAll("iframe, frame"), (element, index) => {
        diagnostics.frame(element, index, frameProofStartedAt + 20);
        if (index >= 4 || performance.now() - frameProofStartedAt > 20) return "uninspected";
        try {
          const frameDocument = (element as HTMLIFrameElement).contentDocument;
          if (frameDocument?.readyState !== "complete" || !frameDocument.defaultView || !frameDocument.body) return "uninspected";
          const frameStyle = getComputedStyle(element);
          if (frameStyle.display === "none" || frameStyle.visibility === "hidden" ||
              !Array.from(element.getClientRects()).some(rect => rect.width > 0 && rect.height > 0)) return "uninspected";
          const walker = frameDocument.createTreeWalker(frameDocument, NodeFilter.SHOW_ELEMENT);
          let visited = 0;
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (++visited > 400 || performance.now() - frameProofStartedAt > 20) return "uninspected";
            const child = node as Element;
            if (child.shadowRoot || child.matches("iframe, frame, a[href], button, [role='button'], [role='link'], [data-href], [data-url], [data-link], [onclick]")) return "uninspected";
          }
          return `${frameDocument.URL}|${frameDocument.defaultView.performance.timeOrigin}`;
        } catch { return "uninspected"; }
      });
      const frameProofWorkMs = Math.ceil(performance.now() - frameProofStartedAt);
      if (regionHtml.length <= maxChars) return { html: regionHtml, frameProofs, frameProofWorkMs, diagnostic: diagnostics.result() };
      const headChars = Math.floor(maxChars * 0.5);
      return { html: `${regionHtml.slice(0, headChars)}\n${regionHtml.slice(-(maxChars - headChars))}`, frameProofs, frameProofWorkMs, diagnostic: diagnostics.result() };
    };
    // Freeze first-checkpoint facts with the existing incomplete-inspection
    // rules. A failed/timed-out second read cannot turn them into absence.
    // The two checkpoints classify the same retained DOM candidates. Reuse
    // that deterministic work only while the exact page identity is unchanged;
    // second-checkpoint HTML and frame proof are still read and checked anew.
    let projectedDomCandidates: { documentUrl: string; candidates: PolicySurfaceCandidate[] } | undefined;
    const firstCheckpoint = projectCheckpoint(undefined);
    retainCheckpoint(firstCheckpoint);
    if (checkpointAborted || input.signal?.aborted || progress?.closed) {
      releaseFrameCheckpoint();
      throw new Error("Policy checkpoint capture is terminal");
    }
    const frameCheckpointRead = new Function("held",
      `const __name = (fn) => fn; return (${readPolicyRegion.toString()})(${MAX_RENDERED_POLICY_DISCOVERY_HTML_CHARS}, (${createPrivacyChoiceDomDiagnostics.toString()})(held?.proof, "second"));`,
    ) as (held: unknown) => ReturnType<typeof readPolicyRegion>;
    const renderedPolicyRegion = domInspection && frameCheckpointHandle
      ? await page.evaluate(frameCheckpointRead, frameCheckpointHandle)
        .catch(() => { auxiliaryReadsComplete = false; return undefined; })
      : undefined;
    releaseFrameCheckpoint();
    const { candidates, choiceInspection, inventoryComplete } = renderedPolicyRegion
      ? projectCheckpoint(renderedPolicyRegion) : firstCheckpoint;

    function projectCheckpoint(renderedPolicyRegion: ReturnType<typeof readPolicyRegion> | undefined) {
      const rawCandidates = domInspection?.candidates ?? [];
      const renderedPolicyRegionHtml = renderedPolicyRegion?.html ?? "";
      nextStage("candidate classification");
      const renderedHtmlCandidates = renderedPolicyRegionHtml
        ? extractCandidates(
          renderedBaseUrl,
          renderedPolicyRegionHtml,
          htmlToVisibleText(renderedPolicyRegionHtml),
        )
        : [];
      // If rendered inspection fails, retain only the independently parsed HTML
      // candidates; an unscoped DOM retry could turn vendor links into publisher links.
      const retainedRawCandidates = [
        ...rawCandidates,
      ];
      const visibleTextLower = visibleText.toLowerCase();

      const checkpointDocumentUrl = page.url();
      const domCandidates = projectedDomCandidates?.documentUrl === checkpointDocumentUrl
        ? projectedDomCandidates.candidates
        : retainedRawCandidates.flatMap((candidate, index): PolicySurfaceCandidate[] => {
        if ("cmpVendor" in candidate && candidate.cmpVendor) return [];
        const normalizedUrl = candidate.href ? normalizeUrl(candidate.href, renderedBaseUrl) : renderedBaseUrl;
        const candidateLinkText = candidate.accessibleName || candidate.text;
        const surroundingTextExcerpt = surroundingText(visibleText, candidateLinkText, visibleTextLower);
        const deterministic = classifySurface({
          linkText: candidateLinkText,
          url: normalizedUrl,
          surroundingText: surroundingTextExcerpt,
        });
        if (deterministic.surfaceType === "unknown" || deterministic.score <= 0.2 || !normalizedUrl) {
          return [];
        }
        if (isExternalUrlOnlyPolicyCandidate(
          renderedBaseUrl,
          normalizedUrl,
          candidate.text,
          deterministic.surfaceType,
        )) {
          return [];
        }
        if ("cmpProvider" in candidate && candidate.cmpProvider && isCmpProviderPolicy(normalizedUrl, renderedBaseUrl)) return [];
        if (isExternalPoweredByAttributionLink(renderedBaseUrl, normalizedUrl, candidate.text)) {
          return [];
        }
        const fetchable = Boolean(candidate.href) && isFetchablePolicyCandidateForPolicySurface({
          baseUrl: renderedBaseUrl,
          href: candidate.href ?? "",
          normalizedUrl,
          surfaceType: deterministic.surfaceType,
          matchStrength: deterministic.matchStrength,
          linkText: candidate.text,
        });
        if (!fetchable && !["california_notice", "notice_at_collection"].includes(deterministic.surfaceType) && !isPreferenceControlSurface(deterministic.surfaceType, candidate.text)) {
          return [];
        }
        const observationOnly = !fetchable || isObservationOnlyPreferenceControl(deterministic.surfaceType, candidate.text);
        return [{
          candidateId: `policy_rendered_candidate_${index}`,
          cmpDiscovery: "cmpProvider" in candidate && candidate.cmpProvider
            ? [cmpPolicyProvenance("cmp_dom", candidate.cmpProvider, renderedBaseUrl, candidate.selector ?? "a")]
            : undefined,
          url: candidate.href ?? renderedBaseUrl,
          normalizedUrl,
          linkText: candidateLinkText || normalizedUrl,
          ...(candidate.linkSourcePageUrl === renderedBaseUrl && page.url() === renderedBaseUrl ? {
            linkVisibility: candidate.linkVisibility,
            accessibleNameSource: candidate.accessibleNameSource,
            // This is typed document identity, not a display URL. Removing a
            // query/fragment breaks exact positive-control provenance joins.
            linkSourcePageUrl: exactPolicySourceUrl(candidate.linkSourcePageUrl),
          } : {}),
          selector: candidate.selector,
          renderedSourcePageUrl: renderedBaseUrl,
          surroundingTextExcerpt,
          domLocation: candidate.domLocation,
          sameOrigin: sameOrigin(renderedBaseUrl, normalizedUrl),
          fetchable,
          clickable: candidate.clickable,
          mayLeadToConsentControls: isPreferenceControlSurface(deterministic.surfaceType, candidate.text),
          observationOnly,
          deterministicSurfaceType: deterministic.surfaceType,
          deterministicScore: deterministic.score,
          deterministicKeywordMatches: deterministic.keywords,
          ...classifierCandidateFields(deterministic),
          discoveryMethod: candidate.domLocation === "footer"
            ? "footer_link"
            : candidate.domLocation === "header" || candidate.domLocation === "nav"
              ? "header_link"
            : "page_text_link",
        }];
        });
      projectedDomCandidates = { documentUrl: checkpointDocumentUrl, candidates: domCandidates };
      const candidates = dedupeCandidates([...renderedHtmlCandidates, ...domCandidates]);
      const frameProofsMatch = Boolean(domInspection && renderedPolicyRegion &&
        JSON.stringify(domInspection.frameProofs) === JSON.stringify(renderedPolicyRegion.frameProofs));
      const namedTopLevelChoiceCandidateCount = candidates.filter(candidate =>
        ["do_not_sell_or_share", "your_privacy_choices"].includes(candidate.deterministicSurfaceType)).length;
      const choiceCandidateEnumerationTruncated = Boolean(domInspection?.candidateEnumerationTruncated ||
        namedTopLevelChoiceCandidateCount + (domInspection?.namedFrameChoiceCandidateCount ?? 0) > 1000);
      // Named-control inventory needs a parsed, bound DOM. Unrelated pending
      // images must not veto a completed inventory, nor may optional CMP config
      // reads establish its completeness. Keep policy negative-search unchanged.
      const inventoryComplete = domInspection?.bodyPresent && domInspection.documentReadyState !== "loading" && frameProofsMatch &&
        !choiceCandidateEnumerationTruncated &&
        domInspection.uninspectedFrameCount === 0 && domInspection.uninspectedShadowRootCount === 0 &&
        domInspection.documentUrl === renderedBaseUrl && page.url() === renderedBaseUrl &&
        textInspection?.documentUrl === domInspection.documentUrl && textInspection.timeOrigin === domInspection.timeOrigin &&
        assessPolicyHomepageAccess({ ok: navigationResponse?.ok() ?? false,
          status: navigationResponse?.status(), text: visibleText }) === "representative_page";
      const supportedDocumentLanguage = Boolean(domInspection?.language && PRIVACY_EVIDENCE_LOCALE_REGISTRY.some(entry => entry.locale === domInspection.language.toLowerCase().split("-")[0]));
      const documentStable = Boolean(domInspection && frameProofsMatch && domInspection.documentUrl === renderedBaseUrl && page.url() === renderedBaseUrl &&
        textInspection?.documentUrl === domInspection.documentUrl && textInspection.timeOrigin === domInspection.timeOrigin);
      const representativeDocument = assessPolicyHomepageAccess({ok: navigationResponse?.ok() ?? false, status: navigationResponse?.status(), text: visibleText}) === "representative_page";
      const limitationKeys: Array<"document_loading"|"inventory_unavailable"|"document_not_representative"|"document_binding_unverified"|
        "candidate_inventory_truncated"|"unnamed_controls"|"frame_inventory_incomplete"|"shadow_inventory_incomplete"|"unsupported_language"> = [];
      if (!domInspection?.bodyPresent) limitationKeys.push("inventory_unavailable");
      if (domInspection?.documentReadyState === "loading") limitationKeys.push("document_loading");
      if (!representativeDocument) limitationKeys.push("document_not_representative");
      if (!documentStable) limitationKeys.push("document_binding_unverified");
      if (choiceCandidateEnumerationTruncated) limitationKeys.push("candidate_inventory_truncated");
      if (domInspection?.unnamedControlCount) limitationKeys.push("unnamed_controls");
      if (domInspection?.uninspectedFrameCount) limitationKeys.push("frame_inventory_incomplete");
      if (domInspection?.uninspectedShadowRootCount) limitationKeys.push("shadow_inventory_incomplete");
      if (!supportedDocumentLanguage) limitationKeys.push("unsupported_language");
      // Reuse the current rendered DOM read. These are positive routes only;
      // neither an empty list nor a visible link verifies a usable request flow.
      const rightsMethods = rawCandidates.flatMap(candidate => {
        if (candidate.cmpVendor || candidate.linkVisibility !== "visible" || !candidate.accessibleName ||
            !candidate.accessibleNameSource || candidate.accessibleNameSource === "none" ||
            candidate.linkSourcePageUrl !== renderedBaseUrl || !candidate.href ||
            !classifyCaliforniaRightsMethod(candidate.accessibleName)) return [];
        const destination = normalizeUrl(candidate.href, renderedBaseUrl);
        if (!destination) return [];
        try {
          const parsed = new URL(destination);
          if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) return [];
          parsed.search = ""; parsed.hash = "";
          return [{ label: candidate.accessibleName.slice(0, 200), destinationUrl: parsed.toString(),
            accessibleNameSource: candidate.accessibleNameSource }];
        } catch { return []; }
      }).filter((row, index, rows) => rows.findIndex(other => other.destinationUrl === row.destinationUrl && other.label === row.label) === index).slice(0, 12);
      const inspectionSourceHash = createHash("sha256").update(JSON.stringify({domInspection, textInspection, frameDiagnostics: renderedPolicyRegion?.diagnostic})).digest("hex");
      const diagnostics = buildPrivacyChoiceDiagnostics(domInspection?.diagnostic, renderedPolicyRegion?.diagnostic, inspectionSourceHash);
      const capturedChoiceInspection = domInspection ? privacyChoiceInspectionSchema.safeParse({
        contractVersion: new URL(renderedBaseUrl).search || new URL(renderedBaseUrl).hash
          ? "certscore.privacy-choice-inspection.v7" : "certscore.privacy-choice-inspection.v5",
        homepageAccessPolicy: "representative_homepage.v1", documentUrl: renderedBaseUrl,
        readinessPolicy: "document_bound_dom_inventory.v1", documentReadyState:domInspection.documentReadyState, limitationKeys,
        capturedAt: new Date().toISOString(), sourceHash: inspectionSourceHash, ...(diagnostics ? {diagnostics} : {}),
        scope: "rendered_named_links_and_buttons",
        coverage: inventoryComplete && limitationKeys.length === 0 ? "complete" : "limited",
        namedChoiceCandidateCount: Math.min(1000, namedTopLevelChoiceCandidateCount + domInspection.namedFrameChoiceCandidateCount),
        unnamedControlCount: domInspection.unnamedControlCount, hiddenUnnamedControlCount: domInspection.hiddenUnnamedControlCount,
        candidateEnumerationTruncated: choiceCandidateEnumerationTruncated,
        uninspectedFrameCount: domInspection.uninspectedFrameCount, uninspectedShadowRootCount: domInspection.uninspectedShadowRootCount,
        frameCount: domInspection.frameCount, inspectedSameOriginFrameCount: domInspection.inspectedSameOriginFrameCount,
        hiddenUninspectedFrameCount: domInspection.hiddenUninspectedFrameCount,
        inaccessibleFrameCount: domInspection.inaccessibleFrameCount, unreadyFrameCount: domInspection.unreadyFrameCount,
        unprojectableFrameCount: domInspection.unprojectableFrameCount,
        frameBudgetLimitedCount: domInspection.frameBudgetLimitedCount,
        namedFrameChoiceCandidateCount: Math.min(1000, domInspection.namedFrameChoiceCandidateCount),
        frameInspectionWorkMs: domInspection.frameInspectionWorkMs, frameProofWorkMs: renderedPolicyRegion?.frameProofWorkMs ?? 0,
        supportedDocumentLanguage, representativeDocument, documentStable,
        rightsMethods,
      }) : null;
      // Apply the approved new scope only while materializing this fresh visit.
      // Historical v5 inspection packets are never upgraded by report projection.
      const selfHidden = capturedChoiceInspection?.success
        ? materializeSelfHiddenFrameInspection(capturedChoiceInspection.data) : undefined;
      const choiceInspection = selfHidden ? privacyChoiceInspectionSchema.safeParse(selfHidden) : capturedChoiceInspection;
      return { candidates, choiceInspection, inventoryComplete };
    }
    function retainCheckpoint(checkpoint: ReturnType<typeof projectCheckpoint>) {
      if (progress && !progress.closed && !input.signal?.aborted) {
        progress.candidates = dedupeCandidates([...checkpoint.candidates, ...progress.candidates]);
        if (checkpoint.choiceInspection?.success) progress.privacyChoiceInspection = structuredClone(checkpoint.choiceInspection.data);
      }
    }
    retainCheckpoint({candidates, choiceInspection, inventoryComplete});
    if (checkpointAborted || input.signal?.aborted || progress?.closed) {
      throw new Error("Policy checkpoint capture is terminal");
    }
    // Explicit local passive diagnostic entry only: stop before optional SDK
    // reads. Ordinary policy discovery and all absence decisions are unchanged.
    if (diagnosticOnly) return { candidates: [], deadlineReached: false,
      privacyChoiceInspection: choiceInspection?.success ? choiceInspection.data : undefined };
    nextStage("optional CMP policy reference");
    const didomiPublisherUrl = await page.evaluate(readDidomiPublisherPolicy, undefined).catch(() => { auxiliaryReadsComplete = false; return undefined; });
    const inspectionComplete = auxiliaryReadsComplete && domInspection?.documentReady && inventoryComplete;
    // Discovery has frozen its observations. Keep this exact, still-live page
    // for the serialized policy recovery instead of reopening and re-priming
    // the homepage inside its four-second allowance. This does not assert a
    // complete inventory; recovery independently verifies the policy document.
    // The runtime owns cleanup.
    if (!input.signal?.aborted && !progress?.closed && domInspection?.bodyPresent &&
        domInspection.documentUrl === renderedBaseUrl && page.url() === renderedBaseUrl) {
      retainedForPolicyRecovery = browserRuntime.retainDiscoveryPage?.(page) === true;
    }
    return { candidates: dedupeCandidates([
        ...cmpConfigCandidates(didomiPolicyReference(didomiPublisherUrl, renderedBaseUrl), renderedBaseUrl),
        ...candidates, ...(progress?.candidates ?? []),
      ]), deadlineReached: false,
      ...(choiceInspection?.success ? { privacyChoiceInspection: choiceInspection.data } : {}),
      ...(inspectionComplete ? { inspection: { documentUrl: renderedBaseUrl,
        sourceHash: createHash("sha256").update(JSON.stringify({ domInspection, textInspection })).digest("hex") } } : {}) };
  } catch {
    return { candidates: progress?.candidates ?? [], privacyChoiceInspection: progress?.privacyChoiceInspection, deadlineReached: false };
  } finally {
    if (progress) progress.cancelCapture = undefined;
    input.signal?.removeEventListener("abort", abortCheckpoint);
    releaseFrameCheckpoint();
    nextStage("cleanup");
    releaseAbortContext?.();
    if (!retainedForPolicyRecovery) await context?.close().catch(() => undefined);
    nextStage("done");
  }
}

function bindAbortSignalToBrowserContext(
  context: { close(): Promise<void> },
  signal: AbortSignal | undefined,
): () => void {
  if (!signal) return () => undefined;
  const closeContext = () => {
    void context.close().catch(() => undefined);
  };
  if (signal.aborted) closeContext();
  else signal.addEventListener("abort", closeContext, { once: true });
  return () => signal.removeEventListener("abort", closeContext);
}

interface RenderedPolicyDiscoveryProgress {
  cancelCapture?: () => void;
  stage: string;
  startedAtMs: number;
  candidates: PolicySurfaceCandidate[];
  privacyChoiceInspection?: PrivacyChoiceInspection;
  closed: boolean;
}

interface RenderedPolicyDiscoveryResult {
  privacyChoiceInspection?: PrivacyChoiceInspection;
  inspection?: { documentUrl: string; sourceHash: string };
  candidates: PolicySurfaceCandidate[];
  deadlineReached: boolean;
}

/** Local diagnostic reuse of the existing bounded rendered visit. No policy
 * retrieval, model assist, optional CMP SDK read or retry is dispatched here.
 * The caller owns target authorization, one-shot claims and browser teardown. */
export async function capturePassivePrivacyChoiceDiagnostic(input: PolicySurfaceScannerInput): Promise<RenderedPolicyDiscoveryResult> {
  const started = Date.now();
  const budget = Math.min(POLICY_FAST_RENDERED_DISCOVERY_TIMEOUT_MS, input.internalBudgetMs,
    (input.absoluteDeadlineAtMs ?? started + POLICY_FAST_RENDERED_DISCOVERY_TIMEOUT_MS) - started);
  if (budget <= 0 || input.signal?.aborted) return { candidates: [], deadlineReached: true };
  const runtime = createPolicyBrowserRuntime(input.browser);
  try {
    return await extractRenderedCandidatesBeforeSoftDeadline({ ...input, discoveryMode: "fast",
      enableNanoPolicyAssist: false, internalBudgetMs: budget, absoluteDeadlineAtMs: started + budget },
      started, runtime, undefined, true);
  } finally { if (!input.browser) await boundedCleanup(runtime.close()); }
}

async function extractRenderedCandidatesBeforeSoftDeadline(
  input: PolicySurfaceScannerInput,
  moduleStartedAtMs: number,
  browserRuntime: PolicyBrowserRuntime,
  timingBreakdown?: ScanModuleRun["timingBreakdown"],
  diagnosticOnly = false,
): Promise<RenderedPolicyDiscoveryResult> {
  // Freeze operational subtimings at the same terminal barrier. A browser
  // command finishing after the soft deadline must not mutate the returned run.
  const renderedTimings: NonNullable<ScanModuleRun["timingBreakdown"]> = [];
  const progress: RenderedPolicyDiscoveryProgress = { stage: "browser launch", startedAtMs: Date.now(), candidates: [], closed: false };
  const discoveryPromise = extractRenderedCandidates(input, moduleStartedAtMs, browserRuntime, renderedTimings, progress, diagnosticOnly);
  void discoveryPromise.catch(() => undefined);
  const remainingBudgetMs = Math.max(1, input.internalBudgetMs - (Date.now() - moduleStartedAtMs));
  const deadlineMs = input.discoveryMode === "fast"
    ? Math.min(POLICY_FAST_RENDERED_DISCOVERY_TIMEOUT_MS, remainingBudgetMs)
    : remainingBudgetMs;
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
  let deadlineReached = false;
  const deadlinePromise = new Promise<RenderedPolicyDiscoveryResult>((resolve) => {
    deadlineTimer = setTimeout(() => {
      deadlineReached = true;
      progress.closed = true;
      progress.cancelCapture?.();
      const retained = structuredClone({ candidates: progress.candidates,
        privacyChoiceInspection: progress.privacyChoiceInspection, deadlineReached: true });
      // Only discovery has timed out. Its context cancellation above preserves
      // the shared browser for already-budgeted policy recovery. Closing the
      // runtime here makes later recovery reuse a closed browser; the module's
      // absolute deadline, parent abort and final cleanup still own that close.
      resolve(retained);
    }, deadlineMs);
  });

  try {
    return await Promise.race([
      discoveryPromise,
      deadlinePromise,
    ]);
  } finally {
    progress.closed = true;
    if (deadlineTimer) clearTimeout(deadlineTimer);
    timingBreakdown?.push(...renderedTimings);
    if (deadlineReached) timingBreakdown?.push({ label: `rendered discovery: ${progress.stage}`,
      durationMs: Date.now() - progress.startedAtMs,
      detail: "Substage still pending at the existing rendered-discovery deadline; included in its wall time." });
  }
}

async function waitForRenderedPolicySurfaceCandidate(
  page: Page,
  input: PolicySurfaceScannerInput,
  moduleStartedAtMs: number,
): Promise<void> {
  const timeoutMs = Math.min(
    input.discoveryMode === "fast" ? 1_200 : 4_500,
    Math.max(250, remainingMs(input, moduleStartedAtMs) - 1_000),
  );
  if (timeoutMs < 250) {
    return;
  }

  const canonicalSurfaceTerms = uniqueStrings(PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap((entry) => [
    ...entry.privacyPolicyLabels,
    ...entry.cookiePolicyLabels,
    ...entry.cookieSettingsLabels,
    ...(entry.combinedPrivacyCookieLabels ?? []),
    ...(entry.policyIndexLabels ?? []),
  ])).map((term) => term.normalize("NFKC").toLowerCase());
  const canonicalPathTerms = uniqueStrings(PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap((entry) => [
    ...entry.privacyPolicyPathSlugs,
    ...entry.cookiePolicyPathSlugs,
  ])).map((term) => term.normalize("NFKC").toLowerCase());

  await page.waitForFunction(({ surfaceTerms, pathTerms, cmpScopes }: {
    surfaceTerms: string[]; pathTerms: string[]; cmpScopes: typeof CMP_POLICY_SCOPES;
  }) => {
    const roots: ParentNode[] = [document];
    for (const cmp of cmpScopes) for (const selector of cmp.selectors) {
      for (const host of Array.from(document.querySelectorAll(selector)).slice(0, 4)) {
        if (host.shadowRoot) roots.push(host.shadowRoot);
      }
    }
    for (const root of roots) {
      const elements = root.querySelectorAll("a[href], button, [role='button'], [role='link'], [aria-label], [title]");
      for (const element of elements) {
        const href = element.getAttribute("href") ??
          element.getAttribute("data-href") ??
          element.getAttribute("data-url") ??
          element.getAttribute("data-link") ??
          "";
        if (!href || href.trim() === "#" || /^javascript:/i.test(href.trim())) {
          continue;
        }
        const text = [
          element.textContent,
          element.getAttribute("aria-label"),
          element.getAttribute("title"),
          href,
        ].filter(Boolean).join(" ").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
        const normalizedHref = href.normalize("NFKC").toLowerCase();
        if (
          surfaceTerms.some((term) => text.includes(term)) ||
          pathTerms.some((term) => normalizedHref.includes(term))
        ) {
          return true;
        }
      }
    }
    return false;
  }, { surfaceTerms: canonicalSurfaceTerms, pathTerms: canonicalPathTerms, cmpScopes: CMP_POLICY_SCOPES }, {
    polling: 250,
    timeout: timeoutMs,
  }).catch(() => undefined);
}

export function commonPathCandidatesFor(
  baseUrl: string,
  startIndex: number,
  localeHints: SupportedPrivacyEvidenceLocale[] = [],
): PolicySurfaceCandidate[] {
  const paths = commonPolicyPathsFor(baseUrl, localeHints);
  const localeHintedPaths = new Set(localeHints.flatMap(privacySurfacePathsForLocale));
  const primaryLocalePrivacyPaths = new Set(localeHints.flatMap((locale) =>
    privacySurfacePathsForLocale(locale).slice(0, 1)
  ));
  const candidates = paths.map((path, offset) => {
    const normalizedUrl = normalizeUrl(path, baseUrl) ?? baseUrl;
    const linkText = commonPolicyPathLabel(path);
    const deterministic = classifyCommonPathSurface(linkText, normalizedUrl);
    const classifierFields = classifierCandidateFields(deterministic);
    return {
      candidateId: `policy_candidate_${startIndex + offset}`,
      url: path,
      normalizedUrl,
      linkText,
      domLocation: "body" as const,
      sameOrigin: true,
      fetchable: true,
      clickable: false,
      mayLeadToConsentControls: deterministic.surfaceType === "your_privacy_choices" || deterministic.surfaceType === "cookie_settings",
      observationOnly: false,
      deterministicSurfaceType: deterministic.surfaceType,
      deterministicScore: deterministic.score - 0.15,
      deterministicKeywordMatches: deterministic.keywords,
      ...classifierFields,
      deterministicClassifierReasonCodes: uniqueStrings([
        ...classifierFields.deterministicClassifierReasonCodes,
        ...(localeHintedPaths.has(path) ? ["common_path_locale_hint"] : []),
        ...(primaryLocalePrivacyPaths.has(path) ? ["common_path_primary_locale_privacy"] : []),
      ]),
      discoveryMethod: "guessed_common_path" as const,
    };
  }).filter((candidate) => candidate.deterministicScore > 0.2);
  return candidates.flatMap((candidate) => {
    if (!candidate.deterministicClassifierReasonCodes.includes("common_path_primary_locale_privacy")) {
      return [candidate];
    }
    const canonicalWwwUrl = canonicalWwwPolicyUrlVariant(candidate.normalizedUrl);
    if (!canonicalWwwUrl) {
      return [candidate];
    }
    return [{
      ...candidate,
      candidateId: `${candidate.candidateId}_canonical_www`,
      url: canonicalWwwUrl,
      normalizedUrl: canonicalWwwUrl,
      deterministicClassifierReasonCodes: uniqueStrings([
        ...candidate.deterministicClassifierReasonCodes,
        "common_path_primary_locale_privacy_canonical_www",
      ]),
    }, candidate];
  });
}

const BROWSER_POLICY_FALLBACK = "exact_runtime_browser_policy_link";

function safeSamePropertyPolicyUrl(target: string, destination: string) {
  if (!URL.canParse(target) || !URL.canParse(destination)) return false;
  const from = new URL(target), to = new URL(destination);
  return to.protocol === "https:" && !to.username && !to.password && !to.search && !to.hash &&
    to.href.length <= 500 && from.port === to.port &&
    from.hostname.replace(/^www\./, "") === to.hostname.replace(/^www\./, "");
}

function isBrowserPolicyFallback(candidate: PolicySurfaceCandidate) {
  return candidate.selectionReasonCodes?.includes(BROWSER_POLICY_FALLBACK) === true;
}

export function selectBrowserPolicyFallback(
  target: string,
  links: BrowserPolicyLink[],
  existing: readonly Pick<PolicySurfaceCandidate, "normalizedUrl" | "discoveryMethod">[] = [],
  attempted: ReadonlyMap<string, unknown> = new Map(),
): PolicySurfaceCandidate | undefined {
  const observed = new Set(existing.filter(link => link.discoveryMethod !== "guessed_common_path")
    .map(link => policyDocumentFetchCacheKey(link.normalizedUrl)));
  const eligible = links.slice(0, 4).filter(link =>
    link.linkVisibility === "visible" &&
    safeSamePropertyPolicyUrl(target, link.pageUrl) &&
    safeSamePropertyPolicyUrl(link.pageUrl, link.href) &&
    sameOrigin(link.pageUrl, link.href) &&
    !isStateSpecificPrivacyPath(link.href) &&
    link.href !== link.pageUrl &&
    !observed.has(policyDocumentFetchCacheKey(link.href)) &&
    !attempted.has(policyDocumentFetchCacheKey(link.href)),
  );
  const candidate = prioritizePolicyCandidateEvaluation(policySurfaceCandidatesFromRetainedRenderedLinks(eligible, false))
    .find(row => ["privacy_policy", "cookie_policy"].includes(row.deterministicSurfaceType) &&
      ["direct", "equivalent"].includes(row.deterministicMatchStrength ?? ""));
  return candidate ? { ...candidate, selectionReasonCodes: [BROWSER_POLICY_FALLBACK] } : undefined;
}

function policySurfaceSeedCandidatesFor(input: PolicySurfaceScannerInput): PolicySurfaceCandidate[] {
  const candidates: PolicySurfaceCandidate[] = [];
  const seen = new Set<string>();
  for (const [index, seed] of (input.policySurfaceSeeds ?? []).slice(0, 12).entries()) {
    if (
      seed.source === "prior_scan_hint" &&
      (!seed.sourceCompletedAt || !isFreshPriorScanAccelerationSource(seed.sourceCompletedAt, input.scanStartedAtMs))
    ) {
      continue;
    }
    const normalizedUrl = seed.verifiedDocument && safeSamePropertyPolicyUrl(input.normalizedUrl, seed.url)
      ? new URL(seed.url).href : normalizeUrl(seed.url, input.normalizedUrl);
    if (!normalizedUrl || seen.has(normalizedUrl)) continue;
    seen.add(normalizedUrl);
    const seededSurface = seededSurfaceType(seed.hintType);
    if (!seededSurface) continue;
    const linkText = seededSurfaceLabel(seededSurface);
    const deterministic = classifySurface({ linkText, url: normalizedUrl });
    const confidence = typeof seed.confidence === "number" && Number.isFinite(seed.confidence)
      ? Math.max(0, Math.min(1, seed.confidence))
      : 0.7;
    candidates.push({
      candidateId: `policy_seed_candidate_${index}`,
      url: normalizedUrl,
      normalizedUrl,
      linkText,
      domLocation: "body",
      sameOrigin: sameOrigin(input.normalizedUrl, normalizedUrl),
      fetchable: true,
      clickable: false,
      mayLeadToConsentControls: ["your_privacy_choices", "consent_preferences"].includes(seededSurface),
      observationOnly: false,
      deterministicSurfaceType: seededSurface,
      deterministicScore: Math.max(0.72, deterministic.score, confidence),
      deterministicKeywordMatches: uniqueStrings([
        ...deterministic.keywords,
        `policy_seed:${seed.hintType}`,
      ]),
      ...classifierCandidateFields(deterministic),
      deterministicClassifierReasonCodes: uniqueStrings([
        ...deterministic.classifierReasonCodes,
        "bounded_policy_surface_seed",
        seed.source,
      ]),
      discoveryMethod: seed.source === "prior_scan_hint" ? "sitemap_or_common_path" : "guessed_common_path",
      rankedFromCommonPath: seed.source === "canonical_legal_surface_hint",
      seedSource: seed.source,
      ...(seed.verifiedDocument && seed.source === "prior_scan_hint" && seed.sourceScanId &&
          ["privacy_policy", "cookie_policy"].includes(seededSurface) &&
          safeSamePropertyPolicyUrl(input.normalizedUrl, normalizedUrl) ? { verifiedDocument: true as const } : {}),
    });
  }
  return candidates;
}

function seededSurfaceType(hintType: string): PolicySurfaceObservation["surfaceType"] | undefined {
  switch (hintType) {
    case "privacy_policy":
      return "privacy_policy";
    case "cookie_policy":
      return "cookie_policy";
    case "privacy_choice":
      return "your_privacy_choices";
    case "consent_preferences":
      return "consent_preferences";
    default:
      return undefined;
  }
}

function seededSurfaceLabel(surfaceType: PolicySurfaceObservation["surfaceType"]): string {
  switch (surfaceType) {
    case "privacy_policy":
      return "Privacy policy";
    case "cookie_policy":
      return "Cookie policy";
    case "your_privacy_choices":
      return "Your privacy choices";
    case "consent_preferences":
      return "Consent preferences";
    default:
      return surfaceType.replaceAll("_", " ");
  }
}

function commonPolicyPathsFor(baseUrl: string, localeHints: SupportedPrivacyEvidenceLocale[]): string[] {
  const genericCorePaths = [
    "/privacy",
    "/privacy-policy",
    "/privacy-policy/",
    "/privacypolicy",
    "/privacy-notice",
    "/datenschutz",
  ];
  const genericSecondaryPaths = [
    "/help/privacy",
    "/help/privacy/",
    "/legal/privacy",
    "/legal/privacy/",
    "/legal/privacy-cookie-statement",
    "/legal/privacy-cookie-statement/",
    "/us/en-us/privacy",
    "/us/en-us/privacy.html",
    "/cookie-policy",
    "/cookies-policy",
    "/cookie-notice",
    "/cookies",
    "/privacy/cookies",
    "/privacy/cookie-policy",
    "/privacy-and-cookies",
    "/legal/cookies-and-tracking-technologies",
    "/legal/cookies-and-tracking-technologies/",
    "/cookie-settings",
    "/privacy-choices",
    "/your-privacy-choices",
    "/yourprivacychoices",
    "/privacy/your-privacy-choices",
    "/privacy#your-privacy-choices",
    "/terms",
    "/accessibility",
  ];
  const hintedLocalePaths = uniqueStrings(localeHints.flatMap(privacySurfacePathsForLocale));
  return uniqueStrings([
    ...genericCorePaths,
    ...hintedLocalePaths,
    ...genericSecondaryPaths,
  ]);
}

function commonPolicyPathLabel(path: string): string {
  try {
    const parsed = new URL(path);
    return parsed.pathname.replace(/[-/]/g, " ").trim() || parsed.hostname;
  } catch {
    return path.replace(/[-/]/g, " ").trim();
  }
}

function commonPathLocaleHints(
  baseUrl: string,
  html: string,
  visibleText: string,
): SupportedPrivacyEvidenceLocale[] {
  const hints: SupportedPrivacyEvidenceLocale[] = [];
  const add = (locale: SupportedPrivacyEvidenceLocale) => {
    if (!hints.includes(locale)) {
      hints.push(locale);
    }
  };
  let hostname = "";
  try {
    hostname = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    // Ignore malformed fixture URLs.
  }
  const declaredLocales = new Set(
    [...html.matchAll(/(?:\blang|hreflang|http-equiv=["']content-language["'][^>]*content)=["']?([a-z]{2})(?:[-_][a-z]{2})?/gi)]
      .map((match) => match[1]?.toLowerCase())
      .filter((value): value is string => Boolean(value)),
  );
  const haystack = `${html.slice(0, 20_000)} ${visibleText.slice(0, 20_000)}`.normalize("NFKC").toLowerCase();
  for (const entry of PRIVACY_EVIDENCE_LOCALE_REGISTRY) {
    if (declaredLocales.has(entry.locale)) add(entry.locale);
    if (entry.tldHints.some((tld) => hostname.endsWith(tld))) add(entry.locale);
    const directLocaleSignal = [
      ...entry.privacyPolicyLabels,
      ...entry.cookiePolicyLabels,
      ...entry.cookieSettingsLabels,
    ].some((hint) => haystack.includes(hint.normalize("NFKC").toLowerCase()));
    if (directLocaleSignal) add(entry.locale);
  }
  return hints;
}

export function commonPathLocaleHintsForUnavailableHomepage(
  baseUrl: string,
): SupportedPrivacyEvidenceLocale[] {
  return commonPathLocaleHints(baseUrl, "", "");
}

function classifyCommonPathSurface(path: string, normalizedUrl: string): ReturnType<typeof classifySurface> {
  const linkText = path.replace(/[-/]/g, " ").trim();
  const classified = classifySurface({ linkText, url: normalizedUrl });
  if (
    /privacy|poufnosc|poufność/i.test(path) &&
    !/privacy[-/]?(?:choices|settings|preferences)|yourprivacychoices|cookie/i.test(path)
  ) {
    return {
      ...classified,
      surfaceType: "privacy_policy",
      score: Math.max(classified.score, 0.9),
      keywords: uniqueStrings([...classified.keywords, "common_path_privacy_policy"]),
      matchedConcept: classified.matchedConcept ?? "privacy_policy",
      classifierReasonCodes: uniqueStrings([
        ...classified.classifierReasonCodes,
        "matched_privacy_policy",
        "common_path_privacy_policy",
      ]),
    };
  }
  return classified;
}

export function deterministicFetchFallback(candidates: PolicySurfaceCandidate[]): PolicySurfaceCandidate[] {
  return dedupeCandidates(candidates)
    .filter((candidate) =>
      (candidate.fetchable || candidate.observationOnly) &&
      !isObviousCommercePolicyFalsePositive(candidate) &&
      candidate.deterministicSurfaceType !== "unknown" &&
      candidate.deterministicScore >= 0.5,
    )
    .sort((left, right) =>
      observedPolicyDocumentPriority(left) - observedPolicyDocumentPriority(right) ||
      surfacePriority(left.deterministicSurfaceType) - surfacePriority(right.deterministicSurfaceType) ||
      policyDocumentScopePriority(left) - policyDocumentScopePriority(right) ||
      materialPolicySupplementPriority(left) - materialPolicySupplementPriority(right) ||
      policyCandidateDiscoveryPriority(left) - policyCandidateDiscoveryPriority(right) ||
      policyCandidateProtectionPriority(left) - policyCandidateProtectionPriority(right) ||
      policyCandidateQualityScore(right) - policyCandidateQualityScore(left) ||
      right.deterministicScore - left.deterministicScore ||
      left.normalizedUrl.localeCompare(right.normalizedUrl),
    )
    .slice(0, MAX_COMMON_PATH_CANDIDATES_TO_FETCH);
}

function shouldSpeculateCommonPathNanoRanking(
  linkCandidates: PolicySurfaceCandidate[],
  commonPathCandidates: PolicySurfaceCandidate[],
): boolean {
  return linkCandidates.length > 0 &&
    commonPathCandidates.length > 0 &&
    deterministicFetchFallback(linkCandidates).length === 0;
}

function deterministicCommonPathFetchFallback(candidates: PolicySurfaceCandidate[]): PolicySurfaceCandidate[] {
  return dedupeCommonPathCandidates(candidates)
    .filter((candidate) =>
      candidate.fetchable &&
      candidate.deterministicSurfaceType !== "unknown" &&
      candidate.deterministicScore >= 0.5,
    )
    .sort((left, right) =>
      Number(Boolean(right.verifiedDocument)) - Number(Boolean(left.verifiedDocument)) ||
      commonPathPriority(left) - commonPathPriority(right) ||
      surfacePriority(left.deterministicSurfaceType) - surfacePriority(right.deterministicSurfaceType) ||
      policyCandidateQualityScore(right) - policyCandidateQualityScore(left) ||
      right.deterministicScore - left.deterministicScore ||
      left.normalizedUrl.localeCompare(right.normalizedUrl),
    )
    .slice(0, MAX_COMMON_PATH_CANDIDATES_TO_FETCH);
}

function mergeCommonPathFallbackCandidates(
  deterministicRanked: PolicySurfaceCandidate[],
  nanoRanked: PolicySurfaceCandidate[],
): PolicySurfaceCandidate[] {
  const selected = new Map<string, PolicySurfaceCandidate>();
  for (const candidate of [...deterministicRanked, ...nanoRanked]) {
    const key = commonPathCandidateKey(candidate.normalizedUrl);
    if (!selected.has(key)) {
      selected.set(key, candidate);
    }
  }
  return [...selected.values()].slice(0, MAX_COMMON_PATH_CANDIDATES_TO_FETCH);
}

function candidateGroupFetchLimit(rankedCandidates: PolicySurfaceCandidate[]): number {
  return rankedCandidates.every(isCommonPathFallbackCandidate)
    ? MAX_COMMON_PATH_CANDIDATES_TO_FETCH
    : MAX_CANDIDATES_TO_FETCH;
}

function isCommonPathFallbackCandidate(candidate: PolicySurfaceCandidate): boolean {
  return candidate.discoveryMethod === "guessed_common_path" || candidate.rankedFromCommonPath === true;
}

function dedupeCommonPathCandidates(candidates: PolicySurfaceCandidate[]): PolicySurfaceCandidate[] {
  const selected = new Map<string, PolicySurfaceCandidate>();
  for (const candidate of candidates) {
    const key = commonPathCandidateKey(candidate.normalizedUrl);
    const existing = selected.get(key);
    if (!existing || candidate.deterministicScore > existing.deterministicScore) {
      selected.set(key, candidate);
    }
  }
  return [...selected.values()];
}

function commonPathCandidateKey(value: string): string {
  try {
    const parsed = new URL(value);
    parsed.hash = "";
    parsed.search = "";
    parsed.pathname = parsed.pathname.replace(/\/+$/, "") || "/";
    return parsed.toString();
  } catch {
    return value.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  }
}

function commonPathPriority(candidate: PolicySurfaceCandidate): number {
  const path = safeUrlPath(candidate.normalizedUrl);
  if (candidate.seedSource === "prior_scan_hint") {
    return -2;
  }
  if (candidate.deterministicClassifierReasonCodes.includes("common_path_primary_locale_privacy_canonical_www")) {
    return -1;
  }
  if (candidate.deterministicClassifierReasonCodes.includes("common_path_primary_locale_privacy")) {
    return 0;
  }
  if (path === "/privacy" || path === "/privacy/") {
    return 1;
  }
  if (path === "/datenschutz" || path === "/datenschutz/") {
    return 2;
  }
  if (path === "/privacy-policy" || path === "/privacy-policy/") {
    return 3;
  }
  if (path === "/privacy-notice" || path === "/privacy-notice/") {
    return 4;
  }
  if (candidate.deterministicClassifierReasonCodes.includes("common_path_locale_hint")) {
    return 5;
  }
  if (/\/global\/[^/]+\/legal\/privacy-cookie-statement\/?$/.test(path)) {
    return 5;
  }
  if (/\/legal\/privacy-cookie-statement\/?$/.test(path)) {
    return 5;
  }
  if (/\/help\/articles\/privacy-hub-home\/?$/.test(path) || /\/poufnosc\/?$/.test(path)) {
    return 4;
  }
  if (/(?:datenschutz|datenschutzerklaerung|datenschutzerklärung|confidentialit[eé]|politique-de-confidentialit[eé]|privacidad|politica-de-privacidad|política-de-privacidad|informativa-privacy|informativa-sulla-privacy|privacybeleid|privacyverklaring|prywatnosc|prywatność|polityka-prywatnosci|polityka-prywatności)/.test(path)) {
    return 5;
  }
  if (path === "/help/privacy" || path === "/help/privacy/") {
    return 6;
  }
  if (path === "/legal/privacy" || path === "/legal/privacy/") {
    return 7;
  }
  if (/cookie/.test(path)) {
    return 8;
  }
  if (/terms/.test(path)) {
    return 20;
  }
  if (/privacy-choices/.test(path)) {
    return 50;
  }
  return 10;
}

function policyCandidateQualityScore(candidate: PolicySurfaceCandidate): number {
  const path = safeUrlPath(candidate.normalizedUrl).toLowerCase();
  const value = `${candidate.linkText} ${candidate.normalizedUrl}`.toLowerCase();
  let score = 0;

  if (isExactPolicyDocumentCandidate(candidate)) {
    score += 12;
  }
  if (candidate.seedSource === "prior_scan_hint") {
    score += 8;
  }

  if (candidate.deterministicClassifierReasonCodes.includes("variant_general_scope")) {
    score += 6;
  }

  if (/privacy-policy|privacy-notice|cookie-policy|terms-of-service|terms-and-conditions/.test(value)) {
    score += 4;
  }
  if (/\/(?:policies|policy|privacy|legal)\//.test(path) || /\/(?:privacy-policy|privacy-notice|cookie-policy|terms)(?:\/|$)/.test(path)) {
    score += 3;
  }
  if (/https?:\/\/[^ ]*(?:policies|policy|privacy|terms)/.test(value)) {
    score += 2;
  }
  if (candidate.discoveryMethod === "footer_link" || candidate.discoveryMethod === "header_link") {
    score += 1;
  }
  if (/\/intl\/[^/]+\/policies\//.test(path)) {
    score -= 5;
  }
  if (candidate.linkText.trim().length <= 8 && /^(privacy|terms|cookies?)$/i.test(candidate.linkText.trim())) {
    score -= 1;
  }

  return score;
}

function policyCandidateProtectionPriority(candidate: PolicySurfaceCandidate): number {
  if (candidate.deterministicClassifierReasonCodes.includes("common_path_primary_locale_privacy")) {
    return 0;
  }
  if (isExactPolicyDocumentCandidate(candidate)) return 0;
  if (
    candidate.deterministicSurfaceType === "privacy_policy" &&
    candidate.deterministicClassifierReasonCodes.includes("common_path_locale_hint")
  ) {
    return 1;
  }
  if (
    candidate.seedSource === "prior_scan_hint" &&
    candidate.deterministicSurfaceType === "privacy_policy"
  ) {
    return 1;
  }
  return 2;
}

function isExactPolicyDocumentCandidate(candidate: PolicySurfaceCandidate): boolean {
  if (
    candidate.deterministicSurfaceType !== "privacy_policy" ||
    !candidate.fetchable ||
    candidate.observationOnly
  ) {
    return false;
  }
  const linkText = candidate.linkText.replace(/\s+/g, " ").trim();
  if (!linkText || linkText.length > 100 || /^https?:\/\//i.test(linkText)) {
    return false;
  }
  const direct = classifyPrivacySurface({
    linkText,
    url: candidate.normalizedUrl,
  });
  return (direct.surfaceType === "privacy_policy" || direct.variant === "combined_privacy_cookie_surface") &&
    direct.matchStrength === "direct" &&
    direct.confidence >= 0.72;
}

function isObviousCommercePolicyFalsePositive(candidate: PolicySurfaceCandidate): boolean {
  if (isExactPolicyDocumentCandidate(candidate)) return false;
  const path = safeUrlPath(candidate.normalizedUrl).toLowerCase();
  return /\/(?:dp|gp\/product|product|products|shop|store|item)(?:\/|$)/.test(path);
}

function policyCandidateDiscoveryPriority(candidate: PolicySurfaceCandidate): number {
  if (candidate.cmpDiscovery?.length) {
    // A deduplicated real footer/header link keeps its priority over CMP hints.
    if (["footer_link", "header_link"].includes(candidate.discoveryMethod)) return 0;
    return candidate.cmpDiscovery.some(item => item.source === "cmp_dom") ? 1 : 2;
  }
  if (
    candidate.clickable &&
    ["footer_link", "header_link", "page_text_link"].includes(candidate.discoveryMethod)
  ) {
    return 0;
  }
  if (candidate.seedSource === "prior_scan_hint") {
    return 3;
  }
  if (candidate.discoveryMethod === "guessed_common_path") {
    return 5;
  }
  return 4;
}

function safeUrlPath(value: string): string {
  try {
    return new URL(value).pathname.replace(/\/+$/, "") || "/";
  } catch {
    return value;
  }
}

function hasCompleteFetchableStaticCoreCoverage(candidates: PolicySurfaceCandidate[]): boolean {
  const fetchable = deterministicFetchFallback(candidates)
    .filter((candidate) =>
      candidate.fetchable &&
      !candidate.observationOnly &&
      policyCandidateQualityScore(candidate) >= 2
    );
  if (fetchable.length === 0) {
    return false;
  }
  const surfaceTypes = new Set(fetchable.map((candidate) => candidate.deterministicSurfaceType));
  const hasCookieOrControlSurface =
    surfaceTypes.has("cookie_policy") ||
    surfaceTypes.has("consent_preferences") ||
    surfaceTypes.has("cookie_settings") ||
    surfaceTypes.has("your_privacy_choices") ||
    surfaceTypes.has("do_not_sell_or_share");
  return surfaceTypes.has("privacy_policy") &&
    surfaceTypes.has("terms") &&
    hasCookieOrControlSurface;
}

function policyFetchLimit(input: PolicySurfaceScannerInput): number {
  return input.discoveryMode === "fast" ? 6 : MAX_CANDIDATES_TO_FETCH;
}

export function mergeSupplementalPolicyCandidates(
  rankedCandidates: PolicySurfaceCandidate[],
  allCandidates: PolicySurfaceCandidate[],
  limit: number,
  existingObservations: PolicySurfaceObservation[] = [],
): PolicySurfaceCandidate[] {
  const existingUrls = new Set(existingObservations
    .map((observation) => observation.normalizedUrl ?? observation.url)
    .filter((value): value is string => Boolean(value)));
  const dedupedCandidates = dedupeCandidates(allCandidates);
  const selected = new Map<string, PolicySurfaceCandidate>();
  const rankedCandidateKeys = new Set(rankedCandidates.map(candidateKey));
  // An earlier ranking may contain a seed for a URL also observed in the full
  // inventory. Resolve that duplicate before capping, retaining the link proof.
  for (const candidate of dedupeCandidates([
    ...rankedCandidates,
    ...dedupedCandidates.filter(candidate => rankedCandidateKeys.has(candidateKey(candidate))),
  ])) {
    const key = candidateKey(candidate);
    if (!existingUrls.has(candidate.normalizedUrl)) {
      selected.set(key, candidate);
    }
  }

  const rankedKeys = new Set(selected.keys());
  const supplements = dedupedCandidates
    .filter((candidate) =>
      !rankedKeys.has(candidateKey(candidate)) &&
      !existingUrls.has(candidate.normalizedUrl) &&
      isHighValuePolicySupplement(candidate)
    )
    .sort((left, right) =>
      surfacePriority(left.deterministicSurfaceType) - surfacePriority(right.deterministicSurfaceType) ||
      policyCandidateDiscoveryPriority(left) - policyCandidateDiscoveryPriority(right) ||
      policyCandidateQualityScore(right) - policyCandidateQualityScore(left) ||
      right.deterministicScore - left.deterministicScore ||
      left.normalizedUrl.localeCompare(right.normalizedUrl),
    );

  for (const candidate of supplements) {
    selected.set(candidateKey(candidate), candidate);
  }

  return capPolicyCandidatesWithSurfaceDiversity([...selected.values()], limit);
}

function materialPolicySupplementPriority(candidate: PolicySurfaceCandidate): number {
  return isMaterialGdprNoticeSupplementCandidate(candidate) ? 0 : 1;
}

function isObservedFetchablePrivacyCandidate(candidate: PolicySurfaceCandidate): boolean {
  // Selection priority only: these are eligible retrieval candidates, not yet
  // verified target-owned policy documents. All fetch/content gates still apply.
  return candidate.deterministicSurfaceType === "privacy_policy" &&
    candidate.fetchable && !candidate.observationOnly &&
    candidate.deterministicScore >= 0.5 && candidate.clickable &&
    ["footer_link", "header_link", "page_text_link"].includes(candidate.discoveryMethod) &&
    !isCommonPathFallbackCandidate(candidate) &&
    !isObviousCommercePolicyFalsePositive(candidate);
}

function isExplicitFooterPrivacyLink(candidate: PolicySurfaceCandidate): boolean {
  return candidate.linkVisibility !== "hidden" && hasExplicitFooterPrivacyLabel(candidate);
}

function hasExplicitFooterPrivacyLabel(candidate: PolicySurfaceCandidate): boolean {
  return candidate.discoveryMethod === "footer_link" && candidate.domLocation === "footer" &&
    isDirectlyLinkedPolicyCandidate(candidate) && isObservedFetchablePrivacyCandidate(candidate) &&
    isExactPrivacyPolicyLinkLabel(candidate.linkText);
}

function isIrelandCookiePolicyLink(candidate: PolicySurfaceCandidate): boolean {
  return candidate.deterministicSurfaceType === "cookie_policy" && candidate.deterministicMatchStrength === "direct" &&
    candidate.discoveryMethod === "page_text_link" && candidate.linkVisibility === "visible" &&
    Boolean(candidate.accessibleNameSource && candidate.accessibleNameSource !== "none") &&
    Boolean(candidate.linkSourcePageUrl && isIrelandPolicyRoute(candidate.linkSourcePageUrl)) &&
    isObservedFetchableCookieCandidate(candidate);
}

function isObservedFetchableCookieCandidate(candidate: PolicySurfaceCandidate): boolean {
  return candidate.fetchable && !candidate.observationOnly && candidate.deterministicScore >= 0.5 &&
    isDirectlyLinkedPolicyCandidate(candidate) && !isCommonPathFallbackCandidate(candidate) &&
    !isObviousCommercePolicyFalsePositive(candidate) &&
    (candidate.deterministicSurfaceType === "cookie_policy" ||
      (["do_not_sell_or_share", "your_privacy_choices"].includes(candidate.deterministicSurfaceType) &&
        isCookiePolicyDestination(candidate.normalizedUrl)));
}

function observedPolicyDocumentPriority(candidate: PolicySurfaceCandidate): number {
  if (isExplicitFooterPrivacyLink(candidate)) return 0;
  if (isIrelandCookiePolicyLink(candidate)) return 1;
  if (isObservedFetchablePrivacyCandidate(candidate)) return 2;
  return isObservedFetchableCookieCandidate(candidate) ? 3 : 4;
}

export function capPolicyCandidatesWithSurfaceDiversity(
  candidates: PolicySurfaceCandidate[],
  limit: number,
): PolicySurfaceCandidate[] {
  if (limit <= 0 || candidates.length <= limit) {
    return candidates.slice(0, Math.max(0, limit));
  }
  if (candidates.every(isCommonPathFallbackCandidate)) {
    return candidates.slice(0, limit);
  }

  const selected = new Set<string>();
  const selectedSurfaceTypes = new Set<PolicySurfaceCandidate["deterministicSurfaceType"]>();
  const diverse: PolicySurfaceCandidate[] = [];

  // Keep the exact footer and the separately observed Ireland banner in the
  // bounded list, even if weaker URL-matched privacy candidates fill it.
  const observedDocuments = candidates
    .filter(candidate => isObservedFetchablePrivacyCandidate(candidate) || isIrelandCookiePolicyLink(candidate))
    .sort((left, right) => observedPolicyDocumentPriority(left) - observedPolicyDocumentPriority(right));
  for (const candidate of observedDocuments) {
    if (diverse.length >= limit) break;
    const key = candidateKey(candidate);
    if (selected.has(key)) continue;
    selected.add(key);
    selectedSurfaceTypes.add(candidate.deterministicSurfaceType);
    diverse.push(candidate);
  }

  const observedCookie = selectedSurfaceTypes.has("cookie_policy") ? undefined : candidates.find(isObservedFetchableCookieCandidate);
  if (observedCookie && diverse.length < limit) {
    selected.add(candidateKey(observedCookie));
    // A choice-labeled cookie destination fills the cookie slot. Keep the
    // choice slot available for a distinct route.
    selectedSurfaceTypes.add("cookie_policy");
    diverse.push(observedCookie);
  }

  for (const candidate of candidates) {
    if (diverse.length >= limit) {
      break;
    }
    if (selectedSurfaceTypes.has(candidate.deterministicSurfaceType) || selected.has(candidateKey(candidate))) {
      continue;
    }
    const key = candidateKey(candidate);
    selected.add(key);
    selectedSurfaceTypes.add(candidate.deterministicSurfaceType);
    diverse.push(candidate);
  }

  for (const candidate of candidates) {
    if (diverse.length >= limit) {
      break;
    }
    const key = candidateKey(candidate);
    if (!selected.has(key)) {
      selected.add(key);
      diverse.push(candidate);
    }
  }

  return diverse;
}

function hasRetainedCorePolicyOrControlSurface(observations: PolicySurfaceObservation[]): boolean {
  return observations.some((observation) =>
    (observation.status === "fetched" ||
      observation.status === "observed" ||
      observation.linkObservationState === "observed") &&
    isCorePolicyOrControlSurface(observation) &&
    !isStateSpecificPrivacyPath(observation.normalizedUrl ?? observation.url)
  );
}

function hasRetainedGoverningPolicyOrControlSurface(
  observations: PolicySurfaceObservation[],
): boolean {
  const privacyPolicyObservations = observations.filter((observation) =>
    observation.surfaceType === "privacy_policy" &&
    !isStateSpecificPrivacyPath(observation.normalizedUrl ?? observation.url)
  );
  if (privacyPolicyObservations.length > 0) {
    return privacyPolicyObservations.some((observation) =>
      observation.status === "fetched" &&
      observation.documentEvaluationState === "usable" &&
      observation.documentRole === "policy_document"
    );
  }
  return hasRetainedCorePolicyOrControlSurface(observations);
}

function hasRetainedGoverningPolicyIndexChild(
  observations: PolicySurfaceObservation[],
): boolean {
  return observations.some((observation) =>
    observation.surfaceType === "privacy_policy" &&
    observation.status === "fetched" &&
    observation.documentEvaluationState === "usable" &&
    observation.documentRole === "policy_document" &&
    observation.traversalDepth === 1 &&
    Boolean(observation.parentObservationId) &&
    observation.selectionReasonCodes?.includes("linked_from_retained_privacy_policy_index")
  );
}

function isCorePolicyOrControlSurface(observation: Pick<PolicySurfaceObservation, "surfaceType">): boolean {
  return [
    "privacy_policy",
    "cookie_policy",
    "cookie_settings",
    "consent_preferences",
    "your_privacy_choices",
  ].includes(observation.surfaceType);
}

function summarizePolicyCandidates(candidates: PolicySurfaceCandidate[]): Array<{
  classifierProvenance: PolicySurfaceCandidate["deterministicClassifierProvenance"];
  classifierReasonCodes: string[];
  clickable: boolean;
  discoveryMethod: PolicySurfaceCandidate["discoveryMethod"];
  domLocation: PolicySurfaceCandidate["domLocation"];
  fetchable: boolean;
  linkText: string;
  matchedConcept?: string;
  matchedLocale?: SupportedPrivacyEvidenceLocale;
  matchStrength?: PrivacySurfaceMatchStrength;
  mayLeadToConsentControls: boolean;
  normalizedUrl: string;
  observationOnly: boolean;
  surfaceType: PolicySurfaceObservation["surfaceType"];
  seedSource?: PolicySurfaceCandidate["seedSource"];
}> {
  return candidates
    .filter((candidate) =>
      candidate.deterministicSurfaceType !== "unknown" &&
      candidate.deterministicScore >= 0.5,
    )
    .sort((left, right) =>
      surfacePriority(left.deterministicSurfaceType) - surfacePriority(right.deterministicSurfaceType) ||
      policyCandidateQualityScore(right) - policyCandidateQualityScore(left) ||
      right.deterministicScore - left.deterministicScore ||
      left.normalizedUrl.localeCompare(right.normalizedUrl),
    )
    .slice(0, 20)
    .map((candidate) => ({
      classifierProvenance: candidate.deterministicClassifierProvenance,
      classifierReasonCodes: candidate.deterministicClassifierReasonCodes.slice(0, 12),
      clickable: candidate.clickable,
      discoveryMethod: candidate.discoveryMethod,
      domLocation: candidate.domLocation,
      fetchable: candidate.fetchable,
      linkText: candidate.linkText.slice(0, 160),
      matchedConcept: candidate.deterministicMatchedConcept,
      matchedLocale: candidate.deterministicMatchedLocale,
      matchStrength: candidate.deterministicMatchStrength,
      mayLeadToConsentControls: candidate.mayLeadToConsentControls,
      normalizedUrl: candidate.normalizedUrl,
      observationOnly: candidate.observationOnly,
      surfaceType: candidate.deterministicSurfaceType,
      ...(candidate.seedSource ? { seedSource: candidate.seedSource } : {}),
    }));
}

function isStateSpecificPrivacyPath(value: string): boolean {
  const path = safeUrlPath(value).toLowerCase();
  return /california|state-privacy|do-not-sell|notice-at-collection/.test(path);
}

function uniqueStrings(values: string[]): string[] {
  return values.filter((value, index) => values.indexOf(value) === index);
}

function uniqueEvidenceRefs(values: EvidenceRef[]): EvidenceRef[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = `${value.refId}:${value.artifactId ?? ""}:${value.path ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function highValueSecondaryCandidatesFromPolicyPage(
  baseUrl: string,
  html: string,
  visibleText: string,
): PolicySurfaceCandidate[] {
  return dedupeCandidates([
    ...extractCandidates(baseUrl, html, visibleText, true),
    ...extractControlCandidates(baseUrl, html, visibleText),
  ]).filter((candidate) =>
    canonicalPolicyUrlIdentity(candidate.normalizedUrl).replace(/\/+$/, "") !== canonicalPolicyUrlIdentity(baseUrl).replace(/\/+$/, "") &&
    isHighValuePolicySupplement(candidate) &&
    isSameOriginPolicyPageSupplement(baseUrl, candidate)
  ).map(candidate => ({ ...candidate, linkSourcePageUrl: baseUrl }));
}

function isMaterialGdprNoticeSupplementCandidate(
  candidate: PolicySurfaceCandidate,
): boolean {
  return candidate.deterministicClassifierReasonCodes.includes("gdpr_notice_link") &&
    candidate.deterministicClassifierReasonCodes.includes("one_hop_privacy_supplement");
}

function isBoundedSameOriginPolicySupplement(candidate: PolicySurfaceCandidate): boolean {
  return candidate.traversalDepth === 1 &&
    ["privacy_policy", "california_notice", "notice_at_collection"].includes(candidate.deterministicSurfaceType) &&
    (candidate.parentSurfaceUrl ? sameOrigin(candidate.parentSurfaceUrl, candidate.normalizedUrl) : candidate.sameOrigin) &&
    candidate.fetchable &&
    Math.max(candidate.assisted?.confidence ?? 0, candidate.deterministicScore) >= 0.72;
}

function retainAtMostOneBoundedPolicySupplement(
  candidates: PolicySurfaceCandidate[],
): PolicySurfaceCandidate[] {
  let boundedSupplementRetained = false;
  return [...candidates].sort((a,b)=>californiaDocumentPriority(a)-californiaDocumentPriority(b)).filter((candidate) => {
    if (!isBoundedSameOriginPolicySupplement(candidate)) {
      return true;
    }
    if (boundedSupplementRetained) {
      return false;
    }
    boundedSupplementRetained = true;
    return true;
  });
}

type OneHopPolicySelectionInput = {
  input: PolicySurfaceScannerInput;
  indexCandidate: PolicySurfaceCandidate;
  indexTitle?: string;
  indexText: string;
  candidates: PolicySurfaceCandidate[];
  diagnostics?: PolicyFetchDiagnosticsCollector;
  allowModelSelection?: boolean;
};

export async function selectOneHopPolicyIndexChildren(input: OneHopPolicySelectionInput) {
  const selection = await selectOneHopPolicyIndexChildrenInternal(input);
  if (input.diagnostics) {
    const records = input.diagnostics.oneHopSelections ??= [];
    if (records.length < 12) {
      const selected = new Set(selection.fetchCandidates.map(candidate => candidate.normalizedUrl));
      const candidates = [...selection.fetchCandidates, ...selection.observedChildCandidates]
        .sort((left, right) => californiaDocumentPriority(left) - californiaDocumentPriority(right))
        .slice(0, 16);
      records.push({
        policyVersion: "one_hop_selection.v2",
        parentUrl: input.indexCandidate.normalizedUrl,
        selectedUrls: [...selected].slice(0, 8),
        candidates: candidates.map(candidate => ({
          url: candidate.normalizedUrl,
          surfaceType: candidate.deterministicSurfaceType,
          score: Math.max(candidate.assisted?.confidence ?? 0, candidate.deterministicScore),
          fetchable: candidate.fetchable,
          traversalDepth: candidate.traversalDepth,
          parentOriginMatches: sameOrigin(input.indexCandidate.normalizedUrl, candidate.normalizedUrl),
          selected: selected.has(candidate.normalizedUrl),
          reasonCodes: (candidate.selectionReasonCodes ?? []).slice(0, 16),
        })),
      });
    }
  }
  return selection;
}

async function selectOneHopPolicyIndexChildrenInternal(input: OneHopPolicySelectionInput): Promise<{
  fetchCandidates: PolicySurfaceCandidate[];
  observedChildCandidates: PolicySurfaceCandidate[];
}> {
  if (
    input.indexCandidate.deterministicSurfaceType !== "privacy_policy" ||
    (input.indexCandidate.traversalDepth ?? 0) >= 1
  ) {
    return { fetchCandidates: [], observedChildCandidates: [] };
  }

  const parentObservationId = `policy_surface_${stableHash(input.indexCandidate.normalizedUrl)}`;
  const childCandidates = dedupeCandidates(input.candidates).map((candidate) => {
    const materialGdprSupplement = isMaterialGdprNoticeSupplementCandidate(candidate);
    return {
      ...candidate,
      parentObservationId: candidate.linkSourcePageUrl && candidate.linkSourcePageUrl !== input.indexCandidate.normalizedUrl
        ? `policy_surface_${stableHash(candidate.linkSourcePageUrl)}` : parentObservationId,
      parentSurfaceUrl: candidate.linkSourcePageUrl ?? input.indexCandidate.normalizedUrl,
      traversalDepth: 1 as const,
      selectionReasonCodes: uniqueStrings([
        ...(candidate.selectionReasonCodes ?? []),
        "linked_from_retained_privacy_surface",
        materialGdprSupplement
          ? "material_gdpr_notice_supplement"
          : "linked_from_retained_privacy_policy_index",
        "one_hop_policy_document_candidate",
      ]),
    };
  });
  const allPrivacyCandidates = childCandidates.flatMap((candidate) => {
    const privacyCandidate = privacyIndexPrivacyChildCandidate(candidate);
    return privacyCandidate ? [privacyCandidate] : [];
  });
  const privacyCandidates = allPrivacyCandidates
    .filter((candidate) => isBoundedSameOriginPolicySupplement(candidate))
    .map((candidate) => ({
      ...candidate,
      selectionReasonCodes: uniqueStrings([
        ...(candidate.selectionReasonCodes ?? []),
        "bounded_same_origin_policy_supplement",
        "single_supplement_fetch_limit",
        "supplement_fetch_cap_2500ms",
        "supplement_rendered_fallback_disabled",
      ]),
    }));
  const privacyCandidateUrls = new Set(allPrivacyCandidates.map((candidate) => candidate.normalizedUrl));
  const nonPrivacyCandidates = childCandidates.filter((candidate) =>
    !privacyCandidateUrls.has(candidate.normalizedUrl)
  );

  if (privacyCandidates.length === 0) {
    return {
      fetchCandidates: nonPrivacyCandidates,
      observedChildCandidates: allPrivacyCandidates.map(markUnselectedPrivacyIndexChild),
    };
  }

  const californiaSupplement = privacyCandidates.filter(candidate => californiaDocumentPriority(candidate) === 0)
    .sort((a,b)=>b.deterministicScore-a.deterministicScore || a.normalizedUrl.localeCompare(b.normalizedUrl))[0];
  if (californiaSupplement && !privacyCandidates.some(isMaterialGdprNoticeSupplementCandidate)) {
    return {
      fetchCandidates: [{
        ...californiaSupplement,
        selectionReasonCodes: uniqueStrings([
          ...(californiaSupplement.selectionReasonCodes ?? []),
          "deterministic_california_supplement_selection",
        ]),
      }],
      observedChildCandidates: allPrivacyCandidates
        .filter(candidate => candidate.candidateId !== californiaSupplement.candidateId)
        .map(markUnselectedPrivacyIndexChild),
    };
  }
  const materialGdprSupplements = privacyCandidates
    .filter(isMaterialGdprNoticeSupplementCandidate)
    .sort((left, right) =>
      right.deterministicScore - left.deterministicScore ||
      left.normalizedUrl.localeCompare(right.normalizedUrl)
    );
  if (materialGdprSupplements.length > 0) {
    const selected = materialGdprSupplements[0]!;
    return {
      fetchCandidates: [{
        ...selected,
        selectionReasonCodes: uniqueStrings([
          ...(selected.selectionReasonCodes ?? []),
          "deterministic_material_gdpr_supplement_selection",
        ]),
      }],
      observedChildCandidates: privacyCandidates
        .filter((candidate) => candidate.candidateId !== selected.candidateId)
        .map(markUnselectedPrivacyIndexChild),
    };
  }

  const regionalPrivacyDocument = selectRegionalPrivacyDocument(
    privacyCandidates,
    input.indexCandidate.deterministicMatchedLocale,
    input.input.region,
  );
  if (regionalPrivacyDocument) {
    return {
      fetchCandidates: [{
        ...regionalPrivacyDocument,
        selectionReasonCodes: uniqueStrings([
          ...(regionalPrivacyDocument.selectionReasonCodes ?? []),
          "scan_region_policy_route_match",
          "deterministic_one_hop_selection",
        ]),
      }],
      observedChildCandidates: privacyCandidates
        .filter((candidate) => candidate.candidateId !== regionalPrivacyDocument.candidateId)
        .map(markUnselectedPrivacyIndexChild),
    };
  }

  // A privacy-center index can expose one primary local "Privacy Policy"
  // link while also embedding a long list of absolute regional alternatives.
  // Only a unique, directly linked relative route identifies the default
  // document; otherwise retain the existing regional/model selection gate.
  const primaryPrivacyLink = privacyCandidates.filter((candidate) =>
    candidate.clickable &&
    candidate.url.startsWith("/") &&
    !candidate.url.startsWith("//") &&
    isExactPrivacyPolicyLinkLabel(candidate.linkText)
  );
  if (primaryPrivacyLink.length === 1) {
    const selected = primaryPrivacyLink[0]!;
    return {
      fetchCandidates: [{
        ...selected,
        selectionReasonCodes: uniqueStrings([
          ...(selected.selectionReasonCodes ?? []),
          "unique_primary_privacy_document_link",
          "deterministic_one_hop_selection",
        ]),
      }],
      observedChildCandidates: privacyCandidates
        .filter((candidate) => candidate.candidateId !== selected.candidateId)
        .map(markUnselectedPrivacyIndexChild),
    };
  }

  const latestDatedPrivacyDocument = selectLatestDatedPrivacyDocument(
    privacyCandidates,
    input.input.scanStartedAtMs,
  );
  if (latestDatedPrivacyDocument) {
    return {
      fetchCandidates: [{
        ...latestDatedPrivacyDocument,
        selectionReasonCodes: uniqueStrings([
          ...(latestDatedPrivacyDocument.selectionReasonCodes ?? []),
          "latest_dated_privacy_document_link",
          "deterministic_one_hop_selection",
        ]),
      }],
      observedChildCandidates: privacyCandidates
        .filter((candidate) => candidate.candidateId !== latestDatedPrivacyDocument.candidateId)
        .map(markUnselectedPrivacyIndexChild),
    };
  }

  const websitePrivacyCandidates = privacyCandidates.filter((candidate) =>
    candidate.deterministicClassifierReasonCodes.includes("variant_combined_privacy_cookie_surface")
  );
  if (websitePrivacyCandidates.length === 1) {
    const selected = websitePrivacyCandidates[0]!;
    return {
      fetchCandidates: [{
        ...selected,
        selectionReasonCodes: uniqueStrings([
          ...(selected.selectionReasonCodes ?? []),
          "website_privacy_notice_for_scanned_site",
          "deterministic_one_hop_selection",
        ]),
      }],
      observedChildCandidates: privacyCandidates
        .filter((candidate) => candidate.candidateId !== selected.candidateId)
        .map(markUnselectedPrivacyIndexChild),
    };
  }

  const selectPrivacyDocumentLink = input.allowModelSelection === false ? undefined : input.input.nanoAssistProvider?.selectPrivacyDocumentLink;
  if (!selectPrivacyDocumentLink) {
    if (privacyCandidates.length === 1) {
      return {
        fetchCandidates: [{
          ...privacyCandidates[0]!,
          selectionReasonCodes: uniqueStrings([
            ...(privacyCandidates[0]!.selectionReasonCodes ?? []),
            "single_clearly_labeled_privacy_document_link",
            "deterministic_one_hop_selection",
          ]),
        }],
        observedChildCandidates: [],
      };
    }
    return {
      fetchCandidates: [],
      observedChildCandidates: privacyCandidates.map(markUnselectedPrivacyIndexChild),
    };
  }

  try {
    const assistId = `mini_privacy_index_child_${stableHash(input.indexCandidate.normalizedUrl)}`;
    const result = await selectPrivacyDocumentLink({
      assistId,
      indexUrl: input.indexCandidate.normalizedUrl,
      indexTitle: input.indexTitle,
      indexTextExcerpt: normalizeWhitespace(input.indexText).slice(0, 2_000),
      candidates: privacyCandidates.slice(0, 12).map((candidate) => ({
        candidateId: candidate.candidateId,
        url: candidate.normalizedUrl,
        linkText: candidate.linkText.slice(0, 220),
        surroundingTextExcerpt: candidate.surroundingTextExcerpt?.slice(0, 500),
        deterministicScore: candidate.deterministicScore,
        deterministicMatchStrength: candidate.deterministicMatchStrength,
        classifierReasonCodes: candidate.deterministicClassifierReasonCodes.slice(0, 12),
      })),
      signal: input.input.signal,
    });
    if (
      !result.shouldFetch ||
      !result.selectedCandidateId ||
      result.confidence < 0.72
    ) {
      return {
        fetchCandidates: [],
        observedChildCandidates: privacyCandidates.map(markUnselectedPrivacyIndexChild),
      };
    }
    const selected = privacyCandidates.find((candidate) =>
      candidate.candidateId === result.selectedCandidateId
    );
    if (!selected) {
      return {
        fetchCandidates: [],
        observedChildCandidates: privacyCandidates.map(markUnselectedPrivacyIndexChild),
      };
    }
    return {
      fetchCandidates: [{
        ...selected,
        reviewSelection: result,
        selectionReasonCodes: uniqueStrings([
          ...(selected.selectionReasonCodes ?? []),
          "mini_semantic_privacy_document_selection",
          "bounded_single_second_hop",
        ]),
      }],
      observedChildCandidates: privacyCandidates
        .filter((candidate) => candidate.candidateId !== selected.candidateId)
        .map(markUnselectedPrivacyIndexChild),
    };
  } catch {
    return {
      fetchCandidates: [],
      observedChildCandidates: privacyCandidates.map(markUnselectedPrivacyIndexChild),
    };
  }
}

function isExactPrivacyPolicyLinkLabel(value: string): boolean {
  const label = normalizeWhitespace(value).normalize("NFKC").toLowerCase();
  return PRIVACY_EVIDENCE_LOCALE_REGISTRY.some((entry) =>
    entry.privacyPolicyLabels.some((rawLabel) => {
      const policyLabel = normalizeWhitespace(rawLabel).normalize("NFKC").toLowerCase();
      return label === policyLabel || label === `${policyLabel} ${policyLabel}`;
    })
  );
}

function selectRegionalPrivacyDocument(
  candidates: PolicySurfaceCandidate[],
  indexLocale: SupportedPrivacyEvidenceLocale | undefined,
  region: string | undefined,
): PolicySurfaceCandidate | undefined {
  const routePattern = region?.startsWith("eu-")
    ? /(?:^|[\/_-])(?:emea|eu|europe)(?:[\/_.-]|$)/i
    : undefined;
  if (!routePattern || !indexLocale) return undefined;
  const matches = candidates.filter((candidate) =>
    candidate.deterministicMatchedLocale === indexLocale &&
    routePattern.test(new URL(candidate.normalizedUrl).pathname)
  );
  return matches.length === 1 ? matches[0] : undefined;
}

function privacyIndexPrivacyChildCandidate(
  candidate: PolicySurfaceCandidate,
): PolicySurfaceCandidate | undefined {
  if (["privacy_policy", "california_notice", "notice_at_collection"].includes(candidate.deterministicSurfaceType)) return candidate;
  if (
    candidate.deterministicSurfaceType !== "cookie_policy" ||
    !candidate.deterministicClassifierReasonCodes.includes("variant_combined_privacy_cookie_surface")
  ) {
    return undefined;
  }
  return {
    ...candidate,
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: uniqueStrings([
      ...candidate.deterministicClassifierReasonCodes,
      "combined_privacy_cookie_surface",
      "privacy_index_child_projection",
    ]),
    selectionReasonCodes: uniqueStrings([
      ...(candidate.selectionReasonCodes ?? []),
      "combined_privacy_cookie_surface",
      "privacy_index_child_projection",
    ]),
  };
}

function selectLatestDatedPrivacyDocument(
  candidates: PolicySurfaceCandidate[],
  scanStartedAtMs: number,
): PolicySurfaceCandidate | undefined {
  const dated = candidates.flatMap((candidate) => {
    const value = `${candidate.linkText} ${candidate.surroundingTextExcerpt ?? ""} ${candidate.normalizedUrl}`;
    const dayFirst = /\b(\d{1,2})[.\/-](\d{1,2})[.\/-](20\d{2})\b/.exec(value);
    const yearFirst = /\b(20\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})\b/.exec(value);
    const year = Number(dayFirst?.[3] ?? yearFirst?.[1]);
    const month = Number(dayFirst?.[2] ?? yearFirst?.[2]);
    const day = Number(dayFirst?.[1] ?? yearFirst?.[3]);
    const timestamp = Date.UTC(year, month - 1, day);
    return Number.isFinite(timestamp) && month >= 1 && month <= 12 && day >= 1 && day <= 31
      ? [{ candidate, timestamp }]
      : [];
  }).filter((row) => row.timestamp <= scanStartedAtMs);
  if (dated.length < 2) return undefined;
  dated.sort((left, right) => right.timestamp - left.timestamp);
  if (dated[0]?.timestamp === dated[1]?.timestamp) return undefined;
  return dated[0]?.candidate;
}

function markUnselectedPrivacyIndexChild(
  candidate: PolicySurfaceCandidate,
): PolicySurfaceCandidate {
  return {
    ...candidate,
    selectionReasonCodes: uniqueStrings([
      ...(candidate.selectionReasonCodes ?? []),
      "not_selected_for_bounded_fetch",
      ...(candidate.traversalDepth !== 1 ? ["supplement_traversal_depth_ineligible"] : []),
      ...(!["privacy_policy", "california_notice", "notice_at_collection"].includes(candidate.deterministicSurfaceType)
        ? ["supplement_surface_type_ineligible"] : []),
      ...(candidate.parentSurfaceUrl && !sameOrigin(candidate.parentSurfaceUrl,candidate.normalizedUrl) ? ["supplement_parent_origin_mismatch"] : []),
      ...(!candidate.fetchable ? ["supplement_not_fetchable"] : []),
      ...(Math.max(candidate.assisted?.confidence ?? 0,candidate.deterministicScore)<0.72 ? ["supplement_confidence_below_threshold"] : []),
    ]),
  };
}

function observationsForUnselectedPrivacyIndexChildren(
  candidates: PolicySurfaceCandidate[],
): PolicySurfaceObservation[] {
  return candidates.map((candidate) =>
    observationFromCandidate(candidate, {
      status: "observed",
      confidence: Math.max(0.35, candidate.deterministicScore),
    })
  );
}

export function assessGoverningPolicyBodyEvidence(input: {
  candidate: PolicySurfaceCandidate;
  documentSubstance: PolicyDocumentSubstanceAssessment;
  documentTextChars: number;
  documentTextCoverageStatus?: "complete" | "partial" | "truncated" | "unavailable";
  evidenceBoundObservedTopicCount: number;
  substantiveDisclosureSignalCount: number;
  targetRelationship?: PolicySurfaceObservation["targetRelationship"];
  text: string;
  title?: string;
  documentOwnerEntity?: string;
}): NonNullable<PolicySurfaceObservation["governingPolicyBodyAssessment"]> {
  const canonicalContextTermCount = canonicalPolicyBodyContextTermCount(input.title, input.text);
  const targetOwned = input.targetRelationship === "target_controller" ||
    input.targetRelationship === "first_party_brand";
  const classifierConfirmedStandalonePolicyCandidate =
    input.candidate.deterministicSurfaceType === "privacy_policy" &&
    (
      input.candidate.deterministicMatchStrength === "direct" ||
      input.candidate.deterministicClassifierReasonCodes.includes("match_strength_direct") ||
      input.candidate.deterministicClassifierReasonCodes.includes("match_strength_equivalent")
    ) &&
    input.candidate.deterministicClassifierReasonCodes.includes("matched_privacy_policy") &&
    input.candidate.deterministicClassifierReasonCodes.includes("context_satisfied") &&
    !input.candidate.deterministicClassifierReasonCodes.includes(
      "variant_combined_privacy_terms_surface",
    );
  const regionalNoticeCandidate = ["california_notice", "notice_at_collection"].includes(input.candidate.deterministicSurfaceType) &&
    (["direct", "equivalent"].includes(input.candidate.deterministicMatchStrength ?? "") ||
      input.candidate.deterministicClassifierReasonCodes.some(reason => ["match_strength_direct", "match_strength_equivalent"].includes(reason))) &&
    input.candidate.deterministicClassifierReasonCodes.includes("context_satisfied");
  const classifierConfirmedCombinedPolicyCandidate = input.candidate.deterministicSurfaceType === "privacy_policy" &&
    input.candidate.deterministicClassifierReasonCodes.includes("variant_combined_privacy_terms_surface") &&
    ["substantive_topic_match", "substantive_privacy_signals"].includes(input.documentSubstance.reasonCode) &&
    // Reuse the existing section/disclosure analysis instead of another full
    // document classification pass for the combined facet.
    (input.evidenceBoundObservedTopicCount >= 2 || input.substantiveDisclosureSignalCount >= 2 ||
      canonicalContextTermCount >= 2 && input.substantiveDisclosureSignalCount >= 1);
  const exactPolicyCandidate = isExactPolicyDocumentCandidate(input.candidate) ||
    classifierConfirmedStandalonePolicyCandidate || classifierConfirmedCombinedPolicyCandidate || regionalNoticeCandidate;
  const textCoverageComplete = input.documentTextCoverageStatus === "complete";
  const substantiveAssessment = input.documentSubstance.reasonCode === "substantive_topic_match" ||
    input.documentSubstance.reasonCode === "substantive_privacy_signals";
  const explicitWebsitePrivacyNoticeIdentity =
    /(?:^|[\/_-])website[-_ ]privacy[-_ ](?:policy|notice)(?:[\/_.-]|$)/i
      .test(input.candidate.normalizedUrl) &&
    /\bwebsite\s+privacy\s+(?:policy|notice)\b/i.test(input.title ?? "");
  const independentDisclosureEvidence = input.substantiveDisclosureSignalCount >= 1 ||
    input.evidenceBoundObservedTopicCount >= 1;
  // Longer CMP shells can contain enough generic privacy vocabulary to pass
  // the short-shell guard. Withhold governing-body credit unless an independent
  // retained disclosure/section corroborates the notice. Keep multilingual
  // reviewable notices eligible; absence of an English topic match is not a shell.
  const consentShellWithoutDisclosure = !independentDisclosureEvidence &&
    canonicalConsentControlIntentsInText(input.text.slice(0, 10_000)).size >= 2;
  const substantiveEvidence = !consentShellWithoutDisclosure && (
    substantiveAssessment || canonicalContextTermCount >= 2 || independentDisclosureEvidence
  );
  const minimumBodyRetained = input.documentTextChars >= MIN_SUBSTANTIVE_POLICY_TEXT_CHARS;
  const shortSubstantiveBodyRetained = input.documentTextChars >= 1_000 &&
    classifierConfirmedStandalonePolicyCandidate && substantiveAssessment &&
    canonicalContextTermCount >= 2 &&
    (input.evidenceBoundObservedTopicCount >= 2 || input.substantiveDisclosureSignalCount >= 2);
  const retainedTitleClassification = classifyPrivacySurface({ linkText: input.title ?? "" });
  const retainedPrivacyTitle = retainedTitleClassification.surfaceType === "privacy_policy" &&
    retainedTitleClassification.matchStrength === "direct";
  // Notice identity is independent of the stricter omission-analysis floor.
  // Use bounded same-clause subject/data declarations, not site-specific wording.
  const declarations = retainedPolicyBodyDeclarations(input.text, input.documentOwnerEntity);
  const bodyNoticeLabel = retainedPrivacyTitle || PRIVACY_EVIDENCE_LOCALE_REGISTRY.some(entry =>
    entry.privacyPolicyLabels.some(label => input.text.slice(0, 600).normalize("NFKC").toLowerCase().includes(label.normalize("NFKC").toLowerCase())));
  const shortConcreteNotice = input.documentTextChars >= 250 &&
    input.documentTextChars < MIN_SUBSTANTIVE_POLICY_TEXT_CHARS && input.documentTextChars === input.text.length &&
    classifierConfirmedStandalonePolicyCandidate && bodyNoticeLabel && !consentShellWithoutDisclosure && declarations.eligible;
  const visitorScopeExcluded = retainedPolicyExplicitlyExcludesWebsiteVisitors(input.text);
  const codeOrMarkup = looksLikeArticle13CodeOrConfigText(input.text);
  const state = !codeOrMarkup && !visitorScopeExcluded && targetOwned &&
      exactPolicyCandidate &&
      textCoverageComplete &&
      (minimumBodyRetained || shortSubstantiveBodyRetained || shortConcreteNotice) &&
      input.documentSubstance.matchesExpectedSurface &&
      (substantiveEvidence || shortConcreteNotice)
    ? "substantive" as const
    : !codeOrMarkup && !visitorScopeExcluded && retainedPrivacyTitle && exactPolicyCandidate &&
        textCoverageComplete &&
        minimumBodyRetained &&
        input.documentSubstance.reasonCode === "multilingual_policy_reviewable" &&
        canonicalContextTermCount < 2 &&
        input.substantiveDisclosureSignalCount === 0 &&
        input.evidenceBoundObservedTopicCount === 0
      ? "index_like" as const
      : "insufficient" as const;

  return {
    contractVersion: "governing_policy_body_assessment.v1",
    state,
    canonicalContextTermCount,
    documentTextChars: input.documentTextChars,
    evidenceBoundObservedTopicCount: input.evidenceBoundObservedTopicCount,
    substantiveDisclosureSignalCount: input.substantiveDisclosureSignalCount,
    reasonCodes: uniqueStrings([
      ...(visitorScopeExcluded ? ["policy_body_explicitly_excludes_website_visitors"] : []),
      ...(codeOrMarkup ? ["policy_body_code_or_markup"] : []),
      ...(consentShellWithoutDisclosure ? ["policy_body_disclosure_evidence_unverified"] : []),
      targetOwned ? "policy_body_target_owned" : "policy_body_target_ownership_unverified",
      exactPolicyCandidate ? "exact_privacy_policy_candidate" : "privacy_candidate_not_exact",
      textCoverageComplete ? "complete_policy_text_retention" : "policy_text_retention_incomplete",
      minimumBodyRetained ? "minimum_substantive_policy_text_retained" : "policy_text_below_substantive_minimum",
      shortSubstantiveBodyRetained && !minimumBodyRetained ? "short_substantive_policy_body.v1" : null,
      shortConcreteNotice ? "short_document_bound_notice.v2" : null,
      substantiveAssessment ? input.documentSubstance.reasonCode : null,
      classifierConfirmedStandalonePolicyCandidate && substantiveEvidence
        ? "canonical_classifier_confirmed_standalone_policy_body"
        : null,
      explicitWebsitePrivacyNoticeIdentity ? "explicit_website_privacy_notice_identity" : null,
      canonicalContextTermCount >= 2 ? "canonical_multilingual_policy_context_retained" : null,
      input.substantiveDisclosureSignalCount >= 1 ? "substantive_disclosure_signal_retained" : null,
      input.evidenceBoundObservedTopicCount >= 1 ? "evidence_bound_policy_topic_retained" : null,
      state === "index_like" ? "navigation_or_index_body_not_overridden" : null,
    ].filter((value): value is string => value !== null)).slice(0, 16),
  };
}

function canonicalPolicyBodyContextTermCount(title: string | undefined, text: string): number {
  const normalizedTitleAndOpening = normalizeWhitespace(`${title ?? ""} ${text.slice(0, 1_200)}`)
    .normalize("NFKC")
    .toLowerCase();
  const normalizedText = normalizeWhitespace(text).normalize("NFKC").toLowerCase();
  return PRIVACY_EVIDENCE_LOCALE_REGISTRY.reduce((best, entry) => {
    const labels = entry.privacyPolicyLabels.map((term) => term.normalize("NFKC").toLowerCase());
    if (!labels.some((term) => normalizedTitleAndOpening.includes(term))) return best;
    // Arabic notices may describe personal data as personal information,
    // including the colloquial spelling with a final heh.
    const arabicPersonalInformation = entry.locale === "ar" &&
      /(?:^|[^\p{L}])(?:ال)?معلومات (?:ال)?شخصي[ةه](?!\p{L})/u.test(normalizedText);
    const contextTerms = uniqueStrings(entry.contextHints
      .map((term) => term.normalize("NFKC").toLowerCase()));
    return Math.max(best, contextTerms.filter((term) => normalizedText.includes(term)).length +
      Number(arabicPersonalInformation));
  }, 0);
}

export function policyDocumentRoleForChildSelection(
  candidate: PolicySurfaceCandidate,
  selection: { fetchCandidates: PolicySurfaceCandidate[]; observedChildCandidates: PolicySurfaceCandidate[] },
  options: {
    substantiveDisclosureSignalCount?: number;
    evidenceBoundObservedTopicCount?: number;
    contentCoverageStatus?: "complete" | "partial" | "truncated" | "malformed";
    governingPolicyBodyAssessment?: PolicySurfaceObservation["governingPolicyBodyAssessment"];
  } = {},
): "policy_document" | "policy_index" | "unknown" {
  return assessPolicyDocumentRoleForChildSelection(candidate, selection, options).role;
}

export function assessPolicyDocumentRoleForChildSelection(
  candidate: PolicySurfaceCandidate,
  selection: { fetchCandidates: PolicySurfaceCandidate[]; observedChildCandidates: PolicySurfaceCandidate[] },
  options: {
    substantiveDisclosureSignalCount?: number;
    evidenceBoundObservedTopicCount?: number;
    contentCoverageStatus?: "complete" | "partial" | "truncated" | "malformed";
    governingPolicyBodyAssessment?: PolicySurfaceObservation["governingPolicyBodyAssessment"];
  } = {},
): {
  role: "policy_document" | "policy_index" | "unknown";
  reasonCodes: string[];
} {
  if (options.governingPolicyBodyAssessment?.reasonCodes.includes("policy_body_explicitly_excludes_website_visitors")) {
    return { role: "unknown", reasonCodes: ["retained_owned_privacy_document", "policy_body_explicitly_excludes_website_visitors"] };
  }
  if (["california_notice", "notice_at_collection"].includes(candidate.deterministicSurfaceType)) {
    // Regional notices must prove an owned, substantive, completely retained
    // body upstream. A link label or guessed route alone cannot qualify.
    return options.governingPolicyBodyAssessment?.state === "substantive"
      ? { role: "policy_document", reasonCodes: ["substantive_regional_privacy_notice_body_retained"] }
      : { role: "unknown", reasonCodes: ["regional_notice_body_not_verified"] };
  }
  if (candidate.deterministicSurfaceType !== "privacy_policy") {
    return { role: "unknown", reasonCodes: ["non_privacy_surface_document_role_unknown"] };
  }
  const body=options.governingPolicyBodyAssessment;
  const nonPolicyRole = nonPolicyDocumentReason({ url: candidate.normalizedUrl, linkText: candidate.linkText });
  if (nonPolicyRole) return { role: "unknown", reasonCodes: [nonPolicyRole] };
  const disclosureEvidenceUnverified = body?.reasonCodes.includes("policy_body_disclosure_evidence_unverified");
  const retainedChildren = [...selection.fetchCandidates, ...selection.observedChildCandidates];
  const directPrivacyClassification = candidate.deterministicClassifierReasonCodes
    .includes("matched_privacy_policy");
  const fragmentScopedCombinedPrivacyNotice =
    candidate.deterministicClassifierReasonCodes.includes("variant_combined_privacy_terms_surface") &&
    /#(?:privacy|privacy-policy|privacy-notice)(?:$|[/?_-])/i.test(candidate.normalizedUrl);
  if (fragmentScopedCombinedPrivacyNotice && !disclosureEvidenceUnverified) {
    return { role: "policy_document", reasonCodes: ["fragment_scoped_combined_privacy_notice"] };
  }
  const privacyChildren = retainedChildren
    .filter((child) => child.deterministicSurfaceType === "privacy_policy")
    .filter((child) => !isSamePolicyDocumentRoute(candidate.normalizedUrl, child.normalizedUrl));
  const onlyHistoricalPrivacyChildren = privacyChildren.length > 0 && privacyChildren.every((child) => {
    try {
      return /(?:^|[/_.-])(?:archive|archived|history|historical|old|previous|prior|20\d{2})(?:$|[/_.?=&-])/i
        .test(new URL(child.normalizedUrl).pathname);
    } catch {
      return /(?:^|[/_.-])(?:archive|archived|history|historical|old|previous|prior|20\d{2})(?:$|[/_.?=&-])/i
        .test(child.normalizedUrl);
    }
  });
  if (directPrivacyClassification && onlyHistoricalPrivacyChildren && !disclosureEvidenceUnverified) {
    return { role: "policy_document", reasonCodes: ["direct_privacy_document_with_only_historical_children"] };
  }
  if (privacyChildren.some((child) =>
    child.selectionReasonCodes?.includes("latest_dated_privacy_document_link")
  )) {
    return { role: "policy_index", reasonCodes: ["latest_dated_privacy_document_child_selected"] };
  }
  if (privacyChildren.some((child) =>
    child.selectionReasonCodes?.includes("scan_region_policy_route_match")
  )) {
    return { role: "policy_index", reasonCodes: ["scan_region_privacy_document_child_selected"] };
  }
  // A substantive governing notice can legitimately link to multiple regional
  // or topic-specific supplements. Only treat the parent as an index when its
  // own retained text does not already establish multiple row-specific
  // transparency disclosures.
  if ((options.substantiveDisclosureSignalCount ?? 0) >= 2) {
    return { role: "policy_document", reasonCodes: ["multiple_substantive_disclosure_signals_retained"] };
  }
  if (options.governingPolicyBodyAssessment?.state === "substantive") {
    return {
      role: "policy_document",
      reasonCodes: [
        "governing_policy_body_evidence_retained",
        ...(privacyChildren.length > 0
          ? ["substantive_policy_retains_supplemental_privacy_links"]
          : []),
      ],
    };
  }
  if (privacyChildren.some((child) =>
    child.selectionReasonCodes?.includes("website_privacy_notice_for_scanned_site")
  )) {
    return { role: "policy_index", reasonCodes: ["website_privacy_notice_child_selected"] };
  }
  const evidenceBoundSubstantivePolicy =
    (options.evidenceBoundObservedTopicCount ?? 0) >= 3 &&
    options.contentCoverageStatus !== "malformed" &&
    isExactPolicyDocumentCandidate(candidate);
  if (evidenceBoundSubstantivePolicy) {
    return {
      role: "policy_document",
      reasonCodes: [
        "evidence_bound_substantive_policy_document",
        ...(privacyChildren.length > 0
          ? ["substantive_policy_retains_supplemental_privacy_links"]
          : []),
      ],
    };
  }
  const privacyChildCount = privacyChildren.length;
  if (privacyChildCount >= 2) {
    return { role: "policy_index", reasonCodes: ["multiple_distinct_privacy_document_children_retained"] };
  }
  if (disclosureEvidenceUnverified) {
    return { role: "unknown", reasonCodes: ["retained_document_has_no_substantive_privacy_body"] };
  }
  if(body && body.state!=="substantive" && body.canonicalContextTermCount<2 &&
      (options.substantiveDisclosureSignalCount??body.substantiveDisclosureSignalCount)===0 &&
      (options.evidenceBoundObservedTopicCount??body.evidenceBoundObservedTopicCount)===0) {
    return {role:"unknown",reasonCodes:["retained_document_has_no_substantive_privacy_body"]};
  }
  return {
    role: "policy_document",
    reasonCodes: privacyChildCount === 1
      ? ["single_supplemental_privacy_child_retained"]
      : ["direct_privacy_document_without_index_evidence"],
  };
}

function isSamePolicyDocumentRoute(parentUrl: string, childUrl: string): boolean {
  try {
    const parent = new URL(parentUrl);
    const child = new URL(childUrl, parent);
    const normalizePath = (value: string) => value.replace(/\/+$/, "") || "/";
    if (parent.origin !== child.origin || normalizePath(parent.pathname) !== normalizePath(child.pathname)) {
      return false;
    }
    const nonLocaleParams = (url: URL) => [...url.searchParams.entries()]
      .filter(([name]) => !/^(?:l|lang|language|locale)$/i.test(name))
      .sort(([leftName, leftValue], [rightName, rightValue]) =>
        leftName.localeCompare(rightName) || leftValue.localeCompare(rightValue)
      );
    return JSON.stringify(nonLocaleParams(parent)) === JSON.stringify(nonLocaleParams(child));
  } catch {
    return false;
  }
}

export function isGdprNoticeSupplementLink(linkText: string, normalizedUrl: string, surroundingTextExcerpt: string): boolean {
  return classifyGdprSupplementLink({
    linkText,
    surroundingText: surroundingTextExcerpt,
    url: normalizedUrl,
  }).likelySupplement;
}

function isSameOriginPolicyPageSupplement(baseUrl: string, candidate: PolicySurfaceCandidate): boolean {
  return candidate.observationOnly || sameOrigin(baseUrl, candidate.normalizedUrl);
}

function candidateKey(candidate: PolicySurfaceCandidate) {
  return candidate.observationOnly && candidate.selector
    ? `${candidate.normalizedUrl}#${candidate.selector}`
    : candidate.normalizedUrl;
}

function isHighValuePolicySupplement(candidate: PolicySurfaceCandidate): boolean {
  if (!candidate.fetchable && !candidate.observationOnly) {
    return false;
  }
  if (candidate.deterministicScore < 0.5) {
    return false;
  }
  return [
    "privacy_policy",
    "cookie_policy",
    "your_privacy_choices",
    "do_not_sell_or_share",
    "consent_preferences",
    "cookie_settings",
    "notice_at_collection",
    "california_notice",
    "ai_disclosure",
    "terms",
  ].includes(candidate.deterministicSurfaceType);
}

function californiaDocumentPriority(candidate: PolicySurfaceCandidate): number {
  return ["california_notice", "notice_at_collection"].includes(candidate.deterministicSurfaceType) ||
    candidate.deterministicSurfaceType === "privacy_policy" && candidate.traversalDepth === 1 && /california|ccpa|ca-consumer-privacy/.test(safeUrlPath(candidate.normalizedUrl).toLowerCase()) ? 0 : 1;
}

function surfacePriority(surfaceType: PolicySurfaceObservation["surfaceType"]): number {
  const index = [
    "privacy_policy",
    "cookie_policy",
    "your_privacy_choices",
    "do_not_sell_or_share",
    "consent_preferences",
    "cookie_settings",
    "notice_at_collection",
    "california_notice",
    "accessibility_statement",
    "terms",
    "ai_disclosure",
  ].indexOf(surfaceType);
  return index >= 0 ? index : 999;
}

async function rankCandidatesWithRequiredNano(
  input: PolicySurfaceScannerInput,
  candidates: PolicySurfaceCandidate[],
  signal: AbortSignal | undefined = input.signal,
): Promise<PolicySurfaceCandidate[]> {
  const cmpConfig = candidates.filter(candidate => candidate.cmpDiscovery?.some(item => item.source === "cmp_config") && !candidate.clickable);
  if (cmpConfig.length > 0) {
    const other = candidates.filter(candidate => !cmpConfig.includes(candidate));
    const ranked = other.length ? await rankCandidatesWithRequiredNano(input, other, signal) : [];
    return prioritizePolicyCandidateEvaluation([...ranked, ...cmpConfig]);
  }
  if (input.enableNanoPolicyAssist === false) {
    throw new Error("Nano policy assist cannot be disabled for policy-surface link discovery.");
  }
  if (!input.nanoAssistProvider?.classifyLinks) {
    throw new Error("Nano policy assist is required for policy-surface link discovery but no Nano link classification provider is configured.");
  }

  const byId = new Map(candidates.map((candidate) => [candidate.candidateId, candidate]));
  const assistId = `nano_policy_links_${stableHash(input.normalizedUrl)}`;
  const result = await input.nanoAssistProvider.classifyLinks({
    assistId,
    pageUrl: input.normalizedUrl,
    candidates,
    signal,
  });
  const rankedIds = new Set<string>();
  for (const ranked of result.rankedCandidates) {
    const candidate = byId.get(ranked.candidateId);
    if (candidate && nanoRankedCandidateHasDirectSurfaceEvidence(candidate, ranked)) {
      rankedIds.add(ranked.candidateId);
      candidate.assisted = ranked;
      candidate.rankedFromCommonPath = candidate.discoveryMethod === "guessed_common_path";
      candidate.deterministicSurfaceType = ranked.likelySurfaceType;
      if (!candidate.rankedFromCommonPath &&
          !["footer_link", "header_link", "page_text_link"].includes(candidate.discoveryMethod)) {
        candidate.discoveryMethod = "nano_assisted_link_classification";
      }
    }
  }
  const protectedDeterministicIds = new Set(
    [...byId.values()]
      .filter((candidate) =>
        !isObviousCommercePolicyFalsePositive(candidate) &&
        (["california_notice", "notice_at_collection"].includes(candidate.deterministicSurfaceType) && candidate.deterministicMatchStrength === "direct" || isExactPolicyDocumentCandidate(candidate) ||
          (candidate.seedSource === "prior_scan_hint" &&
            candidate.deterministicSurfaceType === "privacy_policy" &&
            candidate.fetchable &&
            !candidate.observationOnly)),
      )
      .map((candidate) => candidate.candidateId),
  );
  return [...byId.values()]
    .filter((candidate) =>
      !isObviousCommercePolicyFalsePositive(candidate) &&
      (protectedDeterministicIds.has(candidate.candidateId) ||
        (rankedIds.has(candidate.candidateId) &&
          candidate.assisted?.shouldFetch !== false &&
          candidate.assisted?.likelySurfaceType !== "unknown")),
    )
    .sort((left, right) =>
      (left.assisted?.priorityRank ?? 999) - (right.assisted?.priorityRank ?? 999) ||
      (right.assisted?.confidence ?? 0) - (left.assisted?.confidence ?? 0) ||
      left.normalizedUrl.localeCompare(right.normalizedUrl),
    );
}

function nanoRankedCandidateHasDirectSurfaceEvidence(
  candidate: PolicySurfaceCandidate,
  ranked: NanoLinkClassificationResult["rankedCandidates"][number],
): boolean {
  if (ranked.shouldFetch === false || ranked.likelySurfaceType === "unknown") {
    return false;
  }

  const directClassification = classifySurface({
    linkText: candidate.linkText,
    url: candidate.normalizedUrl,
  });

  return directClassification.surfaceType === ranked.likelySurfaceType &&
    directClassification.score >= 0.5;
}

async function maybeExtractTopics(
  input: PolicySurfaceScannerInput,
  candidate: PolicySurfaceCandidate,
  facts: { title?: string; excerpt: string; deterministicTopics: PolicySurfaceObservation["observedTopics"] },
): Promise<AssistedPolicyFacts | undefined> {
  if (!input.enableNanoPolicyAssist || !input.nanoAssistProvider?.extractTopics) {
    return undefined;
  }
  throwIfAborted(input.signal);
  if (deadlineRemainingMs(input.absoluteDeadlineAtMs) <= 10) {
    return undefined;
  }
  const assistId = `nano_policy_topics_${stableHash(candidate.normalizedUrl)}`;
  const result = await input.nanoAssistProvider.extractTopics({
    assistId,
    surfaceUrl: candidate.normalizedUrl,
    surfaceType: candidate.deterministicSurfaceType,
    title: facts.title,
    excerpt: facts.excerpt,
    deterministicTopicHits: facts.deterministicTopics,
    signal: input.signal,
  });
  return {
    observedTopics: result.observedTopics,
    article13DisclosureSignals: result.article13DisclosureSignals ?? [],
    discardedArticle13DisclosureSignals: result.discardedArticle13DisclosureSignals ?? [],
    gdprTransparencyTopicCandidates: [],
    retainedArticle13SectionEvidence: [],
    mentionedVendors: result.mentionedVendors,
    mentionedPurposes: result.mentionedPurposes,
    mentionedRights: result.mentionedRights,
    mentionedControls: result.mentionedControls,
    confidence: result.confidence,
    keywords: [],
    assistMetadata: [{
      assistId,
      modelAssistProvider: "nano",
      assistType: "topic_extraction",
      inputEvidenceRefs: [],
      inputExcerptIds: [],
      outputSchemaVersion: "policy-assist.v1",
      confidence: result.confidence,
      uncertaintyNotes: result.uncertaintyNotes ?? [],
      evidenceRefs: [],
      usedForFinalFinding: false,
    }],
  };
}

function observationFromCandidate(
  candidate: PolicySurfaceCandidate,
  input: Partial<PolicySurfaceObservation> & { status: PolicySurfaceObservation["status"]; confidence: number },
): PolicySurfaceObservation {
  const nanoMetadata: PolicySurfaceObservation["assistMetadata"] = candidate.assisted
    ? [{
      assistId: `nano_policy_links_${stableHash(candidate.normalizedUrl)}`,
      modelAssistProvider: "nano",
      assistType: "link_classification",
      inputEvidenceRefs: [],
      inputExcerptIds: [],
      outputSchemaVersion: "policy-assist.v1",
      confidence: candidate.assisted.confidence,
      uncertaintyNotes: candidate.assisted.uncertaintyNotes ?? [],
      evidenceRefs: [],
      usedForFinalFinding: false,
    }]
    : [];
  const reviewSelectionMetadata: PolicySurfaceObservation["assistMetadata"] = candidate.reviewSelection
    ? [{
      assistId: candidate.reviewSelection.assistId,
      modelAssistProvider: "mini",
      modelAssistRole: "review",
      assistType: "link_classification",
      inputEvidenceRefs: [],
      inputExcerptIds: [],
      outputSchemaVersion: "privacy-index-child-selection.v1",
      confidence: candidate.reviewSelection.confidence,
      uncertaintyNotes: candidate.reviewSelection.uncertaintyNotes ?? [],
      evidenceRefs: [],
      usedForFinalFinding: false,
    }]
    : [];
  const linkObservationState = candidate.observationOnly || candidate.clickable
    ? "observed" as const
    : "candidate" as const;
  const fetchedButNotUsable = input.status === "failed" && [
    "consent_settings_shell",
    "insufficient_policy_text",
    "low_quality_access_challenge",
    "soft_404",
  ].includes(input.fetchFailureReason ?? "");
  const documentFetchState = input.status === "fetched" || fetchedButNotUsable
    ? "fetched" as const
    : input.status === "failed"
      ? "failed" as const
      : input.status === "skipped_budget"
        ? "skipped_budget" as const
        : "not_attempted" as const;
  const documentEvaluationState = input.status === "fetched"
    ? "usable" as const
    : input.fetchFailureReason === "low_quality_access_challenge"
      ? "blocked" as const
      : input.fetchFailureReason === "insufficient_policy_text" ||
          input.fetchFailureReason === "consent_settings_shell" ||
          input.fetchFailureReason === "soft_404"
        ? "insufficient" as const
        : "not_attempted" as const;
  const directlyLinkedFromScannedPage =
    (candidate.traversalDepth ?? 0) === 0 &&
    ["footer_link", "header_link", "page_text_link"].includes(candidate.discoveryMethod) &&
    linkObservationState === "observed";
  return {
    observationId: `policy_surface_${stableHash(candidate.normalizedUrl)}`,
    californiaChoiceBarrier: input.californiaChoiceBarrier,
    sourceScanner: SOURCE_SCANNER,
    scenario: SCENARIO,
    consentStateAtTime: "not_applicable",
    surfaceType: candidate.deterministicSurfaceType,
    url: candidate.url,
    normalizedUrl: candidate.normalizedUrl,
    linkText: candidate.linkText,
    linkVisibility: candidate.linkVisibility,
    accessibleNameSource: candidate.accessibleNameSource,
    linkSourcePageUrl: candidate.linkSourcePageUrl,
    parentObservationId: candidate.parentObservationId,
    parentSurfaceUrl: candidate.parentSurfaceUrl,
    traversalDepth: candidate.traversalDepth ?? 0,
    selectionReasonCodes: input.selectionReasonCodes ?? candidate.selectionReasonCodes ?? [],
    selector: candidate.selector,
    surroundingTextExcerpt: candidate.surroundingTextExcerpt,
    discoveryMethod: candidate.discoveryMethod,
    cmpDiscovery: candidate.cmpDiscovery,
    status: input.status,
    linkObservationState,
    documentFetchState,
    documentEvaluationState,
    documentOwnerEntity: input.documentOwnerEntity,
    targetRelationship: input.targetRelationship,
    ownershipConfidence: input.ownershipConfidence,
    ownershipReasonCodes: input.ownershipReasonCodes ?? [],
    contentCoverage: input.contentCoverage,
    documentTextCoverage: input.documentTextCoverage,
    documentRole: input.documentRole,
    documentRoleReasonCodes: input.documentRoleReasonCodes ?? [],
    governingPolicyBodyAssessment: input.governingPolicyBodyAssessment,
    governingPolicySelection: input.governingPolicySelection,
    httpStatus: input.httpStatus,
    finalUrl: input.finalUrl,
    redirectChain: input.redirectChain ?? [],
    documentFormat: input.documentFormat,
    contentType: input.contentType,
    compressedSizeBytes: input.compressedSizeBytes,
    decompressedSizeBytes: input.decompressedSizeBytes,
    fetchFailureReason: input.fetchFailureReason,
    matchedLocale: candidate.deterministicMatchedLocale,
    classifierProvenance: candidate.deterministicClassifierProvenance,
    classifierReasonCodes: candidate.deterministicClassifierReasonCodes.slice(0, 16),
    fetchable: candidate.fetchable,
    clickable: candidate.clickable,
    mayLeadToConsentControls: candidate.mayLeadToConsentControls,
    title: input.title,
    retrievedAt: input.retrievedAt,
    effectiveDate: input.effectiveDate,
    directlyLinkedFromScannedPage: input.directlyLinkedFromScannedPage ?? directlyLinkedFromScannedPage,
    documentLanguage: input.documentLanguage,
    translationApplied: input.translationApplied ?? false,
    translationTargetLanguage: input.translationTargetLanguage,
    textExcerpt: input.textExcerpt,
    boundedTextExcerptIds: input.boundedTextExcerptIds ?? [],
    observedTopics: input.observedTopics ?? [],
    article13DisclosureSignals: input.article13DisclosureSignals ?? [],
    gdprTransparencyTopicCandidates: input.gdprTransparencyTopicCandidates ?? [],
    discardedArticle13DisclosureSignals: input.discardedArticle13DisclosureSignals ?? [],
    retainedPolicySections: input.retainedPolicySections ?? [],
    policyCookieDisclosures: input.policyCookieDisclosures ?? [],
    retainedArticle13SectionEvidence: input.retainedArticle13SectionEvidence ?? [],
    gdprTransparencyTopicCoverageDiagnostics:
      input.gdprTransparencyTopicCoverageDiagnostics ?? [],
    mentionedVendors: input.mentionedVendors ?? [],
    mentionedPurposes: input.mentionedPurposes ?? [],
    mentionedRights: input.mentionedRights ?? [],
    mentionedControls: input.mentionedControls ?? [],
    lastUpdatedText: input.lastUpdatedText,
    confidence: input.confidence,
    directVsInferred: candidate.assisted || candidate.reviewSelection ? "mixed" : "direct",
    evidenceRefs: input.evidenceRefs ?? [],
    artifactRefs: input.artifactRefs ?? [],
    assistMetadata: [...nanoMetadata, ...reviewSelectionMetadata, ...(input.assistMetadata ?? [])],
  };
}

function isDirectlyLinkedPolicyCandidate(candidate: PolicySurfaceCandidate): boolean {
  return (candidate.traversalDepth ?? 0) === 0 &&
    ["footer_link", "header_link", "page_text_link"].includes(candidate.discoveryMethod) &&
    (candidate.clickable || candidate.observationOnly);
}

function normalizedEntityToken(value: string | undefined): string | undefined {
  const title = normalizeWhitespace(value ?? "");
  if (/^[a-z]{2}(?:-[a-z]{2})?\s*[|–—]/i.test(title)) return undefined;
  // A recognized policy heading is a document type, not an owner identity.
  const parts = title.split(/\s+[|–—-]\s+/).filter(part => {
    const match = classifyPrivacySurface({linkText: part});
    return match.matchedTerm?.trim().toLowerCase() !== part.trim().toLowerCase();
  });
  const normalized = parts.join(" ")
    .replace(/\b(?:privacy|data protection|cookie)\s+(?:policy|notice|statement)\b/gi, " ")
    .replace(/[|–—].*$/, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  if (/^[a-z]{2}(?:\s+[a-z]{2})?$/i.test(normalized)) {
    return undefined;
  }
  return normalized.length >= 2 ? normalized.slice(0, 240) : undefined;
}

/**
 * The retained Armor All international footer declares Energizer Auto as the
 * trademark owner and links to this notice. Energizer Holdings lists Armor All
 * among its brands and Energizer Auto, Inc. in its FY26 Exhibit 21.
 * https://energizerholdings.com/brands/
 * https://www.sec.gov/Archives/edgar/data/1632790/000163279026000113/exhibit21fy26listofsubsidi.htm
 *
 * Bind the reviewed EEA controller declaration to the exact normalized body.
 * A later notice can change its website scope or introduce an override.
 */
function reviewedArmorAllPolicyOwnership(
  candidate: PolicySurfaceCandidate,
  targetUrl: string,
  finalUrl: string,
  title: string | undefined,
  text: string,
): ReturnType<typeof classifyPolicyDocumentOwnership> | undefined {
  const source = "https://armorall.com/intl/";
  const notice = "https://energizergrouplegal.com/Energizer-Privacy-Notice-USA.html";
  if ((targetUrl !== "https://armorall.com/" && targetUrl !== source) ||
      candidate.linkSourcePageUrl !== source || candidate.normalizedUrl !== notice || finalUrl !== notice ||
      !hasExplicitFooterPrivacyLabel(candidate) || candidate.linkVisibility !== "visible" ||
      !candidate.accessibleNameSource || candidate.accessibleNameSource === "none" ||
      title !== "Energizer Privacy Notice") return undefined;

  const normalizedText = normalizeWhitespace(text);
  if (normalizedText.length !== 15_986 ||
      sha256Text(normalizedText) !== "985bd6f632e2395e31fc27eee026d66b5b9a050dc86c9f8358dbbae70b2ba687") return undefined;

  return {
    documentOwnerEntity: "Energizer Holdings, Inc.",
    targetRelationship: "first_party_brand",
    ownershipConfidence: 0.95,
    ownershipReasonCodes: ["cross_site_document", "reviewed_armor_all_energizer_eea_notice.v1"],
  };
}

export function classifyPolicyDocumentOwnership(input: {
  directlyLinkedFromScannedPage?: boolean;
  linkSourcePageUrl?: string;
  documentTitle?: string;
  documentUrl: string;
  observedAt?: string;
  targetUrl: string;
  text: string;
}): Pick<
  PolicySurfaceObservation,
  "documentOwnerEntity" | "targetRelationship" | "ownershipConfidence" | "ownershipReasonCodes"
> {
  const targetSite = getRegistrableDomainFromUrl(input.targetUrl);
  const directlyLinkedFromTarget = input.directlyLinkedFromScannedPage === true &&
    (!input.linkSourcePageUrl || Boolean(targetSite &&
      getRegistrableDomainFromUrl(input.linkSourcePageUrl) === targetSite));
  const documentSite = getRegistrableDomainFromUrl(input.documentUrl);
  const documentHost = (() => {
    try {
      return new URL(input.documentUrl).hostname.replace(/^www\./, "");
    } catch {
      return documentSite ?? undefined;
    }
  })();
  const titleEntity = normalizedEntityToken(input.documentTitle);
  const documentEntity = titleEntity ?? documentHost;

  if (targetSite && documentSite && targetSite === documentSite) {
    return {
      documentOwnerEntity: documentEntity ?? targetSite,
      targetRelationship: "target_controller",
      ownershipConfidence: 0.98,
      ownershipReasonCodes: ["same_registrable_domain_as_scan_target"],
    };
  }

  const targetBrand = targetSite?.split(".")[0]?.replace(/[-_]+/g, " ");
  const localizedScope = classifyLocalizedPolicyControllerScope({ targetUrl: input.targetUrl, text: input.text });
  if (localizedScope) return {
    documentOwnerEntity: localizedScope.ownerEntity,
    targetRelationship: "first_party_brand",
    ownershipConfidence: 0.86,
    ownershipReasonCodes: ["cross_site_document", localizedScope.reasonCode, `controller_scope_locale:${localizedScope.locale}`],
  };
  const documentBrand = documentSite?.split(".")[0]?.replace(/[-_]+/g, " ");
  const ownershipExcerpt = boundedOwnershipEvidenceText({
    documentTitle: input.documentTitle,
    documentBrand,
    targetBrand,
    text: input.text,
  });
  const targetNamed = targetBrand ? brandNamedInText(targetBrand, ownershipExcerpt) : false;
  const documentNamed = documentBrand ? brandNamedInText(documentBrand, ownershipExcerpt) : false;
  const targetNamedInTitle = targetBrand
    ? brandNamedInText(targetBrand, input.documentTitle ?? "")
    : false;
  const controllerLanguage =
    /\b(?:data controller|controller of (?:your|the) (?:personal )?data|responsible for (?:processing|this (?:policy|notice))|this (?:privacy )?(?:policy|notice) applies to|(?:members?|companies|entities)\b.{0,120}\bcontrol(?:s|led|ling)?\b.{0,80}\b(?:information|personal data)|which\b.{0,80}\b(?:entity|member|company)\b.{0,80}\bcontrol(?:s|led|ling)?\b)\b/i
      .test(ownershipExcerpt) ||
    classifyGdprTransparencyTopics({ text: ownershipExcerpt }).matches.some((match) =>
      match.topic === "controller_contact"
    );
  const targetNamedInCorporateFamily = targetBrand
    ? new RegExp(
      `(?:\\b(?:its|our|the)\\s+(?:subsidiaries|affiliates)\\b.{0,240}\\b${escapeRegExp(targetBrand)}\\b|` +
        `\\bfamily of (?:companies|brands)\\b.{0,240}\\b${escapeRegExp(targetBrand)}\\b|` +
        `\\b${escapeRegExp(targetBrand)}\\b.{0,120}\\b(?:is|as|,)?\\s*(?:an?\\s+)?(?:subsidiary|affiliate)\\b)`,
      "i",
    ).test(ownershipExcerpt)
    : false;
  const corporatePolicyScope =
    /\b(?:privacy )?(?:policy|notice)\b.{0,160}\bappl(?:y|ies) to\b.{0,180}\b(?:websites?|sites?|applications?|services?)\b.{0,120}\b(?:we|our (?:group|companies|entities|affiliates?))\b.{0,80}\b(?:operate|own|provide|control)|\b(?:websites?|sites?|applications?|services?)\b.{0,120}\b(?:operated|owned|provided|controlled) by\b.{0,100}\b(?:us|our (?:group|companies|entities|affiliates?))\b|\bwhen you (?:use|visit)\b.{0,180}\bour (?:websites?|sites?|apps?|applications?)\b.{0,300}\b(?:our businesses|our services|services)\b/i
      .test(ownershipExcerpt);
  const targetBrandRouteBound = (() => {
    if (!targetBrand) {
      return false;
    }
    const targetToken = targetBrand.replace(/[^a-z0-9]+/gi, "").toLowerCase();
    if (targetToken.length < 4) {
      return false;
    }
    try {
      const documentUrl = new URL(input.documentUrl);
      return [...documentUrl.searchParams.entries()].some(([key, value]) => {
        if (!/^(?:brand[a-z0-9_-]*|intake|product|service|site)$/i.test(key)) return false;
        const valueToken = value.replace(/[^a-z0-9]+/gi, "").toLowerCase();
        if (valueToken === targetToken) return true;
        const suffix = valueToken.slice(targetToken.length);
        return valueToken.startsWith(targetToken) &&
          ["app", "apps", "digital", "network", "networks", "service", "services"].includes(suffix);
      });
    } catch {
      return false;
    }
  })();

  if (targetNamed && controllerLanguage) {
    return {
      documentOwnerEntity: documentEntity ?? targetBrand,
      targetRelationship: "first_party_brand",
      ownershipConfidence: 0.78,
      ownershipReasonCodes: [
        "cross_site_document",
        "target_brand_named_in_controller_context",
      ],
    };
  }

  if (targetNamedInCorporateFamily && corporatePolicyScope) {
    return {
      documentOwnerEntity: documentEntity ?? documentSite ?? undefined,
      targetRelationship: "first_party_brand",
      ownershipConfidence: 0.86,
      ownershipReasonCodes: [
        "cross_site_document",
        "target_brand_named_in_corporate_family",
        "corporate_policy_scope_applies_to_operated_sites",
      ],
    };
  }

  if (targetBrandRouteBound && (controllerLanguage || directlyLinkedFromTarget)) {
    return {
      documentOwnerEntity: documentEntity ?? documentSite ?? undefined,
      targetRelationship: "first_party_brand",
      ownershipConfidence: 0.86,
      ownershipReasonCodes: [
        "cross_site_document",
        "target_brand_exact_policy_route_binding",
        ...(controllerLanguage ? ["corporate_policy_controller_language"] : []),
        ...(directlyLinkedFromTarget
          ? ["direct_target_link_to_brand_bound_policy_route"]
          : []),
      ],
    };
  }

  if (
    directlyLinkedFromTarget &&
    targetNamed &&
    targetNamedInTitle &&
    /(?:privacy|privacypolicy|data-protection|datenschutz|privacidad|confidentialit|polityka-prywatnosci)/i
      .test(`${input.documentTitle ?? ""} ${input.documentUrl}`)
  ) {
    return {
      documentOwnerEntity: documentEntity ?? targetBrand,
      targetRelationship: "first_party_brand",
      ownershipConfidence: 0.84,
      ownershipReasonCodes: [
        "cross_site_document",
        "direct_target_link",
        "target_brand_named_in_policy_title_and_body",
      ],
    };
  }

  if (documentSite && targetSite && documentSite !== targetSite && documentNamed && !targetNamed) {
    return {
      documentOwnerEntity: documentEntity ?? documentSite,
      targetRelationship: "service_provider",
      ownershipConfidence: controllerLanguage ? 0.94 : 0.86,
      ownershipReasonCodes: [
        "cross_registrable_domain",
        "document_brand_named_without_target_brand",
        ...(controllerLanguage ? ["document_brand_controller_language"] : []),
      ],
    };
  }

  return {
    documentOwnerEntity: documentEntity,
    targetRelationship: "unknown",
    ownershipConfidence: 0.45,
    ownershipReasonCodes: ["document_ownership_not_deterministically_attributed"],
  };
}

function brandNamedInText(brand: string, text: string): boolean {
  const brandToken = brand.normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
  if (brandToken.length < 3) return false;
  if (brandToken.length < 4) {
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(brandToken)}(?=$|[^\\p{L}\\p{N}])`, "iu")
      .test(text.normalize("NFKC"));
  }
  const textToken = text.normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
  return textToken.includes(brandToken);
}

function boundedOwnershipEvidenceText(input: {
  documentTitle?: string;
  documentBrand?: string;
  targetBrand?: string;
  text: string;
}): string {
  const normalized = normalizeWhitespace(input.text);
  const windows = [
    normalized.slice(0, 6_000),
    normalized.slice(-3_000),
  ];
  for (const brand of [input.targetBrand, input.documentBrand]) {
    if (!brand) continue;
    const index = normalized.toLocaleLowerCase().indexOf(brand.toLocaleLowerCase());
    if (index < 0) continue;
    windows.push(normalized.slice(Math.max(0, index - 1_500), index + brand.length + 2_500));
  }
  return normalizeWhitespace(`${input.documentTitle ?? ""} ${uniqueStrings(windows).join(" ")}`)
    .slice(0, 16_000);
}

function policyContentCoverage(input: {
  extractedSections: PolicySurfaceObservation["retainedPolicySections"];
  retainedSections: PolicySurfaceObservation["retainedPolicySections"];
  sourceText: string;
}) {
  const limitationKeys = [
    input.sourceText.length >= MAX_FETCHED_TEXT_CHARS
      ? "policy_source_text_reached_retention_limit"
      : null,
    input.extractedSections.length > input.retainedSections.length
      ? "policy_section_inventory_bounded"
      : null,
    input.extractedSections.some((section) => section.extractionState === "truncated")
      ? "policy_section_text_bounded"
      : null,
    input.retainedSections.some((section) => section.quality === "limited")
      ? "limited_policy_sections_retained"
      : null,
  ].filter((value): value is string => value !== null);
  const truncated = limitationKeys.some((key) =>
    key === "policy_source_text_reached_retention_limit" ||
    key === "policy_section_inventory_bounded" ||
    key === "policy_section_text_bounded"
  );
  const partial = !truncated && (
    input.retainedSections.length === 0 ||
    input.retainedSections.every((section) => section.quality !== "strong")
  );
  return {
    status: truncated ? "truncated" as const : partial ? "partial" as const : "complete" as const,
    sourceTextChars: input.sourceText.length,
    extractedSectionCount: input.extractedSections.length,
    retainedSectionCount: input.retainedSections.length,
    retainedTableRowCount: input.retainedSections.filter((section) =>
      /\btable\b|(?:name|provider|purpose|duration)\s*\|/i.test(section.heading)
    ).length,
    limitationKeys,
  };
}

const GDPR_TRANSPARENCY_COVERAGE_TOPICS: Article13DisclosureType[] = [
  "controller_contact",
  "processing_purposes",
  "legal_basis",
  "recipients_or_vendor_categories",
  "data_retention",
  "data_subject_rights",
  "international_transfers",
  "dpo_contact",
  "supervisory_authority",
  "automated_decision_making_or_profiling",
];

export function buildGdprTransparencyTopicCoverageDiagnostics(input: {
  contentCoverage: NonNullable<PolicySurfaceObservation["contentCoverage"]>;
  documentRole: NonNullable<PolicySurfaceObservation["documentRole"]>;
  documentTextCoverage?: PolicySurfaceObservation["documentTextCoverage"];
  ownership: Pick<
    PolicySurfaceObservation,
    "targetRelationship" | "ownershipConfidence" | "ownershipReasonCodes"
  >;
  sectionEvidence: PolicySurfaceObservation["retainedArticle13SectionEvidence"];
}): PolicySurfaceObservation["gdprTransparencyTopicCoverageDiagnostics"] {
  const targetOwned = input.ownership.targetRelationship === "target_controller" ||
    input.ownership.targetRelationship === "first_party_brand";
  const documentCoverageComplete =
    input.documentRole === "policy_document" &&
    targetOwned &&
    input.contentCoverage.status === "complete" &&
    hasCompletePolicySourceCoverage(input.documentTextCoverage);

  return GDPR_TRANSPARENCY_COVERAGE_TOPICS.map((topic) => {
    const evidenceRows = input.sectionEvidence.filter((evidence) => evidence.coverageArea === topic);
    const evidence = evidenceRows.find(candidate => candidate.signalObserved === "observed" && candidate.sectionExtractionState === "complete" && !candidate.extractionLimitation && candidate.selectedEvidenceStrength === "strong" && /^[a-f0-9]{64}$/.test(candidate.evidenceTextSha256 ?? "") && /^[a-f0-9]{64}$/.test(candidate.sourceDocumentTextSha256 ?? "")) ?? evidenceRows.find((candidate) =>
      candidate.signalObserved === "observed" &&
      /^[a-f0-9]{64}$/.test(candidate.evidenceTextSha256 ?? "") &&
      /^[a-f0-9]{64}$/.test(candidate.sourceDocumentTextSha256 ?? "")
    ) ?? evidenceRows.find((candidate) => candidate.signalObserved === "observed") ?? evidenceRows[0];
    const evidenceBoundObserved =
      evidence?.signalObserved === "observed" &&
      /^[a-f0-9]{64}$/.test(evidence.evidenceTextSha256 ?? "") &&
      /^[a-f0-9]{64}$/.test(evidence.sourceDocumentTextSha256 ?? "");
    // Positive evidence is scoped to the selected complete section. An unrelated
    // bounded section cannot veto it; whole-document absence coverage is separate.
    const completeObservedSection = evidenceBoundObserved &&
      evidence?.sectionExtractionState === "complete" && !evidence.extractionLimitation &&
      evidence.selectedEvidenceStrength === "strong" && targetOwned &&
      input.documentRole === "policy_document" && input.documentTextCoverage?.status === "complete";
    const reasonCodes = uniqueStrings([
      evidenceBoundObserved ? "row_specific_disclosure_observed" : null,
      evidenceBoundObserved ? "evidence_hash_binding_verified" : null,
      completeObservedSection ? "complete_selected_section_retained" : null,
      evidence?.signalObserved === "observed" && !evidenceBoundObserved
        ? "observed_candidate_missing_evidence_hash_binding"
        : null,
      !evidence || evidence.signalObserved !== "observed"
        ? "row_specific_disclosure_not_confirmed"
        : null,
      input.documentRole !== "policy_document"
        ? `document_role_${input.documentRole}`
        : null,
      !targetOwned ? "policy_document_target_ownership_unverified" : null,
      input.contentCoverage.status !== "complete"
        ? `policy_content_coverage_${input.contentCoverage.status}`
        : null,
      input.documentTextCoverage?.status !== "complete"
        ? `policy_document_text_coverage_${input.documentTextCoverage?.status ?? "unavailable"}`
        : null,
      input.documentTextCoverage?.pdfSourceCoverage?.status !== undefined && input.documentTextCoverage.pdfSourceCoverage.status !== "complete"
        ? `policy_pdf_source_coverage_${input.documentTextCoverage.pdfSourceCoverage.status}` : null,
    ].filter((value): value is string => value !== null)).slice(0, 16);

    return {
      contractVersion: "gdpr_transparency_topic_coverage_diagnostic.v2" as const,
      topic,
      evaluationState: evidenceBoundObserved ? "observed" as const : "unknown" as const,
      coverageState: documentCoverageComplete || completeObservedSection ? "complete" as const : "limited" as const,
      documentRetentionState: input.documentTextCoverage?.status ?? "unavailable" as const,
      sectionExtractionState: evidence?.sectionExtractionState ?? input.contentCoverage.status,
      evidenceSectionSha256: evidenceBoundObserved ? evidence?.evidenceTextSha256 : undefined,
      sourceDocumentSha256: evidenceBoundObserved ? evidence?.sourceDocumentTextSha256 : undefined,
      sectionExtractionMethod: evidenceBoundObserved ? evidence?.sectionExtractionMethod : undefined,
      reasonCodes,
    };
  });
}

function classifySurface(input: {
  linkText?: string | null;
  url?: string | null;
  title?: string | null;
  surroundingText?: string | null;
  localeHints?: SupportedPrivacyEvidenceLocale[];
}): {
  surfaceType: PolicySurfaceObservation["surfaceType"];
  score: number;
  keywords: string[];
  matchedConcept?: string;
  matchedLocale?: SupportedPrivacyEvidenceLocale;
  matchStrength?: PrivacySurfaceMatchStrength;
  classifierReasonCodes: string[];
  classifierProvenance: "privacy_surface_classifier.v1";
  classifierVariant?: string;
} {
  const classification: PrivacySurfaceClassification = classifyPrivacySurface(input);
  return {
    surfaceType: classification.surfaceType,
    score: classification.confidence,
    keywords: classification.reasonCodes,
    matchedConcept: classification.matchedTerm ?? classification.variant ?? classification.surfaceType,
    matchedLocale: classification.matchedLocale,
    matchStrength: classification.matchStrength,
    classifierReasonCodes: classification.reasonCodes,
    classifierProvenance: "privacy_surface_classifier.v1",
    classifierVariant: classification.variant,
  };
}

function localeHintsFromDocumentLanguage(
  documentLanguage: string | null | undefined,
): SupportedPrivacyEvidenceLocale[] | undefined {
  const normalized = documentLanguage?.trim().toLowerCase().replace(/_/g, "-");
  if (!normalized) return undefined;
  const baseLocale = normalized.split("-", 1)[0];
  return baseLocale && isSupportedPrivacyEvidenceLocale(baseLocale) ? [baseLocale] : undefined;
}

function isPreferenceControlSurface(surfaceType: PolicySurfaceObservation["surfaceType"], value: string): boolean {
  if(["privacy_policy","california_notice","notice_at_collection"].includes(surfaceType))return false;
  return isPreferenceControlSurfaceType(surfaceType) ||
    isPreferenceControlSurfaceType(classifySurface({ linkText: value }).surfaceType);
}

function isObservationOnlyPreferenceControl(surfaceType: PolicySurfaceObservation["surfaceType"], value: string): boolean {
  if(["privacy_policy","california_notice","notice_at_collection"].includes(surfaceType))return false;
  return isObservationOnlyPreferenceControlSurfaceType(surfaceType) ||
    isObservationOnlyPreferenceControlSurfaceType(classifySurface({ linkText: value }).surfaceType);
}

function isPreferenceControlSurfaceType(surfaceType: PolicySurfaceObservation["surfaceType"]): boolean {
  return [
    "consent_preferences",
    "cookie_settings",
    "your_privacy_choices",
    "do_not_sell_or_share",
  ].includes(surfaceType);
}

function isObservationOnlyPreferenceControlSurfaceType(surfaceType: PolicySurfaceObservation["surfaceType"]): boolean {
  return [
    "consent_preferences",
    "cookie_settings",
  ].includes(surfaceType);
}

function classifierCandidateFields(classification: ReturnType<typeof classifySurface>): Pick<
  PolicySurfaceCandidate,
  | "deterministicMatchedConcept"
  | "deterministicMatchedLocale"
  | "deterministicMatchStrength"
  | "deterministicClassifierReasonCodes"
  | "deterministicClassifierProvenance"
> {
  return {
    deterministicMatchedConcept: classification.matchedConcept,
    deterministicMatchedLocale: classification.matchedLocale,
    deterministicMatchStrength: classification.matchStrength,
    deterministicClassifierReasonCodes: classification.classifierReasonCodes,
    deterministicClassifierProvenance: classification.classifierProvenance,
  };
}

export function extractPolicyFacts(text: string): PolicyFacts {
  const textQuality = assessPolicyTextQuality(text);
  if (!textQuality.usable) {
    const gdprTransparencyTopicCandidates = textQuality.reason === "low_quality_access_challenge"
      ? []
      : gdprTransparencyTopicCandidatesFromText(text);
    if (gdprTransparencyTopicCandidates.length > 0) {
      return {
        ...emptyPolicyFacts(),
        gdprTransparencyTopicCandidates,
        confidence: 0.62,
      };
    }
    return emptyPolicyFacts();
  }
  const rules: Array<[PolicySurfaceObservation["observedTopics"][number], RegExp, string]> = [
    ["cookies", /\bcookies?\b/i, "cookies"],
    ["analytics", /\banalytics?\b/i, "analytics"],
    ["advertising", /\badvertis/i, "advertising"],
    ["targeted_advertising", /targeted advertising|interest-based advertising/i, "targeted advertising"],
    ["sale_or_share", /\bsale\b|\bshare\b/i, "sale/share"],
    ["do_not_sell_or_share", /do not sell|do not share/i, "do not sell/share"],
    ["global_privacy_control", /global privacy control|\bGPC\b|opt[-\s]?out preference signal/i, "global privacy control"],
    ["california_privacy_rights", /\b(?:CCPA|CPRA|California Consumer Privacy Act|California Privacy Rights Act|California privacy rights|privacy rights (?:of|for) California (?:residents|consumers)|California(?: and other state)? (?:residents|consumers) (?:may|can|have the right to) (?:access|delete|correct|opt out|request))\b/i, "california privacy rights"],
    ["notice_at_collection", /notice at collection|notice of collection|(?:information we collect|categories of personal information)[\s\S]{0,1200}(?:business purposes|commercial purpose|categories of sources)/i, "notice at collection"],
    ["sensitive_personal_information", /sensitive personal information/i, "sensitive personal information"],
    ["profiling_or_automated_decision_making", /profiling|automated decision/i, "profiling"],
    ["session_replay_or_behavioral_analytics", /session replay|behavioral analytics/i, "session replay"],
    ["third_party_disclosures", /third parties|third-party|partners/i, "third parties"],
    ["vendor_list", /vendor list|service providers|processors/i, "vendor list"],
    ["consent_withdrawal", /withdraw consent|opt out|opt-out/i, "consent withdrawal"],
    ["cookie_settings", /cookie settings|cookie preferences|manage preferences/i, "cookie settings"],
    ["data_retention", /retain|retention/i, "data retention"],
    ["controller_contact", /controller|privacy@|contact us|data protection officer|\bdpo\b/i, "controller/contact"],
    ["processing_purposes", /purpose|why we process|use your (?:personal )?(?:data|information)|process(?:ing)? (?:your )?(?:personal )?(?:data|information)/i, "processing purposes"],
    ["legal_basis", /legal basis|lawful basis|legitimate interests?|contractual necessity|public interest|vital interests?/i, "legal basis"],
    ["recipients_or_vendor_categories", /recipients|service providers|processors|partners|third parties|third-party/i, "recipients"],
    ["data_subject_rights", /right to access|right to delete|right to erasure|right to rectification|right to object|data subject rights|exercise (?:your )?rights/i, "data subject rights"],
    ["international_transfers", /international transfer|transfer (?:your )?(?:personal )?(?:data|information).{0,80}(?:outside|to)|(?:third parties|service providers?|business partners?|processors?|vendors?|recipients?).{0,180}outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)|standard contractual clauses|adequacy decision/i, "international transfers"],
    ["dpo_contact", /data protection officer|\bdpo\b/i, "DPO"],
    ["supervisory_authority", /supervisory authority|data protection authority|lodge a complaint|complain to (?:a )?(?:regulator|authority)/i, "supervisory authority"],
    ["ai_generated_content", /ai-generated|generated by ai/i, "ai generated content"],
    ["ai_features", /artificial intelligence|\bAI\b/i, "ai features"],
    ["contact_privacy", /privacy@|contact us/i, "contact privacy"],
    ["accessibility", /accessibility/i, "accessibility"],
  ];
  const matchedRules = rules.filter(([, pattern]) => pattern.test(text));
  const observedTopics = unique(matchedRules.map(([topic]) => topic));
  const keywords = matchedRules.map(([, , keyword]) => keyword);
  const vendors = knownVendorMentions(text);
  const legacyArticle13Signals = article13SignalsFromText(text);
  const article13Signals = mergeArticle13DisclosureSignals({
    ...emptyPolicyFacts(),
    article13DisclosureSignals: legacyArticle13Signals.article13DisclosureSignals,
    discardedArticle13DisclosureSignals: legacyArticle13Signals.discardedArticle13DisclosureSignals,
  }, undefined);
  return {
    observedTopics,
    ...article13Signals,
    gdprTransparencyTopicCandidates: gdprTransparencyTopicCandidatesFromText(text),
    retainedArticle13SectionEvidence: [],
    mentionedVendors: vendors,
    mentionedPurposes: unique(observedTopics.filter((topic) => ["analytics", "advertising", "targeted_advertising"].includes(topic))),
    mentionedRights: unique(observedTopics.filter((topic) => ["california_privacy_rights", "do_not_sell_or_share"].includes(topic))),
    mentionedControls: unique(observedTopics.filter((topic) => ["global_privacy_control", "cookie_settings", "consent_withdrawal"].includes(topic))),
    confidence: observedTopics.length > 0 || vendors.length > 0 ? 0.76 : 0.45,
    keywords,
  };
}

export function gdprTransparencyTopicCandidatesFromText(text: string): PolicySurfaceObservation["gdprTransparencyTopicCandidates"] {
  const classification = classifyGdprTransparencyTopics({
    // Policy fetch and rendered-text inputs are already bounded by the scanner's
    // 500k text limits. Classify that bounded source directly so canonical locale
    // phrases near the end of a long policy are not lost to the English-oriented
    // Nano analysis packet. The classifier retains only bounded native excerpts.
    text,
  });
  return qualifyDpoMatchesAgainstSource(classification.matches, text, false).map((match) => ({
    topic: match.topic,
    status: "diagnostic_only" as const,
    evidenceText: match.evidenceExcerpt.slice(0, 640),
    confidence: match.confidence,
    classifierProvenance: match.classifierProvenance,
    matchedLocale: match.matchedLocale,
    matchedTerm: match.matchedTerm,
    matchStrength: match.matchStrength,
    classifierReasonCodes: match.reasonCodes,
    productionCredit: false as const,
  }));
}

export function gdprTransparencyTopicCandidatesFromRetainedPolicySections(
  sections: Array<Pick<RetainedPolicySection, "heading" | "textExcerpt"> & Partial<Pick<RetainedPolicySection, "extractionMethod">>>,
): PolicySurfaceObservation["gdprTransparencyTopicCandidates"] {
  const sectionCandidates = sections
    .filter((section) => section.textExcerpt.length >= 80)
    .flatMap((section) => qualifyDpoMatchesAgainstSource(classifyGdprTransparencyTopics({
      section: {
        body: section.textExcerpt,
        // Visible-text windows already contain their source headings. Adding
        // an extracted heading here can duplicate fragments in a quotation.
        heading: section.extractionMethod?.startsWith("html_") || !section.extractionMethod
          ? section.heading
          : undefined,
      },
    }).matches, section.textExcerpt, true))
    .map(gdprTransparencyTopicCandidateFromMatch);
  return mergeGdprTransparencyTopicCandidates([], sectionCandidates);
}

function qualifyDpoMatchesAgainstSource(
  matches: GdprTransparencyTopicMatch[], source: string, boundedSection: boolean,
): GdprTransparencyTopicMatch[] {
  if (!matches.some(match => match.topic === "dpo_contact") || !OVERSIGHT_AUTHORITY_INTRO.test(source)) return matches;
  const own = ownDpoContactInMixedAuthoritySection({ textExcerpt: source });
  if (own) {
    return [...matches.filter(match => match.topic !== "dpo_contact"),
      ...classifyGdprTransparencyTopics({ text: own }).matches.filter(match => match.topic === "dpo_contact")];
  }
  const normalized = normalizeWhitespace(source);
  return matches.filter(match => {
    if (match.topic !== "dpo_contact") return true;
    if (boundedSection) return false;
    const excerpt = normalizeWhitespace(match.evidenceExcerpt), start = normalized.indexOf(excerpt);
    return start < 0 || !OVERSIGHT_AUTHORITY_INTRO.test(normalized.slice(Math.max(0, start - 400), start + excerpt.length));
  });
}

function gdprTransparencyTopicCandidateFromMatch(
  match: GdprTransparencyTopicMatch,
): PolicySurfaceObservation["gdprTransparencyTopicCandidates"][number] {
  return {
    topic: match.topic,
    status: "diagnostic_only" as const,
    evidenceText: match.evidenceExcerpt.slice(0, 640),
    confidence: match.confidence,
    classifierProvenance: match.classifierProvenance,
    matchedLocale: match.matchedLocale,
    matchedTerm: match.matchedTerm,
    matchStrength: match.matchStrength,
    classifierReasonCodes: match.reasonCodes,
    productionCredit: false as const,
  };
}

const GDPR_TRANSPARENCY_MATCH_STRENGTH_RANK = {
  weak: 1,
  contextual: 2,
  equivalent: 3,
  direct: 4,
} as const;

function shouldReplaceGdprTransparencyTopicCandidate(
  retained: PolicySurfaceObservation["gdprTransparencyTopicCandidates"][number],
  candidate: PolicySurfaceObservation["gdprTransparencyTopicCandidates"][number],
) {
  const retainedEvidenceUsable = sharedArticle13DisclosureRejectReason(
    retained.evidenceText,
    retained.topic,
    { mode: "multilingual_classifier" },
  ) === null;
  const candidateEvidenceUsable = sharedArticle13DisclosureRejectReason(
    candidate.evidenceText,
    candidate.topic,
    { mode: "multilingual_classifier" },
  ) === null;
  if (candidateEvidenceUsable !== retainedEvidenceUsable) {
    return candidateEvidenceUsable;
  }
  const retainedStrength = GDPR_TRANSPARENCY_MATCH_STRENGTH_RANK[retained.matchStrength];
  const candidateStrength = GDPR_TRANSPARENCY_MATCH_STRENGTH_RANK[candidate.matchStrength];
  if (candidateStrength !== retainedStrength) {
    return candidateStrength > retainedStrength;
  }
  if (candidate.confidence !== retained.confidence) {
    return candidate.confidence > retained.confidence;
  }
  if (candidate.matchedTerm.length !== retained.matchedTerm.length) {
    return candidate.matchedTerm.length > retained.matchedTerm.length;
  }
  return candidate.evidenceText.length > retained.evidenceText.length;
}

export function mergeGdprTransparencyTopicCandidates(
  primary: PolicySurfaceObservation["gdprTransparencyTopicCandidates"],
  supplemental: PolicySurfaceObservation["gdprTransparencyTopicCandidates"],
): PolicySurfaceObservation["gdprTransparencyTopicCandidates"] {
  const merged = new Map<PolicySurfaceObservation["gdprTransparencyTopicCandidates"][number]["topic"], PolicySurfaceObservation["gdprTransparencyTopicCandidates"][number]>();
  for (const candidate of [...primary, ...supplemental]) {
    const retained = merged.get(candidate.topic);
    if (!retained || shouldReplaceGdprTransparencyTopicCandidate(retained, candidate)) {
      merged.set(candidate.topic, candidate);
    }
  }
  return [...merged.values()];
}

function emptyPolicyFacts(): PolicyFacts {
  return {
    observedTopics: [],
    article13DisclosureSignals: [],
    discardedArticle13DisclosureSignals: [],
    gdprTransparencyTopicCandidates: [],
    retainedArticle13SectionEvidence: [],
    mentionedVendors: [],
    mentionedPurposes: [],
    mentionedRights: [],
    mentionedControls: [],
    confidence: 0.2,
    keywords: [],
  };
}

function knownVendorMentions(text: string): string[] {
  const vendors = [
    "Google Analytics",
    "Google Ads",
    "DoubleClick",
    "Meta",
    "Facebook Pixel",
    "Microsoft Clarity",
    "Hotjar",
    "FullStory",
    "TikTok",
    "LinkedIn",
    "Adobe",
    "Amazon Ads",
    "LiveRamp",
    "The Trade Desk",
    "Criteo",
    "Lotame",
    "Taboola",
    "Outbrain",
    "Quantcast",
    "OneTrust",
    "Cookiebot",
    "Didomi",
    "TrustArc",
  ];
  return vendors.filter((vendor) => new RegExp(`\\b${escapeRegExp(vendor)}\\b`, "i").test(text));
}

type RetainedPolicySection = PolicySurfaceObservation["retainedPolicySections"][number];
type RetainedArticle13SectionEvidence = PolicySurfaceObservation["retainedArticle13SectionEvidence"][number];
type Article13DisclosureType = PolicySurfaceObservation["article13DisclosureSignals"][number]["disclosureType"];

const ARTICLE13_SECTION_PROFILES: Array<{
  disclosureType: Article13DisclosureType;
  headingPatterns: RegExp[];
  textPatterns: RegExp[];
  observedPattern: RegExp;
  partialPattern?: RegExp;
  subjectScope?: "controller";
}> = [
  {
    disclosureType: "data_retention",
    headingPatterns: [/retaining your information/i, /retention/i],
    textPatterns: [/retain/i, /retained/i, /retention/i, /deleted?/i, /deletion/i, /anonymi[sz]ed?/i, /remove/i, /expires?/i, /kept for/i, /keep (?:your )?(?:personal )?(?:data|information) for as long as (?:we )?(?:need|require)/i, /legal purposes/i, /fraud and abuse prevention/i],
    observedPattern: /(?:retain|retained).{0,220}(?:as long as necessary|required by law|legal purposes|fraud|abuse|different periods)|keep (?:your )?(?:personal )?(?:data|information) for as long as (?:we )?(?:need|require)|deleted? or anonymi[sz]ed|kept until you remove|retention period|retention criteria/i,
  },
  {
    disclosureType: "data_subject_rights",
    headingPatterns: [/your privacy controls/i, /exporting.*deleting/i, /privacy controls/i],
    textPatterns: [/update/i, /manage/i, /export/i, /delete/i, /download a copy/i, /request/i, /remove content/i, /my activity/i, /google takeout/i, /privacy controls/i, /applicable law/i, /European Union or United Kingdom data protection law/i],
    observedPattern: /(?:right to|rights? to|data subject rights|exercise (?:your )?rights|request to (?:access|correct|delete|remove)|download a copy|google takeout|my activity|European Union or United Kingdom data protection law)/i,
    partialPattern: /(?:update|manage|export|delete|request|remove|download|access|correct|object|restrict|privacy controls)/i,
  },
  {
    disclosureType: "international_transfers",
    headingPatterns: [/data transfers?/i, /international transfers?/i],
    textPatterns: [/servers around the world/i, /processed? outside (?:your )?country/i, /outside (?:of )?the country where you live/i, /outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)/i, /data transfers? to third countr(?:y|ies)/i, /third countr(?:y|ies)/i, /legal frameworks? relating to the transfer of data/i, /data protection laws vary/i, /agreements?.{0,180}(?:protect|safeguard)/i, /adequacy/i, /Article 45|Art\.\s*45/i, /Article 46|Art\.\s*46/i, /safeguards/i, /EU-U\.S\. Data Privacy Framework/i, /UK Extension/i, /Swiss-U\.S\./i],
    observedPattern: /servers around the world|processed? (?:on servers )?outside (?:your )?country|outside (?:of )?the country where you live|data transfers? to third countr(?:y|ies)|(?:we may |we |may )?transfer (?:your )?(?:personal )?(?:data|information).{0,220}(?:located )?outside (?:of )?(?:your |the )?(?:country|jurisdiction|eea|european economic area|uk|united kingdom|eu|european union)|(?:personal data|personal information|information|data).{0,160}(?:transferred|processed|stored|accessed).{0,180}(?:united states|usa|other jurisdictions|other countries|outside)|(?:third parties|service providers?|business partners?|processors?|vendors?|recipients?).{0,220}outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)|agreements?.{0,220}(?:personal information|personal data|data|information).{0,220}(?:protect|protected|safeguard|outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union))|legal frameworks? relating to the transfer of data|data protection laws vary|adequacy decision|(?:Article|Art\.)\s*45|(?:Article|Art\.)\s*46|appropriate safeguards|EU-U\.S\. Data Privacy Framework|UK Extension|Swiss-U\.S\.|standard contractual clauses/i,
  },
  {
    disclosureType: "supervisory_authority",
    headingPatterns: [/compliance (?:and|&) cooperation with regulators/i, /regulators/i, /complaints?/i],
    textPatterns: [/formal written complaints?/i, /complaints?/i, /regulatory authorities/i, /local data protection authorities/i, /supervisory authority/i, /data protection authority/i, /unresolved complaints?/i, /resolve/i],
    observedPattern: /lodge a complaint|complain to (?:a )?(?:supervisory|data protection) authority|complain to (?:the )?information commissioner['’]s office|supervisory authority|data protection authority/i,
    partialPattern: /formal written complaints?|regulatory authorities|local data protection authorities|unresolved complaints?|resolve/i,
  },
  {
    disclosureType: "dpo_contact",
    subjectScope: "controller",
    headingPatterns: [/contact/i, /European requirements/i, /data protection/i],
    textPatterns: [/privacy office/i, /data protection office/i, /data protection officer/i, /\bdpo\b/i, /contact (?:google|us)/i, /questions about this policy/i, /Google LLC/i, /Google Ireland Limited/i],
    observedPattern: /data protection officer|\bdpo\b/i,
    partialPattern: /privacy office|data protection office|contact (?:google|us)|questions about this policy|Google LLC|Google Ireland Limited/i,
  },
  {
    disclosureType: "controller_contact",
    subjectScope: "controller",
    headingPatterns: [/contact/i, /European requirements/i, /information on (?:the )?controller/i, /controller/i],
    textPatterns: [/\bcontroller\b/i, /Art\.?\s*4.{0,24}(?:No\.?\s*)?7\s+GDPR/i, /\bE-?Mail\s*:/i, /contact Google/i, /contact us/i, /questions about this (?:privacy )?policy/i, /privacy officer/i, /privacy office/i, /data protection office/i, /data protection officer/i, /Google LLC/i, /Google Ireland Limited/i],
    observedPattern: /information on (?:the )?controller|data controller|\bcontroller\b|Art\.?\s*4.{0,24}(?:No\.?\s*)?7\s+GDPR|privacy@|contact (?:us|our privacy team).{0,120}(?:privacy|data protection)|(?:questions about this (?:privacy )?policy|contact us).{0,260}(?:privacy officer|privacy office|privacy contact|postal address|mailing address|attention:?\s*privacy officer)|(?:postal address|mailing address|attention:?\s*privacy officer).{0,260}(?:privacy officer|privacy office|privacy contact|questions about this (?:privacy )?policy)/i,
    partialPattern: /Google LLC|Google Ireland Limited|contact Google|questions about this (?:privacy )?policy|privacy officer|privacy office|data protection office/i,
  },
  {
    disclosureType: "processing_purposes",
    headingPatterns: [
      /processing purposes?/i,
      /purposes? of processing/i,
      /why we (?:collect|use|process)/i,
      /what do we use (?:your )?(?:personal )?(?:data|information) for/i,
      /contact form|appointments?|request by (?:e-?mail|telephone|fax)|online application/i,
    ],
    textPatterns: [
      /purposes?/i,
      /why we (?:collect|use|process)/i,
      /what do we use (?:your )?(?:personal )?(?:data|information) for/i,
      /we (?:collect|use|process|store).{0,120}(?:to|for)/i,
      /(?:data|information|details|application documents).{0,120}(?:used|processed|collected|stored).{0,120}(?:to|for)/i,
    ],
    observedPattern: /purposes? of processing|processing purposes?|why we (?:collect|use|process)|what do we use (?:your )?(?:personal )?(?:data|information) for|we (?:collect|use|process|store).{0,120}(?:to|for)|(?:data|information|details|application documents).{0,120}(?:used|processed|collected|stored).{0,120}(?:to|for)/i,
  },
  {
    disclosureType: "legal_basis",
    headingPatterns: [/legal basis/i, /lawful basis/i, /European requirements/i],
    textPatterns: [/Article 6/i, /legitimate interests/i, /consent/i, /contract/i, /legal obligation/i, /public task/i, /vital interests/i, /required by law/i],
    observedPattern: /legal basis|lawful basis|Article 6|Art\.?\s*6|legitimate interests?|performance of (?:a )?contract|contractual necessity|legal obligation|public task|vital interests/i,
    partialPattern: /required by law|consent/i,
  },
  {
    disclosureType: "recipients_or_vendor_categories",
    headingPatterns: [/recipients?/i, /service providers?/i, /processors?/i, /sharing/i],
    textPatterns: [/recipients?/i, /service providers?/i, /processors?/i, /affiliates?/i, /third parties/i],
    observedPattern: /recipients? of (?:personal )?(?:data|information)|categories of recipients?|service providers?.{0,160}(?:process|receive|access)|processors?.{0,160}(?:personal )?(?:data|information)|share.{0,180}(?:personal data|personal information|information|data)?.{0,180}(?:affiliates?|third parties|service providers?|analytics providers?|advertising networks?|social networks?|platforms?|governmental authorities)|(?:personal data|personal information|information|data).{0,140}(?:shared|disclosed|provided).{0,180}(?:affiliates?|third parties|service providers?|analytics providers?|advertising networks?|social networks?|platforms?|governmental authorities)/i,
  },
  {
    disclosureType: "automated_decision_making_or_profiling",
    headingPatterns: [/automated systems/i, /profiling/i, /automated decision/i],
    textPatterns: [/automated systems/i, /algorithms?/i, /recognize patterns/i, /personalized ads/i, /customi[sz]ed search results/i, /tailored/i],
    observedPattern: /solely automated|automated decision(?:-making| making)?.{0,160}(?:legal or similarly significant effects|meaningful information about the logic involved)/i,
    partialPattern: /automated systems|algorithms?|recognize patterns|personalized ads|customi[sz]ed search results|tailored|personalization/i,
  },
];

function withSectionArticle13Evidence(
  facts: PolicyFacts,
  sectionEvidence: RetainedArticle13SectionEvidence[],
): PolicyFacts {
  if (sectionEvidence.length === 0) {
    return facts;
  }
  const sectionSignals = sectionEvidence.flatMap((evidence) => {
    if (evidence.signalObserved === "not_confirmed") {
      return [];
    }
    return [{
      disclosureType: evidence.coverageArea,
      status: evidence.signalObserved,
      evidenceText: completePolicyExcerpt(evidence.selectedPolicySectionExcerpt, 640),
      confidence: confidenceForArticle13DisclosureSignal(
        evidence.coverageArea,
        evidence.signalObserved === "observed" ? "observed" : "partial",
        evidence.selectedPolicySectionExcerpt,
      ),
      source: "deterministic" as const,
      selectedPolicySectionHeading: evidence.selectedPolicySectionHeading,
      selectedPolicySectionExcerpt: evidence.selectedPolicySectionExcerpt,
      selectedPolicySectionUrl: evidence.selectedPolicySectionUrl,
      evidenceSource: evidence.evidenceSource,
      selectedEvidenceStrength: evidence.selectedEvidenceStrength,
    }];
  });
  return {
    ...facts,
    article13DisclosureSignals: mergeArticle13DisclosureSignals({
      ...facts,
      article13DisclosureSignals: [
        ...facts.article13DisclosureSignals.filter((signal) =>
          !sectionSignals.some((section) => section.disclosureType === signal.disclosureType &&
            (section.status === "observed" || signal.status !== "observed"))),
        ...sectionSignals,
      ],
    }, undefined).article13DisclosureSignals,
    retainedArticle13SectionEvidence: sectionEvidence,
  };
}

export function policyFactsForFetchedDocument(
  facts: PolicyFacts,
  sectionEvidence: RetainedArticle13SectionEvidence[],
  options: { allowLegacyArticle13Extraction: boolean },
): PolicyFacts {
  if (options.allowLegacyArticle13Extraction) {
    return withSectionArticle13Evidence(facts, sectionEvidence);
  }
  return {
    ...emptyPolicyFacts(),
    gdprTransparencyTopicCandidates: facts.gdprTransparencyTopicCandidates,
    confidence: facts.gdprTransparencyTopicCandidates.length > 0 ? Math.max(0.62, facts.confidence) : facts.confidence,
    keywords: facts.keywords,
  };
}

function mergePolicyFacts(
  deterministic: PolicyFacts,
  assisted: AssistedPolicyFacts | undefined,
): PolicyFacts {
  if (!assisted) {
    return deterministic;
  }
  return {
    observedTopics: unique([...deterministic.observedTopics, ...assisted.observedTopics]),
    ...mergeArticle13DisclosureSignals(deterministic, assisted),
    gdprTransparencyTopicCandidates: deterministic.gdprTransparencyTopicCandidates,
    retainedArticle13SectionEvidence: deterministic.retainedArticle13SectionEvidence,
    mentionedVendors: unique([...deterministic.mentionedVendors, ...assisted.mentionedVendors]),
    mentionedPurposes: unique([...deterministic.mentionedPurposes, ...assisted.mentionedPurposes]),
    mentionedRights: unique([...deterministic.mentionedRights, ...assisted.mentionedRights]),
    mentionedControls: unique([...deterministic.mentionedControls, ...assisted.mentionedControls]),
    confidence: Math.max(deterministic.confidence, assisted.confidence),
    keywords: deterministic.keywords,
  };
}

function article13SignalsFromText(text: string): Pick<PolicyFacts, "article13DisclosureSignals" | "discardedArticle13DisclosureSignals"> {
  const normalizedText = normalizeWhitespace(decodeBasicHtmlEntities(text));
  if (!assessPolicyTextQuality(normalizedText).usable) {
    return {
      article13DisclosureSignals: [],
      discardedArticle13DisclosureSignals: [],
    };
  }
  const rules: Array<{
    disclosureType: PolicySurfaceObservation["article13DisclosureSignals"][number]["disclosureType"];
    pattern: RegExp;
    partialPattern?: RegExp;
    excerptPatterns: RegExp[];
    maxEvidenceChars?: number;
  }> = [
    {
      disclosureType: "controller_contact",
      pattern: /(?:data controller|controller|privacy@|contact (?:us|our privacy team)|privacy office|data protection officer|\bdpo\b)/i,
      partialPattern: /(?:Google LLC|Google Ireland Limited|contact Google|questions about (?:this )?(?:policy|privacy)|data protection office|privacy questions)/i,
      excerptPatterns: [/data controller/i, /controller/i, /Google LLC/i, /Google Ireland Limited/i, /contact Google/i, /questions about (?:this )?(?:policy|privacy)/i, /privacy@/i, /privacy office/i, /data protection office/i, /data protection officer/i, /\bdpo\b/i],
    },
    {
      disclosureType: "processing_purposes",
      pattern: /(?:purpose(?:s)? (?:of|for|we|to)|why we process|we (?:use|process) (?:your )?(?:personal )?(?:data|information) (?:to|for)|(?:use|processing) of (?:your )?(?:personal )?(?:data|information)|provide (?:our )?services|personalize (?:content|services|experience))/i,
      excerptPatterns: [/purpose(?:s)? (?:of|for|we|to)/i, /why we process/i, /we (?:use|process) (?:your )?(?:personal )?(?:data|information) (?:to|for)/i, /(?:use|processing) of (?:your )?(?:personal )?(?:data|information)/i, /provide (?:our )?services/i, /personalize (?:content|services|experience)/i],
    },
    {
      disclosureType: "legal_basis",
      pattern: /(?:legal basis|lawful basis|legitimate interests?|consent|performance of (?:a )?contract|contractual necessity|legal obligation|public task|public interest|vital interests?)/i,
      excerptPatterns: [/legal basis/i, /lawful basis/i, /legitimate interests?/i, /consent/i, /performance of (?:a )?contract/i, /contractual necessity/i, /legal obligation/i, /public task/i, /public interest/i, /vital interests?/i],
    },
    {
      disclosureType: "recipients_or_vendor_categories",
      pattern: /(?:recipients|service providers|processors|vendors?|partners|affiliates|third parties|third-party|advertising partners?|analytics providers?)/i,
      excerptPatterns: [/recipients/i, /service providers/i, /processors/i, /vendors?/i, /partners/i, /affiliates/i, /third parties/i, /third-party/i, /advertising partners?/i, /analytics providers?/i],
    },
    {
      disclosureType: "data_retention",
      pattern: /(?:retention period|retention criteria|storage period|retain.{0,120}(?:as long as necessary|required by law|for the purposes|until|unless|legal purposes|fraud|abuse)|retained.{0,120}(?:as long as necessary|required by law|legal purposes|fraud|abuse)|(?:do not|don['’]t|will not|won['’]t) keep (?:your )?(?:personal )?(?:data|information).{0,80}(?:longer than (?:is )?necessary|beyond what is necessary)|keep your (?:personal )?(?:data|information).{0,120}(?:as long as necessary|required by law|for)|stored for|kept for|as long as necessary|delete (?:it|them|the data|personal data|personal information|your information) after|deleted? or anonymi[sz]ed|expires?)/i,
      partialPattern: /(?:retention period|retention criteria|retain.{0,120}(?:as long as necessary|required by law|for the purposes|until|unless|legal purposes|fraud|abuse)|retained.{0,120}(?:as long as necessary|required by law|legal purposes|fraud|abuse)|(?:do not|don['’]t|will not|won['’]t) keep (?:your )?(?:personal )?(?:data|information).{0,80}(?:longer than (?:is )?necessary|beyond what is necessary)|keep your (?:personal )?(?:data|information).{0,120}(?:as long as necessary|required by law|for)|stored for|kept for|expires?)/i,
      excerptPatterns: [/retain.{0,120}(?:as long as necessary|required by law|for the purposes|until|unless|legal purposes|fraud|abuse)/i, /retained.{0,120}(?:as long as necessary|required by law|legal purposes|fraud|abuse)/i, /(?:do not|don['’]t|will not|won['’]t) keep (?:your )?(?:personal )?(?:data|information).{0,80}(?:longer than (?:is )?necessary|beyond what is necessary)/i, /retention period/i, /retention criteria/i, /storage period/i, /keep your (?:personal )?(?:data|information).{0,120}(?:as long as necessary|required by law|for)/i, /stored for/i, /kept for/i, /as long as necessary/i, /delete (?:it|them|the data|personal data|personal information|your information) after/i, /deleted? or anonymi[sz]ed/i, /expires?/i, /retain/i, /retention/i],
    },
    {
      disclosureType: "data_subject_rights",
      pattern: /(?:your privacy controls.{0,250}(?:review|update|activity controls|ad settings|personalization settings|my activity)|exporting.*deleting.{0,250}(?:export|delete|remove|google takeout)|right to (?:access|delete|erase|erasure|rectif|object|restrict|port)|rights? to (?:access|delete|erase|erasure|rectif|object|restrict|port)|data subject rights|exercise (?:your )?rights|download a copy|export (?:your )?(?:data|information)|Google Takeout|My Activity|delete (?:your )?(?:data|information|account)|remove (?:content|data|information)|request to (?:remove|delete|access|correct))/i,
      excerptPatterns: [/your privacy controls.{0,250}(?:review|update|activity controls|ad settings|personalization settings|my activity)/i, /exporting.*deleting.{0,250}(?:export|delete|remove|google takeout)/i, /right to (?:access|delete|erase|erasure|rectif|object|restrict|port)/i, /rights? to (?:access|delete|erase|erasure|rectif|object|restrict|port)/i, /data subject rights/i, /exercise (?:your )?rights/i, /download a copy/i, /export (?:your )?(?:data|information)/i, /Google Takeout/i, /My Activity/i, /delete (?:your )?(?:data|information|account)/i, /remove (?:content|data|information)/i, /request to (?:remove|delete|access|correct)/i],
    },
    {
      disclosureType: "international_transfers",
      pattern: /(?:data transfers?.{0,320}(?:servers around the world|outside (?:of )?the country|legal frameworks?|data privacy frameworks?|safeguards)|international transfer|cross-border transfer|standard contractual clauses|adequacy decision|servers around the world|processed? (?:on servers )?outside (?:your )?country|outside (?:of )?the country where you live|(?:third parties|service providers?|business partners?|processors?|vendors?|recipients?).{0,240}outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)|agreements?.{0,240}(?:personal information|personal data|data|information).{0,240}(?:protect|protected|safeguard|outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union))|legal frameworks? relating to the transfer of data|data protection laws vary|outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)|third countr(?:y|ies)|data privacy framework|\bdpf\b|EU-U\.S\.|UK Extension|Swiss-U\.S\.|privacy shield)/i,
      partialPattern: /transfer (?:your )?(?:personal )?(?:data|information)/i,
      excerptPatterns: [/sometimes (?:they|such third parties|these third parties|service providers|business partners|processors|vendors|recipients).{0,120}outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)/i, /(?:these|such)?\s*(?:third parties|service providers?|business partners?|processors?|vendors?|recipients?).{0,180}outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)/i, /agreements?.{0,240}(?:personal information|personal data|data|information).{0,240}(?:protect|protected|safeguard|outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union))/i, /data transfers?.{0,320}(?:servers around the world|outside (?:of )?the country|legal frameworks?|data privacy frameworks?|safeguards)/i, /servers around the world/i, /processed? (?:on servers )?outside (?:your )?country/i, /outside (?:of )?the country where you live/i, /legal frameworks? relating to the transfer of data/i, /data protection laws vary/i, /data privacy framework/i, /international transfer/i, /cross-border transfer/i, /standard contractual clauses/i, /adequacy decision/i, /outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)/i, /third countr(?:y|ies)/i, /\bdpf\b/i, /EU-U\.S\./i, /UK Extension/i, /Swiss-U\.S\./i, /privacy shield/i, /transfer (?:your )?(?:personal )?(?:data|information)/i],
      maxEvidenceChars: 640,
    },
    {
      disclosureType: "dpo_contact",
      pattern: /(?:data protection officer|\bdpo\b|data protection contact)/i,
      excerptPatterns: [/data protection officer/i, /\bdpo\b/i, /data protection contact/i],
    },
    {
      disclosureType: "supervisory_authority",
      pattern: /(?:(?:lodge|file|submit|make) a complaint.{0,160}(?:supervisory authority|data protection authority|information commissioner['’]s office|regulator|authority)|complain to (?:a )?(?:regulator|authority)|complain to (?:the )?information commissioner['’]s office|supervisory authority|data protection authority|\bico\b|\bcnil\b|\bdpc\b)/i,
      partialPattern: /(?:compliance (?:and|&) cooperation with regulators.{0,320}(?:complaints?|regulatory authorities|local data protection authorities|resolve)|formal written complaints|regulatory authorities|local data protection authorities|unresolved complaints?|regulators?.{0,120}(?:complaints?|authorities|resolve))/i,
      excerptPatterns: [/(?:lodge|file|submit|make) a complaint.{0,160}(?:supervisory authority|data protection authority|information commissioner['’]s office|regulator|authority)/i, /complain to (?:the )?information commissioner['’]s office/i, /complain to (?:a )?(?:regulator|authority)/i, /compliance (?:and|&) cooperation with regulators.{0,320}(?:complaints?|regulatory authorities|local data protection authorities|resolve)/i, /formal written complaints/i, /regulatory authorities/i, /local data protection authorities/i, /unresolved complaints?/i, /supervisory authority/i, /data protection authority/i, /\bico\b/i, /\bcnil\b/i, /\bdpc\b/i],
    },
    {
      disclosureType: "automated_decision_making_or_profiling",
      pattern: /(?:automated decision|solely automated|profiling|meaningful information about the logic)/i,
      partialPattern: /(?:automated systems|algorithms?|recognize patterns|personalized ads|customi[sz]ed search results|tailored|personalization)/i,
      excerptPatterns: [/automated decision/i, /solely automated/i, /profiling/i, /meaningful information about the logic/i, /automated systems/i, /algorithms?/i, /recognize patterns/i, /personalized ads/i, /customi[sz]ed search results/i, /tailored/i, /personalization/i],
    },
  ];
  const article13DisclosureSignals: PolicySurfaceObservation["article13DisclosureSignals"] = [];
  const discardedArticle13DisclosureSignals: PolicySurfaceObservation["discardedArticle13DisclosureSignals"] = [];

  for (const rule of rules) {
    const rawStatus = rule.pattern.test(normalizedText)
      ? "observed" as const
      : rule.partialPattern?.test(normalizedText)
        ? "partial" as const
        : null;
    if (!rawStatus) {
      continue;
    }
    let evidenceText = completePolicyExcerpt(boundedExcerptForPatterns(normalizedText, rawStatus === "partial" && rule.partialPattern
      ? [rule.partialPattern, ...rule.excerptPatterns]
      : rule.excerptPatterns), rule.maxEvidenceChars ?? 320);
    let externalAuthorityOfficer = false;
    if (rule.disclosureType === "dpo_contact" && OVERSIGHT_AUTHORITY_INTRO.test(normalizedText)) {
      const ownContact = ownDpoContactInMixedAuthoritySection({ textExcerpt: normalizedText });
      if (ownContact) evidenceText = completePolicyExcerpt(ownContact, rule.maxEvidenceChars ?? 320);
      else {
        const sourceStart = normalizedText.indexOf(evidenceText);
        // Reattach the original local context lost by legacy quote compaction.
        // Do not reject a whole policy merely because it also names a regulator.
        const sourceContext = sourceStart < 0 ? "" : normalizedText.slice(Math.max(0, sourceStart - 400), sourceStart + evidenceText.length);
        externalAuthorityOfficer = OVERSIGHT_AUTHORITY_INTRO.test(sourceContext);
      }
    }
    const rejectReason = externalAuthorityOfficer
      ? "insufficient_row_specific_terms" as const
      : article13DisclosureRejectReason(evidenceText, rule.disclosureType);
    const confidence = confidenceForArticle13DisclosureSignal(rule.disclosureType, rawStatus, evidenceText);
    const status = rawStatus === "observed" && confidence < 0.74
      ? "partial" as const
      : rawStatus;
    if (rejectReason) {
      discardedArticle13DisclosureSignals.push({
        disclosureType: rule.disclosureType,
        evidenceText,
        rejectReason,
        confidence,
        source: "deterministic" as const,
      });
      continue;
    }
    article13DisclosureSignals.push({
      disclosureType: rule.disclosureType,
      status,
      evidenceText,
      confidence,
      source: "deterministic" as const,
    });
  }

  return {
    article13DisclosureSignals,
    discardedArticle13DisclosureSignals,
  };
}

function confidenceForArticle13DisclosureSignal(
  disclosureType: PolicySurfaceObservation["article13DisclosureSignals"][number]["disclosureType"],
  status: "observed" | "partial",
  evidenceText: string,
) {
  const text = normalizeWhitespace(evidenceText);
  if (status === "partial") {
    return confidenceForPartialArticle13Signal(disclosureType, text);
  }
  switch (disclosureType) {
    case "controller_contact":
      if (/\b(?:data controller|\bcontroller\b|privacy@|contact (?:us|our privacy team).{0,120}(?:privacy|data protection))\b/i.test(text)) return 0.9;
      if (/\b(?:data protection office|privacy office|privacy questions?)\b/i.test(text)) return 0.74;
      return 0.66;
    case "processing_purposes":
      if (/\b(?:purpose(?:s)?|why we (?:process|collect|use)|we (?:use|process|collect) (?:your )?(?:personal )?(?:data|information) (?:to|for))\b/i.test(text)) return 0.88;
      return 0.76;
    case "legal_basis":
      if (/\b(?:legal basis|lawful basis|Article 6|legitimate interests?|performance of (?:a )?contract|contractual necessity|legal obligation|public task|public interest|vital interests?)\b/i.test(text)) return 0.9;
      return 0.7;
    case "recipients_or_vendor_categories":
      if (/\b(?:recipients|service providers|processors|vendors?)\b/i.test(text)) return 0.86;
      return 0.76;
    case "data_retention":
      if (/\b(?:retention period|retention criteria|storage period|retain.{0,120}(?:as long as necessary|required by law|legal purposes|fraud|abuse)|retained.{0,120}(?:as long as necessary|required by law|legal purposes|fraud|abuse)|(?:do not|don['’]t|will not|won['’]t) keep (?:your )?(?:personal )?(?:data|information).{0,80}(?:longer than (?:is )?necessary|beyond what is necessary)|kept for|stored for|no longer needed)\b/i.test(text)) return 0.9;
      if (/\b(?:deleted? or anonymi[sz]ed|expires?)\b/i.test(text)) return 0.76;
      return 0.68;
    case "data_subject_rights": {
      const rightsCount = dataSubjectRightsKeywordCount(text);
      if (rightsCount >= 4 || /\b(?:data subject rights|exercise (?:your )?rights|right to (?:access|delete|erase|erasure|rectif|object|restrict|port)|rights? to (?:access|delete|erase|erasure|rectif|object|restrict|port))\b/i.test(text)) return 0.9;
      if (rightsCount >= 2) return 0.8;
      return 0.68;
    }
    case "international_transfers":
      if (/\b(?:third parties|service providers?|business partners?|processors?|vendors?|recipients?)\b.{0,220}\boutside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)\b/i.test(text) &&
        /\b(?:personal information|personal data|data|information|agreements?|contracts?|safeguards?|protect(?:ed)?)\b/i.test(text)) return 0.9;
      if (/\b(?:standard contractual clauses|adequacy decision|data privacy framework|\bdpf\b|EU-U\.S\.|UK Extension|Swiss-U\.S\.|outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)|third countr(?:y|ies))\b/i.test(text)) return 0.92;
      if (/\b(?:servers around the world|processed? (?:on servers )?outside (?:your )?country|outside (?:of )?the country where you live|cross-border transfer|international transfer)\b/i.test(text)) return 0.84;
      return 0.66;
    case "dpo_contact":
      if (/\b(?:data protection officer|\bdpo\b)\b/i.test(text)) return 0.9;
      return 0.78;
    case "supervisory_authority":
      if (/\b(?:(?:lodge|file|submit|make) a complaint.{0,160}(?:supervisory authority|data protection authority|information commissioner['’]s office|regulator|authority)|complain to (?:a )?(?:supervisory|data protection) authority|complain to (?:the )?information commissioner['’]s office|supervisory authority|data protection authority|\bico\b|\bcnil\b|\bdpc\b)\b/i.test(text)) return 0.9;
      return 0.66;
    case "automated_decision_making_or_profiling":
      if (/\b(?:solely automated|automated decision(?:-making| making)?.{0,160}(?:legal or similarly significant effects|meaningful information about the logic involved))\b/i.test(text)) return 0.9;
      if (/\b(?:automated decision|profiling|meaningful information about the logic)\b/i.test(text)) return 0.76;
      return 0.6;
    default:
      return 0.78;
  }
}

function confidenceForPartialArticle13Signal(
  disclosureType: PolicySurfaceObservation["article13DisclosureSignals"][number]["disclosureType"],
  evidenceText: string,
) {
  switch (disclosureType) {
    case "automated_decision_making_or_profiling":
      return 0.56;
    case "controller_contact":
    case "supervisory_authority":
      return 0.62;
    default:
      return /\b(?:right|rights|legal basis|retention|data transfer|data protection|service providers|processors)\b/i.test(evidenceText)
        ? 0.66
        : 0.58;
  }
}

function mergeArticle13DisclosureSignals(
  deterministic: PolicyFacts,
  assisted: AssistedPolicyFacts | undefined,
): Pick<PolicyFacts, "article13DisclosureSignals" | "discardedArticle13DisclosureSignals"> {
  const byType = new Map<string, PolicySurfaceObservation["article13DisclosureSignals"][number]>();
  const discardedArticle13DisclosureSignals = [...deterministic.discardedArticle13DisclosureSignals];
  for (const signal of [...deterministic.article13DisclosureSignals, ...(assisted?.article13DisclosureSignals ?? [])]) {
    const rejectReason = article13DisclosureRejectReason(
      signal.selectedPolicySectionExcerpt ?? signal.evidenceText ?? "",
      signal.disclosureType,
    );
    if (rejectReason) {
      discardedArticle13DisclosureSignals.push({
        disclosureType: signal.disclosureType,
        evidenceText: signal.evidenceText,
        rejectReason,
        confidence: signal.confidence,
        source: signal.source,
      });
      continue;
    }
    const current = byType.get(signal.disclosureType);
    if (!current || article13SignalIsBetter(signal, current)) {
      byType.set(signal.disclosureType, signal);
    }
  }
  return {
    article13DisclosureSignals: [...byType.values()].slice(0, 12),
    discardedArticle13DisclosureSignals: [
      ...discardedArticle13DisclosureSignals,
      ...(assisted?.discardedArticle13DisclosureSignals ?? [])
    ].slice(0, 24),
  };
}

function article13SignalIsBetter(
  candidate: PolicySurfaceObservation["article13DisclosureSignals"][number],
  current: PolicySurfaceObservation["article13DisclosureSignals"][number],
) {
  if (candidate.status === "observed" && current.status !== "observed") return true;
  if (candidate.status !== "observed" && current.status === "observed") return false;
  if (candidate.confidence !== current.confidence) return candidate.confidence > current.confidence;
  if (candidate.selectedPolicySectionHeading && !current.selectedPolicySectionHeading) return true;
  if (candidate.selectedPolicySectionExcerpt && !current.selectedPolicySectionExcerpt) return true;
  return false;
}

async function resolveOneTrustNoticeDocument(input: {
  html: string;
  baseUrl: string;
  timeoutMs: number;
  depth: number;
  declaredNoticeOnly?: boolean;
  deadlineAtMs?: number;
  signal?: AbortSignal;
}): Promise<{ text: string; html: string } | null> {
  throwIfAborted(input.signal);
  if (input.depth > 2) {
    return null;
  }

  const declaredNoticeUrls = extractOneTrustNoticeUrls(input.html, input.baseUrl);
  if (input.declaredNoticeOnly && declaredNoticeUrls.length !== 1) return null;
  const noticeUrls = declaredNoticeUrls.slice(0, 4);
  for (let index = 0; index < noticeUrls.length; index += 2) {
    throwIfAborted(input.signal);
    if (deadlineRemainingMs(input.deadlineAtMs) <= 10) return null;
    const batch = noticeUrls.slice(index, index + 2);
    const results = await Promise.all(batch.map((noticeUrl) =>
      resolveOneTrustNoticeDocumentFromUrl(input, noticeUrl)
    ));
    const retained = results.find((document): document is { text: string; html: string } => Boolean(document && document.text.length > 500));
    if (retained) {
      return retained;
    }
  }
  return null;
}

async function resolveOneTrustNoticeDocumentFromUrl(
  input: {
    html: string;
    baseUrl: string;
    timeoutMs: number;
    depth: number;
    declaredNoticeOnly?: boolean;
    deadlineAtMs?: number;
    signal?: AbortSignal;
  },
  noticeUrl: string,
): Promise<{ text: string; html: string } | null> {
  throwIfAborted(input.signal);
  const fetched = await fetchText(
    noticeUrl,
    deadlineBoundTimeoutMs(input.timeoutMs, input.deadlineAtMs),
    input.signal,
  );
  if (!fetched.ok || !fetched.text.trim()) {
    return null;
  }
  const payload = parseJsonObject(fetched.text);
  if (!payload) {
    return null;
  }

  const declaredLocale = declaredOneTrustNoticeLocale(input.html, noticeUrl, input.baseUrl);
  let selectedPayload: unknown = payload;
  if (declaredLocale && isPlainObject(payload) && isPlainObject(payload.languages)) {
    const languages = Object.entries(payload.languages).filter(([locale]) => locale.toLowerCase() === declaredLocale);
    // The page explicitly selected a locale: never substitute a different one.
    if (languages.length !== 1 || !isPlainObject(languages[0]?.[1])) return null;
    selectedPayload = languages[0]![1];
  }
  const declaredHtml = extractOneTrustNoticePayloadHtml(selectedPayload);
  const declaredText = htmlToVisibleText(declaredHtml);
  if (declaredText.length > 500 && (
    shouldUseDirectPolicyDocumentText(declaredText) ||
    uniqueStrings(extractPolicyLinksFromHtml(declaredHtml, input.baseUrl)).length > 1
  )) {
    return { text: declaredText, html: declaredHtml };
  }

  const policyUrls = extractOneTrustPolicyUrls(selectedPayload, noticeUrl, !input.declaredNoticeOnly).slice(0, 2);
  // A bounded child may resolve one page-declared JSON pointer and one unique
  // metadata policyUrl. It must not traverse navigation links or another page.
  if (input.declaredNoticeOnly && policyUrls.length > 1) return null;
  for (const policyUrl of policyUrls) {
    throwIfAborted(input.signal);
    if (deadlineRemainingMs(input.deadlineAtMs) <= 10) return null;
    const policy = await fetchText(
      policyUrl,
      deadlineBoundTimeoutMs(input.timeoutMs, input.deadlineAtMs),
      input.signal,
    );
    if (!policy.ok || !policy.text.trim()) {
      continue;
    }
    const policyPayload = parseJsonObject(policy.text);
    if (input.declaredNoticeOnly) {
      const html = policyPayload ? extractOneTrustNoticePayloadHtml(policyPayload) : "";
      const text = htmlToVisibleText(html);
      return text.length > 500 ? { text, html } : null;
    }
    if (policyPayload) {
      // The payload selected by the page's OneTrust pointer is authoritative
      // when it already contains a substantive policy. Links inside that
      // policy often lead to audience-specific or jurisdictional supplements
      // and must not replace the selected governing document.
      const policyText = extractOneTrustNoticePayloadText(policyPayload);
      if (policyText && (
        shouldUseDirectPolicyDocumentText(policyText) ||
        uniqueStrings(extractPolicyLinksFromHtml(extractOneTrustNoticePayloadHtml(policyPayload), input.baseUrl)).length > 1
      )) {
        return { text: policyText, html: extractOneTrustNoticePayloadHtml(policyPayload) };
      }
      const nestedPolicyUrls = extractOneTrustPolicyUrls(policyPayload, policyUrl)
        .filter((nestedUrl) => nestedUrl !== policyUrl)
        .slice(0, 2);
      for (const nestedPolicyUrl of nestedPolicyUrls) {
        throwIfAborted(input.signal);
        if (deadlineRemainingMs(input.deadlineAtMs) <= 10) return null;
        const nestedPolicy = await fetchText(
          nestedPolicyUrl,
          deadlineBoundTimeoutMs(input.timeoutMs, input.deadlineAtMs),
          input.signal,
        );
        if (!nestedPolicy.ok || !nestedPolicy.text.trim()) {
          continue;
        }
        const nestedPayload = parseJsonObject(nestedPolicy.text);
        if (nestedPayload) {
          const nestedUrls = extractOneTrustPolicyUrls(nestedPayload, nestedPolicyUrl);
          const nestedText = extractOneTrustNoticePayloadText(nestedPayload);
          if (nestedText && nestedText.length > 500 && nestedUrls.length === 0) {
            return { text: nestedText, html: extractOneTrustNoticePayloadHtml(nestedPayload) };
          }
        }
        const nestedNoticeText = await resolveOneTrustNoticeDocument({
          html: nestedPolicy.text,
          baseUrl: nestedPolicyUrl,
          timeoutMs: input.timeoutMs,
          depth: input.depth + 1,
          deadlineAtMs: input.deadlineAtMs,
          signal: input.signal,
        });
        if (nestedNoticeText && nestedNoticeText.text.length > 500) {
          return nestedNoticeText;
        }
      }

      if (policyText && policyText.length > 500) {
        return { text: policyText, html: extractOneTrustNoticePayloadHtml(policyPayload) };
      }
    }

    const nestedText = await resolveOneTrustNoticeDocument({
      html: policy.text,
      baseUrl: policyUrl,
      timeoutMs: input.timeoutMs,
      depth: input.depth + 1,
      deadlineAtMs: input.deadlineAtMs,
      signal: input.signal,
    });
    if (nestedText && nestedText.text.length > 500) {
      return nestedText;
    }

    const visibleText = htmlToVisibleText(policy.text);
    if (visibleText.length > 500 && !/processing error|privacy center.*error/i.test(visibleText)) {
      return { text: visibleText, html: policy.text };
    }
  }

  const directText = extractOneTrustNoticePayloadText(payload);
  return directText && directText.length > 500 ? { text: directText, html: extractOneTrustNoticePayloadHtml(payload) } : null;
}

export function declaredOneTrustNoticeLocale(html: string, noticeUrl: string, baseUrl: string): string | undefined {
  const locales = new Set<string>();
  const calls = /OneTrust\.NoticeApi\.LoadNotices\s*\(\s*(\[[\s\S]*?\])\s*,\s*(?:true|false)\s*,\s*["']([a-z]{2}(?:-[a-z0-9]{2,8})*)["']/gi;
  for (const match of html.matchAll(calls)) {
    const urls = parseJsonArrayOfStrings(match[1] ?? "").map(url => normalizeUrl(url, baseUrl));
    if (urls.includes(noticeUrl)) locales.add(match[2]!.toLowerCase());
  }
  return locales.size === 1 ? [...locales][0] : undefined;
}

function extractOneTrustNoticeUrls(html: string, baseUrl: string): string[] {
  const urls: string[] = [];
  const directPattern = /https?:\/\/privacyportal-cdn\.onetrust\.com\/[^"'<>\s)]+?\.json/gi;
  let directMatch: RegExpExecArray | null;
  while ((directMatch = directPattern.exec(html))) {
    urls.push(directMatch[0] ?? "");
  }

  const loadNoticePattern = /OneTrust\.NoticeApi\.LoadNotices\s*\(\s*(\[[\s\S]*?\])/gi;
  let loadNoticeMatch: RegExpExecArray | null;
  while ((loadNoticeMatch = loadNoticePattern.exec(html))) {
    const rawUrls = parseJsonArrayOfStrings(loadNoticeMatch[1] ?? "");
    urls.push(...rawUrls);
  }

  return unique(urls
    .map((url) => normalizeUrl(url, baseUrl))
    .filter((url): url is string => Boolean(url)));
}

function extractOneTrustPolicyUrls(payload: unknown, baseUrl: string, includeContentLinks = true): string[] {
  const urls = new Set<string>();
  const contentLinks: string[] = [];

  function visit(value: unknown, keyHint = ""): void {
    if (typeof value === "string") {
      if (keyHint === "policyUrl") {
        const normalized = normalizeUrl(value, baseUrl);
        if (normalized) {
          urls.add(normalized);
        }
      }
      if (/<a\b/i.test(value)) {
        contentLinks.push(...extractPolicyLinksFromHtml(value, baseUrl));
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item, keyHint);
      }
      return;
    }
    if (isPlainObject(value)) {
      for (const [key, child] of Object.entries(value)) {
        visit(child, key);
      }
    }
  }

  visit(payload);
  for (const link of includeContentLinks ? contentLinks : []) {
    urls.add(link);
  }

  return [...urls].sort((left, right) => oneTrustPolicyUrlPriority(left) - oneTrustPolicyUrlPriority(right));
}

function extractOneTrustNoticePayloadHtml(payload: unknown): string {
  const contentBlocks: string[] = [];

  function visit(value: unknown, keyHint = ""): void {
    if (typeof value === "string") {
      if (keyHint === "content" || /<p\b|<h[1-6]\b|<section\b|<article\b|<li\b/i.test(value)) {
        contentBlocks.push(value);
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item, keyHint);
      }
      return;
    }
    if (isPlainObject(value)) {
      for (const [key, child] of Object.entries(value)) {
        visit(child, key);
      }
    }
  }

  visit(payload);
  return contentBlocks.join(" ");
}

function extractOneTrustNoticePayloadText(payload: unknown): string | null {
  const text = htmlToVisibleText(extractOneTrustNoticePayloadHtml(payload));
  return text.length > 0 ? text : null;
}

function extractPolicyLinksFromHtml(html: string, baseUrl: string): string[] {
  const links: Array<{ url: string; text: string }> = [];
  const anchorPattern = /<a\b([^>]*)>((?:(?!<a\b)[\s\S])*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = anchorPattern.exec(html))) {
    const href = attr(match[1] ?? "", "href");
    const url = href ? normalizeUrl(href, baseUrl) : undefined;
    if (!url) {
      continue;
    }
    links.push({ url, text: htmlToVisibleText(match[2] ?? "") });
  }
  return links
    .filter((link) => /privacy policy|privacy notice|policycenter\/b2c|privacy-notices/i.test(`${link.text} ${link.url}`))
    .sort((left, right) => oneTrustPolicyUrlPriority(`${left.text} ${left.url}`) - oneTrustPolicyUrlPriority(`${right.text} ${right.url}`))
    .map((link) => link.url);
}

function oneTrustPolicyUrlPriority(value: string): number {
  if (/(?:\/|-)(?:en-us|en_us)(?:[./?#_-]|$)|\/b2c\/en-us\b/i.test(value)) {
    return 0;
  }
  if (/(?:\/|-)en(?:[./?#_-]|$)|privacy policy/i.test(value)) {
    return 1;
  }
  if (/\/b2c\b|privacy notice|privacy-notices/i.test(value)) {
    return 2;
  }
  return 5;
}

function parseJsonObject(value: string): unknown | null {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function parseJsonArrayOfStrings(value: string): string[] {
  const parsed = parseJsonObject(value);
  return Array.isArray(parsed)
    ? parsed.filter((item): item is string => typeof item === "string")
    : [];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

type FetchTextResult = {
  pdfSourceCoverage?: PolicyPdfSourceCoverage;
  recoveryDiagnostic?:LegalDisclosureRecoveryDiagnostic;
  accessBlockedEarlier?: boolean;
  guessSkipped?: boolean;
  bodyTruncated?: boolean;
  attempts?: PolicyFetchAttemptDiagnostic[];
  documentFormat?: "pdf" | "text";
  html?: string;
  ok: boolean;
  status?: number;
  text: string;
};

// Run-scoped caches also define the contact boundary. Preserve work already in
// flight, but never start a variant, child or rendered recovery after a block.
const blockBoundPolicyFetchCaches = new WeakSet<Map<string,Promise<FetchTextResult>>>();
const blockedPolicyFetchCaches = new WeakSet<Map<string,Promise<FetchTextResult>>>();
const policyFetchBlocked = ():FetchTextResult=>({ok:false,text:"",accessBlockedEarlier:true,attempts:[]});
function isPolicyAccessBlock(result:FetchTextResult) {
 return result.attempts?.at(-1)?.cfMitigated === "challenge" || [401,403,429,451].includes(result.status??0) || assessPolicyTextQuality(result.text).reason==="low_quality_access_challenge";
}

/** Homepage access only: later policy-subpage success cannot replace this outcome. */
export function assessPolicyHomepageAccess(homepage: Pick<FetchTextResult, "ok" | "status" | "text" | "attempts">): NonNullable<ScanModuleRun["siteFacingNavigation"]>["terminalAccess"] {
  if (homepage.attempts?.at(-1)?.cfMitigated === "challenge") return "bot_challenge";
  if ([401, 403, 429, 451].includes(homepage.status ?? 0)) return "access_denied";
  if (!homepage.ok || homepage.status === undefined || homepage.status < 200 || homepage.status >= 300) return "unknown";
  const quality = assessPolicyTextQuality(homepage.text);
  if (quality.reason === "low_quality_access_challenge") return "bot_challenge";
  // A homepage is allowed to be marketing/navigation content. Article 13's
  // non-policy-text rejection must not make an otherwise usable visit unknown.
  // Keep code/config, challenge, error and sparse documents fail-closed.
  const text = homepage.text.replace(/\s+/g, " ").trim();
  if (quality.reason && quality.reason !== "low_quality_non_policy_text") return "unknown";
  if ((text.match(/\p{L}/gu) ?? []).length < 80 ||
      /^(?:(?:error\s*)?(?:404|500|502|503)\b|page not found\b|this site can.t be reached\b|access denied\b|service unavailable\b|internal server error\b)/i.test(text)) return "unknown";
  return "representative_page";
}

function policyFetchRedirectChain(result: FetchTextResult): string[] {
  return uniqueStrings((result.attempts ?? [])
    .flatMap((attempt) => [attempt.requestedUrl, attempt.finalUrl].filter((value): value is string => Boolean(value)))
    .map(boundedDiagnosticUrl))
    .slice(0, 8);
}

function successfulPolicyFetchFinalUrl(result: FetchTextResult, fallbackUrl: string): string {
  const finalUrl = [...(result.attempts ?? [])]
    .reverse()
    .find((attempt) => attempt.outcome === "fetched")
    ?.finalUrl;
  return finalUrl && /^https?:\/\//i.test(finalUrl) ? finalUrl : fallbackUrl;
}

function successfulPolicyFetchContentType(result: FetchTextResult): string | undefined {
  return [...(result.attempts ?? [])]
    .reverse()
    .find((attempt) => attempt.outcome === "fetched")
    ?.contentType;
}

function successfulPolicyFetchSizes(result: FetchTextResult) {
  const attempt = [...(result.attempts ?? [])]
    .reverse()
    .find((candidate) => candidate.outcome === "fetched");
  return {
    compressedSizeBytes: attempt?.compressedSizeBytes,
    decompressedSizeBytes: attempt?.decompressedSizeBytes,
  };
}

type PdfParseConstructor = new (input: { data: Uint8Array }) => {
  destroy(): Promise<void>;
  getText(input: {
    first: number;
    imageBuffer: boolean;
    imageDataUrl: boolean;
    pageJoiner: string;
  }): Promise<{ text: string; total?: number; pages?: {num:number;text:string}[] }>;
};

function fetchPolicyDocumentSingleFlight(
  caches: PolicyDocumentFetchCaches,
  url: string,
  timeoutMs: number,
  signal?: AbortSignal,
  options: { allowWwwFallback?: boolean; guessed?: boolean; exactUrlOnly?: boolean } = {},
): Promise<FetchTextResult> {
  const cache = caches.direct;
  const key = policyDocumentFetchCacheKey(url);
  const existing = cache.get(key);
  if (existing) {
    return existing;
  }
  if(blockedPolicyFetchCaches.has(cache))return Promise.resolve(policyFetchBlocked());
  if (options.guessed && caches.guessStop?.shouldSkipNewGuess(url)) {
    return Promise.resolve({ ok: false, text: "", guessSkipped: true });
  }
  const pending = fetchText(url, timeoutMs, signal, options).then(result=>{
    if (options.guessed) caches.guessStop?.recordGuess(result.status, result.attempts?.at(-1)?.finalUrl);
    if(blockBoundPolicyFetchCaches.has(cache)&&isPolicyAccessBlock(result))blockedPolicyFetchCaches.add(cache);
    return result;
  });
  cache.set(key, pending);
  return pending;
}

async function settlePrefetchedPolicyChild(
  pending: Promise<FetchTextResult>,
  waitMs: number,
  url: string,
): Promise<FetchTextResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      pending,
      new Promise<FetchTextResult>((resolve) => {
        timer = setTimeout(() => resolve({
          ok: false,
          text: "",
          attempts: [{ mode: "direct", requestedUrl: url, outcome: "timeout" }],
        }), Math.max(1, waitMs));
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function fetchRenderedPolicyDocumentSingleFlight(
  fetchCaches: PolicyDocumentFetchCaches,
  input: {
    input: PolicySurfaceScannerInput;
    linkContext?: {
      href: string;
      linkText: string;
      pageUrl: string;
      selector?: string;
    };
    primeSession?: boolean;
    url: string;
    timeoutMs: number;
    hardDeadlineAtMs?: number;
  },
): Promise<FetchTextResult> {
  // Keep failure-recovery and low-quality-text rendering in separate buckets:
  // the latter intentionally has a longer evidence wait and must never inherit
  // a shorter earlier attempt.
  const renderClass = input.timeoutMs >= 5_000 ? "quality" : "failure";
  const linkClass = input.linkContext
    ? `click:${policyDocumentFetchCacheKey(input.linkContext.pageUrl)}:${input.linkContext.selector ?? input.linkContext.linkText}`
    : "direct-navigation";
  const key = `${policyDocumentFetchCacheKey(input.url)}|${renderClass}|${input.primeSession ? "primed" : "unprimed"}|${linkClass}`;
  const existing = fetchCaches.rendered.get(key);
  if (existing) {
    return existing;
  }
  const pending = fetchCaches.runRenderedFetch(async () => {
    if(blockedPolicyFetchCaches.has(fetchCaches.direct))return policyFetchBlocked();
    if (input.input.signal?.aborted) return { ok: false, text: "", attempts: [{
      mode: "rendered" as const, requestedUrl: input.url, outcome: "network_error" as const,
      failureStage: "render_queue" as const,
    }] };
    const result=await fetchRenderedPolicyDocumentText({...input,browserRuntime:fetchCaches.browserRuntime});
    if(blockBoundPolicyFetchCaches.has(fetchCaches.direct)&&isPolicyAccessBlock(result))blockedPolicyFetchCaches.add(fetchCaches.direct);
    return result;
  });
  fetchCaches.rendered.set(key, pending);
  return pending;
}

function policyDocumentFetchCacheKey(value: string): string {
  return canonicalPolicyUrlIdentity(value);
}



export async function fetchText(
  url: string,
  timeoutMs: number,
  signal?: AbortSignal,
  options: { allowHttpTransportFallback?: boolean; allowWwwFallback?: boolean; exactUrlOnly?: boolean } = {},
): Promise<FetchTextResult> {
  if (options.exactUrlOnly) return fetchTextOnce(url, timeoutMs, signal, 0);
  const startedAtMs = Date.now();
  const fallbackUrl = options.allowWwwFallback === false ? null : wwwFallbackUrlForPolicyFetch(url);
  // Reserve part of the same deadline for the already-supported www candidate.
  // Previously a stalled apex spent the whole budget, then the fallback received
  // only a 500ms overrun and could never retrieve an otherwise reachable policy.
  const primaryTimeoutMs = fallbackUrl && timeoutMs >= 1_500 ? Math.floor(timeoutMs / 2) : timeoutMs;
  const primary = await fetchTextOnce(url, primaryTimeoutMs, signal);
  if (primary.ok || primary.status !== undefined) {
    return primary;
  }

  const attempts = [...(primary.attempts ?? [])];
  const httpFallbackUrl = options.allowHttpTransportFallback ? httpTransportFallbackUrl(url) : null;
  let httpFallbackResult: FetchTextResult | null = null;
  if (httpFallbackUrl) {
    httpFallbackResult = await fetchTextOnce(httpFallbackUrl, Math.max(500, Math.min(5_000, timeoutMs)), signal);
    attempts.push(...(httpFallbackResult.attempts ?? []));
    if (httpFallbackResult.ok) {
      return { ...httpFallbackResult, attempts };
    }
  }

  if (!fallbackUrl || signal?.aborted) {
    return { ...(httpFallbackResult ?? primary), attempts };
  }

  const remainingTimeoutMs = timeoutMs - (Date.now() - startedAtMs);
  if (remainingTimeoutMs < 500) return { ...(httpFallbackResult ?? primary), attempts };
  const fallback = await fetchTextOnce(fallbackUrl, remainingTimeoutMs, signal);
  return {
    ...fallback,
    attempts: [
      ...attempts,
      ...(fallback.attempts ?? []),
    ],
  };
}

async function fetchTextOnce(url: string, timeoutMs: number, parentSignal?: AbortSignal, redirectsRemaining?: number): Promise<FetchTextResult> {
  const controller = new AbortController();
  const abortFromParent = () => controller.abort(parentSignal?.reason);
  if (parentSignal?.aborted) abortFromParent();
  else parentSignal?.addEventListener("abort", abortFromParent, { once: true });
  const timeout = setTimeout(() => controller.abort(), Math.max(500, timeoutMs));
  try {
    const response = await requestBoundedPolicyResponse(url, controller.signal, redirectsRemaining);
    const contentType = response.headers.get("content-type") ?? "";
    const contentEncoding = response.headers.get("content-encoding") ?? "";
    const attemptBase = {
      mode: "direct" as const,
      requestedUrl: url,
      finalUrl: response.finalUrl,
      firstResponseAt: response.firstResponseAt,
      firstResponseStatus: response.firstResponseStatus,
      firstEffectiveUrl: response.firstEffectiveUrl,
      redirectCount: response.redirectCount,
      httpStatus: response.status,
      ...(contentType ? { contentType } : {}),
    };
    if (response.headers.get("cf-mitigated") === "challenge") {
      return {
        attempts: [{ ...attemptBase, cfMitigated: "challenge", outcome: "low_quality_access_challenge" }],
        ok: false, status: response.status, text: "",
      };
    }
    const isTextResponse = /text|html|json/i.test(contentType);
    const isPdfResponse = isPdfPolicyResponse(url, contentType) && !isTextResponse;
    if (response.status < 200 || response.status >= 300) {
      return {
        attempts: [{ ...attemptBase, outcome: "http_error" }],
        ok: false,
        status: response.status,
        text: "",
      };
    }
    if (!isTextResponse && !isPdfResponse) {
      return {
        attempts: [{ ...attemptBase, outcome: "unsupported_content_type" }],
        ok: false,
        status: response.status,
        text: "",
      };
    }
    const contentLength = contentLengthFromHeader(response.headers.get("content-length"));
    if (isPdfResponse && contentLength !== undefined && contentLength > MAX_POLICY_PDF_BYTES) {
      return {
        attempts: [{ ...attemptBase, outcome: "oversized_pdf" }],
        ok: false,
        status: response.status,
        text: "",
      };
    }
    const bodyLimitBytes = isPdfResponse ? MAX_POLICY_PDF_BYTES : MAX_POLICY_TEXT_RESPONSE_BYTES;
    const { body, truncated } = response;
    if (isPdfResponse) {
      if (truncated) {
        return {
          attempts: [{ ...attemptBase, outcome: "oversized_pdf" }],
          ok: false,
          status: response.status,
          text: "",
        };
      }
      const extracted = await extractPdfPolicyText(body);
      return {
        attempts: [{
          ...attemptBase,
          compressedSizeBytes: body.byteLength,
          decompressedSizeBytes: body.byteLength,
          decodingOutcome: "identity",
          outcome: "fetched",
        }],
        documentFormat: "pdf",
        ok: true,
        status: response.status,
        text: extracted.text,
        pdfSourceCoverage: extracted.coverage,
      };
    }
    const decodedBody = decodeBoundedPolicyResponseBody(body, contentEncoding);
    const decodingAttempt = {
      ...(contentEncoding ? { contentEncoding: contentEncoding.slice(0, 40) } : {}),
      compressedSizeBytes: body.byteLength,
      decompressedSizeBytes: decodedBody.body?.byteLength,
      decodingOutcome: decodedBody.outcome,
    };
    if (!decodedBody.ok) {
      return {
        attempts: [{
          ...attemptBase,
          ...decodingAttempt,
          outcome: decodedBody.outcome === "too_large"
            ? "decompressed_body_too_large"
            : "content_decoding_failed",
        }],
        ok: false,
        status: response.status,
        text: "",
      };
    }
    const decodedText = decodeFetchedPolicyText(decodedBody.body, contentType);
    const retainedHtml = compactPolicyResponseHtml(decodedText);
    return {
      attempts: [{ ...attemptBase, ...decodingAttempt, outcome: "fetched" }],
      bodyTruncated: truncated || retainedHtml.length > MAX_FETCHED_TEXT_CHARS,
      documentFormat: "text",
      ok: true,
      status: response.status,
      text: boundedFetchedText(retainedHtml, MAX_FETCHED_TEXT_CHARS),
    };
  } catch (error) {
    const outcome: PolicyFetchAttemptOutcome =
      error instanceof Error && error.name === "AbortError"
        ? "timeout"
        : "network_error";
    return {
      attempts: [{
        mode: "direct",
        requestedUrl: url,
        outcome,
      }],
      ok: false,
      text: "",
    };
  } finally {
    clearTimeout(timeout);
    parentSignal?.removeEventListener("abort", abortFromParent);
  }
}

type BoundedPolicyResponse = {
  body: Uint8Array;
  finalUrl: string;
  firstResponseAt: string;
  firstResponseStatus: number;
  firstEffectiveUrl: string;
  headers: Headers;
  redirectCount: number;
  status: number;
  truncated: boolean;
};

export type PolicyResponseTransport = "fetch_with_node_fallback" | "node";

export function policyResponseTransportForEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): PolicyResponseTransport {
  if (configuredProxyServer(env)) {
    return "fetch_with_node_fallback";
  }
  // Node's bundled Undici parser can terminate the process when a bounded
  // Web Streams response is paused and its peer closes the socket. Lambda
  // policy lanes use the existing bounded node:http(s) transport so that a
  // remote response can fail closed without bypassing the handler's terminal
  // publication path.
  return isAwsLambdaRuntime(env) ? "node" : "fetch_with_node_fallback";
}

export async function requestBoundedPolicyResponse(
  url: string,
  signal: AbortSignal,
  redirectsRemaining = 5,
  transport = policyResponseTransportForEnvironment(),
): Promise<BoundedPolicyResponse> {
  if (transport === "node") {
    return requestBoundedPolicyResponseWithNodeTransport(url, signal, redirectsRemaining);
  }
  throwIfAborted(signal);
  try {
    return await requestBoundedPolicyResponseWithFetch(url, signal, redirectsRemaining);
  } catch (error) {
    throwIfAborted(signal);
    // Keep the lower-level transport as a bounded compatibility fallback for
    // runtimes where fetch is unavailable or cannot establish a connection.
    // HTTP responses are returned by the fetch path and are never promoted
    // solely because the fallback transport behaves differently.
    if ((error instanceof TypeError || error instanceof Error) && !configuredProxyServer()) {
      return requestBoundedPolicyResponseWithNodeTransport(url, signal, redirectsRemaining);
    }
    throw error;
  }
}

async function requestBoundedPolicyResponseWithFetch(
  url: string,
  signal: AbortSignal,
  redirectsRemaining: number,
  firstResponse?: { at: string; status: number; url: string },
  redirectCount = 0,
): Promise<BoundedPolicyResponse> {
  const response = await proxyFetch(url, {
    headers: {
      accept: "text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf;q=0.8,*/*;q=0.7",
      "accept-encoding": "identity",
      "accept-language": "en-US,en;q=0.8,de;q=0.7,fr;q=0.6,es;q=0.5,it;q=0.4,nl;q=0.3,pl;q=0.2",
      "user-agent": getCrawlerUserAgent(),
    },
    redirect: "manual",
    signal,
  });
  const responseAt = new Date().toISOString();
  const retainedFirstResponse = firstResponse ?? {
    at: responseAt,
    status: response.status,
    url: response.url || url,
  };
  const location = response.headers.get("location");
  if (response.status >= 300 && response.status < 400 && location && redirectsRemaining > 0 &&
      response.headers.get("cf-mitigated") !== "challenge") {
    await response.body?.cancel().catch(() => undefined);
    return requestBoundedPolicyResponseWithFetch(
      new URL(location, url).toString(),
      signal,
      redirectsRemaining - 1,
      retainedFirstResponse,
      redirectCount + 1,
    );
  }
  const { body, truncated } = await readBoundedResponseBody(
    response,
    MAX_POLICY_TEXT_RESPONSE_BYTES,
    signal,
  );
  return {
    body,
    finalUrl: response.url || url,
    firstResponseAt: retainedFirstResponse.at,
    firstResponseStatus: retainedFirstResponse.status,
    firstEffectiveUrl: retainedFirstResponse.url,
    headers: response.headers,
    redirectCount,
    status: response.status,
    truncated,
  };
}

async function requestBoundedPolicyResponseWithNodeTransport(
  url: string,
  signal: AbortSignal,
  redirectsRemaining: number,
  firstResponse?: { at: string; status: number; url: string },
  redirectCount = 0,
): Promise<BoundedPolicyResponse> {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported policy URL protocol: ${parsed.protocol}`);
  }
  const address = await resolvePolicyHostname(parsed.hostname, signal);
  throwIfAborted(signal);

  return await new Promise<BoundedPolicyResponse>((resolve, reject) => {
    let settled = false;
    let activeResponse: import("node:http").IncomingMessage | undefined;
    const finishReject = (error: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const finishResolve = (value: BoundedPolicyResponse) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };
    const request = (parsed.protocol === "https:" ? httpsRequest : httpRequest)({
      headers: {
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf;q=0.8,*/*;q=0.7",
        "accept-encoding": "identity",
        "accept-language": "en-US,en;q=0.8,de;q=0.7,fr;q=0.7,es;q=0.7,it;q=0.7,nl;q=0.7,pl;q=0.7",
        host: parsed.host,
        "user-agent": getCrawlerUserAgent(),
      },
      hostname: address,
      method: "GET",
      path: `${parsed.pathname}${parsed.search}`,
      port: parsed.port || undefined,
      servername: parsed.hostname,
    }, (incoming) => {
      activeResponse = incoming;
      const status = incoming.statusCode ?? 0;
      const responseAt = new Date().toISOString();
      const retainedFirstResponse = firstResponse ?? {
        at: responseAt,
        status,
        url: parsed.toString(),
      };
      const location = incoming.headers.location;
      if (status >= 300 && status < 400 && location && redirectsRemaining > 0 &&
          incoming.headers["cf-mitigated"] !== "challenge") {
        incoming.resume();
        const redirectedUrl = new URL(location, parsed).toString();
        void requestBoundedPolicyResponseWithNodeTransport(
          redirectedUrl,
          signal,
          redirectsRemaining - 1,
          retainedFirstResponse,
          redirectCount + 1,
        )
          .then(finishResolve, finishReject);
        return;
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (Array.isArray(value)) {
          for (const item of value) headers.append(name, item);
        } else if (value !== undefined) {
          headers.set(name, value);
        }
      }
      const chunks: Buffer[] = [];
      let sizeBytes = 0;
      let truncated = false;
      incoming.on("data", (chunk: Buffer) => {
        if (settled || truncated) return;
        const remaining = MAX_POLICY_TEXT_RESPONSE_BYTES - sizeBytes;
        if (chunk.byteLength > remaining) {
          if (remaining > 0) chunks.push(chunk.subarray(0, remaining));
          sizeBytes += Math.max(0, remaining);
          truncated = true;
          incoming.destroy();
          finishResolve({
            body: Buffer.concat(chunks, sizeBytes),
            finalUrl: parsed.toString(),
            firstResponseAt: retainedFirstResponse.at,
            firstResponseStatus: retainedFirstResponse.status,
            firstEffectiveUrl: retainedFirstResponse.url,
            headers,
            redirectCount,
            status,
            truncated: true,
          });
          return;
        }
        chunks.push(chunk);
        sizeBytes += chunk.byteLength;
      });
      incoming.once("end", () => finishResolve({
        body: Buffer.concat(chunks, sizeBytes),
        finalUrl: parsed.toString(),
        firstResponseAt: retainedFirstResponse.at,
        firstResponseStatus: retainedFirstResponse.status,
        firstEffectiveUrl: retainedFirstResponse.url,
        headers,
        redirectCount,
        status,
        truncated,
      }));
      incoming.once("aborted", () => {
        finishReject(new Error("Policy HTTP response ended before its declared body completed."));
      });
      incoming.once("close", () => {
        if (!incoming.complete && !truncated) {
          finishReject(new Error("Policy HTTP response closed before completion."));
        }
      });
      incoming.once("error", finishReject);
    });
    const abortRequest = () => {
      const reason = abortReason(signal);
      const error = new Error(reason?.message ?? "Policy HTTP request aborted.", { cause: reason ?? undefined });
      error.name = "AbortError";
      finishReject(error);
      activeResponse?.destroy(error);
      request.destroy(error);
    };
    const cleanup = () => signal.removeEventListener("abort", abortRequest);
    signal.addEventListener("abort", abortRequest, { once: true });
    request.once("error", finishReject);
    request.end();
  });
}

/** Use the system resolver, matching the public-network guard and browser host
 * environment. Raw c-ares queries bypass macOS/VPN resolver routing and can
 * consume the entire policy deadline before a socket is opened. The callback
 * boundary and abortable wrapper also consume late resolver errors safely. */
export async function resolvePolicyHostname(
  hostname: string,
  signal: AbortSignal,
  lookupHost: (hostname: string, callback: (error: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void) => void =
    (hostname, callback) => lookup(hostname, { all: true }, callback),
): Promise<string> {
  throwIfAborted(signal);
  if (isIP(hostname)) return hostname;
  const addresses = await awaitAbortablePolicyOperation(
    new Promise<LookupAddress[]>((resolve, reject) => {
      lookupHost(hostname, (error, answers) => error ? reject(error) : resolve(answers));
    }),
    signal,
    "Policy hostname resolution aborted.",
  );
  throwIfAborted(signal);
  const address = addresses.find(answer => answer.family === 4) ?? addresses.find(answer => answer.family === 6);
  if (!address) throw new Error(`Policy hostname did not resolve: ${hostname}`);
  return address.address;
}

export async function readBoundedResponseBody(
  response: Response,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<{ body: Uint8Array; truncated: boolean }> {
  const reader = response.body?.getReader();
  if (!reader) {
    return { body: new Uint8Array(), truncated: false };
  }
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  let truncated = false;
  let completed = false;
  try {
    while (totalBytes < maxBytes) {
      throwIfAborted(signal);
      const next = await readResponseBodyChunk(reader, signal);
      if (next.done) {
        completed = true;
        break;
      }
      const remainingBytes = maxBytes - totalBytes;
      if (next.value.byteLength > remainingBytes) {
        chunks.push(next.value.subarray(0, remainingBytes));
        totalBytes += remainingBytes;
        truncated = true;
        break;
      }
      chunks.push(next.value);
      totalBytes += next.value.byteLength;
      if (totalBytes === maxBytes) {
        truncated = true;
        break;
      }
    }
  } finally {
    if (truncated || !completed) {
      await boundedCleanup(reader.cancel(), 100);
    } else {
      reader.releaseLock();
    }
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { body, truncated };
}

async function readResponseBodyChunk(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  signal?: AbortSignal,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  return awaitAbortablePolicyOperation(
    reader.read(),
    signal,
    "Policy response body read aborted.",
  );
}

export async function awaitAbortablePolicyOperation<T>(
  work: Promise<T>,
  signal: AbortSignal | undefined,
  abortMessage: string,
): Promise<T> {
  // Convert the work promise into a non-rejecting outcome before checking the
  // signal. Callers often create work before invoking this helper; if the
  // signal is already aborted, throwing first would leave a later DNS/socket
  // rejection unhandled and can terminate the Lambda runtime.
  const workOutcome = work.then(
    (value) => ({ kind: "fulfilled" as const, value }),
    (reason) => ({ kind: "rejected" as const, reason }),
  );
  if (!signal) {
    const outcome = await workOutcome;
    if (outcome.kind === "rejected") throw outcome.reason;
    return outcome.value;
  }
  throwIfAborted(signal);

  let abortListener: (() => void) | undefined;
  try {
    const outcome = await Promise.race([
      workOutcome,
      new Promise<never>((_resolve, reject) => {
        abortListener = () => {
          const reason = abortReason(signal);
          const error = new Error(reason?.message ?? abortMessage, {
            cause: reason ?? undefined,
          });
          error.name = "AbortError";
          reject(error);
        };
        signal.addEventListener("abort", abortListener, { once: true });
      }),
    ]);
    if (outcome.kind === "rejected") throw outcome.reason;
    return outcome.value;
  } finally {
    if (abortListener) signal.removeEventListener("abort", abortListener);
  }
}

function combineAbortSignals(...signals: Array<AbortSignal | undefined>): AbortSignal | undefined {
  const active = signals.filter((signal): signal is AbortSignal => Boolean(signal));
  if (active.length === 0) return undefined;
  if (active.length === 1) return active[0];
  const controller = new AbortController();
  for (const signal of active) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      break;
    }
    signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  }
  return controller.signal;
}

function isPdfPolicyResponse(url: string, contentType: string): boolean {
  if (/application\/pdf|\bpdf\b/i.test(contentType)) {
    return true;
  }
  try {
    return /\.pdf$/i.test(new URL(url).pathname);
  } catch {
    return /\.pdf(?:[?#]|$)/i.test(url);
  }
}

function contentLengthFromHeader(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export async function extractPdfPolicyText(body: Uint8Array): Promise<ReturnType<typeof boundedPdfText>> {
  if (body.length === 0 || body.length > MAX_POLICY_PDF_BYTES) {
    return boundedPdfText({text:""});
  }
  const PDFParse = await loadPdfParser();
  if (!PDFParse) {
    return boundedPdfText({text:""});
  }
  const parser = new PDFParse({ data: body });
  try {
    const result = await parser.getText({
      first: MAX_POLICY_PDF_PAGES,
      pageJoiner: "\n",
      imageBuffer: false,
      imageDataUrl: false,
    });
    return boundedPdfText(result);
  } catch {
    return boundedPdfText({text:""});
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

async function loadPdfParser(): Promise<PdfParseConstructor | null> {
  try {
    const module = await import("pdf-parse");
    return module.PDFParse as PdfParseConstructor;
  } catch {
    return null;
  }
}

function decodeFetchedPolicyText(body: Uint8Array, contentType: string): string {
  const declaredCharset = charsetFromContentType(contentType);
  const decoded = decodeTextBody(body, declaredCharset ?? "utf-8");
  if (declaredCharset || replacementCharacterRatio(decoded) < 0.002) {
    return decoded;
  }
  const windowsDecoded = decodeTextBody(body, "windows-1252");
  return replacementCharacterRatio(windowsDecoded) < replacementCharacterRatio(decoded)
    ? windowsDecoded
    : decoded;
}

type PolicyResponseDecodingResult =
  | {
      body: Uint8Array;
      ok: true;
      outcome: "identity" | "gzip" | "br" | "deflate";
    }
  | {
      body?: undefined;
      ok: false;
      outcome: "failed" | "too_large";
    };

export function decodeBoundedPolicyResponseBody(
  body: Uint8Array,
  contentEncodingHeader = "",
): PolicyResponseDecodingResult {
  const contentEncoding = contentEncodingHeader.split(",")[0]?.trim().toLowerCase() ?? "";
  const magicEncoding = compressionEncodingFromMagic(body);
  const declaredEncoding = (
    contentEncoding === "gzip" || contentEncoding === "x-gzip"
      ? "gzip"
      : contentEncoding === "br"
        ? "br"
        : contentEncoding === "deflate"
          ? "deflate"
          : "identity"
  );
  const encoding = magicEncoding ?? (
    declaredEncoding !== "identity" && looksLikePlainPolicyTextBytes(body)
      ? "identity"
      : declaredEncoding
  );
  if (encoding === "identity") {
    return body.byteLength <= MAX_POLICY_DECOMPRESSED_BYTES
      ? { body, ok: true, outcome: "identity" }
      : { ok: false, outcome: "too_large" };
  }
  try {
    const options = { maxOutputLength: MAX_POLICY_DECOMPRESSED_BYTES };
    const decoded = encoding === "gzip"
      ? gunzipSync(body, options)
      : encoding === "br"
        ? brotliDecompressSync(body, options)
        : inflateSync(body, options);
    if (decoded.byteLength > MAX_POLICY_DECOMPRESSED_BYTES) {
      return { ok: false, outcome: "too_large" };
    }
    return { body: decoded, ok: true, outcome: encoding };
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
    return /BUFFER_TOO_LARGE|OUT_OF_RANGE/i.test(code)
      ? { ok: false, outcome: "too_large" }
      : { ok: false, outcome: "failed" };
  }
}

function compressionEncodingFromMagic(body: Uint8Array): "gzip" | "deflate" | null {
  if (body[0] === 0x1f && body[1] === 0x8b) return "gzip";
  if (
    body.length >= 2 &&
    body[0] === 0x78 &&
    (((body[0] << 8) + (body[1] ?? 0)) % 31 === 0)
  ) {
    return "deflate";
  }
  return null;
}

function looksLikePlainPolicyTextBytes(body: Uint8Array): boolean {
  const prefix = body.subarray(0, Math.min(body.byteLength, 512));
  if (prefix.byteLength === 0) return true;
  let printable = 0;
  for (const value of prefix) {
    if (value === 0x09 || value === 0x0a || value === 0x0d || (value >= 0x20 && value <= 0x7e)) {
      printable += 1;
    }
  }
  return printable / prefix.byteLength >= 0.92;
}

function charsetFromContentType(contentType: string): string | null {
  const match = /charset\s*=\s*["']?([^;"'\s]+)/i.exec(contentType);
  return match?.[1]?.trim().toLowerCase() ?? null;
}

function decodeTextBody(body: Uint8Array, charset: string): string {
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

function replacementCharacterRatio(value: string): number {
  if (!value) {
    return 0;
  }
  return (value.match(/\uFFFD/g) ?? []).length / value.length;
}

export function wwwFallbackUrlForPolicyFetch(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.hostname.startsWith("www.")) {
      return null;
    }
    const labels = parsed.hostname.split(".").filter(Boolean);
    if (labels.length !== 2) {
      return null;
    }
    parsed.hostname = `www.${parsed.hostname}`;
    return parsed.toString();
  } catch {
    return null;
  }
}

function boundedExcerpt(text: string, keywords: string[]): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= MAX_EXCERPT_CHARS) {
    return normalized;
  }
  const lower = normalized.toLowerCase();
  const keyword = [...keywords, ...DEFAULT_POLICY_EXCERPT_KEYWORDS]
    .find((item) => lower.includes(item.toLowerCase()));
  const index = keyword ? Math.max(0, lower.indexOf(keyword.toLowerCase()) - 180) : 0;
  return normalized.slice(index, index + MAX_EXCERPT_CHARS);
}

function boundedPolicyAnalysisExcerpt(text: string): string {
  const normalized = normalizeWhitespace(text);
  if (normalized.length <= MAX_NANO_POLICY_ANALYSIS_EXCERPT_CHARS) {
    return normalized;
  }

  const sections: Array<{ label: string; patterns: RegExp[] }> = [
    {
      label: "policy_opening",
      patterns: [/privacy policy/i, /privacy notice/i, /effective/i, /last updated/i],
    },
    {
      label: "controller_contact",
      patterns: [/google llc/i, /google ireland limited/i, /data controller/i, /controller/i, /privacy@/i, /contact (?:us|our privacy team|google)/i, /questions about (?:this )?(?:policy|privacy)/i, /privacy office/i, /data protection office/i, /data protection officer/i, /\bdpo\b/i],
    },
    {
      label: "dpo_contact",
      patterns: [/data protection officer/i, /\bdpo\b/i, /data protection contact/i, /privacy contact/i],
    },
    {
      label: "processing_purposes",
      patterns: [/why (?:we|google|the company) (?:collects|uses|processes) data/i, /purpose(?:s)? (?:of|for|we|to)/i, /we (?:use|process|collect) (?:your )?(?:personal )?(?:data|information) (?:to|for)/i, /provide (?:our )?services/i, /personaliz[ea] (?:content|services|experience)/i],
    },
    {
      label: "legal_basis",
      patterns: [/legal basis/i, /lawful basis/i, /legitimate interests?/i, /performance of (?:a )?contract/i, /contractual necessity/i, /legal obligation/i, /public task/i, /vital interests?/i],
    },
    {
      label: "recipients_vendor_categories",
      patterns: [/recipients/i, /service providers/i, /processors/i, /vendors?/i, /partners/i, /affiliates/i, /third parties/i, /third-party/i, /advertising partners?/i, /analytics providers?/i, /sharing your information/i],
    },
    {
      label: "retention",
      patterns: [/retaining your information/i, /retention period/i, /retention criteria/i, /storage period/i, /retain.{0,120}(?:as long as necessary|required by law|for the purposes|until|unless|legal purposes|fraud|abuse)/i, /as long as necessary/i, /delete(?:d|s|tion)?|anonymi[sz]ed?|remove|expires?|kept for/i],
    },
    {
      label: "data_subject_rights",
      patterns: [/your privacy controls/i, /exporting.*deleting/i, /export|download a copy|google takeout|my activity/i, /delete (?:your )?(?:information|data|account)|remove (?:content|information|data)/i, /right to (?:access|delete|erase|erasure|rectif|object|restrict|port)/i, /rights? to (?:access|delete|erase|erasure|rectif|object|restrict|port)/i, /data subject rights/i, /exercise (?:your )?rights/i, /privacy controls/i],
    },
    {
      label: "international_transfers",
      patterns: [/data transfers?/i, /data transfer frameworks/i, /international transfer/i, /cross-border transfer/i, /servers around the world/i, /processed? (?:on servers )?outside (?:your )?country/i, /outside (?:of )?the country where you live/i, /(?:third parties|service providers?|business partners?|processors?|vendors?|recipients?).{0,220}outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)/i, /agreements?.{0,220}(?:personal information|personal data|data|information).{0,220}(?:protect|protected|safeguard|outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union))/i, /legal frameworks? relating to the transfer of data/i, /data protection laws vary/i, /standard contractual clauses/i, /adequacy decision/i, /outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)/i, /third countr(?:y|ies)/i, /data privacy framework|\bDPF\b|EU-U\.S\.|UK Extension|Swiss-U\.S\./i],
    },
    {
      label: "supervisory_authority",
      patterns: [/compliance (?:and|&) cooperation with regulators/i, /formal written complaints/i, /regulatory authorities/i, /local data protection authorities/i, /supervisory authority/i, /data protection authority/i, /unresolved complaints?/i, /regulator/i, /lodge a complaint/i, /complain to (?:a )?(?:regulator|authority)/i, /cooperation with regulators/i],
    },
    {
      label: "automated_decision_making_or_profiling",
      patterns: [/automated decision/i, /solely automated/i, /profiling/i, /meaningful information about the logic/i, /automated systems/i, /algorithms?/i, /recognize patterns/i, /personalized ads/i, /customi[sz]ed search results/i, /tailored/i],
    },
  ];

  const chunks: string[] = [];
  addPolicyAnalysisChunk(
    chunks,
    "policy_opening",
    normalized.slice(0, MAX_POLICY_ANALYSIS_OPENING_CHARS),
  );
  for (const section of sections) {
    const chunk = boundedMatchedExcerptForPatterns(normalized, section.patterns)
      ?.slice(0, MAX_POLICY_ANALYSIS_TOPIC_CHARS);
    if (chunk) {
      addPolicyAnalysisChunk(chunks, section.label, chunk);
    }
  }

  const packet = uniqueStrings(chunks).join("\n\n");
  return packet.length > MAX_NANO_POLICY_ANALYSIS_EXCERPT_CHARS
    ? packet.slice(0, MAX_NANO_POLICY_ANALYSIS_EXCERPT_CHARS)
    : packet;
}

function addPolicyAnalysisChunk(chunks: string[], label: string, chunk: string): void {
  const normalized = normalizeWhitespace(chunk);
  if (!normalized) {
    return;
  }
  chunks.push(`[${label}]\n${normalized}`);
}

function boundedMatchedExcerptForPatterns(text: string, patterns: RegExp[]): string | undefined {
  const normalized = text.replace(/\s+/g, " ").trim();
  const matchIndexes = patterns
    .map((pattern) => {
      pattern.lastIndex = 0;
      return normalized.search(pattern);
    })
    .filter((index) => index >= 0);
  const matchIndex = matchIndexes.length > 0 ? Math.min(...matchIndexes) : undefined;
  if (matchIndex === undefined) {
    return undefined;
  }
  const index = Math.max(0, matchIndex - 500);
  return normalized.slice(index, index + 4_500);
}

function boundedExcerptForPatterns(text: string, patterns: RegExp[]): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  const matchIndex = patterns
    .map((pattern) => {
      pattern.lastIndex = 0;
      return normalized.search(pattern);
    })
    .find((index) => index >= 0);
  let index = matchIndex === undefined ? 0 : Math.max(0, matchIndex - 180);
  if (index > 0) {
    const boundary = normalized.slice(index, matchIndex).search(/\s/);
    if (boundary >= 0) index += boundary + 1;
  }
  return completePolicyExcerpt(normalized.slice(index), MAX_EXCERPT_CHARS);
}

function bestPolicyDocumentText(html: string, fallbackVisibleText: string): string {
  const policyHtml = stripCanonicalConsentSurfaceHtml(html);
  const sanitizedFallbackVisibleText = policyHtml === html
    ? fallbackVisibleText
    : htmlToVisibleText(policyHtml);
  const legacyCenterPanelCandidates = extractLegacyCenterPanelPolicyBlocks(policyHtml)
    .map((block) => stripConsentSurfacePreambleFromPolicyText(htmlToVisibleText(stripPageChromeHtml(block))))
    .filter((text) => text.length > 0);
  const scopedBodyCandidates = extractPolicyBodyCandidateTexts(policyHtml)
    .map(stripConsentSurfacePreambleFromPolicyText)
    .filter((text) => text.length > 0);
  const candidates = [
    ...extractStructuredPolicyMetadataTexts(policyHtml),
    ...scopedBodyCandidates,
    htmlToVisibleText(stripPageChromeHtml(policyHtml)),
    sanitizedFallbackVisibleText,
    ...(policyHtml === html ? [htmlToVisibleText(html)] : []),
  ].map(stripConsentSurfacePreambleFromPolicyText).filter((text) => text.length > 0);
  const best = candidates.reduce((currentBest, candidate) =>
    shouldAdoptPolicyDocumentText(candidate, currentBest, { allowTopicDominant: true }) ? candidate : currentBest,
  candidates[0] ?? fallbackVisibleText);
  const legacyCenterPanel = preferredLegacyCenterPanelPolicyText(legacyCenterPanelCandidates, best);
  if (legacyCenterPanel) return legacyCenterPanel;
  return preferredScopedPolicyBodyText(scopedBodyCandidates, best) ?? best;
}

function preferredLegacyCenterPanelPolicyText(scopedCandidates: string[], fullCandidate: string): string | undefined {
  const fullLength = normalizeWhitespace(fullCandidate).length;
  const eligible = scopedCandidates.filter((candidate) => {
    const normalized = normalizeWhitespace(candidate);
    if (normalized.length < 500 || normalized.length < fullLength * 0.2) return false;
    const classification = classifyPrivacySurface({
      title: normalized.slice(0, 320),
      surroundingText: normalized.slice(0, 8_000),
    });
    return classification.surfaceType !== "unknown" || gdprTransparencyTopicMatchCount(normalized) > 0;
  });
  if (eligible.length === 0) return undefined;
  return eligible.reduce((best, candidate) =>
    policyTextQualityScore(candidate) > policyTextQualityScore(best) ? candidate : best,
  eligible[0]!);
}

function preferredScopedPolicyBodyText(scopedCandidates: string[], fullCandidate: string): string | undefined {
  const fullLength = normalizeWhitespace(fullCandidate).length;
  if (fullLength < 800) return undefined;
  const minimumScopedLength = Math.max(500, Math.floor(fullLength * 0.25));
  const maximumScopedLength = Math.floor(fullLength * 0.85);
  const eligible = scopedCandidates.filter((candidate) => {
    const length = normalizeWhitespace(candidate).length;
    if (length < minimumScopedLength || length > maximumScopedLength) return false;
    const classification = classifyPrivacySurface({
      title: candidate.slice(0, 320),
      surroundingText: candidate.slice(0, 8_000),
    });
    return classification.surfaceType !== "unknown" || gdprTransparencyTopicMatchCount(candidate) > 0;
  });
  if (eligible.length === 0) return undefined;
  const selected = eligible.reduce((best, candidate) =>
    policyTextQualityScore(candidate) > policyTextQualityScore(best) ? candidate : best,
  eligible[0]!);
  return policyTextQualityScore(selected) >= policyTextQualityScore(fullCandidate) - 50
    ? selected
    : undefined;
}

/**
 * Late-budget candidates have already completed their network fetch. Keep their
 * full visible policy text, but avoid the normal resolver's repeated whole-HTML
 * candidate extraction. Those repeated passes can block the event loop long
 * enough to prevent the canonical evidence bundle from being retained.
 */
export function resolvePrefetchedPolicyVisibleText(html: string): string {
  return stripConsentSurfacePreambleFromPolicyText(htmlToVisibleText(html));
}

export function boundedPrefetchedPolicyAnalysisText(visibleText: string): string {
  return boundedPolicyAnalysisExcerpt(visibleText);
}

export function stripConsentSurfacePreambleFromPolicyText(value: string): string {
  const text = normalizeWhitespace(value);
  const heading = /\b(?:privacy policy|privacy notice|data protection notice|data privacy notice)\b/i.exec(text);
  if (!heading || heading.index < 40 || heading.index > 1_500) {
    return text;
  }
  const prefix = text.slice(0, heading.index);
  const consentSignals = [
    /\bconsent(?:ing)?\b/i,
    /\bcookie(?:s)?\b/i,
    /\b(?:agree|accept all|reject all|more options|manage preferences|privacy choices)\b/i,
    /\bpartners?\b.{0,120}\b(?:store|access|process)\b/i,
    /\bIAB(?:GPP|TCF)?\b/i
  ].filter((pattern) => pattern.test(prefix)).length;
  return consentSignals >= 2 ? text.slice(heading.index) : text;
}

export function extractPolicySections(input: {
  html: string;
  sourceUrl: string;
  visibleText: string;
}): PolicySurfaceObservation["retainedPolicySections"] {
  // These four extractors and their source-offset hashes use the exact same
  // sanitized document. Strip page chrome once, without changing retained bytes.
  const sanitizedHtml = stripPageChromeHtml(input.html);
  const htmlSections = extractPolicySectionsFromHtml(sanitizedHtml, input.sourceUrl);
  const definitionSections = extractPolicyDefinitionSectionsFromHtml(sanitizedHtml, input.sourceUrl);
  const labeledBlockSections = extractPolicyLabeledBlockSectionsFromHtml(sanitizedHtml, input.sourceUrl);
  const tableSections = extractPolicyTableRowsFromHtml(sanitizedHtml, input.sourceUrl);
  const fallbackSections = extractPolicySectionsFromVisibleText(input.visibleText, input.sourceUrl);
  const topicWindowSections = extractCanonicalTopicWindowSectionsFromVisibleText(
    input.visibleText,
    input.sourceUrl,
  );
  const unstructuredBodySections = htmlSections.length < 3
    ? extractBoundedUnstructuredPolicyBodySections(input.visibleText, input.sourceUrl, topicWindowSections.length > 0 ? 2 : 48)
    : [];
  // A short policy with one or two real headings is still structurally useful.
  // Preserve those heading/body/list sections and supplement them with the
  // visible-text fallback instead of discarding the semantic HTML entirely.
  const baseSections = htmlSections.length >= 3
    ? htmlSections
    : [...htmlSections, ...fallbackSections];
  const seenSections = new Set<string>();
  const sections = [
    ...tableSections,
    ...definitionSections,
    ...labeledBlockSections,
    ...baseSections,
    ...topicWindowSections,
    ...unstructuredBodySections,
  ].filter((section) => {
    const key = JSON.stringify([
      section.sourceUrl,
      normalizeWhitespace(section.heading),
      normalizeWhitespace(section.textExcerpt),
    ]);
    if (seenSections.has(key)) return false;
    seenSections.add(key);
    return true;
  });
  const normalizedVisibleText = normalizeWhitespace(input.visibleText);
  const normalizedVisibleTextSha256 = sha256Text(normalizedVisibleText);
  const sanitizedHtmlSha256 = sha256Text(sanitizedHtml);
  const boundedSections = sections
    .map((originalSection) => {
      const section = restoreDpoAuthorityContext(originalSection, normalizedVisibleText);
      const normalizedText = normalizeWhitespace(section.textExcerpt);
      const sourceOffsetBasis = section.sourceOffsetBasis ?? "normalized_visible_text";
      return {
        ...section,
        heading: normalizeWhitespace(section.heading).slice(0, 160) || "Policy section",
        textExcerpt: completePolicyExcerpt(normalizedText, 1_200),
        sourceOffsetBasis,
        documentTextSha256: sourceOffsetBasis === "sanitized_html"
          ? sanitizedHtmlSha256
          : normalizedVisibleTextSha256,
        evidenceTextSha256: sha256Text(completePolicyExcerpt(normalizedText, 1_200)),
        sourceTextChars: sourceOffsetBasis === "sanitized_html"
          ? sanitizedHtml.length
          : normalizedVisibleText.length,
        extractionState: normalizedText.length > 1_200 ? "truncated" as const : "complete" as const,
      };
    })
    .filter((section) => section.textExcerpt.length >= 80);
  return retainedPolicySectionsForObservation(boundedSections, 80, true);
}

function restoreDpoAuthorityContext(section: RetainedPolicySection, source: string): RetainedPolicySection {
  if (section.extractionMethod !== "visible_text_heading" ||
      !/\b(?:data protection officer|dpo)\b/i.test(section.heading) ||
      !Number.isInteger(section.charStart) || section.charStart! < 0) return section;
  const start = section.charStart!, excerpt = normalizeWhitespace(section.textExcerpt);
  if (source.slice(start, start + excerpt.length) !== excerpt) return section;
  const prefixStart = Math.max(0, start - 400), prefix = source.slice(prefixStart, start);
  const authority = [...prefix.matchAll(new RegExp(OVERSIGHT_AUTHORITY_INTRO.source, "gi"))].at(-1);
  if (!authority) return section;
  const authorityStart = prefixStart + authority.index!;
  const restored = source.slice(authorityStart, start + excerpt.length);
  // Preserve the exact source relation when a visible-text heading split cuts
  // off whose officer this is. The existing 1200-character retention cap still
  // applies after this repair; offsets and hashes use the same source string.
  return { ...section, textExcerpt: restored, charStart: authorityStart,
    charEnd: start + excerpt.length, quality: policySectionQuality(restored) };
}

function extractBoundedUnstructuredPolicyBodySections(
  visibleText: string,
  sourceUrl: string,
  maximumSections = 48,
): RetainedPolicySection[] {
  const normalized = normalizeWhitespace(visibleText);
  if (normalized.length <= 1_200) {
    return [];
  }

  const sections: RetainedPolicySection[] = [];
  let start = 0;
  while (start < normalized.length && sections.length < maximumSections) {
    const maximumEnd = Math.min(normalized.length, start + 1_000);
    const sentenceBoundaries = [
      normalized.lastIndexOf(". ", maximumEnd),
      normalized.lastIndexOf("? ", maximumEnd),
      normalized.lastIndexOf("! ", maximumEnd),
    ].filter((index) => index >= start + 600 && index < maximumEnd);
    const end = sentenceBoundaries.length > 0
      ? Math.max(...sentenceBoundaries) + 1
      : maximumEnd;
    const textExcerpt = normalizeWhitespace(normalized.slice(start, end));
    if (textExcerpt.length >= 80) {
      sections.push({
        sourceUrl,
        heading: `Policy body section ${sections.length + 1}`,
        textExcerpt,
        extractionMethod: "unstructured_body_window",
        sourceOffsetBasis: "normalized_visible_text",
        charStart: start,
        charEnd: end,
        quality: policySectionQuality(textExcerpt),
      });
    }
    if (end >= normalized.length) {
      break;
    }
    start = Math.max(start + 1, end - 160);
  }
  return sections;
}

function extractCanonicalTopicWindowSectionsFromVisibleText(
  visibleText: string,
  sourceUrl: string,
): RetainedPolicySection[] {
  const normalized = normalizeWhitespace(visibleText);
  if (normalized.length <= 1_200) {
    return [];
  }

  return classifyGdprTransparencyTopics({ text: normalized, maxMatches: 24, retainSemanticAlternatives: true }).matches.flatMap((match) => {
    const termPattern = new RegExp(
      escapeRegExp(match.matchedTerm).replace(/\\ /g, "\\s+"),
      "giu",
    );
    const occurrences: Array<{ index: number; 0: string }> = Array.from(normalized.matchAll(termPattern))
      .slice(0, 32).map((located) => ({ index: located.index!, 0: located[0] }));
    // Semantic matchedTerm values are classifier labels, not source strings.
    // Locate the retained source excerpt instead; do not invent an offset for
    // a label or manufacture a customer quote from it.
    if (occurrences.length === 0) {
      const sourceExcerpt = normalizeWhitespace(match.evidenceExcerpt);
      const index = normalized.indexOf(sourceExcerpt);
      if (index >= 0) occurrences.push({ index, 0: sourceExcerpt });
    }
    const windows = occurrences.flatMap((located) => {
      if (located.index === undefined) return [];
      const exactBoundClause = match.topic === "international_transfers"
        ? findGermanTransferDisclosure(located[0])
        : match.topic === "processing_purposes" ? findBoundedUsageOrRecruitmentPurpose(located[0]) : undefined;
      if (exactBoundClause === located[0]) {
        // The complete qualified declaration is already bounded and literal.
        // Do not expand it into an abbreviation-split surrounding window.
        return [{ start: located.index, end: located.index + located[0].length,
          textExcerpt: located[0], quality: policySectionQuality(located[0]), score: 124 }];
      }
      const anchorStart = located.index;
      const anchorEnd = anchorStart + located[0].length;
      const precedingBoundaries = [
        normalized.lastIndexOf(". ", anchorStart),
        normalized.lastIndexOf("? ", anchorStart),
        normalized.lastIndexOf("! ", anchorStart),
      ];
      const precedingBoundary = Math.max(...precedingBoundaries);
      const start = precedingBoundary >= 0 && anchorStart - precedingBoundary <= 360
        ? precedingBoundary + 2
        : Math.max(0, anchorStart - 320);
      const maximumEnd = Math.min(normalized.length, start + 1_000);
      const followingBoundaries = Array.from(
        normalized.slice(anchorEnd, maximumEnd).matchAll(/[.!?](?:\s+|$)/g),
        (boundary) => anchorEnd + boundary.index!,
      ).filter((index) => index >= anchorEnd + 40 &&
        !/\b(?:Art|Abs|Nr|No|Mr|Ms|Dr|ff)\.$/i.test(normalized.slice(Math.max(0, index - 8), index + 1)));
      const end = followingBoundaries.length > 0
        ? Math.max(...followingBoundaries) + 1
        : maximumEnd;
      const textExcerpt = normalizeWhitespace(normalized.slice(start, end));
      if (textExcerpt.length < 80) return [];
      const rejection = sharedArticle13DisclosureRejectReason(
        textExcerpt,
        match.topic,
        { mode: match.matchedLocale === "en" ? "scan_core" : "multilingual_classifier" },
      );
      const quality = policySectionQuality(textExcerpt);
      return [{
        start,
        end,
        textExcerpt,
        quality,
        score: (rejection === null ? 100 : 0) +
          (quality === "strong" ? 20 : quality === "partial" ? 10 : 0) +
          Math.min((textExcerpt.match(/[.!?。！？؟]/gu) ?? []).length, 4),
      }];
    });
    const selected = windows.sort((left, right) => right.score - left.score || left.start - right.start)[0];
    if (!selected) return [];
    return [{
      sourceUrl,
      heading: occurrences[0]?.[0] === normalizeWhitespace(match.evidenceExcerpt)
        ? "Policy section"
        : match.matchedTerm.slice(0, 160),
      textExcerpt: selected.textExcerpt,
      extractionMethod: "canonical_topic_window" as const,
      sourceOffsetBasis: "normalized_visible_text" as const,
      charStart: selected.start,
      charEnd: selected.end,
      quality: selected.quality,
    }];
  });
}

type CookieDisclosureColumn =
  | "cookieName"
  | "provider"
  | "duration"
  | "purpose";

const COOKIE_DISCLOSURE_HEADER_PATTERNS: Record<CookieDisclosureColumn, RegExp> = {
  cookieName: /^(?:cookie name|name of cookie|cookie|nom du cookie|nombre de la cookie|nombre de cookie|nome del cookie|cookienaam|cookie naam|nazwa pliku cookie)$/i,
  provider: /^(?:provider|vendor|service provider|fournisseur|proveedor|fornitore|aanbieder|dostawca)$/i,
  duration: /^(?:expiry|expiration|expires|duration|lifetime|retention|caducidad|duree|expiration du cookie|scadenza|durata|vervaldatum|looptijd|wygasniecie)$/i,
  purpose: /^(?:purpose|description|function|use|usage|finalite|fonction|finalidad|funcion|scopo|funzione|doel|functie|cel|przeznaczenie)$/i,
};

function normalizeCookieDisclosureHeader(value: string) {
  return normalizeWhitespace(value)
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[_|:–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function cookieDisclosureColumn(value: string): CookieDisclosureColumn | null {
  const normalized = normalizeCookieDisclosureHeader(value);
  for (const [column, pattern] of Object.entries(COOKIE_DISCLOSURE_HEADER_PATTERNS) as Array<
    [CookieDisclosureColumn, RegExp]
  >) {
    if (pattern.test(normalized)) {
      return column;
    }
  }
  return null;
}

function cookieDisclosureCategory(value: string): PolicyCookieDisclosureObservation["category"] {
  const normalized = normalizeCookieDisclosureHeader(value);
  if (
    /\b(?:non essential|nonessential|non necessary|optional|marketing|advertising|cookies non essentiels|cookies no esenciales|cookie non essenziali|niet essentiele cookies|opcjonalne pliki cookie)\b/i.test(normalized)
  ) {
    return "non_essential";
  }
  if (
    /\b(?:essential|strictly necessary|necessary cookies|cookies essentiels|cookies esenciales|cookie essenziali|essentiele cookies|niezbedne pliki cookie)\b/i.test(normalized)
  ) {
    return "essential";
  }
  return "unknown";
}

function normalizeCookieDisclosureValue(value: string | undefined, maxLength: number) {
  const normalized = normalizeWhitespace(value ?? "").replace(/^[-–—]+|[-–—]+$/g, "").trim();
  return normalized.length > 0 ? normalized.slice(0, maxLength) : undefined;
}

function validPolicyCookieName(value: string | undefined) {
  const normalized = normalizeCookieDisclosureValue(value, 200)?.replace(/^`+|`+$/g, "");
  if (
    !normalized ||
    /^(?:cookie|cookie name|name|provider|purpose|duration|expiry)$/i.test(normalized) ||
    normalized.split(/\s+/).length > 4 ||
    /[.!?]\s+[A-Z]/.test(normalized)
  ) {
    return null;
  }
  return /^[A-Za-z0-9_.$:#*+\-\[\]]{1,200}$/.test(normalized) ? normalized : null;
}

function nearestPolicyTableHeading(html: string, tableIndex: number) {
  const prefix = html.slice(0, tableIndex);
  const headings = Array.from(
    prefix.matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi),
  );
  return htmlToVisibleText(headings.at(-1)?.[1] ?? "");
}

function extractPolicyCookieDisclosuresFromHtml(
  html: string,
  sourceUrl: string,
): PolicyCookieDisclosureObservation[] {
  const cleanHtml = stripPageChromeHtml(html);
  return Array.from(cleanHtml.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi))
    .flatMap((tableMatch) => {
      const tableHtml = tableMatch[1] ?? "";
      const rows = Array.from(tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi))
        .map((rowMatch) =>
          Array.from((rowMatch[1] ?? "").matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi))
            .map((cellMatch) => ({
              isHeader: (cellMatch[1] ?? "").toLowerCase() === "th",
              text: htmlToVisibleText(cellMatch[2] ?? ""),
            }))
            .filter((cell) => cell.text.length > 0)
        )
        .filter((row) => row.length > 0);
      const headerRowIndex = rows.findIndex((row) =>
        row.some((cell) => cell.isHeader) ||
        row.filter((cell) => cookieDisclosureColumn(cell.text) !== null).length >= 2
      );
      if (headerRowIndex < 0) {
        return [];
      }

      const headerRow = rows[headerRowIndex] ?? [];
      const columns = new Map<CookieDisclosureColumn, number>();
      headerRow.forEach((cell, index) => {
        const column = cookieDisclosureColumn(cell.text);
        if (column && !columns.has(column)) {
          columns.set(column, index);
        }
      });
      const cookieNameIndex = columns.get("cookieName");
      if (
        cookieNameIndex === undefined ||
        ![columns.get("provider"), columns.get("duration"), columns.get("purpose")]
          .some((index) => index !== undefined)
      ) {
        return [];
      }

      const category = cookieDisclosureCategory(
        nearestPolicyTableHeading(cleanHtml, tableMatch.index ?? 0),
      );
      return rows.slice(headerRowIndex + 1).flatMap((row) => {
        const cookieName = validPolicyCookieName(row[cookieNameIndex]?.text);
        if (!cookieName) {
          return [];
        }
        return [{
          cookieName,
          provider: normalizeCookieDisclosureValue(
            row[columns.get("provider") ?? -1]?.text,
            240,
          ),
          duration: normalizeCookieDisclosureValue(
            row[columns.get("duration") ?? -1]?.text,
            160,
          ),
          purpose: normalizeCookieDisclosureValue(
            row[columns.get("purpose") ?? -1]?.text,
            640,
          ),
          category,
          sourceUrl,
          evidenceRef: `policy_cookie_${stableHash(`${sourceUrl}|${cookieName}`)}`,
          parserProvenance: "policy_cookie_table_dom.v1" as const,
          confidence: 0.96,
        }];
      });
    });
}

function extractPolicyCookieDisclosuresFromSections(
  sections: PolicySurfaceObservation["retainedPolicySections"],
  sourceUrl: string,
): PolicyCookieDisclosureObservation[] {
  return sections.flatMap((section) => {
    const match = section.textExcerpt.match(
      /(?:^|\.\s*)(?:cookie name|name of cookie|cookie)\s*:\s*(.+?)\.\s*(?:provider|vendor)\s*:\s*(.+?)(?:\.\s*(?:expiry|expiration|duration|lifetime)\s*:\s*(.+?))?(?:\.\s*(?:purpose|description|function|usage)\s*:\s*(.+?))?$/i,
    );
    const cookieName = validPolicyCookieName(match?.[1]);
    if (!cookieName) {
      return [];
    }
    return [{
      cookieName,
      provider: normalizeCookieDisclosureValue(match?.[2], 240),
      duration: normalizeCookieDisclosureValue(match?.[3], 160),
      purpose: normalizeCookieDisclosureValue(match?.[4], 640),
      category: cookieDisclosureCategory(section.heading),
      sourceUrl,
      evidenceRef: `policy_cookie_${stableHash(`${sourceUrl}|${cookieName}`)}`,
      parserProvenance: "policy_cookie_table_text.v1" as const,
      confidence: 0.78,
    }];
  });
}

export function extractPolicyCookieDisclosures(input: {
  html: string;
  retainedPolicySections: PolicySurfaceObservation["retainedPolicySections"];
  sourceUrl: string;
  tableRows?: PolicyCookieDisclosureObservation[];
}): PolicyCookieDisclosureObservation[] {
  const rows = [
    ...(input.tableRows ?? extractPolicyCookieDisclosuresFromHtml(input.html, input.sourceUrl)),
    ...extractPolicyCookieDisclosuresFromSections(
      input.retainedPolicySections,
      input.sourceUrl,
    ),
  ];
  const deduped = new Map<string, PolicyCookieDisclosureObservation>();
  for (const row of rows) {
    const key = `${row.sourceUrl.toLowerCase()}|${row.cookieName.toLowerCase()}`;
    const current = deduped.get(key);
    if (!current || row.confidence > current.confidence) {
      deduped.set(key, row);
    }
  }
  return [...deduped.values()].slice(0, 250);
}

function extractPolicyTableRowsFromHtml(cleanHtml: string, sourceUrl: string): RetainedPolicySection[] {
  type Cell = { isHeader: boolean; text: string; ambiguousSpan: boolean };
  type Row = { cells: Cell[]; start: number; end: number };
  type Table = { rows: Row[]; nested: boolean; context?: string; row?: Row; cell?: { start: number; isHeader: boolean; ambiguousSpan: boolean } };
  const stack: Table[] = [];
  const tables: Table[] = [];
  // Balance table boundaries before interpreting rows. A non-greedy table/row
  // regex can join an outer header with a different nested table's data.
  for (const tag of cleanHtml.matchAll(/<\/?(?:table|tr|th|td)\b[^>]*>/gi)) {
    const name = /^<\/?(\w+)/.exec(tag[0])![1]!.toLowerCase();
    const closing = tag[0].startsWith("</");
    const index = tag.index!;
    if (name === "table") {
      if (!closing) {
        if (stack.length) stack.at(-1)!.nested = true;
        const parent = stack.at(-1);
        const context = parent?.row?.cells.length === 1 && !parent.row.cells[0]!.ambiguousSpan && parent.row.cells[0]!.text.length <= 160
          ? parent.row.cells[0]!.text : undefined;
        stack.push({ rows: [], nested: false, context });
      } else {
        const table = stack.pop();
        if (table && !table.nested) tables.push(table);
      }
      continue;
    }
    const table = stack.at(-1);
    if (!table) continue;
    if (name === "tr") {
      if (!closing) { table.row = { cells: [], start: index, end: index }; table.cell = undefined; }
      else if (table.row) {
        table.row.end = index + tag[0].length;
        if (table.row.cells.length) table.rows.push(table.row);
        table.row = undefined; table.cell = undefined;
      }
    } else if (table.row) {
      if (!closing) table.cell = {
        start: index + tag[0].length,
        isHeader: name === "th" && !/\bscope\s*=\s*["']?row\b/i.test(tag[0]),
        ambiguousSpan: /\b(?:rowspan|colspan)\s*=\s*["']?(?!1(?:["'\s>]|$))\d+/i.test(tag[0]),
      };
      else if (table.cell) {
        const text = htmlToVisibleText(cleanHtml.slice(table.cell.start, index));
        // Preserve empty columns so a later value cannot shift under a header.
        table.row.cells.push({ text, isHeader: table.cell.isHeader, ambiguousSpan: table.cell.ambiguousSpan });
        table.cell = undefined;
      }
    }
  }
  const headerLabel = /^(?:purpose(?:\/activity| of (?:the )?processing)?|activity|lawful basis|legal basis|type of (?:personal )?data|data categor(?:y|ies)|retention(?: period)?|storage period|recipient(?:s| categories)?|service provider|cookie name|duration)$/i;
  return tables.flatMap((table, tableIndex) => {
    const first = table.rows[0];
    const header = first && first.cells.length > 1 && first.cells.every(cell => !cell.ambiguousSpan &&
      (cell.isHeader || headerLabel.test(cell.text)));
    const headers = header ? first.cells.map(cell => cell.text) : [];
    return (header ? table.rows.slice(1) : table.rows).flatMap((row, rowIndex) => {
      // Ambiguous spanning layouts remain available through ordinary policy
      // text/heading extraction; do not manufacture a column relationship.
      if (row.cells.some(cell => cell.ambiguousSpan)) return [];
      const aligned = headers.length === row.cells.length;
      const textExcerpt = normalizeWhitespace(row.cells.map((cell, index) =>
        aligned && headers[index] ? `${headers[index]}: ${cell.text}` : cell.text).filter(Boolean).join(". "));
      return [{ sourceUrl,
        heading: normalizeWhitespace(`${table.context || (headers.length ? headers.join(" | ") : `Table ${tableIndex + 1}`)} — ${row.cells[0]?.text || `row ${rowIndex + 1}`}`).slice(0, 160),
        textExcerpt, extractionMethod: "html_table_row" as const, sourceOffsetBasis: "sanitized_html" as const,
        charStart: row.start, charEnd: row.end,
        quality: textExcerpt.length >= 120 ? "partial" as const : "limited" as const,
      }];
    });
  });
}

function extractPolicySectionsFromHtml(cleanHtml: string, sourceUrl: string): RetainedPolicySection[] {
  const semanticHeadings = Array.from(
    cleanHtml.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi),
  ).map((match) => ({
    index: match.index ?? 0,
    raw: match[0] ?? "",
    heading: htmlToVisibleText(match[2] ?? ""),
    level: Number.parseInt(match[1] ?? "3", 10),
  }));
  const ariaHeadings = Array.from(
    cleanHtml.matchAll(/<([a-z][\w:-]*)\b([^>]*(?:role=["']heading["']|aria-level=["'][1-6]["'])[^>]*)>([\s\S]*?)<\/\1>/gi),
  ).map((match) => ({
    index: match.index ?? 0,
    raw: match[0] ?? "",
    heading: htmlToVisibleText(match[3] ?? ""),
    level: Number.parseInt((match[2] ?? "").match(/aria-level=["']([1-6])["']/i)?.[1] ?? "3", 10),
  }));
  const matches = [...semanticHeadings, ...ariaHeadings]
    .filter((match) => match.heading.length > 0)
    .filter((match, index, all) => all.findIndex((candidate) => candidate.index === match.index) === index)
    .sort((left, right) => left.index - right.index);
  if (matches.length === 0) {
    return [];
  }
  return matches.map((match, index) => {
    const next = matches.slice(index + 1).find((candidate) => candidate.level <= match.level)?.index ?? cleanHtml.length;
    const sectionHtml = cleanHtml.slice(match.index + match.raw.length, next);
    const text = htmlToVisibleText(sectionHtml);
    return {
      sourceUrl,
      heading: match.heading,
      textExcerpt: text,
      extractionMethod: "html_heading_hierarchy" as const,
      sourceOffsetBasis: "sanitized_html" as const,
      charStart: match.index,
      charEnd: next,
      quality: policySectionQuality(text),
    };
  });
}

function extractPolicyDefinitionSectionsFromHtml(
  cleanHtml: string,
  sourceUrl: string,
): RetainedPolicySection[] {
  return Array.from(cleanHtml.matchAll(/<dl\b[^>]*>([\s\S]*?)<\/dl>/gi)).flatMap((listMatch) => {
    const listHtml = listMatch[1] ?? "";
    const terms = Array.from(listHtml.matchAll(/<dt\b[^>]*>([\s\S]*?)<\/dt>/gi));
    return terms.flatMap((termMatch, termIndex) => {
      const heading = htmlToVisibleText(termMatch[1] ?? "");
      const bodyStart = (termMatch.index ?? 0) + (termMatch[0]?.length ?? 0);
      const bodyEnd = terms[termIndex + 1]?.index ?? listHtml.length;
      const body = htmlToVisibleText(listHtml.slice(bodyStart, bodyEnd));
      const topicMatches = classifyGdprTransparencyTopics({
        section: { body, heading },
      }).matches;
      if (heading.length === 0 || body.length < 80 || topicMatches.length === 0) {
        return [];
      }
      const listOffset = (listMatch.index ?? 0);
      return [{
        sourceUrl,
        heading,
        textExcerpt: body,
        extractionMethod: "html_definition_pair" as const,
        sourceOffsetBasis: "sanitized_html" as const,
        charStart: listOffset + (termMatch.index ?? 0),
        charEnd: listOffset + bodyEnd,
        quality: policySectionQuality(body),
      }];
    });
  });
}

function extractPolicyLabeledBlockSectionsFromHtml(
  cleanHtml: string,
  sourceUrl: string,
): RetainedPolicySection[] {
  return Array.from(
    cleanHtml.matchAll(/<(p|li)\b[^>]*>\s*<(strong|b)\b[^>]*>([\s\S]*?)<\/\2>([\s\S]*?)<\/\1>/gi),
  ).flatMap((match) => {
    const heading = htmlToVisibleText(match[3] ?? "");
    const body = htmlToVisibleText(match[4] ?? "");
    const topicMatches = classifyGdprTransparencyTopics({
      section: { body, heading },
    }).matches;
    if (heading.length === 0 || body.length < 80 || topicMatches.length === 0) {
      return [];
    }
    const start = match.index ?? 0;
    return [{
      sourceUrl,
      heading,
      textExcerpt: body,
      extractionMethod: "html_labeled_block" as const,
      sourceOffsetBasis: "sanitized_html" as const,
      charStart: start,
      charEnd: start + (match[0]?.length ?? 0),
      quality: policySectionQuality(body),
    }];
  });
}

function extractPolicySectionsFromVisibleText(visibleText: string, sourceUrl: string): RetainedPolicySection[] {
  const normalized = normalizeWhitespace(visibleText);
  const legacyEnglishHeadings = [
    "Your privacy controls",
    "Exporting and deleting your information",
    "Exporting & deleting your information",
    "Retaining your information",
    "Compliance and cooperation with regulators",
    "Compliance & cooperation with regulators",
    "Automated systems",
    "European requirements",
    "Data transfers",
    "Legal basis",
    "Sharing your information",
    "Why Google collects data",
    "Information Google collects",
  ];
  const canonicalHeadings = classifyGdprTransparencyTopics({
    maxMatches: 24,
    text: normalized,
  }).matches.map((match) => match.matchedTerm);
  const headings = uniqueStrings([...legacyEnglishHeadings, ...canonicalHeadings]);
  const matches = headings.flatMap((heading) => {
    const escaped = escapeRegExp(heading).replace(/\\ and\\ |\\ &\\ /g, "(?: and | & )");
    const pattern = new RegExp(`\\b${escaped}\\b`, "gi");
    return Array.from(normalized.matchAll(pattern)).map((match) => ({
      heading,
      index: match.index ?? 0,
    }));
  }).sort((a, b) => a.index - b.index);
  const deduped = matches.filter((match, index) =>
    index === 0 || match.index !== matches[index - 1]?.index
  );
  if (deduped.length === 0) {
    return [{
      sourceUrl,
      heading: "Policy body",
      textExcerpt: normalized,
      extractionMethod: "visible_text_heading",
      sourceOffsetBasis: "normalized_visible_text",
      charStart: 0,
      charEnd: normalized.length,
      quality: policySectionQuality(normalized),
    }];
  }
  return deduped.map((match, index) => {
    const nextIndex = deduped[index + 1]?.index ?? normalized.length;
    const text = normalized.slice(match.index, nextIndex);
    return {
      sourceUrl,
      heading: match.heading,
      textExcerpt: text,
      extractionMethod: "visible_text_heading" as const,
      sourceOffsetBasis: "normalized_visible_text" as const,
      charStart: match.index,
      charEnd: nextIndex,
      quality: policySectionQuality(text),
    };
  });
}

function policySectionQuality(text: string): RetainedPolicySection["quality"] {
  const normalized = normalizeWhitespace(text);
  const alphabeticWords = normalized.match(/[\p{L}][\p{L}'’\-]{1,}/gu) ?? [];
  const cjkCharacters = normalized.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? [];
  const hasNaturalLanguageDensity = alphabeticWords.length >= 20 || cjkCharacters.length >= 40;
  if (
    normalized.length >= 240 &&
    hasNaturalLanguageDensity &&
    /[.!?。！？؟]/u.test(normalized)
  ) {
    return "strong";
  }
  return normalized.length >= 120 ? "partial" : "limited";
}

export function retainedPolicySectionsForObservation(
  sections: RetainedPolicySection[],
  limit = 24,
  includeLimited = false,
): RetainedPolicySection[] {
  // Reserve evidence for each distinct disclosure before filling the bounded
  // inventory. Repeated multi-topic sections must not crowd out a rare topic.
  const eligible = sections.filter((section) => includeLimited || section.quality !== "limited");
  if (eligible.length <= limit) return eligible;
  const matches = new Map(eligible.map((section) => [section, canonicalSectionTopicMatches(section)]));
  const reserved = new Set(ARTICLE13_SECTION_PROFILES.flatMap((profile) => {
    const section = bestSectionForProfile(eligible, profile, matches);
    return section ? [section] : [];
  }));
  const ranked = eligible
    .map((section, sourceIndex) => ({
      section,
      sourceIndex,
      topicMatchCount: matches.get(section)?.length ?? 0,
    }))
    .sort((left, right) =>
      right.topicMatchCount - left.topicMatchCount ||
      (right.section.quality === "strong" ? 1 : 0) - (left.section.quality === "strong" ? 1 : 0) ||
      left.sourceIndex - right.sourceIndex
    )
    .map(({ section }) => section);
  const selected = new Set([...reserved, ...ranked].slice(0, limit));
  // Preserve document order and original source hashes/offsets. Selection is
  // evidence retention only; the existing topic/ownership gates still apply.
  return eligible.filter((section) => selected.has(section));
}

export function retainedArticle13SectionEvidenceFromSections(
  sections: RetainedPolicySection[],
  sourceUrl: string,
): RetainedArticle13SectionEvidence[] {
  const canonicalMatchesBySection = new Map(
    sections.map((section) => [
      section,
      canonicalSectionTopicMatches(section),
    ]),
  );
  return ARTICLE13_SECTION_PROFILES.flatMap((profile) => {
    const selected = bestSectionForProfile(sections, profile, canonicalMatchesBySection);
    if (!selected) {
      return [];
    }
    const canonicalMatches = canonicalMatchesBySection.get(selected) ?? [];
    const excerpt = rowSpecificPolicyExcerpt(
      bestSectionExcerptForProfile(selected, profile, canonicalMatches),
    );
    const signalObserved = sectionEvidenceStatus(
      profile,
      excerpt,
      `${selected.heading}\n${selected.textExcerpt}`,
      canonicalMatches,
    );
    return [{
      coverageArea: profile.disclosureType,
      selectedPolicySectionHeading: selected.heading,
      selectedPolicySectionExcerpt: excerpt.slice(0, 1_200),
      selectedPolicySectionUrl: selected.sourceUrl || sourceUrl,
      sectionExtractionMethod: selected.extractionMethod,
      sourceOffsetBasis: selected.sourceOffsetBasis,
      sourceDocumentTextSha256: selected.documentTextSha256,
      evidenceTextSha256: sha256Text(excerpt.slice(0, 1_200)),
      sourceCharStart: selected.charStart,
      sourceCharEnd: selected.charEnd,
      sectionExtractionState: selected.extractionState ?? "malformed",
      evidenceSource: "deterministic" as const,
      selectedEvidenceStrength: signalObserved === "observed" ? "strong" as const : signalObserved === "partial" ? "partial" as const : "limited" as const,
      signalObserved,
      extractionLimitation: selected.extractionState === "truncated"
        ? "selected_policy_section_truncated_by_retention_limit"
        : signalObserved === "not_confirmed"
          ? "section_retained_without_row_specific_disclosure"
          : undefined,
    }];
  });
}

function rowSpecificPolicyExcerpt(value: string): string {
  const excerpt = normalizeWhitespace(value);
  const firstUrlIndex = excerpt.search(/\bhttps?:\/\//i);
  return firstUrlIndex >= 80
    ? excerpt.slice(0, firstUrlIndex).trim()
    : excerpt;
}

function bestSectionForProfile(
  sections: RetainedPolicySection[],
  profile: (typeof ARTICLE13_SECTION_PROFILES)[number],
  canonicalMatchesBySection: Map<RetainedPolicySection, GdprTransparencyTopicMatch[]>,
): RetainedPolicySection | undefined {
  let best: {
    section: RetainedPolicySection;
    score: number;
    substantiveHeadingMatch: boolean;
    observed: boolean;
    structural: boolean;
    specificTransfer: boolean;
    generalProcessingBasis: boolean;
    controllerSubjectScore: number;
  } | undefined;
  const controllerSpecificSections = profile.disclosureType === "controller_contact"
    ? sections.filter((section) => !/(?:third parties?|service providers?).{0,100}(?:independent )?(?:data )?controllers?|acts as a processor|between the controller and the processor/i.test(section.textExcerpt))
    : sections;
  const candidateSections = controllerSpecificSections.length > 0 ? controllerSpecificSections : sections;
  for (const section of candidateSections) {
    const controllerSubjectScore = profile.subjectScope === "controller" ? controllerSubjectSectionScore(section) : 0;
    // A platform's officer is not the governing controller's officer. Do not
    // let structural extraction quality outrank subject ownership.
    if (profile.disclosureType === "dpo_contact" && controllerSubjectScore < 0) continue;
    if (profile.disclosureType === "dpo_contact" && OVERSIGHT_AUTHORITY_INTRO.test(section.textExcerpt) &&
        !ownDpoContactInMixedAuthoritySection(section)) continue;
    const haystack = `${section.heading}\n${section.textExcerpt}`;
    const canonicalMatches = canonicalMatchesBySection.get(section) ?? [];
    const canonicalTopicMatch = canonicalTopicMatchForDisclosure(canonicalMatches, profile.disclosureType);
    let headingMatched = false;
    let score = 0;
    if (canonicalTopicMatch) {
      score += canonicalTopicMatch.matchStrength === "direct" ? 8 : canonicalTopicMatch.matchStrength === "equivalent" ? 7 : 3;
    }
    for (const pattern of profile.headingPatterns) {
      if (pattern.test(section.heading)) {
        headingMatched = true;
        score += 6;
      }
      pattern.lastIndex = 0;
    }
    for (const pattern of profile.textPatterns) {
      if (pattern.test(haystack)) score += 2;
      pattern.lastIndex = 0;
    }
    if (profile.observedPattern.test(section.textExcerpt)) score += 5;
    profile.observedPattern.lastIndex = 0;
    if (
      profile.disclosureType === "processing_purposes" &&
      hasSubstantiveProcessingPurposesEvidence(haystack)
    ) {
      score += 8;
    }
    if (
      profile.disclosureType === "legal_basis" &&
      isArticle13DisclosureEvidenceUsable(haystack, profile.disclosureType)
    ) {
      score += 8;
    }
    if (profile.partialPattern?.test(section.textExcerpt)) score += 3;
    if (profile.partialPattern) profile.partialPattern.lastIndex = 0;
    if (profile.subjectScope === "controller") {
      score += controllerSubjectSectionScore(section);
    }
    if (section.quality === "strong") score += 1;
    if (score < 3) continue;
    const selectedExcerpt = bestSectionExcerptForProfile(section, profile, canonicalMatches);
    const evidenceStatus = sectionEvidenceStatus(profile, selectedExcerpt, haystack, canonicalMatches);
    const observed = evidenceStatus === "observed";
    const structural = section.extractionMethod?.startsWith("html_") === true;
    const specificTransfer = profile.disclosureType === "international_transfers" &&
      (RESIDENCE_RELATIVE_TRANSFER_PATTERN.test(selectedExcerpt) || /\b(?:personal data|personal information|your data|your information)\b.{0,180}\b(?:transferred|processed|stored|accessed)\b.{0,180}\b(?:USA|United States|outside (?:the )?(?:EEA|EU)|other countries)\b/i.test(selectedExcerpt));
    const generalProcessingBasis = profile.disclosureType === "legal_basis" &&
      (Boolean(findGermanOwnBasisStatement(selectedExcerpt)) || !/\b(?:fanpages?|job applicants?|application documents|recruitment|recruiting|talent pool)\b/i.test(haystack) &&
      /\b(?:process(?:ing|ed)?|collect(?:ion|ed)?)\b.{0,160}\b(?:data|information)\b.{0,180}\b(?:Art\.?\s*6|Article 6|consent|legitimate interests?|contract)\b/i.test(selectedExcerpt));
    const substantiveHeadingMatch = headingMatched &&
      evidenceStatus !== "not_confirmed";
    if (
      !best ||
      (observed && !best.observed) ||
      (observed === best.observed && controllerSubjectScore > best.controllerSubjectScore) ||
      (observed === best.observed && controllerSubjectScore === best.controllerSubjectScore && specificTransfer && !best.specificTransfer) ||
      (observed === best.observed && controllerSubjectScore === best.controllerSubjectScore && specificTransfer === best.specificTransfer && generalProcessingBasis && !best.generalProcessingBasis) ||
      (observed === best.observed && controllerSubjectScore === best.controllerSubjectScore && specificTransfer === best.specificTransfer && generalProcessingBasis === best.generalProcessingBasis && substantiveHeadingMatch && !best.substantiveHeadingMatch) ||
      (observed === best.observed && controllerSubjectScore === best.controllerSubjectScore && specificTransfer === best.specificTransfer && generalProcessingBasis === best.generalProcessingBasis && substantiveHeadingMatch === best.substantiveHeadingMatch && structural && !best.structural) ||
      (observed === best.observed && controllerSubjectScore === best.controllerSubjectScore && specificTransfer === best.specificTransfer && generalProcessingBasis === best.generalProcessingBasis && structural === best.structural && substantiveHeadingMatch === best.substantiveHeadingMatch && score > best.score)
    ) {
      best = { section, score, substantiveHeadingMatch, observed, structural, specificTransfer, generalProcessingBasis, controllerSubjectScore };
    }
  }
  return best && best.score >= 3 ? best.section : undefined;
}

// This relation identifies an external oversight authority, not merely a
// document mentioning a regulator. A regulator's own website can still name its
// own officer, and mixed sections can retain a separate explicit own contact.
const OVERSIGHT_AUTHORITY_INTRO = /\b(?:our (?:competent )?(?:supervisory|data protection) authority\s+(?:is|:)|(?:the )?(?:competent )?(?:supervisory|data protection) authority (?:for us|responsible for us)\s+(?:is|:))/i;

function ownDpoContactInMixedAuthoritySection(section: Pick<RetainedPolicySection, "textExcerpt">): string | undefined {
  const text = normalizeWhitespace(section.textExcerpt);
  const ownPattern = /\b(?:our (?:(?:appointed|designated) )?(?:data protection officer|dpo)|we have (?:appointed|designated) (?:a |the )?(?:data protection officer|dpo))\b/gi;
  let examined = 0;
  for (const own of text.matchAll(ownPattern)) {
    if (++examined > 16) break;
    const preceding = text.slice(Math.max(0, own.index! - 150), own.index);
    // A regulator quoting its own contact does not change the subject to the
    // publisher. Keep looking for a separately stated publisher contact.
    if (/\b(?:authority|regulator|commissioner)\b[^.!?]{0,100}\b(?:says|states|writes|explains)\b[^.!?]{0,30}$/i.test(preceding)) continue;
    let tail = text.slice(own.index, own.index! + 640);
    const authority = OVERSIGHT_AUTHORITY_INTRO.exec(tail);
    if (authority) tail = tail.slice(0, authority.index);
    const end = /[.!?](?:\s|$)/.exec(tail);
    if (end) tail = tail.slice(0, end.index + 1);
    const email = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.exec(tail);
    const candidate = email ? tail.slice(0, email.index + email[0].length) : tail.trim();
    if (!/\b(?:contact(?:ed)?|e-?mail|write|post|phone|telephone|call|form)\b/i.test(candidate) && !email) continue;
    if (isArticle13DisclosureEvidenceUsable(candidate, "dpo_contact")) return candidate;
  }
  return undefined;
}

function controllerSubjectSectionScore(section: RetainedPolicySection): number {
  const text = `${section.heading}\n${section.textExcerpt}`.toLowerCase();
  let sourceHostname: string | null = null;
  try {
    sourceHostname = new URL(section.sourceUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    sourceHostname = null;
  }
  const firstPartyContactObserved = sourceHostname
    ? text.includes(`@${sourceHostname}`) || text.includes(`https://${sourceHostname}`) || text.includes(`www.${sourceHostname}`)
    : false;
  const externalSubjectFramingObserved =
    /(?:data protection officer|datenschutzbeauftragte[rsn]?|dpo).{0,160}(?:service provider|platform operator|plattformbetreiber|third party|anbieter|provider)/i.test(text) ||
    /(?:service provider|platform operator|plattformbetreiber|third party|anbieter|provider).{0,160}(?:data protection officer|datenschutzbeauftragte[rsn]?|dpo)/i.test(text) ||
    /(?:linkedin|xing|facebook|instagram|platform operator|plattformbetreiber).{0,180}(?:jointly operated|joint controller|controller)/i.test(text) ||
    /(?:jointly operated|joint controller|controller).{0,180}(?:linkedin|xing|facebook|instagram|platform operator|plattformbetreiber)/i.test(text);
  const privacyServiceMarketingObserved =
    /(?:data protection officer|dpo)[-\s]*(?:as a service|service)|(?:our|managed)\s+(?:dpo|data protection)\s+services?/i.test(text);

  if (privacyServiceMarketingObserved) return -10;
  if (firstPartyContactObserved) return 10;
  if (externalSubjectFramingObserved) return -8;
  return 0;
}

function ownDpoAddresseeContactExcerpt(section: RetainedPolicySection): string | undefined {
  const text = normalizeWhitespace(section.textExcerpt);
  // A postal addressee often follows the email and street address. Selecting
  // around the officer title alone loses those routes, especially when a suite
  // number is followed by a full stop. Keep one contiguous source statement.
  const pattern = /\b(?:please )?contact us\b.{0,560}?\b(?:attn\.?|attention)\s*:?\s*(?:privacy(?: and)?\s+)?(?:data protection officer|dpo)\b\.?/gi;
  let examined = 0;
  for (const match of text.matchAll(pattern)) {
    if (++examined > 8) break;
    const prefix = text.slice(Math.max(0, match.index! - 70), match.index);
    if (/\b(?:do not|don't|should not|cannot|no longer)\s*$/i.test(prefix)) continue;
    const candidate = match[0];
    const email = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(candidate);
    const postal = /\b(?:by mail|by post|write to|postal address)\b.{0,220}\b\d{1,6}\s+[\p{L}]/iu.test(candidate);
    if (!email && !postal) continue;
    if (candidate.length <= 640 && isArticle13DisclosureEvidenceUsable(candidate, "dpo_contact")) return candidate;
  }
  return undefined;
}

const sectionExcerptCache = new WeakMap<RetainedPolicySection, Map<Article13DisclosureType, string>>();

function bestSectionExcerptForProfile(
  section: RetainedPolicySection,
  profile: (typeof ARTICLE13_SECTION_PROFILES)[number],
  canonicalMatches: GdprTransparencyTopicMatch[],
): string {
  let cached = sectionExcerptCache.get(section);
  const excerpt = cached?.get(profile.disclosureType);
  if (excerpt !== undefined) return excerpt;
  if (!cached) {
    cached = new Map();
    sectionExcerptCache.set(section, cached);
  }
  let selected = selectSectionExcerptForProfile(section, profile, canonicalMatches);
  if (profile.disclosureType === "processing_purposes") {
    const purpose = findBoundedUsageOrRecruitmentPurpose(section.textExcerpt);
    if (purpose && isArticle13DisclosureEvidenceUsable(purpose, profile.disclosureType)) selected = purpose;
  }
  if (profile.disclosureType === "legal_basis") {
    const basis = findGermanOwnBasisStatement(section.textExcerpt);
    if (basis && isArticle13DisclosureEvidenceUsable(basis, profile.disclosureType)) selected = basis;
  }
  if (profile.disclosureType === "international_transfers") {
    const declaration = findGermanTransferDisclosure(section.textExcerpt);
    if (declaration && isArticle13DisclosureEvidenceUsable(declaration, profile.disclosureType)) selected = declaration;
  }
  if (profile.disclosureType === "dpo_contact" && OVERSIGHT_AUTHORITY_INTRO.test(section.textExcerpt)) {
    const ownContact = ownDpoContactInMixedAuthoritySection(section);
    if (ownContact) selected = ownContact;
  }
  if (profile.disclosureType === "dpo_contact" && !OVERSIGHT_AUTHORITY_INTRO.test(section.textExcerpt)) {
    const contactRoute = ownDpoAddresseeContactExcerpt(section);
    if (contactRoute && !selected.includes(contactRoute)) selected = contactRoute;
  }
  if (profile.disclosureType === "processing_purposes" &&
      !canonicalMatches.some(match => match.topic === profile.disclosureType && match.matchedLocale !== "en") &&
      (!hasSubstantiveProcessingPurposesEvidence(selected) || !hasProcessingPurposeDataContext(selected))) {
    // A purpose cell can lose its named data category during sentence
    // compaction. Retry the same retained section, within the compact signal
    // budget, before considering this witness unsupported. No other document
    // or classifier label may supply the missing context.
    const boundSection = completePolicyExcerpt(normalizeWhitespace(section.textExcerpt), 640);
    if (hasProcessingPurposeDataContext(boundSection) &&
        isArticle13DisclosureEvidenceUsable(boundSection, profile.disclosureType)) selected = boundSection;
  }
  if (profile.disclosureType === "automated_decision_making_or_profiling" &&
      sharedArticle13DisclosureRejectReason(selected, profile.disclosureType) === "code_or_non_policy_excerpt" &&
      assessArticle13PolicyTextQuality(selected).reason === "low_quality_non_policy_text") {
    // A long retained policy paragraph can fail document-quality heuristics even
    // when it contains a complete practice statement. Retry a contiguous source
    // statement under the same qualification and 640-character budget. Never
    // bypass the quality guard or replace an already usable witness.
    const candidates = compactSourceDisclosureStatements(normalizeWhitespace(section.textExcerpt), profile.disclosureType, profile.observedPattern);
    if (candidates.length > 0) selected = candidates[0]!;
  }
  cached.set(profile.disclosureType, selected);
  return selected;
}

function selectSectionExcerptForProfile(
  section: RetainedPolicySection,
  profile: (typeof ARTICLE13_SECTION_PROFILES)[number],
  canonicalMatches: GdprTransparencyTopicMatch[],
): string {
  const text = normalizeWhitespace(section.textExcerpt);
  if (profile.disclosureType === "data_retention" && section.extractionMethod === "canonical_topic_window" && /<p>/i.test(text)) {
    // A retained CMS/markup window can contain neighboring choices and list
    // fragments. Prefer the exact canonical criterion from this same source,
    // within the existing compact-witness budget, without decoding the page.
    const criterion = canonicalMatches.find(match => match.topic === "data_retention" &&
      match.evidenceExcerpt.length <= 640 && text.includes(match.evidenceExcerpt) &&
      PERSONAL_CATEGORY_PURPOSE_RETENTION_PATTERN.test(match.evidenceExcerpt) &&
      isArticle13DisclosureEvidenceUsable(match.evidenceExcerpt, "data_retention"));
    if (criterion) return criterion.evidenceExcerpt;
  }
  // Preserve complete, bounded structural evidence before considering a short
  // classifier window. Headers keep table values attached to their meaning.
  const sourceHeading = section.extractionMethod === "html_heading_hierarchy" ||
    section.extractionMethod === "html_definition_pair";
  const structuralExcerpt = sourceHeading && !text.startsWith(section.heading)
    ? normalizeWhitespace(`${section.heading} ${text}`)
    : text;
  if (profile.disclosureType === "processing_purposes") {
    // Preserve the data-category/purpose pair rather than choosing a heading,
    // a standalone purpose cell, or a nearby rights paragraph. Both anchors
    // and the quote must come from this exact retained section.
    for (const pattern of [STRUCTURED_DATA_PURPOSE_PATTERN, NAMED_DATA_SERVICE_PURPOSE_PATTERN]) {
      const match = pattern.exec(text);
      if (!match) continue;
      const afterAnchor = match.index + match[0].length;
      const sentenceEnd = text.indexOf(". ", afterAnchor);
      const end = sentenceEnd < 0 ? text.length : sentenceEnd + 1;
      const bound = completePolicyExcerpt(text.slice(match.index, end), 640);
      if (hasProcessingPurposeDataContext(bound) && isArticle13DisclosureEvidenceUsable(bound, profile.disclosureType)) return bound;
    }
  }
  if (profile.disclosureType === "data_retention" && sourceHeading && text.length <= 640) {
    const statements = text.split(/(?<=[.!?])\s+/u);
    // A compact schedule can state a different duration for each data category.
    // Keep the exact source passage when every sentence qualifies on its own.
    if (statements.length > 1 && statements.every(statement =>
      /\b[1-9]\d*\s*(?:days?|weeks?|months?|years?)\b/i.test(statement) &&
      isArticle13DisclosureEvidenceUsable(statement, "data_retention")
    )) return text;
  }
  const preferredPatterns: Partial<Record<Article13DisclosureType, RegExp[]>> = {
    controller_contact: [
      /information on (?:the )?controller.{0,360}(?:e-?mail|email|tel(?:ephone)?|address|@[a-z0-9.-]+\.[a-z]{2,})/i,
      /(?:we|our organization|[A-Z][A-Za-z ]{2,80}) (?:is|are) the (?:data )?controller.{0,220}(?:contact|privacy@|data protection)/i,
      /(?:questions about this (?:privacy )?policy|contact us).{0,420}(?:privacy officer|privacy office|privacy contact|postal address|mailing address|attention:?\s*privacy officer)/i,
    ],
    processing_purposes: [
      /what do we use (?:your )?(?:personal )?(?:data|information) for.{0,360}/i,
      /we (?:collect|use|process|store).{0,220}(?:to|for) /i,
      /(?:your details|contact details|application data|application documents|(?:the )?data).{0,180}(?:used|processed|collected|stored).{0,180}(?:to|for(?: the purpose of)?).{0,240}/i,
    ],
    legal_basis: [/(?:our )?(?:legal|lawful) bases? (?:are|include).{0,260}(?:contract|legitimate interests?|legal obligations?|consent|public task|vital interests?)/i, /we rely on.{0,220}(?:consent|contract|legal obligation|legitimate interests).{0,160}(?:lawful bases|legal bases|processing)/i],
    data_retention: [
      /we retain.{0,260}(?:as long as|period|criteria|delete|anonymi[sz]e)/i,
      /we (?:only )?keep (?:your )?(?:personal )?(?:data|information).{0,180}(?:for as long as|until|while).{0,180}(?:need|required|purpose|law)/i,
    ],
    international_transfers: [/(?:we may |we |may )?transfer (?:your )?(?:personal )?(?:data|information).{0,260}(?:located )?outside (?:of )?(?:your |the )?(?:country|jurisdiction|eea|european economic area|uk|united kingdom|eu|european union)/i, /(?:personal data|personal information|information|data).{0,180}(?:transferred|processed|stored|accessed).{0,220}(?:united states|usa|other jurisdictions|other countries|outside)/i, /(?:we|our service providers?|our processors?) (?:transfer|store|process).{0,300}(?:outside|other countries|third countr(?:y|ies)|international).{0,300}(?:standard contractual clauses|adequacy|safeguards?|data privacy framework|protect)/i, /(?:international|cross-border|third-country) transfers?.{0,300}(?:standard contractual clauses|adequacy|safeguards?|data privacy framework|protect)/i],
    recipients_or_vendor_categories: [/(?:we|the company) (?:share|disclose|provide).{0,180}(?:personal data|personal information|information|data).{0,260}(?:service providers?|affiliates?|analytics providers?|advertising networks?|social networks?|platforms?|governmental authorities|third parties)/i],
    dpo_contact: [/(?:privacy office|data protection office|data protection officer|\bdpo\b(?!@)).{0,180}(?:@|contact|email|write|telephone|phone)/i],
  };
  const directPatterns = preferredPatterns[profile.disclosureType] ?? [];
  const sourceStatements = ["processing_purposes", "data_retention", "recipients_or_vendor_categories", "international_transfers", "legal_basis", "supervisory_authority"].includes(profile.disclosureType) &&
    (canonicalTopicMatchForDisclosure(canonicalMatches, profile.disclosureType) || profile.observedPattern.test(text))
    ? compactSourceDisclosureStatements(text, profile.disclosureType, profile.observedPattern)
    : [];
  profile.observedPattern.lastIndex = 0;
  if (sourceStatements.length > 0) return sourceStatements[0]!;
  for (const pattern of directPatterns) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    pattern.lastIndex = 0;
    if (!match || match.index === undefined) continue;
    const matchStart = match.index;
    const matchEnd = matchStart + match[0].length;
    if (profile.disclosureType === "dpo_contact") {
      const contact = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.exec(text.slice(matchStart, matchStart + 260));
      if (contact?.index !== undefined) {
        // Keep the designated officer and its contact together; a topic window
        // may also contain the preceding controller phone or following rights.
        return text.slice(matchStart, matchStart + contact.index + contact[0].length);
      }
    }
    const sentenceStartCandidates = [text.lastIndexOf(". ", matchStart), text.lastIndexOf("? ", matchStart), text.lastIndexOf("! ", matchStart)];
    const sentenceStart = Math.max(...sentenceStartCandidates) + (Math.max(...sentenceStartCandidates) >= 0 ? 2 : 0);
    const sentenceEndCandidates = [text.indexOf(". ", matchEnd), text.indexOf("? ", matchEnd), text.indexOf("! ", matchEnd)]
      .filter((index) => index >= matchEnd + 40)
      .filter((index) => !/\b(?:Art|Abs|Nr|No|Mr|Ms|Dr|lit|e\.g|i\.e)\.$/i.test(text.slice(Math.max(0, index - 8), index + 1)));
    const sentenceEnd = sentenceEndCandidates.length > 0 ? Math.min(...sentenceEndCandidates) + 1 : Math.min(text.length, matchEnd + 320);
    const sentenceExcerpt = text.slice(Math.max(0, sentenceStart), Math.min(text.length, sentenceEnd));
    if (sentenceExcerpt.length >= 20) {
      return completePolicyExcerpt(normalizeWhitespace(sentenceExcerpt), 1_200);
    }
  }
  if (
    // A structural witness must also survive the compact signal's 640-char
    // limit. Otherwise select the topic anchor below, not the introduction.
    structuralExcerpt.length <= 640 &&
    section.extractionMethod !== "unstructured_body_window" &&
    section.extractionMethod !== "canonical_topic_window" &&
    (((profile.observedPattern.test(structuralExcerpt) || ["recipients_or_vendor_categories", "data_retention", "automated_decision_making_or_profiling"].includes(profile.disclosureType)) && isArticle13DisclosureEvidenceUsable(structuralExcerpt, profile.disclosureType)) ||
      canonicalMatches.some((match) => match.topic === profile.disclosureType && match.matchedLocale !== "en") &&
      sharedArticle13DisclosureRejectReason(structuralExcerpt, profile.disclosureType, { mode: "multilingual_classifier" }) === null)
  ) return structuralExcerpt;
  const canonicalTopicMatch = canonicalTopicMatchForDisclosure(canonicalMatches, profile.disclosureType);
  if (canonicalTopicMatch) {
    const sourceExcerpt = normalizeWhitespace(canonicalTopicMatch.evidenceExcerpt);
    // Classifier section excerpts may prepend a synthetic heading. Retain only
    // the source-bound body; a classifier label is never a verbatim quotation.
    if (text.includes(sourceExcerpt)) return completePolicyExcerpt(sourceExcerpt, 1_200);
    const headingPrefix = `${normalizeWhitespace(section.heading)} `;
    if (sourceExcerpt.startsWith(headingPrefix)) {
      const bodyExcerpt = sourceExcerpt.slice(headingPrefix.length);
      if (text.includes(bodyExcerpt)) return completePolicyExcerpt(bodyExcerpt, 1_200);
    }
  }
  const patterns = [
    profile.observedPattern,
    ...(profile.partialPattern ? [profile.partialPattern] : []),
    ...profile.textPatterns,
  ];
  const excerpt = boundedExcerptForPatterns(text, patterns).slice(0, 1_200);
  const firstUrlIndex = excerpt.search(/\bhttps?:\/\//i);
  const rowSpecificExcerpt = firstUrlIndex >= 80 ? excerpt.slice(0, firstUrlIndex) : excerpt;
  return completePolicyExcerpt(normalizeWhitespace(rowSpecificExcerpt), 1_200);
}

function compactSourceDisclosureStatements(text: string, topic: Article13DisclosureType, observedPattern: RegExp): string[] {
  const starts = [0, ...Array.from(text.matchAll(/[.!?](?:\s+|$)/g))
    .filter((match) => !/\b(?:Art|Abs|Nr|No|Mr|Ms|Dr|ff|lit|e\.g|i\.e)\.$/i.test(text.slice(Math.max(0, match.index! - 8), match.index! + 1)))
    .map((match) => match.index! + match[0].length)];
  if (starts.at(-1) !== text.length) starts.push(text.length);
  const candidates: Array<{ text: string; length: number; transferSafeguards: boolean; transferLocation: boolean }> = [];
  for (let index = 0; index < starts.length - 1; index++) {
    for (let count = 1; count <= 3 && index + count < starts.length; count++) {
      const excerpt = text.slice(starts[index], starts[index + count]).trim();
      if (excerpt.length < 35 || excerpt.length > 640) continue;
      if (sharedArticle13DisclosureRejectReason(excerpt, topic) !== null) continue;
      if (["international_transfers", "legal_basis"].includes(topic) && !observedPattern.test(excerpt) &&
          !(topic === "international_transfers" && RESIDENCE_RELATIVE_TRANSFER_PATTERN.test(excerpt))) continue;
      // A processor role or a reference to another controller is not the
      // controller's own contact disclosure.
      const transferSafeguards = topic === "international_transfers" &&
        /\b(?:standard contractual clauses|adequacy|safeguards?|data privacy framework|protect(?:ed|ion)?)\b/i.test(excerpt);
      const firstStatement = text.slice(starts[index], starts[index + 1]).trim();
      const transferLocation = topic === "international_transfers" &&
        (RESIDENCE_RELATIVE_TRANSFER_PATTERN.test(firstStatement) || /\b(?:servers around the world|(?:transfer(?:red)?|process(?:ed)?|store(?:d)?|access(?:ed)?).{0,180}(?:outside|USA|United States|other countries)|third parties may be in|they may also be outside)\b/i.test(firstStatement));
      candidates.push({ text: excerpt, length: excerpt.length, transferSafeguards, transferLocation });
      // Keep a contiguous safeguard sentence with its transfer statement when
      // both fit the existing quote budget.
      if (topic !== "international_transfers") break;
    }
  }
  return candidates.sort((a, b) => Number(b.transferLocation) - Number(a.transferLocation) || Number(b.transferSafeguards) - Number(a.transferSafeguards) || a.length - b.length).map((candidate) => candidate.text);
}

function sectionEvidenceStatus(
  profile: (typeof ARTICLE13_SECTION_PROFILES)[number],
  excerpt: string,
  evidenceContext = excerpt,
  canonicalMatches?: GdprTransparencyTopicMatch[],
): RetainedArticle13SectionEvidence["signalObserved"] {
  const localizedClassifierMatch = (canonicalMatches ?? canonicalSectionTopicMatches(evidenceContext))
    .find((match) => match.topic === profile.disclosureType && match.matchedLocale !== "en");
  if (localizedClassifierMatch) {
    return sharedArticle13DisclosureRejectReason(
      excerpt,
      profile.disclosureType,
      { mode: "multilingual_classifier" },
    ) === null
      ? "observed"
      : "not_confirmed";
  }
  if (
    (["processing_purposes", "recipients_or_vendor_categories", "data_retention", "automated_decision_making_or_profiling"].includes(profile.disclosureType) ||
      profile.disclosureType === "international_transfers" && RESIDENCE_RELATIVE_TRANSFER_PATTERN.test(excerpt)) &&
    isArticle13DisclosureEvidenceUsable(excerpt, profile.disclosureType)
  ) {
    return "observed";
  }
  if (profile.observedPattern.test(excerpt) && isArticle13DisclosureEvidenceUsable(excerpt, profile.disclosureType)) {
    profile.observedPattern.lastIndex = 0;
    return "observed";
  }
  profile.observedPattern.lastIndex = 0;
  if (profile.disclosureType === "data_subject_rights" && dataSubjectRightsKeywordCount(excerpt) >= 2) {
    return dataSubjectRightsKeywordCount(excerpt) >= 4 ? "observed" : "partial";
  }
  if (profile.partialPattern?.test(excerpt) && isArticle13DisclosureEvidenceUsable(excerpt, profile.disclosureType)) {
    profile.partialPattern.lastIndex = 0;
    return "partial";
  }
  if (profile.partialPattern) profile.partialPattern.lastIndex = 0;
  return "not_confirmed";
}

// Keep existing retention budgets; avoid cutting legal citations or words when
// producing the compact signal alongside its full retained section evidence.
function completePolicyExcerpt(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const prefix = text.slice(0, limit);
  const boundaries = Array.from(prefix.matchAll(/[.!?。！？؟](?:\s+|$)/gu))
    .filter((match) => !/\b(?:Art|Abs|Nr|No|Mr|Ms|Dr|lit|e\.g|i\.e)\.$/i.test(prefix.slice(0, (match.index ?? 0) + 1)));
  const end = boundaries.at(-1)?.index;
  return end !== undefined && end >= limit / 2
    ? prefix.slice(0, end + 1).trim()
    : prefix.replace(/\s+\S*$/u, "").trim();
}

function canonicalTopicMatchForDisclosure(
  matches: GdprTransparencyTopicMatch[],
  disclosureType: Article13DisclosureType,
) {
  const topicMatches = matches.filter((match) => match.topic === disclosureType);
  return topicMatches.find((match) => match.matchedLocale !== "en") ?? topicMatches[0] ?? null;
}

const sectionTopicMatchesCache = new WeakMap<
  Pick<RetainedPolicySection, "heading" | "textExcerpt">,
  { heading: string; textExcerpt: string; matches: GdprTransparencyTopicMatch[] }
>();

function canonicalSectionTopicMatches(
  section: Pick<RetainedPolicySection, "heading" | "textExcerpt"> | string,
) {
  if (typeof section === "string") {
    return classifyGdprTransparencyTopics({
      maxMatches: 80,
      retainLocaleAlternatives: true,
      text: section,
    }).matches;
  }
  const cached = sectionTopicMatchesCache.get(section);
  if (cached?.heading === section.heading && cached.textExcerpt === section.textExcerpt) return cached.matches;
  const matches = classifyGdprTransparencyTopics({
    maxMatches: 80,
    retainLocaleAlternatives: true,
    section: {
      body: section.textExcerpt,
      heading: section.heading,
    },
  }).matches;
  sectionTopicMatchesCache.set(section, { heading: section.heading, textExcerpt: section.textExcerpt, matches });
  return matches;
}

function dataSubjectRightsKeywordCount(value: string): number {
  const lower = value.toLowerCase();
  return [
    "update",
    "manage",
    "export",
    "delete",
    "request",
    "remove",
    "download",
    "access",
    "correct",
    "object",
    "restrict",
    "privacy controls",
  ].filter((keyword) => lower.includes(keyword)).length;
}

function extractPolicyBodyCandidateTexts(html: string): string[] {
  const policyHtml = stripCanonicalConsentSurfaceHtml(html);
  const blocks = [
    ...extractHtmlBlocks(policyHtml, "main"),
    ...extractHtmlBlocks(policyHtml, "article"),
    ...extractHtmlBlocks(policyHtml, "section")
      .filter(isPolicyBodySemanticBlock),
    ...extractAttributedPolicyBlocks(policyHtml),
  ];
  return uniqueStrings(blocks.map((block) => htmlToVisibleText(stripPageChromeHtml(block))))
    .filter((text) => text.length >= 120);
}

function isPolicyBodySemanticBlock(block: string) {
  if (isCanonicalConsentSurfaceHtmlBlock(block)) {
    return false;
  }
  const openingTag = block.match(/^<[^>]+>/i)?.[0] ?? "";
  const semanticAttributeValues = Array.from(
    openingTag.matchAll(/\b(?:id|class|role|aria-label|title|itemprop)=["']([^"']+)["']/gi),
    (match) => match[1] ?? "",
  ).join(" ");
  const visibleText = htmlToVisibleText(stripPageChromeHtml(block));
  const classified = classifyPrivacySurface({
    title: semanticAttributeValues,
    surroundingText: visibleText.slice(0, 8_000),
  });
  return classified.surfaceType !== "unknown" ||
    gdprTransparencyTopicMatchCount(visibleText) > 0 ||
    /privacy|policy|notice|legal|rights|personal|content|article|main/i.test(
      `${semanticAttributeValues} ${visibleText}`,
    );
}

function isCanonicalConsentSurfaceHtmlBlock(block: string) {
  const openingTag = block.match(/^<[^>]+>/i)?.[0] ?? "";
  const structurallyHidden = /\shidden(?:\s|=|>)/i.test(openingTag) ||
    /\baria-hidden=["']?true\b/i.test(openingTag) ||
    /\bclass=["'][^"']*(?:^|[\s_-])hidden(?:[\s_-][^"']*)?["']/i.test(openingTag);
  const structuralConsentSurface = /\b(?:id|class|role)=["'][^"']*(?:consent|cmp|cookie[-_]?banner|preference[-_]?center|privacy[-_]?choices?|(?:^|[\s_-])banner(?:[\s_-]|$))[^"']*["']/i.test(openingTag);
  if (structuralConsentSurface) {
    const text=htmlToVisibleText(block);
    const disclosureTopics=locateCaliforniaReviewTopics(text).topics.length;
    const decisionControls=[...block.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/gi)].some(match=>{
      const result=classifyConsentControlLabel({label:htmlToVisibleText(match[0]),hasConsentContext:true,usage:"observation"});
      return ["accept","reject","necessary_only"].includes(result.intent);
    });
    // A legal disclosure can be titled "Privacy choices" and contain a
    // collapsed rights list. The section name alone is not a CMP surface.
    if(text.length>=500 && (disclosureTopics>=2||gdprTransparencyTopicMatchCount(text)>=2) &&
       !decisionControls && !/<(?:input|select|textarea)\b/i.test(block)) return false;
    return true;
  }
  if (!structurallyHidden && !/^<dialog\b/i.test(openingTag)) {
    return false;
  }
  const classification = classifyConsentSurfaceText({ text: htmlToVisibleText(block) });
  return hasCanonicalConsentControlIntent(classification) &&
    (classification.likelyPresent || classification.recoveryHintObserved);
}

function stripCanonicalConsentSurfaceHtml(html: string) {
  let sanitized = html;
  for (const tagName of ["section", "dialog", "aside", "form"] as const) {
    const pattern = new RegExp(`<${tagName}\\b[\\s\\S]*?<\\/${tagName}>`, "gi");
    sanitized = sanitized.replace(pattern, (block) =>
      isCanonicalConsentSurfaceHtmlBlock(block) ? " " : block
    );
  }
  // Divs are frequently nested, so only remove them when their opening tag
  // carries an explicit consent/banner structural marker. Document substance
  // validation remains the fail-closed guard for non-structural shells.
  sanitized = sanitized.replace(/<div\b[\s\S]*?<\/div>/gi, (block) => {
    const openingTag = block.match(/^<div\b[^>]*>/i)?.[0] ?? "";
    return /\b(?:id|class|role)=["'][^"']*(?:consent|cmp|cookie[-_]?banner|preference[-_]?center|privacy[-_]?choices?|(?:^|[\s_-])banner(?:[\s_-]|$))[^"']*["']/i.test(openingTag)
      ? " "
      : block;
  });
  return sanitized;
}

function extractStructuredPolicyMetadataTexts(html: string): string[] {
  const texts: string[] = [];
  const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptPattern.exec(html))) {
    const attrs = match[1] ?? "";
    const rawScript = match[2] ?? "";
    const isJsonLd = /type=["']application\/ld\+json["']/i.test(attrs);
    if (!isJsonLd && !/\b(?:articleBody|privacyPolicy|privacyNotice)\b/i.test(rawScript.slice(0, 20_000))) {
      continue;
    }

    const parsed = parseJsonScriptPayload(rawScript);
    if (!parsed) {
      continue;
    }
    collectStructuredPolicyTextValues(parsed, texts);
  }

  return uniqueStrings(texts
    .map((text) => normalizeWhitespace(text).slice(0, MAX_POLICY_SURFACE_TEXT_ARTIFACT_CHARS))
    .filter((text) => text.length >= 120 && policyTextQualityScore(text) > Number.NEGATIVE_INFINITY)
    .sort((a, b) => policyTextQualityScore(b) - policyTextQualityScore(a)))
    .slice(0, 12);
}

function parseJsonScriptPayload(rawScript: string): unknown | undefined {
  const decoded = decodeBasicHtmlEntities(rawScript).trim();
  if (!decoded) {
    return undefined;
  }
  try {
    return JSON.parse(decoded);
  } catch {
    return undefined;
  }
}

function collectStructuredPolicyTextValues(value: unknown, texts: string[], keyHint = ""): void {
  if (typeof value === "string") {
    const normalized = normalizeWhitespace(value);
    if (
      normalized.length >= 120 &&
      /articleBody|description|text|body|privacy|policy|notice/i.test(keyHint) &&
      /\b(?:privacy|personal data|personal information|controller|processing|datenschutz|personenbezogene daten|confidentialit[ée]|donn[ée]es personnelles|privacidad|datos personales|dati personali|persoonsgegevens|dane osobowe|prywatno[śs]ci)\b/i.test(normalized)
    ) {
      texts.push(normalized);
    }
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectStructuredPolicyTextValues(item, texts, keyHint);
    }
    return;
  }

  if (!value || typeof value !== "object") {
    return;
  }

  for (const [key, child] of Object.entries(value)) {
    collectStructuredPolicyTextValues(child, texts, key);
  }
}

export async function renderedPolicySemanticTextCandidates(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selectors = [
      "main",
      "article",
      "[role='main']",
      "[id*='privacy' i]",
      "[class*='privacy' i]",
      "[id*='policy' i]",
      "[class*='policy' i]",
      "[id*='prywat' i]",
      "[class*='prywat' i]",
      "[id*='dane' i]",
      "[class*='dane' i]",
    ];
    const texts: string[] = [];
    for (const selector of selectors) {
      for (const element of Array.from(document.querySelectorAll(selector)).slice(0, 12)) {
        const text = (element as HTMLElement).innerText?.replace(/\s+/g, " ").trim();
        if (text && text.length >= 120) {
          texts.push(text);
          // Read already-rendered disclosure panels even while collapsed. No
          // click, request, choice change or additional settling is required.
          // Bound each panel through its actual ARIA relationship and retain
          // the owning semantic document, never an unrelated hidden template.
          if(element.matches('main,article,[role="main"]')) {
            const panels=Array.from(element.querySelectorAll('[aria-controls]')).slice(0,32).flatMap(control=>{
              if(control.closest('form,nav,header,footer,[role="dialog"],[role="alertdialog"]'))return [];
              const id=control.getAttribute('aria-controls');if(!id||id.length>160)return [];
              const matches=document.querySelectorAll(`#${CSS.escape(id)}`);
              if(matches.length!==1)return [];
              const panel=matches[0]!;
              if(!element.contains(panel)||panel.querySelector('input,select,textarea,form')||panel.matches('dialog,[role="dialog"],[role="alertdialog"]'))return [];
              return [panel];
            });
            const details=Array.from(element.querySelectorAll('details')).slice(0,32).filter(panel=>!panel.querySelector('input,select,textarea,form'));
            const additions=Array.from(new Set([...panels,...details])).map(panel=>panel.textContent?.replace(/\s+/g,' ').trim()??'').filter(value=>value.length>=80&&!text.includes(value)).slice(0,32);
            if(additions.length)texts.push(`${text} ${additions.join(' ')}`.slice(0,256000));
          }
        }
      }
    }
    return Array.from(new Set(texts)).slice(0, 24);
  }).catch(() => []);
}

export function bestRenderedPolicyDocumentText(html: string, textCandidates: string[]): string {
  const policyHtml = stripCanonicalConsentSurfaceHtml(html);
  const sanitizedTextCandidates = (policyHtml === html ? textCandidates : textCandidates.slice(1))
    .map(stripConsentSurfacePreambleFromPolicyText);
  const bodyText = sanitizedTextCandidates.find((text) => normalizeWhitespace(text).length > 0) ?? "";
  const legacyCenterPanel = preferredLegacyCenterPanelPolicyText(
    extractLegacyCenterPanelPolicyBlocks(policyHtml)
      .map(block => stripConsentSurfacePreambleFromPolicyText(htmlToVisibleText(stripPageChromeHtml(block)))),
    bodyText,
  );
  if (legacyCenterPanel) return legacyCenterPanel;
  if (!html) {
    return bodyText;
  }
  const semanticCandidateOffset = policyHtml === html ? 1 : 0;
  const substantiveSemanticCandidates = sanitizedTextCandidates
    .slice(semanticCandidateOffset)
    .filter((text) => {
      const normalized = normalizeWhitespace(text);
      if (normalized.length < 500) return false;
      const quality = assessPolicyTextQuality(normalized);
      return quality.reason !== "low_quality_access_challenge";
    });
  const candidates = [
    // A substantive article/main region is a stronger document boundary than
    // whole-body text, which commonly includes large repeated site chrome.
    // Fall back to body text only when no usable semantic region was retained.
    ...(substantiveSemanticCandidates.length > 0
      ? substantiveSemanticCandidates
      : sanitizedTextCandidates),
    htmlToVisibleText(stripPageChromeHtml(policyHtml)),
  ].map(stripConsentSurfacePreambleFromPolicyText).map(normalizeWhitespace).filter((text) => text.length > 0);
  if (candidates.length === 0) {
    return html;
  }
  return candidates.reduce((best, candidate) =>
    shouldAdoptPolicyDocumentText(candidate, best, { allowTopicDominant: true }) ? candidate : best,
  candidates[0] ?? html);
}

function shouldAdoptPolicyDocumentText(
  candidateText: string,
  currentText: string,
  options: { allowTopicDominant?: boolean } = {},
): boolean {
  const candidateScore = policyTextQualityScore(candidateText);
  const currentScore = policyTextQualityScore(currentText);
  if (candidateScore > currentScore + 8) {
    return true;
  }

  const candidateQuality = assessPolicyTextQuality(candidateText);
  const candidateTopicCount = gdprTransparencyTopicMatchCount(candidateText);
  const currentTopicCount = gdprTransparencyTopicMatchCount(currentText);
  if(candidateQuality.usable && candidateText.includes(currentText) && candidateText.length>=currentText.length+120 &&
      candidateTopicCount>=currentTopicCount && candidateScore>=currentScore-20) return true;
  if (
    options.allowTopicDominant &&
    candidateTopicCount > currentTopicCount &&
    normalizeWhitespace(candidateText).length > normalizeWhitespace(currentText).length * 3 &&
    candidateQuality.reason !== "low_quality_access_challenge"
  ) {
    return true;
  }
  if (!candidateQuality.usable) {
    return false;
  }
  return candidateTopicCount > currentTopicCount && candidateScore >= currentScore - 20;
}

function extractHtmlBlocks(html: string, tagName: string): string[] {
  const pattern = new RegExp(`<${tagName}\\b[\\s\\S]*?<\\/${tagName}>`, "gi");
  return Array.from(html.matchAll(pattern), (match) => match[0] ?? "");
}

function extractAttributedPolicyBlocks(html: string): string[] {
  const pattern = /<(div|section|article)\b[^>]*(?:id|class|role)=["'][^"']*(?:privacy|policy|notice|legal|article|main|content)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi;
  return Array.from(html.matchAll(pattern), (match) => match[0] ?? "");
}

function extractLegacyCenterPanelPolicyBlocks(html: string): string[] {
  const pattern = /<div\b[^>]*class=["'][^"']*\bcenterpanel\b[^"']*["'][^>]*>([\s\S]*?)(?=<div\b[^>]*class=["'][^"']*\brightpanel\b|$)/gi;
  return Array.from(html.matchAll(pattern), (match) => match[1] ?? "");
}

function stripPageChromeHtml(html: string): string {
  return stripCanonicalConsentSurfaceHtml(html)
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, " ")
    .replace(/<template\b[\s\S]*?<\/template>/gi, " ")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, " ")
    .replace(/<pre\b[\s\S]*?<\/pre>/gi, " ")
    .replace(/<header\b[\s\S]*?<\/header>/gi, " ")
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, " ")
    .replace(/<aside\b[\s\S]*?<\/aside>/gi, " ");
}

function policyTextQualityScore(text: string): number {
  const normalized = normalizeWhitespace(text);
  const lower = normalized.toLowerCase();
  if (!normalized) {
    return Number.NEGATIVE_INFINITY;
  }
  const quality = assessPolicyTextQuality(normalized);
  let score = Math.min(normalized.length, 18_000) / 100;
  if (!quality.usable) {
    score -= 900;
  }
  score -= quality.codeSignalCount * 60;
  score -= Math.max(0, quality.codeSymbolRatio - 0.04) * 1_000;
  score += Math.min(quality.naturalLanguageSentenceCount, 8) * 8;
  score += quality.policyTermCount * 4;
  const article13Terms = [
    "personal data",
    "personal information",
    "controller",
    "legal basis",
    "lawful basis",
    "legitimate interests",
    "retain",
    "retention",
    "service providers",
    "processors",
    "rights",
    "access",
    "erasure",
    "standard contractual clauses",
    "supervisory authority",
    "data protection officer",
  ];
  for (const term of article13Terms) {
    if (lower.includes(term)) {
      score += 12;
    }
  }
  if (/\b(we|our)\s+(collect|use|process|share|disclose|retain)\b/i.test(normalized)) {
    score += 35;
  }
  if (/privacy\s+(center|preference|choices)|cookie preferences|manage privacy settings/i.test(normalized)) {
    score -= 25;
  }
  if (/repeated (header|footer) noise|global navigation|footer links about/i.test(normalized)) {
    score -= 80;
  }
  if (/processing error|loadnotices|privacy center.*error/i.test(normalized)) {
    score -= 120;
  }
  if (normalized.length < MIN_SUBSTANTIVE_POLICY_TEXT_CHARS) {
    score -= (MIN_SUBSTANTIVE_POLICY_TEXT_CHARS - normalized.length) / 45;
  }
  return score;
}

export type PolicyTextQualityAssessment = {
  alphabeticWordRatio: number;
  codeSignalCount: number;
  codeSymbolRatio: number;
  naturalLanguageSentenceCount: number;
  policyTermCount: number;
  reason?: string;
  usable: boolean;
};

export function assessPolicyTextQuality(value: string): PolicyTextQualityAssessment {
  return assessArticle13PolicyTextQuality(value, { mode: "scan_core" });
}

function gdprTransparencyTopicMatchCount(text: string): number {
  return classifyGdprTransparencyTopics({
    text: normalizeWhitespace(text).slice(0, MAX_NANO_POLICY_ANALYSIS_EXCERPT_CHARS),
  }).matches.length;
}

function isArticle13DisclosureEvidenceUsable(
  value: string,
  disclosureType: PolicySurfaceObservation["article13DisclosureSignals"][number]["disclosureType"]
) {
  return sharedArticle13DisclosureRejectReason(value, disclosureType, { mode: "scan_core" }) === null;
}

function article13DisclosureRejectReason(
  value: string,
  disclosureType: PolicySurfaceObservation["article13DisclosureSignals"][number]["disclosureType"]
): PolicySurfaceObservation["discardedArticle13DisclosureSignals"][number]["rejectReason"] | null {
  return sharedArticle13DisclosureRejectReason(value, disclosureType, { mode: "scan_core" });
}

function looksLikePrivacyCenterShell(text: string): boolean {
  const normalized = normalizeWhitespace(text);
  const explicitLoadingShell = /\bloading\s+(?:the\s+)?(?:privacy|data protection)\s+(?:policy|notice|statement)\b|\b(?:privacy|data protection)\s+(?:policy|notice|statement)\s+is\s+loading\b/i.test(normalized);
  if (explicitLoadingShell) {
    return true;
  }
  if (normalized.length < MIN_SUBSTANTIVE_POLICY_TEXT_CHARS) {
    return /privacy\s+(center|settings|choices)|cookie preferences|manage privacy|processing error|datenschutzhinweis|datenschutzerkl[aä]rung|polityka prywatno[śs]ci/i.test(normalized);
  }
  return /processing error|loadnotices|privacy center.*error/i.test(normalized);
}

function hasUsableShortGoverningPolicyBody(text: string): boolean {
  if (normalizeWhitespace(text).length >= MIN_SUBSTANTIVE_POLICY_TEXT_CHARS) return false;
  const quality = assessPolicyTextQuality(text);
  return quality.usable &&
    quality.naturalLanguageSentenceCount >= 2 && gdprTransparencyTopicMatchCount(text) >= 2 &&
    assessPolicyDocumentSubstance({ surfaceType: "privacy_policy", text }).matchesExpectedSurface;
}

function shouldFollowCanonicalPolicyDocumentLink(html: string, baseUrl: string, currentText: string): boolean {
  // Length is a recovery heuristic, not authority to replace a short governing
  // policy with a longer provider policy linked from its body.
  const normalized = normalizeWhitespace(currentText);
  if (normalized.length >= MIN_SUBSTANTIVE_POLICY_TEXT_CHARS && !looksLikePrivacyCenterShell(normalized)) return false;
  if (hasUsableShortGoverningPolicyBody(currentText)) return false;
  // Regional, dated and ambiguous indexes retain the existing bounded
  // one-hop selector. A clearly labelled general notice preserves the legacy
  // shell recovery path without borrowing an audience-specific document.
  const candidates = highValueSecondaryCandidatesFromPolicyPage(baseUrl, html, currentText)
    .filter(candidate => ["privacy_policy", "california_notice", "notice_at_collection"].includes(candidate.deterministicSurfaceType));
  const general = candidates.filter(candidate => /^general privacy (?:policy|notice|statement)$/i.test(candidate.linkText.trim()));
  const urls = canonicalPolicyDocumentUrlsFromHtml(html, baseUrl);
  if (Math.max(candidates.length, urls.length) > 1 && general.length !== 1) return false;
  if (urls.length === 0) return false;
  if (looksLikePrivacyCenterShell(currentText)) {
    return true;
  }
  if (normalized.length >= MIN_SUBSTANTIVE_POLICY_TEXT_CHARS) {
    return false;
  }
  return true;
}

type ResolvedCanonicalPolicyDocument = { text: string; url: string; fetched: FetchTextResult; candidate: PolicySurfaceCandidate; sourceText: string };

function resolvedCanonicalPolicyCandidate(document: ResolvedCanonicalPolicyDocument, shell: PolicySurfaceCandidate, targetUrl: string): PolicySurfaceCandidate {
  return { ...document.candidate, url: document.url, normalizedUrl: document.url,
    sameOrigin: sameOrigin(targetUrl, document.url), fetchable: true,
    linkSourcePageUrl: shell.normalizedUrl, parentSurfaceUrl: shell.normalizedUrl,
    parentObservationId: `policy_surface_${stableHash(shell.normalizedUrl)}`, traversalDepth: 1,
    selectionReasonCodes: ["linked_from_retained_privacy_surface", "linked_from_retained_privacy_policy_index", "one_hop_policy_document_candidate"],
  };
}

async function fetchBestCanonicalPolicyDocumentText(input: {
  html: string;
  baseUrl: string;
  currentText: string;
  timeoutMs: number;
  deadlineAtMs?: number;
  signal?: AbortSignal;
}): Promise<ResolvedCanonicalPolicyDocument | undefined> {
  throwIfAborted(input.signal);
  const urls = canonicalPolicyDocumentUrlsFromHtml(input.html, input.baseUrl);
  const candidates = extractCandidates(input.baseUrl, input.html, input.currentText);
  const general = candidates.filter(candidate => /^general privacy (?:policy|notice|statement)$/i.test(candidate.linkText.trim()));
  const selectedUrls = general.length === 1 ? urls.filter(url => url === general[0]!.normalizedUrl) : urls;
  let bestText: ResolvedCanonicalPolicyDocument | undefined;
  let bestScore = policyTextQualityScore(input.currentText);
  const fetchedCandidates = await Promise.all(
    selectedUrls.slice(0, MAX_CANONICAL_POLICY_LINK_FETCHES).map((url) =>
      fetchText(
        url,
        deadlineBoundTimeoutMs(Math.max(800, Math.min(2_000, input.timeoutMs)), input.deadlineAtMs),
        input.signal,
      )
    ),
  );

  for (const [index, fetched] of fetchedCandidates.entries()) {
    const candidate = candidates.find(row => row.normalizedUrl === selectedUrls[index]);
    if (!fetched.ok || !candidate) {
      continue;
    }
    const text = bestPolicyDocumentText(fetched.text, htmlToVisibleText(fetched.text));
    const score = policyTextQualityScore(text);
    if (score > bestScore) {
      bestScore = score;
      bestText = { text, url: successfulPolicyFetchFinalUrl(fetched, selectedUrls[index]!), fetched, candidate, sourceText: input.currentText };
    }
  }

  return bestText;
}

function canonicalPolicyDocumentUrlsFromHtml(html: string, baseUrl: string): string[] {
  const anchors: Array<{ url: string; score: number }> = [];
  const cmpInspection = inspectCmpPolicyHtml(html, baseUrl);
  const anchorPattern = /<a\b([^>]*)>((?:(?!<a\b)[\s\S])*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = anchorPattern.exec(html))) {
    if (!cmpInspection.anchorOffsets.has(match.index) || cmpInspection.anchors.get(match.index)?.vendor) continue;
    const attrs = match[1] ?? "";
    const href = attr(attrs, "href");
    if (!href) {
      continue;
    }
    const normalizedUrl = normalizeUrl(href, baseUrl);
    if (!normalizedUrl || normalizedUrl === baseUrl ||
        (cmpInspection.anchors.has(match.index) && isCmpProviderPolicy(normalizedUrl, baseUrl))) {
      continue;
    }
    const linkText = htmlToVisibleText(match[2] ?? "");
    const classification = classifyPrivacySurface({ linkText, url: normalizedUrl });
    if (["california_notice", "notice_at_collection"].includes(classification.surfaceType)) continue;
    const haystack = `${linkText} ${normalizedUrl}`;
    if (!canonicalPrivacyDocumentPattern().test(haystack)) {
      continue;
    }
    if (/privacy\s+(center|settings|choices)|preference|cookie|cookies|do-not-sell|opt-out|unsubscribe|zgody|ustawienia|preferencje/i.test(haystack)) {
      continue;
    }
    if (!isFetchablePolicyUrlForPolicySurface(baseUrl, normalizedUrl, "privacy_policy")) {
      continue;
    }
    let score = 1;
    if (/privacy\s+policy/i.test(linkText)) score += 4;
    if (/datenschutzhinweis|datenschutzerkl[aä]rung|polityka prywatno[śs]ci|pol[ií]tica de privacidad/i.test(linkText)) score += 4;
    if (/\/privacy-policy\/?$/i.test(normalizedUrl)) score += 4;
    if (/\/privacy-notice\/?$/i.test(normalizedUrl)) score += 3;
    if (/datenschutzhinweis|datenschutzerklaerung|datenschutzerklärung|polityka-prywatno(?:sci|ści)|proteccion|protección/i.test(normalizedUrl)) score += 3;
    if (sameOrigin(baseUrl, normalizedUrl)) score += 2;
    anchors.push({ url: normalizedUrl, score });
  }
  return uniqueStrings(anchors
    .sort((a, b) => b.score - a.score)
    .map((anchor) => anchor.url));
}

function canonicalPrivacyDocumentPattern(): RegExp {
  return /privacy\s+(policy|notice|statement)|\/privacy-policy\b|\/privacy-notice\b|\/privacy\b|datenschutzhinweis|datenschutzerkl[aä]rung|polityka prywatno[śs]ci|polityka-prywatno(?:sci|ści)|pol[ií]tica de privacidad|protecci[oó]n de datos|proteccion\.html|informativa (?:sulla )?privacy|privacybeleid|privacyverklaring/i;
}

const TOPIC_EXCERPT_KEYWORD_PRIORITY: Array<{
  topic: PolicySurfaceObservation["observedTopics"][number];
  keywords: string[];
}> = [
  { topic: "global_privacy_control", keywords: ["global privacy control", "GPC", "opt-out preference signal"] },
  { topic: "do_not_sell_or_share", keywords: ["do not sell", "do not share"] },
  { topic: "notice_at_collection", keywords: ["notice at collection", "notice of collection", "information we collect", "categories of personal information"] },
  { topic: "sensitive_personal_information", keywords: ["sensitive personal information"] },
  { topic: "targeted_advertising", keywords: ["targeted advertising", "interest-based advertising"] },
  { topic: "cookie_settings", keywords: ["cookie settings", "cookie preferences", "manage preferences"] },
  { topic: "consent_withdrawal", keywords: ["withdraw consent", "opt out", "opt-out"] },
];

function prioritizedExcerptKeywords(facts: PolicyFacts): string[] {
  const topicAnchors = TOPIC_EXCERPT_KEYWORD_PRIORITY
    .filter((entry) => facts.observedTopics.includes(entry.topic))
    .flatMap((entry) => entry.keywords);
  return unique([...topicAnchors, ...facts.keywords]);
}

function htmlToVisibleText(html: string): string {
  return normalizeWhitespace(decodeBasicHtmlEntities(html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, " ")
    .replace(/<template\b[\s\S]*?<\/template>/gi, " ")
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, " ")
    .replace(/<pre\b[\s\S]*?<\/pre>/gi, " ")
    .replace(/<[^>]+>/g, " ")));
}

function retainCaliforniaChoiceBarrier(html: string, sourceDocumentUrl: string | undefined, destinationUrl: string) {
  // Only a bounded, static destination can prove a mandatory clause and let
  // us check for alternate instructions without interacting with the page.
  if (!sourceDocumentUrl || html.length > 32_000 ||
      /<(?:script|iframe|template|noscript|dialog|details)\b|<link\b[^>]*\bstylesheet\b|<[^>]+\s(?:hidden|inert)(?:\s|=|>)|aria-hidden\s*=\s*["']?true|display\s*:\s*none|visibility\s*:\s*hidden/i.test(html)) return;
  const body = /<body\b[^>]*>([\s\S]*)<\/body\s*>/i.exec(html.replace(/<!--[\s\S]*?-->/g, " "))?.[1];
  if (!body) return;
  const text = htmlToVisibleText(body.replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, ". "));
  const clause = findCaliforniaMandatoryAccountClause(text);
  const parsed = californiaChoiceBarrierObservationSchema.safeParse(clause && {
    ...clause, sourceDocumentUrl, destinationUrl, textSha256: createHash("sha256").update(text).digest("hex"),
  });
  return parsed.success ? parsed.data : undefined;
}

function decodeBasicHtmlEntities(value: string): string {
  return decodeCommonHtmlEntities(value);
}

function decodeEmbeddedHtml(html: string): string {
  return html
    .replace(/\\u003c/gi, "<")
    .replace(/\\u003e/gi, ">")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u002F/gi, "/")
    .replace(/\\"/g, "\"")
    .slice(0, 250_000);
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Preserve the complete source DOM before large application bundles consume
 * the retained HTML allowance. This removes executable/style bytes, not body
 * text, links, disclosure panels or structured policy metadata. No script runs. */
export function compactPolicyResponseHtml(value: string): string {
  if (value.length <= MAX_FETCHED_TEXT_CHARS || !/<(?:html|body|main)\b/i.test(value)) return value;
  return value
    .replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (block, attrs: string, source: string) =>
      /type\s*=\s*["']application\/ld\+json["']/i.test(attrs) || /\b(?:articleBody|privacyPolicy|privacyNotice)\b/i.test(source.slice(0,20_000)) ? block : " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi," ")
    .replace(/<!--(?:[\s\S]*?)-->/g," ");
}

function boundedFetchedText(value: string, maxChars: number): string {
  if (value.length <= maxChars) {
    return value;
  }
  const privacySurfaceIndex = anchoredPrivacySurfaceIndex(value, maxChars);
  if (privacySurfaceIndex === undefined) {
    const headChars = Math.floor(maxChars * 0.65);
    const tailChars = Math.max(0, maxChars - headChars);
    return `${value.slice(0, headChars)}\n\n[CertScore retained tail of oversized response for footer policy discovery.]\n\n${value.slice(value.length - tailChars)}`;
  }

  const headChars = Math.floor(maxChars * 0.4);
  const tailChars = Math.floor(maxChars * 0.3);
  const middleChars = Math.max(0, maxChars - headChars - tailChars);
  const middleStart = Math.max(0, privacySurfaceIndex - Math.floor(middleChars / 2));
  const middleEnd = Math.min(value.length, middleStart + middleChars);
  return retainedResponseRanges(value, [
    [0, headChars],
    [middleStart, middleEnd],
    [Math.max(0, value.length - tailChars), value.length],
  ]);
}

function anchoredPrivacySurfaceIndex(value: string, maxChars: number): number | undefined {
  const lowerValue = value.toLowerCase();
  const headEnd = Math.floor(maxChars * 0.65);
  const tailStart = value.length - Math.max(0, maxChars - headEnd);
  const terms = uniqueStrings(PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap((entry) => [
    ...entry.privacyPolicyLabels,
    ...entry.cookiePolicyLabels,
    ...(entry.combinedPrivacyCookieLabels ?? []),
    ...(entry.policyIndexLabels ?? []),
  ])).map((term) => term.normalize("NFKC").toLowerCase());

  for (const term of terms) {
    let index = lowerValue.indexOf(term, headEnd);
    while (index >= 0 && index < tailStart) {
      const anchorStart = lowerValue.lastIndexOf("<a", index);
      const anchorEnd = lowerValue.indexOf("</a>", index);
      if (
        anchorStart >= 0 &&
        index - anchorStart <= 800 &&
        anchorEnd >= 0 &&
        anchorEnd - index <= 800
      ) {
        return index;
      }
      index = lowerValue.indexOf(term, index + term.length);
    }
  }

  return undefined;
}

function retainedResponseRanges(value: string, ranges: Array<[number, number]>): string {
  const normalizedRanges = ranges
    .map(([start, end]) => [Math.max(0, start), Math.min(value.length, end)] as [number, number])
    .filter(([start, end]) => end > start)
    .sort(([leftStart], [rightStart]) => leftStart - rightStart);
  const mergedRanges: Array<[number, number]> = [];

  for (const [start, end] of normalizedRanges) {
    const previous = mergedRanges[mergedRanges.length - 1];
    if (previous && start <= previous[1]) {
      previous[1] = Math.max(previous[1], end);
      continue;
    }
    mergedRanges.push([start, end]);
  }

  return mergedRanges
    .map(([start, end], index) => {
      const prefix = index === 0
        ? ""
        : "\n\n[CertScore retained middle/tail of oversized response for policy-surface discovery.]\n\n";
      return `${prefix}${value.slice(start, end)}`;
    })
    .join("");
}

function titleFromHtml(html: string): string | undefined {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  return title ? htmlToVisibleText(title).slice(0, 180) : undefined;
}

function attr(attrs: string, name: string): string | undefined {
  return new RegExp(`${name}=["']([^"']+)["']`, "i").exec(attrs)?.[1];
}

export function normalizePolicySurfaceUrl(href: string, baseUrl: string): string | undefined {
  try {
    const parsed = new URL(decodeBasicHtmlEntities(href.trim()), baseUrl);
    if (parsed.toString().endsWith("#")) {
      parsed.hash = "";
    }
    if (
      parsed.hash &&
      classifyPrivacySurface({ url: parsed.toString() }).surfaceType === "unknown"
    ) {
      parsed.hash = "";
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function normalizeUrl(href: string, baseUrl: string): string | undefined {
  return normalizePolicySurfaceUrl(href, baseUrl);
}

function isPlaceholderHref(href: string): boolean {
  const trimmed = href.trim();
  const decoded = decodeURIComponentSafely(trimmed);
  return trimmed === "#" ||
    /^javascript:/i.test(trimmed) ||
    /(?:\{\{|\}\}|<%|%>|\$\{|\[\[|\]\])/.test(decoded);
}

function decodeURIComponentSafely(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function isExternalPoweredByAttributionLink(baseUrl: string, url: string, label: string): boolean {
  if (sameOrigin(baseUrl, url) || !/\bpowered by\b/i.test(label)) {
    return false;
  }

  return !/\b(?:privacy|cookie)\s+(?:policy|notice|statement)\b/i.test(label);
}

function isExternalUrlOnlyPolicyCandidate(
  baseUrl: string,
  url: string,
  label: string,
  surfaceType: PolicySurfaceObservation["surfaceType"],
): boolean {
  if (
    sameOrigin(baseUrl, url) ||
    !["privacy_policy", "cookie_policy"].includes(surfaceType)
  ) {
    return false;
  }

  return /^https?:\/\//i.test(label.trim());
}

export function isFetchablePolicyUrlForPolicySurface(
  baseUrl: string,
  url: string,
  surfaceType?: PolicySurfaceObservation["surfaceType"],
): boolean {
  if (sameOrigin(baseUrl, url)) {
    return true;
  }
  if (["california_notice", "notice_at_collection"].includes(surfaceType ?? "") && /notice-at-collection|california|ccpa|ca-consumer-privacy/i.test(url)) return true;
  if (surfaceType === "terms") {
    return /terms|legal|conditions|user-agreement|service-agreement/i.test(url);
  }
  return /privacy|consent|onetrust|cookiebot|didomi|trustarc|datenschutz|confidentialit[eé]|privacidad|informativa|privacybeleid|privacyverklaring|prywatno(?:sc|sci|ść|ści)|polityka-prywatno(?:sci|ści)|poufnosc|poufność/i.test(url);
}

export function isFetchablePolicyHrefForPolicySurface(
  baseUrl: string,
  href: string,
  normalizedUrl: string,
  surfaceType?: PolicySurfaceObservation["surfaceType"],
): boolean {
  if (isFetchablePolicyUrlForPolicySurface(baseUrl, normalizedUrl, surfaceType)) {
    return true;
  }
  try {
    const originalUrl = new URL(href, baseUrl).toString();
    return isFetchablePolicyUrlForPolicySurface(baseUrl, originalUrl, surfaceType);
  } catch {
    return isFetchablePolicyUrlForPolicySurface(baseUrl, href, surfaceType);
  }
}

export function isFetchablePolicyCandidateForPolicySurface(input: {
  baseUrl: string;
  href: string;
  normalizedUrl: string;
  surfaceType?: PolicySurfaceObservation["surfaceType"];
  matchStrength?: PrivacySurfaceMatchStrength;
  linkText: string;
}): boolean {
  if (nonPolicyDocumentReason({ url: input.normalizedUrl, linkText: input.linkText }) === "research_or_reference_not_policy_document") return false;
  if (isPlaceholderHref(input.href) || isPlaceholderHref(input.normalizedUrl)) {
    return false;
  }
  if (isFetchablePolicyHrefForPolicySurface(
    input.baseUrl,
    input.href,
    input.normalizedUrl,
    input.surfaceType,
  )) {
    return true;
  }

  if (
    !["privacy_policy", "cookie_policy", "california_notice", "notice_at_collection"].includes(input.surfaceType ?? "unknown") ||
    input.matchStrength !== "direct"
  ) {
    return false;
  }

  const label = input.linkText.trim();
  return Boolean(label) && !/^https?:\/\//i.test(label);
}

function sameOrigin(left: string, right: string): boolean {
  try {
    return new URL(left).origin === new URL(right).origin;
  } catch {
    return false;
  }
}

export function isPolicySessionPrimerCompatible(left: string, right: string): boolean {
  if (sameOrigin(left, right)) {
    return true;
  }
  try {
    const leftUrl = new URL(left);
    const rightUrl = new URL(right);
    if (leftUrl.protocol !== "https:" || rightUrl.protocol !== "https:") {
      return false;
    }
    const leftDomain = getRegistrableDomainFromUrl(leftUrl.toString());
    const rightDomain = getRegistrableDomainFromUrl(rightUrl.toString());
    return Boolean(leftDomain && rightDomain && leftDomain === rightDomain);
  } catch {
    return false;
  }
}

function domLocationFor(html: string, index: number): PolicySurfaceCandidate["domLocation"] {
  const prefix = html.slice(Math.max(0, index - 2_000), index).toLowerCase();
  if (prefix.lastIndexOf("<footer") > prefix.lastIndexOf("</footer")) {
    return "footer";
  }
  if (prefix.lastIndexOf("<header") > prefix.lastIndexOf("</header")) {
    return "header";
  }
  if (prefix.lastIndexOf("<nav") > prefix.lastIndexOf("</nav")) {
    return "nav";
  }
  return "body";
}

function surroundingText(
  visibleText: string,
  linkText: string,
  visibleTextLower = visibleText.toLowerCase(),
): string | undefined {
  if (!linkText) {
    return undefined;
  }
  const index = visibleTextLower.indexOf(linkText.toLowerCase());
  if (index < 0) {
    return undefined;
  }
  return visibleText.slice(Math.max(0, index - 120), index + linkText.length + 120);
}

function lastUpdatedText(text: string): string | undefined {
  return extractPolicyUpdateDateText(text);
}

function effectiveDateText(text: string): string | undefined {
  const tail = /effective date:?\s+([^\n]{4,80})/i.exec(text)?.[1];
  if (!tail) return undefined;
  return /(?:\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|(?:Jan(?:uary|uar)?|Feb(?:ruary|ruar)?|Mar(?:ch|z|zo)?|Apr(?:il|ile)?|May|Mai|Jun(?:e|i)?|Jul(?:y|i)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Okt(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Dez(?:ember)?)\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+(?:Jan(?:uary|uar)?|Feb(?:ruary|ruar)?|Mar(?:ch|z|zo)?|Apr(?:il|ile)?|May|Mai|Jun(?:e|i)?|Jul(?:y|i)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Okt(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Dez(?:ember)?)\s+\d{4})/i.exec(tail)?.[0]?.slice(0, 80);
}

export function dedupeCandidates(candidates: PolicySurfaceCandidate[]): PolicySurfaceCandidate[] {
  const byUrl = new Map<string, PolicySurfaceCandidate>();
  for (const candidate of candidates) {
    const key = candidate.observationOnly && candidate.selector
      ? `${candidate.normalizedUrl}#${candidate.selector}`
      : candidate.normalizedUrl;
    const existing = byUrl.get(key);
    // Seed hints must not outrank an observed link to the same URL.
    const provenanceRelevant = Boolean(candidate.cmpDiscovery?.length || existing?.cmpDiscovery?.length ||
      candidate.seedSource || existing?.seedSource || isCommonPathFallbackCandidate(candidate) ||
      (existing && isCommonPathFallbackCandidate(existing)));
    const footerPriority = existing
      ? Number(isExplicitFooterPrivacyLink(candidate)) - Number(isExplicitFooterPrivacyLink(existing))
      : 0;
    const preferCandidate = !existing || footerPriority > 0 || (footerPriority === 0 && (
      (candidate.fetchable && !existing.fetchable) ||
      (!provenanceRelevant && candidate.deterministicScore > existing.deterministicScore) ||
      (provenanceRelevant && candidate.fetchable === existing.fetchable && (
        policyCandidateDiscoveryPriority(candidate) < policyCandidateDiscoveryPriority(existing) ||
        (policyCandidateDiscoveryPriority(candidate) === policyCandidateDiscoveryPriority(existing) && candidate.deterministicScore > existing.deterministicScore)
      ))
    ));
    const preferred = preferCandidate ? candidate : existing!;
    const other = preferCandidate ? existing : candidate;
    // Do not let a different anchor lend its locator or visibility to the
    // footer link merely because it has the same destination.
    const linkSources = hasExplicitFooterPrivacyLabel(preferred)
      ? [preferred, other].filter(item => item && hasExplicitFooterPrivacyLabel(item))
      : [preferred, other];
    const visibleLink = linkSources.find((item) =>
      item?.clickable && item.linkVisibility === "visible" &&
      item.accessibleNameSource && item.accessibleNameSource !== "none" &&
      item.linkSourcePageUrl
    );
    const retainedLinkEvidence = visibleLink ?? linkSources.find((item) =>
      item?.linkVisibility && item.linkSourcePageUrl
    );
    const renderedLink = linkSources.find((item) =>
      item?.clickable && item.renderedSourcePageUrl &&
      isPolicySessionPrimerCompatible(item.renderedSourcePageUrl, candidate.normalizedUrl)
    );
    byUrl.set(key, {
      ...preferred,
      ...(renderedLink ? {
        renderedSourcePageUrl: renderedLink.renderedSourcePageUrl,
        selector: preferred.selector ?? renderedLink.selector,
      } : {}),
      // Keep the observed anchor's label, classification and locator together.
      // Fetch eligibility still follows the preferred URL candidate.
      ...(retainedLinkEvidence ? {
        candidateId: retainedLinkEvidence.candidateId,
        linkText: retainedLinkEvidence.linkText,
        linkVisibility: retainedLinkEvidence.linkVisibility,
        accessibleNameSource: retainedLinkEvidence.accessibleNameSource,
        linkSourcePageUrl: retainedLinkEvidence.linkSourcePageUrl,
        selector: retainedLinkEvidence.selector,
        renderedSourcePageUrl: retainedLinkEvidence.renderedSourcePageUrl,
        surroundingTextExcerpt: retainedLinkEvidence.surroundingTextExcerpt,
        domLocation: retainedLinkEvidence.domLocation,
        discoveryMethod: retainedLinkEvidence.discoveryMethod,
        mayLeadToConsentControls: retainedLinkEvidence.mayLeadToConsentControls,
        deterministicSurfaceType: retainedLinkEvidence.deterministicSurfaceType,
        deterministicScore: retainedLinkEvidence.deterministicScore,
        deterministicKeywordMatches: retainedLinkEvidence.deterministicKeywordMatches,
        deterministicMatchedConcept: retainedLinkEvidence.deterministicMatchedConcept,
        deterministicMatchedLocale: retainedLinkEvidence.deterministicMatchedLocale,
        deterministicMatchStrength: retainedLinkEvidence.deterministicMatchStrength,
        deterministicClassifierReasonCodes: retainedLinkEvidence.deterministicClassifierReasonCodes,
        deterministicClassifierProvenance: retainedLinkEvidence.deterministicClassifierProvenance,
      } : {}),
      ...(other?.verifiedDocument && other.deterministicSurfaceType === preferred.deterministicSurfaceType
        ? { verifiedDocument: true as const } : {}),
      cmpDiscovery: mergeCmpPolicyProvenance(preferred.cmpDiscovery, (preferCandidate ? existing : candidate)?.cmpDiscovery),
    });
  }
  const deduped = [...byUrl.values()];
  // Observation-only controls retain selector-specific candidates so two
  // different controls can share a destination. A static HTML candidate has no
  // selector or browser visibility proof, however, and must not take a bounded
  // ranking slot ahead of the same link inspected in the rendered document.
  return deduped.filter((candidate) => {
    if (!candidate.observationOnly || candidate.selector || candidate.linkVisibility !== undefined) return true;
    const label = normalizeWhitespace(candidate.linkText).toLowerCase();
    return !deduped.some((rendered) =>
      rendered !== candidate && rendered.observationOnly && Boolean(rendered.selector) &&
      rendered.normalizedUrl === candidate.normalizedUrl &&
      rendered.deterministicSurfaceType === candidate.deterministicSurfaceType &&
      normalizeWhitespace(rendered.linkText).toLowerCase() === label &&
      rendered.linkVisibility !== undefined && Boolean(rendered.linkSourcePageUrl)
    );
  });
}

function remainingMs(input: PolicySurfaceScannerInput, startedAtMs: number): number {
  const softBudgetRemainingMs = Math.max(500, input.internalBudgetMs - (Date.now() - startedAtMs));
  if (input.absoluteDeadlineAtMs === undefined) return softBudgetRemainingMs;
  return Math.max(0, Math.min(softBudgetRemainingMs, input.absoluteDeadlineAtMs - Date.now()));
}

function remainingPolicyFetchMs(input: PolicySurfaceScannerInput, startedAtMs: number): number {
  return Math.max(1, Math.min(POLICY_FETCH_TIMEOUT_MS, remainingMs(input, startedAtMs)));
}

function remainingProtectedPolicyFetchMs(input: PolicySurfaceScannerInput, startedAtMs: number): number {
  const protectedRemainingMs = Math.max(
    500,
    input.internalBudgetMs + POLICY_PROTECTED_RESERVE_MS - (Date.now() - startedAtMs),
  );
  if (input.absoluteDeadlineAtMs === undefined) return protectedRemainingMs;
  const absoluteRemainingMs = Math.max(0, input.absoluteDeadlineAtMs - Date.now());
  return Math.max(1, Math.min(absoluteRemainingMs, protectedRemainingMs));
}

function deadlineRemainingMs(deadlineAtMs: number | undefined): number {
  return deadlineAtMs === undefined ? Number.POSITIVE_INFINITY : Math.max(0, deadlineAtMs - Date.now());
}

function deadlineBoundTimeoutMs(requestedTimeoutMs: number, deadlineAtMs: number | undefined): number {
  return Math.max(1, Math.min(requestedTimeoutMs, deadlineRemainingMs(deadlineAtMs)));
}

function elapsed(scanStartedAtMs: number): number {
  return Math.max(0, Date.now() - scanStartedAtMs);
}

function sha256Text(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function stableHash(value: string): string {
  let hash = 0;
  for (const char of value.toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hash.toString(16);
}

function unique<T extends string>(values: T[]): T[] {
  return [...new Set(values)];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Keep the canonical early/terminal policy packets within the same contract
 * bound, prioritizing retained documents over index links and failed guesses. */
export function retainPolicyPacketObservations(observations: PolicySurfaceObservation[]): PolicySurfaceObservation[] {
  const priority = (item: PolicySurfaceObservation) => item.governingPolicySelection?.state === "primary" ? -2
    : item.governingPolicySelection?.state === "supporting" ? -1
    : item.status === "fetched" ? item.documentRole === "policy_index" ? 1 : 0
    : item.parentObservationId && !item.selectionReasonCodes?.includes("not_selected_for_bounded_fetch") ? 2
    : item.status === "observed" ? 3 : 4;
  return observations.map((item, index) => ({ item, index }))
    .sort((a, b) => priority(a.item) - priority(b.item) || a.index - b.index)
    .slice(0, 32).sort((a, b) => a.index - b.index).map(({ item }) => item);
}
