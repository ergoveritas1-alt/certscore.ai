import { siteGpcRequestCounts } from "../../lib/scans/site-gpc-request-counts";
import { z } from "zod";
import { gpcResponseAssessmentSchema } from "@certscore/contracts";
import type { ScanModuleRun, RuntimeEvidenceEvent } from "@certscore/contracts";
import { formatReportSeconds } from "../../lib/scans/report-time";
import { projectVerifiedActionTimeline } from "../../lib/scans/action-timeline-projection";
import { projectVerifiedActionResourceInventory } from "../../lib/scans/action-resource-inventory";
import { choiceInventoryCounts } from "../../lib/scans/choice-inventory-counts";
import { buildNetworkInventoryOverview } from "../../lib/scans/network-inventory-overview";
import type { ActionResourceInventory } from "../../lib/scans/action-resource-inventory";
import { buildGpcResponseReportProjection, projectGpcTimeline } from "../../components/scans/report-lab/gpc-report-projection";
import type { UnifiedFindingDisplayPacket } from "../../lib/scans/unified-findings";

const event = z.object({ at: z.string(), atMs: z.number().nonnegative(), label: z.string(), detail: z.string(),
  tone: z.enum(["neutral", "positive", "concern"]), vendor: z.string().optional() });
const path = z.object({ clockLabel: z.string(), coverage: z.enum(["limited", "complete"]), events: event.array() });
export const siteChoiceTimelineSchema = z.object({
  pageId: z.string(), url: z.string(), events: event.array(), accept: path.nullable(), reject: path.nullable(), gpc: path.nullable(),
});
export type SiteChoiceTimeline = z.infer<typeof siteChoiceTimelineSchema>;

export function sitePageTimeline(pageId: string, url: string, runtime: Record<string, unknown> | null,
  baseline: { moduleRun: ScanModuleRun; runtimeTimeline: RuntimeEvidenceEvent[] } | undefined,
  findings: UnifiedFindingDisplayPacket[], attemptId: string): SiteChoiceTimeline {
  const events: SiteChoiceTimeline["events"] = [];
  if (baseline) {
    const add = (atMs: number, label: string, detail: string) =>
      events.push({ at: formatReportSeconds(atMs), atMs, label, detail, tone: "neutral" });
    add(0, "Scan start", "Page observation began");
    const first = new Map<string, number>();
    for (const row of baseline.runtimeTimeline) {
      if (row.consentStateAtTime !== "pre_consent" || row.scenario !== "fresh_pre_consent") continue;
      const label = row.eventType === "network_request" && row.thirdParty ? "Third-party request"
        : row.eventType === "cookie" ? "Cookie observed" : row.eventType === "iframe" ? "Embedded frame" : undefined;
      if (label) first.set(label, Math.min(first.get(label) ?? Infinity, row.timestampMs));
    }
    for (const [label, at] of first) add(at, label, "First observed on this page");
    if (baseline.moduleRun.status === "completed" && baseline.moduleRun.durationMs != null)
      add(baseline.moduleRun.durationMs, "Observation end", "Pre-consent capture closed");
    events.sort((a, b) => a.atMs - b.atMs);
  }
  return { pageId, url, events,
    accept: projectVerifiedActionTimeline(runtime?.postAcceptEvidenceProjection, "accept"),
    reject: projectVerifiedActionTimeline(runtime?.postRefusalEvidenceProjection, "reject"),
    gpc: projectGpcTimeline(buildGpcResponseReportProjection(findings, {scanId: attemptId, activityComparison: runtime?.gpcActivityComparison})),
  };
}

const count = z.number().int().nonnegative();
const breakdownSchema = z.object({ nonEssential: count, review: count });
const activity = z.object({
  flaggedItems: count, breakdown: breakdownSchema.optional(), measuredPages: count, partialPages: count,
  services: z.string().array().optional(),
});
export const siteChoiceActivitySchema = z.object({accept: activity, reject: activity, gpc: z.object({ classifiedRequests: count, breakdown: breakdownSchema.optional(), measuredPages: count, partialPages: count })});
export function addSiteChoiceActivity(totals: z.infer<typeof activity>, inventory: ActionResourceInventory | null) {
  if (!inventory) return;
  const flags = choiceInventoryCounts(inventory);
  if (flags.count === null) return;
  const breakdown = totals.breakdown ?? { nonEssential: 0, review: 0 };
  breakdown.nonEssential += flags.breakdown.nonEssential;
  breakdown.review += flags.breakdown.review;
  totals.breakdown = breakdown;
  const overview = inventory.inventory.requestMetric?.overview ?? buildNetworkInventoryOverview(inventory.inventory.services);
  totals.services = [...new Set([...(totals.services ?? []), ...(overview.identifiedServiceNames ?? [])])].sort((a, b) => a.localeCompare(b));
  totals.flaggedItems += flags.count;
  totals.measuredPages++;
  if (flags.state === "partial") totals.partialPages++;
}
export function addAdditionalChoiceActivity(totals: z.infer<typeof siteChoiceActivitySchema>, pageId: string, runtime: Record<string, unknown>) {
  for (const action of ["accept", "reject"] as const) {
    const projection = action === "accept" ? runtime.postAcceptEvidenceProjection : runtime.postRefusalEvidenceProjection;
    addSiteChoiceActivity(totals[action], projectVerifiedActionResourceInventory({pageId, action, projection}));
  }
}

export function addSiteGpcActivity(totals: z.infer<typeof siteChoiceActivitySchema>["gpc"], runtime: Record<string, unknown>) {
  const assessment = gpcResponseAssessmentSchema.safeParse(runtime.gpcResponseAssessment).data;
  const counts = siteGpcRequestCounts(assessment);
  if (!counts) return;
  const breakdown = totals.breakdown ?? { nonEssential: 0, review: 0 };
  breakdown.nonEssential += counts.breakdown.nonEssential;
  breakdown.review += counts.breakdown.review;
  totals.breakdown = breakdown;
  totals.classifiedRequests += counts.count;
  totals.measuredPages++;
  if (counts.partial) totals.partialPages++;
}
