import "server-only";
import type { IndividualSelectionAssessment } from "@certscore/api-contracts";
import { individualSelectionResources, isKlaroLoopbackCanaryPage, isKlaroLoopbackHomepage, localIndividualSelectionSchema, summarizeIndividualSelection, type LocalIndividualSelection } from "@certscore/contracts";
import { projectFullSiteChoiceEvidence } from "./full-site-choice-evidence";
import { loadFullSiteGraphContext } from "./full-site-graph";
import { loadFullSiteRejectAssessment } from "./full-site-reject-evidence";

type ReportScan = Parameters<typeof loadFullSiteRejectAssessment>[0];
type ScopePages = Parameters<typeof loadFullSiteRejectAssessment>[1];

async function loadIndividualSelection(record: ReportScan, pages: ScopePages): Promise<IndividualSelectionAssessment | undefined> {
  if (record.scan.scanConfigJson?.source !== "operator-localhost-ergoveritas-klaro-individual-selection-canary") return;
  const starter = pages?.find(page => page.status === "completed" && page.source === "homepage" && isKlaroLoopbackHomepage(page.url));
  const starterSelection = localIndividualSelectionSchema.safeParse(record.runtimeArtifacts?.individualSelection).data;
  if (starter && starterSelection?.url === starter.url) return presentIndividualSelection(starterSelection, starter.id);

  const page = pages?.find(page => page.status === "completed" && page.source !== "homepage" &&
    isKlaroLoopbackCanaryPage(page.url) && page.url.endsWith("/dirty.html"));
  if (!page) return;
  const capture = await loadFullSiteGraphContext(record.scan.id, page.id);
  if (capture?.status !== "completed" || !capture.evidence || typeof capture.evidence !== "object") return;
  const { individualSelection } = projectFullSiteChoiceEvidence(
    (capture.evidence as Record<string, unknown>).pagePrivacy, capture.observation, capture.region,
  ) ?? {};
  if (individualSelection?.url === page.url) return presentIndividualSelection(individualSelection, page.id);
}

function presentIndividualSelection(individualSelection: LocalIndividualSelection, pageId: string): IndividualSelectionAssessment {
  const { initialPreferences: _initialPreferences, consentExpiryRenewal: _consentExpiryRenewal, ...selection } = individualSelection;
  if (selection.status === "unavailable") return { ...selection, pageId };

  const counts = summarizeIndividualSelection(selection);
  const { consentControlCoverage: _consentControlCoverage, ...publicSelection } = selection;
  return {
    ...publicSelection,
    pageId,
    analyticsRequestCount: counts.analytics,
    unexpectedAdvertisingRequestCount: counts.advertising,
    requests: selection.requests.map(request => ({
      ...request, purpose: individualSelectionResources[request.resource],
    })),
  };
}

export async function loadFullSiteConsentEvidence(record: ReportScan, pages: ScopePages) {
  const [crossPageReject, individualSelection] = await Promise.all([
    loadFullSiteRejectAssessment(record, pages),
    loadIndividualSelection(record, pages),
  ]);
  return {
    ...(crossPageReject ? { crossPageReject } : {}),
    ...(individualSelection ? { individualSelection } : {}),
  };
}
