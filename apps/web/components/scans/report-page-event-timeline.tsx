"use client";
import React, { useId, useState, type ReactNode } from "react";
import { RuntimeObservationTimeline, type RuntimeObservationTimelineEvent } from "./runtime-observation-sections";
import type { ActionTimelineProjection } from "../../lib/scans/action-timeline-projection";
import type { RejectJourneyReport } from "../../lib/scans/cross-page-reject-summary";
import { WithdrawalTimeline } from "./withdrawal-evidence";
import type { ReportReviewFocus, WithdrawalPage } from "@certscore/api-contracts";
import { CrossPageRejectCookieTable, CrossPageRejectEvidenceDetails, RejectJourneyDetails } from "./cross-page-reject-evidence";
import type { FullSiteEvidenceJourney } from "./full-site-journey-inventory";
import { SinglePageResourceInventory } from "./single-page-resource-inventory";

export type ReportEvidencePhase = "pre-consent" | "accept" | "reject" | "reject-cross-page" | "gpc" | "withdrawal";
type TimelinePaths = {
  accept?: ActionTimelineProjection | null;
  reject?: ActionTimelineProjection | null;
  gpc?: ActionTimelineProjection | null;
  rejectJourneys?: RejectJourneyReport;
  withdrawal?: WithdrawalPage;
};
const titles: Record<FullSiteEvidenceJourney, string> = {
  "pre-consent": "Pre-consent page event timeline",
  accept: "Post accept click page event timeline",
  reject: "Post reject click page event timeline",
  "reject-cross-page": "Cross-page Reject event timeline",
  gpc: "GPC page event timeline",
  withdrawal: "Withdrawal after Accept event timeline",
  "later-reject": "Later return after Reject event timeline",
  "later-withdrawal": "Later return after withdrawal event timeline",
};

export function availableReportEvidencePhases({ accept, reject, gpc, rejectJourneys, withdrawal }: TimelinePaths): ReportEvidencePhase[] {
  const phases: ReportEvidencePhase[] = ["pre-consent"];
  if (accept) phases.push("accept");
  if (withdrawal) phases.push("withdrawal");
  if (reject || rejectJourneys) phases.push("reject");
  if (rejectJourneys) phases.push("reject-cross-page");
  if (gpc) phases.push("gpc");
  return phases;
}

export function ReportPageEventTimeline({ events, reviewFocus, selectedPhase, onPhaseChange, siteJourney, journeyControls, relatedEvidence, anchorId = "page-event-timeline", embedded = false, stackedWithdrawal = false, ...paths }: TimelinePaths & {
  reviewFocus?: ReportReviewFocus;
  selectedPhase?: ReportEvidencePhase;
  siteJourney?: FullSiteEvidenceJourney;
  journeyControls?: ReactNode;
  relatedEvidence?: ReactNode;
  onPhaseChange?: (phase: ReportEvidencePhase) => void;
  embedded?: boolean;
  stackedWithdrawal?: boolean;
  anchorId?: string;
  events: RuntimeObservationTimelineEvent[];
}) {
  const [localSelected, setLocalSelected] = useState<ReportEvidencePhase>("pre-consent");
  const selected = selectedPhase ?? localSelected;
  const setSelected = onPhaseChange ?? setLocalSelected;
  const modes = availableReportEvidencePhases(paths);
  const mode = siteJourney ?? (modes.includes(selected) ? selected : "pre-consent");
  const path = mode === "accept" || mode === "reject" || mode === "gpc" ? paths[mode] : null;
  const crossPage = mode === "reject-cross-page" ? paths.rejectJourneys : undefined;
  const journey = crossPage?.results[0];
  const visitEvents = mode === "pre-consent" ? events : path?.events ?? [];
  const labels: Record<ReportEvidencePhase, string> = {
    "pre-consent": "Pre-consent",
    accept: "Accept",
    withdrawal: "Withdrawal after Accept",
    reject: paths.rejectJourneys ? "Same-page Reject" : "Reject",
    "reject-cross-page": "Cross-page Reject",
    gpc: "GPC",
  };
  const id = useId();
  return <section id={anchorId} aria-label={titles[mode]} className={embedded ? "border-b border-zinc-200 pb-4" : "my-3 border-y border-zinc-200 bg-white py-2"}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h2 className="text-xl font-semibold">{titles[mode]}</h2>
      {journeyControls ?? (modes.length > 1 ? <div role="group" aria-label="Page event timeline view" className="ml-auto flex shrink-0 gap-1 max-w-full flex-wrap justify-end">
        {modes.map(value => <button key={value} type="button" aria-pressed={value === mode} aria-controls={id} onClick={() => setSelected(value)}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${value === mode ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}>
          {labels[value]}
        </button>)}
      </div> : null)}
    </div>
    {path ? <p className="mt-1 text-[11px] text-zinc-500">{path.clockLabel}{path.coverage === "limited" ? <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">Limited</span> : null}</p> : null}
    <div id={id} className="mt-1">
      {mode === "withdrawal" && paths.withdrawal ? <WithdrawalTimeline page={paths.withdrawal} stacked={stackedWithdrawal} /> : crossPage
        ? <RejectJourneyDetails report={crossPage} headingId={`${id}-cross-page-evidence`} showTimeline timelineOnly={!!journeyControls} />
        : visitEvents.length ? <RuntimeObservationTimeline dominant compact responsive events={visitEvents} />
          : <p className="text-xs text-slate-600">No event times retained for this visit.</p>}
    </div>
    {relatedEvidence && <div className="mt-3">{relatedEvidence}</div>}
    {crossPage?.inventory && journey?.result.status === "observed" ? <>
      <SinglePageResourceInventory key="reject-cross-page" embedded initialVisit={false}
        defaultView="resources" phaseLabel="Cross-page Reject" inventory={crossPage.inventory}
        report={{ scan: { id: journey.scanId, url: journey.auditedUrl } }} />
      <CrossPageRejectCookieTable cookies={crossPage.reviewCookies} reviewFocus={reviewFocus} />
      <CrossPageRejectEvidenceDetails evidence={journey.result.evidence} observationOnly />
    </> : null}
  </section>;
}
