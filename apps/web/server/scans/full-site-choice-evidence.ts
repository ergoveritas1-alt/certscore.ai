import { matchesDirectQueryActionTarget } from "@website-signal-risk-scanner/shared/dist/direct-action-target";
import { readFullSiteChoiceEvidence } from "@website-signal-risk-scanner/shared/dist/full-site-privacy-artifact";
import { createHash } from "node:crypto";
import { z } from "zod";
import {
  assessChoicePathExecution, canonicalEvidenceBundleSchema, postAcceptReportProjectionSchema, postRefusalReportProjectionSchema, type CanonicalEvidenceBundle,
  gpcActivityComparisonSchema, gpcResponseAssessmentSchema, localIndividualSelectionSchema, postAcceptEvidencePacketSchema,
  postRefusalEvidencePacketSchema, projectPostAcceptEvidenceForReport, type LocalIndividualSelection,
} from "@certscore/contracts";
import { deriveMaterializedConsentControlAssessment } from "./consent-control-assessment-projector";
import { reportConsentControlStates } from "../../lib/scans/site-consent-controls";
import { crawlDisplayUrl, type CrawlObservation } from "@website-signal-risk-scanner/shared";
import { buildPostAcceptRuntimeProjection } from "../../lib/scans/post-accept-runtime-projection";
import { buildPostRefusalRuntimeProjection } from "../../lib/scans/post-refusal-runtime-projection";
import { readChoicePathExecution } from "../../lib/scans/choice-path-execution";
import { buildGpcResponseRuntimeProjection } from "./local-v2-dag-report";
import { projectScoredPostRefusalEvidence } from "./reject-identifier-projection";
import { verifyPostAcceptPacketFormImages } from "./form-snapshot-evidence";

const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const bundleIdentity = z.object({ scanId: z.string(), url: z.string(), region: z.string() });
const pageSchema = z.object({
  version: z.literal("crawl_page_privacy.v1"), parentScanId: z.string(), pageId: z.string(),
  attemptId: z.string(), region: z.string(), configurationHash: z.string(), requestedUrl: z.string().url(),
  finalUrl: z.string().url(), baseline: z.unknown(), gpc: z.unknown(), accept: z.unknown(), reject: z.unknown(),
  assessment: z.unknown(), activity: z.unknown(), individualSelection: z.unknown(),
});

type ChoiceVisit = Pick<CrawlObservation, "parentScanId" | "pageJobId" | "attemptId" | "configurationHash" | "requestedUrl" | "finalUrl">;

function assessCrawlPageConsentControls(baseline: CanonicalEvidenceBundle | undefined, visit: ChoiceVisit) {
  if (baseline?.scanId !== visit.attemptId || !visit.finalUrl) return;
  const assessment = deriveMaterializedConsentControlAssessment({
    bundle: baseline, finalUrl: visit.finalUrl, requestedUrl: visit.requestedUrl, scanId: visit.attemptId,
    noGo: (baseline.scanNoGoAssessment ?? baseline.scan_no_go_assessment)?.decision === "no_go",
  });
  if (assessment.document.identityStatus === "matched" && !assessment.scan.noGo) return assessment;
}

export function crawlPageConsentControls(baseline: CanonicalEvidenceBundle | undefined, visit: CrawlObservation, choice: Record<string, unknown> | null) {
  const assessment = assessCrawlPageConsentControls(baseline, visit);
  const states = assessment ? reportConsentControlStates({
    accept: assessment.controls.accept.state, reject: assessment.controls.reject.state, options: assessment.controls.options.state,
  }) : reportConsentControlStates();
  if (assessment?.coverage.status !== "complete") {
    for (const key of ["accept", "reject", "options"] as const) if (states[key] === "not_observed") states[key] = "unconfirmed";
  }
  const accept = postAcceptReportProjectionSchema.safeParse(choice?.postAcceptEvidenceProjection).data;
  const reject = postRefusalReportProjectionSchema.safeParse(choice?.postRefusalEvidenceProjection).data;
  for (const [action, projection] of [["accept", accept], ["reject", reject]] as const) {
    if (projection?.actionControlProof?.action === action && projection.actionControlProof.visible &&
      (projection.execution ?? assessChoicePathExecution(projection, action)).clickCompleted) states[action] = "observed";
  }
  return states;
}

type FullSiteChoiceEvidence = ReturnType<typeof buildGpcResponseRuntimeProjection> &
  ReturnType<typeof buildPostAcceptRuntimeProjection> &
  ReturnType<typeof buildPostRefusalRuntimeProjection> & {
    consentControlAssessment?: ReturnType<typeof deriveMaterializedConsentControlAssessment>;
    individualSelection?: LocalIndividualSelection;
  };

/** Called only after the attempt's original artifact bytes have been verified. */
export function projectFullSiteChoiceEvidence(value: unknown, visit: ChoiceVisit, region: string): FullSiteChoiceEvidence | null {
  const page = pageSchema.safeParse(readFullSiteChoiceEvidence(value)).data;
  if (!page || page.parentScanId !== visit.parentScanId || page.pageId !== visit.pageJobId ||
    page.attemptId !== visit.attemptId || page.region !== region || page.configurationHash !== visit.configurationHash ||
    crawlDisplayUrl(page.requestedUrl) !== visit.requestedUrl || crawlDisplayUrl(page.finalUrl) !== visit.finalUrl) return null;
  function sameVisit(raw: unknown) {
    const id = bundleIdentity.safeParse(raw).data;
    return id?.scanId === visit.attemptId && id.region === region && id.url === page!.requestedUrl;
  }
  if (!sameVisit(page.baseline)) return null;
  const baseline = canonicalEvidenceBundleSchema.safeParse(page.baseline).data;
  const consentControlAssessment = assessCrawlPageConsentControls(baseline, visit);
  const assessment = gpcResponseAssessmentSchema.safeParse(page.assessment).data;
  const document = new URL(page.finalUrl);
  document.hash = "";
  const documentHash = createHash("sha256").update(document.href).digest("hex");
  const boundGpc = sameVisit(page.gpc) && assessment?.contractVersion === "certscore.gpc-response-assessment.v3" &&
    assessment.observation.scanId === visit.attemptId && assessment.observation.documentUrlSha256 === documentHash &&
    assessment.observation.sourceSha256 === digest(page.gpc)
    ? assessment : undefined;
  const activity = gpcActivityComparisonSchema.safeParse(page.activity).data;
  const accept = postAcceptEvidencePacketSchema.safeParse(page.accept).data;
  const reject = postRefusalEvidencePacketSchema.safeParse(page.reject).data;
  const boundAccept = accept?.parentScanId === visit.attemptId && (accept.targetUrl === page.finalUrl || matchesDirectQueryActionTarget(accept, page.finalUrl)) &&
    accept.scanId === visit.attemptId + ":accept_observation" ? projectPostAcceptEvidenceForReport({
      packet: verifyPostAcceptPacketFormImages(accept), packetSha256: digest(page.accept),
    }) : null;
  const boundReject = reject?.parentScanId === visit.attemptId && (reject.targetUrl === page.finalUrl || matchesDirectQueryActionTarget(reject, page.finalUrl)) &&
    reject.scanId === visit.attemptId + ":reject_observation" ? projectScoredPostRefusalEvidence({
      packet: reject, packetSha256: digest(page.reject),
    }) : null;
  const individualSelection = localIndividualSelectionSchema.safeParse(page.individualSelection).data;
  return {
    ...(consentControlAssessment ? { consentControlAssessment } : {}),
    ...(individualSelection && individualSelection.url === page.finalUrl ? { individualSelection } : {}),
    ...buildGpcResponseRuntimeProjection({
      scanId: visit.attemptId, gpcResponseAssessment: boundGpc,
      gpcActivityComparison: activity?.sourceHashes.baseline === digest(page.baseline) ? activity : undefined
    }),
    ...buildPostAcceptRuntimeProjection(boundAccept), ...buildPostRefusalRuntimeProjection(boundReject),
  };
}

export function pageChoiceCounts(runtime: Record<string, unknown>) {
  const assessment = gpcResponseAssessmentSchema.safeParse(runtime.gpcResponseAssessment).data;
  const observation = assessment?.contractVersion === "certscore.gpc-response-assessment.v3" ? assessment.observation : undefined;
  const delivered = !!observation?.sourceSha256 && !!observation.sessionSha256 && !!observation.documentUrlSha256 &&
    observation.delivery.httpHeaderRetained && observation.delivery.mainNavigatorReadbackRetained;
  const accept = readChoicePathExecution(runtime.postAcceptEvidenceProjection, "accept");
  const reject = readChoicePathExecution(runtime.postRefusalEvidenceProjection, "reject");
  return {
    gpcDelivered: Number(delivered), visibleGpcAcknowledgments: Number(delivered && observation?.acknowledgment.observed),
    verifiedAcceptClicks: Number(accept?.clickCompleted === true), verifiedRejectClicks: Number(reject?.clickCompleted === true)
  };
}
