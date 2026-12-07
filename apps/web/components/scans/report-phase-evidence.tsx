"use client";
import React, { useEffect, useState } from "react";
import type { ShadowReportData } from "./report-lab/shadow-report-data";
import { availableReportEvidencePhases, ReportPageEventTimeline, type ReportEvidencePhase } from "./report-page-event-timeline";
import { WithdrawalResourceNotes } from "./withdrawal-evidence";
import type { WithdrawalPage } from "@certscore/api-contracts";
import { SinglePageResourceInventory } from "./single-page-resource-inventory";
import { useReportInventoryNavigation } from "./report-inventory-navigation";

/** A single phase owns the timeline, inventory rows and all breakdown tallies. */
export function ReportPhaseEvidence({ report, initialFallback, retainedPage = false, timelineAnchorId, stackedWithdrawal, relatedEvidence }: { retainedPage?: boolean; timelineAnchorId?: string; stackedWithdrawal?: boolean; relatedEvidence?: React.ReactNode; report: Pick<ShadowReportData, "reviewFocus" | "timeline" | "actionTimelines" | "gpcTimeline" | "rejectJourneys" | "runtimeEvidenceGraph" | "gpcResourceInventory" | "actionInventories" | "resourceInventory" | "historicalPrivacyNotice" | "withdrawalInventory" | "afterAcceptFormsLimited" | "collectionTableRows"> & { scan: Pick<ShadowReportData["scan"], "id" | "url">; withdrawal?: WithdrawalPage }; initialFallback?: React.ReactNode }) {
  const [local, setLocal] = useState<ReportEvidencePhase>("pre-consent");
  const navigation = useReportInventoryNavigation();
  const inventoryAnchorId = navigation?.inventoryAnchorId ?? "report-resource-inventory";
  const selected = navigation?.phase ?? local;
  const setSelected = navigation?.setPhase ?? setLocal;
  const paths = { accept: report.actionTimelines?.accept, reject: report.actionTimelines?.reject,
    gpc: report.gpcTimeline, rejectJourneys: report.rejectJourneys, withdrawal: report.withdrawal };
  const phase = availableReportEvidencePhases(paths).includes(selected) ? selected : "pre-consent";
  const [gpc, setGpc] = useState<{scanId:string; value:import("../../lib/scans/action-resource-inventory").ActionResourceInventory | null; error?:boolean} | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (retainedPage || report.gpcResourceInventory || phase !== "gpc" || gpc?.scanId === report.scan.id) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/scans/${encodeURIComponent(report.scan.id)}/runtime-evidence-graph?view=gpc-inventory`, {credentials:"same-origin",cache:"no-store",signal:controller.signal});
        if (!response.ok) throw new Error("Inventory unavailable");
        const value = await response.json();
        if (!controller.signal.aborted) setGpc({scanId:report.scan.id,value});
      } catch { if (!controller.signal.aborted) setGpc({scanId:report.scan.id,value:null,error:true}); }
    })();
    return () => controller.abort();
  }, [phase, report.scan.id, gpc?.scanId, retry, retainedPage, report.gpcResourceInventory]);
  const initial = phase === "pre-consent";
  const action = phase === "accept" || phase === "reject" ? report.actionInventories?.[phase] : phase === "gpc" ? report.gpcResourceInventory ?? (gpc?.scanId === report.scan.id ? gpc.value : null) : null;
  const inventory = initial ? report.resourceInventory : phase === "withdrawal" ? report.withdrawalInventory : action?.inventory;
  const label = initial ? "Pre-consent" : phase === "accept" ? "After Accept" : phase === "reject" ? "After Reject" : phase === "withdrawal" ? "Withdrawal" : "GPC";
  return <section aria-label="Page timeline and supporting evidence" className="my-5 rounded-xl border border-zinc-200 bg-white p-4 lg:p-5">
    <ReportPageEventTimeline embedded relatedEvidence={relatedEvidence} anchorId={timelineAnchorId} stackedWithdrawal={stackedWithdrawal} events={report.timeline} reviewFocus={report.reviewFocus} {...paths} selectedPhase={phase} onPhaseChange={setSelected} />
    {phase === "accept" && report.afterAcceptFormsLimited && !report.collectionTableRows?.some(row => row.capturePhase)
      ? <p className="mt-2 text-xs leading-5 text-zinc-600">After Accept form capture was limited; no forms were retained.</p> : null}
    {phase === "reject-cross-page" ? null : inventory ? <SinglePageResourceInventory key={phase} embedded inventory={inventory} report={report} initialVisit={initial} phaseLabel={label}
      emptyResourceText={phase === "withdrawal" ? report.withdrawal?.itemCount === 0 ? "No requests observed after confirmed withdrawal." : "No confirmed withdrawal activity was retained." : undefined} />
      : initial && initialFallback ? <div id={inventoryAnchorId}>{initialFallback}</div>
      : <div id={inventoryAnchorId} className="mt-4"><p className="text-xs font-semibold uppercase text-zinc-500">{label} supporting evidence</p><h2 className="mt-2 text-xl font-semibold">Services &amp; Resources</h2><p className="mt-2 text-sm text-zinc-600">{phase === "gpc" && !retainedPage && gpc?.scanId !== report.scan.id ? "Loading retained GPC inventory…" : phase === "gpc" && gpc?.error ? "GPC inventory could not be loaded." : "Resource inventory was not retained for this phase."}</p>{phase === "gpc" && gpc?.error ? <button type="button" className="mt-2 text-sm text-sky-700 underline" onClick={() => {setGpc(null);setRetry(value => value+1);}}>Retry GPC inventory</button> : null}</div>}
    {phase === "withdrawal" && report.withdrawal && <WithdrawalResourceNotes page={report.withdrawal} />}
  </section>;
}
