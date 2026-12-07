import { assessWorkerDiscoveredClick, verifyWorkerDiscoveredClick, WORKER_DISCOVERED_CLICK_FILE,
  WORKER_DISCOVERED_CLICK_MAX_BYTES, type WorkerDiscoveredClick, type VerifiedWorkerDiscoveredClick } from "./worker-discovered-click.js";
import { EVIDENCE_WORKER_SCAN_BUDGET_MS, actionReleaseStore, newActionPreparation, parseActionPreparation, proofForReadyAction, type ActionLane, type ActionPreparation } from "./dedicated-action-release.js";
import { readConsentEvidenceWorkerStream } from "./consent-evidence-stream.js";
import { buildConsentClickCheckpoint, CONSENT_CLICK_CHECKPOINT_FILES, REJECT_CLICK_CHECKPOINT_MAX_BYTES,
  verifyConsentClickCheckpoint, type VerifiedConsentClickCheckpoint } from "./reject-click-checkpoint.js";
import { acceptFirstLayerProofMatches, readAcceptFirstLayerProof, scopedConsentActionWindowMs, type AcceptFirstLayerGeometrySource,
  type AcceptFirstLayerProof } from "@certscore/scan-core/accept-first-layer-gate";
import { acceptGateProofDigest, readAcceptGateWorkerRecheck, type AcceptGateWorkerRecheck } from "@certscore/scan-core/accept-gate-shadow-receipt";
import { readRejectFirstLayerProof, readRejectGateWorkerRecheck, rejectFirstLayerProofMatches,
  type RejectFirstLayerProof, type RejectGateWorkerRecheck } from "@certscore/scan-core/reject-gate-shadow-receipt";
import { buildProductionConsentGateShadow, evaluateConsentGateShadow, evaluatePreparationGateRejectFirst,
  type ProductionConsentGateShadowFields } from "./consent-gate-production-shadow.js";
import { consentActionStage } from "./consent-action-stage.js";
import { isRejectPreparationId, newRejectPreparationId, rejectPreparationCanaryEnabled, REJECT_PREPARATION_RELEASE_TIMEOUT_MS,
  prepareRejectProofSender, takeRejectPreparationRelease, warmRejectPreparationClassifier, withPreparedRejectBrowser,
  type RejectPreparationGate } from "./reject-preparation-canary.js";
import type { Browser } from "playwright";
import { prepareConsentActionPage, shareConsentActionBrowser, type PreparedConsentActionPage, type DeferredConsentProof } from "@certscore/scan-core/consent-action-browser";
import type { PostRefusalObserverInput } from "@certscore/scan-core/post-refusal-observer";
import { retainRuntimeCmsMetadataSnapshot, type VerifiedChoiceClickReceipt } from "@certscore/contracts";
import { CANONICAL_ARTIFACT_MAX_DECODED_BYTES, parseCanonicalEvidenceArtifact, serializeCanonicalEvidenceArtifact } from "@certscore/contracts/dist/canonical-evidence-artifact.js";
import { assessGpcCmpStateComparison } from "@certscore/scan-core/gpc-cmp-state-comparison";
import { isLoopbackPostRefusalTarget } from "@certscore/scan-core/post-refusal-target-authorization";
import { ERGOVERITAS_HOMEPAGE, runtimeEvidenceClockSchema } from "@certscore/contracts";
import { boundRuntimeDocumentStatus, getUsableRuntimeVisitSnapshot, reviewedRuntimeViewport, RUNTIME_VIEWPORT_FILENAME, RUNTIME_VIEWPORT_ID } from "@certscore/contracts";
import { claimRedHatCanary, type RedHatCanaryOptions } from "./redhat-opt-out-canary";
import {claimReviewedOptOutRollout, reviewedRouteDispatch} from "./reviewed-opt-out-rollout";
import {redHatConditionalDispatch} from './redhat-opt-out-dispatch';
import {REDHAT_OPT_OUT_POLICY} from '@certscore/contracts';
import { conditionalOptOutCandidate, type ConditionalOptOutDecision } from "./conditional-opt-out";
import {CALIFORNIA_RIGHTS_REVIEW_SCORE_VERSION, CALIFORNIA_COMBINED_OPT_OUT_POLICY} from "@certscore/contracts";
import { assertPrivacyCaptureProfile, PRESENCE_ONLY_CAPTURE_PROFILE, CONDITIONAL_OPT_OUT_CAPTURE_PROFILE, type PrivacyCaptureProfile } from "@certscore/contracts";
import { describeCaptureFailure } from "@certscore/contracts";
import { saleSharingOptOutDispatchSchema, saleSharingOptOutEvidenceSchema, saleSharingOptOutMatchesDispatch, SALE_SHARING_OPT_OUT_POLICY, SALE_SHARING_OPT_OUT_WORKER_BUDGET_MS, SALE_SHARING_OPT_OUT_CAPTURE_BUDGET_MS, SALE_SHARING_OPT_OUT_ARTIFACT_BUDGET_MS, type SaleSharingOptOutDispatch } from "@certscore/contracts";
import {activeSaleSharingCanaryCampaign,assertSaleSharingCanary,consumeSaleSharingCanary,type SaleSharingCanaryCampaign,type SaleSharingCanaryLedger} from "@certscore/contracts";
import {createSaleSharingCanaryStore} from "./sale-sharing-canary-store";
import { cmpPreferenceBudgetMs, cmpPreferenceDispatchSchema, cmpPreferencesEvidenceSchema, CMP_PREFERENCE_JOIN_MS, CMP_PREFERENCE_POLICY_VERSION, type CmpPreferenceDispatch } from "@certscore/contracts";
import { actionWorkerCheckpoints, retainedActionStage } from "./action-worker-checkpoints.js";
import { assertOriginalRuntimeVisitForReport, buildRuntimeVisitEligibilityDiagnostic, hasRepresentativeRuntimeEvidence } from "./runtime-representative-evidence.js";
import { createOpenAiScreenshotSafetyClassifier as createFormSnapshotSafetyClassifier } from "./screenshot-safety";
import { FULL_SITE_PAGE_DISPATCH } from "./full-site-dispatch-contract.js";
import { InvokeCommand, InvokeWithResponseStreamCommand, LambdaClient, type InvokeCommandOutput } from "@aws-sdk/client-lambda";
import { GetObjectCommand, PutObjectCommand, S3Client, type GetObjectCommandOutput, type PutObjectCommandOutput } from "@aws-sdk/client-s3";
import { SQSClient, SendMessageCommand, type SendMessageCommandOutput } from "@aws-sdk/client-sqs";
import { createHash } from "node:crypto";
import { request as httpRequest, type ClientRequest } from "node:http";
import { Agent as HttpsAgent, request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import type { Duplex } from "node:stream";
import path from "node:path";
import { statSync, readFileSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { connect as tlsConnect, type TLSSocket } from "node:tls";
import { consentActionPassiveBarrierLimits } from "./consent-action-tail-policy.js";
import { actionLanePassiveAbsenceDisposition } from "./action-lane-passive-absence.js";
import { evidenceValidationFailure } from "./evidence-validation-failure.js";
import { terminalLaneEvidenceSchema, type TerminalLaneEvidence } from "@certscore/contracts";
import {
  VERIFIED_PRE_CONSENT_RUNTIME_PREVIEW_PACKET_VERSION,
  VERIFIED_POLICY_EVIDENCE_PACKET_VERSION,
  POST_ACCEPT_LAMBDA_EVIDENCE_DESCRIPTOR_VERSION,
  POST_REFUSAL_LAMBDA_EVIDENCE_DESCRIPTOR_VERSION,
  canonicalEvidenceBundleSchema,
  runtimeGraphDispatchSchema,
  verifyRuntimeEvidenceGraph,
  type RuntimeGraphDispatch,
  classifyV2DagLambdaResultDisposition,
  CROSS_PAGE_REJECT_PILOT_VERSION,
  CALIFORNIA_POLICY_DATE_VERSION,
  CALIFORNIA_ADDITIONAL_REVIEW_VERSION,
  derivePolicySurfaceInspectionOutcome,
  gpcObservationDispatchConfigSchema,
  postAcceptEvidencePacketSchema,
  postAcceptLambdaDispatchConfigSchema,
  postAcceptLambdaEvidenceDescriptorSchema,
  postRefusalEvidencePacketSchema,
  postRefusalLambdaDispatchConfigSchema,
  postRefusalLambdaEvidenceDescriptorSchema,
  verifiedPolicyEvidencePacketSchema,
  verifiedPreConsentRuntimePreviewPacketSchema,
  type CanonicalEvidenceBundle,
  type ConsentFlowScenario,
  type GpcObservationDispatchConfig,
  type ScanLaneRun,
  type ScanNoGoAssessment,
  type ScreenshotArtifact,
  type PostAcceptEvidencePacket,
  type PostAcceptLambdaDispatchConfig,
  type PostAcceptLambdaEvidenceDescriptor,
  type PostRefusalEvidencePacket,
  type PostRefusalLambdaDispatchConfig,
  type PostRefusalLambdaEvidenceDescriptor,
  type PreConsentRuntimePreview,
  type BrowserPolicyLink,
  type VerifiedPolicyEvidencePacket,
  type VerifiedPreConsentRuntimePreviewPacket,
  type V2DagLambdaResultPurpose,
} from "@certscore/contracts";
import type { RunScanInput } from "@certscore/scan-core";
import { applyGoverningPolicySelection, mergePolicySurfaceObservations } from "@certscore/scan-core/policy-surface-projection";
import { buildScanEvidenceLaneAssessment } from "@certscore/scan-core/scan-evidence-lane-assessment";
import { chromiumContextOptions, chromiumLaunchArgs, chromiumLaunchOptions, isAwsLambdaRuntime, lambdaChromiumSingleProcessEnabled } from "@certscore/scan-core/playwright-runtime";
import { assertPublicNetworkUrl, isLocalKlaroScanTarget, publicNetworkGuardEnabled, PublicNetworkGuardError, type PublicNetworkGuardDiagnostic } from "@certscore/scan-core/public-network-guard";
import { buildGpcResponseAssessment } from "@certscore/scan-core/gpc-response-assessment";
import { buildGpcProductionAssessment } from "@certscore/scan-core/gpc-production-observation";
import { buildGpcActivityComparison, buildGpcMeasurementInventory } from "@certscore/scan-core/gpc-activity-comparison";
import { canonicalSha256 } from "@certscore/scan-core/post-refusal-reconciliation";
import { decidePostRefusalCooperativeAbort, POST_REFUSAL_CANONICAL_BARRIER_MAX_TAIL_WAIT_MS } from "@certscore/scan-core/post-refusal-orchestration";
import { buildCanonicalPostAcceptActionRecipes, buildPostAcceptCmpActionRecipe } from "@certscore/scan-core/post-accept-cmp-recipes";
import { buildCanonicalPostRefusalActionRecipes, buildPostRefusalCmpActionRecipe } from "@certscore/scan-core/post-refusal-cmp-recipes";
import {
  applyHomepageScreenshotSafetyGate,
  createHomepageScreenshotSafetyReviewCoordinator,
  type HomepageScreenshotSafetyReviewCoordinator,
} from "./screenshot-safety.js";

export const LOCAL_V2_DAG_LAMBDA_AWS_REGIONS = ["eu-central-1", "eu-west-1", "us-west-1"] as const;
export type LocalV2DagLambdaAwsRegion = (typeof LOCAL_V2_DAG_LAMBDA_AWS_REGIONS)[number];
export const LOCAL_V2_DAG_LAMBDA_AWS_REGION = "eu-central-1" satisfies LocalV2DagLambdaAwsRegion;
export const LOCAL_V2_DAG_LAMBDA_DISPATCH_CONTRACT_VERSION = "certscore.v2.lambda-dag-dispatch.v1";
const CONSENT_GATED_ACTION_DISPATCH_VERSION = "certscore.v2.lambda-dag-dispatch.gated-action.v1";
export const LOCAL_V2_DAG_LAMBDA_RESULT_CONTRACT_VERSION = "certscore.v2.lambda-dag-result.v1";
export const LOCAL_V2_DAG_LAMBDA_POLICY_EVIDENCE_MESSAGE_VERSION =
  "certscore.v2.lambda-policy-evidence-ready.v1" as const;
export const LOCAL_V2_DAG_LAMBDA_RUNTIME_PREVIEW_MESSAGE_VERSION =
  "certscore.v2.lambda-runtime-preview-ready.v1" as const;
export const LOCAL_V2_DAG_SCAN_PROCESSOR = "local-certscore-v2-dag-parallel-v1";
export const LOCAL_V2_DAG_SCANNER_RUNTIME = "certscore-v2-dag-parallel-path";
export const POST_CONSENT_FLOW_SCANNING_ENABLED = false;
export const POST_REFUSAL_REJECT_WORKER_FEATURE_FLAG =
  "CERTSCORE_POST_REFUSAL_REJECT_WORKER_ENABLED" as const;
export const POST_ACCEPT_WORKER_FEATURE_FLAG =
  "CERTSCORE_POST_ACCEPT_WORKER_ENABLED" as const;
export const POST_REFUSAL_REJECT_WORKER_DEFAULT_DISPATCH_DELAY_MS = 500;
export const POST_ACCEPT_WORKER_DEFAULT_DISPATCH_DELAY_MS = 1_000;
export const POST_ACCEPT_WORKER_MAX_TAIL_WAIT_MS = 6_000;
const POST_ACCEPT_VERIFIED_CLICK_PACKET_ADDITIONAL_TAIL_WAIT_MS = 2_000;
const ACCEPT_FINAL_CHECKPOINT_PROBE_DELAY_MS = 500;
const ACCEPT_FINAL_CHECKPOINT_READ_BUDGET_MS = 250;
const ACCEPT_LATE_CHECKPOINT_PACKET_TAIL_MS = 3_500;
export const POST_ACCEPT_LATE_FORM_ADDITIONAL_TAIL_WAIT_MS = 12_000;
const POST_ACCEPT_WITHDRAWAL_ADDITIONAL_TAIL_WAIT_MS = 14_000;
export const POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS =
  POST_REFUSAL_CANONICAL_BARRIER_MAX_TAIL_WAIT_MS;
const DEDICATED_REJECT_OBSERVATION_WINDOW_MS = 8_000;
const DEDICATED_REJECT_MAX_EXTRA_JOIN_WAIT_MS = 8_000;
const DEDICATED_REJECT_PACKET_COMPLETION_BUDGET_MS = 3_000;
export const POST_ACCEPT_WORKER_OBSERVER_RESULT_BUDGET_MS = 20_000;
export const LOCAL_V2_DAG_LAMBDA_LANE_TIMING_CONTRACT_VERSION =
  "certscore.v2.lambda-lane-timing.v1" as const;
export const LOCAL_V2_DAG_LAMBDA_DEFAULT_PRECONSENT_SCREENSHOT_TIMEOUT_MS = 15_000;
export const LOCAL_V2_DAG_LAMBDA_DEFAULT_PRECONSENT_VISUAL_FALLBACK_DEADLINE_MS = 15_000;
export const LOCAL_V2_DAG_LAMBDA_DEFAULT_HANDLER_SAFETY_TIMEOUT_MS = 30_000;
export const LOCAL_V2_DAG_LAMBDA_DEFAULT_SCANNER_WORK_TIMEOUT_MS = 23_000;
export const LOCAL_V2_DAG_LAMBDA_DEFAULT_ARTIFACT_CHAIN_TIMEOUT_MS = 28_000;
export const LOCAL_V2_DAG_LAMBDA_DEFAULT_RESULT_PUBLISH_TIMEOUT_MS = 2_000;
export const LOCAL_V2_DAG_LAMBDA_DURATION_WARNING_MS = 60_000;
export const LOCAL_V2_DAG_LAMBDA_SHARDED_HANDLER_SAFETY_TIMEOUT_MS = 65_000;
export const LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_HANDLER_SAFETY_TIMEOUT_MS = 45_000;
export const LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_SCANNER_WORK_TIMEOUT_MS = EVIDENCE_WORKER_SCAN_BUDGET_MS;
export const LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_ARTIFACT_CHAIN_TIMEOUT_MS = 43_000;
export const LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_HANDLER_SAFETY_TIMEOUT_MS = 55_000;
export const LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_SCANNER_WORK_TIMEOUT_MS = 47_000;
export const LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_ARTIFACT_CHAIN_TIMEOUT_MS = 53_000;
export const LOCAL_V2_DAG_LAMBDA_POLICY_SHUTDOWN_RESERVE_MS = 2_000;
const LOCAL_V2_DAG_LAMBDA_PRECONSENT_SHUTDOWN_RESERVE_MS = 10_000;
const LOCAL_V2_DAG_LAMBDA_POST_FALLBACK_RESERVE_MS = 4_000;
const LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_FALLBACK_BUDGET_MS = 6_000;
const LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS = 4_000;
const LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS = 3;
const LOCAL_V2_DAG_LAMBDA_EGRESS_LIGHTWEIGHT_TOTAL_TIMEOUT_MS = 5_000;
const LOCAL_V2_DAG_LAMBDA_PRIMARY_EGRESS_REFLECTOR_URL =
  "https://checkip.amazonaws.com/";
const LOCAL_V2_DAG_LAMBDA_DEFAULT_EGRESS_FALLBACK_URL =
  "https://certscore.ai/.well-known/certscore-egress";

export type LocalV2DagLambdaDispatchPayload = {
  resourceInventoryCrawl?: boolean;
  resourceInventoryDiscovery?: boolean;
  artifactOnly: true;
  awsRegion: LocalV2DagLambdaAwsRegion;
  callbackCorrelationId: string;
  contractVersion: typeof LOCAL_V2_DAG_LAMBDA_DISPATCH_CONTRACT_VERSION;
  functionName: string;
  hostname: string;
  localCallbackUrl: string | null;
  orchestrationMode?: "single" | "sharded" | "worker";
  privacyCaptureProfile?: PrivacyCaptureProfile;
  productionFindingIntegration: false;
  profile: "standard" | "tiny";
  processor: typeof LOCAL_V2_DAG_SCAN_PROCESSOR;
  policySurfaceSeeds?: Array<{
    verifiedDocument?: true;
    confidence?: number;
    hintType: string;
    source: "prior_scan_hint" | "canonical_legal_surface_hint";
    sourceCompletedAt: string;
    sourceScanId: string;
    url: string;
  }>;
  /** Verified same-scan proof is permitted on its matching action worker only. */
  acceptFirstLayerProof?: AcceptFirstLayerProof;
  rejectFirstLayerProof?: RejectFirstLayerProof;
  /** Isolated browser preparation identifies a one-use, proof-bound release. */
  actionPreparation?: ActionPreparation;
  rejectPreparationId?: string;
  /** Exact digest of the coordinator dispatch, propagated only to workers. */
  parentDispatchSha256?: string;
  saleSharingOptOut?: SaleSharingOptOutDispatch;
  cmpPreferenceInspection?: CmpPreferenceDispatch;
  postAcceptObservation?: PostAcceptLambdaDispatchConfig;
  postRefusalObservation?: PostRefusalLambdaDispatchConfig;
  gpcObservation?: GpcObservationDispatchConfig;
  runtimeGraph?: RuntimeGraphDispatch;
  coordinatorPlanSummary?: LocalV2DagLambdaCoordinatorPlanSummary;
  debugOverrides?: LocalV2DagLambdaDebugOverrides;
  resultHandoff: "sqs";
  resultPurpose: V2DagLambdaResultPurpose;
  resultQueueUrl: string;
  scanId: string;
  scannerRuntime: typeof LOCAL_V2_DAG_SCANNER_RUNTIME;
  strongEvidenceMode?: "webmd";
  targetEnvironment: "local" | "production";
  targetUrl: string;
  vpcMode: "none" | "vpc";
  workerLane?: LocalV2DagLambdaWorkerLane;
};

export type LocalV2DagLambdaResultMessage = {
  terminalLaneEvidence?: TerminalLaneEvidence;
  artifactOnly: true;
  artifactMetadata?: {
    failureDiagnosticUri?: {
      sha256: string;
      sizeBytes: number;
    };
    manifestUri?: {
      sha256: string;
      sizeBytes: number;
    };
    reportAdapterArtifactUri?: {
      sha256: string;
      sizeBytes: number;
    };
    reviewArtifactUri?: {
      sha256: string;
      sizeBytes: number;
    };
    scanArtifactUri?: {
      sha256: string;
      sizeBytes: number;
    };
    postRefusalPacketUri?: {
      sha256: string;
      sizeBytes: number;
    };
    saleSharingOptOutPacketUri?: { sha256: string; sizeBytes: number };
    cmpPreferencesPacketUri?: { sha256: string; sizeBytes: number };
    postAcceptPacketUri?: {
      sha256: string;
      sizeBytes: number;
    };
  };
  artifactPointers?: {
    failureDiagnosticUri?: string;
    manifestUri?: string;
    reportAdapterArtifactUri?: string;
    reviewArtifactUri?: string;
    scanArtifactUri?: string;
    saleSharingOptOutPacketUri?: string;
    cmpPreferencesPacketUri?: string;
    postAcceptPacketUri?: string;
    postRefusalPacketUri?: string;
  };
  completedAt: string;
  contractVersion: typeof LOCAL_V2_DAG_LAMBDA_RESULT_CONTRACT_VERSION;
  error?: {
    code?: string;
    message: string;
  };
  handlerTiming?: LocalV2DagLambdaHandlerTiming;
  laneTimingSummary?: LocalV2DagLambdaLaneTimingSummary;
  phaseTimings?: LocalV2DagLambdaPhaseTiming[];
  /**
   * Verified pointer fallback for consumers that receive this terminal message
   * before the separately published early-policy message. This remains
   * artifact-only and non-projectable until matched to terminal evidence.
   */
  policyEvidence?: LocalV2DagLambdaPolicyEvidenceMessage;
  /**
   * Cryptographically binds optional conditional-lane evidence to the exact
   * parent dispatch reconciled into this terminal result.
   */
  parentDispatchSha256?: string;
  processor: typeof LOCAL_V2_DAG_SCAN_PROCESSOR;
  productionFindingIntegration: false;
  resultPurpose: V2DagLambdaResultPurpose;
  scanId: string;
  scannerGitSha?: string;
  scannerImageTag?: string;
  scannerRuntimeVersion?: string;
  scannerRuntimeProvenance?: {
    awsRegion: LocalV2DagLambdaAwsRegion;
    dispatchVpcMode: "none" | "vpc";
    egressId?: string;
    egressProvider?: string;
    functionVersion?: string;
    imageDigest?: string;
    publicIpHash?: string;
    runtimeVpcMode: "none" | "unknown" | "vpc";
  };
  status: "completed" | "failed";
  targetEnvironment: "local" | "production";
};

export type LocalV2DagLambdaPolicyEvidenceMessage = {
  artifactMetadata: { sha256: string; sizeBytes: number };
  artifactOnly: true;
  artifactPointer: string;
  contractVersion: typeof LOCAL_V2_DAG_LAMBDA_POLICY_EVIDENCE_MESSAGE_VERSION;
  generatedAt: string;
  messageKind: "policy_evidence_ready";
  policyContentHash: string;
  processor: typeof LOCAL_V2_DAG_SCAN_PROCESSOR;
  productionFindingIntegration: false;
  scanId: string;
  sourceHash: string;
  targetEnvironment: "local" | "production";
};

export type LocalV2DagLambdaRuntimePreviewMessage = {
  artifactMetadata: { sha256: string; sizeBytes: number };
  artifactOnly: true;
  artifactPointer: string;
  contractVersion: typeof LOCAL_V2_DAG_LAMBDA_RUNTIME_PREVIEW_MESSAGE_VERSION;
  generatedAt: string;
  messageKind: "runtime_preview_ready";
  processor: typeof LOCAL_V2_DAG_SCAN_PROCESSOR;
  productionFindingIntegration: false;
  scanId: string;
  sourceHash: string;
  targetEnvironment: "local" | "production";
};

type LocalV2DagLambdaArtifactPointers = NonNullable<LocalV2DagLambdaResultMessage["artifactPointers"]>;
type LocalV2DagLambdaArtifactMetadata = NonNullable<LocalV2DagLambdaResultMessage["artifactMetadata"]>;

export function attachJoinedPostRefusalArtifactPointer<T extends {
    artifactMetadata: LocalV2DagLambdaArtifactMetadata;
    artifactPointers: LocalV2DagLambdaArtifactPointers;
    phaseTimings: LocalV2DagLambdaPhaseTiming[];
  }>(
  artifacts: T,
  result: Pick<LocalV2DagLambdaShardResult, "artifactMetadata" | "artifactPointers">,
): T {
  const packetMetadata = result.artifactMetadata?.postRefusalPacketUri;
  const packetPointer = result.artifactPointers?.postRefusalPacketUri;
  if (!packetMetadata || !packetPointer) return artifacts;
  return {
    ...artifacts,
    artifactMetadata: {
      ...artifacts.artifactMetadata,
      postRefusalPacketUri: packetMetadata,
    },
    artifactPointers: {
      ...artifacts.artifactPointers,
      postRefusalPacketUri: packetPointer,
    },
  } as T;
}
export function attachJoinedPostAcceptArtifactPointer<T extends {
    artifactMetadata: LocalV2DagLambdaArtifactMetadata;
    artifactPointers: LocalV2DagLambdaArtifactPointers;
    phaseTimings: LocalV2DagLambdaPhaseTiming[];
  }>(
  artifacts: T,
  result: Pick<LocalV2DagLambdaShardResult, "artifactMetadata" | "artifactPointers">,
): T {
  const packetMetadata = result.artifactMetadata?.postAcceptPacketUri;
  const packetPointer = result.artifactPointers?.postAcceptPacketUri;
  if (!packetMetadata || !packetPointer) return artifacts;
  return {
    ...artifacts,
    artifactMetadata: {
      ...artifacts.artifactMetadata,
      postAcceptPacketUri: packetMetadata,
    },
    artifactPointers: {
      ...artifacts.artifactPointers,
      postAcceptPacketUri: packetPointer,
    },
  } as T;
}
const CONSENT_GEOMETRY_FILE = "ConsentControlGeometryEvidence.json";
const MAX_CONSENT_GEOMETRY_BYTES = 2 * 1024 * 1024;

type LocalV2DagLambdaAuxiliaryArtifact = {
  fileName: string;
  sha256: string;
  sizeBytes: number;
  uri: string;
};
type LocalV2DagLambdaPhaseTiming = {
  completedAt?: string;
  durationMs: number;
  label: string;
  memoryAfterMb?: number;
  memoryBeforeMb?: number;
  memoryLimitMb?: number;
  processRssAfterMb?: number;
  processRssBeforeMb?: number;
  startedAt?: string;
  status: "completed" | "failed" | "skipped";
};
type LocalV2DagLambdaHandlerTiming = {
  artifactChainCompletedAt?: string;
  artifactChainDurationMs?: number;
  artifactChainStartedAt?: string;
  completedAt: string;
  firstPhaseLabel?: string;
  firstPhaseStartedAt?: string;
  handlerDurationMs: number;
  handlerStartedAt: string;
  scanPhaseCompletedAt?: string;
  scanPhaseDurationMs?: number;
  scanPhaseLabel?: string;
  scanPhaseStartedAt?: string;
};
export type LocalV2DagLambdaLaneTiming = {
  coordinatorElapsedMs: number | null;
  evidenceJoined: boolean;
  invocationStartedAt: string | null;
  lane: LocalV2DagLambdaEvidenceLane;
  outcome: "completed" | "disabled" | "failed" | "not_applicable" | "timed_out";
  terminalOutcomeDeltaFromPassiveBarrierMs: number | null;
  terminalOutcomeObservedAt: string | null;
  workerReportedCompletedAt: string | null;
  workerReportedHandlerDurationMs: number | null;
};
export type LocalV2DagLambdaLaneTimingSummary = {
  contractVersion: typeof LOCAL_V2_DAG_LAMBDA_LANE_TIMING_CONTRACT_VERSION;
  saleSharingOptOut?: { status: "joined" | "limited"; startedAt: string; completedAt: string; durationMs: number; workerDurationMs: number | null; terminalOutcomeDeltaFromPassiveBarrierMs: number };
  cmpPreferenceInspection?: { status: "joined" | "limited"; startedAt: string; completedAt: string; durationMs: number; workerDurationMs: number | null; terminalOutcomeDeltaFromPassiveBarrierMs: number };
  coordinatorStartedAt: string;
  generatedAt: string;
  lanes: LocalV2DagLambdaLaneTiming[];
  maxRejectTailWaitMs: number;
  maxAcceptTailWaitMs?: number;
  passiveLaneBarrierCompletedAt: string;
  acceptCompletedBeforeOrAtPassiveBarrier?: boolean | null;
  acceptLaneAddedWaitMs?: number;
  acceptLaneJoin?: "disabled" | "failed" | "joined" | "not_applicable" | "timed_out";
  acceptTailDeltaMs?: number | null;
  rejectCompletedBeforeOrAtPassiveBarrier: boolean | null;
  rejectLaneAddedWaitMs: number;
  rejectLaneJoin: "disabled" | "failed" | "joined" | "not_applicable" | "timed_out";
  rejectTailDeltaMs: number | null;
};
type LocalV2DagLambdaWorkerLane =
  | "sale_sharing_opt_out"
  | "cmp_preferences"
  | "coordinator"
  | "consent_proof"
  | "runtime_evidence"
  | "policy_evidence"
  | "gpc_observation"
  | "consent_flows"
  | "accept_gpc"
  | "accept_only"
  | "reject_manage"
  | "reject_observation"
  | "accept_observation";
export const LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_LANES = [
  "consent_proof",
  "runtime_evidence",
  "policy_evidence",
] as const satisfies readonly LocalV2DagLambdaWorkerLane[];
type LocalV2DagLambdaEvidenceLane =
  | (typeof LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_LANES)[number]
  | "gpc_observation"
  | "reject_observation"
  | "accept_observation";
type LocalV2DagLambdaDebugOverrides = {
  actionFinalSettleMs?: number;
  actionSearchDeadlineMs?: number;
  consentFlowDeadlineMs?: number;
  lateConsentGateMs?: number;
  gpcComparisonMinDurationMs?: 5000 | 15000;
  gpcComparisonAdaptive?: true;
  expectedConsentScenarios?: ConsentFlowScenario[];
  preActionObservationMs?: number;
  oneTrustHiddenActionMode?: "off" | "diagnostic";
  privacyControlUrls?: string[];
  scenarioConcurrency?: number;
  scenarioResourceMode?: "normal" | "lean" | "cmp_safe";
  strongEvidenceMode?: "webmd";
};
type LocalV2DagLambdaCoordinatorPlanSummary = {
  actionRecipe?: LocalV2DagLambdaConsentActionRecipe;
  artifactVersion: "certscore.v2.lambda.coordinator-plan-summary.v1";
  generatedAt: string;
  plannedScenarios: ConsentFlowScenario[];
  skippedScenarios: Array<{
    reasonCodes: string[];
    scenario: ConsentFlowScenario;
    skipReason: string;
  }>;
};
type LocalV2DagLambdaConsentActionRecipe = {
  artifactVersion: "certscore.v2.consent-action-recipe.v1";
  generatedAt: string;
  normalizedUrl: string;
  scenarios: Array<{
    actionType?: string;
    candidates: Array<{
      actionType?: string;
      confidence?: number;
      frameKind?: string;
      frameUrl?: string;
      labelText: string;
      selectorSummary?: string;
      visible?: boolean;
    }>;
    scenario: string;
    targetUrl?: string;
  }>;
};
type LocalV2DagLambdaShardResult = {
  consentGeometry?: LocalV2DagLambdaAuxiliaryArtifact;
  acceptGateWorkerRecheck?: AcceptGateWorkerRecheck;
  rejectGateWorkerRecheck?: RejectGateWorkerRecheck;
  failureReason?: "gpc_worker_failed" | "gpc_artifact_unverifiable";
  artifactMetadata?: LocalV2DagLambdaArtifactMetadata;
  artifactPointers?: LocalV2DagLambdaArtifactPointers;
  completedAt?: string;
  coordinatorTiming?: {
    invocationStartedAt: string;
    responseReceivedAt: string;
    durationMs: number;
  };
  handlerTiming?: LocalV2DagLambdaHandlerTiming;
  parentDispatchSha256?: string;
  phaseTimings?: LocalV2DagLambdaPhaseTiming[];
  postRefusalEvidence?: PostRefusalLambdaEvidenceDescriptor;
  postAcceptEvidence?: PostAcceptLambdaEvidenceDescriptor;
  consentRejectAvailability?: {
    acceptPassiveBarrierOnly?: boolean;
    rejectPassiveBarrierOnly?: boolean;
    acceptControlObserved: boolean;
    inventoryComplete: boolean;
    necessaryOnlyRejectEquivalentObserved: boolean;
    rejectControlObserved: boolean;
  };
  scanId: string;
  status: "completed" | "failed";
  workerLane: LocalV2DagLambdaWorkerLane;
};

type SqsSendClient = {
  send(command: SendMessageCommand, options?: { abortSignal?: AbortSignal }): Promise<SendMessageCommandOutput>;
};

type S3PutClient = {
  send(command: PutObjectCommand, options?: { abortSignal?: AbortSignal }): Promise<PutObjectCommandOutput>;
};

type S3GetClient = {
  send(command: GetObjectCommand, options?: { abortSignal?: AbortSignal }): Promise<GetObjectCommandOutput>;
};

export function localV2DagLambdaS3Client(
  region: string, maxAttempts?: number, requestHandler?: S3Client["config"]["requestHandler"],
): S3Client {
  const endpoint = compactString(process.env.S3_ENDPOINT);
  const forcePathStyle = process.env.S3_FORCE_PATH_STYLE === "true" ||
    process.env.S3_FORCE_PATH_STYLE === "1";
  const accessKeyId = compactString(process.env.S3_ACCESS_KEY_ID);
  const secretAccessKey = compactString(process.env.S3_SECRET_ACCESS_KEY);
  return new S3Client({
    ...(endpoint ? { endpoint } : {}),
    ...(endpoint || forcePathStyle ? { forcePathStyle } : {}),
    ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
    region: compactString(process.env.S3_REGION) ?? region,
    ...(maxAttempts === undefined ? {} : { maxAttempts }),
    ...(requestHandler ? { requestHandler } : {}),
  });
}

type LambdaInvokeClient = {
  send(command: InvokeCommand, options?: { abortSignal?: AbortSignal }): Promise<InvokeCommandOutput>;
};

type ArtifactChainResult = {
  consentGeometry?: LocalV2DagLambdaAuxiliaryArtifact;
  acceptGateWorkerRecheck?: AcceptGateWorkerRecheck;
  rejectGateWorkerRecheck?: RejectGateWorkerRecheck;
  artifactMetadata?: LocalV2DagLambdaResultMessage["artifactMetadata"];
  artifactPointers?: LocalV2DagLambdaResultMessage["artifactPointers"];
  laneTimingSummary?: LocalV2DagLambdaLaneTimingSummary;
  phaseTimings?: LocalV2DagLambdaPhaseTiming[];
  postRefusalEvidence?: PostRefusalLambdaEvidenceDescriptor;
  postAcceptEvidence?: PostAcceptLambdaEvidenceDescriptor;
};

export type LocalV2DagLambdaRuntimeDiagnostics = ReturnType<typeof buildLocalV2DagLambdaRuntimeDiagnostics>;

type RejectPacketReady = {
  scanId: string;
  parentDispatchSha256: string;
  packet: { uri: string; sha256: string; sizeBytes: number };
};

type InlineConsentBrowser = {
  browser: Promise<Browser>;
  openPassiveContext: ReturnType<typeof shareConsentActionBrowser>["openPassiveContext"];
  workspaceRoot?: string;
  awsRequestId?: string;
  onObservedAction?: (action: ActionLane) => void;
};

// A first-layer hint reserves one worker. Only the sealed proof can authorize a click.
export function notifyObservedActionLanes(
  inline: Pick<InlineConsentBrowser, "onObservedAction">,
  payload: LocalV2DagLambdaDispatchPayload,
  observation: CanonicalEvidenceBundle["consentUiObservations"][number],
  signal?: AbortSignal,
) {
  if (!inline.onObservedAction || payload.workerLane !== "consent_proof" || signal?.aborted ||
      observation.captureStatus !== "observed" || observation.layerInspected !== "first_layer") return;
  for (const action of ["accept", "reject"] as const) {
    if (!productionConsentGateEnforced(payload, action)) continue;
    const enabled = action === "accept" ? isPostAcceptWorkerEnabled(payload) : isPostRefusalRejectWorkerEnabled(payload);
    const config = action === "accept" ? payload.postAcceptObservation : payload.postRefusalObservation;
    const auth = config?.interactionAuthorization;
    if (!enabled || auth?.kind !== "scan_target_resolution" || auth.scanId !== payload.scanId ||
        auth.requestedUrl !== payload.targetUrl || !observation.controls.some(control =>
          control.visible && control.actionType === (action === "accept" ? "accept_all" : "reject_all"))) continue;
    inline.onObservedAction(action);
  }
}

type HandlerOptions = {
  inlineConsentBrowser?: InlineConsentBrowser;
  callerSignal?: AbortSignal;
  localGpcAdaptiveParticipant?: RunScanInput["localGpcAdaptiveParticipant"];
  artifactChainTimeoutMs?: number;
  awsRequestId?: string;
  handlerSafetyTimeoutMs?: number;
  lambdaClient?: LambdaInvokeClient;
  now?: () => Date;
  resultPublishTimeoutMs?: number;
  onConsentEvidenceReady?: (receipt: LocalConsentEvidenceReady) => void;
  onRejectPacketReady?: (receipt: RejectPacketReady) => void;
  runArtifactChain?: (payload: LocalV2DagLambdaDispatchPayload, options: {
    deadlineAtMs?: number;
    artifactSignal?: AbortSignal;
    allowRuntimeEvidenceFinalizationAfterAbort?: boolean;
    artifactRoot: string;
    onScanCoreComplete?: () => void;
    onPolicySurfaceComplete?: NonNullable<RunScanInput["onPolicySurfaceComplete"]>;
    onRuntimePreviewComplete?: RunScanInput["onPreConsentRuntimePreview"];
    readBrowserPolicyLinks?: RunScanInput["readBrowserPolicyLinks"];
    physicalInvocationId?: string;
    policySurfaceDeadlineAtMs?: number;
    preConsentModuleDeadlineMs?: number;
    preConsentVisualFallbackDeadlineMs?: number;
    preConsentVisualFallbackDeadlineAtMs?: number;
    signal?: AbortSignal;
  }) => Promise<ArtifactChainResult>;
  scannerWorkTimeoutMs?: number;
  s3GetClient?: S3GetClient;
  s3Client?: S3PutClient;
  sqsClient?: SqsSendClient;
  workspaceRoot?: string;
};

class LocalV2DagLambdaSafetyTimeoutError extends Error {
  readonly code = "v2_dag_lambda_safety_timeout";

  constructor(readonly timeoutMs: number) {
    super(`Scanner exceeded its ${timeoutMs}ms internal safety deadline before the Lambda hard timeout.`);
    this.name = "LocalV2DagLambdaSafetyTimeoutError";
  }
}

async function withHandlerSafetyTimeout<T>(
  work: Promise<T>,
  timeoutMs: number,
  onTimeout?: () => void
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          onTimeout?.();
          reject(new LocalV2DagLambdaSafetyTimeoutError(timeoutMs));
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function sendWithBoundedRetries<T>(input: {
  attemptTimeoutMs: number;
  maxAttempts: number;
  operation: (signal: AbortSignal) => Promise<T>;
  operationLabel: string;
  signal?: AbortSignal;
  totalTimeoutMs: number;
}): Promise<T> {
  const startedAtMs = Date.now();
  const deadlineAtMs = startedAtMs + Math.max(10, input.totalTimeoutMs);
  let lastError: unknown;
  for (let attempt = 1; attempt <= Math.max(1, input.maxAttempts); attempt += 1) {
    if (input.signal?.aborted) {
      throw input.signal.reason instanceof Error
        ? input.signal.reason
        : new Error(`${input.operationLabel} aborted.`);
    }
    const remainingMs = deadlineAtMs - Date.now();
    if (remainingMs <= 0) break;
    const controller = new AbortController();
    const abortFromParent = () => controller.abort(input.signal?.reason);
    input.signal?.addEventListener("abort", abortFromParent, { once: true });
    const attemptTimeoutMs = Math.max(10, Math.min(input.attemptTimeoutMs, remainingMs));
    try {
      return await withHandlerSafetyTimeout(
        input.operation(controller.signal),
        attemptTimeoutMs,
        () => controller.abort(new Error(`${input.operationLabel} attempt ${attempt} deadline reached.`)),
      );
    } catch (error) {
      lastError = error;
      if (input.signal?.aborted) {
        throw input.signal.reason instanceof Error ? input.signal.reason : error;
      }
      if (attempt < input.maxAttempts && deadlineAtMs - Date.now() > 10) {
        console.warn("[v2-lambda-aws] bounded send retry", {
          attempt,
          durationMs: Date.now() - startedAtMs,
          error: error instanceof Error ? error.message : String(error),
          operation: input.operationLabel,
        });
      }
    } finally {
      input.signal?.removeEventListener("abort", abortFromParent);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new LocalV2DagLambdaSafetyTimeoutError(Math.max(10, input.totalTimeoutMs));
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function compactString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function parseDebugOverrides(value: unknown): LocalV2DagLambdaDebugOverrides | undefined {
  const record = asRecord(value);
  const overrides: LocalV2DagLambdaDebugOverrides = {};
  if (record.scenarioResourceMode === "normal" || record.scenarioResourceMode === "lean" || record.scenarioResourceMode === "cmp_safe") {
    overrides.scenarioResourceMode = record.scenarioResourceMode;
  }
  if (record.strongEvidenceMode === "webmd") {
    overrides.strongEvidenceMode = "webmd";
  }
  if (record.oneTrustHiddenActionMode === "off" || record.oneTrustHiddenActionMode === "diagnostic") {
    overrides.oneTrustHiddenActionMode = record.oneTrustHiddenActionMode;
  }
  const privacyControlUrls = boundedDebugUrlList(record.privacyControlUrls, 3);
  if (privacyControlUrls.length > 0) {
    overrides.privacyControlUrls = privacyControlUrls;
  }
  const expectedConsentScenarios = parseConsentFlowScenarioList(record.expectedConsentScenarios)
    .filter((scenario) =>
      scenario === "accept_all_flow" ||
      scenario === "reject_all_flow" ||
      scenario === "privacy_opt_out_flow"
    )
    .slice(0, 4);
  if (expectedConsentScenarios.length > 0) {
    overrides.expectedConsentScenarios = [...new Set(expectedConsentScenarios)];
  }
  const actionFinalSettleMs = boundedDebugInteger(record.actionFinalSettleMs, 350, 10_000);
  if (actionFinalSettleMs !== undefined) {
    overrides.actionFinalSettleMs = actionFinalSettleMs;
  }
  const actionSearchDeadlineMs = boundedDebugInteger(record.actionSearchDeadlineMs, 1_000, 20_000);
  if (actionSearchDeadlineMs !== undefined) {
    overrides.actionSearchDeadlineMs = actionSearchDeadlineMs;
  }
  const consentFlowDeadlineMs = boundedDebugInteger(record.consentFlowDeadlineMs, 10_000, 90_000);
  if (consentFlowDeadlineMs !== undefined) {
    overrides.consentFlowDeadlineMs = consentFlowDeadlineMs;
  }
  const lateConsentGateMs = boundedDebugInteger(record.lateConsentGateMs, 3_000, 10_000);
  if (lateConsentGateMs !== undefined) {
    overrides.lateConsentGateMs = lateConsentGateMs;
  }
  if (record.gpcComparisonMinDurationMs === 5000 || record.gpcComparisonMinDurationMs === 15000) {
    overrides.gpcComparisonMinDurationMs = record.gpcComparisonMinDurationMs;
  }
  if (record.gpcComparisonAdaptive === true) overrides.gpcComparisonAdaptive = true;
  const preActionObservationMs = boundedDebugInteger(record.preActionObservationMs, 0, 12_000);
  if (preActionObservationMs !== undefined) {
    overrides.preActionObservationMs = preActionObservationMs;
  }
  const scenarioConcurrency = boundedDebugInteger(record.scenarioConcurrency, 1, 4);
  if (scenarioConcurrency !== undefined) {
    overrides.scenarioConcurrency = scenarioConcurrency;
  }
  return Object.keys(overrides).length > 0 ? overrides : undefined;
}

function boundedDebugInteger(value: unknown, min: number, max: number): number | undefined {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.trunc(parsed))) : undefined;
}

function boundedDebugUrlList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const urls: string[] = [];
  for (const entry of value) {
    const raw = compactString(entry);
    if (!raw) {
      continue;
    }
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        continue;
      }
      urls.push(url.toString());
    } catch {
      continue;
    }
    if (urls.length >= max) {
      break;
    }
  }
  return [...new Set(urls)];
}

function requireString(record: Record<string, unknown>, field: string) {
  const value = compactString(record[field]);
  if (!value) {
    throw new Error(`Local v2 DAG Lambda dispatch is missing ${field}.`);
  }
  return value;
}

function parseAwsRegion(value: unknown): LocalV2DagLambdaAwsRegion {
  if (typeof value === "string" && LOCAL_V2_DAG_LAMBDA_AWS_REGIONS.includes(value as LocalV2DagLambdaAwsRegion)) {
    return value as LocalV2DagLambdaAwsRegion;
  }
  throw new Error("Local v2 DAG Lambda dispatch must target eu-central-1, eu-west-1, or us-west-1.");
}

function parseQueueRegion(queueUrl: string): LocalV2DagLambdaAwsRegion {
  try {
    const hostname = new URL(queueUrl).hostname;
    const match = hostname.match(/^sqs\.([a-z0-9-]+)\.amazonaws\.com$/);
    return parseAwsRegion(match?.[1]);
  } catch {
    return LOCAL_V2_DAG_LAMBDA_AWS_REGION;
  }
}

export function parseLocalV2DagLambdaDispatchPayload(event: unknown): LocalV2DagLambdaDispatchPayload {
  const record = asRecord(typeof event === "string" ? JSON.parse(event) : event);
  const scanId = requireString(record, "scanId");
  const resultDisposition = classifyV2DagLambdaResultDisposition({
    resultPurpose: record.resultPurpose,
    scanId,
  });
  if (resultDisposition.kind === "invalid") {
    throw new Error(`Local v2 DAG Lambda dispatch has an invalid result identity: ${resultDisposition.reason}.`);
  }
  const coordinatorPlanSummary = parseCoordinatorPlanSummary(record.coordinatorPlanSummary);
  const debugOverrides = parseDebugOverrides(record.debugOverrides);
  const policySurfaceSeeds = parsePolicySurfaceSeeds(record.policySurfaceSeeds);
  assertPrivacyCaptureProfile(record);
  const saleSharingOptOut = record.saleSharingOptOut === undefined ? undefined : saleSharingOptOutDispatchSchema.parse(record.saleSharingOptOut);
  if (saleSharingOptOut && (saleSharingOptOut.scanId !== scanId || saleSharingOptOut.exactTargetUrl !== record.targetUrl || !["sharded", "worker"].includes(String(record.orchestrationMode)))) throw new Error("Sale/sharing authorization must bind an exact sharded scan target.");
  const cmpPreferenceInspection = record.cmpPreferenceInspection !== undefined
    ? cmpPreferenceDispatchSchema.parse(record.cmpPreferenceInspection)
    : record.privacyCaptureProfile === undefined && record.orchestrationMode === "sharded" && process.env.CERTSCORE_CMP_PREFERENCE_INSPECTION_ENABLED === "1"
      ? cmpPreferenceDispatchSchema.parse({ policyVersion: CMP_PREFERENCE_POLICY_VERSION, enabled: true, scanId, exactTargetUrl: requireString(record, "targetUrl"),
        ...(process.env.CERTSCORE_CMP_PREFERENCE_COVERAGE_BUDGET_POLICY === "coverage_25_gb_seconds.v1" ? {computeBudgetPolicy: "coverage_25_gb_seconds.v1"} : {}) }) : undefined;
  if (cmpPreferenceInspection && (cmpPreferenceInspection.scanId !== scanId || cmpPreferenceInspection.exactTargetUrl !== record.targetUrl || !["sharded", "worker"].includes(String(record.orchestrationMode)))) throw new Error("CMP inspection authorization must bind the exact sharded scan target.");
  const postAcceptObservation = record.postAcceptObservation === undefined
    ? undefined
    : postAcceptLambdaDispatchConfigSchema.parse(record.postAcceptObservation);
  const postRefusalObservation = record.postRefusalObservation === undefined
    ? undefined
    : postRefusalLambdaDispatchConfigSchema.parse(record.postRefusalObservation);
  const gpcObservation = record.gpcObservation === undefined
    ? undefined
    : gpcObservationDispatchConfigSchema.parse(record.gpcObservation);
  const runtimeGraph = record.runtimeGraph === undefined ? undefined : runtimeGraphDispatchSchema.parse(record.runtimeGraph);
  if (runtimeGraph && (runtimeGraph.scanId !== scanId || !["sharded", "worker"].includes(String(record.orchestrationMode)))) {
    throw new Error("Runtime graph dispatch must be bound to the exact sharded parent scan.");
  }
  const parentDispatchSha256 = compactString(record.parentDispatchSha256);
  if (parentDispatchSha256 && !/^[a-f0-9]{64}$/.test(parentDispatchSha256)) {
    throw new Error("Local v2 DAG Lambda parent dispatch checksum is invalid.");
  }
  const payload: LocalV2DagLambdaDispatchPayload = {
    ...(record.resourceInventoryCrawl === true ? {resourceInventoryCrawl:true,resourceInventoryDiscovery:record.resourceInventoryDiscovery === true} : {}),
    ...([PRESENCE_ONLY_CAPTURE_PROFILE, CONDITIONAL_OPT_OUT_CAPTURE_PROFILE].includes(record.privacyCaptureProfile as PrivacyCaptureProfile) ? {privacyCaptureProfile: record.privacyCaptureProfile as PrivacyCaptureProfile} : {}),
    artifactOnly: true,
    awsRegion: parseAwsRegion(record.awsRegion),
    callbackCorrelationId: requireString(record, "callbackCorrelationId"),
    contractVersion: LOCAL_V2_DAG_LAMBDA_DISPATCH_CONTRACT_VERSION,
    functionName: requireString(record, "functionName"),
    hostname: requireString(record, "hostname"),
    localCallbackUrl: compactString(record.localCallbackUrl),
    ...(record.orchestrationMode === "sharded" || record.orchestrationMode === "worker" || record.orchestrationMode === "single"
      ? { orchestrationMode: record.orchestrationMode }
      : {}),
    productionFindingIntegration: false,
    profile: record.profile === "tiny" ? "tiny" : "standard",
    processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
    ...(policySurfaceSeeds.length > 0 ? { policySurfaceSeeds } : {}),
    ...(parentDispatchSha256 ? { parentDispatchSha256 } : {}),
    ...(saleSharingOptOut ? { saleSharingOptOut } : {}),
    ...(cmpPreferenceInspection ? { cmpPreferenceInspection } : {}),
    ...(postAcceptObservation ? { postAcceptObservation } : {}),
    ...(postRefusalObservation ? { postRefusalObservation } : {}),
    ...(gpcObservation ? { gpcObservation } : {}),
    ...(runtimeGraph ? { runtimeGraph } : {}),
    ...(coordinatorPlanSummary ? { coordinatorPlanSummary } : {}),
    ...(debugOverrides ? { debugOverrides } : {}),
    resultHandoff: "sqs",
    resultPurpose: resultDisposition.kind,
    resultQueueUrl: requireString(record, "resultQueueUrl"),
    scanId,
    scannerRuntime: LOCAL_V2_DAG_SCANNER_RUNTIME,
    ...(record.strongEvidenceMode === "webmd" || asRecord(record.debugOverrides).strongEvidenceMode === "webmd" ? { strongEvidenceMode: "webmd" as const } : {}),
    targetEnvironment: record.targetEnvironment === "production" ? "production" : "local",
    targetUrl: requireString(record, "targetUrl"),
    vpcMode: record.vpcMode === "vpc" ? "vpc" : "none",
    ...(isWorkerLane(record.workerLane) ? { workerLane: record.workerLane } : {})
  };

  const gatedActionDispatch = record.contractVersion === CONSENT_GATED_ACTION_DISPATCH_VERSION;
  if (!gatedActionDispatch && record.contractVersion !== LOCAL_V2_DAG_LAMBDA_DISPATCH_CONTRACT_VERSION) {
    throw new Error("Unsupported local v2 DAG Lambda dispatch contract version.");
  }
  if (record.processor !== LOCAL_V2_DAG_SCAN_PROCESSOR) {
    throw new Error("Local v2 DAG Lambda dispatch came from an unexpected processor.");
  }
  if (record.scannerRuntime !== LOCAL_V2_DAG_SCANNER_RUNTIME) {
    throw new Error("Local v2 DAG Lambda dispatch must use the v2 DAG parallel-path scanner runtime.");
  }
  if (record.resultHandoff !== "sqs") {
    throw new Error("Local v2 DAG Lambda dispatch must hand results back through SQS.");
  }
  if (record.vpcMode !== "none" && record.vpcMode !== "vpc") {
    throw new Error("Local v2 DAG Lambda dispatch must declare a supported network mode.");
  }
  if (record.artifactOnly !== true || record.productionFindingIntegration !== false) {
    throw new Error("Local v2 DAG Lambda dispatch must remain artifact-only and non-production.");
  }
  if (payload.orchestrationMode === "worker" && !payload.workerLane) {
    throw new Error("Local v2 DAG Lambda worker dispatch requires a workerLane.");
  }
  if (payload.gpcObservation && payload.orchestrationMode !== "sharded" && payload.workerLane !== "gpc_observation") {
    throw new Error("GPC observation requires sharded Lambda orchestration.");
  }
  if (payload.workerLane === "gpc_observation" && payload.gpcObservation?.enabled !== true) {
    throw new Error("GPC observation worker dispatch requires enabled GPC configuration.");
  }
  if (
    (payload.workerLane === "reject_observation" ||
      payload.workerLane === "accept_observation" ||
      payload.workerLane === "gpc_observation") &&
    !payload.parentDispatchSha256
  ) {
    throw new Error("Conditional observation worker dispatch requires the exact parent dispatch checksum.");
  }

  if (record.acceptFirstLayerProof !== undefined) {
    const proof = readAcceptFirstLayerProof(record.acceptFirstLayerProof);
    if (!gatedActionDispatch || !proof?.exactSelector || payload.orchestrationMode !== "worker" || payload.workerLane !== "accept_observation" ||
        !productionConsentGateEnforced(payload,"accept")) throw new Error("accept_gate_proof_not_allowed");
    payload.acceptFirstLayerProof = proof;
  }
  if (record.rejectFirstLayerProof !== undefined) {
    const proof = readRejectFirstLayerProof(record.rejectFirstLayerProof);
    if (!gatedActionDispatch || !proof || payload.orchestrationMode !== "worker" || payload.workerLane !== "reject_observation" ||
        !productionConsentGateEnforced(payload,"reject")) throw new Error("reject_gate_proof_not_allowed");
    payload.rejectFirstLayerProof = proof;
  }
  if (record.actionPreparation !== undefined) {
    const attempt = parseActionPreparation(record.actionPreparation);
    const action = payload.workerLane === "accept_observation" ? "accept" : "reject";
    const cfg = action === "accept" ? payload.postAcceptObservation : payload.postRefusalObservation;
    const auth = cfg?.interactionAuthorization;
    if (!attempt || !gatedActionDispatch || payload.orchestrationMode !== "worker" ||
        !["accept_observation","reject_observation"].includes(payload.workerLane ?? "") ||
        record.rejectPreparationId !== undefined || record.acceptFirstLayerProof !== undefined || record.rejectFirstLayerProof !== undefined ||
        !productionConsentGateEnforced(payload,action) || !cfg?.enabled || auth?.kind !== "scan_target_resolution" ||
        auth.scanId !== payload.scanId || auth.requestedUrl !== payload.targetUrl) throw new Error("action_preparation_not_allowed");
    payload.actionPreparation = attempt;
  }
  if (record.rejectPreparationId !== undefined) {
    if (!gatedActionDispatch || !isRejectPreparationId(record.rejectPreparationId) || payload.rejectFirstLayerProof ||
        payload.orchestrationMode !== "worker" || payload.workerLane !== "reject_observation" ||
        !productionConsentGateEnforced(payload,"reject") || !rejectPreparationCanaryEnabled(payload)) {
      throw new Error("reject_preparation_canary_not_authorized");
    }
    payload.rejectPreparationId = record.rejectPreparationId;
  }
  if (gatedActionDispatch && !payload.acceptFirstLayerProof && !payload.rejectFirstLayerProof && !payload.rejectPreparationId && !payload.actionPreparation) {
    throw new Error("consent_gated_action_dispatch_requires_exact_proof");
  }
  return payload;
}

export function unwrapLocalV2DagLambdaDispatchEvent(event: unknown) {
  const record = asRecord(event);
  if (!Array.isArray(record.Records)) {
    return { payload: event, transport: "direct" as const };
  }
  if (record.Records.length !== 1) {
    throw new Error("Regional scanner dispatch requires exactly one FIFO SQS record per invocation.");
  }
  const sqsRecord = asRecord(record.Records[0]);
  if (sqsRecord.eventSource !== "aws:sqs" || typeof sqsRecord.body !== "string") {
    throw new Error("Regional scanner dispatch received an invalid SQS event envelope.");
  }
  return {
    payload: JSON.parse(sqsRecord.body) as unknown,
    transport: "sqs_fifo" as const,
  };
}

function parsePolicySurfaceSeeds(value: unknown): NonNullable<LocalV2DagLambdaDispatchPayload["policySurfaceSeeds"]> {
  if (!Array.isArray(value)) return [];
  const selected = new Map<string, NonNullable<LocalV2DagLambdaDispatchPayload["policySurfaceSeeds"]>[number]>();
  for (const item of value.slice(0, 24)) {
    const record = asRecord(item);
    const hintType = compactString(record.hintType);
    const source = record.source;
    const sourceCompletedAt = compactString(record.sourceCompletedAt);
    const sourceScanId = compactString(record.sourceScanId);
    const rawUrl = compactString(record.url);
    if (
      !hintType ||
      !["privacy_policy", "cookie_policy", "privacy_choice", "consent_preferences"].includes(hintType) ||
      (source !== "prior_scan_hint" && source !== "canonical_legal_surface_hint") ||
      !sourceCompletedAt ||
      !Number.isFinite(Date.parse(sourceCompletedAt)) ||
      !sourceScanId ||
      !rawUrl
    ) continue;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") continue;
      parsed.hash = "";
      const url = parsed.toString();
      if (!selected.has(url)) {
        selected.set(url, {
          ...(source === "prior_scan_hint" && record.verifiedDocument === true ? { verifiedDocument: true as const } : {}),
          ...(typeof record.confidence === "number" && Number.isFinite(record.confidence)
            ? { confidence: Math.max(0, Math.min(1, record.confidence)) }
            : {}),
          hintType,
          source,
          sourceCompletedAt: new Date(sourceCompletedAt).toISOString(),
          sourceScanId: sourceScanId.slice(0, 160),
          url,
        });
      }
    } catch {
      // Ignore malformed hints. They are acceleration inputs, never evidence.
    }
    if (selected.size >= 12) break;
  }
  return [...selected.values()];
}

function isWorkerLane(value: unknown): value is LocalV2DagLambdaWorkerLane {
  return value === "sale_sharing_opt_out" || value === "cmp_preferences" || value === "coordinator" ||
    value === "consent_proof" ||
    value === "runtime_evidence" ||
    value === "policy_evidence" ||
    value === "gpc_observation" ||
    value === "consent_flows" ||
    value === "accept_gpc" ||
    value === "accept_only" ||
    value === "reject_manage" ||
    value === "reject_observation" ||
    value === "accept_observation";
}

export function californiaWorkerConsentDiscoveryEnabled(payload: LocalV2DagLambdaDispatchPayload, action: "accept" | "reject") {
  const configuration = action === "accept" ? payload.postAcceptObservation : payload.postRefusalObservation;
  return process.env.CERTSCORE_CA_WORKER_CONSENT_DISCOVERY_ENABLED === "1" &&
    payload.targetEnvironment === "production" && payload.awsRegion === "us-west-1" &&
    classifyV2DagLambdaResultDisposition(payload).kind === "persisted_scan" &&
    configuration?.enabled === true && configuration.rolloutMode === "all_eligible" &&
    configuration.interactionAuthorization.kind === "scan_target_resolution" &&
    configuration.interactionAuthorization.scanId === payload.scanId &&
    configuration.resolver.kind === "canonical_cmp_registry";
}

function productionConsentGateEnforced(payload: LocalV2DagLambdaDispatchPayload, action: "accept" | "reject") {
  return payload.targetEnvironment === "production" && !californiaWorkerConsentDiscoveryEnabled(payload, action) &&
    process.env[action === "accept" ? "CERTSCORE_ACCEPT_GATE_PRODUCTION_ENFORCE" : "CERTSCORE_REJECT_GATE_PRODUCTION_ENFORCE"] === "1";
}

function earlyConsentNavigationEnabled(payload: LocalV2DagLambdaDispatchPayload, action: ActionLane) {
  if (process.env.CERTSCORE_EARLY_CONSENT_NAVIGATION_ENABLED !== "1" || payload.awsRegion !== "us-west-1" ||
      !payload.actionPreparation || !productionConsentGateEnforced(payload, action) ||
      rejectPreparationCanaryEnabled(payload)) return false;
  const config = action === "accept" ? payload.postAcceptObservation : payload.postRefusalObservation;
  return config?.rolloutMode === "all_eligible" && config.interactionAuthorization.kind === "scan_target_resolution";
}

function productionConsentGateShadowEnabled(payload: LocalV2DagLambdaDispatchPayload, action: "accept" | "reject") {
  if (payload.targetEnvironment !== "production" ||
      isLoopbackPostRefusalTarget(payload.targetUrl) ||
      classifyV2DagLambdaResultDisposition(payload).kind !== "persisted_scan") return false;
  const observation = action === "accept" ? payload.postAcceptObservation : payload.postRefusalObservation;
  const authorization = observation?.interactionAuthorization;
  return observation?.enabled === true && observation.rolloutMode === "all_eligible" &&
    process.env[action === "accept" ? "CERTSCORE_ACCEPT_GATE_PRODUCTION_SHADOW" : "CERTSCORE_REJECT_GATE_PRODUCTION_SHADOW"] === "1" &&
    (authorization?.kind === "scan_target" || authorization?.kind === "scan_target_resolution") &&
    authorization.scanId === payload.scanId;
}

export function isPostAcceptWorkerEnabled(
  payload: Pick<LocalV2DagLambdaDispatchPayload, "postAcceptObservation">,
  environment: NodeJS.ProcessEnv = process.env,
) {
  return payload.postAcceptObservation?.enabled === true &&
    environment[POST_ACCEPT_WORKER_FEATURE_FLAG] === "1";
}

export function isPostRefusalRejectWorkerEnabled(
  payload: Pick<LocalV2DagLambdaDispatchPayload, "postRefusalObservation">,
  environment: NodeJS.ProcessEnv = process.env,
) {
  return payload.postRefusalObservation?.enabled === true &&
    environment[POST_REFUSAL_REJECT_WORKER_FEATURE_FLAG] === "1";
}

function parseCoordinatorPlanSummary(value: unknown): LocalV2DagLambdaCoordinatorPlanSummary | undefined {
  const record = asRecord(value);
  if (record.artifactVersion !== "certscore.v2.lambda.coordinator-plan-summary.v1") {
    return undefined;
  }
  const actionRecipe = parseConsentActionRecipe(record.actionRecipe);
  return {
    ...(actionRecipe ? { actionRecipe } : {}),
    artifactVersion: "certscore.v2.lambda.coordinator-plan-summary.v1",
    generatedAt: compactString(record.generatedAt) ?? new Date(0).toISOString(),
    plannedScenarios: parseConsentFlowScenarioList(record.plannedScenarios),
    skippedScenarios: Array.isArray(record.skippedScenarios)
      ? record.skippedScenarios.flatMap((entry) => {
        const skipped = asRecord(entry);
        const scenario = parseConsentFlowScenario(skipped.scenario);
        const skipReason = compactString(skipped.skipReason);
        if (!scenario || !skipReason) {
          return [];
        }
        return [{
          reasonCodes: Array.isArray(skipped.reasonCodes)
            ? skipped.reasonCodes.flatMap((reason) => compactString(reason) ?? []).slice(0, 12)
            : [],
          scenario,
          skipReason: skipReason.slice(0, 80)
        }];
      }).slice(0, 12)
      : []
  };
}

function parseConsentActionRecipe(value: unknown): LocalV2DagLambdaConsentActionRecipe | undefined {
  const record = asRecord(value);
  if (record.artifactVersion !== "certscore.v2.consent-action-recipe.v1") {
    return undefined;
  }
  const normalizedUrl = compactString(record.normalizedUrl);
  if (!normalizedUrl) {
    return undefined;
  }
  const scenarios = Array.isArray(record.scenarios)
    ? record.scenarios.flatMap((entry) => {
      const scenario = asRecord(entry);
      const scenarioName = compactString(scenario.scenario);
      if (!scenarioName) {
        return [];
      }
      return [{
        ...(compactString(scenario.actionType) ? { actionType: compactString(scenario.actionType) ?? undefined } : {}),
        candidates: parseConsentActionRecipeCandidates(scenario.candidates),
        scenario: scenarioName.slice(0, 80),
        ...(compactString(scenario.targetUrl) ? { targetUrl: compactString(scenario.targetUrl) ?? undefined } : {})
      }];
    }).slice(0, 8)
    : [];
  return {
    artifactVersion: "certscore.v2.consent-action-recipe.v1",
    generatedAt: compactString(record.generatedAt) ?? new Date(0).toISOString(),
    normalizedUrl,
    scenarios
  };
}

function parseConsentActionRecipeCandidates(value: unknown): LocalV2DagLambdaConsentActionRecipe["scenarios"][number]["candidates"] {
  return Array.isArray(value)
    ? value.flatMap((entry) => {
      const candidate = asRecord(entry);
      const labelText = compactString(candidate.labelText);
      if (!labelText) {
        return [];
      }
      return [{
        ...(compactString(candidate.actionType) ? { actionType: compactString(candidate.actionType) ?? undefined } : {}),
        ...(typeof candidate.confidence === "number" ? { confidence: Math.max(0, Math.min(1, candidate.confidence)) } : {}),
        ...(compactString(candidate.frameKind) ? { frameKind: compactString(candidate.frameKind) ?? undefined } : {}),
        ...(compactString(candidate.frameUrl) ? { frameUrl: compactString(candidate.frameUrl) ?? undefined } : {}),
        labelText: labelText.slice(0, 160),
        ...(compactString(candidate.selectorSummary) ? { selectorSummary: compactString(candidate.selectorSummary) ?? undefined } : {}),
        ...(typeof candidate.visible === "boolean" ? { visible: candidate.visible } : {})
      }];
    }).slice(0, 24)
    : [];
}

function parseConsentFlowScenarioList(value: unknown): ConsentFlowScenario[] {
  return Array.isArray(value)
    ? value.flatMap((entry) => parseConsentFlowScenario(entry) ?? [])
    : [];
}

function parseConsentFlowScenario(value: unknown): ConsentFlowScenario | undefined {
  return typeof value === "string" && [
    "baseline_pre_consent",
    "gpc_enabled",
    "reject_all_flow",
    "accept_all_flow",
    "privacy_opt_out_flow",
    "form_collection_probe",
    "accessibility_probe"
  ].includes(value)
    ? value as ConsentFlowScenario
    : undefined;
}

export function buildLocalV2DagLambdaArtifactRoot(input: {
  artifactBaseDir?: string;
  scanId: string;
  workspaceRoot: string;
}) {
  const baseDir = input.artifactBaseDir ?? process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_DIR ?? "/tmp/certscore-v2-dag-lambda";
  return path.resolve(input.workspaceRoot, baseDir, input.scanId);
}

function sanitizedLaneUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return null;
    url.username = "";
    url.password = "";
    url.hash = "";
    url.search = "";
    return url.toString().slice(0, 500);
  } catch {
    return null;
  }
}

export function buildLocalV2DagLambdaLaneRun(input: {
  bundle: CanonicalEvidenceBundle;
  physicalInvocationId?: string;
  region: string;
  workerLane?: LocalV2DagLambdaWorkerLane;
}): ScanLaneRun | null {
  const laneId = input.workerLane === "consent_proof" ||
      input.workerLane === "runtime_evidence" ||
      input.workerLane === "policy_evidence" ||
      input.workerLane === "gpc_observation"
    ? input.workerLane
    : null;
  if (!laneId) return null;

  const phaseName = laneId === "policy_evidence"
    ? "policySurfaceScanner" as const
    : "preConsentRuntimeScanner" as const;
  const moduleRun = input.bundle.modulesRun.find((run) => run.moduleName === phaseName);
  if (!moduleRun) return null;

  const siteFacingNavigation = moduleRun.siteFacingNavigation;
  const mainDocumentRequestIds = new Set(input.bundle.networkEvents
    .filter((event) => event.isMainFrame === true && event.resourceType === "document")
    .flatMap((event) => event.requestId ? [event.requestId] : []));
  const topLevelResponses = [...input.bundle.networkResponseEvents]
    .filter((event) => Boolean(event.requestId && mainDocumentRequestIds.has(event.requestId)))
    .sort((left, right) => left.timestampMs - right.timestampMs);
  const firstTopLevelResponse = topLevelResponses[0];
  const firstNavigationResponse = moduleRun.recoveryDiagnostics?.attempts?.find((attempt) =>
    attempt.httpStatus !== undefined
  );
  const retainedDocumentUrl = [...input.bundle.domSnapshots]
    .reverse()
    .map((snapshot) => sanitizedLaneUrl(snapshot.url))
    .find((url): url is string => url !== null);
  const bundleStartedAtMs = Date.parse(input.bundle.startedAt);
  const derivedFirstResponseAt = firstTopLevelResponse && Number.isFinite(bundleStartedAtMs)
    ? new Date(bundleStartedAtMs + firstTopLevelResponse.timestampMs).toISOString()
    : null;
  const firstResponseAt = siteFacingNavigation?.firstResponseAt ?? derivedFirstResponseAt;
  const firstResponseOffsetMs = siteFacingNavigation?.firstResponseOffsetMs ??
    (firstTopLevelResponse ? Math.max(0, Math.round(firstTopLevelResponse.timestampMs)) : null);
  const firstHttpStatus = siteFacingNavigation?.firstHttpStatus ??
    firstTopLevelResponse?.status ??
    firstNavigationResponse?.httpStatus ??
    null;
  const firstEffectiveUrl = sanitizedLaneUrl(
    siteFacingNavigation?.firstEffectiveUrl ??
      firstTopLevelResponse?.responseUrl ??
      retainedDocumentUrl,
  );
  const navigationCount = siteFacingNavigation?.navigationCount ??
    moduleRun.recoveryDiagnostics?.attempts?.length ??
    (firstTopLevelResponse ? 1 : 0);
  const navigationAttempts = (moduleRun.recoveryDiagnostics?.attempts ?? []).map((attempt, index) => ({
    sequence: index + 1,
    mode: attempt.mode,
    outcome: attempt.outcome,
    httpStatus: attempt.httpStatus ?? null,
    durationMs: attempt.durationMs,
    effectiveUrl: sanitizedLaneUrl(attempt.url),
    ...(attempt.failureCode ? { failureCode: attempt.failureCode } : {}),
    ...(attempt.guardDecision ? { guardDecision: attempt.guardDecision } : {}),
  }));
  const noGoReason = input.bundle.scanNoGoAssessment?.reasonCodes[0] ?? null;
  // Background security traffic is not itself a blocked page. Only this visit's
  // explicit, corroborated usable-document evidence can resolve that narrow
  // diagnostic. Preserve the original no-go observation and challenge signals.
  const noGo = input.bundle.scanNoGoAssessment;
  const signals = noGo?.supportingSignals;
  const incidentalChallengeTraffic = laneId !== "policy_evidence" &&
    moduleRun.status !== "failed" && moduleRun.status !== "not_testable" &&
    noGo?.decision === "continue_with_diagnostics" &&
    noGo.reasonCodes.includes("potential_security_challenge") &&
    noGo.reasonCodes.every(reason => ["potential_security_challenge", "scan_no_go_corroborated"].includes(reason)) &&
    input.bundle.scanEvidenceLaneAssessment?.outcome === "usable" &&
    (input.bundle.runtimeCoverage?.coverageStatus === "usable" || input.bundle.runtimeCoverage?.coverageStatus === "limited_partial") &&
    signals?.securityChallengeRequestObserved === true &&
    signals.blockingFrameChallengeObserved === false && signals.documentStatusBlocked === false &&
    signals.expectedOriginReached === true && signals.successfulSettledMainDocument === true &&
    typeof signals.mainDocumentStatus === "number" &&
    signals.mainDocumentStatus >= 200 && signals.mainDocumentStatus < 300 &&
    signals.substantiveCapturedPageTextObserved === true && signals.substantiveRetainedDomVolumeObserved === true &&
    signals.visualHardNoGoPageState === false && signals.visualNoGo === false &&
    (!siteFacingNavigation || !siteFacingNavigation.challengeDetected &&
      (siteFacingNavigation.terminalAccess === undefined || siteFacingNavigation.terminalAccess === "representative_page") &&
      (siteFacingNavigation.terminalHttpStatus == null || siteFacingNavigation.terminalHttpStatus >= 200 && siteFacingNavigation.terminalHttpStatus < 300));
  const challengeDetected = siteFacingNavigation?.terminalAccess === "bot_challenge" || !incidentalChallengeTraffic && (siteFacingNavigation?.challengeDetected ?? Boolean(
    input.bundle.scanNoGoAssessment?.supportingSignals.challengeSignalsDetected ||
    noGoReason === "captcha_or_challenge" ||
    noGoReason === "potential_security_challenge"
  ));
  const challengeType = siteFacingNavigation?.challengeType ?? (challengeDetected ? noGoReason : null);
  const executionOutcome: ScanLaneRun["executionOutcome"] = moduleRun.status === "completed"
    ? "success"
    : moduleRun.status === "failed" || moduleRun.status === "not_testable"
      ? "failed"
      : "degraded";
  // First-response diagnostics may describe an earlier failed apex visit. Use
  // a later response only when this worker retained the matching final page;
  // subresources, frames, stale responses and another lane cannot supply it.
  const lastSnapshot = [...input.bundle.domSnapshots].sort((a, b) => b.capturedAtMs - a.capturedAtMs)[0];
  const terminalResponse = topLevelResponses.filter(response =>
    lastSnapshot && response.timestampMs <= lastSnapshot.capturedAtMs).at(-1);
  const requestDocumentUrl = (value: string | undefined) => {
    try { const url = new URL(value ?? ""); url.hash = ""; return url.toString(); } catch { return null; }
  };
  const terminalDocumentStatus = terminalResponse && lastSnapshot &&
    requestDocumentUrl(terminalResponse.responseUrl ?? terminalResponse.url) === requestDocumentUrl(lastSnapshot.url) &&
    hasRepresentativeRuntimeEvidence(input.bundle) ? terminalResponse.status : undefined;
  const observedTerminalStatus = terminalResponse ? terminalDocumentStatus ?? null : firstHttpStatus;
  const usesBoundRuntimeCapture = laneId === "runtime_evidence" && lastSnapshot?.runtimeDocumentCapture;
  const accessStatus = usesBoundRuntimeCapture ? boundRuntimeDocumentStatus(lastSnapshot) :
    laneId === "policy_evidence" ? siteFacingNavigation?.terminalHttpStatus :
    siteFacingNavigation?.terminalHttpStatus ?? observedTerminalStatus;
  const accessOutcome: ScanLaneRun["accessOutcome"] = challengeDetected
    ? "bot_challenge"
    : siteFacingNavigation?.terminalAccess === "access_denied" || noGoReason === "access_denied_or_forbidden_page" ||
        noGoReason === "authentication_required" ||
        noGoReason === "rate_limited_429" ||
        accessStatus === 401 || accessStatus === 403 || accessStatus === 429 || accessStatus === 451
      ? "access_denied"
      : noGoReason === "blank_or_unusable_page" || noGoReason === "loading_or_stalled"
        ? "blank_or_unusable"
        : noGoReason === "navigation_transport_failure" || (executionOutcome === "failed" && firstHttpStatus === null)
          ? "navigation_failed"
          : laneId === "policy_evidence"
            ? input.bundle.scanNoGoAssessment?.decision === "no_go" ? "unknown" : siteFacingNavigation?.terminalAccess ?? "unknown"
          : input.bundle.scanNoGoAssessment?.decision !== "no_go" && accessStatus != null && accessStatus >= 200 && accessStatus < 300 &&
              (!usesBoundRuntimeCapture || hasRepresentativeRuntimeEvidence(input.bundle))
            ? "representative_page"
            : "unknown";
  const completedAt = moduleRun.completedAt ?? null;
  const durationMs = moduleRun.durationMs ?? (
    completedAt && Number.isFinite(Date.parse(completedAt)) && Number.isFinite(Date.parse(moduleRun.startedAt))
      ? Math.max(0, Date.parse(completedAt) - Date.parse(moduleRun.startedAt))
      : 0
  );
  const fallbackInvocationId = `local_${createHash("sha256")
    .update(`${input.bundle.scanId}:${laneId}:${moduleRun.startedAt}`)
    .digest("hex")
    .slice(0, 32)}`;

  return {
    laneId,
    physicalInvocationId: (input.physicalInvocationId?.trim() || fallbackInvocationId).slice(0, 160),
    region: input.region.slice(0, 80),
    phaseName,
    startedAt: moduleRun.startedAt,
    firstResponseAt,
    firstResponseOffsetMs,
    firstHttpStatus,
    firstEffectiveUrl,
    navigationCount,
    navigationAttempts,
    ...(moduleRun.recoveryDiagnostics?.securityChallenge
      ? { securityChallengeRecovery: moduleRun.recoveryDiagnostics.securityChallenge }
      : {}),
    challengeDetected,
    challengeType,
    executionOutcome,
    accessOutcome,
    completedAt,
    durationMs,
  };
}

export async function runLocalV2DagLambdaArtifactChain(
  payload: LocalV2DagLambdaDispatchPayload,
  options: {
    localGpcAdaptiveParticipant?: RunScanInput["localGpcAdaptiveParticipant"];
    localPolicyNanoAssistProvider?: RunScanInput["localPolicyNanoAssistProvider"];
    allowedConsentFlowScenarios?: ConsentFlowScenario[];
    artifactSignal?: AbortSignal;
    allowRuntimeEvidenceFinalizationAfterAbort?: boolean;
    artifactRoot: string;
    borrowedConsentBrowser?: InlineConsentBrowser;
    externalBaselinePlanning?: "enrich" | "reuse_only";
    forceAllowedScenarioPlanning?: boolean;
    onScanCoreComplete?: () => void;
    onConsentEvidenceReady?: (receipt: LocalConsentEvidenceReady) => void;
    onPolicySurfaceComplete?: NonNullable<RunScanInput["onPolicySurfaceComplete"]>;
    onRuntimePreviewComplete?: RunScanInput["onPreConsentRuntimePreview"];
    readBrowserPolicyLinks?: RunScanInput["readBrowserPolicyLinks"];
    physicalInvocationId?: string;
    phaseLabelPrefix?: string;
    preConsentScreenshotMode?: "always" | "selective" | "never";
    policySurfaceDeadlineAtMs?: number;
    preConsentModuleDeadlineMs?: number;
    preConsentVisualFallbackDeadlineMs?: number;
    preConsentVisualFallbackDeadlineAtMs?: number;
    s3Client?: S3PutClient;
    signal?: AbortSignal;
    workspaceRoot?: string;
  }
): Promise<{
  artifactMetadata: LocalV2DagLambdaArtifactMetadata;
  artifactPointers: LocalV2DagLambdaArtifactPointers;
  phaseTimings: LocalV2DagLambdaPhaseTiming[];
  shards?: LocalV2DagLambdaShardResult[];
}> {
  if (options.localPolicyNanoAssistProvider && (payload.targetEnvironment !== "local" ||
      (!isLoopbackPostRefusalTarget(payload.targetUrl) && !isLocalKlaroScanTarget(payload.targetUrl)))) {
    throw new Error("A local policy-assist fixture requires an authorized local simulator target.");
  }
  const workspaceRoot = options.workspaceRoot ?? process.cwd();
  const artifactRoot = path.resolve(workspaceRoot, options.artifactRoot);
  const phaseTimings: LocalV2DagLambdaPhaseTiming[] = [];
  const scanTuning = buildLocalV2DagLambdaScanTuning();
  await mkdir(artifactRoot, { recursive: true });
  const screenshotSafetyReviewCoordinator = createHomepageScreenshotSafetyReviewCoordinator({
    artifactRoot,
    signal: options.artifactSignal ?? options.signal,
  });
  const egressPreflightPromise = timeLambdaPhase(
    phaseTimings,
    "egress_preflight",
    () => writeEgressPreflightArtifact(artifactRoot, { allowBrowserFallback: false }),
  );
  const scanBundlePromise = runLocalV2DagLambdaScanBundle(payload, {
    localGpcAdaptiveParticipant: options.localGpcAdaptiveParticipant,
    localPolicyNanoAssistProvider: options.localPolicyNanoAssistProvider,
    allowRuntimeEvidenceFinalizationAfterAbort: options.allowRuntimeEvidenceFinalizationAfterAbort,
    artifactRoot,
    borrowedConsentBrowser: options.borrowedConsentBrowser,
    phaseLabelPrefix: options.phaseLabelPrefix,
    phaseTimings,
    preConsentScreenshotMode: options.preConsentScreenshotMode ?? scanTuning.preConsentScreenshotMode,
    preConsentModuleDeadlineMs: options.preConsentModuleDeadlineMs,
    preConsentVisualFallbackDeadlineMs: options.preConsentVisualFallbackDeadlineMs,
    preConsentVisualFallbackDeadlineAtMs: options.preConsentVisualFallbackDeadlineAtMs,
    onScanCoreComplete: options.onScanCoreComplete,
    onPolicySurfaceComplete: options.onPolicySurfaceComplete,
    onRuntimePreviewComplete: options.onRuntimePreviewComplete,
    readBrowserPolicyLinks: options.readBrowserPolicyLinks,
    physicalInvocationId: options.physicalInvocationId,
    scanTuning,
    screenshotSafetyReviewCoordinator,
    signal: options.signal,
    policySurfaceDeadlineAtMs: options.policySurfaceDeadlineAtMs,
  });
  const [egressAvailable, bundle] = await Promise.all([egressPreflightPromise, scanBundlePromise]);
  if (!egressAvailable) {
    const browserFallbackAvailable = await timeLambdaPhase(
      phaseTimings,
      "egress_preflight_browser_fallback",
      () => writeEgressPreflightArtifact(artifactRoot, { allowBrowserFallback: true, skipLightweightProbe: true }),
    );
    if (!browserFallbackAvailable && regionalEgressRequired(process.env)) {
      throw new Error("Required regional scanner egress preflight did not verify the configured proxy and expected public region.");
    }
  }

  const borrowed = options.borrowedConsentBrowser;
  if (borrowed) {
    for (const observation of bundle.consentUiObservations) {
      notifyObservedActionLanes(borrowed, payload, observation, options.signal);
    }
  }
  const artifacts = await writeAndUploadLocalV2DagLambdaArtifacts({
    artifactRoot,
    bundle,
    payload,
    phaseTimings,
    s3Client: options.s3Client,
    scanTuning,
    screenshotSafetyReviewCoordinator,
    onConsentEvidenceReady: options.onConsentEvidenceReady,
    signal: options.artifactSignal ?? options.signal
  });
  return artifacts;
}

export function localGpcComparisonMinDurationMs(payload: Pick<LocalV2DagLambdaDispatchPayload, "targetEnvironment" | "workerLane" | "debugOverrides" | "resourceInventoryCrawl">): 5000 | 15000 | undefined {
  if (localGpcAdaptiveEnabled(payload)) return 15000;
  return payload.targetEnvironment === "local" && !payload.resourceInventoryCrawl &&
    (payload.workerLane === "runtime_evidence" || payload.workerLane === "gpc_observation") &&
    (payload.debugOverrides?.gpcComparisonMinDurationMs === 5000 || payload.debugOverrides?.gpcComparisonMinDurationMs === 15000) ? payload.debugOverrides.gpcComparisonMinDurationMs : undefined;
}

export function localGpcAdaptiveEnabled(payload: Pick<LocalV2DagLambdaDispatchPayload, "targetEnvironment" | "workerLane" | "debugOverrides" | "resourceInventoryCrawl">) {
  return payload.targetEnvironment === "local" && !payload.resourceInventoryCrawl &&
    (payload.workerLane === "runtime_evidence" || payload.workerLane === "gpc_observation") && payload.debugOverrides?.gpcComparisonAdaptive === true;
}

async function runLocalV2DagLambdaScanBundle(
  payload: LocalV2DagLambdaDispatchPayload,
  options: {
    localGpcAdaptiveParticipant?: RunScanInput["localGpcAdaptiveParticipant"];
    localPolicyNanoAssistProvider?: RunScanInput["localPolicyNanoAssistProvider"];
    allowRuntimeEvidenceFinalizationAfterAbort?: boolean;
    artifactRoot: string;
    borrowedConsentBrowser?: InlineConsentBrowser;
    onScanCoreComplete?: () => void;
    onPolicySurfaceComplete?: NonNullable<RunScanInput["onPolicySurfaceComplete"]>;
    onRuntimePreviewComplete?: RunScanInput["onPreConsentRuntimePreview"];
    readBrowserPolicyLinks?: RunScanInput["readBrowserPolicyLinks"];
    physicalInvocationId?: string;
    phaseLabelPrefix?: string;
    phaseTimings: LocalV2DagLambdaPhaseTiming[];
    preConsentScreenshotMode?: "always" | "selective" | "never";
    policySurfaceDeadlineAtMs?: number;
    preConsentModuleDeadlineMs?: number;
    preConsentVisualFallbackDeadlineMs?: number;
    preConsentVisualFallbackDeadlineAtMs?: number;
    scanTuning: ReturnType<typeof buildLocalV2DagLambdaScanTuning>;
    screenshotSafetyReviewCoordinator: HomepageScreenshotSafetyReviewCoordinator;
    signal?: AbortSignal;
  }
) {
  return timeLambdaPhase(options.phaseTimings, phaseLabel(options.phaseLabelPrefix, "scan"), async () => {
    const resourceSampler = startRuntimeResourceSampler();
    const evidenceLane: NonNullable<RunScanInput["evidenceLane"]> =
      payload.workerLane === "consent_proof"
        ? "consent_proof"
        : payload.workerLane === "runtime_evidence"
          ? "runtime_evidence"
          : payload.workerLane === "gpc_observation"
            ? "gpc_observation"
          : payload.workerLane === "policy_evidence"
            ? "policy_evidence"
            : "combined";
    try {
      const { runScan } = await import("@certscore/scan-core");
      if (localGpcAdaptiveEnabled(payload) && !options.localGpcAdaptiveParticipant) throw new Error("Adaptive local comparison requires the paired simulator.");
      const inline = options.borrowedConsentBrowser;
      const borrowedConsentBrowser = await inline?.browser;
      options.signal?.throwIfAborted();
      const bundle = await runScan({
        scanId: payload.scanId,
        borrowedConsentBrowser,
        openBorrowedConsentContext: inline?.openPassiveContext,
        onFirstLayerObservation: inline
          ? observation => notifyObservedActionLanes(inline, payload, observation, options.signal)
          : undefined,
        localPolicyNanoAssistProvider: options.localPolicyNanoAssistProvider,
        resourceInventoryCrawl: payload.resourceInventoryCrawl,
        resourceInventoryDiscovery: payload.resourceInventoryDiscovery,
        runtimeGraph: payload.runtimeGraph,
        allowRuntimeEvidenceFinalizationAfterAbort: options.allowRuntimeEvidenceFinalizationAfterAbort,
        browserReuseMode: "per_module",
        evidenceLane,
        retainGpcObservation: evidenceLane === "gpc_observation",
        gpcComparisonMinDurationMs: localGpcComparisonMinDurationMs(payload),
        localGpcAdaptiveParticipant: localGpcAdaptiveEnabled(payload) ? options.localGpcAdaptiveParticipant : undefined,
        outDir: options.artifactRoot,
        onPreConsentScreenshotCaptured: options.screenshotSafetyReviewCoordinator.schedule,
        formSnapshotReviewer: createFormSnapshotSafetyClassifier(),
        onPolicySurfaceComplete: options.onPolicySurfaceComplete,
        onPreConsentRuntimePreview: options.onRuntimePreviewComplete,
        policyOutputGraceMs: 1_000,
        policyPlanningDeadlineMs: 1_500,
        policySurfaceDeadlineAtMs: options.policySurfaceDeadlineAtMs,
        policySurfaceSeeds: payload.policySurfaceSeeds,
        readBrowserPolicyLinks: options.readBrowserPolicyLinks,
        postConsentFlowsEnabled: false,
        preConsentModuleDeadlineMs: options.preConsentModuleDeadlineMs,
        localRuntimeViewportEnabled: payload.targetEnvironment === "local" && !isAwsLambdaRuntime() && evidenceLane === "runtime_evidence",
        preConsentScreenshotMode: evidenceLane === "gpc_observation" ||
          evidenceLane === "policy_evidence"
          ? "never"
          : options.preConsentScreenshotMode,
        preConsentScreenshotTimeoutMs: options.scanTuning.preConsentScreenshotTimeoutMs,
        lateConsentGateMs: payload.targetEnvironment === "local"
          ? payload.debugOverrides?.lateConsentGateMs
          : undefined,
        preConsentVisualFallbackDeadlineMs:
          options.preConsentVisualFallbackDeadlineMs ?? options.scanTuning.preConsentVisualFallbackDeadlineMs,
        preConsentVisualFallbackDeadlineAtMs: options.preConsentVisualFallbackDeadlineAtMs,
        profile: payload.profile,
        region: payload.awsRegion,
        scenarioPlanningMode: "planned_parallel",
        scenarioResourceMode: effectiveScenarioResourceMode(payload, options.scanTuning),
        scannerBuildProvenance: buildCanonicalBundleScannerBuildProvenance(),
        signal: options.signal,
        url: payload.targetUrl
      });
      options.onScanCoreComplete?.();
      const laneRun = buildLocalV2DagLambdaLaneRun({
        bundle,
        physicalInvocationId: options.physicalInvocationId,
        region: payload.awsRegion,
        workerLane: payload.workerLane,
      });
      return laneRun
        ? canonicalEvidenceBundleSchema.parse({
            ...bundle,
            scanLaneRuns: [...bundle.scanLaneRuns, laneRun],
          })
        : bundle;
    } finally {
      const telemetry = await resourceSampler.stop();
      await writeJson(path.join(options.artifactRoot, "V2RuntimeResourceTelemetry.json"), {
        artifactVersion: "certscore.v2_runtime_resource_telemetry.1",
        artifactOnly: true,
        browserIsolation: "per_module_context_isolation",
        generatedAt: new Date().toISOString(),
        maxConcurrentBrowserProcesses: 2,
        policyRenderedFallbackConcurrency: 1,
        productionFindingIntegration: false,
        ...telemetry,
      });
    }
  });
}

export type LocalConsentEvidenceReady = {
  scanId: string;
  targetUrl: string;
  parentDispatchSha256: string;
  bundle: { uri: string; sha256: string; sizeBytes: number };
  geometry: LocalV2DagLambdaAuxiliaryArtifact;
};

function isLocalConsentHandoffPayload(payload: LocalV2DagLambdaDispatchPayload) {
  return payload.targetEnvironment === "local" && payload.workerLane === "consent_proof" &&
    payload.orchestrationMode === "worker" && payload.resultPurpose === "synthetic_verification" &&
    payload.artifactOnly && !payload.productionFindingIntegration &&
    isLoopbackPostRefusalTarget(payload.targetUrl) &&
    typeof payload.parentDispatchSha256 === "string" && /^[a-f0-9]{64}$/.test(payload.parentDispatchSha256);
}

function isCloudConsentHandoffPayload(payload: LocalV2DagLambdaDispatchPayload) {
  return payload.targetEnvironment === "production" && payload.workerLane === "consent_proof" &&
    payload.orchestrationMode === "worker" &&
    (productionConsentGateEnforced(payload,"reject") || productionConsentGateEnforced(payload,"accept")) &&
    !isLoopbackPostRefusalTarget(payload.targetUrl) &&
    typeof payload.parentDispatchSha256 === "string" && /^[a-f0-9]{64}$/.test(payload.parentDispatchSha256);
}

type WorkerDiscoveredClickManifest = {
  parentDispatchSha256: string;
  accept?: VerifiedWorkerDiscoveredClick;
  reject?: VerifiedWorkerDiscoveredClick;
};

export async function writeAndUploadLocalV2DagLambdaArtifacts(input: {
  workerDiscoveredClicks?: WorkerDiscoveredClickManifest;
  consentGateShadow?: ProductionConsentGateShadowFields;
  conditionalOptOutDecision?: ConditionalOptOutDecision;
  executedSaleSharingOptOut?: SaleSharingOptOutDispatch;
  artifactRoot: string;
  bundle: CanonicalEvidenceBundle;
  joinedPostAcceptArtifact?: Pick<LocalV2DagLambdaShardResult, "artifactMetadata" | "artifactPointers">;
  joinedPostRefusalArtifact?: Pick<LocalV2DagLambdaShardResult, "artifactMetadata" | "artifactPointers">;
  laneTimingSummary?: LocalV2DagLambdaLaneTimingSummary;
  payload: LocalV2DagLambdaDispatchPayload;
  phaseTimings: LocalV2DagLambdaPhaseTiming[];
  s3Client?: S3PutClient;
  onLocalConsentEvidenceReady?: (receipt: LocalConsentEvidenceReady) => void;
  onConsentEvidenceReady?: (receipt: LocalConsentEvidenceReady) => void;
  scanTuning: ReturnType<typeof buildLocalV2DagLambdaScanTuning>;
  screenshotSafetyReviewCoordinator?: HomepageScreenshotSafetyReviewCoordinator;
  signal?: AbortSignal;
}): Promise<{
  artifactMetadata: LocalV2DagLambdaArtifactMetadata;
  consentGeometry?: LocalV2DagLambdaAuxiliaryArtifact;
  artifactPointers: LocalV2DagLambdaArtifactPointers;
  phaseTimings: LocalV2DagLambdaPhaseTiming[];
}> {
  const { artifactRoot, payload, phaseTimings, scanTuning, onLocalConsentEvidenceReady } = input;
  if (onLocalConsentEvidenceReady && (!input.s3Client || !isLocalConsentHandoffPayload(payload))) {
    throw new Error("Early consent evidence handoff requires an injected store and a loopback synthetic consent worker.");
  }
  if (input.onConsentEvidenceReady && !isCloudConsentHandoffPayload(payload)) {
    throw new Error("Cloud consent handoff requires the production-enforced consent worker.");
  }
  const publishConsentEvidence = input.onConsentEvidenceReady ?? onLocalConsentEvidenceReady;
  const screenshotSafetyReviewCoordinator = input.screenshotSafetyReviewCoordinator ??
    createHomepageScreenshotSafetyReviewCoordinator({ artifactRoot, signal: input.signal });
  const bundle = await timeLambdaPhase(
    phaseTimings,
    "screenshot_safety_gate",
    () => applyHomepageScreenshotSafetyGate({
      artifactRoot,
      bundle: input.bundle,
      reviewCoordinator: screenshotSafetyReviewCoordinator,
      signal: input.signal,
    }),
  );
  const scanArtifactPath = path.join(artifactRoot, "CanonicalEvidenceBundle.json");
  // Store all logical evidence. Oversized JSON uses the versioned lossless
  // representation; receipts always bind these exact stored bytes.
  await timeLambdaPhase(phaseTimings, "scan_artifact_write", () => writeCompactJson(scanArtifactPath, bundle));

  const manifestPath = path.join(artifactRoot, "LocalV2DagLambdaManifest.json");
  const corePointers = artifactPointersFromS3Keys({
    bucket: requireArtifactBucket(),
    keyPrefix: artifactKeyPrefix(payload),
    manifestFileName: "LocalV2DagLambdaManifest.json",
    scanArtifactFileName: "CanonicalEvidenceBundle.json"
  });
  const joinedPostRefusalPacketUri = input.joinedPostRefusalArtifact?.artifactPointers?.postRefusalPacketUri;
  const joinedPostRefusalPacketMetadata = input.joinedPostRefusalArtifact?.artifactMetadata?.postRefusalPacketUri;
  const joinedPostAcceptPacketUri = input.joinedPostAcceptArtifact?.artifactPointers?.postAcceptPacketUri;
  const joinedPostAcceptPacketMetadata = input.joinedPostAcceptArtifact?.artifactMetadata?.postAcceptPacketUri;
  const pointers: LocalV2DagLambdaArtifactPointers = {
    ...corePointers,
    ...(joinedPostAcceptPacketUri ? { postAcceptPacketUri: joinedPostAcceptPacketUri } : {}),
    ...(joinedPostRefusalPacketUri ? { postRefusalPacketUri: joinedPostRefusalPacketUri } : {}),
  };
  const geometryFile = publishConsentEvidence
    ? await stat(path.join(artifactRoot, CONSENT_GEOMETRY_FILE)).catch(() => undefined)
    : undefined;
  const overlapGeometry = geometryFile?.isFile() && geometryFile.size > 0 && geometryFile.size <= MAX_CONSENT_GEOMETRY_BYTES;
  const evidenceStore = input.s3Client ?? (overlapGeometry ? localV2DagLambdaS3Client(payload.awsRegion) : undefined);
  const bundleUpload = timeLambdaPhase(phaseTimings, "scan_artifact_upload", () => uploadArtifactFiles({
    fields: ["scanArtifactUri"],
    manifestPath,
    payload,
    pointers,
    scanArtifactPath,
    s3Client: evidenceStore,
    ...(overlapGeometry && !input.s3Client ? {maxAttempts: LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS} : {}),
    signal: input.signal,
  }));
  const auxiliaryInput = { artifactRoot, bundle, payload, s3Client: evidenceStore, signal: input.signal,
    ...(overlapGeometry && !input.s3Client ? {maxAttempts: LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS} : {}),
  };
  // The bounded geometry file can overlap the bundle in the localhost handoff.
  // Screenshots and other auxiliary objects still wait for the bundle.
  const geometryUpload = overlapGeometry
    ? timeLambdaPhase(phaseTimings, "consent_geometry_upload", () =>
      uploadAuxiliaryArtifactFiles({ ...auxiliaryInput, consentGeometry: "only" }))
    : Promise.resolve([]);
  const remainingUploads = bundleUpload.then(() => timeLambdaPhase(phaseTimings, "auxiliary_upload", () =>
    uploadAuxiliaryArtifactFiles({
      ...auxiliaryInput, ...(overlapGeometry ? { consentGeometry: "exclude" as const } : {}),
    })));
  const readiness = Promise.all([bundleUpload, geometryUpload]).then(([bundleMetadata, geometryArtifacts]) => {
    const bundleReceipt = bundleMetadata.scanArtifactUri;
    const geometry = readConsentGeometryDescriptor(geometryArtifacts[0]);
    if (publishConsentEvidence && bundleReceipt && geometry && !input.signal?.aborted) {
      publishConsentEvidence({
        scanId: payload.scanId,
        targetUrl: payload.targetUrl,
        parentDispatchSha256: payload.parentDispatchSha256!,
        bundle: { uri: corePointers.scanArtifactUri!, ...bundleReceipt },
        geometry,
      });
    }
    return { bundleMetadata, geometryArtifacts };
  });
  const [{ bundleMetadata: scanArtifactMetadata, geometryArtifacts }, remainingArtifacts] =
    await Promise.all([readiness, remainingUploads]);
  const auxiliaryArtifacts = [...geometryArtifacts, ...remainingArtifacts].sort((left, right) =>
    left.fileName < right.fileName ? -1 : left.fileName > right.fileName ? 1 : 0);
  await timeLambdaPhase(phaseTimings, "manifest_write", () => writeManifest({ conditionalOptOutDecision: input.conditionalOptOutDecision,executedSaleSharingOptOut:input.executedSaleSharingOptOut,
    artifactRoot,
    auxiliaryArtifacts,
    bundle,
    ...(joinedPostRefusalPacketMetadata || joinedPostAcceptPacketMetadata ? {
      artifactMetadata: {
        ...(joinedPostAcceptPacketMetadata
          ? { postAcceptPacketUri: joinedPostAcceptPacketMetadata }
          : {}),
        ...(joinedPostRefusalPacketMetadata
          ? { postRefusalPacketUri: joinedPostRefusalPacketMetadata }
          : {}),
      },
    } : {}),
    ...(input.laneTimingSummary ? { laneTimingSummary: input.laneTimingSummary } : {}),
    ...(screenshotSafetyReviewCoordinator.diagnostics().reviews.length ? {
      screenshotSafetyReview: screenshotSafetyReviewCoordinator.diagnostics(),
    } : {}),
    consentGateShadow: input.consentGateShadow,
    workerDiscoveredClicks: input.workerDiscoveredClicks,
    payload,
    phaseTimings,
    pointers,
    scanTuning
  }));
  const manifestArtifactMetadata = await timeLambdaPhase(phaseTimings, "core_artifact_upload", () => uploadArtifactFiles({
    fields: ["manifestUri"],
    manifestPath,
    payload,
    pointers,
    scanArtifactPath,
    s3Client: input.s3Client,
    signal: input.signal
  }));
  return {
    artifactMetadata: {
      ...scanArtifactMetadata,
      ...manifestArtifactMetadata,
      ...(joinedPostRefusalPacketMetadata
        ? { postRefusalPacketUri: joinedPostRefusalPacketMetadata }
        : {}),
      ...(joinedPostAcceptPacketMetadata
        ? { postAcceptPacketUri: joinedPostAcceptPacketMetadata }
        : {}),
    },
    artifactPointers: pointers,
    ...(payload.workerLane === "consent_proof" ? {
      consentGeometry: auxiliaryArtifacts.find(file => file.fileName === CONSENT_GEOMETRY_FILE),
    } : {}),
    phaseTimings
  };
}

function phaseLabel(prefix: string | undefined, label: string) {
  return prefix ? `${prefix}_${label}` : label;
}

function writeJson(filePath: string, value: unknown) {
  return writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function writeCompactJson(filePath: string, value: unknown) {
  return writeFile(filePath, serializeCanonicalEvidenceBundle(value), "utf8");
}

export function serializeCanonicalEvidenceBundle(value: unknown) {
  if (value && typeof value === "object" && "runtimeCmsMetadataSnapshot" in value &&
      value.runtimeCmsMetadataSnapshot && Buffer.byteLength(JSON.stringify(value)) > CANONICAL_ARTIFACT_MAX_DECODED_BYTES) {
    // Optional CMS metadata must not push the original evidence past its existing logical byte cap.
    const { runtimeCmsMetadataSnapshot: _cms, ...otherEvidence } = value;
    return serializeCanonicalEvidenceArtifact(otherEvidence);
  }
  return serializeCanonicalEvidenceArtifact(value);
}

export type EgressProbeObservation = {
  asn?: string;
  country?: string;
  ip?: string;
  org?: string;
  region?: string;
  timezone?: string;
};

type EgressProbeAttempt = {
  completedAt: string;
  durationMs: number;
  error: string | null;
  mode: "lightweight_proxy" | "browser_fallback";
  observed: EgressProbeObservation | null;
  probeStatus: "available" | "failed" | "skipped";
  provider: string | null;
  regionVerificationSource?: "configured_exact_ip_binding" | "provider_observation" | "not_required";
  startedAt: string;
};

type EgressProbeAssessment = {
  error: string | null;
  ipMatches: boolean;
  probeStatus: "available" | "failed";
  regionMatches: boolean;
  regionVerificationSource: "configured_exact_ip_binding" | "provider_observation" | "not_required";
};

export async function writeEgressPreflightArtifact(
  artifactRoot: string,
  options: { allowBrowserFallback: boolean; skipLightweightProbe?: boolean },
): Promise<boolean> {
  const startedAt = Date.now();
  const egressLabel = firstTrimmedRuntimeEnv(process.env, [
    "SCAN_EGRESS_LABEL",
    "CERTSCORE_V2_DAG_LAMBDA_EGRESS_LABEL",
  ]);
  const proxyServer = firstTrimmedRuntimeEnv(process.env, [
    "CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER",
    "SCAN_PROXY_SERVER",
    "CERTSCORE_CHROMIUM_PROXY_SERVER",
  ]);
  const proxyEnabled = scanProxyEnabledEnv(process.env) && Boolean(proxyServer);
  const expectedEgressRegion = firstTrimmedRuntimeEnv(process.env, [
    "CERTSCORE_V2_DAG_LAMBDA_EXPECTED_EGRESS_REGION",
  ]);
  const expectedEgressPublicIpHash = firstTrimmedRuntimeEnv(process.env, [
    "CERTSCORE_V2_DAG_LAMBDA_EGRESS_PUBLIC_IP_HASH",
  ]);
  const requireRegionalEgress = regionalEgressRequired(process.env);
  const artifact = {
    artifactVersion: "certscore.v2.lambda-egress-preflight.v1",
    checkedAt: new Date().toISOString(),
    completedAt: null as string | null,
    durationMs: 0,
    egressLabel: egressLabel ? egressLabel.slice(0, 80) : null,
    expectedEgressRegion: expectedEgressRegion ? expectedEgressRegion.slice(0, 80) : null,
    expectedEgressPublicIpHash: expectedEgressPublicIpHash ? expectedEgressPublicIpHash.slice(0, 80) : null,
    proxyModeEnabled: proxyEnabled,
    probeStatus: "skipped" as "available" | "failed" | "skipped",
    provider: null as string | null,
    regionVerificationSource: "not_required" as EgressProbeAssessment["regionVerificationSource"],
    observed: null as EgressProbeObservation | null,
    startedAt: new Date(startedAt).toISOString(),
    error: null as null | string,
    attempts: options.skipLightweightProbe
      ? await readPriorEgressProbeAttempts(artifactRoot)
      : [] as EgressProbeAttempt[],
  };

  if (!proxyEnabled) {
    if (requireRegionalEgress) {
      artifact.probeStatus = "failed";
      artifact.error = "Required regional scanner proxy is not configured.";
    }
    const completedAt = Date.now();
    artifact.completedAt = new Date(completedAt).toISOString();
    artifact.durationMs = completedAt - startedAt;
    await writeJson(path.join(artifactRoot, "EgressPreflight.json"), artifact);
    return !requireRegionalEgress;
  }

  if (!options.skipLightweightProbe && proxyServer) {
    const attemptStartedAt = Date.now();
    try {
      const response = await fetchEgressProbeThroughProxy(
        proxyServer,
        LOCAL_V2_DAG_LAMBDA_EGRESS_LIGHTWEIGHT_TOTAL_TIMEOUT_MS,
      );
      const parsed = parseEgressProbeResponse(response.text);
      const assessment = assessEgressProbeObservation({
        expectedEgressPublicIpHash,
        expectedEgressRegion,
        httpStatus: response.status,
        observed: parsed,
        provider: "checkip.amazonaws.com",
      });
      artifact.provider = "checkip.amazonaws.com";
      artifact.probeStatus = assessment.probeStatus;
      artifact.observed = parsed;
      artifact.error = assessment.error;
      artifact.regionVerificationSource = assessment.regionVerificationSource;
    } catch (error) {
      artifact.probeStatus = "failed";
      artifact.error = error instanceof Error ? error.message.slice(0, 240) : "unknown_lightweight_egress_preflight_error";
    }
    artifact.attempts.push(egressProbeAttempt(artifact, "lightweight_proxy", attemptStartedAt, Date.now()));
    if (artifact.probeStatus === "available") {
      const completedAt = Date.now();
      artifact.completedAt = new Date(completedAt).toISOString();
      artifact.durationMs = completedAt - startedAt;
      await writeJson(path.join(artifactRoot, "EgressPreflight.json"), artifact);
      return true;
    }
  }

  if (!options.allowBrowserFallback) {
    const completedAt = Date.now();
    artifact.completedAt = new Date(completedAt).toISOString();
    artifact.durationMs = completedAt - startedAt;
    await writeJson(path.join(artifactRoot, "EgressPreflight.json"), artifact);
    return false;
  }

  let browser;
  const browserAttemptStartedAt = Date.now();
  try {
    const { chromium } = await import("playwright");
    browser = await chromium.launch(chromiumLaunchOptions({ headless: true }));
    const context = await browser.newContext(chromiumContextOptions());
    const page = await context.newPage();
    const fallbackUrl = firstTrimmedRuntimeEnv(process.env, [
      "CERTSCORE_V2_DAG_LAMBDA_EGRESS_REFLECTOR_URL",
    ]) ?? LOCAL_V2_DAG_LAMBDA_DEFAULT_EGRESS_FALLBACK_URL;
    const response = await page.goto(fallbackUrl, {
      timeout: 7_500,
      waitUntil: "domcontentloaded"
    });
    const text = (await page.locator("body").textContent({ timeout: 2_000 })) ?? "";
    const parsed = parseEgressProbeResponse(text);
    const assessment = assessEgressProbeObservation({
      expectedEgressPublicIpHash,
      expectedEgressRegion,
      httpStatus: response?.status() ?? 0,
      observed: parsed,
      provider: "certscore.ai",
    });
    artifact.provider = "certscore.ai";
    artifact.probeStatus = assessment.probeStatus;
    artifact.observed = parsed;
    artifact.error = assessment.error;
    artifact.regionVerificationSource = assessment.regionVerificationSource;
    await context.close().catch(() => undefined);
  } catch (error) {
    artifact.probeStatus = "failed";
    artifact.error = error instanceof Error ? error.message.slice(0, 240) : "unknown_egress_preflight_error";
  } finally {
    await browser?.close().catch(() => undefined);
    const completedAt = Date.now();
    artifact.attempts.push(egressProbeAttempt(artifact, "browser_fallback", browserAttemptStartedAt, completedAt));
    artifact.completedAt = new Date(completedAt).toISOString();
    artifact.durationMs = completedAt - startedAt;
    await writeJson(path.join(artifactRoot, "EgressPreflight.json"), artifact);
  }
  return artifact.probeStatus === "available";
}

function egressProbeAttempt(
  artifact: {
    error: string | null;
    observed: EgressProbeObservation | null;
    probeStatus: "available" | "failed" | "skipped";
    provider: string | null;
    regionVerificationSource?: EgressProbeAssessment["regionVerificationSource"];
  },
  mode: EgressProbeAttempt["mode"],
  startedAt: number,
  completedAt: number,
): EgressProbeAttempt {
  return {
    completedAt: new Date(completedAt).toISOString(),
    durationMs: Math.max(0, completedAt - startedAt),
    error: artifact.error,
    mode,
    observed: artifact.observed,
    probeStatus: artifact.probeStatus,
    provider: artifact.provider,
    ...(artifact.regionVerificationSource
      ? { regionVerificationSource: artifact.regionVerificationSource }
      : {}),
    startedAt: new Date(startedAt).toISOString(),
  };
}

async function readPriorEgressProbeAttempts(artifactRoot: string): Promise<EgressProbeAttempt[]> {
  try {
    const parsed = JSON.parse(await readFile(path.join(artifactRoot, "EgressPreflight.json"), "utf8")) as {
      attempts?: EgressProbeAttempt[];
    };
    return Array.isArray(parsed.attempts) ? parsed.attempts.slice(0, 4) : [];
  } catch {
    return [];
  }
}

export function egressRegionMatchesExpected(observedRegion: string | undefined, expectedRegion: string | undefined) {
  const expected = expectedRegion?.trim().toLocaleLowerCase();
  if (!expected) return true;
  return observedRegion?.trim().toLocaleLowerCase() === expected;
}

export function egressIpMatchesExpected(observedIp: string | undefined, expectedHash: string | undefined) {
  const expected = expectedHash?.trim().toLowerCase();
  if (!expected) return true;
  if (!observedIp?.trim()) return false;
  return `sha256:${createHash("sha256").update(observedIp.trim()).digest("hex")}` === expected;
}

export function assessEgressProbeObservation(input: {
  expectedEgressPublicIpHash?: string;
  expectedEgressRegion?: string;
  httpStatus: number;
  observed: EgressProbeObservation | null;
  provider: string;
}): EgressProbeAssessment {
  const ipMatches = egressIpMatchesExpected(input.observed?.ip, input.expectedEgressPublicIpHash);
  const providerRegionAvailable = Boolean(input.observed?.region?.trim());
  const regionVerificationSource: EgressProbeAssessment["regionVerificationSource"] =
    !input.expectedEgressRegion
      ? "not_required"
      : providerRegionAvailable
        ? "provider_observation"
        : input.expectedEgressPublicIpHash && ipMatches
          ? "configured_exact_ip_binding"
          : "provider_observation";
  const regionMatches = !input.expectedEgressRegion
    || (providerRegionAvailable
      ? egressRegionMatchesExpected(input.observed?.region, input.expectedEgressRegion)
      : regionVerificationSource === "configured_exact_ip_binding");
  const successfulHttp = input.httpStatus >= 200 && input.httpStatus < 300;
  const probeStatus = successfulHttp && Boolean(input.observed) && ipMatches && regionMatches
    ? "available"
    : "failed";
  const error = probeStatus === "available"
    ? null
    : !successfulHttp
      ? `Egress probe provider ${input.provider} returned HTTP ${input.httpStatus}.`
      : !input.observed
        ? `Egress probe provider ${input.provider} returned an unusable response.`
        : !ipMatches && input.expectedEgressPublicIpHash
          ? "Observed egress IP did not match the configured regional proxy public-IP hash."
          : !regionMatches && input.expectedEgressRegion
            ? `Observed egress region ${input.observed.region ?? "unknown"} did not match expected region ${input.expectedEgressRegion}.`
            : `Egress probe provider ${input.provider} did not satisfy the required identity checks.`;

  return { error, ipMatches, probeStatus, regionMatches, regionVerificationSource };
}

function regionalEgressRequired(env: NodeJS.ProcessEnv = process.env) {
  const value = env.CERTSCORE_V2_DAG_LAMBDA_REQUIRE_REGIONAL_EGRESS?.trim().toLowerCase();
  return value === "true" || value === "1" || value === "yes" || value === "on";
}

export function parseEgressProbeResponse(text: string) {
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return null;
    }
    const record = value as Record<string, unknown>;
    const ip = compactString(record.ip);
    if (!ip) {
      return null;
    }
    return {
      ip: ip.slice(0, 80),
      ...(compactString(record.country) ? { country: compactString(record.country)!.slice(0, 24) } : {}),
      ...(compactString(record.region) ? { region: compactString(record.region)!.slice(0, 80) } : {}),
      ...(compactString(record.org) ? { org: compactString(record.org)!.slice(0, 160), asn: compactString(record.org)!.split(/\s+/)[0]?.slice(0, 40) } : {}),
      ...(compactString(record.timezone) ? { timezone: compactString(record.timezone)!.slice(0, 80) } : {})
    };
  } catch {
    const ip = text.trim();
    return isIP(ip) ? { ip } : null;
  }
}

export async function fetchEgressProbeThroughProxy(
  proxyServer: string,
  totalTimeoutMs = LOCAL_V2_DAG_LAMBDA_EGRESS_LIGHTWEIGHT_TOTAL_TIMEOUT_MS,
  probeUrlValue = LOCAL_V2_DAG_LAMBDA_PRIMARY_EGRESS_REFLECTOR_URL,
): Promise<{ status: number; text: string }> {
  const proxyUrl = new URL(proxyServer.includes("://") ? proxyServer : `http://${proxyServer}`);
  const probeUrl = new URL(probeUrlValue);
  if (proxyUrl.protocol !== "http:" && proxyUrl.protocol !== "https:") {
    throw new Error(`Unsupported lightweight egress proxy protocol: ${proxyUrl.protocol}`);
  }
  if (probeUrl.protocol !== "https:") {
    throw new Error(`Unsupported lightweight egress reflector protocol: ${probeUrl.protocol}`);
  }
  const proxyUsername = firstTrimmedRuntimeEnv(process.env, [
    "CERTSCORE_V2_DAG_LAMBDA_PROXY_USERNAME",
    "CERTSCORE_CHROMIUM_PROXY_USERNAME",
  ]) ?? decodeURIComponent(proxyUrl.username);
  const proxyPassword = firstTrimmedRuntimeEnv(process.env, [
    "CERTSCORE_V2_DAG_LAMBDA_PROXY_PASSWORD",
    "CERTSCORE_CHROMIUM_PROXY_PASSWORD",
  ]) ?? decodeURIComponent(proxyUrl.password);
  const proxyAuthorization = proxyUsername
    ? `Basic ${Buffer.from(`${proxyUsername}:${proxyPassword}`).toString("base64")}`
    : undefined;
  const connectRequest = proxyUrl.protocol === "https:" ? httpsRequest : httpRequest;

  return new Promise((resolve, reject) => {
    let connectRequestHandle: ClientRequest | undefined;
    let probeAgent: HttpsAgent | undefined;
    let probeRequest: ClientRequest | undefined;
    let secureSocket: TLSSocket | undefined;
    let tunnelSocket: Duplex | undefined;
    let settled = false;
    let totalTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: { status: number; text: string }) => {
      if (settled) return;
      settled = true;
      if (totalTimer) clearTimeout(totalTimer);
      resolve(result);
    };
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      if (totalTimer) clearTimeout(totalTimer);
      probeRequest?.destroy();
      probeAgent?.destroy();
      secureSocket?.destroy();
      tunnelSocket?.destroy();
      connectRequestHandle?.destroy();
      reject(error instanceof Error ? error : new Error(String(error)));
    };
    totalTimer = setTimeout(
      () => fail(new Error(`Lightweight egress proxy probe exceeded ${totalTimeoutMs}ms total deadline`)),
      totalTimeoutMs,
    );

    connectRequestHandle = connectRequest({
      hostname: proxyUrl.hostname,
      method: "CONNECT",
      path: `${probeUrl.hostname}:${probeUrl.port || "443"}`,
      port: proxyUrl.port ? Number(proxyUrl.port) : proxyUrl.protocol === "https:" ? 443 : 80,
      headers: {
        Host: `${probeUrl.hostname}:${probeUrl.port || "443"}`,
        ...(proxyAuthorization ? { "Proxy-Authorization": proxyAuthorization } : {}),
      },
    });
    connectRequestHandle.setTimeout(totalTimeoutMs, () => fail(new Error("Lightweight egress proxy CONNECT timed out")));
    connectRequestHandle.once("error", fail);
    connectRequestHandle.once("connect", (response, socket, head) => {
      tunnelSocket = socket;
      if (response.statusCode !== 200) {
        fail(new Error(`Lightweight egress proxy CONNECT failed: HTTP ${response.statusCode ?? 0}`));
        return;
      }
      if (head.length > 0) {
        socket.unshift(head);
      }
      secureSocket = tlsConnect({
        rejectUnauthorized: true,
        servername: probeUrl.hostname,
        socket,
      });
      secureSocket.once("error", fail);
      secureSocket.once("secureConnect", () => {
        if (settled || !secureSocket) return;
        probeAgent = new HttpsAgent({ keepAlive: false });
        // The HTTPS request must reuse the TLS socket established through the
        // regional proxy. Passing createConnection directly to https.request
        // with agent:false can be ignored by Node's one-shot Agent, causing a
        // second direct connection that cannot leave the scanner VPC.
        probeAgent.createConnection = () => secureSocket!;
        probeRequest = httpsRequest({
          agent: probeAgent,
          headers: {
            Accept: "text/plain, application/json;q=0.9",
            "User-Agent": "CertScore-Egress-Preflight/1.0",
          },
          hostname: probeUrl.hostname,
          method: "GET",
          path: `${probeUrl.pathname}${probeUrl.search}`,
          port: probeUrl.port ? Number(probeUrl.port) : 443,
        }, (probeResponse) => {
          const chunks: Buffer[] = [];
          let sizeBytes = 0;
          probeResponse.once("error", fail);
          probeResponse.on("data", (chunk: Buffer | string) => {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            sizeBytes += buffer.length;
            if (sizeBytes <= 64 * 1024) {
              chunks.push(buffer);
            } else {
              fail(new Error("Lightweight egress response exceeded 64 KiB"));
            }
          });
          probeResponse.once("end", () => finish({
            status: probeResponse.statusCode ?? 0,
            text: Buffer.concat(chunks).toString("utf8"),
          }));
        });
        probeRequest.setTimeout(totalTimeoutMs, () => fail(new Error("Lightweight egress HTTPS probe timed out")));
        probeRequest.once("error", fail);
        probeRequest.end();
      });
    });
    connectRequestHandle.end();
  });
}

export function postRefusalParentDispatchSha256(
  payload: LocalV2DagLambdaDispatchPayload,
) {
  return canonicalSha256({
    ...(payload.privacyCaptureProfile ? {privacyCaptureProfile: payload.privacyCaptureProfile} : {}),
    artifactOnly: payload.artifactOnly,
    awsRegion: payload.awsRegion,
    callbackCorrelationId: payload.callbackCorrelationId,
    ...(payload.coordinatorPlanSummary
      ? { coordinatorPlanSummary: payload.coordinatorPlanSummary }
      : {}),
    contractVersion: payload.contractVersion,
    ...(payload.debugOverrides ? { debugOverrides: payload.debugOverrides } : {}),
    functionName: payload.functionName,
    hostname: payload.hostname,
    localCallbackUrl: payload.localCallbackUrl,
    orchestrationMode: payload.orchestrationMode ?? "single",
    ...(payload.policySurfaceSeeds ? { policySurfaceSeeds: payload.policySurfaceSeeds } : {}),
    ...(payload.saleSharingOptOut ? { saleSharingOptOut: payload.saleSharingOptOut } : {}),
    ...(payload.cmpPreferenceInspection ? { cmpPreferenceInspection: payload.cmpPreferenceInspection } : {}),
    ...(payload.postRefusalObservation
      ? { postRefusalObservation: payload.postRefusalObservation }
      : {}),
    ...(payload.postAcceptObservation
      ? { postAcceptObservation: payload.postAcceptObservation }
      : {}),
    ...(payload.gpcObservation
      ? { gpcObservation: payload.gpcObservation }
      : {}),
    ...(payload.runtimeGraph ? { runtimeGraph: payload.runtimeGraph } : {}),
    processor: payload.processor,
    productionFindingIntegration: payload.productionFindingIntegration,
    profile: payload.profile,
    resultHandoff: payload.resultHandoff,
    resultPurpose: payload.resultPurpose,
    resultQueueUrl: payload.resultQueueUrl,
    scanId: payload.scanId,
    scannerRuntime: payload.scannerRuntime,
    ...(payload.strongEvidenceMode ? { strongEvidenceMode: payload.strongEvidenceMode } : {}),
    targetEnvironment: payload.targetEnvironment,
    targetUrl: payload.targetUrl,
    vpcMode: payload.vpcMode,
  });
}

function postAcceptDescriptorStatus(packet: PostAcceptEvidencePacket): PostAcceptLambdaEvidenceDescriptor["status"] {
  switch (packet.acceptanceRegistration.status) {
    case "confirmed":
      return packet.observations.length > 0 ? "confirmed_observation" : "confirmed_clean";
    case "unconfirmed":
      return "unconfirmed";
    case "not_attempted":
      return "not_attempted";
    case "unsupported":
      return "unsupported";
    case "aborted":
      return "aborted";
  }
}

function unsupportedPostAcceptPacket(input: {
  payload: LocalV2DagLambdaDispatchPayload;
  reason: string;
}): PostAcceptEvidencePacket {
  const completedAt = new Date();
  const config = input.payload.postAcceptObservation!;
  const retainedTargetUrl = sanitizedLaneUrl(input.payload.targetUrl);
  if (!retainedTargetUrl) {
    throw new Error("Unsupported post-Accept evidence requires a display-safe HTTP target URL.");
  }
  return postAcceptEvidencePacketSchema.parse({
    artifactVersion: "certscore.post_accept_evidence.v2",
    decisionEvidence: { policyVersion: "semantic_consent_registration.v2", decision: "unknown", basis: "unverified" },
    captureCoverage: { requestsDroppedBeforeAction: 0, requestsDroppedAfterAction: 0 },
    artifactOnly: true,
    productionProjectable: false,
    scanId: `${input.payload.scanId}:accept_observation`,
    parentScanId: input.payload.scanId,
    targetUrl: retainedTargetUrl,
    normalizedUrl: retainedTargetUrl,
    observationBranch: "accept_only",
    phase: "post_action",
    consentAction: "accept",
    startedAt: completedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    resolver: {
      found: false,
      method: "cmp_registry_recipe",
      confidence: 0,
      recipeId: config.resolver.kind === "canonical_cmp_registry"
        ? `${config.resolver.recipeSetId}:unsupported`
        : `canonical-cmp:${config.resolver.cmpCanonicalName}:accept:unsupported`,
      ...(config.resolver.kind === "named_cmp"
        ? { cmpId: config.resolver.cmpCanonicalName }
        : {}),
      reason: input.reason.slice(0, 240),
    },
    acceptanceRegistration: {
      status: "unsupported",
      acceptanceExercised: false,
      reason: input.reason.slice(0, 240),
      witnesses: [],
    },
    observationWindowMs: config.observationWindowMs,
    timing: {
      dispatchDelayMs: 0,
      navigationMs: 0,
      resolverMs: 0,
      confirmationMs: 0,
      observationMs: 0,
      totalMs: 0,
      readyAtMs: 0,
    },
    network: {
      requests: [],
      postAcceptNonEssentialRequests: [],
      activeRequestIdsAtAcceptanceRegistration: [],
    },
    storage: {
      preAction: [],
      postAction: [],
      writesAfterAccept: [],
      itemsCreatedOrChangedAfterAccept: [],
    },
    observations: [],
    cancellation: { requested: false, outcome: "not_requested" },
    limitations: [input.reason.slice(0, 240)],
  });
}

function postRefusalDescriptorStatus(packet: PostRefusalEvidencePacket): PostRefusalLambdaEvidenceDescriptor["status"] {
  switch (packet.refusalRegistration.status) {
    case "confirmed":
      return packet.observations.length > 0 ? "confirmed_observation" : "confirmed_clean";
    case "unconfirmed":
      return "unconfirmed";
    case "not_attempted":
      return "not_attempted";
    case "unsupported":
      return "unsupported";
    case "aborted":
      return "aborted";
  }
}

function unsupportedPostRefusalPacket(input: {
  payload: LocalV2DagLambdaDispatchPayload;
  reason: string;
}): PostRefusalEvidencePacket {
  const completedAt = new Date();
  const config = input.payload.postRefusalObservation!;
  return postRefusalEvidencePacketSchema.parse({
    artifactVersion: "certscore.post_refusal_evidence.v2",
    decisionEvidence: { policyVersion: "semantic_consent_registration.v2", decision: "unknown", basis: "unverified" },
    captureCoverage: { requestsDroppedBeforeAction: 0, requestsDroppedAfterAction: 0 },
    artifactOnly: true,
    productionProjectable: false,
    scanId: `${input.payload.scanId}:reject_observation`,
    parentScanId: input.payload.scanId,
    targetUrl: input.payload.targetUrl,
    normalizedUrl: new URL(input.payload.targetUrl).toString(),
    observationBranch: "reject_only",
    phase: "post_action",
    consentAction: "reject",
    startedAt: completedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    resolver: {
      found: false,
      method: "cmp_registry_recipe",
      confidence: 0,
      recipeId: config.resolver.kind === "canonical_cmp_registry"
        ? `${config.resolver.recipeSetId}:unsupported`
        : `canonical-cmp:${config.resolver.cmpCanonicalName}:reject:unsupported`,
      ...(config.resolver.kind === "named_cmp"
        ? { cmpId: config.resolver.cmpCanonicalName }
        : {}),
      reason: input.reason.slice(0, 240),
    },
    refusalRegistration: {
      status: "unsupported",
      refusalExercised: false,
      reason: input.reason.slice(0, 240),
      witnesses: [],
    },
    observationWindowMs: config.observationWindowMs,
    timing: {
      dispatchDelayMs: 0,
      navigationMs: 0,
      resolverMs: 0,
      confirmationMs: 0,
      observationMs: 0,
      totalMs: 0,
      readyAtMs: 0,
    },
    network: {
      requests: [],
      postRefusalNonEssentialRequests: [],
      activeRequestIdsAtRefusalRegistration: [],
    },
    storage: {
      preAction: [],
      postAction: [],
      writesAfterRefusal: [],
      nonEssentialItemsPersistingAfterRefusal: [],
    },
    observations: [],
    cancellation: { requested: false, outcome: "not_requested" },
    limitations: [
      input.reason.slice(0, 240),
    ],
  });
}

type ClickProofBinding = Parameters<typeof buildConsentClickCheckpoint>[0];
type ExactClick = Parameters<NonNullable<PostRefusalObserverInput["onExactRejectClickCompleted"]>>[0];

function consentClickCheckpointEnabled(payload: LocalV2DagLambdaDispatchPayload, action: ClickProofBinding["action"]) {
  const setting = process.env[action === "accept" ? "CERTSCORE_ACCEPT_CLICK_CHECKPOINT_ENABLED" :
    "CERTSCORE_REJECT_CLICK_CHECKPOINT_ENABLED"];
  if (setting !== undefined) return setting === "1";
  return productionConsentGateEnforced(payload, action) &&
    classifyV2DagLambdaResultDisposition(payload).kind === "persisted_scan";
}

function consentClickCheckpointSink(
  payload: LocalV2DagLambdaDispatchPayload,
  binding: ClickProofBinding,
  options: { s3Client?: S3PutClient; signal?: AbortSignal },
  readRecheck: () => { outcome: "passed" | "failed"; observedAtMs: number } | undefined,
): ((click: ExactClick) => void) | undefined {
  if (!consentClickCheckpointEnabled(payload, binding.action)) return;
  let started = false;
  return ({ control, dispatchedAtMs, completedAtMs }) => {
    const recheck = readRecheck();
    if (started || recheck?.outcome !== "passed" || options.signal?.aborted) return;
    const body = buildConsentClickCheckpoint(binding, control, {
      recheckedAtMs: recheck.observedAtMs, dispatchedAtMs, completedAtMs,
    });
    if (!body) return;
    started = true;
    const timeout = AbortSignal.timeout(500);
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
    void (options.s3Client ?? localV2DagLambdaS3Client(payload.awsRegion, 1)).send(new PutObjectCommand({
      Bucket: requireArtifactBucket(), Key: `${artifactKeyPrefix(payload)}/${CONSENT_CLICK_CHECKPOINT_FILES[binding.action]}`,
      Body: body, IfNoneMatch: "*", ContentType: "application/json",
      Metadata: { sha256: createHash("sha256").update(body).digest("hex") },
    }), { abortSignal: signal }).catch(() => undefined);
  };
}

export async function retainWorkerDiscoveredClick(
  payload: LocalV2DagLambdaDispatchPayload, action: "accept" | "reject", click: WorkerDiscoveredClick | undefined,
  packet: Buffer, options: { s3Client?: S3PutClient; signal?: AbortSignal }, expectedClick: boolean,
) {
  if (!click && !expectedClick) return;
  const report = (outcome: string) => console.info(JSON.stringify({
    event: "worker_discovered_click_delivery.v1", scanId: payload.scanId, action, outcome,
  }));
  if (!click) return report("missing_click_callback");
  if (!payload.parentDispatchSha256) return report("missing_parent_dispatch");
  if (options.signal?.aborted) return report("worker_aborted");

  const result = assessWorkerDiscoveredClick({scanId: payload.scanId, action,
    parentDispatchSha256: payload.parentDispatchSha256, requestedUrl: payload.targetUrl}, click, packet);
  if ("reason" in result) return report(result.reason);

  const timeout = AbortSignal.timeout(500);
  const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
  const command = new PutObjectCommand({
    Bucket: requireArtifactBucket(), Key: `${artifactKeyPrefix(payload)}/${WORKER_DISCOVERED_CLICK_FILE}`,
    Body: result.body, IfNoneMatch: "*", ContentType: "application/json",
    Metadata: {sha256: createHash("sha256").update(result.body).digest("hex")},
  });
  try {
    await (options.s3Client ?? localV2DagLambdaS3Client(payload.awsRegion, 1)).send(command, {abortSignal: signal});
  } catch (error) {
    const failure = asRecord(error);
    if (failure.name === "PreconditionFailed" || asRecord(failure.$metadata).httpStatusCode === 412) return report("already_exists");
    if (signal.aborted) return report(signal.reason === timeout.reason && timeout.aborted ? "upload_timeout" : "worker_aborted");
    return report("upload_failed");
  }
  report("uploaded");
}

/** The same exact worker's URL check may begin when its proof is released.
 * A changed proof or an old result must perform the ordinary check again. */
export function beginExactRejectNetworkCheck(
  targetUrl: string,
  proof: RejectFirstLayerProof,
  signal?: AbortSignal,
  validate = assertPublicNetworkUrl,
) {
  const identify = (candidate: RejectFirstLayerProof) => JSON.stringify([
    candidate.scanId, candidate.issuedAtMs, candidate.expiresAtMs, candidate.exactSelector,
    candidate.binding.parentDispatchSha256, candidate.binding.sourceSha256,
    candidate.binding.geometrySha256, candidate.binding.selectorSha256, candidate.binding.labelSha256,
  ]);
  const identity = identify(proof);
  const check = validate(targetUrl, { signal }).then(url => ({ url, completedAtMs: Date.now() }));
  void check.catch(() => undefined);
  let used = false;
  return async (url: string, candidate: RejectFirstLayerProof, workerSignal?: AbortSignal) => {
    if (used || url !== targetUrl || identify(candidate) !== identity) return undefined;
    used = true;
    workerSignal?.throwIfAborted();
    const { url: validatedUrl, completedAtMs } = await check;
    workerSignal?.throwIfAborted();
    const ageMs = Date.now() - completedAtMs;
    return ageMs >= 0 && ageMs <= 250 ? validatedUrl : undefined;
  };
}

/** Prepare one private process while the coordinator seals the passive evidence.
 * There is no target navigation here. The observer rechecks the live control. */
export async function prepareDedicatedConsentWorker(input: {
  action: ActionLane;
  deadlineAtMs: number;
  signal?: AbortSignal;
  launch: (remainingMs: number) => Promise<Browser>;
  onReady?: (signal: AbortSignal) => Promise<unknown>;
  take: (signal: AbortSignal) => Promise<AcceptFirstLayerProof | RejectFirstLayerProof>;
}) {
  const remaining = input.deadlineAtMs - Date.now();
  if (remaining <= 0) throw new Error("action_preparation_timeout");
  input.signal?.throwIfAborted();
  const cancellation = new AbortController();
  const signal = AbortSignal.any([cancellation.signal, AbortSignal.timeout(remaining),
    ...(input.signal ? [input.signal] : [])]);
  const launched = input.launch(remaining);
  const ready = launched.then(async browser => {
    signal.throwIfAborted();
    const page = await prepareConsentActionPage(browser, true, input.action);
    await input.onReady?.(signal);
    return page;
  });
  let abortWait!: () => void;
  const aborted = new Promise<never>((_, reject) => {
    abortWait = () => reject(signal.reason);
    signal.addEventListener("abort", abortWait, {once: true});
    if (signal.aborted) abortWait();
  });
  try {
    const prepared = ready.then(async page => ({ page, proof: await input.take(signal) }));
    const { page, proof } = await Promise.race([prepared, aborted]);
    signal.throwIfAborted();
    if (Date.now() >= Math.min(input.deadlineAtMs, proof.expiresAtMs)) throw new Error("action_release_expired");
    return { page, proof };
  } catch (error) {
    cancellation.abort();
    void launched.then(browser => browser.close()).catch(() => undefined);
    throw error;
  } finally {
    signal.removeEventListener("abort", abortWait);
  }
}

export async function startBlankExactActionBrowser(timeoutMs: number) {
  const { chromium } = await import("playwright");
  const options = chromiumLaunchOptions({ headless: true });
  const browserReady = chromium.launch({
    ...options,
    args: [...(options.args ?? []), "--disable-background-networking"],
    timeout: timeoutMs,
  });
  // This is synchronous CPU work. Start the separate Chromium process first.
  setImmediate(warmRejectPreparationClassifier);
  const browser = await browserReady;
  if (browser.contexts().length !== 0) {
    await browser.close().catch(() => undefined);
    throw new Error("Exact action browser was not blank.");
  }
  return browser;
}

export async function runLocalV2DagLambdaPostRefusalArtifactChain(
  payload: LocalV2DagLambdaDispatchPayload,
  options: {
    artifactRoot: string;
    earlyActionPage?: Promise<PreparedConsentActionPage>;
    deferredProof?: DeferredConsentProof<RejectFirstLayerProof>;
    onRejectPacketReady?: (receipt: RejectPacketReady) => void;
    prepared?: { browser: Browser; gate: RejectPreparationGate };
    s3Client?: S3PutClient;
    signal?: AbortSignal;
  },
): Promise<ArtifactChainResult> {
  if (payload.workerLane !== "reject_observation" || !payload.postRefusalObservation) {
    throw new Error("Post-refusal artifact chain requires the reject_observation worker and typed configuration.");
  }
  if (!isPostRefusalRejectWorkerEnabled(payload)) {
    throw new Error(`Post-refusal worker requires ${POST_REFUSAL_REJECT_WORKER_FEATURE_FLAG}=1.`);
  }
  const config = payload.postRefusalObservation;
  const preparationId = payload.rejectPreparationId;
  if (preparationId) {
    if (!isRejectPreparationId(preparationId) || !rejectPreparationCanaryEnabled(payload) ||
        !productionConsentGateEnforced(payload,"reject") || !payload.parentDispatchSha256 || payload.rejectFirstLayerProof) {
      throw new Error("reject_preparation_canary_not_authorized");
    }
    const browserOptions = chromiumLaunchOptions({ headless: true });
    const { chromium } = await import("playwright");
    const binding = {scanId:payload.scanId,targetUrl:payload.targetUrl,
      parentDispatchSha256:payload.parentDispatchSha256,preparationId};
    return withPreparedRejectBrowser({
      launch:() => chromium.launch({ ...browserOptions, timeout: 2_500,
        args: [...(browserOptions.args ?? []), "--disable-background-networking"] }),
      takeProof:signal => takeRejectPreparationRelease(binding, signal),
      run: (browser, gate) => {
        warmRejectPreparationClassifier();
        return runLocalV2DagLambdaPostRefusalArtifactChain(
          { ...payload, rejectPreparationId: undefined },
          { ...options, prepared: { browser, gate } },
        );
      },
      signal:options.signal,
    });
  }
  if (
    config.interactionAuthorization.kind === "loopback" && payload.targetEnvironment !== "local"
  ) {
    throw new Error("Loopback post-refusal authorization requires the local target environment.");
  }
  let firstLayerProof = payload.rejectFirstLayerProof;
  const enforce = productionConsentGateEnforced(payload,"reject");
  const prepared = options.prepared;
  if (prepared && (!enforce || firstLayerProof || !payload.parentDispatchSha256 || !rejectPreparationCanaryEnabled(payload))) {
    throw new Error("reject_preparation_canary_not_authorized");
  }
  if (options.deferredProof && (!enforce || firstLayerProof || !options.earlyActionPage ||
      !earlyConsentNavigationEnabled(payload, "reject"))) throw new Error("reject_early_navigation_not_allowed");
  if (!prepared && !options.deferredProof && (enforce || firstLayerProof) && (!enforce || !rejectFirstLayerProofMatches(firstLayerProof,payload.scanId,payload.targetUrl,payload.parentDispatchSha256,Date.now()))) {
    throw new Error("reject_gate_worker_proof_missing_invalid_or_expired");
  }
  let workerDiscoveredClick: WorkerDiscoveredClick | undefined;
  let gateRecheck: {outcome:"passed" | "failed"; observedAtMs:number} | undefined;
  const phaseTimings: LocalV2DagLambdaPhaseTiming[] = [];
  await mkdir(options.artifactRoot, { recursive: true });
  const checkpoint = actionWorkerCheckpoints(options.artifactRoot, "reject");
  await checkpoint("observation_started");
  const recipes = config.resolver.kind === "canonical_cmp_registry"
    ? buildCanonicalPostRefusalActionRecipes()
    : [buildPostRefusalCmpActionRecipe({
        cmpCanonicalName: config.resolver.cmpCanonicalName,
        confirmation: config.resolver.confirmation,
      })].flatMap((recipe) => recipe ? [recipe] : []);
  let trustArcSources: Parameters<NonNullable<PostRefusalObserverInput["onTrustArcResponseCapture"]>>[0] | undefined;
  const uploadClient = options.s3Client ?? localV2DagLambdaS3Client(payload.awsRegion);
  const checkpointClient = options.s3Client ??
    (enforce ? localV2DagLambdaS3Client(payload.awsRegion,1,(uploadClient as S3Client).config.requestHandler) : undefined);
  const beginArchive = (body: Buffer, sealedExactPacket = false) => {
    const sha256 = createHash("sha256").update(body).digest("hex");
    const bucket = requireArtifactBucket();
    const key = `${artifactKeyPrefix(payload).replace(/^\/+|\/+$/g, "")}/PostRefusalEvidencePacket.json`;
    void checkpoint("packet_validated");
    const uploaded = timeLambdaPhase(phaseTimings, "post_refusal_artifact_upload", async () => {
      void checkpoint("artifact_upload_started");
      await uploadClient.send(new PutObjectCommand({
        Body: body,
        Bucket: bucket,
        ContentType: "application/json",
        Key: key,
        Metadata: { sha256 },
      }), { abortSignal: options.signal });
      if (sealedExactPacket && !options.signal?.aborted && payload.parentDispatchSha256) {
        options.onRejectPacketReady?.({
          scanId: payload.scanId,
          parentDispatchSha256: payload.parentDispatchSha256,
          packet: { uri: s3Uri(bucket, key), sha256, sizeBytes: body.byteLength },
        });
      }
      await checkpoint("artifact_upload_completed");
      if (trustArcSources) {
        const trustArcSourceBody = Buffer.from(JSON.stringify(trustArcSources));
        // Keep vendor source bodies in the private scanner archive only. The
        // coordinator and report readers receive only the ordinary Reject packet.
        const sourceKey = key.replace(/PostRefusalEvidencePacket\.json$/, "TrustArcResponseBodies.json");
        try {
          await uploadClient.send(new PutObjectCommand({
            Body: trustArcSourceBody, Bucket: bucket, ContentType: "application/json", Key: sourceKey,
            Metadata: { sha256: createHash("sha256").update(trustArcSourceBody).digest("hex"), "reject-packet-sha256": sha256 },
          }), { abortSignal: options.signal });
        } catch {
          console.warn("[v2-lambda-post-refusal] TrustArc response archive upload failed", { scanId: payload.scanId });
        }
      }
    });
    return { body, bucket, key, sha256, uploaded };
  };
  let earlyArchive: ReturnType<typeof beginArchive> | undefined;
  const packet = await timeLambdaPhase(phaseTimings, "post_refusal_observation", async () => {
    const recipe = recipes[0];
    if (!recipe) {
      return unsupportedPostRefusalPacket({
        payload,
        reason: "canonical_cmp_reject_recipe_not_found",
      });
    }
    const { runPostRefusalObserver } = await import("@certscore/scan-core/post-refusal-observer");
    const clickSink = (proof: RejectFirstLayerProof) =>
      consentClickCheckpointSink(payload, { action: "reject", proof }, { ...options, s3Client:checkpointClient }, () => gateRecheck);
    let onExactRejectClickCompleted = firstLayerProof ? clickSink(firstLayerProof) : undefined;
    const preparedActionPage = await options.earlyActionPage;
    return runPostRefusalObserver({
      ...(preparedActionPage ? { preparedActionPage } : {}),
      ...(firstLayerProof ? { firstLayerProof } : {}),
      ...(options.deferredProof ? { deferredProof: {
        parentDispatchSha256: options.deferredProof.parentDispatchSha256,
        take: async (signal: AbortSignal) => {
          const proof = await options.deferredProof!.take(signal);
          firstLayerProof = proof;
          onExactRejectClickCompleted = clickSink(proof);
          return proof;
        },
      } } : {}),
      ...(prepared ? { browser: prepared.browser, preparedFirstLayer: {
        parentDispatchSha256: payload.parentDispatchSha256!,
        signal: prepared.gate.signal,
        waitForProof: async () => {
          const proof = await prepared.gate.waitForProof();
          firstLayerProof = proof;
          onExactRejectClickCompleted = clickSink(proof);
          return proof;
        },
      } } : {}),
      ...(californiaWorkerConsentDiscoveryEnabled(payload, "reject") ? {
        onWorkerDiscoveredClick: (click: WorkerDiscoveredClick) => { workerDiscoveredClick = click; },
      } : {}),
      ...(enforce ? {
        onRejectGateFinalRecheck: (outcome: "passed" | "failed") => {
          gateRecheck = { outcome, observedAtMs: Date.now() };
        },
        onExactRejectClickCompleted: (click: ExactClick) => {
          onExactRejectClickCompleted?.(click);
        },
        onExactRejectPacketSealed: (sealed: PostRefusalEvidencePacket) => {
          if (gateRecheck?.outcome !== "passed" || earlyArchive || options.signal?.aborted) return;
          earlyArchive = beginArchive(Buffer.from(JSON.stringify(sealed)), true);
          void earlyArchive.uploaded.catch(() => undefined);
        },
      } : {}),
      runtimeGraph: payload.runtimeGraph,
      onTrustArcResponseCapture: capture => { trustArcSources = capture; },
      onActionDispatchCommitted: () => { void checkpoint("action_dispatched"); },
      allowCanonicalRejectDiscovery: config.resolver.kind === "canonical_cmp_registry",
      actionSearchTimeoutMs: config.actionSearchTimeoutMs,
      confirmationTimeoutMs: config.confirmationTimeoutMs,
      dispatchDelayMs: 0,
      interactionAuthorization: config.interactionAuthorization,
      observationWindowMs: config.observationWindowMs,
      outDir: options.artifactRoot,
      parentScanId: payload.scanId,
      productionProjectable: true,
      recipe,
      ...(recipes.length > 1
        ? {
            recipeCandidates: recipes,
            recipeSetId: config.resolver.kind === "canonical_cmp_registry"
              ? config.resolver.recipeSetId
              : undefined,
          }
        : {}),
      scanId: `${payload.scanId}:reject_observation`,
      signal: options.signal,
      url: payload.targetUrl,
    });
  });
  const body = Buffer.from(JSON.stringify(postRefusalEvidencePacketSchema.parse(packet)));
  const archive = earlyArchive ?? beginArchive(body);
  if (!archive.body.equals(body)) throw new Error("Reject packet changed after it was sealed.");
  await archive.uploaded;
  const { bucket, key, sha256 } = archive;
  await retainWorkerDiscoveredClick(payload, "reject", workerDiscoveredClick, body, options,
    !firstLayerProof && packet.interactionDiagnostics?.click?.outcome === "completed" && californiaWorkerConsentDiscoveryEnabled(payload, "reject"));
  const packetPointer = s3Uri(bucket, key);
  const descriptor = postRefusalLambdaEvidenceDescriptorSchema.parse({
    artifactOnly: true,
    contractVersion: POST_REFUSAL_LAMBDA_EVIDENCE_DESCRIPTOR_VERSION,
    generatedAt: new Date().toISOString(),
    descriptorKind: "post_refusal_evidence_descriptor",
    packetMetadata: { sha256, sizeBytes: body.byteLength },
    packetPointer,
    parentDispatchSha256: payload.parentDispatchSha256!,
    parentScanId: payload.scanId,
    processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
    productionFindingIntegration: packet.productionProjectable,
    refusalExercised: packet.refusalRegistration.refusalExercised,
    observationCount: packet.observations.length,
    scanId: payload.scanId,
    status: postRefusalDescriptorStatus(packet),
    targetEnvironment: payload.targetEnvironment,
  });
  return {
    artifactMetadata: {
      postRefusalPacketUri: { sha256, sizeBytes: body.byteLength },
    },
    artifactPointers: { postRefusalPacketUri: packetPointer },
    phaseTimings,
    ...(firstLayerProof && gateRecheck ? {rejectGateWorkerRecheck:{...gateRecheck,packetSha256:sha256}} : {}),
    postRefusalEvidence: descriptor,
  };
}

export async function runLocalV2DagLambdaPostAcceptArtifactChain(
  payload: LocalV2DagLambdaDispatchPayload,
  options: {
    artifactRoot: string;
    earlyActionPage?: Promise<PreparedConsentActionPage>;
    deferredProof?: DeferredConsentProof<AcceptFirstLayerProof>;
    s3Client?: S3PutClient;
    signal?: AbortSignal;
    deadlineAtMs?: number;
  },
): Promise<ArtifactChainResult> {
  if (payload.workerLane !== "accept_observation" || !payload.postAcceptObservation) {
    throw new Error("Post-accept artifact chain requires the accept_observation worker and typed configuration.");
  }
  if (!isPostAcceptWorkerEnabled(payload)) {
    throw new Error(`Post-accept worker requires ${POST_ACCEPT_WORKER_FEATURE_FLAG}=1.`);
  }
  const config = payload.postAcceptObservation;
  if (config.interactionAuthorization.kind === "loopback" && payload.targetEnvironment !== "local") {
    throw new Error("Loopback post-accept authorization requires the local target environment.");
  }
  let firstLayerProof = payload.acceptFirstLayerProof;
  const enforce = productionConsentGateEnforced(payload,"accept");
  if (options.deferredProof && (!enforce || firstLayerProof || !options.earlyActionPage ||
      !earlyConsentNavigationEnabled(payload, "accept"))) throw new Error("accept_early_navigation_not_allowed");
  if (!options.deferredProof && (enforce || firstLayerProof) && (!enforce || (!firstLayerProof?.exactSelector || firstLayerProof.parentDispatchSha256 !== payload.parentDispatchSha256 ||
        !acceptFirstLayerProofMatches(firstLayerProof,payload.scanId,payload.targetUrl,Date.now())))) {
    throw new Error("accept_gate_worker_proof_missing_invalid_or_expired");
  }
  let workerDiscoveredClick: WorkerDiscoveredClick | undefined;
  let gateRecheck: {outcome:"passed" | "failed"; observedAtMs:number} | undefined;
  const phaseTimings: LocalV2DagLambdaPhaseTiming[] = [];
  await mkdir(options.artifactRoot, { recursive: true });
  const checkpoint = actionWorkerCheckpoints(options.artifactRoot, "accept");
  await checkpoint("observation_started");
  let lateFormProgressUpload: Promise<void> | undefined;
  let withdrawalProgressUpload: Promise<void> | undefined;
  const recipes = config.resolver.kind === "canonical_cmp_registry"
    ? buildCanonicalPostAcceptActionRecipes()
    : [buildPostAcceptCmpActionRecipe({
        cmpCanonicalName: config.resolver.cmpCanonicalName,
        confirmation: config.resolver.confirmation,
      })].flatMap((recipe) => recipe ? [recipe] : []);
  const packet = await timeLambdaPhase(phaseTimings, "post_accept_observation", async () => {
    const recipe = recipes[0];
    if (!recipe) {
      return unsupportedPostAcceptPacket({
        payload,
        reason: "canonical_cmp_accept_recipe_not_found",
      });
    }
    const { runPostAcceptObserver } = await import("@certscore/scan-core/post-accept-observer");
    const clickSink = (proof: AcceptFirstLayerProof) =>
      consentClickCheckpointSink(payload, { action: "accept", proof }, options, () => gateRecheck);
    let onExactAcceptClickCompleted = firstLayerProof ? clickSink(firstLayerProof) : undefined;
    const preparedActionPage = await options.earlyActionPage;
    return runPostAcceptObserver({
      ...(preparedActionPage ? { preparedActionPage } : {}),
      ...(firstLayerProof ? { firstLayerProof } : {}),
      ...(options.deferredProof ? { deferredProof: {
        parentDispatchSha256: options.deferredProof.parentDispatchSha256,
        take: async (signal: AbortSignal) => {
          const proof = await options.deferredProof!.take(signal);
          firstLayerProof = proof;
          onExactAcceptClickCompleted = clickSink(proof);
          return proof;
        },
      } } : {}),
      ...(californiaWorkerConsentDiscoveryEnabled(payload, "accept") ? {
        onWorkerDiscoveredClick: (click: WorkerDiscoveredClick) => { workerDiscoveredClick = click; },
      } : {}),
      ...(enforce ? {
        onAcceptGateFinalRecheck: (outcome: "passed" | "failed") => { gateRecheck = { outcome, observedAtMs: Date.now() }; },
        onExactAcceptClickCompleted: (click: ExactClick) => { onExactAcceptClickCompleted?.(click); },
      } : {}),
      onDiagnosticStage: stage => { void checkpoint.stage(stage); },
      formSnapshotReviewer: createFormSnapshotSafetyClassifier(),
      runtimeGraph: payload.runtimeGraph,
      onActionDispatchCommitted: () => { void checkpoint("action_dispatched"); },
      observeWithdrawal: true,
      withdrawalDeadlineAtMs: options.deadlineAtMs,
      onWithdrawalReady: () => {
        const body = JSON.stringify({ contractVersion: "certscore.post_accept_withdrawal_progress.v1",
          scanId: payload.scanId, parentDispatchSha256: payload.parentDispatchSha256,
          targetSha256: createHash("sha256").update(payload.targetUrl).digest("hex") });
        withdrawalProgressUpload = (options.s3Client ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new PutObjectCommand({
          Body: body, Bucket: requireArtifactBucket(), ContentType: "application/json",
          Key: `${artifactKeyPrefix(payload)}/WithdrawalProgress.json`,
        }), { abortSignal: AbortSignal.timeout(1_200) }).then(() => undefined).catch(() => undefined);
      },
      onLateFormDetected: () => {
        const body = JSON.stringify({ contractVersion: "certscore.post_accept_late_form_progress.v1",
          scanId: payload.scanId, parentDispatchSha256: payload.parentDispatchSha256,
          targetSha256: createHash("sha256").update(payload.targetUrl).digest("hex") });
        lateFormProgressUpload = (options.s3Client ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new PutObjectCommand({
          Body: body, Bucket: requireArtifactBucket(), ContentType: "application/json",
          Key: `${artifactKeyPrefix(payload)}/LateFormCaptureProgress.json`,
        }), { abortSignal: AbortSignal.timeout(1_200) }).then(() => undefined).catch(() => undefined);
      },
      allowCanonicalAcceptDiscovery: config.resolver.kind === "canonical_cmp_registry",
      actionSearchTimeoutMs: config.actionSearchTimeoutMs,
      confirmationTimeoutMs: config.confirmationTimeoutMs,
      dispatchDelayMs: 0,
      interactionAuthorization: config.interactionAuthorization,
      observationWindowMs: config.observationWindowMs,
      outDir: options.artifactRoot,
      parentScanId: payload.scanId,
      // The observer still fails closed unless acceptance is confirmed and the
      // bounded observation window completes. Only those verified packets may
      // enter WC01's normalized concern -> policy -> unified finding path.
      productionProjectable: true,
      recipe,
      resultBudgetMs: POST_ACCEPT_WORKER_OBSERVER_RESULT_BUDGET_MS,
      ...(recipes.length > 1
        ? {
            recipeCandidates: recipes,
            recipeSetId: config.resolver.kind === "canonical_cmp_registry"
              ? config.resolver.recipeSetId
              : undefined,
          }
        : {}),
      scanId: `${payload.scanId}:accept_observation`,
      signal: options.signal,
      url: payload.targetUrl,
    });
  });
  await Promise.all([lateFormProgressUpload, withdrawalProgressUpload]);
  const body = Buffer.from(JSON.stringify(postAcceptEvidencePacketSchema.parse(packet)));
  await checkpoint("packet_validated");
  const sha256 = createHash("sha256").update(body).digest("hex");
  const bucket = requireArtifactBucket();
  const key = `${artifactKeyPrefix(payload).replace(/^\/+|\/+$/g, "")}/PostAcceptEvidencePacket.json`;
  await timeLambdaPhase(phaseTimings, "post_accept_artifact_upload", async () => {
    await checkpoint("artifact_upload_started");
    await (options.s3Client ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new PutObjectCommand({
      Body: body,
      Bucket: bucket,
      ContentType: "application/json",
      Key: key,
      Metadata: { sha256 },
    }), { abortSignal: options.signal });
    await checkpoint("artifact_upload_completed");
  });
  await retainWorkerDiscoveredClick(payload, "accept", workerDiscoveredClick, body, options,
    !firstLayerProof && packet.interactionDiagnostics?.click?.outcome === "completed" && californiaWorkerConsentDiscoveryEnabled(payload, "accept"));
  const packetPointer = s3Uri(bucket, key);
  const descriptor = postAcceptLambdaEvidenceDescriptorSchema.parse({
    artifactOnly: true,
    contractVersion: POST_ACCEPT_LAMBDA_EVIDENCE_DESCRIPTOR_VERSION,
    generatedAt: new Date().toISOString(),
    descriptorKind: "post_accept_evidence_descriptor",
    packetMetadata: { sha256, sizeBytes: body.byteLength },
    packetPointer,
    parentDispatchSha256: payload.parentDispatchSha256!,
    parentScanId: payload.scanId,
    processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
    productionFindingIntegration: packet.productionProjectable,
    acceptanceExercised: packet.acceptanceRegistration.acceptanceExercised,
    observationCount: packet.observations.length,
    scanId: payload.scanId,
    status: postAcceptDescriptorStatus(packet),
    targetEnvironment: payload.targetEnvironment,
  });
  return {
    artifactMetadata: {
      postAcceptPacketUri: { sha256, sizeBytes: body.byteLength },
    },
    artifactPointers: { postAcceptPacketUri: packetPointer },
    phaseTimings,
    ...(firstLayerProof && gateRecheck ? {acceptGateWorkerRecheck:{...gateRecheck,proofSha256:acceptGateProofDigest(firstLayerProof)}} : {}),
    postAcceptEvidence: descriptor,
  };
}

export async function authorizeSaleSharingCanaryStage(payload:LocalV2DagLambdaDispatchPayload,stage:"coordinator"|"worker",
  options:{signal?:AbortSignal;deadlineAtMs?:number;campaign?:SaleSharingCanaryCampaign|null;ledger?:SaleSharingCanaryLedger;
    runtime?:{buildGitSha?:string;functionVersion?:string;region?:string;memoryMb?:number;functionName?:string};redHat?:RedHatCanaryOptions}={}) {
  const config=payload.saleSharingOptOut;
  if(!config||config.policyVersion===SALE_SHARING_OPT_OUT_POLICY)return;
  if(process.env.CERTSCORE_REVIEWED_OPT_OUT_ROLLOUT_ENABLED==="1" && (config.policyVersion===REDHAT_OPT_OUT_POLICY || config.rolloutSource)){
    await claimReviewedOptOutRollout({stage,scanId:payload.scanId,targetUrl:payload.targetUrl,region:payload.awsRegion,functionName:payload.functionName,dispatch:config,parentDispatchSha256:stage==="coordinator"?postRefusalParentDispatchSha256(payload):payload.parentDispatchSha256},options);
    return;
  }
  if(config.policyVersion===REDHAT_OPT_OUT_POLICY){
    if(payload.privacyCaptureProfile!==CONDITIONAL_OPT_OUT_CAPTURE_PROFILE)throw Error("redhat_canary_requires_conditional_profile");
    await claimRedHatCanary({stage,scanId:payload.scanId,targetUrl:payload.targetUrl,region:payload.awsRegion,functionName:payload.functionName,
      dispatch:config,parentDispatchSha256:stage==="coordinator"?postRefusalParentDispatchSha256(payload):payload.parentDispatchSha256},
      {...options.redHat,signal:options.signal,deadlineAtMs:options.deadlineAtMs});
    return;
  }
  const campaign=options.campaign===undefined?activeSaleSharingCanaryCampaign():options.campaign;
  const runtime=options.runtime??{buildGitSha:process.env.BUILD_GIT_SHA,functionVersion:process.env.AWS_LAMBDA_FUNCTION_VERSION,region:process.env.AWS_REGION,memoryMb:Number(process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE)};
  const validate=()=>assertSaleSharingCanary({authorization:config.canaryAuthorization,scanId:payload.scanId,targetUrl:payload.targetUrl,region:payload.awsRegion,functionName:payload.functionName,policyVersion:config.policyVersion,route:config.exactRouteAuthorization,runtime},campaign);
  const authorization=validate();
  if(!campaign)throw Error("sale_sharing_canary_inactive");
  const remaining=Math.min(500,(options.deadlineAtMs??Infinity)-Date.now());
  if(remaining<=0)throw Error("sale_sharing_canary_deadline");
  const signal=AbortSignal.any([AbortSignal.timeout(Math.max(1,Math.floor(remaining))),...(options.signal?[options.signal]:[])]);
  const ledger=options.ledger??createSaleSharingCanaryStore(campaign,signal);
  let onAbort:()=>void=()=>{};
  const aborted=new Promise<never>((_,reject)=>{onAbort=()=>reject(Error("sale_sharing_canary_deadline"));signal.addEventListener("abort",onAbort,{once:true});if(signal.aborted)onAbort();});
  try{await Promise.race([consumeSaleSharingCanary(authorization,stage,ledger,stage==="coordinator"?postRefusalParentDispatchSha256(payload):payload.parentDispatchSha256),aborted]);}
  finally{signal.removeEventListener("abort",onAbort);}
  signal.throwIfAborted();validate();
}

export async function runSaleSharingOptOutArtifactChain(payload: LocalV2DagLambdaDispatchPayload,
  options: { artifactRoot: string; s3Client?: S3PutClient; signal?: AbortSignal; artifactSignal?: AbortSignal; deadlineAtMs?: number;
    onScanCoreComplete?: () => void }): Promise<ArtifactChainResult> {
  assertPrivacyCaptureProfile(payload);
  if (payload.workerLane !== "sale_sharing_opt_out" || !payload.saleSharingOptOut ||
    process.env.CERTSCORE_SALE_SHARING_OPT_OUT_ENABLED !== "1" || !payload.parentDispatchSha256) throw new Error("Sale/sharing opt-out is not authorized.");
  const memory = Number(process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE ?? (process.env.AWS_LAMBDA_FUNCTION_NAME ? "NaN" : "4096"));
  if (!Number.isFinite(memory) || memory < 512 || memory > 4096) throw new Error("Sale/sharing worker exceeds approved memory budget.");
  await authorizeSaleSharingCanaryStage(payload,"worker",{signal:options.signal,deadlineAtMs:options.deadlineAtMs});
  const { runSaleSharingOptOutObserver } = await import("@certscore/scan-core/sale-sharing-opt-out-observer");
  const packet = await runSaleSharingOptOutObserver({ config: payload.saleSharingOptOut, parentDispatchSha256: payload.parentDispatchSha256, signal: options.signal, deadlineAtMs: options.deadlineAtMs });
  options.onScanCoreComplete?.();
  return retainSaleSharingOptOutPacket(payload, packet, options);
}

/** A stopped observation may still retain verified partial checkpoints during
 * the existing artifact reserve. Overall artifact cancellation always wins. */
export async function retainSaleSharingOptOutPacket(payload: LocalV2DagLambdaDispatchPayload,
  packet: unknown, options: { artifactRoot: string; s3Client?: S3PutClient; artifactSignal?: AbortSignal }): Promise<ArtifactChainResult> {
  options.artifactSignal?.throwIfAborted();
  const parsed = saleSharingOptOutEvidenceSchema.parse(packet);
  if (!payload.saleSharingOptOut || !saleSharingOptOutMatchesDispatch(parsed,payload.saleSharingOptOut) || parsed.scanId !== payload.scanId || parsed.targetUrl !== payload.targetUrl || parsed.parentDispatchSha256 !== payload.parentDispatchSha256)
    throw new Error("sale_sharing_packet_binding_mismatch");
  const body = Buffer.from(JSON.stringify(parsed));
  if(body.byteLength>32000)throw new Error("sale_sharing_packet_metadata_invalid");
  const sha256 = createHash("sha256").update(body).digest("hex");
  const bucket = requireArtifactBucket(), key = `${artifactKeyPrefix(payload)}/SaleSharingOptOutEvidencePacket.json`;
  await mkdir(options.artifactRoot, { recursive: true });
  await writeFile(path.join(options.artifactRoot, "SaleSharingOptOutEvidencePacket.json"), body);
  await (options.s3Client ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: "application/json", Metadata: { sha256 } }), { abortSignal: AbortSignal.any([AbortSignal.timeout(500), ...(options.artifactSignal ? [options.artifactSignal] : [])]) });
  return { artifactPointers: { saleSharingOptOutPacketUri: s3Uri(bucket, key) }, artifactMetadata: { saleSharingOptOutPacketUri: { sha256, sizeBytes: body.byteLength } } };
}

export async function runCmpPreferencesArtifactChain(payload: LocalV2DagLambdaDispatchPayload,
  options: { artifactRoot: string; s3Client?: S3PutClient; signal?: AbortSignal; artifactSignal?: AbortSignal; deadlineAtMs?: number;
    onScanCoreComplete?: () => void }): Promise<ArtifactChainResult> {
  assertPrivacyCaptureProfile(payload);
  if (payload.workerLane !== "cmp_preferences" || !payload.cmpPreferenceInspection ||
    process.env.CERTSCORE_CMP_PREFERENCE_INSPECTION_ENABLED !== "1" || !payload.parentDispatchSha256) throw new Error("CMP preference inspection is not authorized.");
  const { runCmpPreferencesObserver } = await import("@certscore/scan-core/cmp-preferences-observer");
  const packet = await runCmpPreferencesObserver({ config: payload.cmpPreferenceInspection, parentDispatchSha256: payload.parentDispatchSha256, signal: options.signal, deadlineAtMs: options.deadlineAtMs });
  options.onScanCoreComplete?.();
  return retainCmpPreferencesPacket(payload, packet, options);
}

/** A stopped observation may still retain verified partial checkpoints during
 * the existing artifact reserve. Overall artifact cancellation always wins. */
export async function retainCmpPreferencesPacket(payload: LocalV2DagLambdaDispatchPayload,
  packet: unknown, options: { artifactRoot: string; s3Client?: S3PutClient; artifactSignal?: AbortSignal }): Promise<ArtifactChainResult> {
  options.artifactSignal?.throwIfAborted();
  const parsed = cmpPreferencesEvidenceSchema.parse(packet);
  if (parsed.scanId !== payload.scanId || parsed.targetUrl !== payload.targetUrl || parsed.parentDispatchSha256 !== payload.parentDispatchSha256)
    throw new Error("cmp_packet_binding_mismatch");
  const body = Buffer.from(JSON.stringify(parsed));
  const sha256 = createHash("sha256").update(body).digest("hex");
  const bucket = requireArtifactBucket(), key = `${artifactKeyPrefix(payload)}/CmpPreferencesEvidencePacket.json`;
  await mkdir(options.artifactRoot, { recursive: true });
  await writeFile(path.join(options.artifactRoot, "CmpPreferencesEvidencePacket.json"), body);
  await (options.s3Client ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: "application/json", Metadata: { sha256 } }), { abortSignal: AbortSignal.any([AbortSignal.timeout(800), ...(options.artifactSignal ? [options.artifactSignal] : [])]) });
  return { artifactPointers: { cmpPreferencesPacketUri: s3Uri(bucket, key) }, artifactMetadata: { cmpPreferencesPacketUri: { sha256, sizeBytes: body.byteLength } } };
}

export async function runLocalV2DagLambdaShardedArtifactChain(
  payload: LocalV2DagLambdaDispatchPayload,
  options: {
    artifactSignal?: AbortSignal;
    deadlineAtMs?: number;
    artifactRoot: string;
    inlineConsentBrowser?: InlineConsentBrowser;
    lambdaClient?: LambdaInvokeClient;
    s3Client?: S3PutClient;
    s3GetClient?: S3GetClient;
    signal?: AbortSignal;
    workspaceRoot?: string;
    /** Trusted dependency injection for offline gate fixtures, never payload. */
    canary?: Parameters<typeof authorizeSaleSharingCanaryStage>[2];
  }
): Promise<{
  artifactMetadata: LocalV2DagLambdaArtifactMetadata;
  artifactPointers: LocalV2DagLambdaArtifactPointers;
  laneTimingSummary: LocalV2DagLambdaLaneTimingSummary;
  phaseTimings: LocalV2DagLambdaPhaseTiming[];
}> {
  assertPrivacyCaptureProfile(payload);
  if(payload.saleSharingOptOut?.policyVersion===REDHAT_OPT_OUT_POLICY)throw Error("redhat_canary_requires_verified_consent");
  if(payload.saleSharingOptOut?.rolloutSource)throw Error("reviewed_rollout_requires_verified_consent");
  const coordinatorStartedAtMs = Date.now();
  await authorizeSaleSharingCanaryStage(payload,"coordinator",{...options.canary,signal:options.signal});
  const workspaceRoot = options.workspaceRoot ?? process.cwd();
  const artifactRoot = path.resolve(workspaceRoot, options.artifactRoot);
  const phaseTimings: LocalV2DagLambdaPhaseTiming[] = [];
  const scanTuning = buildLocalV2DagLambdaScanTuning();
  await mkdir(artifactRoot, { recursive: true });
  const evidenceWorkerLanes: readonly LocalV2DagLambdaWorkerLane[] = [
    ...LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_LANES,
    ...(payload.gpcObservation?.enabled === true ? ["gpc_observation" as const] : []),
  ];
  // Independent action lane: join exactly once before canonical publication.
  // Its failure limits CMP coverage and cannot poison verified passive lanes.
  let optOutStartedAt = Date.now();
  const optOutController = new AbortController();
  const conditionalOptOut = payload.privacyCaptureProfile === CONDITIONAL_OPT_OUT_CAPTURE_PROFILE;
  let conditionalOptOutDecision: ConditionalOptOutDecision | undefined = conditionalOptOut
    ? {version:"conditional_opt_out_dispatch.v3",scanId:payload.scanId,status:"pending",reason:"awaiting_verified_consent"} : undefined;
  let optOutClosed = false;
  let optOutDispatchPayload=payload;
  const runOptOut = async () => {
      const signal = AbortSignal.any([optOutController.signal, AbortSignal.timeout(SALE_SHARING_OPT_OUT_WORKER_BUDGET_MS), ...(options.signal ? [options.signal] : [])]);
      let phase = "worker_invocation";
      try {
        const result = await withHandlerSafetyTimeout(invokeLocalV2DagLambdaWorker({ parentPayload: optOutDispatchPayload, parentScanId: payload.scanId, workerLane: "sale_sharing_opt_out", lambdaClient: options.lambdaClient, signal }), SALE_SHARING_OPT_OUT_WORKER_BUDGET_MS);
        phase = "packet_metadata";
        const uri = result.artifactPointers?.saleSharingOptOutPacketUri, metadata = result.artifactMetadata?.saleSharingOptOutPacketUri;
        if (!uri || !metadata || metadata.sizeBytes > 32_000) throw new Error("sale_sharing_packet_metadata_invalid");
        phase = "artifact_retrieval";
        const { bucket, key } = parseS3Uri(uri);
        const response = await (options.s3GetClient ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new GetObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: signal });
        const body = await streamToBuffer(response.Body);
        phase = "artifact_checksum";
        if (body.byteLength !== metadata.sizeBytes || createHash("sha256").update(body).digest("hex") !== metadata.sha256) throw new Error("sale_sharing_packet_checksum_mismatch");
        phase = "artifact_contract";
        const packet = saleSharingOptOutEvidenceSchema.parse(JSON.parse(body.toString("utf8")));
        phase = "artifact_binding";
        if (!saleSharingOptOutMatchesDispatch(packet,optOutDispatchPayload.saleSharingOptOut!) || packet.scanId !== payload.scanId || packet.targetUrl !== payload.targetUrl || packet.parentDispatchSha256 !== postRefusalParentDispatchSha256(optOutDispatchPayload)) throw new Error("sale_sharing_packet_binding_mismatch");
        return { status: "joined" as const, packet, sha256: metadata.sha256, sizeBytes: metadata.sizeBytes, startedAt: new Date(optOutStartedAt).toISOString(), completedAt: new Date().toISOString() };
      } catch (error) { return { status: "limited" as const, diagnostic: describeCaptureFailure(error, phase),
        limitationCode: options.signal?.aborted ? "opt_out_inspection_cancelled" as const
          : signal.aborted || Date.now() - optOutStartedAt >= SALE_SHARING_OPT_OUT_WORKER_BUDGET_MS ? "opt_out_budget_exhausted" as const : "opt_out_worker_failed" as const,
        startedAt: new Date(optOutStartedAt).toISOString(), completedAt: new Date().toISOString() }; }
    };
  let optOutOutcome: ReturnType<typeof runOptOut> | undefined = !conditionalOptOut && payload.saleSharingOptOut && process.env.CERTSCORE_SALE_SHARING_OPT_OUT_ENABLED === "1"
    ? runOptOut() : undefined;
  // Reuse the ordinary verified download; only its scheduling moves earlier.
  const earlyConsentReads = new Map<LocalV2DagLambdaShardResult, ReturnType<typeof readLocalV2DagLambdaWorkerBundle>>();
  const considerConditionalOptOut = (result: LocalV2DagLambdaShardResult) => {
    if (optOutClosed || !conditionalOptOut || result.workerLane !== "consent_proof" || earlyConsentReads.has(result)) return;
    const read = readLocalV2DagLambdaWorkerBundle(result, {awsRegion:payload.awsRegion,s3GetClient:options.s3GetClient});
    earlyConsentReads.set(result, read);
    void read.then(async consent => {
      if(optOutClosed || optOutOutcome) return;
      const finish = (decision:ConditionalOptOutDecision) => {conditionalOptOutDecision={...decision,decidedAtMs:Math.min(600000,Date.now()-coordinatorStartedAtMs),remainingTimeMs:decision.remainingTimeMs??(options.deadlineAtMs===undefined?undefined:Math.min(600000,Math.max(0,options.deadlineAtMs-Date.now())))};};
      const skip = (reason:ConditionalOptOutDecision["reason"]) => finish({version:"conditional_opt_out_dispatch.v3",scanId:payload.scanId,status:"skipped",reason});
      if(options.signal?.aborted || optOutController.signal.aborted) return skip("cancelled");
      if(process.env.CERTSCORE_SALE_SHARING_OPT_OUT_ENABLED !== "1")return skip("worker_disabled");
      if(!consent || !result.artifactMetadata?.scanArtifactUri?.sha256)return skip("source_unverified");
      const redHat=redHatConditionalDispatch({bundle:consent,scanId:payload.scanId,targetUrl:payload.targetUrl,sourceSha256:result.artifactMetadata.scanArtifactUri.sha256,enabled:process.env.CERTSCORE_REDHAT_OPT_OUT_RELOAD_ENABLED==='1'});
      const reviewedRoute=process.env.CERTSCORE_REVIEWED_OPT_OUT_ROLLOUT_ENABLED==="1"?reviewedRouteDispatch({bundle:consent,scanId:payload.scanId,targetUrl:payload.targetUrl,sourceSha256:result.artifactMetadata.scanArtifactUri.sha256}):null;
      const selected=redHat??reviewedRoute;
      const candidate=selected?.decision??conditionalOptOutCandidate({bundle:consent,scanId:payload.scanId,targetUrl:payload.targetUrl,sourceSha256:result.artifactMetadata.scanArtifactUri.sha256,boundControls:payload.saleSharingOptOut?.controlPolicy==="explicit_opt_out_controls.v1"});
      if(candidate.reason!=="supported_control")return finish(candidate);
      const timeLeft=()=>options.deadlineAtMs===undefined?undefined:Math.min(600000,Math.max(0,options.deadlineAtMs-Date.now()));
      let remainingTimeMs=timeLeft();
      if(remainingTimeMs===undefined || remainingTimeMs<SALE_SHARING_OPT_OUT_WORKER_BUDGET_MS)return finish({...candidate,status:"skipped",reason:"insufficient_remaining_time"});
      if(selected){
        const authorizedPayload={...payload,saleSharingOptOut:selected.dispatch};
        const signal=options.signal?AbortSignal.any([options.signal,optOutController.signal]):optOutController.signal;
        try {
          await authorizeSaleSharingCanaryStage(authorizedPayload,"coordinator",{...options.canary,signal,
            deadlineAtMs:options.deadlineAtMs!-SALE_SHARING_OPT_OUT_WORKER_BUDGET_MS});
        } catch {
          if(!optOutClosed)finish({...candidate,status:"skipped",reason:signal.aborted?"cancelled":"authorization_not_granted"});
          return;
        }
        if(optOutClosed || signal.aborted)return;
        remainingTimeMs=timeLeft();
        if(remainingTimeMs===undefined || remainingTimeMs<SALE_SHARING_OPT_OUT_WORKER_BUDGET_MS)return finish({...candidate,status:"skipped",reason:"insufficient_remaining_time"});
        optOutDispatchPayload=authorizedPayload;
      }
      finish({...candidate,status:"dispatched",remainingTimeMs});optOutStartedAt=Date.now();optOutOutcome=runOptOut();
    }).catch(() => {if(!optOutClosed && !optOutOutcome)conditionalOptOutDecision={version:"conditional_opt_out_dispatch.v3",scanId:payload.scanId,status:"skipped",reason:"source_unverified",decidedAtMs:Math.min(600000,Date.now()-coordinatorStartedAtMs),remainingTimeMs:options.deadlineAtMs===undefined?undefined:Math.min(600000,Math.max(0,options.deadlineAtMs-Date.now()))};});
  };
  const preferenceStartedAt = Date.now();
  const preferenceController = new AbortController();
  const preferenceOutcome = payload.cmpPreferenceInspection && process.env.CERTSCORE_CMP_PREFERENCE_INSPECTION_ENABLED === "1"
    ? (async () => {
      const signal = AbortSignal.any([preferenceController.signal, AbortSignal.timeout(CMP_PREFERENCE_JOIN_MS), ...(options.signal ? [options.signal] : [])]);
      let phase = "worker_invocation";
      try {
        const result = await withHandlerSafetyTimeout(invokeLocalV2DagLambdaWorker({ parentPayload: payload, parentScanId: payload.scanId, workerLane: "cmp_preferences", lambdaClient: options.lambdaClient, signal }), CMP_PREFERENCE_JOIN_MS);
        phase = "packet_metadata";
        const uri = result.artifactPointers?.cmpPreferencesPacketUri, metadata = result.artifactMetadata?.cmpPreferencesPacketUri;
        if (!uri || !metadata || metadata.sizeBytes > 100_000) throw new Error("cmp_packet_metadata_invalid");
        phase = "artifact_retrieval";
        const { bucket, key } = parseS3Uri(uri);
        const response = await (options.s3GetClient ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new GetObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: signal });
        const body = await streamToBuffer(response.Body);
        phase = "artifact_checksum";
        if (body.byteLength !== metadata.sizeBytes || createHash("sha256").update(body).digest("hex") !== metadata.sha256) throw new Error("cmp_packet_checksum_mismatch");
        phase = "artifact_contract";
        const packet = cmpPreferencesEvidenceSchema.parse(JSON.parse(body.toString("utf8")));
        phase = "artifact_binding";
        if (packet.scanId !== payload.scanId || packet.targetUrl !== payload.targetUrl || packet.parentDispatchSha256 !== postRefusalParentDispatchSha256(payload)) throw new Error("cmp_packet_binding_mismatch");
        await writeFile(path.join(artifactRoot, "CmpPreferencesEvidencePacket.json"), body);
        return { status: "joined" as const, packet, startedAt: new Date(preferenceStartedAt).toISOString(), completedAt: new Date().toISOString() };
      } catch (error) { return { status: "limited" as const, diagnostic: describeCaptureFailure(error, phase),
        limitationCode: options.signal?.aborted ? "preference_inspection_cancelled" as const
          : signal.aborted || Date.now() - preferenceStartedAt >= CMP_PREFERENCE_JOIN_MS ? "preference_budget_exhausted" as const : "preference_worker_failed" as const,
        startedAt: new Date(preferenceStartedAt).toISOString(), completedAt: new Date().toISOString() }; }
    })() : undefined;
  const enforced = {
    accept: isPostAcceptWorkerEnabled(payload) && productionConsentGateEnforced(payload,"accept"),
    reject: isPostRefusalRejectWorkerEnabled(payload) && productionConsentGateEnforced(payload,"reject"),
  };
  const discoveryActions = {
    accept: californiaWorkerConsentDiscoveryEnabled(payload, "accept"),
    reject: californiaWorkerConsentDiscoveryEnabled(payload, "reject"),
  };
  const usePreparedReject = enforced.reject && rejectPreparationCanaryEnabled(payload);
  function actionDispatchDelayMs(action: ActionLane, configuredMs: number | undefined, defaultMs: number) {
    // Worker-owned discovery starts alongside passive capture. Gated actions
    // already wait for sealed passive proof, so neither needs the legacy stagger.
    const delayMs = configuredMs ?? defaultMs;
    return (discoveryActions[action] || enforced[action] && !usePreparedReject) && delayMs === defaultMs ? 0 : delayMs;
  }
  let finishRejectRelease: (() => void) | undefined;
  const rejectReleaseSettled = usePreparedReject ? new Promise<void>(resolve => {
    finishRejectRelease = resolve;
  }) : undefined;
  const sendRejectProof = usePreparedReject ? prepareRejectProofSender() : undefined;
  if (usePreparedReject) setImmediate(() => {
    if (!options.signal?.aborted) warmRejectPreparationClassifier();
  });
  let resolveRejectProof!: (value?: ReturnType<typeof evaluateConsentGateShadow>["reject"]) => void;
  const rejectProofReady = new Promise<ReturnType<typeof evaluateConsentGateShadow>["reject"]>(resolve => {
    let released = false;
    resolveRejectProof = decision => {
      if (released) return;
      released = true;
      resolve(decision);
    };
  });
  let resolveConsentProof!: (value?: ReturnType<typeof evaluateConsentGateShadow>) => void;
  const consentProofReady = new Promise<ReturnType<typeof evaluateConsentGateShadow> | undefined>(resolve => {
    resolveConsentProof = resolve;
  });
  const gateDeclines: Partial<Record<"accept" | "reject", string>> = {};
  const consentGateDispatchDeadlineMs = {accept:options.deadlineAtMs ?? Infinity,reject:options.deadlineAtMs ?? Infinity};
  const consentParentSha256 = postRefusalParentDispatchSha256(payload);
  const dispatchedProofs: { accept?: AcceptFirstLayerProof; reject?: RejectFirstLayerProof } = {};
  const preparedActionWindows: Partial<Record<ActionLane, number>> = {};
  function preparedReleaseDeadline(action: ActionLane, ordinaryMs: number) {
    const extraMs = Math.max(0, (preparedActionWindows[action] ?? ordinaryMs) - ordinaryMs);
    return Math.min(options.deadlineAtMs ?? Infinity, consentGateDispatchDeadlineMs[action] + extraMs);
  }
  const qualifiedForAction = () => {
    if (!shadowPassive) return;
    const accept = shadowPassive.accept, reject = shadowPassive.reject;
    const boundAccept = accept?.outcome === "qualified" && dispatchedProofs.accept?.sourceSha256 === accept.proof.sourceSha256
      && dispatchedProofs.accept?.geometrySha256 === accept.proof.geometrySha256
      && dispatchedProofs.accept?.exactSelector === accept.proof.exactSelector
      && dispatchedProofs.accept?.labelSha256 === accept.proof.labelSha256 ? dispatchedProofs.accept : undefined;
    const boundReject = reject?.outcome === "qualified" && dispatchedProofs.reject?.binding.sourceSha256 === reject.binding.sourceSha256
      && dispatchedProofs.reject?.binding.geometrySha256 === reject.binding.geometrySha256
      && dispatchedProofs.reject?.exactSelector === reject.exactSelector
      && dispatchedProofs.reject?.binding.labelSha256 === reject.binding.labelSha256 ? dispatchedProofs.reject : undefined;
    return {
      ...shadowPassive,
      accept: boundAccept && accept?.outcome === "qualified" ? { ...accept, proof: boundAccept } : accept,
      reject: boundReject && reject?.outcome === "qualified"
        ? { ...reject, issuedAtMs: boundReject.issuedAtMs, expiresAtMs: boundReject.expiresAtMs } : reject,
    };
  };
  const preparations = dedicatedConsentLanes({
    payload, lambdaClient: options.lambdaClient, s3Client: options.s3Client, s3GetClient: options.s3GetClient,
    deadlineAtMs: options.deadlineAtMs,
    signalFor: action => {
      const laneSignal = action === "accept" ? postAcceptAbortController.signal : postRefusalAbortController.signal;
      return options.signal ? AbortSignal.any([laneSignal, options.signal]) : laneSignal;
    },
    onRejectPacketReady: (notice, expected) => receiveRejectPacket(notice, expected),
  });
  if (options.inlineConsentBrowser) options.inlineConsentBrowser.onObservedAction = preparations.observe;
  const postRefusalState: {
    passiveAbsence: boolean;
    passiveCoverageLimited?: boolean;
    cancelledNoReject: boolean;
    dispatchStartedAtMs?: number;
    error?: string;
    outcomeObservedAtMs?: number;
    workerReturnedAtMs?: number;
    result?: LocalV2DagLambdaShardResult;
    settled: boolean;
    started: boolean;
    timedOut: boolean;
  } = { passiveAbsence: false, cancelledNoReject: false, settled: false, started: false, timedOut: false };
  let postRefusalWorkerPromise: Promise<void> | undefined;
  let earlyRejectPacket: ReturnType<typeof startRejectPacketVerification> | undefined;
  const receiveRejectPacket = (notice: RejectPacketReady, expected: LocalV2DagLambdaDispatchPayload) => {
    earlyRejectPacket = startRejectPacketVerification(notice, expected, {
      awsRegion: payload.awsRegion, s3GetClient: evidenceReader, signal: postRefusalAbortController.signal,
    });
    void earlyRejectPacket?.verified.catch(() => undefined);
  };
  let rejectContinuation: "aria_label" | "onetrust_native" | undefined;
  let dedicatedRejectReleased = false;
  const postRefusalAbortController = new AbortController();
  postRefusalAbortController.signal.addEventListener("abort", () => {
    postRefusalState.error = postRefusalState.cancelledNoReject
      ? postRefusalState.dispatchStartedAtMs === undefined && !postRefusalState.passiveCoverageLimited ? "reject_control_not_observed" : "reject_path_incomplete_at_passive_barrier"
      : "reject_path_exceeded_post_primary_join_budget";
    postRefusalState.outcomeObservedAtMs = Date.now();
    postRefusalState.settled = true;
    postRefusalState.timedOut = !postRefusalState.cancelledNoReject;
  }, { once: true });
  if (isPostRefusalRejectWorkerEnabled(payload)) {
    postRefusalState.started = true;
    const postRefusalWorkerSignal = options.signal
      ? AbortSignal.any([options.signal, postRefusalAbortController.signal])
      : postRefusalAbortController.signal;
    postRefusalWorkerPromise = waitForPostActionDispatchDelay(
      actionDispatchDelayMs("reject", payload.postRefusalObservation?.dispatchDelayMs, POST_REFUSAL_REJECT_WORKER_DEFAULT_DISPATCH_DELAY_MS),
      postRefusalWorkerSignal,
    )
      .then(async () => {
        const preparationId = usePreparedReject ? newRejectPreparationId() : undefined;
        const prepared = preparationId ? invokeLocalV2DagLambdaWorker({
          lambdaClient:options.lambdaClient, parentPayload:payload,parentScanId:payload.scanId,
          signal:postRefusalWorkerSignal,rejectPreparationId:preparationId,workerLane:"reject_observation",
        }) : undefined;
        let preparationError: unknown;
        void prepared?.catch(error => { preparationError = error; });
        const decision = enforced.reject ? await rejectProofReady : undefined;
        const proof = decision?.outcome === "qualified" ? {...decision,scanId:payload.scanId} : undefined;

        try {
          postRefusalWorkerSignal.throwIfAborted();
          const nowMs = Date.now();
          const scopedWindow = proof && scopedConsentActionWindowMs("reject", proof.exactSelector, proof.binding);
          if (scopedWindow && !prepared && nowMs < Math.min(proof.expiresAtMs, consentGateDispatchDeadlineMs.reject) &&
              rejectFirstLayerProofMatches(proof, payload.scanId, payload.targetUrl, consentParentSha256, nowMs)) {
            preparations.observe("reject");
          }
          const preparedLane = preparations.decide("reject");
          if (enforced.reject && (nowMs >= consentGateDispatchDeadlineMs.reject || !(rejectFirstLayerProofMatches(proof,payload.scanId,payload.targetUrl,consentParentSha256,nowMs)))) {
            await preparedLane?.decline().catch(() => undefined);
            gateDeclines.reject = decision?.outcome === "blocked" ? decision.reason :
              decision?.outcome === "qualified" ? "proof_expired" : "source_unavailable";
            postRefusalState.error = gateDeclines.reject;
            postRefusalState.outcomeObservedAtMs = nowMs;
            postRefusalState.settled = true;
            return undefined;
          }
          if (preparationError) throw preparationError;
          if (preparedLane && proof) {
            preparedActionWindows.reject = scopedWindow;
            const released = await preparedLane.release(proof, () => preparedReleaseDeadline("reject", POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS), renewed => {
              dispatchedProofs.reject = renewed;
              postRefusalState.dispatchStartedAtMs = renewed.issuedAtMs;
            });
            if (released) {
              dedicatedRejectReleased = true;
              return preparedLane.result;
            }
            delete preparedActionWindows.reject;
            if (Date.now() >= Math.min(proof.expiresAtMs, consentGateDispatchDeadlineMs.reject)) throw new Error("action_release_expired");
          }
          if (proof && !preparationId && payload.postRefusalObservation?.observationWindowMs === DEDICATED_REJECT_OBSERVATION_WINDOW_MS) {
            rejectContinuation = proof.binding.labelSource === "aria_label" ? "aria_label" :
              proof.exactSelector === "#onetrust-reject-all-handler" ? "onetrust_native" : undefined;
          }
          postRefusalState.dispatchStartedAtMs = Date.now();
          if (preparationId && proof && prepared && sendRejectProof) {
            await sendRejectProof({
              scanId: payload.scanId, targetUrl: payload.targetUrl,
              parentDispatchSha256: consentParentSha256, preparationId,
            }, proof, postRefusalWorkerSignal);
            return prepared;
          }
          return invokeLocalV2DagLambdaWorker({
            lambdaClient: options.lambdaClient,
            parentPayload: payload,
            parentScanId: payload.scanId,
            signal: postRefusalWorkerSignal,
            ...(proof ? {rejectFirstLayerProof:proof} : {}),
            ...(proof && useCloudConsentHandoff ? { onRejectPacketReady: receiveRejectPacket } : {}),
            workerLane: "reject_observation",
          });
        } finally {
          finishRejectRelease?.();
        }
      })
      .then((result) => {
        if (!result) return;
        // RequestResponse cancellation stops the coordinator from accepting a
        // late lane result, but AWS may still finish an already-running worker.
        // Never let that late response reopen a terminal no-Reject or timeout
        // decision, and never give it an independent publication path.
        if (postRefusalState.cancelledNoReject || postRefusalState.timedOut) return;
        postRefusalState.result = result;
        postRefusalState.workerReturnedAtMs = Date.now();
        postRefusalState.outcomeObservedAtMs = postRefusalState.workerReturnedAtMs;
        postRefusalState.settled = true;
      })
      .catch((error) => {
        finishRejectRelease?.();
        if (postRefusalState.timedOut || postRefusalState.cancelledNoReject) return;
        postRefusalState.error = error instanceof Error ? error.message : String(error);
        postRefusalState.outcomeObservedAtMs = Date.now();
        postRefusalState.settled = true;
        console.warn("[v2-lambda-post-refusal] worker failed closed", {
          error: postRefusalState.error,
          scanId: payload.scanId,
        });
      });
  }
  const postAcceptState: {
    passiveAbsence: boolean;
    passiveCoverageLimited?: boolean;
    cancelledNoAccept: boolean;
    dispatchStartedAtMs?: number;
    error?: string;
    outcomeObservedAtMs?: number;
    workerReturnedAtMs?: number;
    result?: LocalV2DagLambdaShardResult;
    settled: boolean;
    started: boolean;
    timedOut: boolean;
  } = { passiveAbsence: false, cancelledNoAccept: false, settled: false, started: false, timedOut: false };
  let postAcceptWorkerPromise: Promise<void> | undefined;
  const postAcceptAbortController = new AbortController();
  postAcceptAbortController.signal.addEventListener("abort", () => {
    postAcceptState.error = postAcceptState.cancelledNoAccept
      ? postAcceptState.dispatchStartedAtMs === undefined && !postAcceptState.passiveCoverageLimited ? "accept_control_not_observed" : "accept_path_incomplete_at_passive_barrier"
      : "accept_path_exceeded_post_primary_join_budget";
    postAcceptState.outcomeObservedAtMs = Date.now();
    postAcceptState.settled = true;
    postAcceptState.timedOut = !postAcceptState.cancelledNoAccept;
  }, { once: true });
  if (isPostAcceptWorkerEnabled(payload)) {
    postAcceptState.started = true;
    const postAcceptWorkerSignal = options.signal
      ? AbortSignal.any([options.signal, postAcceptAbortController.signal])
      : postAcceptAbortController.signal;
    postAcceptWorkerPromise = waitForPostActionDispatchDelay(
      actionDispatchDelayMs("accept", payload.postAcceptObservation?.dispatchDelayMs, POST_ACCEPT_WORKER_DEFAULT_DISPATCH_DELAY_MS),
      postAcceptWorkerSignal,
    )
      .then(async () => {
        const decision = enforced.accept ? (await consentProofReady)?.accept : undefined;
        const proof = decision?.outcome === "qualified" ? decision.proof : undefined;

        postAcceptWorkerSignal.throwIfAborted();
        const nowMs = Date.now();
        const scopedWindow = proof && scopedConsentActionWindowMs("accept", proof.exactSelector, proof);
        if (scopedWindow && proof.parentDispatchSha256 === consentParentSha256 &&
            nowMs < Math.min(proof.expiresAtMs, consentGateDispatchDeadlineMs.accept) &&
            acceptFirstLayerProofMatches(proof, payload.scanId, payload.targetUrl, nowMs)) {
          preparations.observe("accept");
        }
        const preparedLane = preparations.decide("accept");
        if (enforced.accept && (nowMs >= consentGateDispatchDeadlineMs.accept || !(proof?.exactSelector && proof.parentDispatchSha256 === consentParentSha256 &&
            acceptFirstLayerProofMatches(proof,payload.scanId,payload.targetUrl,nowMs)))) {
          await preparedLane?.decline().catch(() => undefined);
          gateDeclines.accept = decision?.outcome === "blocked" ? decision.reason :
            decision?.outcome === "qualified" ? "proof_expired" : "source_unavailable";
          postAcceptState.error = gateDeclines.accept;
          postAcceptState.outcomeObservedAtMs = nowMs;
          postAcceptState.settled = true;
          return undefined;
        }
        if (preparedLane && proof) {
          preparedActionWindows.accept = scopedWindow;
          const released = await preparedLane.release(proof, () => preparedReleaseDeadline("accept", POST_ACCEPT_WORKER_MAX_TAIL_WAIT_MS), renewed => {
            dispatchedProofs.accept = renewed;
            postAcceptState.dispatchStartedAtMs = renewed.issuedAtMs;
          });
          if (released) return preparedLane.result;
          delete preparedActionWindows.accept;
          if (Date.now() >= Math.min(proof.expiresAtMs, consentGateDispatchDeadlineMs.accept)) throw new Error("action_release_expired");
        }
        postAcceptState.dispatchStartedAtMs = Date.now();
        return invokeLocalV2DagLambdaWorker({
          lambdaClient: options.lambdaClient,
          parentPayload: payload,
          parentScanId: payload.scanId,
          signal: postAcceptWorkerSignal,
          ...(proof ? {acceptFirstLayerProof:proof} : {}),
          workerLane: "accept_observation",
        });
      })
      .then((result) => {
        if (!result) return;
        if (postAcceptState.cancelledNoAccept || postAcceptState.timedOut) return;
        postAcceptState.result = result;
        postAcceptState.workerReturnedAtMs = Date.now();
        postAcceptState.outcomeObservedAtMs = postAcceptState.workerReturnedAtMs;
        postAcceptState.settled = true;
      })
      .catch((error) => {
        if (postAcceptState.timedOut || postAcceptState.cancelledNoAccept) return;
        postAcceptState.error = error instanceof Error ? error.message : String(error);
        postAcceptState.outcomeObservedAtMs = Date.now();
        postAcceptState.settled = true;
        console.warn("[v2-lambda-post-accept] worker failed closed", {
          error: postAcceptState.error,
          scanId: payload.scanId,
        });
      });
  }
  const shadowChannels = {
    accept: enforced.accept || isPostAcceptWorkerEnabled(payload) && productionConsentGateShadowEnabled(payload, "accept"),
    reject: enforced.reject || isPostRefusalRejectWorkerEnabled(payload) && productionConsentGateShadowEnabled(payload, "reject"),
  };
  const useCloudConsentHandoff = (enforced.reject || enforced.accept) && !options.lambdaClient;
  const sharedEvidenceStore = useCloudConsentHandoff && !options.s3GetClient
    ? localV2DagLambdaS3Client(payload.awsRegion) : undefined;
  const evidenceReader = options.s3GetClient ?? sharedEvidenceStore;
  const streamReader = options.s3GetClient ?? (sharedEvidenceStore
    ? localV2DagLambdaS3Client(payload.awsRegion,1,sharedEvidenceStore.config.requestHandler) : undefined);
  let streamedConsent: { receipt: LocalConsentEvidenceReady; verified: ReturnType<typeof readConsentEvidenceReady> } | undefined;
  let earlyAccept: ReturnType<typeof evaluateConsentGateShadow>["accept"];
  let earlyReject: ReturnType<typeof evaluateConsentGateShadow>["reject"];
  const receiveConsentEvidence = (receipt: LocalConsentEvidenceReady, expected: LocalV2DagLambdaDispatchPayload) => {
    if (!receipt.bundle || !receipt.geometry) throw new Error("Consent worker early notice is incomplete.");
    const verified = readConsentEvidenceReady({
      receipt, expected, signal: options.signal,
      s3GetClient: streamReader!,
    }, true).then(evidence => {
      if (!options.signal?.aborted) {
        const decisions = evaluateConsentGateShadow({
          ...evidence, channels: { accept: enforced.accept && !usePreparedReject, reject: enforced.reject },
          scanId: expected.scanId, targetUrl: expected.targetUrl, parentDispatchSha256: expected.parentDispatchSha256!,
          nowMs: Date.now(), deadlineAtMs: options.deadlineAtMs ?? Infinity,
        });
        if (decisions.accept?.outcome === "qualified") {
          earlyAccept = decisions.accept;
          resolveConsentProof({ accept: earlyAccept });
        }
        const decision = decisions.reject;
        if (decision?.outcome === "qualified") {
          earlyReject = decision;
          resolveRejectProof(decision);
          console.info(JSON.stringify({
            event:"consent_evidence_ready.v1", scanId:expected.scanId,
            issuedAtMs:decision.issuedAtMs, sourceSha256:decision.binding.sourceSha256,
          }));
        }
      }
      return evidence;
    });
    void verified.catch(() => undefined);
    streamedConsent = { receipt, verified };
  };
  if (useCloudConsentHandoff && !usePreparedReject) setImmediate(() => {
    if (!options.signal?.aborted) warmRejectPreparationClassifier();
  });
  let shadowConsentResult: LocalV2DagLambdaShardResult | undefined;
  let earlyConsentMirror: ReturnType<typeof mirrorWorkerArtifactsIntoFinalArtifactRoot> | undefined;
  let shadowPassive: ReturnType<typeof evaluateConsentGateShadow> | undefined;
  const considerConsentShadow = (result: LocalV2DagLambdaShardResult) => {
    if (!(shadowChannels.accept || shadowChannels.reject) || shadowConsentResult ||
        result.workerLane !== "consent_proof" || result.status !== "completed" ||
        result.scanId !== payload.scanId || options.signal?.aborted) return;
    const parentDispatchSha256 = postRefusalParentDispatchSha256(payload);
    const sourceSha256 = result.artifactMetadata?.scanArtifactUri?.sha256;
    if (result.parentDispatchSha256 !== parentDispatchSha256 || !sourceSha256) return;
    shadowConsentResult = result;
    const streamed = streamedConsent;
    if (streamed && (result.artifactPointers?.scanArtifactUri !== streamed.receipt.bundle.uri ||
        sourceSha256 !== streamed.receipt.bundle.sha256 ||
        result.artifactMetadata?.scanArtifactUri?.sizeBytes !== streamed.receipt.bundle.sizeBytes ||
        result.consentGeometry?.uri !== streamed.receipt.geometry.uri ||
        result.consentGeometry.sha256 !== streamed.receipt.geometry.sha256 ||
        result.consentGeometry.sizeBytes !== streamed.receipt.geometry.sizeBytes)) {
      throw new Error("Consent worker terminal evidence changed after its early notice.");
    }
    const readBundle = () => readLocalV2DagLambdaWorkerBundle(result, {
      awsRegion:payload.awsRegion, s3GetClient:options.s3GetClient,
    });
    const read = earlyConsentReads.get(result) ?? (streamed
      ? streamed.verified.then(evidence => evidence.bundle, readBundle) : readBundle());
    earlyConsentReads.set(result, read);
    let deliverGeometry!: (geometry?: AcceptFirstLayerGeometrySource) => void;
    const geometryReady = new Promise<AcceptFirstLayerGeometrySource | undefined>(resolve => {
      deliverGeometry = resolve;
    });
    const expectedConsentRoot = enforced.reject && result.consentGeometry
      ? `${s3Uri(requireArtifactBucket(), artifactKeyPrefix(payload))}/lanes/consent_proof`
      : undefined;
    earlyConsentMirror = mirrorWorkerArtifactsIntoFinalArtifactRoot({
      artifactRoot, awsRegion:payload.awsRegion, s3GetClient:options.s3GetClient,
      workerResults:[result],
      shadowGeometry:{result,targetUrl:payload.targetUrl,onVerified:deliverGeometry,
        ...(streamed ? { readGeometry: streamed.verified.then(evidence => evidence.geometry, () => undefined) } : {}),
        ...(expectedConsentRoot ? { expectedConsentRoot } : {})},
    });
    // Artifact publication still waits for every mirror. Dispatch proof only
    // needs the verified original bundle and its exact geometry bytes.
    void earlyConsentMirror.then(deliverGeometry, () => deliverGeometry());
    void Promise.all([read, geometryReady]).then(async ([bundle, geometry]) => {
      if (!bundle || options.signal?.aborted) return;
      const input = {
        channels:shadowChannels, bundle, scanId:payload.scanId, targetUrl:payload.targetUrl,
        sourceSha256, parentDispatchSha256, nowMs:Date.now(), deadlineAtMs:options.deadlineAtMs ?? Infinity, geometry,
      };
      const reusableAccept = earlyAccept?.outcome === "qualified" && geometry?.sha256 === earlyAccept.proof.geometrySha256 &&
        sourceSha256 === earlyAccept.proof.sourceSha256 ? earlyAccept : undefined;
      if (reusableAccept) input.channels = {...input.channels, accept: false};
      shadowPassive = earlyReject?.outcome === "qualified" &&
          geometry?.sha256 === earlyReject.binding.geometrySha256 && sourceSha256 === earlyReject.binding.sourceSha256
        ? { ...evaluateConsentGateShadow({...input,channels:{...input.channels,reject:false}}), reject:earlyReject }
        : usePreparedReject
        ? await evaluatePreparationGateRejectFirst(input, partial => {
            shadowPassive = partial;
            resolveRejectProof(partial.reject);
            return rejectReleaseSettled && withHandlerSafetyTimeout(
              rejectReleaseSettled, REJECT_PREPARATION_RELEASE_TIMEOUT_MS,
            ).catch(() => undefined);
          }, options.signal)
        : evaluateConsentGateShadow(input);
      if (reusableAccept) shadowPassive.accept = reusableAccept;
    }).catch(() => { /* Existing coordinator joins handle artifact failures. */ })
      .finally(() => {
        resolveRejectProof(shadowPassive?.reject);
        resolveConsentProof(shadowPassive);
      });
  };
  const workerResults = await timeLambdaPhase(phaseTimings, "worker_invocations", () =>
    invokeLocalV2DagLambdaWorkers({
      inlineConsentBrowser: options.inlineConsentBrowser,
      lambdaClient: options.lambdaClient,
      ...(useCloudConsentHandoff ? { onConsentEvidenceReady:receiveConsentEvidence } : {}),
      onWorkerResult: (result) => {
        considerConsentShadow(result);
        considerConditionalOptOut(result);
        if (
          result.workerLane !== "consent_proof" ||
          !result.consentRejectAvailability
        ) return;
        // Passive uncertainty is a coverage limitation, never proof of absence.
        // Preserve the old work ceiling while retaining already-returned action evidence.
        for (const [state, controller, limited, action] of [
          [postRefusalState, postRefusalAbortController, result.consentRejectAvailability.rejectPassiveBarrierOnly, "reject"],
          [postAcceptState, postAcceptAbortController, result.consentRejectAvailability.acceptPassiveBarrierOnly, "accept"],
        ] as const) {
          if (enforced[action] || discoveryActions[action] || !limited || !state.started || state.settled) continue;
          state.passiveCoverageLimited = true;
          if (actionLanePassiveAbsenceDisposition({ ...state, passiveBarrierReached: false }) === "cancel_not_dispatched") {
            if (action === "reject") postRefusalState.cancelledNoReject = true;
            else postAcceptState.cancelledNoAccept = true;
            controller.abort(new Error(`${action}_path_incomplete_at_passive_barrier`));
          }
        }
        if (!enforced.reject && !discoveryActions.reject && postRefusalState.started && !postRefusalState.cancelledNoReject && !postRefusalState.timedOut) {
          const returnedRejectStatus = postRefusalState.result?.postRefusalEvidence?.status;
          const rejectActionMayHaveDispatched = returnedRejectStatus !== undefined &&
            returnedRejectStatus !== "not_attempted" &&
            returnedRejectStatus !== "unsupported";
          const cancellation = decidePostRefusalCooperativeAbort({
            consentInventoryComplete: result.consentRejectAvailability.inventoryComplete,
            necessaryOnlyRejectEquivalentObserved:
              result.consentRejectAvailability.necessaryOnlyRejectEquivalentObserved,
            rejectControlObserved: result.consentRejectAvailability.rejectControlObserved,
            rejectActionDispatched: rejectActionMayHaveDispatched,
          });
          if (cancellation.abortRequested) {
            postRefusalState.passiveAbsence = true;
            // A launched worker is a separate browser session; its own result
            // can still arrive while the required passive lanes are running.
            if (actionLanePassiveAbsenceDisposition({ ...postRefusalState, passiveBarrierReached: false }) === "cancel_not_dispatched") {
              postRefusalState.cancelledNoReject = true;
              postRefusalAbortController.abort(new Error(cancellation.reason));
            }
            console.info("[v2-lambda-post-refusal] passive absence reconciled", {
              disposition: actionLanePassiveAbsenceDisposition({ ...postRefusalState, passiveBarrierReached: false }),
              reason: cancellation.reason,
              scanId: payload.scanId,
            });
          }
        }
        if (
          !enforced.accept && !discoveryActions.accept && postAcceptState.started &&
          !postAcceptState.cancelledNoAccept &&
          !postAcceptState.timedOut &&
          result.consentRejectAvailability.inventoryComplete &&
          !result.consentRejectAvailability.acceptControlObserved
        ) {
          const returnedAcceptStatus = postAcceptState.result?.postAcceptEvidence?.status;
          const acceptActionMayHaveDispatched = returnedAcceptStatus !== undefined &&
            returnedAcceptStatus !== "not_attempted" &&
            returnedAcceptStatus !== "unsupported";
          if (!acceptActionMayHaveDispatched) {
            postAcceptState.passiveAbsence = true;
            if (actionLanePassiveAbsenceDisposition({ ...postAcceptState, passiveBarrierReached: false }) === "cancel_not_dispatched") {
              postAcceptState.cancelledNoAccept = true;
              postAcceptAbortController.abort(new Error("accept_control_not_observed"));
            }
            console.info("[v2-lambda-post-accept] passive absence reconciled", {
              disposition: actionLanePassiveAbsenceDisposition({ ...postAcceptState, passiveBarrierReached: false }),
              reason: "accept_control_not_observed",
              scanId: payload.scanId,
            });
          }
        }
      },
      parentPayload: payload,
      parentScanId: payload.scanId,
      workerLanes: evidenceWorkerLanes,
      signal: options.signal,
    }).catch(async (error: unknown) => {
      optOutClosed=true;optOutController.abort();
      if (error instanceof PassiveLaneFailure) {
        error.terminalLaneEvidence = await retainFailedTerminalLaneEvidence(error.results, payload.scanId, {
          awsRegion: payload.awsRegion, s3GetClient: options.s3GetClient,
        });
      }
      throw error;
    })
  );
  const passiveLaneBarrierCompletedAtMs = Date.now();
  consentGateDispatchDeadlineMs.accept = Math.min(consentGateDispatchDeadlineMs.accept,passiveLaneBarrierCompletedAtMs+POST_ACCEPT_WORKER_MAX_TAIL_WAIT_MS);
  consentGateDispatchDeadlineMs.reject = Math.min(consentGateDispatchDeadlineMs.reject,passiveLaneBarrierCompletedAtMs+POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS);
  if (!shadowConsentResult) {
    resolveRejectProof();
    resolveConsentProof();
  }

  const workerBundles = await timeLambdaPhase(phaseTimings, "worker_bundle_download", async () => {
    const settled = await Promise.allSettled(workerResults.map((result) => earlyConsentReads.get(result) ?? readLocalV2DagLambdaWorkerBundle(result, {
      awsRegion: payload.awsRegion, s3GetClient: options.s3GetClient,
    })));
    const failed = settled.find(r => r.status === "rejected");
    if (failed?.status === "rejected") {
      optOutClosed = true;
      optOutController.abort();
      const results = workerResults.map((r, i) => settled[i]?.status === "rejected" ? { ...r, status: "failed" as const } : r);
      const error = new PassiveLaneFailure("Required passive worker artifact could not be verified.", results);
      error.terminalLaneEvidence = await retainFailedTerminalLaneEvidence(results, payload.scanId, { awsRegion: payload.awsRegion, s3GetClient: options.s3GetClient });
      throw error;
    }
    return settled.map(r => r.status === "fulfilled" ? r.value : undefined);
  });
  // Worker artifacts are already durable and checksum-addressed in S3. Mirror
  // their bounded auxiliary files into the final retained root concurrently
  // with typed bundle verification/merge, then join before the single final
  // artifact publication. This removes copy latency from the serial critical
  // path without omitting or weakening retained evidence.
  const workerAuxiliaryMirrorOutcomePromise = timeLambdaPhase(phaseTimings, "worker_auxiliary_mirror", async () => {
    await Promise.all([earlyConsentMirror, mirrorWorkerArtifactsIntoFinalArtifactRoot({
      artifactRoot, awsRegion:payload.awsRegion, s3GetClient:options.s3GetClient,
      workerResults:workerResults.filter(result => result !== shadowConsentResult),
    })]);
  }).then(
    () => ({ status: "fulfilled" as const }),
    (error: unknown) => ({ error, status: "rejected" as const }),
  );
  const bundlesByLane = new Map(workerResults.map((result, index) => [
    result.workerLane,
    workerBundles[index],
  ]));
  const consentProofBundle = bundlesByLane.get("consent_proof");
  const runtimeEvidenceBundle = bundlesByLane.get("runtime_evidence");
  const policyEvidenceBundle = bundlesByLane.get("policy_evidence");
  const gpcObservationBundle = bundlesByLane.get("gpc_observation");
  if (!consentProofBundle || !runtimeEvidenceBundle || !policyEvidenceBundle) {
    throw new Error("Three-lane Lambda evidence merge requires consent, runtime, and policy worker bundles.");
  }
  if (runtimeEvidenceBundle.screenshots.some(shot => shot.artifactId === RUNTIME_VIEWPORT_ID)) {
    const mirror = await workerAuxiliaryMirrorOutcomePromise;
    if (mirror.status === "rejected") throw mirror.error;
  }
  let bundle = await timeLambdaPhase(phaseTimings, "evidence_lane_bundle_merge", async () =>
    mergeLocalV2DagLambdaEvidenceLaneBundles({
      artifactRoot,
      consentProof: consentProofBundle,
      policyEvidence: policyEvidenceBundle,
      runtimeEvidence: runtimeEvidenceBundle,
      runtimeEvidenceSource: (() => {
        const bytes = verifiedGpcWorkerBytes.get(runtimeEvidenceBundle);
        if (!bytes) throw new Error("Runtime clock preservation requires verified original worker bytes.");
        return { sha256: createHash("sha256").update(bytes).digest("hex"), sizeBytes: bytes.length };
      })(),
      scanId: payload.scanId,
      runtimeGraph: payload.runtimeGraph,
    })
  );
  const workerAuxiliaryMirrorOutcome = await workerAuxiliaryMirrorOutcomePromise;
  if (workerAuxiliaryMirrorOutcome.status === "rejected") throw workerAuxiliaryMirrorOutcome.error;
  try {
    assertOriginalRuntimeVisitForReport(runtimeEvidenceBundle, bundle);
  } catch (cause) {
    postAcceptAbortController.abort(cause);
    postRefusalAbortController.abort(cause);
    preferenceController.abort(cause);
    optOutController.abort(cause);
    const error = new OriginalRuntimeVisitFailure("The starting page could not be verified, so a report could not be generated.", workerResults);
    // Reuse the already verified downloads. A non-reportable visit must not
    // trigger another read, invocation, retry or independent publication.
    error.terminalLaneEvidence = terminalLaneEvidenceSchema.parse({
      contractVersion: "certscore.failed-terminal-lane-evidence.v2", scanId: payload.scanId,
      mode: "internal_only", productionProjectable: false, scoreEffect: "none",
      runtimeVisitEligibility: buildRuntimeVisitEligibilityDiagnostic(runtimeEvidenceBundle),
      lanes: workerResults.map((result, index) => ({
        lane: result.workerLane,
        status: workerBundles[index] ? "verified_retained" : result.status === "failed" ? "failed" : "unverifiable",
        source: workerBundles[index] ? { uri: result.artifactPointers?.scanArtifactUri, ...result.artifactMetadata?.scanArtifactUri } : null,
      })),
    });
    throw error;
  }
  const homepageIndividualSelection = payload.resourceInventoryCrawl &&
    payload.targetEnvironment === "local" && process.env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION === "1" &&
    payload.scanId === process.env.CERTSCORE_LOCAL_INDIVIDUAL_SELECTION_SCAN_ID &&
    runtimeEvidenceBundle.resourceInventoryContext?.finalUrl === payload.targetUrl &&
    getUsableRuntimeVisitSnapshot(runtimeEvidenceBundle, runtimeEvidenceBundle.domSnapshots)?.url === payload.targetUrl
    ? import("./full-site-privacy.js").then(({ runHomepageIndividualSelection }) => runHomepageIndividualSelection(
      payload.scanId, payload.targetUrl, options.signal ?? new AbortController().signal,
    )).catch((error: unknown) => {
      console.warn("[full-site] Individual selection unavailable", { reason: error instanceof Error ? error.name : "unknown" });
      return undefined;
    })
    : undefined;
  const homepageCrossPageReject = payload.resourceInventoryCrawl &&
    (process.env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID === payload.scanId ||
      payload.targetUrl === ERGOVERITAS_HOMEPAGE && !!process.env.AWS_LAMBDA_RUNTIME_API)
    ? import("./full-site-privacy.js").then(({ runHomepageCrossPageRejectLane }) => runHomepageCrossPageRejectLane({
      parentScanId: payload.scanId, url: payload.targetUrl, region: payload.awsRegion, profile: payload.profile,
      finalUrl: runtimeEvidenceBundle.resourceInventoryContext?.finalUrl ?? null,
      configurationHash: runtimeEvidenceBundle.resourceInventoryContext?.configurationHash,
      baselineVerified: !((bundle.scanNoGoAssessment ?? bundle.scan_no_go_assessment)?.decision === "no_go") &&
        getUsableRuntimeVisitSnapshot(runtimeEvidenceBundle, runtimeEvidenceBundle.domSnapshots)?.url === runtimeEvidenceBundle.resourceInventoryContext?.finalUrl,
      bucket: requireArtifactBucket(), deadline: Math.min(Date.now() + 36_000, (options.deadlineAtMs ?? Infinity) - 1_000),
    }, options.signal ?? new AbortController().signal,
    payload.targetEnvironment === "local" && process.env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION === "1" &&
      !process.env.AWS_LAMBDA_RUNTIME_API ? "local" : "aws")).catch((error: unknown) => {
      console.warn("[full-site] homepage cross-page Reject unavailable", { reason: error instanceof Error ? error.name : "unknown" });
      return undefined;
    })
    : undefined;
  if (payload.gpcObservation?.enabled === true) {
    const baselineResult = workerResults.find((result) => result.workerLane === "runtime_evidence");
    const gpcResult = workerResults.find((result) => result.workerLane === "gpc_observation");
    const policyResult = workerResults.find((result) => result.workerLane === "policy_evidence");
    if (!baselineResult) throw new Error("GPC comparison requires a verified runtime baseline.");
    const verifiedWorkerArtifact = (
      result: LocalV2DagLambdaShardResult,
      lane: "runtime_evidence" | "gpc_observation" | "policy_evidence",
    ) => {
      const uri = result.artifactPointers?.scanArtifactUri;
      const metadata = result.artifactMetadata?.scanArtifactUri;
      if (!uri || !metadata?.sha256 || !Number.isFinite(metadata.sizeBytes)) {
        throw new Error(`GPC comparison requires a verified ${lane} CanonicalEvidenceBundle pointer.`);
      }
      return { uri, sha256: metadata.sha256, sizeBytes: metadata.sizeBytes };
    };
    const verifiedGpc = gpcResult?.status === "completed" ? gpcObservationBundle : undefined;
    const gpcGraphs = verifiedGpc ? verifyLaneRuntimeGraph(verifiedGpc, payload.scanId, "gpc", payload.runtimeGraph)
      : { graphs: [], diagnostics: [] };
    const gpcResponseAssessment = buildGpcProductionAssessment({
      scanId: payload.scanId,
      propertySource: policyResult && verifiedGpcWorkerBytes.has(policyEvidenceBundle) ? {
        bytes: verifiedGpcWorkerBytes.get(policyEvidenceBundle)!, pointer: verifiedWorkerArtifact(policyResult, "policy_evidence"),
      } : undefined,
      source: verifiedGpc && gpcResult && verifiedGpcWorkerBytes.has(verifiedGpc) ? {
        bytes: verifiedGpcWorkerBytes.get(verifiedGpc)!, pointer: verifiedWorkerArtifact(gpcResult, "gpc_observation"),
      } : undefined,
      comparison: buildGpcResponseAssessment({
        baseline: runtimeEvidenceBundle,
        baselineArtifact: verifiedWorkerArtifact(baselineResult, "runtime_evidence"),
        gpc: verifiedGpc,
        gpcArtifact: verifiedGpc && gpcResult ? verifiedWorkerArtifact(gpcResult, "gpc_observation") : undefined,
        failureReason: gpcResult?.failureReason ?? (!verifiedGpc ? "gpc_worker_failed" : undefined),
      }),
    });
    const cmp = assessGpcCmpStateComparison({
      scanId: payload.scanId, targetUrl: payload.targetUrl,
      baseline: verifiedGpcWorkerBytes.has(runtimeEvidenceBundle) ? {
        bytes: verifiedGpcWorkerBytes.get(runtimeEvidenceBundle)!, pointer: verifiedWorkerArtifact(baselineResult, "runtime_evidence"),
      } : undefined,
      gpc: verifiedGpc && gpcResult && verifiedGpcWorkerBytes.has(verifiedGpc) ? {
        bytes: verifiedGpcWorkerBytes.get(verifiedGpc)!, pointer: verifiedWorkerArtifact(gpcResult, "gpc_observation"),
      } : undefined,
    });
    bundle = canonicalEvidenceBundleSchema.parse({
      ...bundle,
      runtimeEvidenceGraphs: [
        ...(bundle.runtimeEvidenceGraphs ?? []),
        ...gpcGraphs.graphs,
      ],
      runtimeEvidenceGraphDiagnostics: [...(bundle.runtimeEvidenceGraphDiagnostics ?? []), ...gpcGraphs.diagnostics],
      gpcMeasurementInventory: verifiedGpc && gpcResult && verifiedGpcWorkerBytes.has(verifiedGpc)
        ? buildGpcMeasurementInventory(verifiedGpc, verifiedWorkerArtifact(gpcResult, "gpc_observation").sha256, gpcResponseAssessment.observation) : undefined,
      gpcActivityComparison: buildGpcActivityComparison({
        scanId: payload.scanId,
        observation: gpcResponseAssessment.observation,
        baseline: verifiedGpcWorkerBytes.has(runtimeEvidenceBundle) ? {
          bytes: verifiedGpcWorkerBytes.get(runtimeEvidenceBundle)!, pointer: verifiedWorkerArtifact(baselineResult, "runtime_evidence"),
        } : undefined,
        gpc: verifiedGpc && gpcResult && verifiedGpcWorkerBytes.has(verifiedGpc) ? {
          bytes: verifiedGpcWorkerBytes.get(verifiedGpc)!, pointer: verifiedWorkerArtifact(gpcResult, "gpc_observation"),
        } : undefined,
      }),
      gpcCmpStateComparison: cmp.pair,
      gpcCmpPairBlocker: cmp.blocker,
      gpcResponseAssessment,
    });
  }
  // action_join_existing_work.v1: an already-invoked action may return while
  // required passive artifacts are downloaded, verified, merged and mirrored.
  // Freeze both lanes here, before any action join. Passive disagreement adds
  // no worker wait for legacy lanes: unfinished work is cancelled. Independent
  // discovery uses its existing join budget even when passive capture disagrees.
  // Returned results still require
  // ordinary packet verification within the original six/eight-second deadlines
  // measured from passiveLaneBarrierCompletedAtMs, never from this later point.
  for (const [state, controller, action] of [
    [postAcceptState, postAcceptAbortController, "accept"],
    [postRefusalState, postRefusalAbortController, "reject"],
  ] as const) {
    if ((state.passiveAbsence || state.passiveCoverageLimited) &&
        actionLanePassiveAbsenceDisposition({ ...state, passiveBarrierReached: true }) === "cancel_incomplete") {
      if (action === "accept") postAcceptState.cancelledNoAccept = true;
      else postRefusalState.cancelledNoReject = true;
      controller.abort(new Error(`${action}_path_incomplete_at_passive_barrier`));
    }
  }
  // Accept and Reject have independent absolute post-passive deadlines and
  // are joined concurrently, including packet verification. This prevents
  // either lane from consuming the other's bounded chance to retain an
  // already-terminal result. A verified exact click can extend the bounded
  // packet join for Accept and for a dedicated Reject lane.
  let joinedPostRefusalPacket: PostRefusalEvidencePacket | undefined;
  let joinedPostAcceptPacket: PostAcceptEvidencePacket | undefined;
  const acceptOuterDeadlineAtMs = discoveryActions.accept || enforced.accept && consentClickCheckpointEnabled(payload, "accept")
    ? options.deadlineAtMs ?? Infinity
    : Infinity;
  const acceptOuterTailWaitMs = Math.max(0, acceptOuterDeadlineAtMs - passiveLaneBarrierCompletedAtMs);
  const normalAcceptTailWaitMs = Math.min(preparedActionWindows.accept ?? POST_ACCEPT_WORKER_MAX_TAIL_WAIT_MS, acceptOuterTailWaitMs);
  let postAcceptMaxTailWaitMs = normalAcceptTailWaitMs;
  let acceptLateFormProgress: Promise<boolean> | undefined;
  let acceptWithdrawalProgress: Promise<boolean> | undefined;
  const awaitPostAcceptWithinTail = async (workerPromise: Promise<void>, workerAlreadySettled = false): Promise<boolean> => {
    if (postAcceptAbortController.signal.aborted || options.signal?.aborted) {
      void workerPromise.catch(() => undefined);
      return false;
    }
    const waitForAccept = (abortController: AbortController) => awaitPostRefusalWorkerWithinTailBudget({
      abortController,
      maxTailWaitMs: postAcceptMaxTailWaitMs,
      passiveLaneBarrierCompletedAtMs,
      workerAlreadySettled,
      workerPromise,
    });
    if (postAcceptMaxTailWaitMs === normalAcceptTailWaitMs) {
      if (await waitForAccept(new AbortController())) return true;
      if (options.signal?.aborted || Date.now() >= acceptOuterDeadlineAtMs) {
        postAcceptAbortController.abort(new Error("Accept Path exceeded its post-primary join budget."));
        return false;
      }
      // The legacy marker can be checked while the click-qualified packet joins.
      acceptLateFormProgress = verifiedPostAcceptLateFormProgress(payload, options.s3GetClient, options.signal);
      acceptWithdrawalProgress = verifiedPostAcceptProgress(payload, "WithdrawalProgress.json",
        "certscore.post_accept_withdrawal_progress.v1", options.s3GetClient, options.signal);
      const clickCutoff = passiveLaneBarrierCompletedAtMs + normalAcceptTailWaitMs;
      const activeProof = qualifiedForAction()?.accept;
      if (canReadClickCheckpoint("accept") && activeProof?.outcome === "qualified" &&
          activeProof.proof.expiresAtMs <= clickCutoff &&
          clickCutoff + ACCEPT_FINAL_CHECKPOINT_PROBE_DELAY_MS < acceptOuterDeadlineAtMs) {
        const controller = new AbortController();
        const signal = AbortSignal.any([controller.signal, clickCheckpointReadController.signal,
          ...(options.signal ? [options.signal] : [])]);
        // A click completed just before the cutoff can still be uploading its
        // receipt. Read once after the bounded write window and keep the
        // original cutoff for the click itself.
        const readDeadline = Math.min(acceptOuterDeadlineAtMs,
          clickCutoff + ACCEPT_FINAL_CHECKPOINT_PROBE_DELAY_MS + ACCEPT_FINAL_CHECKPOINT_READ_BUDGET_MS);
        try {
          await awaitPostRefusalWorkerWithinTailBudget({
            abortController: controller, passiveLaneBarrierCompletedAtMs,
            maxTailWaitMs: readDeadline - passiveLaneBarrierCompletedAtMs,
            workerPromise: (async () => {
              await waitForPostActionDispatchDelay(
                Math.max(0, clickCutoff + ACCEPT_FINAL_CHECKPOINT_PROBE_DELAY_MS - Date.now()), signal,
              ).catch(() => undefined);
              if (!signal.aborted) await readClickCheckpoint("accept", clickCutoff, readDeadline, signal);
            })(),
          });
        } finally {
          controller.abort();
        }
      }
      const checkpoint = verifiedClicks.accept?.checkpoint;
      if (checkpoint) {
        const additionalWaitMs = checkpoint.completedAtMs >= clickCutoff - ACCEPT_FINAL_CHECKPOINT_READ_BUDGET_MS
          ? ACCEPT_LATE_CHECKPOINT_PACKET_TAIL_MS
          : POST_ACCEPT_VERIFIED_CLICK_PACKET_ADDITIONAL_TAIL_WAIT_MS;
        postAcceptMaxTailWaitMs = Math.min(normalAcceptTailWaitMs + additionalWaitMs, acceptOuterTailWaitMs);
      }
    }
    if (acceptLateFormProgress && acceptWithdrawalProgress) {
      if (postAcceptMaxTailWaitMs > normalAcceptTailWaitMs && await waitForAccept(new AbortController())) return true;
      const [lateForm, initialWithdrawal] = await Promise.all([acceptLateFormProgress, acceptWithdrawalProgress]);
      acceptLateFormProgress = undefined;
      acceptWithdrawalProgress = undefined;
      const withdrawal = initialWithdrawal || (postAcceptMaxTailWaitMs > normalAcceptTailWaitMs &&
        await verifiedPostAcceptProgress(payload, "WithdrawalProgress.json",
          "certscore.post_accept_withdrawal_progress.v1", options.s3GetClient, options.signal));
      const lateFormTailWaitMs = Math.min(
        normalAcceptTailWaitMs + (withdrawal ? POST_ACCEPT_WITHDRAWAL_ADDITIONAL_TAIL_WAIT_MS
          : POST_ACCEPT_LATE_FORM_ADDITIONAL_TAIL_WAIT_MS), acceptOuterTailWaitMs,
      );
      if ((!lateForm && !withdrawal) || options.signal?.aborted || lateFormTailWaitMs <= postAcceptMaxTailWaitMs) {
        postAcceptAbortController.abort(new Error("Accept Path exceeded its post-primary join budget."));
        return false;
      }
      postAcceptMaxTailWaitMs = lateFormTailWaitMs;
    }
    return waitForAccept(postAcceptAbortController);
  };
  const initialRejectTailMs = preparedActionWindows.reject ?? POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS;
  let postRefusalMaxTailWaitMs = initialRejectTailMs;
  const readDedicatedRejectCheckpoint = enforced.reject && consentClickCheckpointEnabled(payload, "reject") &&
    payload.postRefusalObservation?.observationWindowMs === DEDICATED_REJECT_OBSERVATION_WINDOW_MS
    ? () => (dedicatedRejectReleased && !options.signal?.aborted ? verifiedClicks.reject?.checkpoint : undefined)
    : undefined;
  const awaitRejectWithinBarrier = async (workerPromise: Promise<void>, workerAlreadySettled?: boolean) => {
    const remaining = await awaitRejectWorkerWithLateClickAllowance({
      abortController: postRefusalAbortController, passiveLaneBarrierCompletedAtMs,
      maxTailWaitMs: postRefusalMaxTailWaitMs, initialTailMs: initialRejectTailMs, absoluteDeadlineAtMs: options.deadlineAtMs,
      inlineDispatch: rejectContinuation && postRefusalState.dispatchStartedAtMs !== undefined
        ? { kind: rejectContinuation, startedAtMs: postRefusalState.dispatchStartedAtMs } : undefined,
      verifiedClickAtMs: () => verifiedClicks.reject?.checkpoint.completedAtMs,
      readDedicatedRejectCheckpoint,
      workerPromise, workerAlreadySettled,
    });
    postRefusalMaxTailWaitMs = remaining.maxTailWaitMs;
    return remaining.completed;
  };
  let discoveredAccept: VerifiedWorkerDiscoveredClick | undefined;
  let discoveredReject: VerifiedWorkerDiscoveredClick | undefined;
  const verifyDiscoveredAction = (action: ActionLane, packet: PostAcceptEvidencePacket | PostRefusalEvidencePacket) => {
    const state = action === "accept" ? postAcceptState : postRefusalState;
    const tailMs = action === "accept" ? postAcceptMaxTailWaitMs : postRefusalMaxTailWaitMs;
    return readJoinedWorkerDiscoveredClick({ payload, action, packet, result: state.result,
      workerDispatchedAtMs: state.dispatchStartedAtMs, parentDispatchSha256: consentParentSha256,
      deadlineAtMs: Math.min(options.deadlineAtMs ?? Infinity, passiveLaneBarrierCompletedAtMs + tailMs),
      s3GetClient: evidenceReader, signal: options.signal });
  };
  const joinPostRefusalWithinBarrier = async (): Promise<boolean | null> => {
    if (!postRefusalWorkerPromise) return null;
    try {
      if (!postRefusalState.settled) {
        const workerCompleted = await timeLambdaPhase(
          phaseTimings,
          "post_refusal_barrier_join",
          () => awaitRejectWithinBarrier(postRefusalWorkerPromise!, postRefusalState.settled),
        );
        if (!workerCompleted) return false;
      }
      if (postRefusalState.cancelledNoReject || !postRefusalState.result) return true;
      let packet: PostRefusalEvidencePacket | undefined;
      const result = postRefusalState.result;
      const verification = earlyRejectPacket
        ? earlyRejectPacket.join(result)
        : readPostRefusalPacketFromArtifactResult(result, {
          awsRegion: payload.awsRegion, s3GetClient: evidenceReader, signal: postRefusalAbortController.signal,
          retainWorkerDiscoveredBytes: discoveryActions.reject,
        });
      // The phase samples memory asynchronously before joining. Observe an early
      // failure immediately and let the join report the original rejection.
      void verification.catch(() => undefined);
      const packetCompleted = await timeLambdaPhase(
        phaseTimings,
        "post_refusal_packet_join",
        () => awaitRejectWithinBarrier(verification.then(verifiedPacket => {
          packet = verifiedPacket;
        })),
      );
      if (packetCompleted && packet) {
        if (discoveryActions.reject && (packet.refusalRegistration.refusalExercised ||
            packet.interactionDiagnostics?.click.outcome === "completed" || packet.interactionDiagnostics?.click.outcome === "confirmed_after_error")) {
          discoveredReject = await verifyDiscoveredAction("reject", packet);
          if (!discoveredReject) throw new Error("Evidence validation failed: unverified worker reject receipt");
        }
        joinedPostRefusalPacket = packet;
      }
      return packetCompleted && Boolean(packet);
    } catch (error) {
      if (!postRefusalState.timedOut) {
        postRefusalState.error = error instanceof Error ? error.message : String(error);
      }
      return true;
    }
  };
  const joinPostAcceptWithinBarrier = async (): Promise<boolean | null> => {
    if (!postAcceptWorkerPromise) return null;
    try {
      if (!postAcceptState.settled) {
        const workerCompleted = await timeLambdaPhase(
          phaseTimings,
          "post_accept_barrier_join",
          () => awaitPostAcceptWithinTail(postAcceptWorkerPromise!, postAcceptState.settled),
        );
        if (!workerCompleted) return false;
      }
      if (postAcceptState.cancelledNoAccept || !postAcceptState.result) return true;
      let packet: PostAcceptEvidencePacket | undefined;
      const packetCompleted = await timeLambdaPhase(
        phaseTimings,
        "post_accept_packet_join",
        () => awaitPostAcceptWithinTail(readPostAcceptPacketFromArtifactResult(postAcceptState.result!, {
            awsRegion: payload.awsRegion,
            s3GetClient: options.s3GetClient,
            signal: postAcceptAbortController.signal,
            retainWorkerDiscoveredBytes: discoveryActions.accept,
          }).then((verifiedPacket) => {
            packet = verifiedPacket;
          })),
      );
      if (packetCompleted && packet) {
        if (discoveryActions.accept && (packet.acceptanceRegistration.acceptanceExercised ||
            packet.interactionDiagnostics?.click.outcome === "completed" || packet.interactionDiagnostics?.click.outcome === "confirmed_after_error")) {
          discoveredAccept = await verifyDiscoveredAction("accept", packet);
          if (!discoveredAccept) throw new Error("Evidence validation failed: unverified worker accept receipt");
        }
        joinedPostAcceptPacket = packet;
      }
      return packetCompleted && Boolean(packet);
    } catch (error) {
      if (!postAcceptState.timedOut) {
        postAcceptState.error = error instanceof Error ? error.message : String(error);
      }
      return true;
    }
  };
  const verifiedClicks: Partial<Record<ClickProofBinding["action"], {
    checkpoint: VerifiedConsentClickCheckpoint; receipt: VerifiedChoiceClickReceipt;
  }>> = {};
  const clickCheckpointReadController = new AbortController();
  const canReadClickCheckpoint = (action: ClickProofBinding["action"]) => {
    const state = action === "accept" ? postAcceptState : postRefusalState;
    const joined = action === "accept" ? joinedPostAcceptPacket : joinedPostRefusalPacket;
    const cancelled = action === "accept" ? postAcceptState.cancelledNoAccept : postRefusalState.cancelledNoReject;
    return enforced[action] && consentClickCheckpointEnabled(payload, action) &&
      !joined && !verifiedClicks[action] && state.dispatchStartedAtMs !== undefined && !cancelled && !options.signal?.aborted;
  };
  const readClickCheckpoint = async (
    action: ClickProofBinding["action"], completedBeforeMs: number, deadlineAtMs: number,
    readSignal = clickCheckpointReadController.signal,
  ) => {
    if (!canReadClickCheckpoint(action) || readSignal.aborted || Date.now() >= deadlineAtMs) return;
    const dispatchAt = (action === "accept" ? postAcceptState : postRefusalState).dispatchStartedAtMs!;
    let binding: ClickProofBinding | undefined;
    const passive = qualifiedForAction();
    if (action === "accept" && passive?.accept?.outcome === "qualified") {
      binding = { action, proof: passive.accept.proof };
    }
    if (action === "reject" && passive?.reject?.outcome === "qualified") {
      const proof = readRejectFirstLayerProof({ ...passive.reject, scanId: payload.scanId });
      if (proof) binding = { action, proof };
    }
    if (!binding) return;
    const boundProof = binding;
    const timeout = AbortSignal.timeout(Math.max(1, Math.min(500, deadlineAtMs - Date.now())));
    const signal = AbortSignal.any([readSignal, timeout, ...(options.signal ? [options.signal] : [])]);
    try {
      const response = await (options.s3GetClient ?? localV2DagLambdaS3Client(payload.awsRegion, 1)).send(new GetObjectCommand({
        Bucket: requireArtifactBucket(),
        Key: `${artifactKeyPrefix(payload)}/lanes/${action}_observation/${CONSENT_CLICK_CHECKPOINT_FILES[action]}`,
        Range: `bytes=0-${REJECT_CLICK_CHECKPOINT_MAX_BYTES - 1}`,
      }), { abortSignal: signal });
      if (!response.ContentLength || response.ContentLength > REJECT_CLICK_CHECKPOINT_MAX_BYTES ||
          response.ContentRange !== `bytes 0-${response.ContentLength - 1}/${response.ContentLength}`) return;
      const body = await streamToBuffer(response.Body);
      if (signal.aborted || body.length !== response.ContentLength) return;
      const verified = verifyConsentClickCheckpoint({
        body, metadataSha256: response.Metadata?.sha256, binding: boundProof,
        coordinatorDispatchAtMs: dispatchAt, verifiedAtMs: Date.now(), deadlineAtMs, completedBeforeMs,
      });
      if (verified) verifiedClicks[action] ??= {
        checkpoint: verified,
        receipt: {
          policyVersion: "verified_choice_click_receipt.v1",
          action,
          scanId: verified.scanId,
          requestedTargetSha256: boundProof.action === "accept"
            ? boundProof.proof.requestedTargetSha256 : boundProof.proof.binding.requestedTargetSha256,
          gateProofSha256: verified.gateProofSha256,
          receiptSha256: verified.receiptSha256,
          completedAtMs: verified.completedAtMs,
        },
      };
    } catch { /* A failed receipt read grants no additional join time. */ }
  };
  const scheduleClickCheckpointReads = (action: ClickProofBinding["action"], maxTailMs: number) => {
    if (!enforced[action] || !consentClickCheckpointEnabled(payload, action)) return [];
    const deadlineAtMs = Math.min(options.deadlineAtMs ?? Infinity, passiveLaneBarrierCompletedAtMs + maxTailMs);
    const read = () => { void readClickCheckpoint(action, deadlineAtMs, deadlineAtMs); };
    // A click can complete after the first read while its observation is still
    // running. Allow one final read inside the existing coordinator deadline.
    const remaining = deadlineAtMs - Date.now();
    if (remaining <= 0) return [];
    const leadTimes = remaining > 750 ? [750, 250] : [250];
    return leadTimes.map(leadMs => setTimeout(read, Math.max(0, remaining - leadMs)));
  };
  const clickCheckpointReadTimers = [
    ...scheduleClickCheckpointReads("accept", normalAcceptTailWaitMs),
    ...scheduleClickCheckpointReads("reject", initialRejectTailMs),
  ];
  const [postRefusalCompletedInsideBarrier, postAcceptCompletedInsideBarrier] = await Promise.all([
    joinPostRefusalWithinBarrier(),
    joinPostAcceptWithinBarrier(),
  ]).finally(() => {
    for (const timer of clickCheckpointReadTimers) clearTimeout(timer);
    clickCheckpointReadController.abort();
  });
  const acceptClickCheckpoint = verifiedClicks.accept?.checkpoint;
  const rejectClickCheckpoint = verifiedClicks.reject?.checkpoint;
  if (postRefusalCompletedInsideBarrier === false && !postRefusalState.cancelledNoReject) {
    postRefusalState.error = "reject_path_exceeded_post_primary_join_budget";
    postRefusalState.outcomeObservedAtMs = passiveLaneBarrierCompletedAtMs +
      postRefusalMaxTailWaitMs;
    postRefusalState.settled = true;
    postRefusalState.timedOut = true;
  }
  if (postAcceptCompletedInsideBarrier === false && !postAcceptState.cancelledNoAccept) {
    postAcceptState.error = "accept_path_exceeded_post_primary_join_budget";
    postAcceptState.outcomeObservedAtMs = passiveLaneBarrierCompletedAtMs +
      postAcceptMaxTailWaitMs;
    postAcceptState.settled = true;
    postAcceptState.timedOut = true;
  }
  let postRefusalJoin: "disabled" | "joined" | "failed" | "not_applicable" | "timed_out" =
    postRefusalState.started ? "failed" : "disabled";
  if (postRefusalState.cancelledNoReject) {
    postRefusalJoin = postRefusalState.dispatchStartedAtMs === undefined && !postRefusalState.passiveCoverageLimited ? "not_applicable" : "failed";
  } else if (postRefusalState.timedOut) {
    postRefusalJoin = "timed_out";
  } else if (joinedPostRefusalPacket) {
    postRefusalJoin = "joined";
  }
  if (postRefusalState.started) {
    const outcomeCompletedAt = joinedPostRefusalPacket?.completedAt ?? new Date().toISOString();
    bundle = canonicalEvidenceBundleSchema.parse({
      ...bundle,
      completedAt: latestIsoTimestamp(bundle.completedAt, outcomeCompletedAt),
      ...(joinedPostRefusalPacket ? { postRefusalEvidence: joinedPostRefusalPacket } : {}),
      postRefusalLaneOutcome: {
        contractVersion: "certscore.post_refusal_lane_outcome.v1",
        ...(!joinedPostRefusalPacket && rejectClickCheckpoint ? { verifiedClickReceipt: verifiedClicks.reject!.receipt } : {}),
        completedAt: outcomeCompletedAt,
        evidenceJoined: postRefusalJoin === "joined",
        maxTailWaitMs: postRefusalMaxTailWaitMs,
        status: postRefusalJoin,
        ...(postRefusalJoin === "failed" && postRefusalState.error?.includes("Evidence validation failed:")
          ? { failureReason: "evidence_validation_failed" } : {}),
        ...(postRefusalJoin === "timed_out"
          ? { limitationCode: "reject_path_timeout" }
          : postRefusalJoin === "not_applicable"
            ? { limitationCode: "reject_control_not_observed" }
          : postRefusalJoin === "failed"
            ? { limitationCode: postRefusalState.cancelledNoReject ? "reject_path_incomplete_at_passive_barrier" : "reject_path_worker_failed" }
            : {}),
      },
    });
  }
  let postAcceptJoin: "disabled" | "joined" | "failed" | "not_applicable" | "timed_out" =
    postAcceptState.started ? "failed" : "disabled";
  if (postAcceptState.cancelledNoAccept) {
    postAcceptJoin = postAcceptState.dispatchStartedAtMs === undefined && !postAcceptState.passiveCoverageLimited ? "not_applicable" : "failed";
  } else if (postAcceptState.timedOut) {
    postAcceptJoin = "timed_out";
  } else if (joinedPostAcceptPacket) {
    postAcceptJoin = "joined";
  }
  if (postAcceptState.started) {
    const outcomeCompletedAt = joinedPostAcceptPacket?.completedAt ?? new Date().toISOString();
    bundle = canonicalEvidenceBundleSchema.parse({
      ...bundle,
      completedAt: latestIsoTimestamp(bundle.completedAt, outcomeCompletedAt),
      ...(joinedPostAcceptPacket ? { postAcceptEvidence: joinedPostAcceptPacket } : {}),
      postAcceptLaneOutcome: {
        contractVersion: "certscore.post_accept_lane_outcome.v1",
        ...(!joinedPostAcceptPacket && acceptClickCheckpoint ? { verifiedClickReceipt: verifiedClicks.accept!.receipt } : {}),
        completedAt: outcomeCompletedAt,
        evidenceJoined: postAcceptJoin === "joined",
        maxTailWaitMs: postAcceptMaxTailWaitMs,
        status: postAcceptJoin,
        ...(postAcceptJoin === "timed_out"
          ? { limitationCode: "accept_path_timeout" }
          : postAcceptJoin === "not_applicable"
            ? { limitationCode: "accept_control_not_observed" }
          : postAcceptJoin === "failed"
            ? { limitationCode: postAcceptState.cancelledNoAccept ? "accept_path_incomplete_at_passive_barrier" : "accept_path_worker_failed" }
            : {}),
      },
    });
  }
  optOutClosed = true;
  if(conditionalOptOutDecision?.status === "pending")conditionalOptOutDecision={...conditionalOptOutDecision,status:"skipped",reason:"cancelled",decidedAtMs:Math.min(600000,Date.now()-coordinatorStartedAtMs),remainingTimeMs:options.deadlineAtMs===undefined?undefined:Math.min(600000,Math.max(0,options.deadlineAtMs-Date.now()))};
  // No new tail wait or later publication for the California action lane.
  const joinedOptOut = optOutOutcome ? await Promise.race([optOutOutcome, Promise.resolve(undefined)]) : undefined;
  optOutController.abort();
  const optOutLaneOutcome = optOutOutcome ? {
    status: joinedOptOut?.status ?? "limited", startedAt: new Date(optOutStartedAt).toISOString(),
    completedAt: joinedOptOut?.completedAt ?? new Date().toISOString(),
    ...(joinedOptOut?.status === "joined" ? {} : { diagnostic: joinedOptOut?.status === "limited" ? joinedOptOut.diagnostic : undefined, limitationCode: joinedOptOut?.limitationCode ?? "opt_out_inspection_cancelled" }),
  } : undefined;
  if (optOutLaneOutcome) bundle = canonicalEvidenceBundleSchema.parse({ ...bundle,
    ...(joinedOptOut?.status === "joined" ? {saleSharingOptOut: { evidence: joinedOptOut.packet, sha256: joinedOptOut.sha256, sizeBytes: joinedOptOut.sizeBytes, verificationStatus: "verified" }} : {}),
    saleSharingOptOutLaneOutcome: optOutLaneOutcome,
    completedAt: latestIsoTimestamp(bundle.completedAt, optOutLaneOutcome.completedAt),
  });
  // The preference lane gets no tail wait beyond the existing report barrier.
  // Late workers remain bounded but cannot reopen or republish this result.
  const joinedPreferences = preferenceOutcome ? await Promise.race([
    preferenceOutcome,
    Promise.resolve({ status: "limited" as const, limitationCode: "preference_inspection_cancelled" as const,
      startedAt: new Date(preferenceStartedAt).toISOString(), completedAt: new Date().toISOString() }),
  ]) : undefined;
  preferenceController.abort();
  if (joinedPreferences) bundle = canonicalEvidenceBundleSchema.parse({ ...bundle,
    ...(joinedPreferences.status === "joined" ? { cmpPreferencesEvidence: joinedPreferences.packet } : {}),
    cmpPreferenceLaneOutcome: { status: joinedPreferences.status, startedAt: joinedPreferences.startedAt, completedAt: joinedPreferences.completedAt, ...(joinedPreferences.status === "limited" ? { limitationCode: joinedPreferences.limitationCode, diagnostic: "diagnostic" in joinedPreferences ? joinedPreferences.diagnostic : undefined } : {}) },
    completedAt: latestIsoTimestamp(bundle.completedAt, joinedPreferences.completedAt),
  });
  const allWorkerResults = [
    ...workerResults,
    ...(postRefusalState.result ? [postRefusalState.result] : []),
    ...(postAcceptState.result ? [postAcceptState.result] : []),
  ];
  const laneTimingSummary = buildLocalV2DagLambdaLaneTimingSummary({
    coordinatorStartedAtMs,
    generatedAtMs: Date.now(),
    postAcceptMaxTailWaitMs,
    postRefusalMaxTailWaitMs,
    passiveLaneBarrierCompletedAtMs,
    passiveWorkerResults: workerResults,
    postRefusal: {
      dispatchStartedAtMs: postRefusalState.dispatchStartedAtMs,
      join: postRefusalJoin,
      outcomeObservedAtMs: postRefusalState.outcomeObservedAtMs,
      result: postRefusalState.result,
    },
    postAccept: {
      dispatchStartedAtMs: postAcceptState.dispatchStartedAtMs,
      join: postAcceptJoin,
      outcomeObservedAtMs: postAcceptState.outcomeObservedAtMs,
      result: postAcceptState.result,
    },
  });
  if (optOutLaneOutcome) laneTimingSummary.saleSharingOptOut = {
    status: optOutLaneOutcome.status, startedAt: optOutLaneOutcome.startedAt, completedAt: optOutLaneOutcome.completedAt,
    durationMs: Date.parse(optOutLaneOutcome.completedAt)-optOutStartedAt,
    workerDurationMs: joinedOptOut?.status === "joined" ? Date.parse(joinedOptOut.packet.completedAt)-Date.parse(joinedOptOut.packet.startedAt) : null,
    terminalOutcomeDeltaFromPassiveBarrierMs: Date.parse(optOutLaneOutcome.completedAt)-passiveLaneBarrierCompletedAtMs,
  };
  if (joinedPreferences) laneTimingSummary.cmpPreferenceInspection = {
    status: joinedPreferences.status, startedAt: joinedPreferences.startedAt, completedAt: joinedPreferences.completedAt,
    durationMs: Date.parse(joinedPreferences.completedAt) - Date.parse(joinedPreferences.startedAt),
    workerDurationMs: joinedPreferences.status === "joined" ? Date.parse(joinedPreferences.packet.completedAt) - Date.parse(joinedPreferences.packet.startedAt) : null,
    terminalOutcomeDeltaFromPassiveBarrierMs: Date.parse(joinedPreferences.completedAt) - passiveLaneBarrierCompletedAtMs,
  };
  await writeJson(path.join(artifactRoot, "LocalV2DagLambdaShardSummary.json"), {
    artifactOnly: true,
    artifactVersion: "certscore.v2.lambda.evidence-lane-summary.v1",
    generatedAt: new Date().toISOString(),
    productionFindingIntegration: false,
    laneTimingSummary,
    cmpPreferenceInspection: joinedPreferences ? { status: joinedPreferences.status, startedAt: joinedPreferences.startedAt, completedAt: joinedPreferences.completedAt } : null,
    postRefusalObservation: {
      addedInitialBarrierWaitMs: laneTimingSummary.rejectLaneAddedWaitMs,
      featureEnabled: postRefusalState.started,
      join: postRefusalJoin,
      maxTailWaitMs: postRefusalMaxTailWaitMs,
      workerError: postRefusalState.error ?? null,
    },
    postAcceptObservation: {
      addedInitialBarrierWaitMs: laneTimingSummary.acceptLaneAddedWaitMs ?? 0,
      featureEnabled: postAcceptState.started,
      join: postAcceptJoin,
      maxTailWaitMs: postAcceptMaxTailWaitMs,
      productionProjectable: joinedPostAcceptPacket?.productionProjectable === true,
      workerError: postAcceptState.error ?? null,
    },
    scanId: payload.scanId,
    workerLanes: [
      ...evidenceWorkerLanes,
      ...(postRefusalState.started ? ["reject_observation" as const] : []),
      ...(postAcceptState.started ? ["accept_observation" as const] : []),
    ],
    workerResults: allWorkerResults.map((result) => ({
      artifactPointers: result.artifactPointers,
      phaseTimings: result.phaseTimings ?? [],
      scanId: result.scanId,
      status: result.status,
      workerLane: result.workerLane
    }))
  });

  const shadow = shadowChannels.accept || shadowChannels.reject ? buildProductionConsentGateShadow({
    scanId:payload.scanId, channels:shadowChannels, passive:qualifiedForAction(), nowMs:Date.now(), enforced, gateDeclines,
    acceptRecheck:postAcceptState.result?.acceptGateWorkerRecheck,
    rejectRecheck:postRefusalState.result?.rejectGateWorkerRecheck,
    rejectPacketSha256:postRefusalState.result?.artifactMetadata?.postRefusalPacketUri?.sha256,
    acceptPacketBound:!!joinedPostAcceptPacket && postAcceptState.result?.parentDispatchSha256 === consentParentSha256,
    rejectPacketBound:!!joinedPostRefusalPacket && postRefusalState.result?.parentDispatchSha256 === consentParentSha256,
    accept:{
      dispatchAtMs:postAcceptState.dispatchStartedAtMs, completedAtMs:postAcceptState.outcomeObservedAtMs,
      deadlineAtMs:Math.min(options.deadlineAtMs ?? Infinity, passiveLaneBarrierCompletedAtMs + postAcceptMaxTailWaitMs),
      packet:joinedPostAcceptPacket,
    },
    reject:{
      dispatchAtMs:postRefusalState.dispatchStartedAtMs, completedAtMs:postRefusalState.outcomeObservedAtMs,
      deadlineAtMs:Math.min(options.deadlineAtMs ?? Infinity, passiveLaneBarrierCompletedAtMs + postRefusalMaxTailWaitMs),
      packet:joinedPostRefusalPacket,
    },
  }) : undefined;
  const consentActionStages = (shadow || discoveryActions.accept || discoveryActions.reject) && {
    version: "certscore.consent-action-stages.v1" as const,
    scanId: payload.scanId,
    ...((shadow?.baseline.accept || discoveryActions.accept) ? { accept: consentActionStage({
      ...postAcceptState, workerReturned: Boolean(postAcceptState.result), workerFailed: postAcceptState.result?.status === "failed",
      deadlineAtMs: passiveLaneBarrierCompletedAtMs + postAcceptMaxTailWaitMs,
      gateDeclined: gateDeclines.accept !== undefined, packetJoined: Boolean(joinedPostAcceptPacket),
      recheck: shadow?.baseline.accept?.finalRecheck?.outcome,
    }) } : {}),
    ...((shadow?.baseline.reject || discoveryActions.reject) ? { reject: consentActionStage({
      ...postRefusalState, workerReturned: Boolean(postRefusalState.result), workerFailed: postRefusalState.result?.status === "failed",
      deadlineAtMs: passiveLaneBarrierCompletedAtMs + postRefusalMaxTailWaitMs,
      gateDeclined: gateDeclines.reject !== undefined, packetJoined: Boolean(joinedPostRefusalPacket),
      recheck: shadow?.baseline.reject?.finalRecheck?.outcome,
    }) } : {}),
  };
  const workerDiscoveredClicks = discoveredAccept || discoveredReject ?
    {parentDispatchSha256:consentParentSha256, accept:discoveredAccept, reject:discoveredReject} : undefined;
  const fullSiteCrossPageReject = await homepageCrossPageReject;
  if (fullSiteCrossPageReject) bundle = { ...bundle, fullSiteCrossPageReject };
  const individualSelection = await homepageIndividualSelection;
  if (individualSelection) bundle = { ...bundle, individualSelection };
  const artifacts = await writeAndUploadLocalV2DagLambdaArtifacts({
    workerDiscoveredClicks,
    ...(consentActionStages ? { consentGateShadow: {
      acceptGateShadowReceipt:shadow?.acceptGateShadowReceipt, rejectGateShadowReceipt:shadow?.rejectGateShadowReceipt,
      consentActionStages, acceptClickCheckpoint, rejectClickCheckpoint,
    } } : {}),
    conditionalOptOutDecision,
    ...(optOutOutcome?{executedSaleSharingOptOut:optOutDispatchPayload.saleSharingOptOut}:{}),
    artifactRoot,
    bundle,
    ...(postRefusalJoin === "joined" && postRefusalState.result
      ? { joinedPostRefusalArtifact: postRefusalState.result }
      : {}),
    ...(postAcceptJoin === "joined" && postAcceptState.result
      ? { joinedPostAcceptArtifact: postAcceptState.result }
      : {}),
    laneTimingSummary,
    payload,
    phaseTimings,
    s3Client: options.s3Client,
    scanTuning,
    signal: options.artifactSignal ?? options.signal,
  });
  if (shadow) console.info(JSON.stringify({
    event:enforced.accept || enforced.reject ? "consent_gate_enforced.v1" : "consent_gate_shadow.v1", scanId:payload.scanId, region:payload.awsRegion, buildGitSha:process.env.BUILD_GIT_SHA,
    ...shadow.baseline, consentActionStages, acceptClickCheckpoint, rejectClickCheckpoint, manifestUri:artifacts.artifactPointers.manifestUri,
    manifestSha256:artifacts.artifactMetadata.manifestUri?.sha256,
  }));
  if (discoveryActions.accept || discoveryActions.reject) {
    console.info(JSON.stringify({
      event:"consent_worker_discovery.v1", scanId:payload.scanId, region:payload.awsRegion, buildGitSha:process.env.BUILD_GIT_SHA,
      acceptVerified:discoveredAccept !== undefined, rejectVerified:discoveredReject !== undefined,
      discoveryActions, consentActionStages,
      manifestUri:artifacts.artifactPointers.manifestUri, manifestSha256:artifacts.artifactMetadata.manifestUri?.sha256,
    }));
  }
  let artifactsWithLaneTimings = { ...artifacts, laneTimingSummary };
  if (postRefusalJoin === "joined" && postRefusalState.result) {
    artifactsWithLaneTimings = attachJoinedPostRefusalArtifactPointer(artifactsWithLaneTimings, postRefusalState.result);
  }
  if (postAcceptJoin === "joined" && postAcceptState.result) {
    artifactsWithLaneTimings = attachJoinedPostAcceptArtifactPointer(artifactsWithLaneTimings, postAcceptState.result);
  }
  return artifactsWithLaneTimings;
}

async function timeLambdaPhase<T>(
  phaseTimings: LocalV2DagLambdaPhaseTiming[],
  label: string,
  fn: () => Promise<T>
) {
  const memoryBefore = await runtimeMemorySnapshot();
  const startedAt = Date.now();
  const startedAtIso = new Date(startedAt).toISOString();
  const logHandoffPhase = label.includes("artifact") || label === "auxiliary_upload" || label === "manifest_write";
  if (logHandoffPhase) {
    console.info("[v2-lambda-artifact] phase started", { label, startedAt: startedAtIso });
  }
  try {
    const value = await fn();
    const completedAt = Date.now();
    const memoryAfter = await runtimeMemorySnapshot();
    phaseTimings.push({
      completedAt: new Date(completedAt).toISOString(),
      durationMs: completedAt - startedAt,
      label,
      ...phaseMemoryTimingFields(memoryBefore, memoryAfter),
      startedAt: startedAtIso,
      status: "completed"
    });
    if (logHandoffPhase) {
      console.info("[v2-lambda-artifact] phase completed", { durationMs: completedAt - startedAt, label });
    }
    return value;
  } catch (error) {
    const completedAt = Date.now();
    const memoryAfter = await runtimeMemorySnapshot();
    phaseTimings.push({
      completedAt: new Date(completedAt).toISOString(),
      durationMs: completedAt - startedAt,
      label,
      ...phaseMemoryTimingFields(memoryBefore, memoryAfter),
      startedAt: startedAtIso,
      status: "failed"
    });
    if (logHandoffPhase) {
      console.warn("[v2-lambda-artifact] phase failed", {
        durationMs: completedAt - startedAt,
        error: error instanceof Error ? error.message : String(error),
        label,
      });
    }
    throw error;
  }
}

type RuntimeMemorySnapshot = {
  containerMb?: number;
  limitMb?: number;
  processRssMb: number;
};

async function runtimeMemorySnapshot(): Promise<RuntimeMemorySnapshot> {
  const [containerBytes, limitBytes] = await Promise.all([
    readFirstNumericFile([
      "/sys/fs/cgroup/memory.current",
      "/sys/fs/cgroup/memory/memory.usage_in_bytes",
    ]),
    readFirstNumericFile([
      "/sys/fs/cgroup/memory.max",
      "/sys/fs/cgroup/memory/memory.limit_in_bytes",
    ]),
  ]);
  return {
    ...(containerBytes !== undefined ? { containerMb: bytesToMegabytes(containerBytes) } : {}),
    ...(limitBytes !== undefined ? { limitMb: bytesToMegabytes(limitBytes) } : {}),
    processRssMb: bytesToMegabytes(process.memoryUsage.rss()),
  };
}

async function readFirstNumericFile(paths: string[]): Promise<number | undefined> {
  for (const filePath of paths) {
    const value = await readFile(filePath, "utf8").catch(() => "");
    const parsed = Number.parseInt(value.trim(), 10);
    if (Number.isFinite(parsed) && parsed > 0 && parsed < Number.MAX_SAFE_INTEGER) {
      return parsed;
    }
  }
  return undefined;
}

function bytesToMegabytes(value: number): number {
  return Math.round((value / 1024 / 1024) * 10) / 10;
}

function phaseMemoryTimingFields(
  before: RuntimeMemorySnapshot,
  after: RuntimeMemorySnapshot,
): Pick<
  LocalV2DagLambdaPhaseTiming,
  "memoryAfterMb" | "memoryBeforeMb" | "memoryLimitMb" | "processRssAfterMb" | "processRssBeforeMb"
> {
  return {
    ...(after.containerMb !== undefined ? { memoryAfterMb: after.containerMb } : {}),
    ...(before.containerMb !== undefined ? { memoryBeforeMb: before.containerMb } : {}),
    ...((after.limitMb ?? before.limitMb) !== undefined
      ? { memoryLimitMb: after.limitMb ?? before.limitMb }
      : {}),
    processRssAfterMb: after.processRssMb,
    processRssBeforeMb: before.processRssMb,
  };
}

function startRuntimeResourceSampler() {
  const startedAtMs = Date.now();
  const samples: Array<{
    containerMb?: number;
    elapsedMs: number;
    processRssMb: number;
  }> = [];
  let inFlight: Promise<void> | undefined;
  const sample = () => {
    if (inFlight) {
      return inFlight;
    }
    inFlight = runtimeMemorySnapshot()
      .then((memory) => {
        samples.push({
          ...(memory.containerMb !== undefined ? { containerMb: memory.containerMb } : {}),
          elapsedMs: Date.now() - startedAtMs,
          processRssMb: memory.processRssMb,
        });
        if (samples.length > 180) {
          samples.splice(1, 1);
        }
      })
      .finally(() => {
        inFlight = undefined;
      });
    return inFlight;
  };
  void sample();
  const timer = setInterval(() => void sample(), 500);
  timer.unref?.();

  return {
    async stop() {
      clearInterval(timer);
      await sample();
      await inFlight;
      const containerReadings = samples.flatMap((entry) =>
        entry.containerMb === undefined ? [] : [entry.containerMb]
      );
      const processReadings = samples.map((entry) => entry.processRssMb);
      const finalMemory = await runtimeMemorySnapshot();
      return {
        durationMs: Date.now() - startedAtMs,
        memoryLimitMb: finalMemory.limitMb ?? null,
        peakContainerMemoryMb: containerReadings.length > 0 ? Math.max(...containerReadings) : null,
        peakProcessRssMb: processReadings.length > 0 ? Math.max(...processReadings) : finalMemory.processRssMb,
        sampleCount: samples.length,
        samples,
      };
    },
  };
}

function skippedLambdaPhaseTiming(label: string): LocalV2DagLambdaPhaseTiming {
  const now = new Date().toISOString();
  return {
    completedAt: now,
    durationMs: 0,
    label,
    startedAt: now,
    status: "skipped"
  };
}

export class PassiveLaneFailure extends Error {
  terminalLaneEvidence?: TerminalLaneEvidence;
  constructor(message: string, readonly results: LocalV2DagLambdaShardResult[]) { super(message); }
}

export class OriginalRuntimeVisitFailure extends PassiveLaneFailure {
  readonly code = "original_runtime_visit_unavailable";
}

export async function retainFailedTerminalLaneEvidence(results: LocalV2DagLambdaShardResult[], scanId: string,
  options: { awsRegion?: LocalV2DagLambdaAwsRegion; s3GetClient?: S3GetClient }): Promise<TerminalLaneEvidence> {
  const lanes = await Promise.all(results.filter(r => ["consent_proof", "runtime_evidence", "policy_evidence", "gpc_observation"].includes(r.workerLane)).map(async r => {
    const metadata = r.artifactMetadata?.scanArtifactUri, uri = r.artifactPointers?.scanArtifactUri;
    if (r.status === "failed") return { lane: r.workerLane, status: "failed", source: null };
    try {
      if (!metadata || !uri || uri.length > 1000 || !uri.startsWith("s3://") || !/^[a-f0-9]{64}$/.test(metadata.sha256) ||
        !Number.isSafeInteger(metadata.sizeBytes) || metadata.sizeBytes <= 0 || metadata.sizeBytes > 20_000_000) throw Error("Missing retained pointer");
      const bundle = await readWorkerBundleFromArtifactResult(r, options);
      if (bundle.scanId !== scanId || !bundle.scanLaneRuns.some(l => l.laneId === r.workerLane)) throw Error("Lane identity mismatch");
      return { lane: r.workerLane, status: "verified_retained", source: { uri, ...metadata } };
    } catch { return { lane: r.workerLane, status: "unverifiable", source: null }; }
  }));
  return terminalLaneEvidenceSchema.parse({ contractVersion: "certscore.failed-terminal-lane-evidence.v1", scanId,
    mode: "internal_only", productionProjectable: false, scoreEffect: "none", lanes });
}

export async function invokeLocalV2DagLambdaWorkers(input: {
  coordinatorPlanSummary?: LocalV2DagLambdaCoordinatorPlanSummary;
  inlineConsentBrowser?: InlineConsentBrowser;
  lambdaClient?: LambdaInvokeClient;
  parentPayload: LocalV2DagLambdaDispatchPayload;
  parentScanId: string;
  onWorkerResult?: (result: LocalV2DagLambdaShardResult) => void;
  onConsentEvidenceReady?: (receipt: LocalConsentEvidenceReady, expected: LocalV2DagLambdaDispatchPayload) => void;
  workerLanes: readonly LocalV2DagLambdaWorkerLane[];
  signal?: AbortSignal;
}): Promise<LocalV2DagLambdaShardResult[]> {
  const lambdaClient = input.lambdaClient ?? new LambdaClient({ region: input.parentPayload.awsRegion });
  let primaryFailure: string | undefined;
  const results = await Promise.all(input.workerLanes.map(async (workerLane) => {
    const startedAtMs = Date.now();
    try {
      const result = await invokeLocalV2DagLambdaWorker({
        coordinatorPlanSummary: input.coordinatorPlanSummary,
        inlineConsentBrowser: workerLane === "consent_proof" ? input.inlineConsentBrowser : undefined,
        lambdaClient,
        parentPayload: input.parentPayload,
        parentScanId: input.parentScanId,
        onConsentEvidenceReady: workerLane === "consent_proof" ? input.onConsentEvidenceReady : undefined,
        workerLane,
        signal: input.signal,
      });
      input.onWorkerResult?.(result);
      return result;
    } catch (error) {
      if (workerLane !== "gpc_observation") primaryFailure ??= error instanceof Error ? error.message : "Required passive lane failed";
      const completedAtMs = Date.now();
      // Coordinator-owned terminal failure, not a synthesized worker bundle.
      const failed: LocalV2DagLambdaShardResult = {
        scanId: input.parentScanId, workerLane, status: "failed", ...(workerLane === "gpc_observation" ? { failureReason: "gpc_worker_failed" as const } : {}),
        coordinatorTiming: { invocationStartedAt: new Date(startedAtMs).toISOString(),
          responseReceivedAt: new Date(completedAtMs).toISOString(), durationMs: completedAtMs - startedAtMs },
      };
      input.onWorkerResult?.(failed);
      return failed;
    }
  }));
  if (primaryFailure) throw new PassiveLaneFailure(primaryFailure, results);
  return results;
}

/** Reserve at most one worker per observed action for this coordinator. A later
 * passive decision can release its worker or close the lane before any hint. */
export function dedicatedConsentLanes(input: {
  payload: LocalV2DagLambdaDispatchPayload;
  lambdaClient?: LambdaInvokeClient;
  s3Client?: S3PutClient;
  s3GetClient?: S3GetClient;
  deadlineAtMs?: number;
  signalFor: (action: ActionLane) => AbortSignal;
  onRejectPacketReady?: (receipt: RejectPacketReady, expected: LocalV2DagLambdaDispatchPayload) => void;
}) {
  const pending = new Map<ActionLane, {
    result: Promise<LocalV2DagLambdaShardResult>;
    decline: () => Promise<void>;
    release<P extends AcceptFirstLayerProof | RejectFirstLayerProof>(
      proof: P, deadlineAtMs: () => number, onRelease?: (proof: P) => void,
    ): Promise<boolean>;
  }>();
  const decided = new Set<ActionLane>();
  return {
    observe(action: ActionLane) {
      const signal = input.signalFor(action);
      if (signal.aborted || pending.has(action) || decided.has(action)) return;
      const attempt = newActionPreparation(input.deadlineAtMs ?? Infinity);
      const remaining = attempt.waitUntilMs - Date.now();
      if (remaining <= 0) return;
      const releaseSignal = AbortSignal.any([signal, AbortSignal.timeout(remaining)]);
      const workerLane = action === "accept" ? "accept_observation" : "reject_observation";
      const prefix = artifactKeyPrefix({ ...input.payload, orchestrationMode: "worker", workerLane });
      const defaultClient = !input.s3Client || !input.s3GetClient
        ? localV2DagLambdaS3Client(input.payload.awsRegion, 1) : undefined;
      const get = input.s3GetClient ?? defaultClient!;
      const store = actionReleaseStore(requireArtifactBucket(), prefix, attempt, input.s3Client ?? defaultClient!);
      const opened = store.initialize(releaseSignal);
      const result = opened.then(() => {
        releaseSignal.throwIfAborted();
        console.info(JSON.stringify({event: "consent_action_preparation_started.v1", scanId: input.payload.scanId,
          action, startedAtMs: Date.now(), waitUntilMs: attempt.waitUntilMs}));
        return invokeLocalV2DagLambdaWorker({
          actionPreparation: attempt, workerLane, lambdaClient: input.lambdaClient, parentPayload: input.payload,
          parentScanId: input.payload.scanId, signal,
          onRejectPacketReady: action === "reject" ? input.onRejectPacketReady : undefined,
        });
      });
      void result.catch(() => undefined);
      pending.set(action, {
        result,
        async decline() {
          await opened;
          await store.decline(get, releaseSignal);
        },
        async release(proof, deadlineAtMs, onRelease) {
          try {
            await opened;
          } catch {
            // Without a reservation there was no invocation to race with.
            signal.throwIfAborted();
            return false;
          }
          const readyBy = Math.min(proof.expiresAtMs, deadlineAtMs(), attempt.waitUntilMs);
          if (readyBy <= Date.now()) throw new Error("action_release_expired");
          const handoff = AbortSignal.any([releaseSignal, AbortSignal.timeout(Math.max(1, readyBy - Date.now()))]);
          const tag = await store.waitForReady(get, readyBy, handoff);
          const dispatch = proofForReadyAction(proof, Math.min(deadlineAtMs(), attempt.waitUntilMs));
          onRelease?.(dispatch);
          await store.release(tag, dispatch, releaseSignal);
          return true;
        },
      });
    },
    decide(action: ActionLane) {
      decided.add(action);
      return pending.get(action);
    },
  };
}

export async function invokeLocalV2DagLambdaWorker(input: {
  acceptFirstLayerProof?: AcceptFirstLayerProof;
  rejectFirstLayerProof?: RejectFirstLayerProof;
  actionPreparation?: ActionPreparation;
  rejectPreparationId?: string;
  coordinatorPlanSummary?: LocalV2DagLambdaCoordinatorPlanSummary;
  inlineConsentBrowser?: InlineConsentBrowser;
  lambdaClient?: LambdaInvokeClient;
  parentPayload: LocalV2DagLambdaDispatchPayload;
  parentScanId: string;
  onConsentEvidenceReady?: (receipt: LocalConsentEvidenceReady, expected: LocalV2DagLambdaDispatchPayload) => void;
  onRejectPacketReady?: (receipt: RejectPacketReady, expected: LocalV2DagLambdaDispatchPayload) => void;
  signal?: AbortSignal;
  workerLane: LocalV2DagLambdaWorkerLane;
}): Promise<LocalV2DagLambdaShardResult> {
  assertPrivacyCaptureProfile(input.parentPayload, input.workerLane);
  const workerLane = input.workerLane;
  const enforceWorker = input.acceptFirstLayerProof !== undefined || input.rejectFirstLayerProof !== undefined ||
    input.rejectPreparationId !== undefined || input.actionPreparation !== undefined;
  const discoveryWorker = (workerLane === "accept_observation" && californiaWorkerConsentDiscoveryEnabled(input.parentPayload, "accept")) ||
    (workerLane === "reject_observation" && californiaWorkerConsentDiscoveryEnabled(input.parentPayload, "reject"));
  const lambdaClient = input.rejectPreparationId
    ? new LambdaClient({ region:input.parentPayload.awsRegion, maxAttempts:1 })
    : input.lambdaClient ?? new LambdaClient({ region: input.parentPayload.awsRegion,
    ...(enforceWorker || discoveryWorker || input.parentPayload.saleSharingOptOut?.canaryAuthorization ||
      input.parentPayload.privacyCaptureProfile===CONDITIONAL_OPT_OUT_CAPTURE_PROFILE ? {maxAttempts:1} : {}) });
  const { gpcObservation: parentGpcObservation, acceptFirstLayerProof: _acceptProof, rejectFirstLayerProof: _rejectProof,
    actionPreparation: _preparation, rejectPreparationId: _rejectPreparationId,
    ...parentPayloadWithoutGpcObservation } = input.parentPayload;
  const workerPayload: LocalV2DagLambdaDispatchPayload = {
    ...parentPayloadWithoutGpcObservation,
    ...(input.actionPreparation ? {actionPreparation:input.actionPreparation} : {}),
    ...(["cmp_preferences", "sale_sharing_opt_out", "policy_evidence", "runtime_evidence"].includes(workerLane) ||
      (workerLane === "consent_proof" && (productionConsentGateShadowEnabled(input.parentPayload, "accept") ||
        productionConsentGateShadowEnabled(input.parentPayload, "reject") ||
        productionConsentGateEnforced(input.parentPayload, "accept") ||
        productionConsentGateEnforced(input.parentPayload, "reject"))) ? { parentDispatchSha256: postRefusalParentDispatchSha256(input.parentPayload) } : {}),
    callbackCorrelationId: input.parentScanId,
    ...(input.coordinatorPlanSummary ? { coordinatorPlanSummary: input.coordinatorPlanSummary } : {}),
    ...(workerLane === "reject_observation" && input.parentPayload.postRefusalObservation
      ? {
          parentDispatchSha256: postRefusalParentDispatchSha256(input.parentPayload),
          ...(input.rejectFirstLayerProof ? {rejectFirstLayerProof:input.rejectFirstLayerProof} : {}),
          ...(input.rejectPreparationId ? {rejectPreparationId:input.rejectPreparationId} : {}),
          postRefusalObservation: {
            ...input.parentPayload.postRefusalObservation,
            dispatchDelayMs: 0,
          },
      }
      : {}),
    ...(workerLane === "accept_observation" && input.parentPayload.postAcceptObservation
      ? {
          parentDispatchSha256: postRefusalParentDispatchSha256(input.parentPayload),
          ...(input.acceptFirstLayerProof ? {acceptFirstLayerProof:input.acceptFirstLayerProof} : {}),
          postAcceptObservation: {
            ...input.parentPayload.postAcceptObservation,
            dispatchDelayMs: 0,
          },
        }
      : {}),
    ...(workerLane === "gpc_observation" && parentGpcObservation
      ? {
          parentDispatchSha256: postRefusalParentDispatchSha256(input.parentPayload),
          gpcObservation: parentGpcObservation,
        }
      : {}),
    orchestrationMode: "worker",
    scanId: input.parentScanId,
    workerLane
  };
  // An older Lambda runtime rejects this worker-only envelope before browser startup.
  const workerDispatch = enforceWorker ? {...workerPayload,contractVersion:CONSENT_GATED_ACTION_DISPATCH_VERSION} : workerPayload;
  const invocationStartedAtMs = Date.now();
  let responsePayload: Uint8Array | undefined;
  const onConsentReady = isCloudConsentHandoffPayload(workerPayload) ? input.onConsentEvidenceReady : undefined;
  const onRejectReady = workerLane === "reject_observation" && workerPayload.targetEnvironment === "production" &&
    !input.lambdaClient && (input.rejectFirstLayerProof || input.actionPreparation) && !input.rejectPreparationId ? input.onRejectPacketReady : undefined;
  // Conditional action lanes always invoke Lambda. Only passive capture can
  // borrow the coordinator's Chromium process for its first-layer signal.
  if (input.inlineConsentBrowser && workerLane === "consent_proof") {
    const inline = input.inlineConsentBrowser;
    // Retain the same worker parser, network validation, scan deadlines, and
    // original evidence checks. Only the physical invocation is shared.
    const result = await handler(workerDispatch, {
      inlineConsentBrowser: inline,
      callerSignal: input.signal,
      awsRequestId: inline.awsRequestId,
      workspaceRoot: inline.workspaceRoot,
      ...(onConsentReady ? { onConsentEvidenceReady: (notice: LocalConsentEvidenceReady) =>
        onConsentReady(notice, workerPayload) } : {}),
    });
    responsePayload = Buffer.from(JSON.stringify(result));
  } else if (onConsentReady || onRejectReady) {
    const streamClient = new LambdaClient({ region:workerPayload.awsRegion,maxAttempts:1 });
    try {
      const streamed = await streamClient.send(new InvokeWithResponseStreamCommand({
        FunctionName: input.parentPayload.functionName,
        InvocationType: "RequestResponse",
        Payload: Buffer.from(JSON.stringify({ ...workerDispatch, consentEvidenceStreaming:true })),
      }), { abortSignal: input.signal });
      responsePayload = onRejectReady
        ? await readConsentEvidenceWorkerStream<RejectPacketReady>(streamed, receipt => onRejectReady(receipt, workerPayload))
        : await readConsentEvidenceWorkerStream(streamed, receipt => onConsentReady!(receipt, workerPayload));
    } finally {
      streamClient.destroy();
    }
  } else {
    const response = await lambdaClient.send(new InvokeCommand({
      FunctionName: input.parentPayload.functionName,
      InvocationType: "RequestResponse",
      Payload: Buffer.from(JSON.stringify(workerDispatch)),
    }), { abortSignal: input.signal });
    if ((response.StatusCode ?? 0) < 200 || (response.StatusCode ?? 0) >= 300) {
      throw new Error(`Local v2 DAG Lambda worker ${workerLane} was not accepted: status ${response.StatusCode ?? 0}.`);
    }
    if (response.FunctionError) throw new Error(`Local v2 DAG Lambda worker ${workerLane} failed: ${response.FunctionError}.`);
    responsePayload = response.Payload;
  }
  const responseReceivedAtMs = Date.now();
  const result = {
    ...parseLocalV2DagLambdaShardResult(responsePayload, workerLane),
    coordinatorTiming: {
      durationMs: Math.max(0, responseReceivedAtMs - invocationStartedAtMs),
      invocationStartedAt: new Date(invocationStartedAtMs).toISOString(),
      responseReceivedAt: new Date(responseReceivedAtMs).toISOString(),
    },
  };
  if (input.actionPreparation && (result.scanId !== input.parentScanId ||
      result.parentDispatchSha256 !== workerPayload.parentDispatchSha256)) {
    throw new Error("Prepared action worker result did not match its parent dispatch.");
  }
  if (
    workerLane === "gpc_observation" &&
    result.parentDispatchSha256 !== postRefusalParentDispatchSha256(input.parentPayload)
  ) {
    throw new Error("GPC observation worker result is not bound to the exact parent dispatch.");
  }
  return result;
}

async function waitForPostActionDispatchDelay(delayMs: number, signal?: AbortSignal) {
  if (delayMs <= 0) return;
  await new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error("Post-action worker dispatch aborted."));
      return;
    }
    const timer = setTimeout(resolve, delayMs);
    timer.unref?.();
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason ?? new Error("Post-action worker dispatch aborted."));
    }, { once: true });
  });
}

/** Give a qualifying Reject click time to finish its existing eight-second
 * observation and packet join. Both join stages share one absolute deadline. */
export async function awaitRejectWorkerWithLateClickAllowance(input: {
  abortController: AbortController;
  passiveLaneBarrierCompletedAtMs: number;
  absoluteDeadlineAtMs?: number;
  maxTailWaitMs: number;
  initialTailMs?: number;
  inlineDispatch?: { kind: "aria_label" | "onetrust_native"; startedAtMs: number };
  verifiedClickAtMs: () => number | undefined;
  readDedicatedRejectCheckpoint?: () => VerifiedConsentClickCheckpoint | undefined;
  workerPromise: Promise<void>;
  workerAlreadySettled?: boolean;
}) {
  const base = input.initialTailMs ?? POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS;
  const barrier = input.passiveLaneBarrierCompletedAtMs;
  const dispatch = input.inlineDispatch?.startedAtMs;
  // The OneTrust worker can dispatch before the final passive evidence joins
  // while its exact button is still rendering in the separate action context.
  const dispatchLookbackMs = input.inlineDispatch?.kind === "onetrust_native" ? 3_000 : 750;
  const canExtendInline = dispatch !== undefined && dispatch <= barrier && barrier - dispatch <= dispatchLookbackMs;
  const outerTailMs = (input.absoluteDeadlineAtMs ?? Infinity) - barrier;
  let maxTailWaitMs = input.readDedicatedRejectCheckpoint
    ? Math.max(0, Math.min(input.maxTailWaitMs, outerTailMs))
    : input.maxTailWaitMs;
  if (maxTailWaitMs === base && (canExtendInline || input.readDedicatedRejectCheckpoint) &&
      !input.abortController.signal.aborted) {
    const completed = await awaitPostRefusalWorkerWithinTailBudget({
      ...input, maxTailWaitMs, abortController: new AbortController(),
    });
    if (completed) return { completed, maxTailWaitMs };
    const checkpoint = input.readDedicatedRejectCheckpoint?.();
    if (checkpoint?.version === "certscore.reject-click-checkpoint.v1" && checkpoint.verifiedAtMs < barrier + base) {
      maxTailWaitMs = Math.max(base, Math.min(
        base + DEDICATED_REJECT_MAX_EXTRA_JOIN_WAIT_MS,
        checkpoint.dispatchedAtMs - barrier + DEDICATED_REJECT_OBSERVATION_WINDOW_MS +
          DEDICATED_REJECT_PACKET_COMPLETION_BUDGET_MS,
        outerTailMs,
      ));
    } else if (canExtendInline) {
      const click = input.verifiedClickAtMs();
      if (click !== undefined && click >= dispatch && click < barrier + base &&
          (input.inlineDispatch?.kind !== "onetrust_native" || click >= barrier)) {
        // The legacy inline path keeps its existing two-second allowance.
        maxTailWaitMs = Math.max(base, Math.min(base + 2_000, click - barrier + 9_000, outerTailMs));
      }
    }
  }
  const completed = await awaitPostRefusalWorkerWithinTailBudget({ ...input, maxTailWaitMs });
  return { completed, maxTailWaitMs };
}

export async function awaitPostRefusalWorkerWithinTailBudget(input: {
  abortController: AbortController;
  maxTailWaitMs?: number;
  passiveLaneBarrierCompletedAtMs: number;
  workerAlreadySettled?: boolean;
  workerPromise: Promise<void>;
}): Promise<boolean> {
  // Packet reads can already be in flight when this join reaches its deadline.
  // Consume a later abort rejection even when no budget remains to await it.
  void input.workerPromise.catch(() => undefined);
  if (input.abortController.signal.aborted) return false;
  const maxTailWaitMs = Math.max(0, Math.round(
    input.maxTailWaitMs ?? POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS,
  ));
  const deadlineAtMs = input.passiveLaneBarrierCompletedAtMs + maxTailWaitMs;
  const remainingMs = deadlineAtMs - Date.now();
  if (remainingMs <= 0) {
    // A join that reaches its own absolute deadline must still consume a
    // worker result that was already terminal before that deadline. This
    // zero-wait check inspects only already-settled work and never extends the
    // lane's barrier.
    if (input.workerAlreadySettled) return true;
    input.abortController.abort(new Error("Reject Path exceeded its post-primary join budget."));
    return false;
  }
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      input.workerPromise.then(() => {
        if (Date.now() < deadlineAtMs) return true;
        // A delayed timer callback must not admit a packet first completed
        // after the original coordinator deadline.
        input.abortController.abort(new Error("Post-action result arrived after its join deadline."));
        return false;
      }),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => {
          input.abortController.abort(new Error("Reject Path exceeded its post-primary join budget."));
          resolve(false);
        }, remainingMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function latestIsoTimestamp(left: string, right: string): string {
  const leftMs = Date.parse(left);
  const rightMs = Date.parse(right);
  if (!Number.isFinite(leftMs)) return right;
  if (!Number.isFinite(rightMs)) return left;
  return rightMs > leftMs ? right : left;
}

export function buildLocalV2DagLambdaLaneTimingSummary(input: {
  coordinatorStartedAtMs: number;
  generatedAtMs: number;
  postAcceptMaxTailWaitMs?: number;
  postRefusalMaxTailWaitMs?: number;
  passiveLaneBarrierCompletedAtMs: number;
  passiveWorkerResults: LocalV2DagLambdaShardResult[];
  postRefusal: {
    dispatchStartedAtMs?: number;
    join: "disabled" | "failed" | "joined" | "not_applicable" | "timed_out";
    outcomeObservedAtMs?: number;
    result?: LocalV2DagLambdaShardResult;
  };
  postAccept?: {
    dispatchStartedAtMs?: number;
    join: "disabled" | "failed" | "joined" | "not_applicable" | "timed_out";
    outcomeObservedAtMs?: number;
    result?: LocalV2DagLambdaShardResult;
  };
}): LocalV2DagLambdaLaneTimingSummary {
  const passiveLaneBarrierCompletedAtMs = Math.max(0, Math.round(input.passiveLaneBarrierCompletedAtMs));
  const timingFromResult = (
    lane: LocalV2DagLambdaEvidenceLane,
    result: LocalV2DagLambdaShardResult,
    evidenceJoined: boolean,
    outcome: LocalV2DagLambdaLaneTiming["outcome"] = "completed",
  ): LocalV2DagLambdaLaneTiming => {
    const invocationStartedAtMs = parseTimestampMs(result.coordinatorTiming?.invocationStartedAt)
      ?? parseTimestampMs(result.handlerTiming?.handlerStartedAt);
    const terminalOutcomeObservedAtMs = parseTimestampMs(result.coordinatorTiming?.responseReceivedAt)
      ?? parseTimestampMs(result.completedAt);
    const coordinatorElapsedMs = result.coordinatorTiming?.durationMs
      ?? (invocationStartedAtMs !== null && terminalOutcomeObservedAtMs !== null
        ? Math.max(0, terminalOutcomeObservedAtMs - invocationStartedAtMs)
        : result.handlerTiming?.handlerDurationMs ?? null);
    return {
      coordinatorElapsedMs,
      evidenceJoined,
      invocationStartedAt: invocationStartedAtMs === null ? null : new Date(invocationStartedAtMs).toISOString(),
      lane,
      outcome,
      terminalOutcomeDeltaFromPassiveBarrierMs: terminalOutcomeObservedAtMs === null
        ? null
        : terminalOutcomeObservedAtMs - passiveLaneBarrierCompletedAtMs,
      terminalOutcomeObservedAt: terminalOutcomeObservedAtMs === null
        ? null
        : new Date(terminalOutcomeObservedAtMs).toISOString(),
      workerReportedCompletedAt: result.completedAt ?? result.handlerTiming?.completedAt ?? null,
      workerReportedHandlerDurationMs: result.handlerTiming?.handlerDurationMs ?? null,
    };
  };

  const passiveResultsByLane = new Map(input.passiveWorkerResults.map((result) => [result.workerLane, result]));
  const passiveLanes: LocalV2DagLambdaEvidenceLane[] = [
    ...LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_LANES,
    ...(passiveResultsByLane.has("gpc_observation") ? ["gpc_observation" as const] : []),
  ];
  const lanes: LocalV2DagLambdaLaneTiming[] = passiveLanes.map((lane) => {
    const result = passiveResultsByLane.get(lane);
    if (!result) {
      return {
        coordinatorElapsedMs: null,
        evidenceJoined: false,
        invocationStartedAt: null,
        lane,
        outcome: "failed",
        terminalOutcomeDeltaFromPassiveBarrierMs: null,
        terminalOutcomeObservedAt: null,
        workerReportedCompletedAt: null,
        workerReportedHandlerDurationMs: null,
      };
    }
    return timingFromResult(lane, result, result.status === "completed", result.status);
  });

  let rejectTiming: LocalV2DagLambdaLaneTiming;
  if (input.postRefusal.result && input.postRefusal.join !== "not_applicable") {
    rejectTiming = timingFromResult(
      "reject_observation",
      input.postRefusal.result,
      input.postRefusal.join === "joined",
      input.postRefusal.join === "joined" ? "completed" : input.postRefusal.join,
    );
  } else {
    const invocationStartedAtMs = input.postRefusal.dispatchStartedAtMs ?? null;
    const terminalOutcomeObservedAtMs = input.postRefusal.outcomeObservedAtMs ?? null;
    rejectTiming = {
      coordinatorElapsedMs: invocationStartedAtMs !== null && terminalOutcomeObservedAtMs !== null
        ? Math.max(0, terminalOutcomeObservedAtMs - invocationStartedAtMs)
        : null,
      evidenceJoined: false,
      invocationStartedAt: invocationStartedAtMs === null ? null : new Date(invocationStartedAtMs).toISOString(),
      lane: "reject_observation",
      outcome: input.postRefusal.join === "joined" ? "failed" : input.postRefusal.join,
      terminalOutcomeDeltaFromPassiveBarrierMs: terminalOutcomeObservedAtMs === null
        ? null
        : terminalOutcomeObservedAtMs - passiveLaneBarrierCompletedAtMs,
      terminalOutcomeObservedAt: terminalOutcomeObservedAtMs === null
        ? null
        : new Date(terminalOutcomeObservedAtMs).toISOString(),
      workerReportedCompletedAt: null,
      workerReportedHandlerDurationMs: null,
    };
  }
  lanes.push(rejectTiming);
  const rejectReturnedAtMs = input.postRefusal.join === "not_applicable" || !input.postRefusal.result
    ? input.postRefusal.outcomeObservedAtMs ?? null
    : parseTimestampMs(input.postRefusal.result.coordinatorTiming?.responseReceivedAt)
      ?? parseTimestampMs(input.postRefusal.result.completedAt);
  const rejectTailDeltaMs = rejectReturnedAtMs === null
    ? null
    : rejectReturnedAtMs - passiveLaneBarrierCompletedAtMs;

  let acceptTiming: LocalV2DagLambdaLaneTiming | undefined;
  if (input.postAccept?.result && input.postAccept.join !== "not_applicable") {
    acceptTiming = timingFromResult(
      "accept_observation",
      input.postAccept.result,
      input.postAccept.join === "joined",
      input.postAccept.join === "joined" ? "completed" : input.postAccept.join,
    );
  } else if (input.postAccept) {
    const invocationStartedAtMs = input.postAccept.dispatchStartedAtMs ?? null;
    const terminalOutcomeObservedAtMs = input.postAccept.outcomeObservedAtMs ?? null;
    acceptTiming = {
      coordinatorElapsedMs: invocationStartedAtMs !== null && terminalOutcomeObservedAtMs !== null
        ? Math.max(0, terminalOutcomeObservedAtMs - invocationStartedAtMs)
        : null,
      evidenceJoined: false,
      invocationStartedAt: invocationStartedAtMs === null ? null : new Date(invocationStartedAtMs).toISOString(),
      lane: "accept_observation",
      outcome: input.postAccept.join === "joined" ? "failed" : input.postAccept.join,
      terminalOutcomeDeltaFromPassiveBarrierMs: terminalOutcomeObservedAtMs === null
        ? null
        : terminalOutcomeObservedAtMs - passiveLaneBarrierCompletedAtMs,
      terminalOutcomeObservedAt: terminalOutcomeObservedAtMs === null
        ? null
        : new Date(terminalOutcomeObservedAtMs).toISOString(),
      workerReportedCompletedAt: null,
      workerReportedHandlerDurationMs: null,
    };
  }
  if (acceptTiming) lanes.push(acceptTiming);
  const acceptReturnedAtMs = !input.postAccept
    ? null
    : input.postAccept.join === "not_applicable" || !input.postAccept.result
      ? input.postAccept.outcomeObservedAtMs ?? null
      : parseTimestampMs(input.postAccept.result.coordinatorTiming?.responseReceivedAt)
        ?? parseTimestampMs(input.postAccept.result.completedAt);
  const acceptTailDeltaMs = acceptReturnedAtMs === null
    ? null
    : acceptReturnedAtMs - passiveLaneBarrierCompletedAtMs;

  return {
    ...(input.postAccept ? {
      acceptCompletedBeforeOrAtPassiveBarrier: acceptTailDeltaMs === null ? null : acceptTailDeltaMs <= 0,
      acceptLaneAddedWaitMs: Math.min(
        input.postAcceptMaxTailWaitMs ?? POST_ACCEPT_WORKER_MAX_TAIL_WAIT_MS,
        Math.max(0, Math.round(acceptTailDeltaMs ?? 0)),
      ),
      acceptLaneJoin: input.postAccept.join,
      acceptTailDeltaMs,
    } : {}),
    contractVersion: LOCAL_V2_DAG_LAMBDA_LANE_TIMING_CONTRACT_VERSION,
    coordinatorStartedAt: new Date(input.coordinatorStartedAtMs).toISOString(),
    generatedAt: new Date(input.generatedAtMs).toISOString(),
    lanes,
    ...(input.postAccept ? { maxAcceptTailWaitMs: input.postAcceptMaxTailWaitMs ?? POST_ACCEPT_WORKER_MAX_TAIL_WAIT_MS } : {}),
    maxRejectTailWaitMs: input.postRefusalMaxTailWaitMs ?? POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS,
    passiveLaneBarrierCompletedAt: new Date(passiveLaneBarrierCompletedAtMs).toISOString(),
    rejectCompletedBeforeOrAtPassiveBarrier: rejectTailDeltaMs === null ? null : rejectTailDeltaMs <= 0,
    rejectLaneAddedWaitMs: Math.min(
      input.postRefusalMaxTailWaitMs ?? POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS,
      Math.max(0, Math.round(rejectTailDeltaMs ?? 0)),
    ),
    rejectLaneJoin: input.postRefusal.join,
    rejectTailDeltaMs,
  };
}

function parseTimestampMs(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseLocalV2DagLambdaShardResult(
  payload: Uint8Array | undefined,
  expectedWorkerLane: LocalV2DagLambdaWorkerLane
): LocalV2DagLambdaShardResult {
  if (!payload) {
    throw new Error(`Local v2 DAG Lambda worker ${expectedWorkerLane} returned no payload.`);
  }
  const parsed = asRecord(JSON.parse(Buffer.from(payload).toString("utf8")));
  const workerLane = parsed.workerLane;
  if (workerLane !== expectedWorkerLane || !isWorkerLane(workerLane)) {
    throw new Error(`Local v2 DAG Lambda worker response lane mismatch for ${expectedWorkerLane}.`);
  }
  if (parsed.status !== "completed") {
    const errorMessage = compactString(asRecord(parsed.error).message);
    throw new Error(`Local v2 DAG Lambda worker ${expectedWorkerLane} returned ${String(parsed.status)}${errorMessage ? `: ${errorMessage}` : "."}`);
  }
  const artifactPointers = parseArtifactPointersRecord(parsed.artifactPointers);
  const completedAt = compactString(parsed.completedAt) ?? undefined;
  const parentDispatchSha256 = compactString(parsed.parentDispatchSha256) ?? undefined;
  const handlerTiming = parseLocalV2DagLambdaHandlerTimingRecord(parsed.handlerTiming);
  const postRefusalEvidence = parsed.postRefusalEvidence === undefined
    ? undefined
    : postRefusalLambdaEvidenceDescriptorSchema.parse(parsed.postRefusalEvidence);
  const postAcceptEvidence = parsed.postAcceptEvidence === undefined
    ? undefined
    : postAcceptLambdaEvidenceDescriptorSchema.parse(parsed.postAcceptEvidence);
  const consentRejectAvailabilityRecord = asRecord(parsed.consentRejectAvailability);
  const consentRejectAvailability =
    typeof consentRejectAvailabilityRecord.inventoryComplete === "boolean" &&
    typeof consentRejectAvailabilityRecord.rejectControlObserved === "boolean"
      ? {
          acceptControlObserved: consentRejectAvailabilityRecord.acceptControlObserved === true,
          ...(consentRejectAvailabilityRecord.acceptPassiveBarrierOnly === true ? { acceptPassiveBarrierOnly: true } : {}),
          ...(consentRejectAvailabilityRecord.rejectPassiveBarrierOnly === true ? { rejectPassiveBarrierOnly: true } : {}),
          inventoryComplete: consentRejectAvailabilityRecord.inventoryComplete,
          necessaryOnlyRejectEquivalentObserved:
            consentRejectAvailabilityRecord.necessaryOnlyRejectEquivalentObserved === true,
          rejectControlObserved: consentRejectAvailabilityRecord.rejectControlObserved,
        }
      : undefined;
  if (expectedWorkerLane === "reject_observation" && !artifactPointers.postRefusalPacketUri) {
    throw new Error("Local v2 DAG Lambda reject_observation worker did not return a post-refusal packet URI.");
  }
  if (expectedWorkerLane === "accept_observation" && !artifactPointers.postAcceptPacketUri) {
    throw new Error("Local v2 DAG Lambda accept_observation worker did not return a post-accept packet URI.");
  }
  if (
    expectedWorkerLane !== "sale_sharing_opt_out" &&
    expectedWorkerLane !== "cmp_preferences" &&
    expectedWorkerLane !== "reject_observation" &&
    expectedWorkerLane !== "accept_observation" &&
    !artifactPointers.scanArtifactUri
  ) {
    throw new Error(`Local v2 DAG Lambda worker ${expectedWorkerLane} did not return a scan artifact URI.`);
  }
  const consentGeometry = workerLane === "consent_proof" ? readConsentGeometryDescriptor(parsed.consentGeometry) : undefined;
  const acceptGateWorkerRecheck = workerLane === "accept_observation" ? readAcceptGateWorkerRecheck(parsed.acceptGateWorkerRecheck) : undefined;
  const rejectGateWorkerRecheck = workerLane === "reject_observation" ? readRejectGateWorkerRecheck(parsed.rejectGateWorkerRecheck) : undefined;
  return {
    artifactMetadata: parseArtifactMetadataRecord(parsed.artifactMetadata),
    artifactPointers,
    ...(completedAt ? { completedAt } : {}),
    ...(handlerTiming ? { handlerTiming } : {}),
    ...(parentDispatchSha256 ? { parentDispatchSha256 } : {}),
    phaseTimings: parsePhaseTimings(parsed.phaseTimings),
    ...(postRefusalEvidence ? { postRefusalEvidence } : {}),
    ...(acceptGateWorkerRecheck ? {acceptGateWorkerRecheck} : {}),
    ...(rejectGateWorkerRecheck ? {rejectGateWorkerRecheck} : {}),
    ...(postAcceptEvidence ? { postAcceptEvidence } : {}),
    ...(consentRejectAvailability ? { consentRejectAvailability } : {}),
    ...(consentGeometry ? { consentGeometry } : {}),
    scanId: requireString(parsed, "scanId"),
    status: "completed",
    workerLane
  };
}

function parseLocalV2DagLambdaHandlerTimingRecord(value: unknown): LocalV2DagLambdaHandlerTiming | undefined {
  const record = asRecord(value);
  const completedAt = compactString(record.completedAt);
  const handlerStartedAt = compactString(record.handlerStartedAt);
  const handlerDurationMs = finiteNonNegativeNumber(record.handlerDurationMs);
  if (!completedAt || !handlerStartedAt || handlerDurationMs === undefined) return undefined;
  const optionalDuration = (field: string) => finiteNonNegativeNumber(record[field]);
  const optionalString = (field: string) => compactString(record[field]);
  return {
    ...(optionalString("artifactChainCompletedAt")
      ? { artifactChainCompletedAt: optionalString("artifactChainCompletedAt")! }
      : {}),
    ...(optionalDuration("artifactChainDurationMs") !== undefined
      ? { artifactChainDurationMs: Math.round(optionalDuration("artifactChainDurationMs")!) }
      : {}),
    ...(optionalString("artifactChainStartedAt")
      ? { artifactChainStartedAt: optionalString("artifactChainStartedAt")! }
      : {}),
    completedAt,
    ...(optionalString("firstPhaseLabel") ? { firstPhaseLabel: optionalString("firstPhaseLabel")!.slice(0, 80) } : {}),
    ...(optionalString("firstPhaseStartedAt") ? { firstPhaseStartedAt: optionalString("firstPhaseStartedAt")! } : {}),
    handlerDurationMs: Math.round(handlerDurationMs),
    handlerStartedAt,
    ...(optionalString("scanPhaseCompletedAt") ? { scanPhaseCompletedAt: optionalString("scanPhaseCompletedAt")! } : {}),
    ...(optionalDuration("scanPhaseDurationMs") !== undefined
      ? { scanPhaseDurationMs: Math.round(optionalDuration("scanPhaseDurationMs")!) }
      : {}),
    ...(optionalString("scanPhaseLabel") ? { scanPhaseLabel: optionalString("scanPhaseLabel")!.slice(0, 80) } : {}),
    ...(optionalString("scanPhaseStartedAt") ? { scanPhaseStartedAt: optionalString("scanPhaseStartedAt")! } : {}),
  };
}

function parseArtifactPointersRecord(value: unknown): LocalV2DagLambdaArtifactPointers {
  const record = asRecord(value);
  return {
    failureDiagnosticUri: compactString(record.failureDiagnosticUri) ?? undefined,
    manifestUri: compactString(record.manifestUri) ?? undefined,
    reportAdapterArtifactUri: compactString(record.reportAdapterArtifactUri) ?? undefined,
    reviewArtifactUri: compactString(record.reviewArtifactUri) ?? undefined,
    scanArtifactUri: compactString(record.scanArtifactUri) ?? undefined,
    saleSharingOptOutPacketUri: compactString(record.saleSharingOptOutPacketUri) ?? undefined,
    cmpPreferencesPacketUri: compactString(record.cmpPreferencesPacketUri) ?? undefined,
    postAcceptPacketUri: compactString(record.postAcceptPacketUri) ?? undefined,
    postRefusalPacketUri: compactString(record.postRefusalPacketUri) ?? undefined,
  };
}

function parseArtifactMetadataRecord(value: unknown): LocalV2DagLambdaArtifactMetadata {
  const record = asRecord(value);
  return {
    failureDiagnosticUri: parseArtifactMetadataEntry(record.failureDiagnosticUri),
    manifestUri: parseArtifactMetadataEntry(record.manifestUri),
    reportAdapterArtifactUri: parseArtifactMetadataEntry(record.reportAdapterArtifactUri),
    reviewArtifactUri: parseArtifactMetadataEntry(record.reviewArtifactUri),
    scanArtifactUri: parseArtifactMetadataEntry(record.scanArtifactUri),
    saleSharingOptOutPacketUri: parseArtifactMetadataEntry(record.saleSharingOptOutPacketUri),
    cmpPreferencesPacketUri: parseArtifactMetadataEntry(record.cmpPreferencesPacketUri),
    postAcceptPacketUri: parseArtifactMetadataEntry(record.postAcceptPacketUri),
    postRefusalPacketUri: parseArtifactMetadataEntry(record.postRefusalPacketUri),
  };
}

function parseArtifactMetadataEntry(value: unknown) {
  const record = asRecord(value);
  const sha256 = compactString(record.sha256);
  const sizeBytes = typeof record.sizeBytes === "number" ? record.sizeBytes : null;
  return sha256 && sizeBytes !== null ? { sha256, sizeBytes } : undefined;
}

function parseLaneTimingSummaryRecord(value: unknown): LocalV2DagLambdaLaneTimingSummary | undefined {
  const record = asRecord(value);
  if (record.contractVersion !== LOCAL_V2_DAG_LAMBDA_LANE_TIMING_CONTRACT_VERSION) return undefined;
  const coordinatorStartedAt = compactString(record.coordinatorStartedAt);
  const generatedAt = compactString(record.generatedAt);
  const passiveLaneBarrierCompletedAt = compactString(record.passiveLaneBarrierCompletedAt);
  const acceptLaneJoin = record.acceptLaneJoin;
  const rejectLaneJoin = record.rejectLaneJoin;
  const integer = (candidate: unknown, nonnegative = false) => {
    if (typeof candidate !== "number" || !Number.isFinite(candidate)) return null;
    const rounded = Math.round(candidate);
    return nonnegative ? Math.max(0, rounded) : rounded;
  };
  const maxRejectTailWaitMs = integer(record.maxRejectTailWaitMs, true);
  const maxAcceptTailWaitMs = integer(record.maxAcceptTailWaitMs, true);
  const acceptLaneAddedWaitMs = integer(record.acceptLaneAddedWaitMs, true);
  const rejectLaneAddedWaitMs = integer(record.rejectLaneAddedWaitMs, true);
  if (
    !coordinatorStartedAt || !generatedAt || !passiveLaneBarrierCompletedAt ||
    !Number.isFinite(Date.parse(coordinatorStartedAt)) ||
    !Number.isFinite(Date.parse(generatedAt)) ||
    !Number.isFinite(Date.parse(passiveLaneBarrierCompletedAt)) ||
    maxRejectTailWaitMs === null || rejectLaneAddedWaitMs === null ||
    (rejectLaneJoin !== "disabled" && rejectLaneJoin !== "failed" &&
      rejectLaneJoin !== "joined" && rejectLaneJoin !== "not_applicable" &&
      rejectLaneJoin !== "timed_out") ||
    !Array.isArray(record.lanes)
  ) return undefined;
  const validLanes = new Set<LocalV2DagLambdaEvidenceLane>([
    "consent_proof",
    "runtime_evidence",
    "policy_evidence",
    "gpc_observation",
    "accept_observation",
    "reject_observation",
  ]);
  const validOutcomes = new Set<LocalV2DagLambdaLaneTiming["outcome"]>([
    "completed",
    "disabled",
    "failed",
    "not_applicable",
    "timed_out",
  ]);
  const lanes = record.lanes.flatMap((candidate): LocalV2DagLambdaLaneTiming[] => {
    const laneRecord = asRecord(candidate);
    const lane = compactString(laneRecord.lane) as LocalV2DagLambdaEvidenceLane | null;
    const outcome = compactString(laneRecord.outcome) as LocalV2DagLambdaLaneTiming["outcome"] | null;
    if (!lane || !validLanes.has(lane) || !outcome || !validOutcomes.has(outcome)) return [];
    const nullableDate = (field: string) => {
      const parsed = compactString(laneRecord[field]);
      return parsed && Number.isFinite(Date.parse(parsed)) ? parsed : null;
    };
    const nullableInteger = (field: string, nonnegative = false) =>
      laneRecord[field] === null || laneRecord[field] === undefined
        ? null
        : integer(laneRecord[field], nonnegative);
    return [{
      coordinatorElapsedMs: nullableInteger("coordinatorElapsedMs", true),
      evidenceJoined: laneRecord.evidenceJoined === true,
      invocationStartedAt: nullableDate("invocationStartedAt"),
      lane,
      outcome,
      terminalOutcomeDeltaFromPassiveBarrierMs: nullableInteger("terminalOutcomeDeltaFromPassiveBarrierMs"),
      terminalOutcomeObservedAt: nullableDate("terminalOutcomeObservedAt"),
      workerReportedCompletedAt: nullableDate("workerReportedCompletedAt"),
      workerReportedHandlerDurationMs: nullableInteger("workerReportedHandlerDurationMs", true),
    }];
  });
  const hasAcceptLane = lanes.some((lane) => lane.lane === "accept_observation");
  const laneNames = new Set(lanes.map((lane) => lane.lane));
  const expectedLaneCount = 4 + Number(hasAcceptLane) + Number(laneNames.has("gpc_observation"));
  if (lanes.length !== record.lanes.length || lanes.length !== expectedLaneCount ||
      laneNames.size !== expectedLaneCount ||
      !["consent_proof", "runtime_evidence", "policy_evidence", "reject_observation"]
        .every((lane) => laneNames.has(lane as typeof lanes[number]["lane"]))) {
    return undefined;
  }
  if (
    hasAcceptLane &&
    (
      maxAcceptTailWaitMs === null ||
      acceptLaneAddedWaitMs === null ||
      (acceptLaneJoin !== "disabled" && acceptLaneJoin !== "failed" &&
        acceptLaneJoin !== "joined" && acceptLaneJoin !== "not_applicable" &&
        acceptLaneJoin !== "timed_out")
    )
  ) return undefined;
  const acceptCompleted = record.acceptCompletedBeforeOrAtPassiveBarrier;
  const rejectCompleted = record.rejectCompletedBeforeOrAtPassiveBarrier;
  return {
    ...(hasAcceptLane ? {
      acceptCompletedBeforeOrAtPassiveBarrier: typeof acceptCompleted === "boolean" ? acceptCompleted : null,
      acceptLaneAddedWaitMs: acceptLaneAddedWaitMs!,
      acceptLaneJoin: acceptLaneJoin as NonNullable<LocalV2DagLambdaLaneTimingSummary["acceptLaneJoin"]>,
      acceptTailDeltaMs: integer(record.acceptTailDeltaMs),
    } : {}),
    contractVersion: LOCAL_V2_DAG_LAMBDA_LANE_TIMING_CONTRACT_VERSION,
    coordinatorStartedAt,
    generatedAt,
    lanes,
    ...(hasAcceptLane ? { maxAcceptTailWaitMs: maxAcceptTailWaitMs! } : {}),
    maxRejectTailWaitMs,
    passiveLaneBarrierCompletedAt,
    rejectCompletedBeforeOrAtPassiveBarrier: typeof rejectCompleted === "boolean" ? rejectCompleted : null,
    rejectLaneAddedWaitMs,
    rejectLaneJoin,
    rejectTailDeltaMs: integer(record.rejectTailDeltaMs),
  };
}

function parsePhaseTimings(value: unknown): LocalV2DagLambdaPhaseTiming[] {
  return Array.isArray(value)
    ? value.flatMap((entry) => {
      const record = asRecord(entry);
      const label = compactString(record.label);
      const durationMs = typeof record.durationMs === "number" ? record.durationMs : null;
      const completedAt = compactString(record.completedAt);
      const startedAt = compactString(record.startedAt);
      const memoryAfterMb = finiteNonNegativeNumber(record.memoryAfterMb);
      const memoryBeforeMb = finiteNonNegativeNumber(record.memoryBeforeMb);
      const memoryLimitMb = finiteNonNegativeNumber(record.memoryLimitMb);
      const processRssAfterMb = finiteNonNegativeNumber(record.processRssAfterMb);
      const processRssBeforeMb = finiteNonNegativeNumber(record.processRssBeforeMb);
      const status =
        record.status === "failed" || record.status === "completed" || record.status === "skipped"
          ? record.status
          : null;
      return label && durationMs !== null && status
        ? [{
            ...(completedAt ? { completedAt } : {}),
            durationMs,
            label,
            ...(memoryAfterMb !== undefined ? { memoryAfterMb } : {}),
            ...(memoryBeforeMb !== undefined ? { memoryBeforeMb } : {}),
            ...(memoryLimitMb !== undefined ? { memoryLimitMb } : {}),
            ...(processRssAfterMb !== undefined ? { processRssAfterMb } : {}),
            ...(processRssBeforeMb !== undefined ? { processRssBeforeMb } : {}),
            ...(startedAt ? { startedAt } : {}),
            status
          }]
        : [];
    })
    : [];
}

function finiteNonNegativeNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

export async function readLocalV2DagLambdaWorkerBundle(
  result: LocalV2DagLambdaShardResult,
  options: { awsRegion?: LocalV2DagLambdaAwsRegion; s3GetClient?: S3GetClient },
) {
  if (result.workerLane === "gpc_observation" && result.status === "failed") return undefined;
  try {
    return await readWorkerBundleFromArtifactResult(result, options);
  } catch (error) {
    if (result.workerLane !== "gpc_observation") throw error;
    result.status = "failed";
    result.failureReason = "gpc_artifact_unverifiable";
    return undefined;
  }
}

// Verified original bytes are retained only for the coordinator lifetime; no extra S3 read.
const verifiedGpcWorkerBytes = new WeakMap<CanonicalEvidenceBundle, Buffer>();

async function readWorkerBundleFromArtifactResult(
  result: LocalV2DagLambdaShardResult,
  options: { awsRegion?: LocalV2DagLambdaAwsRegion; s3GetClient?: S3GetClient }
) {
  const uri = result.artifactPointers?.scanArtifactUri;
  if (!uri) {
    throw new Error(`Local v2 DAG Lambda worker ${result.workerLane} did not include a scan artifact pointer.`);
  }
  const expected = result.artifactMetadata?.scanArtifactUri;
  if (result.workerLane === "gpc_observation" &&
    (!expected || !/^[a-f0-9]{64}$/.test(expected.sha256) || !Number.isSafeInteger(expected.sizeBytes) || expected.sizeBytes <= 0)) {
    throw new Error("GPC worker requires checksum- and size-bound retained evidence.");
  }
  const { bucket, key } = parseS3Uri(uri);
  const s3Client = options.s3GetClient ?? localV2DagLambdaS3Client(options.awsRegion ?? LOCAL_V2_DAG_LAMBDA_AWS_REGION);
  const response = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  const body = await streamToBuffer(response.Body);
  const sha256 = createHash("sha256").update(body).digest("hex");
  if (expected?.sha256 && expected.sha256 !== sha256) {
    throw new Error(`Local v2 DAG Lambda worker ${result.workerLane} scan artifact checksum mismatch.`);
  }
  if (expected?.sizeBytes !== undefined && expected.sizeBytes !== body.byteLength) {
    throw new Error(`Local v2 DAG Lambda worker ${result.workerLane} scan artifact size mismatch.`);
  }
  const bundle = canonicalEvidenceBundleSchema.parse(parseCanonicalEvidenceArtifact(body.toString("utf8"), { schemaValidation: "caller" }));
  if (result.workerLane === "gpc_observation" && bundle.scanId !== result.scanId) {
    throw new Error("GPC worker bundle does not retain its parent scan identity.");
  }
  if (result.workerLane === "gpc_observation" || result.workerLane === "runtime_evidence" || result.workerLane === "policy_evidence") verifiedGpcWorkerBytes.set(bundle, body);
  return bundle;
}

async function readConsentRejectAvailabilityFromArtifactRoot(artifactRoot: string) {
  try {
    const bundle = canonicalEvidenceBundleSchema.parse(parseCanonicalEvidenceArtifact(await readFile(path.join(artifactRoot, "CanonicalEvidenceBundle.json"), "utf8"), { schemaValidation: "caller" }));
    const geometryPath = path.join(artifactRoot, "ConsentControlGeometryEvidence.json");
    const geometry = await stat(geometryPath).then(async metadata => {
      if (!metadata.isFile() || metadata.size > 2 * 1024 * 1024) return undefined;
      const bytes = await readFile(geometryPath);
      return bytes.length <= 2 * 1024 * 1024 ? JSON.parse(bytes.toString("utf8")) : undefined;
    }).catch(() => undefined);
    return deriveConsentActionAvailability(bundle, geometry);
  } catch {
    return undefined;
  }
}

export function deriveConsentRejectAvailability(bundle: CanonicalEvidenceBundle) {
  return {
    inventoryComplete: bundle.consentSurfaceInspection?.inspectionCompleted === true,
    necessaryOnlyRejectEquivalentObserved: bundle.consentUiObservations.some((observation) =>
      (
        (
          observation.defaultToggleStatesObserved === true &&
          observation.nonEssentialDefaultsOff === true
        ) ||
        observation.necessaryPreferenceSelectionObserved === true
      ) &&
      (observation.precheckedOptionalPurposeCount ?? 0) === 0 &&
      observation.controls.some((control) =>
        control.visible === true && control.actionType === "save_preferences"
      )
    ),
    rejectControlObserved: bundle.consentUiObservations.some((observation) =>
      observation.rejectControlObserved ||
      observation.controls.some((control) => control.actionType === "reject_all")
    ),
  };
}

export function deriveConsentActionAvailability(bundle: CanonicalEvidenceBundle, geometry?: Parameters<typeof consentActionPassiveBarrierLimits>[1]) {
  return {
    ...deriveConsentRejectAvailability(bundle),
    ...consentActionPassiveBarrierLimits(bundle, geometry),
    acceptControlObserved: bundle.consentUiObservations.some((observation) =>
      observation.acceptControlObserved ||
      observation.controls.some((control) => control.actionType === "accept_all")
    ),
  };
}

// Keep the checksum-verified packet bytes for the short coordinator receipt check.
const verifiedActionPacketBytes = new WeakMap<PostAcceptEvidencePacket | PostRefusalEvidencePacket, Buffer>();

async function readJoinedWorkerDiscoveredClick(input: {
  payload: LocalV2DagLambdaDispatchPayload;
  action: "accept" | "reject";
  packet?: PostAcceptEvidencePacket | PostRefusalEvidencePacket;
  result?: LocalV2DagLambdaShardResult;
  parentDispatchSha256: string;
  workerDispatchedAtMs?: number;
  deadlineAtMs: number;
  s3GetClient?: S3GetClient;
  signal?: AbortSignal;
}) {
  const { payload, action, packet, result, workerDispatchedAtMs, parentDispatchSha256 } = input;
  if (!packet || packet.interactionDiagnostics?.click.outcome !== "completed" || !workerDispatchedAtMs ||
      result?.status !== "completed" || result.workerLane !== `${action}_observation` ||
      result.scanId !== payload.scanId || result.parentDispatchSha256 !== parentDispatchSha256 || input.signal?.aborted) return;
  const packetKey = action === "accept" ? "postAcceptPacketUri" : "postRefusalPacketUri";
  const bucket = requireArtifactBucket();
  const prefix = `${artifactKeyPrefix(payload)}/lanes/${action}_observation`;
  const packetFile = action === "accept" ? "PostAcceptEvidencePacket.json" : "PostRefusalEvidencePacket.json";
  const packetSha256 = result.artifactMetadata?.[packetKey]?.sha256;
  const packetBytes = verifiedActionPacketBytes.get(packet);
  if (!packetBytes || !packetSha256 || result.artifactPointers?.[packetKey] !== s3Uri(bucket, `${prefix}/${packetFile}`)) return;
  const remaining = Math.min(250, input.deadlineAtMs - Date.now());
  if (remaining <= 0) return;
  const cancellation = AbortSignal.timeout(remaining);
  const signal = input.signal ? AbortSignal.any([cancellation, input.signal]) : cancellation;
  try {
    return await withHandlerSafetyTimeout((async () => {
      const { Body, ContentLength, ContentRange, Metadata } = await (input.s3GetClient ?? localV2DagLambdaS3Client(payload.awsRegion, 1)).send(new GetObjectCommand({
        Bucket:bucket, Key:`${prefix}/${WORKER_DISCOVERED_CLICK_FILE}`, Range:`bytes=0-${WORKER_DISCOVERED_CLICK_MAX_BYTES - 1}`,
      }), { abortSignal:signal });
      if (!ContentLength || ContentLength > WORKER_DISCOVERED_CLICK_MAX_BYTES ||
          ContentRange !== `bytes 0-${ContentLength - 1}/${ContentLength}`) return;
      const body = await streamToBuffer(Body);
      const readAtMs = Date.now();
      if (signal.aborted || body.length !== ContentLength || readAtMs >= input.deadlineAtMs) return;
      return verifyWorkerDiscoveredClick({
        body, metadataSha256:Metadata?.sha256, packetBytes, packetSha256, workerDispatchedAtMs, readAtMs,
        binding:{action, scanId:payload.scanId, parentDispatchSha256, requestedUrl:payload.targetUrl},
      });
    })(), remaining);
  } catch { return; }
}

type RejectPacketReadOptions = {
  awsRegion?: LocalV2DagLambdaAwsRegion;
  s3GetClient?: S3GetClient;
  signal?: AbortSignal;
};

export function startRejectPacketVerification(
  notice: unknown,
  expected: Pick<LocalV2DagLambdaDispatchPayload, "scanId" | "parentDispatchSha256" | "orchestrationMode" | "workerLane">,
  options: RejectPacketReadOptions,
) {
  if (options.signal?.aborted || !expected.parentDispatchSha256 ||
      expected.orchestrationMode !== "worker" || expected.workerLane !== "reject_observation") return;
  const record = asRecord(notice);
  const packet = asRecord(record.packet);
  const uri = s3Uri(requireArtifactBucket(), `${artifactKeyPrefix(expected)}/PostRefusalEvidencePacket.json`);
  const { sha256, sizeBytes } = packet;
  if (record.scanId !== expected.scanId || record.parentDispatchSha256 !== expected.parentDispatchSha256 ||
      packet.uri !== uri || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256) ||
      typeof sizeBytes !== "number" || !Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) return;
  const metadata = { sha256, sizeBytes };
  const verified = readPostRefusalPacketFromArtifactResult({
    scanId: expected.scanId,
    artifactPointers: { postRefusalPacketUri: uri },
    artifactMetadata: { postRefusalPacketUri: metadata },
  }, options);
  return {
    verified,
    async join(result: LocalV2DagLambdaShardResult) {
      const terminal = result.artifactMetadata?.postRefusalPacketUri;
      if (result.status !== "completed" || result.workerLane !== "reject_observation" ||
          result.scanId !== expected.scanId || result.parentDispatchSha256 !== expected.parentDispatchSha256 ||
          result.artifactPointers?.postRefusalPacketUri !== uri ||
          terminal?.sha256 !== sha256 || terminal.sizeBytes !== sizeBytes) {
        throw new Error("Reject worker terminal packet did not match its durable notice.");
      }
      return verified;
    },
  };
}

async function readPostRefusalPacketFromArtifactResult(
  result: Pick<LocalV2DagLambdaShardResult, "scanId" | "artifactPointers" | "artifactMetadata">,
  options: RejectPacketReadOptions & { retainWorkerDiscoveredBytes?: boolean },
) {
  const uri = result.artifactPointers?.postRefusalPacketUri;
  if (!uri) {
    throw new Error("Local v2 DAG Lambda reject_observation worker did not include a packet pointer.");
  }
  const { bucket, key } = parseS3Uri(uri);
  const s3Client = options.s3GetClient ?? localV2DagLambdaS3Client(
    options.awsRegion ?? LOCAL_V2_DAG_LAMBDA_AWS_REGION,
  );
  const response = await s3Client.send(
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { abortSignal: options.signal },
  );
  const body = await streamToBuffer(response.Body);
  const expected = result.artifactMetadata?.postRefusalPacketUri;
  const sha256 = createHash("sha256").update(body).digest("hex");
  if (!expected || expected.sha256 !== sha256 || expected.sizeBytes !== body.byteLength) {
    throw new Error("Local v2 DAG Lambda post-refusal packet checksum or size mismatch.");
  }
  const packet = postRefusalEvidencePacketSchema.parse(JSON.parse(body.toString("utf8")));
  if (packet.parentScanId !== result.scanId) {
    throw new Error("Local v2 DAG Lambda post-refusal packet parent scan identity mismatch.");
  }
  if (options.retainWorkerDiscoveredBytes) verifiedActionPacketBytes.set(packet, body);
  return packet;
}

async function readPostAcceptPacketFromArtifactResult(
  result: LocalV2DagLambdaShardResult,
  options: {
    awsRegion?: LocalV2DagLambdaAwsRegion;
    s3GetClient?: S3GetClient;
    signal?: AbortSignal;
    retainWorkerDiscoveredBytes?: boolean;
  },
) {
  const uri = result.artifactPointers?.postAcceptPacketUri;
  if (!uri) {
    throw new Error("Local v2 DAG Lambda accept_observation worker did not include a packet pointer.");
  }
  const { bucket, key } = parseS3Uri(uri);
  const s3Client = options.s3GetClient ?? localV2DagLambdaS3Client(
    options.awsRegion ?? LOCAL_V2_DAG_LAMBDA_AWS_REGION,
  );
  const response = await s3Client.send(
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { abortSignal: options.signal },
  );
  const body = await streamToBuffer(response.Body);
  const expected = result.artifactMetadata?.postAcceptPacketUri;
  const sha256 = createHash("sha256").update(body).digest("hex");
  if (!expected || expected.sha256 !== sha256 || expected.sizeBytes !== body.byteLength) {
    throw new Error("Local v2 DAG Lambda post-accept packet checksum or size mismatch.");
  }
  const packet = postAcceptEvidencePacketSchema.parse(JSON.parse(body.toString("utf8")));
  if (packet.parentScanId !== result.scanId) {
    throw new Error("Local v2 DAG Lambda post-accept packet parent scan identity mismatch.");
  }
  if (options.retainWorkerDiscoveredBytes) verifiedActionPacketBytes.set(packet, body);
  return packet;
}

export async function verifiedPostAcceptLateFormProgress(
  payload: LocalV2DagLambdaDispatchPayload,
  s3GetClient?: S3GetClient,
  signal?: AbortSignal,
): Promise<boolean> {
  return verifiedPostAcceptProgress(payload, "LateFormCaptureProgress.json",
    "certscore.post_accept_late_form_progress.v1", s3GetClient, signal);
}

async function verifiedPostAcceptProgress(payload: LocalV2DagLambdaDispatchPayload,
  file: string, contractVersion: string, s3GetClient?: S3GetClient, signal?: AbortSignal): Promise<boolean> {
  try {
    const response = await (s3GetClient ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new GetObjectCommand({
      Bucket: requireArtifactBucket(),
      Key: `${artifactKeyPrefix(payload)}/lanes/accept_observation/${file}`,
    }), { abortSignal: signal ? AbortSignal.any([signal, AbortSignal.timeout(500)]) : AbortSignal.timeout(500) });
    const body = await streamToBuffer(response.Body);
    if (body.byteLength > 512) return false;
    const progress = JSON.parse(body.toString("utf8")) as Record<string, unknown>;
    return progress.contractVersion === contractVersion &&
      progress.scanId === payload.scanId &&
      progress.parentDispatchSha256 === postRefusalParentDispatchSha256(payload) &&
      progress.targetSha256 === createHash("sha256").update(payload.targetUrl).digest("hex");
  } catch { return false; }
}

function readConsentGeometryDescriptor(value: unknown): LocalV2DagLambdaAuxiliaryArtifact | undefined {
  const { fileName, uri, sha256, sizeBytes } = asRecord(value);
  if (fileName === CONSENT_GEOMETRY_FILE && typeof uri === "string" && uri.length <= 2_048 &&
      typeof sha256 === "string" && /^[a-f0-9]{64}$/.test(sha256) &&
      typeof sizeBytes === "number" && Number.isSafeInteger(sizeBytes) && sizeBytes > 0 &&
      sizeBytes <= MAX_CONSENT_GEOMETRY_BYTES) {
    return { fileName, uri, sha256, sizeBytes };
  }
}

async function readBoundedConsentGeometry(
  artifact: LocalV2DagLambdaAuxiliaryArtifact, s3Client: S3GetClient,
): Promise<Buffer> {
  const { bucket, key } = parseS3Uri(artifact.uri);
  const end = artifact.sizeBytes - 1;
  const response = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: key, Range: `bytes=0-${end}` }));
  if (response.ContentLength !== artifact.sizeBytes ||
      response.ContentRange !== `bytes 0-${end}/${artifact.sizeBytes}`) {
    throw new Error("Consent geometry range or length mismatch.");
  }
  const body = await streamToBuffer(response.Body);
  if (body.byteLength !== artifact.sizeBytes || createHash("sha256").update(body).digest("hex") !== artifact.sha256) {
    throw new Error("Consent geometry worker descriptor checksum or length mismatch.");
  }
  return body;
}

export async function readLocalConsentEvidenceReady(input: {
  receipt: LocalConsentEvidenceReady;
  expected: LocalV2DagLambdaDispatchPayload;
  s3GetClient: S3GetClient;
  signal?: AbortSignal;
}) {
  return readConsentEvidenceReady(input,false);
}

async function readConsentEvidenceReady(input: Parameters<typeof readLocalConsentEvidenceReady>[0], cloud: boolean) {
  input.signal?.throwIfAborted();
  const { receipt, expected, s3GetClient } = input;
  const fail = () => new Error("Early consent evidence binding did not verify.");
  if (!(cloud ? isCloudConsentHandoffPayload(expected) : isLocalConsentHandoffPayload(expected)) || receipt.scanId !== expected.scanId ||
      receipt.targetUrl !== expected.targetUrl || receipt.parentDispatchSha256 !== expected.parentDispatchSha256) {
    throw fail();
  }
  const root = s3Uri(requireArtifactBucket(), artifactKeyPrefix(expected));
  const geometry = readConsentGeometryDescriptor(receipt.geometry);
  const { uri, sha256, sizeBytes } = receipt.bundle;
  if (uri !== `${root}/CanonicalEvidenceBundle.json` || geometry?.uri !== `${root}/auxiliary/${CONSENT_GEOMETRY_FILE}` ||
      !/^[a-f0-9]{64}$/.test(sha256) || !Number.isSafeInteger(sizeBytes) ||
      sizeBytes <= 0 || sizeBytes > CANONICAL_ARTIFACT_MAX_DECODED_BYTES) {
    throw fail();
  }
  const [bundle, geometryBytes] = await Promise.all([
    readLocalV2DagLambdaWorkerBundle({
      workerLane: "consent_proof", scanId: receipt.scanId, status: "completed",
      artifactPointers: { scanArtifactUri: uri }, artifactMetadata: { scanArtifactUri: { sha256, sizeBytes } },
    }, { awsRegion: expected.awsRegion, s3GetClient }),
    readBoundedConsentGeometry(geometry, s3GetClient),
  ]);
  input.signal?.throwIfAborted();
  if (!bundle || bundle.scanId !== receipt.scanId || bundle.url !== receipt.targetUrl) throw fail();
  return {
    bundle, sourceSha256: sha256,
    geometry: { bytes: geometryBytes, sha256: geometry.sha256, sizeBytes: geometry.sizeBytes },
  };
}

export async function mirrorWorkerArtifactsIntoFinalArtifactRoot(input: {
  artifactRoot: string;
  awsRegion?: LocalV2DagLambdaAwsRegion;
  s3GetClient?: S3GetClient;
  workerResults: LocalV2DagLambdaShardResult[];
  shadowGeometry?: { result: LocalV2DagLambdaShardResult; targetUrl: string;
    expectedConsentRoot?: string;
    onVerified?: (geometry: AcceptFirstLayerGeometrySource) => void;
    readGeometry?: Promise<AcceptFirstLayerGeometrySource | undefined> };
}): Promise<AcceptFirstLayerGeometrySource | undefined> {
  const s3Client = input.s3GetClient ?? localV2DagLambdaS3Client(input.awsRegion ?? LOCAL_V2_DAG_LAMBDA_AWS_REGION);
  let geometry: AcceptFirstLayerGeometrySource | undefined;
  await Promise.all(input.workerResults.map(async (result) => {
    if (result.workerLane === "gpc_observation" && result.status === "failed") return;
    try {
      const manifestUri = result.artifactPointers?.manifestUri;
      if (!manifestUri) {
        return;
      }
      const shadow = input.shadowGeometry;
      const descriptor = result === shadow?.result && result.workerLane === "consent_proof" &&
        shadow.expectedConsentRoot && manifestUri === `${shadow.expectedConsentRoot}/LocalV2DagLambdaManifest.json` &&
        result.artifactPointers?.scanArtifactUri === `${shadow.expectedConsentRoot}/CanonicalEvidenceBundle.json` &&
        result.consentGeometry?.uri === `${shadow.expectedConsentRoot}/auxiliary/${CONSENT_GEOMETRY_FILE}`
        ? readConsentGeometryDescriptor(result.consentGeometry) : undefined;
      // This is the same read used by the mirror. Its bytes cannot reach the gate
      // until the independently verified manifest confirms the exact descriptor.
      const earlyGeometry = descriptor && Promise.resolve(shadow?.readGeometry).then(cached =>
        cached && cached.sha256 === descriptor.sha256 && cached.sizeBytes === descriptor.sizeBytes
          ? cached.bytes : readBoundedConsentGeometry(descriptor, s3Client),
      ).then(body => ({ body }), (error: unknown) => ({ error }));
      const manifestBody = await readS3ObjectBody(manifestUri, s3Client);
      const manifestFileName = safeAuxiliaryFileName(`worker-${result.workerLane}-LocalV2DagLambdaManifest.json`);
      const manifest = asRecord(JSON.parse(manifestBody.toString("utf8")));
      const manifestWrite = writeFile(path.join(input.artifactRoot, manifestFileName), manifestBody);
      if (!earlyGeometry) await manifestWrite;
      const auxiliaryArtifacts = Array.isArray(manifest.auxiliaryArtifacts) ? manifest.auxiliaryArtifacts : [];
      const geometryName = CONSENT_GEOMETRY_FILE;
      const manifestMetadata = result.artifactMetadata?.manifestUri;
      const scanUri = result.artifactPointers?.scanArtifactUri;
      const manifestDirectory = manifestUri.endsWith("/LocalV2DagLambdaManifest.json")
        ? manifestUri.slice(0, -"/LocalV2DagLambdaManifest.json".length) : undefined;
      const verifiedConsentManifest = result === input.shadowGeometry?.result &&
        result.workerLane === "consent_proof" && manifestDirectory?.endsWith(`/${result.scanId}/lanes/consent_proof`) &&
        scanUri === `${manifestDirectory}/CanonicalEvidenceBundle.json` &&
        manifestMetadata?.sizeBytes === manifestBody.byteLength &&
        manifestMetadata.sha256 === createHash("sha256").update(manifestBody).digest("hex") &&
        manifest.contractVersion === "certscore.v2.lambda-dag-artifact-manifest.v1" &&
        manifest.scanId === result.scanId && manifest.targetUrl === input.shadowGeometry.targetUrl &&
        asRecord(manifest.pointers).scanArtifactUri === scanUri &&
        auxiliaryArtifacts.filter(value => asRecord(value).fileName === geometryName).length === 1;
      const auxiliaryWrites = auxiliaryArtifacts.flatMap((value) => {
        const artifact = asRecord(value);
        const fileName = compactString(artifact.fileName);
        const uri = compactString(artifact.uri);
        if (!fileName || !uri || !isSupportedAuxiliaryFileName(fileName)) {
          return [];
        }
        return [async () => {
          const expectedSha256 = compactString(artifact.sha256);
          const early = uri === descriptor?.uri && earlyGeometry ? await earlyGeometry : undefined;
          if (early && "error" in early) throw early.error;
          const body = early?.body ?? await readS3ObjectBody(uri, s3Client);
          const sha256 = createHash("sha256").update(body).digest("hex");
          if (expectedSha256 && expectedSha256 !== sha256) {
            throw new Error(`Local v2 DAG Lambda worker ${result.workerLane} auxiliary artifact checksum mismatch for ${fileName}.`);
          }
          const expectedSizeBytes = typeof artifact.sizeBytes === "number" ? artifact.sizeBytes : null;
          if (expectedSizeBytes !== null && expectedSizeBytes !== body.byteLength) {
            throw new Error(`Local v2 DAG Lambda worker ${result.workerLane} auxiliary artifact size mismatch for ${fileName}.`);
          }
          const verifiedGeometry = verifiedConsentManifest && fileName === geometryName &&
            uri === `${manifestDirectory}/auxiliary/${geometryName}` &&
            expectedSha256 === sha256 && expectedSizeBytes === body.byteLength;
          if (early && verifiedGeometry) {
            geometry = { bytes: body, sha256, sizeBytes: expectedSizeBytes };
            shadow?.onVerified?.(geometry);
          }
          const workerFileName = safeAuxiliaryFileName(`worker-${result.workerLane}-${fileName}`);
          await writeFile(path.join(input.artifactRoot, workerFileName), body);
          if (shouldPromoteEvidenceLaneArtifact(result.workerLane, fileName)) {
            await writeFile(path.join(input.artifactRoot, safeAuxiliaryFileName(fileName)), body);
          }
          if (!early && verifiedGeometry) {
            geometry = { bytes: body, sha256, sizeBytes: expectedSizeBytes };
            shadow?.onVerified?.(geometry);
          }
        }];
      }).map((mirror) => mirror());
      await Promise.all([manifestWrite, ...auxiliaryWrites]);
    } catch (error) {
      if (result.workerLane !== "gpc_observation") throw error;
      result.status = "failed";
      result.failureReason = "gpc_artifact_unverifiable";
    }
  }));
  return geometry;
}

function shouldPromoteEvidenceLaneArtifact(
  workerLane: LocalV2DagLambdaWorkerLane,
  fileName: string,
) {
  if (workerLane === "consent_proof") {
    return fileName === "ConsentControlGeometryEvidence.json" ||
      fileName === "dom-text-pre-consent.txt" ||
      /^screenshot-pre-consent(?:-[a-z0-9-]+)?\.(?:png|jpe?g)$/i.test(fileName);
  }
  if (workerLane === "runtime_evidence") {
    return fileName === "TransportSecurityObservation.json";
  }
  if (workerLane === "policy_evidence") {
    return fileName === "PolicySurfaceCaptureDiagnostics.json" ||
      /^policy_(?:excerpt|surface_text)_[a-z0-9_-]+\.txt$/i.test(fileName);
  }
  return false;
}

async function readS3ObjectBody(uri: string, s3Client: S3GetClient) {
  const { bucket, key } = parseS3Uri(uri);
  const response = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  return streamToBuffer(response.Body);
}

async function streamToBuffer(body: GetObjectCommandOutput["Body"]) {
  if (!body) {
    throw new Error("Local v2 DAG Lambda shard artifact object did not include a body.");
  }
  if (body instanceof Uint8Array) {
    return Buffer.from(body);
  }
  if (typeof body === "object" && "transformToByteArray" in body && typeof body.transformToByteArray === "function") {
    return Buffer.from(await body.transformToByteArray());
  }
  if (typeof body === "object" && Symbol.asyncIterator in body) {
    const chunks: Buffer[] = [];
    for await (const chunk of body as AsyncIterable<Uint8Array | string>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  throw new Error("Unsupported local v2 DAG Lambda shard artifact response body.");
}

function safeAuxiliaryFileName(fileName: string) {
  if (!isSupportedAuxiliaryFileName(fileName)) {
    throw new Error(`Local v2 DAG Lambda auxiliary artifact file name is unsupported: ${fileName.slice(0, 80)}.`);
  }
  return fileName;
}

function isSupportedAuxiliaryFileName(fileName: string) {
  return path.basename(fileName) === fileName && (
    fileName.endsWith(".json") ||
    fileName.endsWith(".txt") ||
    fileName.endsWith(".png") ||
    fileName.endsWith(".jpg") ||
    fileName.endsWith(".jpeg")
  );
}

function mergeAutomatedAccessObservations(
  bundles: CanonicalEvidenceBundle[],
): CanonicalEvidenceBundle["automatedAccessObservation"] {
  const observations = bundles
    .map((bundle) => bundle.automatedAccessObservation)
    .filter((observation): observation is NonNullable<CanonicalEvidenceBundle["automatedAccessObservation"]> =>
      Boolean(observation)
    );
  if (observations.length === 0) return undefined;

  const enabled = observations.some((observation) => observation.webBotAuth.enabled);
  const signedHttpsRequestCount = Math.max(
    0,
    ...observations.map((observation) => observation.webBotAuth.signedHttpsRequestCount),
  );
  const signedNavigationRequestCount = Math.max(
    0,
    ...observations.map((observation) => observation.webBotAuth.signedNavigationRequestCount),
  );
  const providerCandidates = uniqueStrings(
    observations.flatMap((observation) => observation.targetInfrastructure.providerCandidates),
  ).filter((provider): provider is NonNullable<CanonicalEvidenceBundle["automatedAccessObservation"]>["targetInfrastructure"]["providerCandidates"][number] =>
    ["akamai", "cloudflare", "fastly", "imperva", "kasada"].includes(provider)
  ).slice(0, 5);
  return {
    status: "available",
    version: "automated-access-observation-v1",
    productionProjectable: false,
    webBotAuth: {
      enabled,
      signingOutcome: !enabled
        ? "disabled"
        : signedHttpsRequestCount > 0
          ? "applied"
          : "configured_no_https_request",
      signedHttpsRequestCount,
      signedNavigationRequestCount,
    },
    targetInfrastructure: {
      cloudflareObserved: providerCandidates.includes("cloudflare"),
      providerCandidates,
      signalCodes: uniqueStrings(
        observations.flatMap((observation) => observation.targetInfrastructure.signalCodes),
      ).slice(0, 16),
    },
  };
}

export function mergeLocalV2DagLambdaShardBundles(input: {
  base: CanonicalEvidenceBundle;
  scanId: string;
  workerBundles: CanonicalEvidenceBundle[];
}): CanonicalEvidenceBundle {
  const bundles = [input.base, ...input.workerBundles];
  const runtimeEvidenceBundle = bundles.find((bundle) =>
    bundle.scanLaneRuns.some((lane) => lane.laneId === "runtime_evidence")
  );
  const homepageScreenshot = bundles.find(
    (bundle) => bundle.homepageScreenshot?.status === "withheld" &&
      bundle.homepageScreenshot.reason === "sensitive_visual_content",
  )?.homepageScreenshot ?? bundles.find(
    (bundle) => bundle.homepageScreenshot?.status === "withheld",
  )?.homepageScreenshot ?? bundles.find(
    (bundle) => bundle.homepageScreenshot?.status === "available",
  )?.homepageScreenshot;
  const merged = {
    ...input.base,
    scanId: input.scanId,
    completedAt: new Date().toISOString(),
    modulesRun: dedupeByJson(bundles.flatMap((bundle) => bundle.modulesRun)),
    runtimeTimeline: dedupeByEventId(bundles.flatMap((bundle) => bundle.runtimeTimeline)),
    networkEvents: dedupeByEventId(bundles.flatMap((bundle) => bundle.networkEvents)),
    networkResponseEvents: dedupeByEventId(bundles.flatMap((bundle) => bundle.networkResponseEvents)),
    automatedAccessObservation: mergeAutomatedAccessObservations(bundles),
    cookieEvents: dedupeByEventId(bundles.flatMap((bundle) => bundle.cookieEvents)),
    cookieSnapshots: dedupeByArtifactId(bundles.flatMap((bundle) => bundle.cookieSnapshots)),
    storageSnapshots: dedupeByArtifactId(bundles.flatMap((bundle) => bundle.storageSnapshots)),
    scriptEvents: dedupeByEventId(bundles.flatMap((bundle) => bundle.scriptEvents)),
    iframeEvents: dedupeByEventId(bundles.flatMap((bundle) => bundle.iframeEvents)),
    collectionSurfaceInventory: runtimeEvidenceBundle?.collectionSurfaceInventory,
    accessibilityAudit: runtimeEvidenceBundle?.accessibilityAudit,
    formDestinationTrace: runtimeEvidenceBundle?.formDestinationTrace,
    consentUiObservations: dedupeByField(bundles.flatMap((bundle) => bundle.consentUiObservations), "observationId"),
    consentInteractionEvents: dedupeByField(bundles.flatMap((bundle) => bundle.consentInteractionEvents), "eventId"),
    consentFlowObservations: dedupeByField(bundles.flatMap((bundle) => bundle.consentFlowObservations), "observationId"),
    consentActionCandidates: dedupeByField(bundles.flatMap((bundle) => bundle.consentActionCandidates), "candidateId"),
    consentActionAttempts: dedupeByField(bundles.flatMap((bundle) => bundle.consentActionAttempts), "attemptId"),
    consentFlowComparisons: [] as CanonicalEvidenceBundle["consentFlowComparisons"],
    policySurfaceObservations: applyGoverningPolicySelection(
      bundles.reduce(
        (observations, bundle) => mergePolicySurfaceObservations(observations, bundle.policySurfaceObservations),
        [] as CanonicalEvidenceBundle["policySurfaceObservations"],
      ),
    ),
    cmpRuntimeObservations: dedupeByField(bundles.flatMap((bundle) => bundle.cmpRuntimeObservations), "observationId"),
    screenshots: selectDiagnosticScreenshot(bundles.flatMap((bundle) => bundle.screenshots)),
    ...(homepageScreenshot ? { homepageScreenshot } : {}),
    domSnapshots: dedupeByArtifactId(bundles.flatMap((bundle) => bundle.domSnapshots)),
    normalizedVendorObservations: dedupeByField(bundles.flatMap((bundle) => bundle.normalizedVendorObservations), "vendorObservationId"),
    observedJourneys: dedupeByField(bundles.flatMap((bundle) => bundle.observedJourneys), "journeyId"),
    artifactRefs: dedupeByField(bundles.flatMap((bundle) => bundle.artifactRefs), "artifactId"),
    derivedRuntimeSignals: mergeDerivedRuntimeSignals(bundles),
    runtimeCoverage: mergeRuntimeCoverage(bundles)
  };
  merged.consentFlowComparisons = mergeShardConsentFlowComparisons(bundles);
  return canonicalEvidenceBundleSchema.parse(merged);
}

export function mergeLocalV2DagLambdaEvidenceLaneBundles(input: {
  artifactRoot: string;
  consentProof: CanonicalEvidenceBundle;
  policyEvidence: CanonicalEvidenceBundle;
  runtimeEvidence: CanonicalEvidenceBundle;
  runtimeEvidenceSource?: { sha256: string; sizeBytes: number };
  scanId: string;
  runtimeGraph?: RuntimeGraphDispatch;
}): CanonicalEvidenceBundle {
  const originalRuntime = input.runtimeEvidence;
  if (input.runtimeEvidenceSource && (originalRuntime.scanId !== input.scanId ||
    originalRuntime.url !== input.consentProof.url || originalRuntime.region !== input.consentProof.region ||
    originalRuntime.runtimeEvidenceClock !== undefined || originalRuntime.scanLaneRuns.length !== 1 ||
    originalRuntime.scanLaneRuns[0]?.laneId !== "runtime_evidence")) {
    throw new Error("Runtime clock source must be the isolated original runtime worker for this scan.");
  }
  const runtimeEvidenceClock = input.runtimeEvidenceSource ? runtimeEvidenceClockSchema.parse({
    contractVersion: "certscore.runtime-evidence-clock.v1", laneId: "runtime_evidence",
    scanId: originalRuntime.scanId, targetUrl: originalRuntime.url, region: originalRuntime.region,
    startedAt: originalRuntime.startedAt, completedAt: originalRuntime.completedAt, source: input.runtimeEvidenceSource,
  }) : undefined;
  const consentProof = rewriteEvidenceLaneArtifactPaths(input.consentProof, "consent_proof", input.artifactRoot);
  const runtimeEvidence = rewriteEvidenceLaneArtifactPaths(input.runtimeEvidence, "runtime_evidence", input.artifactRoot);
  const runtimeGraphs = verifyLaneRuntimeGraph(runtimeEvidence, input.scanId, "pre_consent", input.runtimeGraph);
  const policyEvidence = rewriteEvidenceLaneArtifactPaths(input.policyEvidence, "policy_evidence", input.artifactRoot);
  const runtimeCoverage = runtimeEvidence.runtimeCoverage;
  if (!runtimeCoverage) {
    throw new Error("Three-lane Lambda evidence merge requires typed runtime coverage from the runtime-evidence lane.");
  }
  const policySurfaceObservations = policyEvidence.policySurfaceObservations;
  const transportSecurityObservations = runtimeEvidence.transportSecurityObservations ?? [];
  const consentProofVisualUsable = consentProof.visualCapture?.status === "available" &&
    consentProof.screenshots.some((screenshot) =>
      screenshot.captureMethod !== "primary_placeholder" &&
      screenshot.captureMethod !== "fresh_context_placeholder" &&
      screenshot.retentionStatus === "available"
    );
  const consentProofInspectionUsable = consentProof.consentSurfaceInspection?.inspectionCompleted === true &&
    consentProof.consentSurfaceInspection.coverageStatus === "complete";
  const runtimeSnapshot = runtimeEvidence.screenshots.some(shot => shot.artifactId === RUNTIME_VIEWPORT_ID)
    ? getUsableRuntimeVisitSnapshot(runtimeEvidence, runtimeEvidence.domSnapshots) : undefined;
  const candidateShot = runtimeSnapshot && reviewedRuntimeViewport(runtimeEvidence, runtimeSnapshot);
  const viewport = runtimeSnapshot?.runtimeDocumentCapture?.viewport;
  let runtimeViewport: ScreenshotArtifact | undefined;
  const runtimeReview = runtimeEvidence.visualAccessReview ?? runtimeEvidence.visual_access_review;
  if (candidateShot && viewport && runtimeReview?.go_no_go !== "NO_GO" && runtimeEvidence.scanId === input.scanId && consentProof.scanId === input.scanId &&
      runtimeEvidence.normalizedUrl === consentProof.normalizedUrl && runtimeEvidence.region === consentProof.region &&
      runtimeEvidence.scanLaneRuns.length === 1 && hasRepresentativeRuntimeEvidence(runtimeEvidence) &&
      candidateShot.path === path.join(input.artifactRoot, `worker-runtime_evidence-${RUNTIME_VIEWPORT_FILENAME}`)) {
    try {
      if (statSync(candidateShot.path).size === viewport.sizeBytes &&
          createHash("sha256").update(readFileSync(candidateShot.path)).digest("hex") === viewport.sha256) {
        runtimeViewport = candidateShot;
      }
    } catch { /* Missing mirrored pixels cannot resolve a blank-page assessment. */ }
  }
  const noGoReconciliation = reconcileEvidenceLaneNoGoAssessment({
    consentProof,
    consentProofVisualUsable,
    runtimeViewport,
    runtimeEvidence,
  });
  const scanNoGoAssessment = noGoReconciliation.scanNoGoAssessment;
  const visualAccessReview = noGoReconciliation.visualAccessReview;
  const consentLaneStatus = (consentProof.scanNoGoAssessment ?? consentProof.scan_no_go_assessment)?.decision === "no_go"
    ? consentProof.screenshots.length > 0 || consentProof.consentUiObservations.length > 0
      ? "limited" as const
      : "not_testable" as const
    : consentProofVisualUsable && consentProofInspectionUsable
    ? "usable" as const
    : consentProof.screenshots.length > 0 || consentProof.consentUiObservations.length > 0
      ? "limited" as const
      : "not_testable" as const;
  const baseScanEvidenceLaneAssessment = buildScanEvidenceLaneAssessment({
    consentLaneStatus,
    consentLimitationKeys: [
      ...(!consentProofVisualUsable ? ["representative_pre_consent_screenshot_unavailable"] : []),
      ...(!consentProofInspectionUsable ? ["consent_control_inventory_incomplete"] : []),
    ],
    normalizedUrl: consentProof.normalizedUrl,
    policySurfaceObservations,
    runtimeCoverage,
    scanNoGoAssessment: scanNoGoAssessment ?? null,
    transportSecurityObservationCount: transportSecurityObservations.length,
  });
  const scanEvidenceLaneAssessment = noGoReconciliation.disagreement
    ? {
        ...baseScanEvidenceLaneAssessment,
        outcome: "partial_with_diagnostics" as const,
        limitationKeys: uniqueStrings([
          ...baseScanEvidenceLaneAssessment.limitationKeys,
          "evidence_lane_access_disagreement",
          `${noGoReconciliation.noGoLane}_lane_no_go`,
          `${noGoReconciliation.representativeLane}_lane_representative_page`,
        ]).slice(0, 24),
        evidenceRefs: uniqueStrings([
          ...baseScanEvidenceLaneAssessment.evidenceRefs,
          "scan_runtime_artifacts.scan_lane_runs",
        ]).slice(0, 24),
      }
    : baseScanEvidenceLaneAssessment;
  const artifactRefs = dedupeByField([
    ...consentProof.artifactRefs,
    ...runtimeEvidence.artifactRefs.filter(ref => ref.artifactId !== RUNTIME_VIEWPORT_ID || runtimeViewport),
    ...policyEvidence.artifactRefs,
  ], "artifactId");
  const modulesRun = dedupeByJson([
    ...consentProof.modulesRun,
    ...runtimeEvidence.modulesRun,
    ...policyEvidence.modulesRun,
  ]);
  const runtimeMetadataSnapshots = [...runtimeEvidence.domSnapshots].sort((a, b) => b.capturedAtMs - a.capturedAtMs).slice(0, 1);
  const runtimeCmsMetadataSnapshot = runtimeEvidenceClock && retainRuntimeCmsMetadataSnapshot(
    runtimeEvidence.domSnapshots, runtimeMetadataSnapshots[0],
    Date.parse(runtimeEvidence.completedAt) - Date.parse(runtimeEvidence.startedAt), runtimeEvidenceClock.source.sha256,
  );
  const merged = {
    ...consentProof,
    runtimeEvidenceClock,
    scanId: input.scanId,
    completedAt: new Date().toISOString(),
    scanProfile: {
      ...consentProof.scanProfile,
      enabledModules: ["preConsentRuntimeScanner", "policySurfaceScanner"],
      label: "Three-lane consent, runtime, and policy scan",
    },
    modulesRun,
    scanLaneRuns: [
      ...consentProof.scanLaneRuns,
      ...runtimeEvidence.scanLaneRuns,
      ...policyEvidence.scanLaneRuns,
    ],
    resourceInventoryContext: runtimeEvidence.resourceInventoryContext,
    runtimeTimeline: runtimeEvidence.runtimeTimeline,
    runtimeEvidenceGraphs: runtimeGraphs.graphs,
    runtimeEvidenceGraphDiagnostics: runtimeGraphs.diagnostics,
    networkEvents: runtimeEvidence.networkEvents,
    networkResponseEvents: runtimeEvidence.networkResponseEvents,
    automatedAccessObservation: runtimeEvidence.automatedAccessObservation,
    cookieEvents: runtimeEvidence.cookieEvents,
    cookieSnapshots: runtimeEvidence.cookieSnapshots,
    storageSnapshots: runtimeEvidence.storageSnapshots,
    scriptEvents: runtimeEvidence.scriptEvents,
    runtimeScriptEvidence: runtimeEvidence.runtimeScriptEvidence,
    storageReadTrace: runtimeEvidence.storageReadTrace,
    iframeEvents: runtimeEvidence.iframeEvents,
    collectionSurfaceInventory: runtimeEvidence.collectionSurfaceInventory,
    accessibilityAudit: runtimeEvidence.accessibilityAudit,
    formDestinationTrace: runtimeEvidence.formDestinationTrace,
    collectionSurfaceSnapshots: runtimeEvidence.collectionSurfaceSnapshots,
    collectionSurfaceObservations: runtimeEvidence.collectionSurfaceObservations ?? [],
    consentUiObservations: consentProof.consentUiObservations,
    consentInteractionEvents: consentProof.consentInteractionEvents,
    consentFlowObservations: consentProof.consentFlowObservations,
    consentActionCandidates: consentProof.consentActionCandidates,
    consentActionAttempts: consentProof.consentActionAttempts,
    consentFlowComparisons: consentProof.consentFlowComparisons,
    cmpRuntimeObservations: consentProof.cmpRuntimeObservations,
    cmpBasicEvidence: consentProof.cmpBasicEvidence,
    policySurfaceObservations,
    siteIntegrityObservation: runtimeEvidence.siteIntegrityObservation,
    transportSecurityObservations,
    screenshots: runtimeViewport ? [...consentProof.screenshots, runtimeViewport] : consentProof.screenshots,
    ...(runtimeViewport ? { homepageScreenshot: { status: "available" as const } } : {}),
    domSnapshots: consentProof.domSnapshots,
    // Runtime descriptive metadata must not replace consent-owned DOM evidence.
    runtimeMetadataSnapshots,
    runtimeCmsMetadataSnapshot,
    normalizedVendorObservations: runtimeEvidence.normalizedVendorObservations,
    observedJourneys: runtimeEvidence.observedJourneys,
    artifactRefs,
    derivedRuntimeSignals: {
      ...runtimeEvidence.derivedRuntimeSignals,
      consentBannerLikelyPresent: consentProof.derivedRuntimeSignals.consentBannerLikelyPresent,
      notes: uniqueStrings([
        ...(runtimeEvidence.derivedRuntimeSignals.notes ?? []),
        "Consent, runtime, and policy evidence were captured by independent bounded Lambda lanes.",
      ]),
    },
    runtimeCoverage,
    consentSurfaceInspection: consentProof.consentSurfaceInspection,
    policySurfaceInspection: policyEvidence.policySurfaceInspection,
    visualCapture: consentProof.visualCapture,
    scanNoGoAssessment: scanNoGoAssessment ?? undefined,
    scan_no_go_assessment: scanNoGoAssessment ?? undefined,
    visualAccessReview: visualAccessReview ?? undefined,
    visual_access_review: visualAccessReview ?? undefined,
    scanEvidenceLaneAssessment,
    scan_evidence_lane_assessment: scanEvidenceLaneAssessment,
  };
  return canonicalEvidenceBundleSchema.parse(merged);
}

export function verifyLaneRuntimeGraph(bundle: CanonicalEvidenceBundle, scanId: string, scenario: "pre_consent" | "gpc", dispatch?: RuntimeGraphDispatch): { graphs: NonNullable<CanonicalEvidenceBundle["runtimeEvidenceGraphs"]>; diagnostics: NonNullable<CanonicalEvidenceBundle["runtimeEvidenceGraphDiagnostics"]> } {
  const candidates = bundle.runtimeEvidenceGraphs ?? [];
  if (!dispatch) return { graphs: [], diagnostics: candidates.length ? [{ scenario, reason: "unexpected_capture" }] : [] };
  const rejected = bundle.runtimeEvidenceGraphDiagnostics?.find(row => row.scenario === scenario);
  if (rejected) return { graphs: [], diagnostics: [rejected] };
  if (candidates.length !== 1) return { graphs: [], diagnostics: [{ scenario, reason: candidates.length ? "ambiguous" : "unavailable" }] };
  const verified = verifyRuntimeEvidenceGraph(candidates[0], { scanId, scenario, mode: dispatch.mode, sha256: value => createHash("sha256").update(value).digest("hex") });
  if (!verified.graph) return { graphs: [], diagnostics: [{ scenario, reason: verified.reason ?? "malformed" }] };
  const captureId = `${scanId}:${scenario === "pre_consent" ? "runtime_evidence" : "gpc_observation"}`;
  if (dispatch.scanId !== scanId || verified.graph.captureId !== captureId) return { graphs: [], diagnostics: [{ scenario, reason: "capture_identity_mismatch" }] };
  return { graphs: [verified.graph], diagnostics: [] };
}

function reconcileEvidenceLaneNoGoAssessment(input: {
  consentProof: CanonicalEvidenceBundle;
  consentProofVisualUsable: boolean;
  runtimeViewport?: ScreenshotArtifact;
  runtimeEvidence: CanonicalEvidenceBundle;
}): {
  disagreement: boolean;
  noGoLane: "consent_proof" | "runtime_evidence" | null;
  representativeLane: "consent_proof" | "runtime_evidence" | null;
  scanNoGoAssessment: ScanNoGoAssessment | null;
  visualAccessReview: CanonicalEvidenceBundle["visualAccessReview"] | null;
} {
  const consentAssessment = input.consentProof.scanNoGoAssessment ?? input.consentProof.scan_no_go_assessment;
  const runtimeAssessment = input.runtimeEvidence.scanNoGoAssessment ?? input.runtimeEvidence.scan_no_go_assessment;
  const consentVisualReview = input.consentProof.visualAccessReview ?? input.consentProof.visual_access_review;
  const runtimeVisualReview = input.runtimeEvidence.visualAccessReview ?? input.runtimeEvidence.visual_access_review;
  const consentNoGo = consentAssessment?.decision === "no_go";
  const runtimeNoGo = runtimeAssessment?.decision === "no_go";
  const consentRun = input.consentProof.scanLaneRuns.find((lane) => lane.laneId === "consent_proof");
  const runtimeRun = input.runtimeEvidence.scanLaneRuns.find((lane) => lane.laneId === "runtime_evidence");
  const consentRepresentative = input.consentProofVisualUsable &&
    consentRun?.executionOutcome === "success" &&
    consentRun.accessOutcome === "representative_page";
  const sparseConsentNoGo = consentNoGo && ["blank_or_unusable_page", "loading_or_stalled"].includes(consentAssessment.reasonCodes[0] ?? "") &&
    consentAssessment.reasonCodes.every(reason => ["blank_or_unusable_page", "loading_or_stalled", "scan_no_go_corroborated"].includes(reason));
  const timedOutRuntime = runtimeRun?.executionOutcome === "degraded" &&
    runtimeRun.navigationAttempts?.some(attempt => attempt.outcome === "committed_timeout");
  const runtimeRepresentative = input.runtimeEvidence.runtimeCoverage?.coverageStatus !== "limited_none" &&
    (runtimeRun?.executionOutcome === "success" || (timedOutRuntime && sparseConsentNoGo && input.runtimeViewport)) &&
    runtimeRun?.accessOutcome === "representative_page" && hasRepresentativeRuntimeEvidence(input.runtimeEvidence);
  const timedOutCandidate = timedOutRuntime && input.runtimeEvidence.domSnapshots.some(snapshot =>
    snapshot.runtimeDocumentCapture?.viewportAttempted);
  const consentCaptureOnly = consentNoGo && !runtimeRepresentative && !timedOutCandidate &&
    input.runtimeEvidence.domSnapshots.some(snapshot => Boolean(snapshot.runtimeDocumentCapture)) &&
    ["blank_or_unusable_page", "loading_or_stalled"].includes(consentAssessment.reasonCodes[0] ?? "");
  // An independent sparse consent visit cannot turn an unresolved runtime
  // capture into a target-site state. A verified runtime access error can.
  if (consentCaptureOnly) {
    return {
      disagreement: false,
      noGoLane: null,
      representativeLane: null,
      scanNoGoAssessment: runtimeAssessment ?? null,
      visualAccessReview: runtimeVisualReview ?? null,
    };
  }
  const noGoLane = consentNoGo && !runtimeNoGo && runtimeRepresentative
    ? "consent_proof" as const
    : runtimeNoGo && !consentNoGo && consentRepresentative
      ? "runtime_evidence" as const
      : null;
  const representativeLane = noGoLane === "consent_proof"
    ? "runtime_evidence" as const
    : noGoLane === "runtime_evidence"
      ? "consent_proof" as const
      : null;
  const selectedAssessment = consentNoGo
    ? consentAssessment
    : runtimeNoGo
      ? runtimeAssessment
      : consentAssessment ?? runtimeAssessment;
  const selectedVisualReview = consentNoGo
    ? consentVisualReview
    : runtimeNoGo
      ? runtimeVisualReview
      : consentVisualReview ?? runtimeVisualReview;
  if (!selectedAssessment || !noGoLane || !representativeLane) {
    return {
      disagreement: false,
      noGoLane: null,
      representativeLane: null,
      scanNoGoAssessment: selectedAssessment ?? null,
      visualAccessReview: selectedVisualReview ?? null,
    };
  }
  return {
    disagreement: true,
    noGoLane,
    representativeLane,
    scanNoGoAssessment: {
      ...selectedAssessment,
      decision: "continue_with_diagnostics",
      scanNoGoConfidence: Math.min(selectedAssessment.scanNoGoConfidence, 0.72),
      contradictorCodes: uniqueStrings([
        ...selectedAssessment.contradictorCodes,
        `independent_${representativeLane}_representative_page`,
      ]).slice(0, 16),
      supportingSignals: {
        ...selectedAssessment.supportingSignals,
        evidenceLaneAccessDisagreement: true,
        ...(input.runtimeViewport && representativeLane === "runtime_evidence"
          ? { verifiedRuntimeViewport: input.runtimeViewport.artifactId } : {}),
        noGoLane,
        representativeLane,
      },
      evidenceRefs: uniqueStrings([
        ...selectedAssessment.evidenceRefs,
        "scan_runtime_artifacts.scan_lane_runs",
      ]).slice(0, 16),
    },
    visualAccessReview: selectedVisualReview ?? null,
  };
}

function rewriteEvidenceLaneArtifactPaths<T>(
  value: T,
  workerLane: LocalV2DagLambdaWorkerLane,
  artifactRoot: string,
  ancestors: string[] = [],
): T {
  if (Array.isArray(value)) {
    return value.map((entry) => rewriteEvidenceLaneArtifactPaths(entry, workerLane, artifactRoot, ancestors)) as T;
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const rewritten = Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, entry]) => {
    if (key === "path" && typeof entry === "string" && isTypedEvidenceArtifactPath(ancestors)) {
      const fileName = path.basename(entry);
      const mirroredFileName = shouldPromoteEvidenceLaneArtifact(workerLane, fileName)
        ? safeAuxiliaryFileName(fileName)
        : safeAuxiliaryFileName(`worker-${workerLane}-${fileName}`);
      return [key, path.join(artifactRoot, mirroredFileName)];
    }
    return [key, rewriteEvidenceLaneArtifactPaths(entry, workerLane, artifactRoot, [...ancestors, key])];
  }));
  return rewritten as T;
}

function isTypedEvidenceArtifactPath(ancestors: string[]) {
  return ancestors.some((key) =>
    key === "artifactRefs" ||
    key === "evidenceRefs" ||
    key === "screenshots" ||
    key === "domSnapshots"
  );
}

function selectDiagnosticScreenshot(screenshots: ScreenshotArtifact[]): ScreenshotArtifact[] {
  const deduped = dedupeByArtifactId(screenshots);
  const baseline = [
    "screenshot_pre_consent_geometry_proof",
    "screenshot_pre_consent_settled",
    "screenshot_pre_consent_full_page",
    "screenshot_pre_consent",
    "screenshot_baseline_pre_consent_before",
  ].flatMap((artifactId) =>
    deduped.find((screenshot) => screenshot.artifactId === artifactId) ?? []
  )[0] ?? deduped.find((screenshot) => /pre[_-]?consent|baseline/i.test(screenshot.artifactId));
  const selected = baseline ?? deduped[0];
  return selected ? [selected] : [];
}

function mergeShardConsentFlowComparisons(
  bundles: CanonicalEvidenceBundle[],
): CanonicalEvidenceBundle["consentFlowComparisons"] {
  return dedupeByField(bundles.flatMap((bundle) => bundle.consentFlowComparisons), "comparisonId");
}

function dedupeByEventId<T extends { eventId?: string }>(items: T[]): T[] {
  return dedupeByField(items, "eventId");
}

function dedupeByArtifactId<T extends { artifactId?: string }>(items: T[]): T[] {
  return dedupeByField(items, "artifactId");
}

function dedupeByField<T extends Record<string, unknown>>(items: T[], field: string): T[] {
  const seen = new Set<string>();
  const values: T[] = [];
  for (const item of items) {
    const rawKey = item[field];
    const key = typeof rawKey === "string" && rawKey.length > 0 ? rawKey : JSON.stringify(item);
    if (!seen.has(key)) {
      seen.add(key);
      values.push(item);
    }
  }
  return values;
}

function dedupeByJson<T>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = JSON.stringify(item);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function mergeDerivedRuntimeSignals(bundles: CanonicalEvidenceBundle[]): CanonicalEvidenceBundle["derivedRuntimeSignals"] {
  const [base] = bundles;
  if (!base) {
    throw new Error("Cannot merge local v2 DAG Lambda shards without a base bundle.");
  }
  const signal = base.derivedRuntimeSignals;
  return {
    ...signal,
    consentBannerLikelyPresent: bundles.some((bundle) => bundle.derivedRuntimeSignals.consentBannerLikelyPresent === true),
    preConsentTrackingObserved: bundles.some((bundle) => bundle.derivedRuntimeSignals.preConsentTrackingObserved),
    sessionReplayOrBehavioralAnalyticsObserved: bundles.some((bundle) => bundle.derivedRuntimeSignals.sessionReplayOrBehavioralAnalyticsObserved),
    thirdPartyCookiesPreConsentObserved: bundles.some((bundle) => bundle.derivedRuntimeSignals.thirdPartyCookiesPreConsentObserved),
    thirdPartyVendorsObserved: bundles.some((bundle) => bundle.derivedRuntimeSignals.thirdPartyVendorsObserved)
  };
}

function mergeRuntimeCoverage(bundles: CanonicalEvidenceBundle[]): CanonicalEvidenceBundle["runtimeCoverage"] {
  const coverages = bundles.map((bundle) => bundle.runtimeCoverage).filter((coverage): coverage is NonNullable<CanonicalEvidenceBundle["runtimeCoverage"]> => Boolean(coverage));
  if (coverages.length === 0) {
    return undefined;
  }
  const coverageStatus = coverages.some((coverage) => coverage.coverageStatus === "usable")
    ? "usable"
    : coverages.some((coverage) => coverage.coverageStatus === "limited_partial")
      ? "limited_partial"
      : coverages[0]?.coverageStatus ?? "not_applicable";
  return {
    coverageStatus,
    fallbackModesUsed: uniqueStrings(coverages.flatMap((coverage) => coverage.fallbackModesUsed)),
    limitationKeys: uniqueStrings(coverages.flatMap((coverage) => coverage.limitationKeys)),
    notes: uniqueStrings(coverages.flatMap((coverage) => coverage.notes)),
    observationCounts: coverages.reduce((counts, coverage) => ({
      cookieEvents: counts.cookieEvents + coverage.observationCounts.cookieEvents,
      cookiesBeforeConsent: counts.cookiesBeforeConsent + coverage.observationCounts.cookiesBeforeConsent,
      networkEvents: counts.networkEvents + coverage.observationCounts.networkEvents,
      normalizedVendors: counts.normalizedVendors + coverage.observationCounts.normalizedVendors,
      observedJourneys: counts.observedJourneys + coverage.observationCounts.observedJourneys,
      thirdPartyRequests: counts.thirdPartyRequests + coverage.observationCounts.thirdPartyRequests
    }), {
      cookieEvents: 0,
      cookiesBeforeConsent: 0,
      networkEvents: 0,
      normalizedVendors: 0,
      observedJourneys: 0,
      thirdPartyRequests: 0
    }),
    silentEmpty: coverages.every((coverage) => coverage.silentEmpty)
  };
}

function uniqueStrings<T extends string>(values: T[]): T[] {
  return [...new Set(values)];
}

export function buildLocalV2DagLambdaRuntimeDiagnostics(env: NodeJS.ProcessEnv = process.env) {
  const memorySizeMb = Number.parseInt(env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE ?? "", 10);
  const proxyServer = firstTrimmedRuntimeEnv(env, [
    "CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER",
    "SCAN_PROXY_SERVER",
    "CERTSCORE_CHROMIUM_PROXY_SERVER",
  ]);
  const scanProxyEnabled = scanProxyEnabledEnv(env);
  const egressLabel = firstTrimmedRuntimeEnv(env, [
    "SCAN_EGRESS_LABEL",
    "CERTSCORE_V2_DAG_LAMBDA_EGRESS_LABEL",
  ]);
  return {
    awsLambdaRuntime: isAwsLambdaRuntime(env),
    chromiumContextOptions: chromiumContextDiagnostics(env),
    chromiumLaunchArgs: chromiumLaunchArgs({ env }),
    chromiumProxyAuthConfigured: Boolean(firstTrimmedRuntimeEnv(env, [
      "CERTSCORE_V2_DAG_LAMBDA_PROXY_USERNAME",
      "CERTSCORE_CHROMIUM_PROXY_USERNAME",
      "CERTSCORE_V2_DAG_LAMBDA_PROXY_PASSWORD",
      "CERTSCORE_CHROMIUM_PROXY_PASSWORD",
    ])),
    chromiumProxyConfigured: scanProxyEnabled && Boolean(proxyServer),
    chromiumSingleProcessEnabled: lambdaChromiumSingleProcessEnabled(env),
    egressLabel: egressLabel ? egressLabel.slice(0, 80) : null,
    expectedEgressRegion: firstTrimmedRuntimeEnv(env, [
      "CERTSCORE_V2_DAG_LAMBDA_EXPECTED_EGRESS_REGION",
    ])?.slice(0, 80) ?? null,
    egressPublicIpHashConfigured: Boolean(firstTrimmedRuntimeEnv(env, [
      "CERTSCORE_V2_DAG_LAMBDA_EGRESS_PUBLIC_IP_HASH",
    ])),
    memorySizeMb: Number.isFinite(memorySizeMb) ? memorySizeMb : null,
    nodeVersion: process.version,
    regionalEgressRequired: regionalEgressRequired(env),
    scanProxyEnabled,
    platform: process.platform,
    architecture: process.arch
  };
}

function scanProxyEnabledEnv(env: NodeJS.ProcessEnv = process.env) {
  const value = env.SCAN_PROXY_ENABLED?.trim().toLowerCase();
  return value !== "false" && value !== "0" && value !== "off";
}

function chromiumContextDiagnostics(env: NodeJS.ProcessEnv) {
  const options = chromiumContextOptions(env);
  const acceptLanguage = firstTrimmedRuntimeEnv(env, [
    "CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_ACCEPT_LANGUAGE",
    "CERTSCORE_CHROMIUM_ACCEPT_LANGUAGE",
  ]);
  const locale = firstTrimmedRuntimeEnv(env, [
    "CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_LOCALE",
    "CERTSCORE_CHROMIUM_LOCALE",
  ]);
  const timezoneId = firstTrimmedRuntimeEnv(env, [
    "CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_TIMEZONE_ID",
    "CERTSCORE_CHROMIUM_TIMEZONE_ID",
  ]);
  const userAgent = options.userAgent;
  const httpUserAgent = options.extraHTTPHeaders?.["User-Agent"];
  return {
    acceptLanguage: acceptLanguage ?? null,
    locale: locale ?? null,
    timezoneId: timezoneId ?? null,
    userAgent: userAgent ? userAgent.slice(0, 240) : null,
    userAgentConfigured: Boolean(userAgent),
    ...(httpUserAgent ? {
      httpUserAgent: httpUserAgent.slice(0, 240),
      browserIdentityMode: "native_navigator_crawler_http.v1",
    } : {}),
    viewport: { width: 1366, height: 900 }
  };
}

function firstTrimmedRuntimeEnv(env: NodeJS.ProcessEnv, keys: string[]) {
  for (const key of keys) {
    const value = env[key]?.trim();
    if (value) {
      return value;
    }
  }
  return undefined;
}

export function buildLocalV2DagLambdaScanTuning(env: NodeJS.ProcessEnv = process.env) {
  return {
    actionFinalSettleMs: boundedIntegerEnv(env.CERTSCORE_V2_DAG_LAMBDA_ACTION_FINAL_SETTLE_MS, {
      defaultValue: 350,
      max: 2_000,
      min: 350
    }),
    consentFlowScreenshotMode: consentFlowScreenshotModeEnv(env.CERTSCORE_V2_DAG_LAMBDA_CONSENT_FLOW_SCREENSHOT_MODE),
    evidenceDiagnosticMode: env.CERTSCORE_V2_DAG_LAMBDA_EVIDENCE_DIAGNOSTIC_MODE === "webmd" ? "webmd" as const : "off" as const,
    preConsentScreenshotMode: preConsentScreenshotModeEnv(env.CERTSCORE_V2_DAG_LAMBDA_PRECONSENT_SCREENSHOT_MODE),
    preConsentScreenshotTimeoutMs: boundedIntegerEnv(env.CERTSCORE_V2_DAG_LAMBDA_PRECONSENT_SCREENSHOT_TIMEOUT_MS, {
      defaultValue: LOCAL_V2_DAG_LAMBDA_DEFAULT_PRECONSENT_SCREENSHOT_TIMEOUT_MS,
      max: 15_000,
      min: 500
    }),
    preConsentVisualFallbackDeadlineMs: boundedIntegerEnv(env.CERTSCORE_V2_DAG_LAMBDA_PRECONSENT_VISUAL_FALLBACK_DEADLINE_MS, {
      defaultValue: LOCAL_V2_DAG_LAMBDA_DEFAULT_PRECONSENT_VISUAL_FALLBACK_DEADLINE_MS,
      max: 30_000,
      min: 1_000
    }),
    scenarioConcurrency: boundedIntegerEnv(env.CERTSCORE_V2_DAG_LAMBDA_SCENARIO_CONCURRENCY, {
      defaultValue: 1,
      max: 4,
      min: 1
    }),
    scenarioResourceMode: scenarioResourceModeEnv(env.CERTSCORE_V2_DAG_LAMBDA_SCENARIO_RESOURCE_MODE)
  };
}

function scenarioResourceModeEnv(value: string | undefined): "normal" | "lean" | "cmp_safe" {
  if (value === "normal" || value === "lean" || value === "cmp_safe") {
    return value;
  }
  return "cmp_safe";
}

function consentFlowScreenshotModeEnv(value: string | undefined): "auto" | "none" {
  return value === "auto" ? "auto" : "none";
}

function preConsentScreenshotModeEnv(value: string | undefined): "always" | "selective" | "never" {
  if (value === "selective" || value === "never") {
    return value;
  }
  return "always";
}

function effectiveActionFinalSettleMs(
  payload: LocalV2DagLambdaDispatchPayload,
  scanTuning: ReturnType<typeof buildLocalV2DagLambdaScanTuning>
) {
  if (payload.debugOverrides?.actionFinalSettleMs !== undefined) {
    return payload.debugOverrides.actionFinalSettleMs;
  }
  if (isStrongWebMdEvidenceMode(payload, scanTuning)) {
    return Math.max(scanTuning.actionFinalSettleMs, 2_000);
  }
  return scanTuning.actionFinalSettleMs;
}

function effectiveActionSearchDeadlineMs(payload: LocalV2DagLambdaDispatchPayload) {
  return payload.debugOverrides?.actionSearchDeadlineMs;
}

function effectiveConsentFlowDeadlineMs(
  payload: LocalV2DagLambdaDispatchPayload,
  scanTuning: ReturnType<typeof buildLocalV2DagLambdaScanTuning>
) {
  if (payload.debugOverrides?.consentFlowDeadlineMs !== undefined) {
    return payload.debugOverrides.consentFlowDeadlineMs;
  }
  return isStrongWebMdEvidenceMode(payload, scanTuning) ? 45_000 : 30_000;
}

function effectivePreActionObservationMs(payload: LocalV2DagLambdaDispatchPayload) {
  return payload.debugOverrides?.preActionObservationMs;
}

function effectiveOneTrustHiddenActionMode(payload: LocalV2DagLambdaDispatchPayload) {
  return payload.targetEnvironment === "local"
    ? payload.debugOverrides?.oneTrustHiddenActionMode
    : undefined;
}

function effectiveScenarioConcurrency(
  payload: LocalV2DagLambdaDispatchPayload,
  scanTuning: ReturnType<typeof buildLocalV2DagLambdaScanTuning>
) {
  if (payload.debugOverrides?.scenarioConcurrency !== undefined) {
    return payload.debugOverrides.scenarioConcurrency;
  }
  return isStrongWebMdEvidenceMode(payload, scanTuning) ? 1 : scanTuning.scenarioConcurrency;
}

function effectiveScenarioResourceMode(
  payload: LocalV2DagLambdaDispatchPayload,
  scanTuning: ReturnType<typeof buildLocalV2DagLambdaScanTuning>
) {
  return payload.debugOverrides?.scenarioResourceMode ?? scanTuning.scenarioResourceMode;
}

function isStrongWebMdEvidenceMode(
  payload: LocalV2DagLambdaDispatchPayload,
  scanTuning: ReturnType<typeof buildLocalV2DagLambdaScanTuning>
) {
  return isWebMdTarget(payload.targetUrl) &&
    (payload.strongEvidenceMode === "webmd" || scanTuning.evidenceDiagnosticMode === "webmd");
}

function isWebMdTarget(url: string) {
  try {
    const hostname = new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
    return hostname === "webmd.com" || hostname.endsWith(".webmd.com");
  } catch {
    return false;
  }
}

function boundedIntegerEnv(
  value: string | undefined,
  input: { defaultValue: number; max: number; min: number }
) {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) {
    return input.defaultValue;
  }
  return Math.min(input.max, Math.max(input.min, parsed));
}

export function artifactPointersFromPaths(input: {
  artifactRoot: string;
  manifestPath: string;
  scanArtifactPath: string;
  workspaceRoot?: string;
}): LocalV2DagLambdaArtifactPointers {
  const workspaceRoot = input.workspaceRoot ?? process.cwd();
  return {
    manifestUri: fileUri(input.manifestPath, workspaceRoot),
    scanArtifactUri: fileUri(input.scanArtifactPath, workspaceRoot)
  };
}

export function artifactPointersFromS3Keys(input: {
  bucket: string;
  keyPrefix: string;
  manifestFileName: string;
  scanArtifactFileName: string;
}): LocalV2DagLambdaArtifactPointers {
  const prefix = input.keyPrefix.replace(/^\/+|\/+$/g, "");
  return {
    manifestUri: s3Uri(input.bucket, `${prefix}/${input.manifestFileName}`),
    scanArtifactUri: s3Uri(input.bucket, `${prefix}/${input.scanArtifactFileName}`)
  };
}

function requireArtifactBucket() {
  const bucket = compactString(process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET);
  if (!bucket) {
    throw new Error("Local v2 DAG Lambda artifact handoff requires CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET.");
  }
  return bucket;
}

function artifactKeyPrefix(payload: Pick<LocalV2DagLambdaDispatchPayload, "scanId" | "orchestrationMode" | "workerLane">) {
  const prefix = compactString(process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_PREFIX) ?? "v2-dag-lambda/local";
  const scanPrefix = `${prefix.replace(/^\/+|\/+$/g, "")}/${payload.scanId}`;
  return payload.orchestrationMode === "worker" && payload.workerLane
    ? `${scanPrefix}/lanes/${payload.workerLane}`
    : scanPrefix;
}

function s3Uri(bucket: string, key: string) {
  return `s3://${bucket}/${key.replace(/^\/+/g, "")}`;
}

async function writeAndUploadFailureDiagnostic(input: {
  artifactChainTimeoutMs: number;
  artifactRoot: string;
  cancellationReason: string;
  publicNetworkGuard?: PublicNetworkGuardDiagnostic;
  cancellationObservedAt: Date;
  cancellationRequestedAt?: Date;
  handlerStartedAt: Date;
  payload: LocalV2DagLambdaDispatchPayload;
  s3Client?: S3PutClient;
  scannerWorkTimeoutMs: number;
  terminalPublicationReserveMs: number;
  terminalLaneEvidence?: TerminalLaneEvidence;
}): Promise<{ artifactMetadata: LocalV2DagLambdaArtifactMetadata; artifactPointers: LocalV2DagLambdaArtifactPointers }> {
  const phaseRecord: Record<string, unknown> = await readFile(path.join(input.artifactRoot, "V2ScanCorePhases.json"), "utf8")
    .then((value) => asRecord(JSON.parse(value)))
    .catch((): Record<string, unknown> => ({}));
  const checkpoints = Array.isArray(phaseRecord.checkpoints)
    ? phaseRecord.checkpoints.slice(0, 100).map((value) => {
      const row = asRecord(value);
      const detail = asRecord(row.detail);
      return {
        at: compactString(row.at) ?? undefined,
        elapsedMs: typeof row.elapsedMs === "number" ? row.elapsedMs : undefined,
        name: compactString(row.name) ?? "unknown",
        status: compactString(row.status) ?? "unknown",
        detail: {
          deadlineMs: typeof detail.deadlineMs === "number" ? detail.deadlineMs : undefined,
          durationMs: typeof detail.durationMs === "number" ? detail.durationMs : undefined,
          reason: compactString(detail.reason) ?? undefined,
          status: compactString(detail.status) ?? undefined,
        },
      };
    })
    : [];
  const egressRecord: Record<string, unknown> = await readFile(path.join(input.artifactRoot, "EgressPreflight.json"), "utf8")
    .then((value) => asRecord(JSON.parse(value)))
    .catch((): Record<string, unknown> => ({}));
  const egressAttempts = Array.isArray(egressRecord.attempts)
    ? egressRecord.attempts.slice(0, 4).map((value) => {
      const row = asRecord(value);
      const observed = asRecord(row.observed);
      const observedIp = compactString(observed.ip);
      return {
        durationMs: typeof row.durationMs === "number" ? row.durationMs : undefined,
        error: compactString(row.error)?.slice(0, 240) ?? null,
        mode: compactString(row.mode)?.slice(0, 40) ?? "unknown",
        observedPublicIpHash: observedIp
          ? `sha256:${createHash("sha256").update(observedIp).digest("hex")}`
          : null,
        probeStatus: compactString(row.probeStatus)?.slice(0, 40) ?? "unknown",
        provider: compactString(row.provider)?.slice(0, 80) ?? null,
        regionVerificationSource: compactString(row.regionVerificationSource)?.slice(0, 80) ?? null,
      };
    })
    : [];
  const egressPreflight = Object.keys(egressRecord).length > 0
    ? {
      artifactVersion: compactString(egressRecord.artifactVersion)?.slice(0, 80) ?? null,
      attempts: egressAttempts,
      error: compactString(egressRecord.error)?.slice(0, 240) ?? null,
      expectedEgressPublicIpHash: compactString(egressRecord.expectedEgressPublicIpHash)?.slice(0, 80) ?? null,
      expectedEgressRegion: compactString(egressRecord.expectedEgressRegion)?.slice(0, 80) ?? null,
      probeStatus: compactString(egressRecord.probeStatus)?.slice(0, 40) ?? null,
      provider: compactString(egressRecord.provider)?.slice(0, 80) ?? null,
      proxyModeEnabled: egressRecord.proxyModeEnabled === true,
      regionVerificationSource: compactString(egressRecord.regionVerificationSource)?.slice(0, 80) ?? null,
    }
    : null;
  const body = Buffer.from(`${JSON.stringify({
    artifactOnly: true,
    artifactVersion: "certscore.v2_lambda_failure_diagnostic.3",
    ...(input.terminalLaneEvidence ? { terminalLaneEvidence: terminalLaneEvidenceSchema.parse(input.terminalLaneEvidence) } : {}),
    cancellationReason: input.cancellationReason.slice(0, 240),
    ...(input.publicNetworkGuard ? { publicNetworkGuard: input.publicNetworkGuard } : {}),
    cancellationObservedAt: input.cancellationObservedAt.toISOString(),
    ...(input.cancellationRequestedAt ? {
      cancellationRequestedAt: input.cancellationRequestedAt.toISOString(),
      cancellationObservationDelayMs: Math.max(
        0,
        input.cancellationObservedAt.getTime() - input.cancellationRequestedAt.getTime(),
      ),
    } : {}),
    configuredBudgets: {
      artifactChainTimeoutMs: input.artifactChainTimeoutMs,
      scannerWorkTimeoutMs: input.scannerWorkTimeoutMs,
    },
    generatedAt: new Date().toISOString(),
    diagnosticUploadStartedAt: new Date().toISOString(),
    handlerElapsedMs: Date.now() - input.handlerStartedAt.getTime(),
    egressPreflight,
    lastActionStage: retainedActionStage(phaseRecord.lastStage),
    interruptedActionStage: retainedActionStage(phaseRecord.interruptedStage),
    lastCheckpoint: checkpoints.at(-1) ?? null,
    phaseCheckpoints: checkpoints,
    productionFindingIntegration: false,
    scanId: input.payload.scanId,
    terminalPublicationReserveMs: input.terminalPublicationReserveMs,
  })}\n`, "utf8");
  const sha256 = createHash("sha256").update(body).digest("hex");
  const bucket = requireArtifactBucket();
  const key = `${artifactKeyPrefix(input.payload)}/failure/FailureDiagnostic.json`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Failure diagnostic upload deadline reached.")), 1_500);
  try {
    const s3Client = input.s3Client ?? localV2DagLambdaS3Client(input.payload.awsRegion);
    await s3Client.send(new PutObjectCommand({
      Body: body,
      Bucket: bucket,
      ContentType: "application/json",
      Key: key,
      Metadata: {
        "certscore-artifact-field": "failureDiagnosticUri",
        "certscore-artifact-sha256": sha256,
        "certscore-artifact-size-bytes": String(body.byteLength),
        "certscore-production-finding-integration": "false",
        "certscore-v2-artifact-only": "true",
      },
    }), { abortSignal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
  return {
    artifactMetadata: { failureDiagnosticUri: { sha256, sizeBytes: body.byteLength } },
    artifactPointers: { failureDiagnosticUri: s3Uri(bucket, key) },
  };
}

function parseS3Uri(uri: string) {
  if (!uri.startsWith("s3://")) {
    throw new Error(`Local v2 DAG Lambda artifact URI must be s3://, got ${uri.slice(0, 24)}.`);
  }
  const withoutScheme = uri.slice("s3://".length);
  const slashIndex = withoutScheme.indexOf("/");
  if (slashIndex <= 0 || slashIndex === withoutScheme.length - 1) {
    throw new Error("Local v2 DAG Lambda artifact URI is missing bucket or key.");
  }
  return {
    bucket: withoutScheme.slice(0, slashIndex),
    key: withoutScheme.slice(slashIndex + 1)
  };
}

async function artifactObjectMetadata(filePath: string) {
  const body = await readFile(filePath);
  return {
    body,
    sha256: createHash("sha256").update(body).digest("hex"),
    sizeBytes: body.byteLength
  };
}

const CORE_ARTIFACT_FILE_NAMES = new Set([
  "CanonicalEvidenceBundle.json",
  "LambdaArtifactMirrorManifest.json",
  "LocalV2DagLambdaManifest.json"
]);

export async function uploadAuxiliaryArtifactFiles(input: {
  bundle?: CanonicalEvidenceBundle;
  attemptTimeoutMs?: number;
  artifactRoot: string;
  maxAttempts?: number;
  payload: LocalV2DagLambdaDispatchPayload;
  s3Client?: S3PutClient;
  signal?: AbortSignal;
  consentGeometry?: "only" | "exclude";
}): Promise<LocalV2DagLambdaAuxiliaryArtifact[]> {
  const entries = await readdir(input.artifactRoot, { withFileTypes: true });
  const bundle = input.bundle;
  const snapshot = (bundle?.runtimeMetadataSnapshots ?? bundle?.domSnapshots)?.find(row => row.runtimeDocumentCapture?.viewport);
  const shot = bundle && snapshot && reviewedRuntimeViewport(bundle, snapshot);
  const viewport = snapshot?.runtimeDocumentCapture?.viewport;
  const fileNames = entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter(fileName => input.consentGeometry === undefined ||
      (fileName === CONSENT_GEOMETRY_FILE) === (input.consentGeometry === "only"))
    .filter((fileName) => isSupportedAuxiliaryFileName(fileName) && !CORE_ARTIFACT_FILE_NAMES.has(fileName))
    .filter(fileName => !fileName.endsWith(RUNTIME_VIEWPORT_FILENAME) ||
      (shot && path.resolve(input.artifactRoot, fileName) === path.resolve(shot.path)))
    .sort();
  if (fileNames.length === 0) {
    return [];
  }

  const bucket = requireArtifactBucket();
  const prefix = artifactKeyPrefix(input.payload).replace(/^\/+|\/+$/g, "");
  const maxAttempts = Math.max(1, input.maxAttempts ?? (
    input.s3Client ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS
  ));
  const attemptTimeoutMs = Math.max(10, input.attemptTimeoutMs ?? LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS);
  return Promise.all(fileNames.map(async (fileName) => {
    const object = await artifactObjectMetadata(path.join(input.artifactRoot, fileName));
    if (fileName.endsWith(RUNTIME_VIEWPORT_FILENAME) &&
        (object.sha256 !== viewport?.sha256 || object.sizeBytes !== viewport.sizeBytes)) {
      throw new Error("Reviewed runtime viewport bytes changed before upload.");
    }
    const key = `${prefix}/auxiliary/${fileName}`;
    const command = new PutObjectCommand({
      Body: object.body,
      Bucket: bucket,
      ContentType: auxiliaryContentType(fileName),
      Key: key,
      Metadata: {
        "certscore-artifact-field": "auxiliaryArtifact",
        "certscore-artifact-sha256": object.sha256,
        "certscore-artifact-size-bytes": String(object.sizeBytes),
        "certscore-production-finding-integration": "false",
        "certscore-v2-artifact-only": "true"
      }
    });
    await sendWithBoundedRetries({
      attemptTimeoutMs,
      maxAttempts,
      operation: (attemptSignal) => (
        input.s3Client ?? localV2DagLambdaS3Client(input.payload.awsRegion)
      ).send(command, { abortSignal: attemptSignal }),
      operationLabel: `S3 auxiliary upload ${fileName}`,
      signal: input.signal,
      totalTimeoutMs: attemptTimeoutMs * maxAttempts,
    });
    return {
      fileName,
      sha256: object.sha256,
      sizeBytes: object.sizeBytes,
      uri: s3Uri(bucket, key)
    };
  }));
}

function auxiliaryContentType(fileName: string) {
  if (fileName.endsWith(".txt")) {
    return "text/plain; charset=utf-8";
  }
  if (fileName.endsWith(".png")) {
    return "image/png";
  }
  if (fileName.endsWith(".jpg") || fileName.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  return "application/json";
}

export async function uploadArtifactFiles(input: {
  attemptTimeoutMs?: number;
  fields?: Array<"manifestUri" | "scanArtifactUri">;
  manifestPath: string;
  maxAttempts?: number;
  payload: LocalV2DagLambdaDispatchPayload;
  pointers: LocalV2DagLambdaArtifactPointers;
  s3Client?: S3PutClient;
  scanArtifactPath: string;
  signal?: AbortSignal;
}): Promise<LocalV2DagLambdaArtifactMetadata> {
  const maxAttempts = Math.max(1, input.maxAttempts ?? (
    input.s3Client ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS
  ));
  const attemptTimeoutMs = Math.max(10, input.attemptTimeoutMs ?? LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS);
  const artifacts = [
    { field: "manifestUri" as const, path: input.manifestPath },
    { field: "scanArtifactUri" as const, path: input.scanArtifactPath }
  ].filter((artifact) => !input.fields || input.fields.includes(artifact.field));
  const uploaded = await Promise.all(artifacts.map(async (artifact) => {
    const uri = input.pointers[artifact.field];
    if (!uri) {
      return null;
    }
    const { bucket, key } = parseS3Uri(uri);
    const object = await artifactObjectMetadata(artifact.path);
    const command = new PutObjectCommand({
      Body: object.body,
      Bucket: bucket,
      ContentType: "application/json",
      Key: key,
      Metadata: {
        "certscore-artifact-field": artifact.field,
        "certscore-artifact-sha256": object.sha256,
        "certscore-artifact-size-bytes": String(object.sizeBytes),
        "certscore-production-finding-integration": "false",
        "certscore-v2-artifact-only": "true"
      }
    });
    await sendWithBoundedRetries({
      attemptTimeoutMs,
      maxAttempts,
      operation: (attemptSignal) => (
        input.s3Client ?? localV2DagLambdaS3Client(input.payload.awsRegion)
      ).send(command, { abortSignal: attemptSignal }),
      operationLabel: `S3 ${artifact.field} upload`,
      signal: input.signal,
      totalTimeoutMs: attemptTimeoutMs * maxAttempts,
    });
    return {
      field: artifact.field,
      metadata: {
        sha256: object.sha256,
        sizeBytes: object.sizeBytes
      }
    };
  }));

  const metadata: LocalV2DagLambdaArtifactMetadata = {};
  for (const artifact of uploaded) {
    if (artifact) {
      metadata[artifact.field] = artifact.metadata;
    }
  }

  return metadata;
}

async function writeManifest(input: {
  workerDiscoveredClicks?: WorkerDiscoveredClickManifest;
  consentGateShadow?: ProductionConsentGateShadowFields;
  conditionalOptOutDecision?: ConditionalOptOutDecision;
  executedSaleSharingOptOut?: SaleSharingOptOutDispatch;
  artifactRoot: string;
  artifactMetadata?: LocalV2DagLambdaArtifactMetadata;
  auxiliaryArtifacts: LocalV2DagLambdaAuxiliaryArtifact[];
  bundle: CanonicalEvidenceBundle;
  laneTimingSummary?: LocalV2DagLambdaLaneTimingSummary;
  payload: LocalV2DagLambdaDispatchPayload;
  phaseTimings: LocalV2DagLambdaPhaseTiming[];
  pointers: LocalV2DagLambdaArtifactPointers;
  screenshotSafetyReview?: ReturnType<HomepageScreenshotSafetyReviewCoordinator["diagnostics"]>;
  scanTuning: ReturnType<typeof buildLocalV2DagLambdaScanTuning>;
}) {
  const manifestPath = path.join(input.artifactRoot, "LocalV2DagLambdaManifest.json");
  await writeFile(manifestPath, `${JSON.stringify({
    artifactOnly: true,
    ...input.consentGateShadow,
    ...(input.workerDiscoveredClicks ? {workerDiscoveredClicks:input.workerDiscoveredClicks} : {}),
    ...(input.conditionalOptOutDecision ? {conditionalOptOutDecision:input.conditionalOptOutDecision} : {}),
    ...(input.executedSaleSharingOptOut?{executedSaleSharingOptOut:input.executedSaleSharingOptOut}:{}),
    ...(input.artifactMetadata ? { artifactMetadata: input.artifactMetadata } : {}),
    auxiliaryArtifacts: input.auxiliaryArtifacts,
    contractVersion: "certscore.v2.lambda-dag-artifact-manifest.v1",
    generatedAt: new Date().toISOString(),
    ...(input.laneTimingSummary ? { laneTimingSummary: input.laneTimingSummary } : {}),
    modulesRun: input.bundle.modulesRun.map((moduleRun) => ({
      durationMs: moduleRun.durationMs,
      errorCount: (moduleRun.errors ?? []).length,
      moduleName: moduleRun.moduleName,
      status: moduleRun.status
    })),
    phaseTimings: input.phaseTimings,
    performanceDiagnostics: buildLambdaPerformanceDiagnostics(input.bundle, input.phaseTimings),
    // Operational diagnostics travel in the existing verified worker manifest;
    // they never enter observed evidence, findings, scoring or report content.
    ...(input.screenshotSafetyReview ? { screenshotSafetyReview: input.screenshotSafetyReview } : {}),
    pointers: input.pointers,
    processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
    productionFindingIntegration: false,
    runtimeDiagnostics: buildLocalV2DagLambdaRuntimeDiagnostics(),
    scanTuning: input.scanTuning,
    ...(input.payload.debugOverrides ? { debugOverrides: input.payload.debugOverrides } : {}),
    scanId: input.payload.scanId,
    ...(input.payload.privacyCaptureProfile ? {privacyCaptureProfile:input.payload.privacyCaptureProfile} : {}),
    ...(input.payload.coordinatorPlanSummary ? { coordinatorPlanSummary: input.payload.coordinatorPlanSummary } : {}),
    ...(input.payload.strongEvidenceMode ? { strongEvidenceMode: input.payload.strongEvidenceMode } : {}),
    targetEnvironment: input.payload.targetEnvironment,
    targetUrl: input.payload.targetUrl
  }, null, 2)}\n`, "utf8");
}

function buildLambdaPerformanceDiagnostics(
  bundle: CanonicalEvidenceBundle,
  phaseTimings: LocalV2DagLambdaPhaseTiming[],
) {
  const preConsent = bundle.modulesRun.find((moduleRun) => moduleRun.moduleName === "preConsentRuntimeScanner");
  const policy = bundle.modulesRun.find((moduleRun) => moduleRun.moduleName === "policySurfaceScanner");
  const criticalModule = [preConsent, policy]
    .filter((moduleRun): moduleRun is NonNullable<typeof moduleRun> => Boolean(moduleRun))
    .sort((left, right) => (right.durationMs ?? 0) - (left.durationMs ?? 0))[0];
  const memoryReadings = phaseTimings.flatMap((phase) => [
    phase.memoryBeforeMb,
    phase.memoryAfterMb,
  ]).filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const memoryLimitMb = phaseTimings.find((phase) => phase.memoryLimitMb !== undefined)?.memoryLimitMb;
  const peakObservedMemoryMb = memoryReadings.length > 0 ? Math.max(...memoryReadings) : undefined;
  return {
    browserIsolation: "per_module_context_isolation",
    maxConcurrentBrowserProcesses: 2,
    policyRenderedFallbackConcurrency: 1,
    criticalModuleName: criticalModule?.moduleName ?? null,
    criticalModuleDurationMs: criticalModule?.durationMs ?? null,
    preConsentDurationMs: preConsent?.durationMs ?? null,
    policyDurationMs: policy?.durationMs ?? null,
    ...(memoryLimitMb !== undefined ? { memoryLimitMb } : {}),
    ...(peakObservedMemoryMb !== undefined ? {
      peakObservedMemoryMb,
      ...(memoryLimitMb && memoryLimitMb > 0
        ? { peakObservedMemoryRatio: Math.round((peakObservedMemoryMb / memoryLimitMb) * 1_000) / 1_000 }
        : {}),
    } : {}),
  };
}

function fileUri(filePath: string, workspaceRoot: string) {
  const resolved = path.isAbsolute(filePath) ? filePath : path.resolve(workspaceRoot, filePath);
  return `file://${resolved}`;
}

export function buildLocalV2DagLambdaResultMessage(input: {
  artifactMetadata?: LocalV2DagLambdaResultMessage["artifactMetadata"];
  artifactPointers?: LocalV2DagLambdaResultMessage["artifactPointers"];
  completedAt: Date;
  error?: { code?: string; message: string };
  handlerTiming?: LocalV2DagLambdaHandlerTiming;
  laneTimingSummary?: LocalV2DagLambdaLaneTimingSummary;
  payload: LocalV2DagLambdaDispatchPayload;
  phaseTimings?: LocalV2DagLambdaPhaseTiming[];
  policyEvidence?: LocalV2DagLambdaPolicyEvidenceMessage;
  status: "completed" | "failed";
  terminalLaneEvidence?: TerminalLaneEvidence;
}): LocalV2DagLambdaResultMessage {
  const scannerBuildProvenance = buildScannerBuildProvenance();
  const scannerRuntimeProvenance = buildScannerRuntimeProvenance(input.payload);
  return {
    artifactOnly: true,
    ...(input.status === "failed" && input.terminalLaneEvidence ? { terminalLaneEvidence: input.terminalLaneEvidence } : {}),
    ...(input.artifactMetadata ? { artifactMetadata: input.artifactMetadata } : {}),
    ...(input.artifactPointers ? { artifactPointers: input.artifactPointers } : {}),
    completedAt: input.completedAt.toISOString(),
    contractVersion: LOCAL_V2_DAG_LAMBDA_RESULT_CONTRACT_VERSION,
    ...(input.error ? { error: sanitizeError(input.error) } : {}),
    ...(input.handlerTiming ? { handlerTiming: input.handlerTiming } : {}),
    ...(input.laneTimingSummary ? { laneTimingSummary: input.laneTimingSummary } : {}),
    ...(input.phaseTimings ? { phaseTimings: input.phaseTimings } : {}),
    ...(input.policyEvidence ? { policyEvidence: input.policyEvidence } : {}),
    ...(input.payload.postRefusalObservation || input.payload.postAcceptObservation || input.payload.gpcObservation
      ? {
          parentDispatchSha256:
            input.payload.parentDispatchSha256 ?? postRefusalParentDispatchSha256(input.payload),
        }
      : {}),
    processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
    productionFindingIntegration: false,
    resultPurpose: input.payload.resultPurpose,
    scanId: input.payload.scanId,
    ...scannerBuildProvenance,
    scannerRuntimeProvenance,
    status: input.status,
    targetEnvironment: input.payload.targetEnvironment
  };
}

function boundedEnvString(name: string, maxLength: number) {
  const value = process.env[name]?.trim();
  return value ? value.slice(0, maxLength) : null;
}

function buildScannerBuildProvenance() {
  const scannerGitSha = boundedEnvString("BUILD_GIT_SHA", 80);
  const scannerImageTag = boundedEnvString("BUILD_IMAGE_TAG", 160);
  const scannerRuntimeVersion = boundedEnvString("SCANNER_RUNTIME_VERSION", 80);

  return {
    ...(scannerGitSha ? { scannerGitSha } : {}),
    ...(scannerImageTag ? { scannerImageTag } : {}),
    ...(scannerRuntimeVersion ? { scannerRuntimeVersion } : {})
  };
}

export function buildCanonicalBundleScannerBuildProvenance() {
  const provenance = buildScannerBuildProvenance();
  if (!provenance.scannerGitSha && !provenance.scannerImageTag && !provenance.scannerRuntimeVersion) {
    return undefined;
  }
  return {
    contractVersion: "scanner_build_provenance.v1" as const,
    ...(provenance.scannerGitSha ? { gitSha: provenance.scannerGitSha } : {}),
    ...(provenance.scannerImageTag ? { imageTag: provenance.scannerImageTag } : {}),
    ...(provenance.scannerRuntimeVersion ? { runtimeVersion: provenance.scannerRuntimeVersion } : {}),
  };
}

export function buildScannerRuntimeProvenance(
  payload: Pick<LocalV2DagLambdaDispatchPayload, "awsRegion" | "vpcMode">,
  env: NodeJS.ProcessEnv = process.env,
): NonNullable<LocalV2DagLambdaResultMessage["scannerRuntimeProvenance"]> {
  const runtimeVpcMode = env.CERTSCORE_V2_DAG_LAMBDA_VPC_MODE === "vpc"
    ? "vpc"
    : env.CERTSCORE_V2_DAG_LAMBDA_VPC_MODE === "none"
      ? "none"
      : "unknown";
  const bounded = (name: string, maxLength: number) => {
    const value = env[name]?.trim();
    return value ? value.slice(0, maxLength) : null;
  };
  const imageDigest = bounded("SCANNER_IMAGE_DIGEST", 80);
  const publicIpHash = bounded("CERTSCORE_V2_DAG_LAMBDA_EGRESS_PUBLIC_IP_HASH", 96);
  return {
    awsRegion: payload.awsRegion,
    dispatchVpcMode: payload.vpcMode,
    ...(bounded("CERTSCORE_V2_DAG_LAMBDA_EGRESS_ID", 128)
      ? { egressId: bounded("CERTSCORE_V2_DAG_LAMBDA_EGRESS_ID", 128) as string }
      : {}),
    ...(bounded("CERTSCORE_V2_DAG_LAMBDA_EGRESS_PROVIDER", 80)
      ? { egressProvider: bounded("CERTSCORE_V2_DAG_LAMBDA_EGRESS_PROVIDER", 80) as string }
      : {}),
    ...(bounded("AWS_LAMBDA_FUNCTION_VERSION", 80)
      ? { functionVersion: bounded("AWS_LAMBDA_FUNCTION_VERSION", 80) as string }
      : {}),
    ...(imageDigest && /^sha256:[a-f0-9]{64}$/i.test(imageDigest) ? { imageDigest } : {}),
    ...(publicIpHash && /^sha256:[a-f0-9]{64}$/i.test(publicIpHash) ? { publicIpHash } : {}),
    runtimeVpcMode,
  };
}

function sanitizeError(error: { code?: string; message: string }) {
  return {
    ...(error.code ? { code: error.code.slice(0, 80) } : {}),
    message: error.message.replace(/\s+/g, " ").slice(0, 500)
  };
}

function buildLocalV2DagLambdaHandlerTiming(input: {
  artifactChainCompletedAt?: Date;
  artifactChainStartedAt?: Date;
  completedAt: Date;
  handlerStartedAt: Date;
  phaseTimings?: LocalV2DagLambdaPhaseTiming[];
}): LocalV2DagLambdaHandlerTiming {
  const firstPhase = input.phaseTimings?.find((phase) => phase.startedAt);
  const scanPhase = input.phaseTimings?.find((phase) => phase.label === "scan" || phase.label.endsWith("_scan"));
  const artifactChainDurationMs = input.artifactChainStartedAt && input.artifactChainCompletedAt
    ? Math.max(0, input.artifactChainCompletedAt.getTime() - input.artifactChainStartedAt.getTime())
    : undefined;
  return {
    ...(input.artifactChainCompletedAt ? { artifactChainCompletedAt: input.artifactChainCompletedAt.toISOString() } : {}),
    ...(artifactChainDurationMs !== undefined ? { artifactChainDurationMs } : {}),
    ...(input.artifactChainStartedAt ? { artifactChainStartedAt: input.artifactChainStartedAt.toISOString() } : {}),
    completedAt: input.completedAt.toISOString(),
    ...(firstPhase?.label ? { firstPhaseLabel: firstPhase.label.slice(0, 80) } : {}),
    ...(firstPhase?.startedAt ? { firstPhaseStartedAt: firstPhase.startedAt } : {}),
    handlerDurationMs: Math.max(0, input.completedAt.getTime() - input.handlerStartedAt.getTime()),
    handlerStartedAt: input.handlerStartedAt.toISOString(),
    ...(scanPhase?.completedAt ? { scanPhaseCompletedAt: scanPhase.completedAt } : {}),
    ...(scanPhase ? { scanPhaseDurationMs: Math.max(0, Math.round(scanPhase.durationMs)) } : {}),
    ...(scanPhase?.label ? { scanPhaseLabel: scanPhase.label.slice(0, 80) } : {}),
    ...(scanPhase?.startedAt ? { scanPhaseStartedAt: scanPhase.startedAt } : {})
  };
}

export async function sendLocalV2DagLambdaResultMessage(input: {
  attemptTimeoutMs?: number;
  maxAttempts?: number;
  message: LocalV2DagLambdaResultMessage;
  queueUrl: string;
  sqsClient?: SqsSendClient;
  timeoutMs?: number;
}) {
  const timeoutMs = Math.max(10, input.timeoutMs ?? LOCAL_V2_DAG_LAMBDA_DEFAULT_RESULT_PUBLISH_TIMEOUT_MS);
  const maxAttempts = Math.max(1, input.maxAttempts ?? (
    input.sqsClient ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS
  ));
  const attemptTimeoutMs = Math.max(10, input.attemptTimeoutMs ?? Math.floor(timeoutMs / maxAttempts));
  const command = new SendMessageCommand({
    MessageBody: JSON.stringify(input.message),
    QueueUrl: input.queueUrl
  });
  await sendWithBoundedRetries({
    attemptTimeoutMs,
    maxAttempts,
    operation: (attemptSignal) => (
      input.sqsClient ?? new SQSClient({ region: parseQueueRegion(input.queueUrl) })
    ).send(command, { abortSignal: attemptSignal }),
    operationLabel: "Terminal SQS publication",
    totalTimeoutMs: timeoutMs,
  });
}

function sha256Json(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function boundPolicyModuleRun(
  moduleRun: Parameters<NonNullable<RunScanInput["onPolicySurfaceComplete"]>>[0]["moduleRun"],
) {
  const timingBreakdown = moduleRun.timingBreakdown;
  if (!timingBreakdown || timingBreakdown.length <= 40) {
    return moduleRun;
  }
  const omitted = timingBreakdown.slice(39);
  return {
    ...moduleRun,
    timingBreakdown: [
      ...timingBreakdown.slice(0, 39),
      {
        label: "timing entries truncated",
        durationMs: omitted.reduce((total, entry) => total + entry.durationMs, 0),
        detail: `${omitted.length} timing breakdown entries omitted from the early policy packet; the terminal canonical bundle retains its bounded diagnostic projection.`,
      },
    ],
  };
}

export function buildVerifiedPolicyEvidencePacket(input: {
  payload: LocalV2DagLambdaDispatchPayload;
  result: Parameters<NonNullable<RunScanInput["onPolicySurfaceComplete"]>>[0];
}): VerifiedPolicyEvidencePacket {
  const policySurfaceObservations = input.result.policySurfaceObservations;
  const policyContentHash = sha256Json(policySurfaceObservations);
  const generatedAt = input.result.moduleRun.completedAt ?? new Date().toISOString();
  const unsigned = {
    artifactOnly: true as const,
    contractVersion: VERIFIED_POLICY_EVIDENCE_PACKET_VERSION,
    generatedAt,
    moduleRun: boundPolicyModuleRun(input.result.moduleRun),
    normalizedUrl: input.payload.targetUrl,
    policyContentHash,
    policySurfaceInspection: derivePolicySurfaceInspectionOutcome({
      normalizedUrl: new URL(input.payload.targetUrl).toString(),
      negativeSearchEvidence: input.result.negativeSearchEvidence,
      privacyChoiceInspection: input.result.privacyChoiceInspection,
      californiaReviewPolicy: "california-privacy-review.v10",
      rightsReviewScorePolicy: CALIFORNIA_RIGHTS_REVIEW_SCORE_VERSION,
      californiaDisclosureChoicePolicy: CALIFORNIA_COMBINED_OPT_OUT_POLICY,
      californiaPolicyDate: CALIFORNIA_POLICY_DATE_VERSION,
      californiaAdditionalReview: CALIFORNIA_ADDITIONAL_REVIEW_VERSION,
      modulesRun: [input.result.moduleRun],
      policySurfaceObservations,
    }),
    policySurfaceObservations,
    productionFindingIntegration: false as const,
    region: input.payload.awsRegion,
    scanDate: generatedAt,
    scanId: input.payload.scanId,
    targetUrl: input.payload.targetUrl,
  };
  const normalized = verifiedPolicyEvidencePacketSchema.parse({
    ...unsigned,
    sourceHash: "0".repeat(64),
  });
  const { sourceHash: _placeholder, ...normalizedUnsigned } = normalized;
  return verifiedPolicyEvidencePacketSchema.parse({
    ...normalizedUnsigned,
    sourceHash: sha256Json(normalizedUnsigned),
  });
}

export async function publishVerifiedPolicyEvidence(input: {
  packet: VerifiedPolicyEvidencePacket;
  payload: LocalV2DagLambdaDispatchPayload;
  s3Client?: S3PutClient;
  sqsClient?: SqsSendClient;
}) {
  const body = Buffer.from(`${JSON.stringify(input.packet, null, 2)}\n`, "utf8");
  const sha256 = createHash("sha256").update(body).digest("hex");
  const bucket = requireArtifactBucket();
  const key = `${artifactKeyPrefix(input.payload).replace(/^\/+|\/+$/g, "")}/VerifiedPolicyEvidencePacket.json`;
  await sendWithBoundedRetries({
    attemptTimeoutMs: LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS,
    maxAttempts: input.s3Client ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS,
    operation: (attemptSignal) => (
      input.s3Client ?? localV2DagLambdaS3Client(input.payload.awsRegion)
    ).send(new PutObjectCommand({
      Body: body,
      Bucket: bucket,
      ContentType: "application/json",
      Key: key,
      Metadata: {
        "certscore-artifact-field": "verifiedPolicyEvidencePacket",
        "certscore-artifact-sha256": sha256,
        "certscore-artifact-size-bytes": String(body.byteLength),
        "certscore-production-finding-integration": "false",
        "certscore-v2-artifact-only": "true",
      },
    }), { abortSignal: attemptSignal }),
    operationLabel: "S3 verified policy evidence upload",
    totalTimeoutMs: LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS *
      (input.s3Client ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS),
  });
  console.info(JSON.stringify({
    event: "v2_policy_evidence.artifact_retained",
    region: input.payload.awsRegion,
    scan_id: input.payload.scanId,
    size_bytes: body.byteLength,
    target_environment: input.payload.targetEnvironment,
  }));
  const message: LocalV2DagLambdaPolicyEvidenceMessage = {
    artifactMetadata: { sha256, sizeBytes: body.byteLength },
    artifactOnly: true,
    artifactPointer: s3Uri(bucket, key),
    contractVersion: LOCAL_V2_DAG_LAMBDA_POLICY_EVIDENCE_MESSAGE_VERSION,
    generatedAt: input.packet.generatedAt,
    messageKind: "policy_evidence_ready",
    policyContentHash: input.packet.policyContentHash,
    processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
    productionFindingIntegration: false,
    scanId: input.payload.scanId,
    sourceHash: input.packet.sourceHash,
    targetEnvironment: input.payload.targetEnvironment,
  };
  await sendWithBoundedRetries({
    attemptTimeoutMs: LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS,
    maxAttempts: input.sqsClient ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS,
    operation: (attemptSignal) => (
      input.sqsClient ?? new SQSClient({ region: parseQueueRegion(input.payload.resultQueueUrl) })
    ).send(new SendMessageCommand({
      MessageBody: JSON.stringify(message),
      QueueUrl: input.payload.resultQueueUrl,
    }), { abortSignal: attemptSignal }),
    operationLabel: "Verified policy evidence SQS publication",
    totalTimeoutMs: LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS *
      (input.sqsClient ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS),
  });
  console.info(JSON.stringify({
    event: "v2_policy_evidence.queue_published",
    region: input.payload.awsRegion,
    scan_id: input.payload.scanId,
    size_bytes: body.byteLength,
    target_environment: input.payload.targetEnvironment,
  }));
  return message;
}

export function buildVerifiedPreConsentRuntimePreviewPacket(input: {
  payload: LocalV2DagLambdaDispatchPayload;
  preview: PreConsentRuntimePreview;
  browserPolicyLinks?: BrowserPolicyLink[];
}): VerifiedPreConsentRuntimePreviewPacket {
  const unsigned = {
    artifactOnly: true as const,
    contractVersion: VERIFIED_PRE_CONSENT_RUNTIME_PREVIEW_PACKET_VERSION,
    normalizedUrl: input.payload.targetUrl,
    preview: input.preview,
    ...(input.payload.workerLane === "runtime_evidence" && input.payload.parentDispatchSha256 && input.browserPolicyLinks?.length
      ? {
        browserPolicyLinks: input.browserPolicyLinks,
        browserPolicyParentDispatchSha256: input.payload.parentDispatchSha256,
      } : {}),
    productionFindingIntegration: false as const,
    scanId: input.payload.scanId,
  };
  const normalized = verifiedPreConsentRuntimePreviewPacketSchema.parse({
    ...unsigned,
    sourceHash: "0".repeat(64),
  });
  const { sourceHash: _placeholder, ...normalizedUnsigned } = normalized;
  return verifiedPreConsentRuntimePreviewPacketSchema.parse({
    ...normalizedUnsigned,
    sourceHash: sha256Json(normalizedUnsigned),
  });
}

function runtimePreviewObjectKey(payload: LocalV2DagLambdaDispatchPayload) {
  return `${artifactKeyPrefix(payload)}/VerifiedPreConsentRuntimePreviewPacket.json`;
}

/** The preview is an acceleration input. Its links still require a live response
 * and normal document evaluation before they can contribute policy evidence. */
export async function readRuntimeBrowserPolicyLinks(
  payload: LocalV2DagLambdaDispatchPayload, signal: AbortSignal, client?: S3GetClient,
): Promise<BrowserPolicyLink[]> {
  if (!payload.parentDispatchSha256 || signal.aborted) return [];
  try {
    const runtimePayload = { ...payload, orchestrationMode: "worker" as const, workerLane: "runtime_evidence" as const };
    const object = await (client ?? localV2DagLambdaS3Client(payload.awsRegion)).send(new GetObjectCommand({
      Bucket: requireArtifactBucket(), Key: runtimePreviewObjectKey(runtimePayload),
    }), { abortSignal: signal });
    if (!object.ContentLength || object.ContentLength > 64_000 || signal.aborted) return [];
    const bytes = await streamToBuffer(object.Body);
    if (signal.aborted || bytes.length !== object.ContentLength ||
        createHash("sha256").update(bytes).digest("hex") !== object.Metadata?.["certscore-artifact-sha256"]) return [];
    const parsed = verifiedPreConsentRuntimePreviewPacketSchema.parse(JSON.parse(bytes.toString("utf8")));
    const { sourceHash, ...unsigned } = parsed;
    return parsed.scanId === payload.scanId && parsed.normalizedUrl === payload.targetUrl &&
      parsed.browserPolicyParentDispatchSha256 === payload.parentDispatchSha256 &&
      sha256Json(unsigned) === sourceHash ? parsed.browserPolicyLinks ?? [] : [];
  } catch {
    return [];
  }
}

export async function publishVerifiedPreConsentRuntimePreview(input: {
  packet: VerifiedPreConsentRuntimePreviewPacket;
  payload: LocalV2DagLambdaDispatchPayload;
  s3Client?: S3PutClient;
  sqsClient?: SqsSendClient;
}) {
  const body = Buffer.from(`${JSON.stringify(input.packet, null, 2)}\n`, "utf8");
  const sha256 = createHash("sha256").update(body).digest("hex");
  const bucket = requireArtifactBucket();
  const key = runtimePreviewObjectKey(input.payload);
  await sendWithBoundedRetries({
    attemptTimeoutMs: LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS,
    maxAttempts: input.s3Client ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS,
    operation: (attemptSignal) => (
      input.s3Client ?? localV2DagLambdaS3Client(input.payload.awsRegion)
    ).send(new PutObjectCommand({
      Body: body,
      Bucket: bucket,
      ContentType: "application/json",
      Key: key,
      Metadata: {
        "certscore-artifact-field": "verifiedPreConsentRuntimePreviewPacket",
        "certscore-artifact-sha256": sha256,
        "certscore-artifact-size-bytes": String(body.byteLength),
        "certscore-production-finding-integration": "false",
        "certscore-v2-artifact-only": "true",
      },
    }), { abortSignal: attemptSignal }),
    operationLabel: "S3 verified pre-consent runtime preview upload",
    totalTimeoutMs: LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS *
      (input.s3Client ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS),
  });
  const message: LocalV2DagLambdaRuntimePreviewMessage = {
    artifactMetadata: { sha256, sizeBytes: body.byteLength },
    artifactOnly: true,
    artifactPointer: s3Uri(bucket, key),
    contractVersion: LOCAL_V2_DAG_LAMBDA_RUNTIME_PREVIEW_MESSAGE_VERSION,
    generatedAt: input.packet.preview.generatedAt,
    messageKind: "runtime_preview_ready",
    processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
    productionFindingIntegration: false,
    scanId: input.payload.scanId,
    sourceHash: input.packet.sourceHash,
    targetEnvironment: input.payload.targetEnvironment,
  };
  await sendWithBoundedRetries({
    attemptTimeoutMs: LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS,
    maxAttempts: input.sqsClient ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS,
    operation: (attemptSignal) => (
      input.sqsClient ?? new SQSClient({ region: parseQueueRegion(input.payload.resultQueueUrl) })
    ).send(new SendMessageCommand({
      MessageBody: JSON.stringify(message),
      QueueUrl: input.payload.resultQueueUrl,
    }), { abortSignal: attemptSignal }),
    operationLabel: "Verified pre-consent runtime preview SQS publication",
    totalTimeoutMs: LOCAL_V2_DAG_LAMBDA_AWS_SEND_ATTEMPT_TIMEOUT_MS *
      (input.sqsClient ? 1 : LOCAL_V2_DAG_LAMBDA_AWS_SEND_MAX_ATTEMPTS),
  });
  console.info(JSON.stringify({
    event: "v2_runtime_preview.queue_published",
    region: input.payload.awsRegion,
    scan_id: input.payload.scanId,
    size_bytes: body.byteLength,
    target_environment: input.payload.targetEnvironment,
  }));
  return message;
}

function isMissingS3ObjectError(error: unknown) {
  const record = asRecord(error);
  const metadata = asRecord(record.$metadata);
  return record.name === "NoSuchKey" || record.name === "NotFound" || metadata.httpStatusCode === 404;
}

async function replayCompletedSqsDispatch(input: {
  payload: LocalV2DagLambdaDispatchPayload;
  s3GetClient?: S3GetClient;
  sqsClient?: SqsSendClient;
  timeoutMs: number;
}) {
  const bucket = requireArtifactBucket();
  const prefix = artifactKeyPrefix(input.payload).replace(/^\/+|\/+$/g, "");
  const manifestKey = `${prefix}/LocalV2DagLambdaManifest.json`;
  const scanArtifactKey = `${prefix}/CanonicalEvidenceBundle.json`;
  const s3Client = input.s3GetClient ?? localV2DagLambdaS3Client(input.payload.awsRegion);
  let manifestResponse: GetObjectCommandOutput;
  try {
    manifestResponse = await s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: manifestKey }));
  } catch (error) {
    if (isMissingS3ObjectError(error)) return null;
    throw error;
  }
  const [manifestBody, scanArtifactResponse] = await Promise.all([
    streamToBuffer(manifestResponse.Body),
    s3Client.send(new GetObjectCommand({ Bucket: bucket, Key: scanArtifactKey })),
  ]);
  const scanArtifactBody = await streamToBuffer(scanArtifactResponse.Body);
  const manifest = asRecord(JSON.parse(manifestBody.toString("utf8")));
  const retainedArtifactMetadata = parseArtifactMetadataRecord(manifest.artifactMetadata);
  const retainedArtifactPointers = parseArtifactPointersRecord(manifest.pointers);
  const retainedLaneTimingSummary = parseLaneTimingSummaryRecord(manifest.laneTimingSummary);
  const generatedAt = compactString(manifest.generatedAt);
  const completedAt = generatedAt && Number.isFinite(new Date(generatedAt).getTime())
    ? new Date(generatedAt)
    : new Date();
  const result = buildLocalV2DagLambdaResultMessage({
    artifactMetadata: {
      manifestUri: {
        sha256: createHash("sha256").update(manifestBody).digest("hex"),
        sizeBytes: manifestBody.byteLength,
      },
      scanArtifactUri: {
        sha256: createHash("sha256").update(scanArtifactBody).digest("hex"),
        sizeBytes: scanArtifactBody.byteLength,
      },
      ...(retainedArtifactMetadata.postAcceptPacketUri
        ? { postAcceptPacketUri: retainedArtifactMetadata.postAcceptPacketUri }
        : {}),
      ...(retainedArtifactMetadata.postRefusalPacketUri
        ? { postRefusalPacketUri: retainedArtifactMetadata.postRefusalPacketUri }
        : {}),
    },
    artifactPointers: {
      manifestUri: s3Uri(bucket, manifestKey),
      scanArtifactUri: s3Uri(bucket, scanArtifactKey),
      ...(retainedArtifactPointers.postAcceptPacketUri
        ? { postAcceptPacketUri: retainedArtifactPointers.postAcceptPacketUri }
        : {}),
      ...(retainedArtifactPointers.postRefusalPacketUri
        ? { postRefusalPacketUri: retainedArtifactPointers.postRefusalPacketUri }
        : {}),
    },
    completedAt,
    payload: input.payload,
    ...(retainedLaneTimingSummary ? { laneTimingSummary: retainedLaneTimingSummary } : {}),
    phaseTimings: parsePhaseTimings(manifest.phaseTimings),
    status: "completed",
  });
  await sendLocalV2DagLambdaResultMessage({
    message: result,
    queueUrl: input.payload.resultQueueUrl,
    sqsClient: input.sqsClient,
    timeoutMs: input.timeoutMs,
  });
  console.info(JSON.stringify({
    event: "v2_lambda_dispatch_replayed_from_retained_artifacts",
    region: input.payload.awsRegion,
    scan_id: input.payload.scanId,
    transport: "sqs_fifo",
  }));
  return result;
}

export async function handler(event: unknown, options: HandlerOptions = {}) {
  let earlyActionPage: Promise<PreparedConsentActionPage> | undefined;
  let takeEarlyProof: ((signal: AbortSignal) => Promise<AcceptFirstLayerProof | RejectFirstLayerProof>) | undefined;
  let ownedConsentBrowser: InlineConsentBrowser | undefined;
  let payload: LocalV2DagLambdaDispatchPayload | null = null;
  let handlerOutcome: "completed" | "failed" | "unknown" = "unknown";
  const now = options.now ?? (() => new Date());
  const handlerStartedAt = now();
  const handlerStartedAtMs = Date.now();
  let artifactChainStartedAt: Date | undefined;
  let artifactChainCompletedAt: Date | undefined;
  let phaseTimings: LocalV2DagLambdaPhaseTiming[] | undefined;
  let artifactRoot: string | undefined;
  let artifactAbortController: AbortController | undefined;
  let scannerAbortController: AbortController | undefined;
  let scannerCoreCompleted = false;
  let scannerCancellationRequestedAt: Date | undefined;
  let scannerDeadlineTimer: NodeJS.Timeout | undefined;
  let handlerSafetyTimeoutMs = LOCAL_V2_DAG_LAMBDA_DEFAULT_HANDLER_SAFETY_TIMEOUT_MS;
  let scannerWorkTimeoutMs = LOCAL_V2_DAG_LAMBDA_DEFAULT_SCANNER_WORK_TIMEOUT_MS;
  let artifactChainTimeoutMs = LOCAL_V2_DAG_LAMBDA_DEFAULT_ARTIFACT_CHAIN_TIMEOUT_MS;
  let resultPublishTimeoutMs = LOCAL_V2_DAG_LAMBDA_DEFAULT_RESULT_PUBLISH_TIMEOUT_MS;
  let policyEvidenceHandoff: Promise<LocalV2DagLambdaPolicyEvidenceMessage | undefined> | undefined;
  let runtimePreviewHandoff: Promise<LocalV2DagLambdaRuntimePreviewMessage | undefined> | undefined;
  const dispatchEvent = unwrapLocalV2DagLambdaDispatchEvent(event);
  if (asRecord(dispatchEvent.payload).contractVersion === CROSS_PAGE_REJECT_PILOT_VERSION) {
    if (dispatchEvent.transport !== "direct" || isAwsLambdaRuntime() || process.env.NODE_ENV === "production") {
      throw new Error("cross_page_reject_pilot_requires_local_direct_dispatch");
    }
    const { runCrossPageRejectPilot } = await import("@certscore/scan-core/cross-page-reject-journey");
    return runCrossPageRejectPilot(dispatchEvent.payload, options.callerSignal);
  }
  if (asRecord(dispatchEvent.payload).contractVersion === "certscore.full-site-privacy-lane.v1") {
    const {handleSitePrivacyLane} = await import("./full-site-privacy.js");
    return handleSitePrivacyLane(dispatchEvent.payload);
  }
  if (asRecord(dispatchEvent.payload).contractVersion === FULL_SITE_PAGE_DISPATCH) {
    const { dispatchFullSitePage } = await import("./full-site-page.js");
    return dispatchFullSitePage(dispatchEvent.payload);
  }
  if (process.env.CERTSCORE_FULL_SITE_INVENTORY_WORKER === "1") throw new Error("Inventory worker rejects homepage dispatches.");

  const remainingResultPublishMs = () => Math.max(
    10,
    Math.min(resultPublishTimeoutMs, handlerStartedAtMs + handlerSafetyTimeoutMs - Date.now())
  );

  try {
    options.callerSignal?.throwIfAborted();
    payload = parseLocalV2DagLambdaDispatchPayload(dispatchEvent.payload);
    if (payload.targetEnvironment === "production" && !publicNetworkGuardEnabled(process.env)) {
      throw new Error("Production scanner network guard must remain enabled.");
    }
    if (payload.actionPreparation) {
      const dispatched = payload;
      const attempt = payload.actionPreparation;
      const action = payload.workerLane === "accept_observation" ? "accept" : "reject";
      const enabled = action === "accept" ? isPostAcceptWorkerEnabled(payload) : isPostRefusalRejectWorkerEnabled(payload);
      if (!enabled) throw new Error("action_preparation_worker_disabled");
      const client = localV2DagLambdaS3Client(payload.awsRegion, 1);
      const store = actionReleaseStore(requireArtifactBucket(), artifactKeyPrefix(payload), attempt, options.s3Client ?? client);
      const safetyBudget = options.handlerSafetyTimeoutMs ?? (Number(process.env.CERTSCORE_V2_DAG_LAMBDA_HANDLER_SAFETY_TIMEOUT_MS) ||
        LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_HANDLER_SAFETY_TIMEOUT_MS);
      const workBudget = Math.min(options.scannerWorkTimeoutMs ?? EVIDENCE_WORKER_SCAN_BUDGET_MS, Math.max(10, safetyBudget - 7_000));
      const navigateEarly = earlyConsentNavigationEnabled(payload, action);
      const take = async (signal: AbortSignal) => {
        const proof = await store.take(options.s3GetClient ?? client, {
          action, scanId: dispatched.scanId, targetUrl: dispatched.targetUrl,
          parentDispatchSha256: dispatched.parentDispatchSha256!,
        }, signal);
        console.info(JSON.stringify({event: "consent_action_preparation_released.v1", action, scanId: dispatched.scanId,
          awsRequestId: options.awsRequestId, elapsedMs: Date.now() - handlerStartedAtMs,
          proofRemainingMs: proof.expiresAtMs - Date.now(), earlyNavigation: navigateEarly}));
        return proof;
      };
      const deadlineAtMs = Math.min(attempt.waitUntilMs, handlerStartedAtMs + workBudget);
      if (navigateEarly) {
        const remaining = deadlineAtMs - Date.now();
        if (remaining <= 0) throw new Error("action_preparation_timeout");
        const preparationSignal = AbortSignal.any([AbortSignal.timeout(remaining),
          ...(options.callerSignal ? [options.callerSignal] : [])]);
        earlyActionPage = startBlankExactActionBrowser(remaining).then(async browser => {
          try {
            preparationSignal.throwIfAborted();
            const page = await prepareConsentActionPage(browser, true, action);
            await store.markReady(options.s3GetClient ?? client, preparationSignal);
            return page;
          } catch (error) {
            await browser.close().catch(() => undefined);
            throw error;
          }
        });
        void earlyActionPage.catch(() => undefined);
        takeEarlyProof = signal => take(AbortSignal.any([signal, preparationSignal]));
      } else {
        const { page, proof } = await prepareDedicatedConsentWorker({
          action, deadlineAtMs, signal: options.callerSignal, launch: startBlankExactActionBrowser,
          onReady: signal => store.markReady(options.s3GetClient ?? client, signal),
          take,
        });
        earlyActionPage = Promise.resolve(page);
        if ("binding" in proof) payload.rejectFirstLayerProof = proof;
        else payload.acceptFirstLayerProof = proof;
      }
    }
    if (!earlyActionPage && !options.runArtifactChain && payload.orchestrationMode === "worker") {
      const accept = payload.workerLane === "accept_observation" && isPostAcceptWorkerEnabled(payload)
        ? payload.acceptFirstLayerProof : undefined;
      const reject = payload.workerLane === "reject_observation" && isPostRefusalRejectWorkerEnabled(payload)
        ? payload.rejectFirstLayerProof : undefined;
      const nowMs = Date.now();
      let proof: AcceptFirstLayerProof | RejectFirstLayerProof | undefined;
      if (accept && accept.parentDispatchSha256 === payload.parentDispatchSha256 &&
          acceptFirstLayerProofMatches(accept, payload.scanId, payload.targetUrl, nowMs)) {
        proof = accept;
      } else if (reject && rejectFirstLayerProofMatches(
        reject, payload.scanId, payload.targetUrl, payload.parentDispatchSha256, nowMs,
      )) {
        proof = reject;
      }
      const action = payload.workerLane === "accept_observation" && isPostAcceptWorkerEnabled(payload) ? "accept"
        : payload.workerLane === "reject_observation" && isPostRefusalRejectWorkerEnabled(payload) ? "reject" : undefined;
      if (action && proof) {
        const authorization = action === "accept" ? payload.postAcceptObservation?.interactionAuthorization
          : payload.postRefusalObservation?.interactionAuthorization;
        const needsNetworkGuard = authorization?.kind === "scan_target_resolution";
        earlyActionPage = startBlankExactActionBrowser(Math.max(1, proof.expiresAtMs - Date.now())).then(async browser => {
            try {
              options.callerSignal?.throwIfAborted();
              return await prepareConsentActionPage(browser, needsNetworkGuard, action);
            } catch (error) {
              await browser.close().catch(() => undefined);
              throw error;
            }
          });
        void earlyActionPage.catch(() => undefined);
      }
    }
    const validatedTarget = await assertPublicNetworkUrl(payload.targetUrl, { signal: options.callerSignal });
    if (validatedTarget.hostname.toLowerCase() !== payload.hostname.toLowerCase()) {
      throw new Error("Lambda scan target hostname does not match its validated target URL.");
    }
    console.info(JSON.stringify({
      event: "v2_lambda_invocation_started",
      aws_request_id: options.awsRequestId ?? null,
      function_name: payload.functionName,
      hostname: payload.hostname,
      orchestration_mode: payload.orchestrationMode ?? "single",
      region: payload.awsRegion,
      scan_id: payload.scanId,
      target_environment: payload.targetEnvironment,
      worker_lane: payload.workerLane ?? null,
    }));
    if (dispatchEvent.transport === "sqs_fifo" && payload.orchestrationMode !== "worker") {
      const replayed = await replayCompletedSqsDispatch({
        payload,
        s3GetClient: options.s3GetClient,
        sqsClient: options.sqsClient,
        timeoutMs: remainingResultPublishMs(),
      });
      if (replayed) {
        handlerOutcome = "completed";
        return replayed;
      }
    }
    if (!options.runArtifactChain && !options.lambdaClient &&
        payload.orchestrationMode === "sharded" && payload.targetEnvironment === "production" &&
        isAwsLambdaRuntime() && (isPostRefusalRejectWorkerEnabled(payload) || isPostAcceptWorkerEnabled(payload)) &&
        !rejectPreparationCanaryEnabled(payload)) {
      // Keep the passive observation callback in the coordinator. Action workers
      // receive only a serializable dispatch and launch their own Chromium.
      const browser = startBlankExactActionBrowser(LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_SCANNER_WORK_TIMEOUT_MS);
      void browser.catch(() => undefined);
      ownedConsentBrowser = {
        browser, openPassiveContext: shareConsentActionBrowser(browser).openPassiveContext,
        workspaceRoot: options.workspaceRoot, awsRequestId: options.awsRequestId,
      };
    }
    const workspaceRoot = options.workspaceRoot ?? process.cwd();
    const baseArtifactRoot = buildLocalV2DagLambdaArtifactRoot({
      scanId: payload.scanId,
      workspaceRoot
    });
    artifactRoot = payload.orchestrationMode === "worker" && payload.workerLane
      ? path.join(baseArtifactRoot, "lanes", payload.workerLane)
      : baseArtifactRoot;
    const runArtifactChain = options.runArtifactChain ?? ((dispatchPayload, runOptions) =>
      dispatchPayload.orchestrationMode === "worker" && dispatchPayload.workerLane === "sale_sharing_opt_out"
        ? runSaleSharingOptOutArtifactChain(dispatchPayload, { artifactRoot: runOptions.artifactRoot, s3Client: options.s3Client,
            signal: runOptions.signal, artifactSignal: runOptions.artifactSignal, deadlineAtMs: runOptions.deadlineAtMs, onScanCoreComplete: runOptions.onScanCoreComplete })
        : dispatchPayload.orchestrationMode === "worker" && dispatchPayload.workerLane === "cmp_preferences"
        ? runCmpPreferencesArtifactChain(dispatchPayload, { artifactRoot: runOptions.artifactRoot, s3Client: options.s3Client,
            signal: runOptions.signal, artifactSignal: runOptions.artifactSignal, deadlineAtMs: runOptions.deadlineAtMs, onScanCoreComplete: runOptions.onScanCoreComplete })
        : dispatchPayload.orchestrationMode === "worker" && dispatchPayload.workerLane === "reject_observation"
        ? runLocalV2DagLambdaPostRefusalArtifactChain(dispatchPayload, {
            artifactRoot: runOptions.artifactRoot,
            earlyActionPage,
            ...(takeEarlyProof ? { deferredProof: {
              parentDispatchSha256: dispatchPayload.parentDispatchSha256!,
              take: async (signal: AbortSignal) => {
                const proof = await takeEarlyProof!(signal);
                if (!("binding" in proof)) throw new Error("action_preparation_wrong_action");
                return proof;
              },
            } } : {}),
            onRejectPacketReady: dispatchPayload.targetEnvironment === "production" &&
              (dispatchPayload.rejectFirstLayerProof || takeEarlyProof) && productionConsentGateEnforced(dispatchPayload, "reject")
              ? options.onRejectPacketReady : undefined,
            s3Client: options.s3Client,
            signal: runOptions.signal,
          })
        : dispatchPayload.orchestrationMode === "worker" && dispatchPayload.workerLane === "accept_observation"
        ? runLocalV2DagLambdaPostAcceptArtifactChain(dispatchPayload, {
            artifactRoot: runOptions.artifactRoot,
            deadlineAtMs: runOptions.deadlineAtMs,
            earlyActionPage,
            ...(takeEarlyProof ? { deferredProof: {
              parentDispatchSha256: dispatchPayload.parentDispatchSha256!,
              take: async (signal: AbortSignal) => {
                const proof = await takeEarlyProof!(signal);
                if ("binding" in proof) throw new Error("action_preparation_wrong_action");
                return proof;
              },
            } } : {}),
            s3Client: options.s3Client,
            signal: runOptions.signal,
          })
        : dispatchPayload.orchestrationMode === "sharded"
        ? runLocalV2DagLambdaShardedArtifactChain(dispatchPayload, {
            deadlineAtMs: runOptions.deadlineAtMs,
            artifactRoot: runOptions.artifactRoot,
            artifactSignal: runOptions.artifactSignal,
            inlineConsentBrowser: ownedConsentBrowser,
            lambdaClient: options.lambdaClient,
            s3Client: options.s3Client,
            s3GetClient: options.s3GetClient,
            signal: runOptions.signal,
            workspaceRoot,
          })
        : runLocalV2DagLambdaArtifactChain(dispatchPayload, {
            localGpcAdaptiveParticipant: localGpcAdaptiveEnabled(dispatchPayload) ? options.localGpcAdaptiveParticipant : undefined,
            ...runOptions,
            borrowedConsentBrowser: dispatchPayload.workerLane === "consent_proof" ? options.inlineConsentBrowser : undefined,
            onConsentEvidenceReady: options.onConsentEvidenceReady && isCloudConsentHandoffPayload(dispatchPayload)
              ? options.onConsentEvidenceReady : undefined,
            s3Client: options.s3Client,
            workspaceRoot,
          }));
    artifactChainStartedAt = now();
    const evidenceCoordinator = payload.orchestrationMode === "sharded";
    const evidenceWorker = payload.orchestrationMode === "worker" && (
      payload.workerLane === "sale_sharing_opt_out" ||
      payload.workerLane === "cmp_preferences" ||
      payload.workerLane === "consent_proof" ||
      payload.workerLane === "runtime_evidence" ||
      payload.workerLane === "policy_evidence" ||
      payload.workerLane === "gpc_observation" ||
      payload.workerLane === "reject_observation" ||
      payload.workerLane === "accept_observation"
    );
    const consentProofWorker = evidenceWorker && payload.workerLane === "consent_proof";
    const comparisonBudgetMs = localGpcComparisonMinDurationMs(payload) ?? 0;
    const configuredHandlerSafetyTimeoutMs = options.handlerSafetyTimeoutMs ?? (comparisonBudgetMs + (
      Number(process.env.CERTSCORE_V2_DAG_LAMBDA_HANDLER_SAFETY_TIMEOUT_MS) ||
      (evidenceCoordinator
        ? LOCAL_V2_DAG_LAMBDA_SHARDED_HANDLER_SAFETY_TIMEOUT_MS
        : evidenceWorker
          ? consentProofWorker
            ? LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_HANDLER_SAFETY_TIMEOUT_MS
            : LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_HANDLER_SAFETY_TIMEOUT_MS
          : LOCAL_V2_DAG_LAMBDA_DEFAULT_HANDLER_SAFETY_TIMEOUT_MS)
    ));
    handlerSafetyTimeoutMs = Math.max(
      options.handlerSafetyTimeoutMs === undefined ? 5_000 : 10,
      Math.min(configuredHandlerSafetyTimeoutMs, 75_000)
    );
    scannerWorkTimeoutMs = Math.max(10, Math.min(
      options.scannerWorkTimeoutMs ?? (comparisonBudgetMs + (
        evidenceCoordinator
          ? 60_000
          : evidenceWorker
            ? consentProofWorker
              ? LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_SCANNER_WORK_TIMEOUT_MS
              : LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_SCANNER_WORK_TIMEOUT_MS
            : LOCAL_V2_DAG_LAMBDA_DEFAULT_SCANNER_WORK_TIMEOUT_MS
      )),
      Math.max(10, handlerSafetyTimeoutMs - 7_000)
    ));
    artifactChainTimeoutMs = Math.max(scannerWorkTimeoutMs, Math.min(
      options.artifactChainTimeoutMs ?? (comparisonBudgetMs + (
        evidenceCoordinator
          ? 70_000
          : evidenceWorker
            ? consentProofWorker
              ? LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_ARTIFACT_CHAIN_TIMEOUT_MS
              : LOCAL_V2_DAG_LAMBDA_EVIDENCE_WORKER_ARTIFACT_CHAIN_TIMEOUT_MS
            : LOCAL_V2_DAG_LAMBDA_DEFAULT_ARTIFACT_CHAIN_TIMEOUT_MS
      )),
      Math.max(scannerWorkTimeoutMs, handlerSafetyTimeoutMs - 2_000)
    ));
    if (evidenceWorker && payload.workerLane === "sale_sharing_opt_out") {
      const elapsed = Math.max(0, Date.now() - handlerStartedAtMs);
      handlerSafetyTimeoutMs = Math.min(handlerSafetyTimeoutMs, SALE_SHARING_OPT_OUT_WORKER_BUDGET_MS);
      scannerWorkTimeoutMs = Math.max(10, SALE_SHARING_OPT_OUT_CAPTURE_BUDGET_MS - elapsed);
      artifactChainTimeoutMs = Math.max(10, SALE_SHARING_OPT_OUT_ARTIFACT_BUDGET_MS - elapsed);
    }
    if (evidenceWorker && payload.workerLane === "cmp_preferences") {
      // Bound the entire worker, including a stalled browser shutdown/upload,
      // rather than relying only on the observer's browser deadline.
      const memory = process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE === undefined
        ? (process.env.AWS_LAMBDA_FUNCTION_NAME ? NaN : 3008)
        : Number(process.env.AWS_LAMBDA_FUNCTION_MEMORY_SIZE);
      const preferenceBudget = cmpPreferenceBudgetMs(memory, payload.cmpPreferenceInspection?.computeBudgetPolicy);
      const setupElapsedMs = Math.max(0, Date.now() - handlerStartedAtMs);
      handlerSafetyTimeoutMs = Math.min(handlerSafetyTimeoutMs, preferenceBudget + 2_000);
      scannerWorkTimeoutMs = Math.max(10, Math.min(options.scannerWorkTimeoutMs ?? preferenceBudget,
        preferenceBudget - setupElapsedMs, handlerSafetyTimeoutMs - 2_000));
      artifactChainTimeoutMs = Math.max(10, Math.min(options.artifactChainTimeoutMs ?? preferenceBudget + 1_000,
        preferenceBudget + 1_000 - setupElapsedMs, handlerSafetyTimeoutMs - 1_000));
    }
    if (payload.actionPreparation) {
      // Blank preparation consumes the same absolute worker budget as scanning.
      const elapsed = Date.now() - handlerStartedAtMs;
      scannerWorkTimeoutMs = Math.max(1,scannerWorkTimeoutMs-elapsed);
      artifactChainTimeoutMs = Math.max(1,artifactChainTimeoutMs-elapsed);
    }
    resultPublishTimeoutMs = Math.max(10, Math.min(
      options.resultPublishTimeoutMs ?? LOCAL_V2_DAG_LAMBDA_DEFAULT_RESULT_PUBLISH_TIMEOUT_MS,
      Math.max(10, handlerSafetyTimeoutMs - artifactChainTimeoutMs)
    ));
    artifactAbortController = new AbortController();
    scannerAbortController = new AbortController();
    const observerDeadlineAtMs = Date.now() + scannerWorkTimeoutMs;
    scannerDeadlineTimer = setTimeout(() => {
      scannerCancellationRequestedAt = now();
      scannerAbortController?.abort(new Error(`Scanner work exceeded its ${scannerWorkTimeoutMs}ms deadline.`));
    }, scannerWorkTimeoutMs);
    const activePayload = payload;
    const artifactResult = await withHandlerSafetyTimeout(
      runArtifactChain(payload, {
        allowRuntimeEvidenceFinalizationAfterAbort:
          payload.workerLane === "runtime_evidence" || payload.workerLane === "gpc_observation",
        artifactSignal: options.callerSignal
          ? AbortSignal.any([artifactAbortController.signal, options.callerSignal]) : artifactAbortController.signal,
        deadlineAtMs: observerDeadlineAtMs,
        artifactRoot,
        onScanCoreComplete: () => {
          if (scannerCoreCompleted) return;
          scannerCoreCompleted = true;
          if (scannerDeadlineTimer) {
            clearTimeout(scannerDeadlineTimer);
            scannerDeadlineTimer = undefined;
          }
          console.info("[v2-lambda-phase] scan core completed; artifact handoff reserve activated", {
            elapsedMs: Math.max(0, Date.now() - handlerStartedAtMs),
            scanId: payload?.scanId,
          });
        },
        onPolicySurfaceComplete: (result) => {
          if (payload?.orchestrationMode === "worker" && payload.workerLane !== "policy_evidence") return;
          if (policyEvidenceHandoff) return;
          try {
            const packet = buildVerifiedPolicyEvidencePacket({ payload: payload!, result });
            policyEvidenceHandoff = publishVerifiedPolicyEvidence({
              packet,
              payload: payload!,
              s3Client: options.s3Client,
              sqsClient: options.sqsClient,
            }).catch((error): undefined => {
              console.warn("[v2-lambda-policy] early verified evidence handoff failed closed", {
                error: error instanceof Error ? error.message : String(error),
                scanId: payload?.scanId,
              });
              return undefined;
            });
          } catch (error) {
            console.warn("[v2-lambda-policy] early verified evidence handoff failed closed", {
              error: error instanceof Error ? error.message : String(error),
              scanId: payload?.scanId,
            });
          }
        },
        readBrowserPolicyLinks: activePayload.workerLane === "policy_evidence"
          ? signal => readRuntimeBrowserPolicyLinks(activePayload, signal, options.s3GetClient)
          : undefined,
        onRuntimePreviewComplete: (preview, browserPolicyLinks) => {
          if (payload?.orchestrationMode !== "worker" || payload.workerLane !== "runtime_evidence") return;
          if (runtimePreviewHandoff) return;
          try {
            const packet = buildVerifiedPreConsentRuntimePreviewPacket({ payload, preview, browserPolicyLinks });
            runtimePreviewHandoff = publishVerifiedPreConsentRuntimePreview({
              packet,
              payload,
              s3Client: options.s3Client,
              sqsClient: options.sqsClient,
            }).catch((error): undefined => {
              console.warn("[v2-lambda-runtime-preview] early verified preview handoff failed closed", {
                error: error instanceof Error ? error.message : String(error),
                scanId: payload?.scanId,
              });
              return undefined;
            });
          } catch (error) {
            console.warn("[v2-lambda-runtime-preview] early verified preview handoff failed closed", {
              error: error instanceof Error ? error.message : String(error),
              scanId: payload?.scanId,
            });
          }
        },
        physicalInvocationId: options.awsRequestId ?? undefined,
        policySurfaceDeadlineAtMs:
          handlerStartedAtMs + scannerWorkTimeoutMs - LOCAL_V2_DAG_LAMBDA_POLICY_SHUTDOWN_RESERVE_MS,
        preConsentModuleDeadlineMs: Math.max(
          1_000,
          payload.workerLane === "consent_proof"
            ? scannerWorkTimeoutMs -
              LOCAL_V2_DAG_LAMBDA_POLICY_SHUTDOWN_RESERVE_MS -
              LOCAL_V2_DAG_LAMBDA_POST_FALLBACK_RESERVE_MS -
              LOCAL_V2_DAG_LAMBDA_CONSENT_PROOF_FALLBACK_BUDGET_MS
            : scannerWorkTimeoutMs - (
              payload.workerLane === "runtime_evidence" || payload.workerLane === "gpc_observation"
                ? LOCAL_V2_DAG_LAMBDA_POLICY_SHUTDOWN_RESERVE_MS
                : LOCAL_V2_DAG_LAMBDA_PRECONSENT_SHUTDOWN_RESERVE_MS
            ),
        ),
        preConsentVisualFallbackDeadlineMs: Math.max(
          1_000,
          Math.min(
            LOCAL_V2_DAG_LAMBDA_DEFAULT_PRECONSENT_VISUAL_FALLBACK_DEADLINE_MS,
            LOCAL_V2_DAG_LAMBDA_PRECONSENT_SHUTDOWN_RESERVE_MS -
              LOCAL_V2_DAG_LAMBDA_POST_FALLBACK_RESERVE_MS,
          ),
        ),
        preConsentVisualFallbackDeadlineAtMs:
          handlerStartedAtMs + scannerWorkTimeoutMs -
          LOCAL_V2_DAG_LAMBDA_POLICY_SHUTDOWN_RESERVE_MS -
          LOCAL_V2_DAG_LAMBDA_POST_FALLBACK_RESERVE_MS,
        signal: options.callerSignal
          ? AbortSignal.any([scannerAbortController.signal, options.callerSignal]) : scannerAbortController.signal,
      }),
      artifactChainTimeoutMs,
      () => {
        scannerCancellationRequestedAt ??= now();
        scannerAbortController?.abort(new Error(`Artifact chain exceeded its ${artifactChainTimeoutMs}ms deadline.`));
        artifactAbortController?.abort(new Error(`Artifact chain exceeded its ${artifactChainTimeoutMs}ms deadline.`));
      }
    );
    clearTimeout(scannerDeadlineTimer);
    scannerDeadlineTimer = undefined;
    artifactChainCompletedAt = now();
    if (payload.orchestrationMode === "worker") {
      // The dedicated policy worker preserves the existing early, verified
      // policy handoff. Await it before returning so Lambda freeze cannot drop
      // the S3 packet or its non-terminal SQS notification.
      await Promise.all([policyEvidenceHandoff, runtimePreviewHandoff]);
      const consentRejectAvailability = payload.workerLane === "consent_proof" && artifactRoot
        ? await readConsentRejectAvailabilityFromArtifactRoot(artifactRoot)
        : undefined;
      const completedAt = now();
      const workerHandlerTiming = buildLocalV2DagLambdaHandlerTiming({
        artifactChainCompletedAt,
        artifactChainStartedAt,
        completedAt,
        handlerStartedAt,
        phaseTimings: artifactResult.phaseTimings,
      });
      handlerOutcome = "completed";
      return {
        artifactMetadata: artifactResult.artifactMetadata,
        artifactPointers: artifactResult.artifactPointers,
        completedAt: completedAt.toISOString(),
        handlerTiming: workerHandlerTiming,
        phaseTimings: artifactResult.phaseTimings,
        ...(artifactResult.acceptGateWorkerRecheck ? {acceptGateWorkerRecheck:artifactResult.acceptGateWorkerRecheck} : {}),
        ...(artifactResult.rejectGateWorkerRecheck ? {rejectGateWorkerRecheck:artifactResult.rejectGateWorkerRecheck} : {}),
        ...(artifactResult.postRefusalEvidence
          ? { postRefusalEvidence: artifactResult.postRefusalEvidence }
          : {}),
        ...(artifactResult.postAcceptEvidence
          ? { postAcceptEvidence: artifactResult.postAcceptEvidence }
          : {}),
        ...(consentRejectAvailability ? { consentRejectAvailability } : {}),
        ...(payload.workerLane === "consent_proof" && artifactResult.consentGeometry
          ? { consentGeometry: artifactResult.consentGeometry } : {}),
        ...(payload.parentDispatchSha256 ? { parentDispatchSha256: payload.parentDispatchSha256 } : {}),
        scanId: payload.scanId,
        status: "completed" as const,
        workerLane: payload.workerLane ?? "coordinator",
      };
    }
    const policyEvidence = await policyEvidenceHandoff;
    phaseTimings = artifactResult.phaseTimings;
    const completedAt = now();
    const result = buildLocalV2DagLambdaResultMessage({
      artifactMetadata: artifactResult.artifactMetadata,
      artifactPointers: artifactResult.artifactPointers,
      completedAt,
      handlerTiming: buildLocalV2DagLambdaHandlerTiming({
        artifactChainCompletedAt,
        artifactChainStartedAt,
        completedAt,
        handlerStartedAt,
        phaseTimings
      }),
      ...(artifactResult.laneTimingSummary
        ? { laneTimingSummary: artifactResult.laneTimingSummary }
        : {}),
      payload,
      phaseTimings,
      ...(policyEvidence ? { policyEvidence } : {}),
      status: "completed"
    });
    await sendLocalV2DagLambdaResultMessage({
      message: result,
      queueUrl: payload.resultQueueUrl,
      sqsClient: options.sqsClient,
      timeoutMs: remainingResultPublishMs()
    });
    handlerOutcome = "completed";
    return result;
  } catch (error) {
    const cancellationObservedAt = now();
    if (process.env.CERTSCORE_LOCAL_CAPTURE_DIAGNOSTICS === "1" && process.env.NODE_ENV !== "production" && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
      const message = (error instanceof Error ? error.message : "Unknown failure").replace(/https?:\/\/[^\s"<>]+/gi, "[url]").replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]").replace(/\s+/g, " ").slice(0, 350);
      console.error("LOCAL_CAPTURE_FAILURE", JSON.stringify({ scope: payload?.workerLane ?? "coordinator", message }));
    }
    const publicNetworkGuard = error instanceof PublicNetworkGuardError ? error.diagnostic : undefined;
    if (publicNetworkGuard) console.warn(JSON.stringify({
      event: "v2_lambda_public_network_guard_failed", scan_id: payload?.scanId ?? null,
      worker_lane: payload?.workerLane ?? null, diagnostic: publicNetworkGuard,
    }));
    const scannerDeadlineAborted = scannerAbortController?.signal.aborted === true;
    if (scannerDeadlineTimer) clearTimeout(scannerDeadlineTimer);
    scannerAbortController?.abort(error);
    artifactAbortController?.abort(error);
    if (!payload) {
      throw error;
    }
    handlerOutcome = "failed";
    const validationFailure = evidenceValidationFailure(error);
    const failureMessage = validationFailure?.message ?? (error instanceof Error ? error.message : String(error));
    const handlerDeadlineAtMs = handlerStartedAtMs + handlerSafetyTimeoutMs;
    const terminalPublicationReserveMs = Math.max(10, resultPublishTimeoutMs);
    const diagnosticShutdownReserveMs = Math.min(
      2_000,
      Math.max(10, Math.floor(handlerSafetyTimeoutMs / 10)),
    );
    const diagnosticBudgetAvailable =
      handlerDeadlineAtMs - Date.now() >= terminalPublicationReserveMs + diagnosticShutdownReserveMs;
    let failureDiagnostic: Awaited<ReturnType<typeof writeAndUploadFailureDiagnostic>> | undefined;
    if (
      artifactRoot &&
      diagnosticBudgetAvailable
    ) {
      const diagnosticUploadStartedAt = now();
      console.info("[v2-lambda-terminal] failure diagnostic upload started", {
        diagnosticUploadStartedAt: diagnosticUploadStartedAt.toISOString(),
        scanId: payload.scanId,
        ...(validationFailure ? { failure: validationFailure, workerLane: payload.workerLane } : {}),
      });
      try {
        const diagnosticUploadTimeoutMs = Math.max(
          10,
          Math.min(1_500, handlerDeadlineAtMs - Date.now() - terminalPublicationReserveMs),
        );
        failureDiagnostic = await withHandlerSafetyTimeout(
          writeAndUploadFailureDiagnostic({
            artifactRoot,
            artifactChainTimeoutMs,
            cancellationReason: failureMessage,
            publicNetworkGuard,
            ...(error instanceof PassiveLaneFailure && error.terminalLaneEvidence ? { terminalLaneEvidence: error.terminalLaneEvidence } : {}),
            cancellationObservedAt,
            cancellationRequestedAt: scannerCancellationRequestedAt,
            handlerStartedAt,
            payload,
            scannerWorkTimeoutMs,
            s3Client: options.s3Client,
            terminalPublicationReserveMs,
          }),
          diagnosticUploadTimeoutMs,
        );
        console.info("[v2-lambda-terminal] failure diagnostic upload completed", {
          diagnosticUploadCompletedAt: now().toISOString(),
          durationMs: Math.max(0, now().getTime() - diagnosticUploadStartedAt.getTime()),
          scanId: payload.scanId,
        });
      } catch (diagnosticError) {
        console.warn("[v2-lambda-terminal] failure diagnostic upload failed", {
          durationMs: Math.max(0, now().getTime() - diagnosticUploadStartedAt.getTime()),
          error: diagnosticError instanceof Error ? diagnosticError.message : String(diagnosticError),
          scanId: payload.scanId,
        });
      }
    }
    if (payload.orchestrationMode === "worker") {
      return {
        artifactMetadata: failureDiagnostic?.artifactMetadata,
        artifactPointers: failureDiagnostic?.artifactPointers,
        error: sanitizeError({
          code: scannerDeadlineAborted
            ? "v2_dag_lambda_safety_timeout"
            : validationFailure?.code ?? "v2_dag_lambda_worker_failed",
          message: failureMessage
        }),
        scanId: payload.scanId,
        status: "failed" as const,
        workerLane: payload.workerLane ?? "coordinator"
      };
    }
    const completedAt = now();
    const result = buildLocalV2DagLambdaResultMessage({
      artifactMetadata: failureDiagnostic?.artifactMetadata,
      artifactPointers: failureDiagnostic?.artifactPointers,
      completedAt,
      error: {
        code: error instanceof LocalV2DagLambdaSafetyTimeoutError
          ? error.code
          : error instanceof OriginalRuntimeVisitFailure
            ? error.code
          : scannerDeadlineAborted
            ? "v2_dag_lambda_safety_timeout"
          : validationFailure?.code ?? "v2_dag_lambda_failed",
        message: failureMessage
      },
      handlerTiming: buildLocalV2DagLambdaHandlerTiming({
        artifactChainCompletedAt,
        artifactChainStartedAt,
        completedAt,
        handlerStartedAt,
        phaseTimings
      }),
      payload,
      status: "failed",
      ...(error instanceof PassiveLaneFailure && error.terminalLaneEvidence ? { terminalLaneEvidence: error.terminalLaneEvidence } : {}),
    });
    const terminalPublicationStartedAt = now();
    const terminalPublicationTimeoutMs = remainingResultPublishMs();
    console.info("[v2-lambda-terminal] publication started", {
      cancellationObservedAt: cancellationObservedAt.toISOString(),
      cancellationRequestedAt: scannerCancellationRequestedAt?.toISOString() ?? null,
      diagnosticBudgetAvailable,
      scanId: payload.scanId,
      terminalPublicationStartedAt: terminalPublicationStartedAt.toISOString(),
      terminalPublicationTimeoutMs,
    });
    try {
      await sendLocalV2DagLambdaResultMessage({
        message: result,
        queueUrl: payload.resultQueueUrl,
        sqsClient: options.sqsClient,
        timeoutMs: terminalPublicationTimeoutMs
      });
      console.info("[v2-lambda-terminal] publication completed", {
        durationMs: Math.max(0, now().getTime() - terminalPublicationStartedAt.getTime()),
        scanId: payload.scanId,
        terminalPublicationCompletedAt: now().toISOString(),
      });
    } catch (publicationError) {
      console.error("[v2-lambda-terminal] publication failed", {
        durationMs: Math.max(0, now().getTime() - terminalPublicationStartedAt.getTime()),
        error: publicationError instanceof Error ? publicationError.message : String(publicationError),
        scanId: payload.scanId,
      });
      throw publicationError;
    }
    return result;
  } finally {
    if (earlyActionPage) {
      const cleanup = earlyActionPage.then(({ browser, borrowedBrowser, context }) =>
        borrowedBrowser ? context.close() : browser.isConnected() ? browser.close() : undefined);
      await withHandlerSafetyTimeout(cleanup, 250).catch(() => undefined);
    }
    if (ownedConsentBrowser) {
      const cleanup = ownedConsentBrowser.browser.then(browser => browser.close());
      await withHandlerSafetyTimeout(cleanup, 250).catch(() => undefined);
    }
    const durationMs = Math.max(0, Date.now() - handlerStartedAtMs);
    if (payload && durationMs >= LOCAL_V2_DAG_LAMBDA_DURATION_WARNING_MS) {
      console.warn(JSON.stringify({
        event: "v2_lambda_duration_warning",
        aws_request_id: options.awsRequestId ?? null,
        duration_ms: durationMs,
        function_name: payload.functionName,
        handler_outcome: handlerOutcome,
        hostname: payload.hostname,
        orchestration_mode: payload.orchestrationMode ?? "single",
        region: payload.awsRegion,
        scan_id: payload.scanId,
        target_environment: payload.targetEnvironment,
        threshold_ms: LOCAL_V2_DAG_LAMBDA_DURATION_WARNING_MS,
        worker_lane: payload.workerLane ?? null,
      }));
    }
  }
}

function consentScenariosForWorkerLane(workerLane: LocalV2DagLambdaWorkerLane): ConsentFlowScenario[] {
  switch (workerLane) {
    case "sale_sharing_opt_out":
    case "cmp_preferences":
    case "coordinator":
    case "consent_proof":
    case "runtime_evidence":
    case "policy_evidence":
    case "gpc_observation":
    case "accept_observation":
    case "reject_observation":
      return [];
    case "consent_flows":
      return ["accept_all_flow", "gpc_enabled", "reject_all_flow", "privacy_opt_out_flow"];
    case "accept_gpc":
      return ["accept_all_flow", "gpc_enabled"];
    case "accept_only":
      return ["accept_all_flow"];
    case "reject_manage":
      return ["reject_all_flow", "privacy_opt_out_flow"];
  }
}

async function writePlannerHintUsageArtifact(input: {
  artifactRoot: string;
  payload: LocalV2DagLambdaDispatchPayload;
  workerLane: LocalV2DagLambdaWorkerLane;
}) {
  if (input.workerLane === "coordinator") {
    return;
  }
  await mkdir(input.artifactRoot, { recursive: true });
  const laneScenarios = consentScenariosForWorkerLane(input.workerLane);
  const planned = new Set(input.payload.coordinatorPlanSummary?.plannedScenarios ?? []);
  const recipeScenarios = new Set(input.payload.coordinatorPlanSummary?.actionRecipe?.scenarios
    .flatMap((scenario) => parseConsentFlowScenario(scenario.scenario) ?? []) ?? []);
  const plannedLaneScenarios = laneScenarios.filter((scenario) => planned.has(scenario) || recipeScenarios.has(scenario));
  const status = input.payload.coordinatorPlanSummary
    ? plannedLaneScenarios.length > 0 ? "used" : "present_but_no_lane_match"
    : "missing";
  await writeJson(path.join(input.artifactRoot, `LambdaPlannerHintUsage-${input.workerLane}.json`), {
    artifactOnly: true,
    artifactVersion: "certscore.v2.lambda.planner_hint_usage.v1",
    generatedAt: new Date().toISOString(),
    laneScenarios,
    plannedLaneScenarios,
    productionFindingIntegration: false,
    scanId: input.payload.scanId,
    source: "coordinatorPlanSummary",
    status,
    targetUrl: input.payload.targetUrl,
    workerLane: input.workerLane
  });
}

async function readCoordinatorPlanSummary(
  artifactRoot: string,
  expectedConsentScenarios?: ConsentFlowScenario[]
): Promise<LocalV2DagLambdaCoordinatorPlanSummary | undefined> {
  try {
    const artifact = asRecord(JSON.parse(await readFile(path.join(artifactRoot, "consent_scenario_plan.json"), "utf8")));
    const plannedScenarios = Array.isArray(artifact.plannedScenarios)
      ? artifact.plannedScenarios.flatMap((item) => parseConsentFlowScenario(asRecord(item).scenario) ?? [])
      : [];
    const skippedScenarios = Array.isArray(artifact.skippedScenarios)
      ? artifact.skippedScenarios.flatMap((item) => {
        const record = asRecord(item);
        const scenario = parseConsentFlowScenario(record.scenario);
        const skipReason = compactString(record.skipReason);
        if (!scenario || !skipReason) {
          return [];
        }
        return [{
          reasonCodes: Array.isArray(record.reasonCodes)
            ? record.reasonCodes.flatMap((reason) => compactString(reason) ?? []).slice(0, 12)
            : [],
          scenario,
          skipReason: skipReason.slice(0, 80)
        }];
      }).slice(0, 12)
      : [];
    const actionRecipe = await readCoordinatorActionRecipe(artifactRoot, artifact, expectedConsentScenarios);
    return {
      ...(actionRecipe ? { actionRecipe } : {}),
      artifactVersion: "certscore.v2.lambda.coordinator-plan-summary.v1",
      generatedAt: new Date().toISOString(),
      plannedScenarios,
      skippedScenarios
    };
  } catch {
    return undefined;
  }
}

async function readCoordinatorActionRecipe(
  artifactRoot: string,
  planArtifact: Record<string, unknown>,
  expectedConsentScenarios?: ConsentFlowScenario[]
): Promise<LocalV2DagLambdaConsentActionRecipe | undefined> {
  const normalizedUrl = compactString(planArtifact.normalizedUrl) ?? compactString(planArtifact.sourceUrl);
  if (!normalizedUrl) {
    return undefined;
  }
  const researchArtifact = await readOptionalJsonRecord(path.join(artifactRoot, "consent_action_recipe_research.json"));
  const baselineCandidates = parseRecipeResearchCandidates(asRecord(researchArtifact?.baseline).candidates);
  const plannedScenarios = Array.isArray(planArtifact.plannedScenarios) ? planArtifact.plannedScenarios : [];
  const scenarios = plannedScenarios.flatMap((item) => {
    const record = asRecord(item);
    const scenario = parseConsentFlowScenario(record.scenario);
    const actionType = compactString(record.actionType);
    if (!scenario || scenario === "baseline_pre_consent" || !actionType) {
      return [];
    }
    return [{
      actionType,
      candidates: baselineCandidates
        .filter((candidate) => !candidate.actionType || candidate.actionType === actionType)
        .slice(0, 12),
      scenario,
      ...(compactString(record.targetUrl) ? { targetUrl: compactString(record.targetUrl) ?? undefined } : {})
    }];
  });
  const existingScenarios = new Set<ConsentFlowScenario>(
    scenarios.flatMap((scenario) => parseConsentFlowScenario(scenario.scenario) ?? [])
  );
  const diagnosticExpectedScenarios = (expectedConsentScenarios ?? [])
    .filter((scenario) => !existingScenarios.has(scenario))
    .flatMap((scenario) => {
      const actionType = actionTypeForConsentScenario(scenario);
      if (!actionType) {
        return [];
      }
      return [{
        actionType,
        candidates: [],
        scenario
      }];
    });
  return {
    artifactVersion: "certscore.v2.consent-action-recipe.v1",
    generatedAt: new Date().toISOString(),
    normalizedUrl,
    scenarios: [...scenarios, ...diagnosticExpectedScenarios].slice(0, 8)
  };
}

function actionTypeForConsentScenario(scenario: ConsentFlowScenario): string | undefined {
  switch (scenario) {
    case "accept_all_flow":
      return "accept_all";
    case "reject_all_flow":
      return "reject_all";
    case "privacy_opt_out_flow":
      return "do_not_sell_share";
    default:
      return undefined;
  }
}

async function readOptionalJsonRecord(filePath: string): Promise<Record<string, unknown> | undefined> {
  try {
    return asRecord(JSON.parse(await readFile(filePath, "utf8")));
  } catch {
    return undefined;
  }
}

function parseRecipeResearchCandidates(value: unknown): LocalV2DagLambdaConsentActionRecipe["scenarios"][number]["candidates"] {
  return Array.isArray(value)
    ? value.flatMap((entry) => {
      const record = asRecord(entry);
      const labelText = compactString(record.labelText);
      if (!labelText) {
        return [];
      }
      return [{
        ...(compactString(record.actionType) ? { actionType: compactString(record.actionType) ?? undefined } : {}),
        ...(typeof record.confidence === "number" ? { confidence: Math.max(0, Math.min(1, record.confidence)) } : {}),
        ...(compactString(record.frameKind) ? { frameKind: compactString(record.frameKind) ?? undefined } : {}),
        ...(compactString(record.frameUrl) ? { frameUrl: compactString(record.frameUrl) ?? undefined } : {}),
        labelText: labelText.slice(0, 160),
        ...(compactString(record.selectorSummary) ? { selectorSummary: compactString(record.selectorSummary) ?? undefined } : {}),
        ...(typeof record.visible === "boolean" ? { visible: record.visible } : {})
      }];
    }).slice(0, 24)
    : [];
}

export async function readLocalManifest(pathOrUri: string) {
  const filePath = pathOrUri.startsWith("file://") ? new URL(pathOrUri) : pathOrUri;
  return JSON.parse(await readFile(filePath, "utf8")) as unknown;
}
