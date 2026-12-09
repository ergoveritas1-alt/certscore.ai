"use client";
import { LOCAL_SCAN_ORIGIN } from "../../lib/scans/report-scan-execution";
import type { FullSiteJourneyInventory } from "./full-site-journey-inventory";
import { formatReportSeconds } from "../../lib/scans/report-time";
import { mergeHomepagePriorityFindings } from "../../lib/scans/report-priority-merge";
import { withdrawalFinding, withdrawalFindingId } from "../../lib/scans/withdrawal-report";
import { trackFullSiteCompletion } from "../../lib/analytics/scan-conversions";
import { ServicesSnapshotContext } from "./services-signal-snapshot";

import { ReportCoverageTiming } from "./report-coverage-timing";
import { focusReportEvidence } from "./evidence-jump-link";
import { useFullSiteReportContinuity } from "./full-site-report-continuity";
import { isCompletedFullSitePreview, readFullSitePreviewSessionCache, writeFullSitePreviewSessionCache, isCompletedFullSiteReport, readFullSiteReportSessionCache, writeFullSiteReportSessionCache } from "./full-site-report-session-cache";
import type { FullSiteScanNoticeData } from "../dashboard/full-site-scan-notice";
import type { SiteMetadataProjection } from "@certscore/contracts";
import { useTableRowLimit } from "./use-table-row-limit";
import { TableScrollHint } from "./compact-scroll-hint";
import { RegulatoryReviewFocus } from "./report-posture-tabs";
import { FullSiteExecutiveSummary } from "./full-site-executive-summary";
import type { ExecutiveRuntimeCard } from "../../lib/scans/executive-runtime-cards";
import { preliminarySiteInventoryMetrics } from "./preliminary-site-inventory-metrics";
import { FullSiteChoiceSummary } from "./full-site-choice-summary";
import type { ConsentTrackingTile } from "../../lib/scans/consent-tracking-overview";
import { SitePriorityReview } from "./site-priority-review";
import type { ShadowFinding } from "./report-lab/shadow-report-data";
import { CopyJsonButton } from "./copy-json-button";
import { SiteIntegritySiteContext } from "./site-integrity-evidence";
import { SitewideEvidenceContext } from "./sitewide-evidence-card";
import { FullSiteServices } from "./full-site-services-table";
import { ServiceResourceRows } from "./service-resource-rows";
import { FullSiteResourceContext } from "./full-site-resource-context";
import { CollectionSurfacesTable, type CollectionSurfaceTableRow } from "./collection-surfaces-table";
import { describeFullSitePageFailure } from "../../lib/scans/full-site-page-failure";
import { fullSiteFinalizationDelayed } from "../../lib/scans/full-site-finalization";
import { scanFailureExplanation } from "../../lib/scans/scan-failure-explanation";
import { isRetainedCrawlLimitation } from "../../lib/scans/full-site-crawl-limitation";
import React, { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  FULL_SITE_CONDITION,
  type CrawlOptions,
} from "@website-signal-risk-scanner/shared/full-site-crawl";
import { API_READ_RATE_POLICY } from "@website-signal-risk-scanner/shared/api-read-rate-policy";
import { ScanLiveValue } from "./scan-live-value";
import { ScanProgressSpinner } from "./scan-progress-spinner";
import { ScanUpdatingIndicator } from "../scanso2/scan-updating-indicator";
import { SitewideInventorySummary } from "./sitewide-inventory-summary";
import { InventoryPriorityHelp } from "./inventory-priority-help";
import { InventoryResourceProvider, InventoryResourceMobile, type InventoryGraphSource } from "./inventory-resource-details";
import type { ApiRuntimeEvidenceGraphProjection, ApiV2PreConsentRuntimePreview } from "@certscore/api-contracts";

import { readFullSiteReportStream } from "../../lib/scans/full-site-report-stream";
import { clearFullSiteReportCooldown, readFullSiteReportCooldown, saveFullSiteReportCooldown } from "../../lib/scans/full-site-report-cooldown";
import type { FullSiteReportPreview, FullSiteReportOverview, FullSiteReportResponse, FullSiteReportSupporting } from "../../server/scans/full-site-report";

type Filters = {
  kind: string;
  q: string;
  purpose: string;
  relationship: string;
  assessment: string;
  confidence: string;
  resourceType: string;
  persistence: string;
  page: string;
  status: string;
  additional: string;
  sort: string;
  pageSort: string;
};
const initialFilters: Filters = {
  kind: "all",
  q: "",
  purpose: "",
  relationship: "",
  assessment: "",
  confidence: "",
  resourceType: "",
  persistence: "",
  page: "",
  status: "",
  additional: "",
  sort: "priority",
  pageSort: "url",
};
const sortKeys: Record<string, string> = { Priority: "priority", Vendor: "vendor", Name: "label", Purpose: "purpose", "Policy disclosure": "policy", Location: "transfer", "First seen": "time", Page: "page" };
const duration = (ms: number | null | undefined) =>
  typeof ms === "number" && Number.isFinite(ms) ? formatReportSeconds(ms) : "—";
const timestamp = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "long",
      }).format(new Date(value))
    : "In progress";
const button =
  "rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 hover:border-sky-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600";

const FullSiteRegionContext = createContext<string | undefined>(undefined);
export function FullSiteRegion({ children }: { children: ReactNode }) {
  const region = useContext(FullSiteRegionContext);
  return region ? <span className="rounded-md border border-zinc-300 bg-white px-2 py-1">{region}</span> : children;
}

const FullSiteReviewFocusContext = createContext<ReactNode>(null);
export function FullSiteReviewFocus() {
  return useContext(FullSiteReviewFocusContext);
}

const FullSiteTimingContext = createContext<ReactNode>(null);
export function FullSiteTiming() {
  return useContext(FullSiteTimingContext);
}
const FullSiteScanDurationContext = createContext<string | null>(null);
export function FullSiteScanDuration() {
  const scanDuration = useContext(FullSiteScanDurationContext);
  return scanDuration && scanDuration !== "Unavailable" ? <span className="ml-2 tabular-nums">({scanDuration} scan)</span> : null;
}

function CrawlResourceScope({ homepage, source, children }: { homepage: boolean; source?: InventoryGraphSource; children: ReactNode }) {
  return homepage ? children : <InventoryResourceProvider source={source}>{children}</InventoryResourceProvider>;
}

export function FullSiteWorkspace({
  reviewFocus,
  scanId,
  requested,
  homepageGraph,
  afterAcceptForms = [],
  afterAcceptFormsLimited = false,
  formDestinationEvidence,
  executiveSnapshot,
  executiveActions,
  homepageTimeline,
  journeyInventory,
  homepageOptOut,
  rejectJourneys,
  evidenceDirectory,
  homepageVerdict,
  homepageHighlightLinks,
  homepageHighlightExpansion,
  homepageFindings = [],
  californiaAssessment,
  californiaScore,
  homepageRuntimeCards,
  homepageUrl,
  initialStartedAt,
  initialNotice,
  localScanOrigin,
  initialPending = false,
  preConsentPreview,
  identity,
  identityWithoutSharing,
  scanNext,
  children,
}: {
  reviewFocus?: import("@certscore/api-contracts").ReportReviewFocus;
  scanId: string;
  requested: CrawlOptions;
  afterAcceptForms?: CollectionSurfaceTableRow[];
  afterAcceptFormsLimited?: boolean;
  homepageGraph?: ApiRuntimeEvidenceGraphProjection;
  formDestinationEvidence?: ReactNode;
  executiveSnapshot?: ReactNode;
  executiveActions?: ReactNode;
  homepageTimeline?: ReactNode;
  journeyInventory?: FullSiteJourneyInventory;
  homepageOptOut?: ConsentTrackingTile;
  rejectJourneys?: import("../../lib/scans/cross-page-reject-summary").RejectJourneyReport;
  evidenceDirectory?: ReactNode;
  homepageVerdict?: string;
  homepageHighlightExpansion?: import("../../lib/scans/assessment-highlights").AssessmentHighlightCopy;
  homepageHighlightLinks?: readonly import("../../lib/scans/assessment-highlights").AssessmentHighlightLink[];
  homepageFindings?: ShadowFinding[];
  californiaAssessment?: import("@certscore/contracts").CaliforniaPrivacyReview | null;
  californiaScore?: import("../../lib/scans/california-regulatory-score").CaliforniaRegulatoryScore | null;
  homepageRuntimeCards?: ExecutiveRuntimeCard[];
  homepageUrl?: string;
  siteMetadata?: SiteMetadataProjection | null;
  initialStartedAt?: string;
  initialNotice?: FullSiteScanNoticeData | null;
  localScanOrigin?: string;
  initialPending?: boolean;
  preConsentPreview?: ApiV2PreConsentRuntimePreview | null;
  identity?: ReactNode;
  identityWithoutSharing?: ReactNode;
  scanNext?: ReactNode;
  children: ReactNode;
}) {
  const retainedReport = useFullSiteReportContinuity();
  const [preferredInventoryView, setInventoryView] = useState<"resources" | "services" | null>(null);
  const [collapseVersion, setCollapseVersion] = useState(0);
  const [tab, setTab] = useState<"resources" | "pages" | "homepage">(
    "resources",
  );
  const [filters, setFilters] = useState(initialFilters),
    [offset, setOffset] = useState(0);
  const [data, setData] = useState<FullSiteReportResponse | null>(() => retainedReport?.scanId === scanId ? retainedReport.data : null),
    [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<FullSiteReportPreview | null>(() => retainedReport?.scanId === scanId ? retainedReport.preview : null);
  const [detailsRequested, setDetailsRequested] = useState(() => Boolean(retainedReport?.scanId === scanId && retainedReport.data));
  const [detailAnchor, setDetailAnchor] = useState<string | null>(null);
  const requestDetails = (anchor?: string) => { setDetailsRequested(true); if (anchor) setDetailAnchor(anchor); };
  useEffect(() => {
    const followHash = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      if (id && !["report-overview", "report-top-issues", "page-event-timeline"].includes(id)) requestDetails(id);
    };
    followHash();
    window.addEventListener("hashchange", followHash);
    return () => window.removeEventListener("hashchange", followHash);
  }, [scanId]);
  useEffect(() => {
    if (!data || !detailAnchor) return;
    focusReportEvidence(detailAnchor);
    setDetailAnchor(null);
  }, [data, detailAnchor]);
  const [partialOverview, setPartialOverview] = useState<FullSiteReportOverview | null>(null);
  const [partialSupporting, setPartialSupporting] = useState<FullSiteReportSupporting | null>(null);
  const inventoryRowLimit = useTableRowLimit(tab === "pages" ? 6 : 3, 0,
    Boolean(data || partialSupporting) && (tab === "pages" || tab === "resources" && !journeyInventory?.evidence));
  const [reportPauseUntil, setReportPauseUntil] = useState(0);
  const reportPauseRef = useRef(0);
  const reportPauseScanRef = useRef(scanId);
  // Preserve the lightweight first response. Completed reports then fetch
  // supporting details through the same stream as an explicit evidence link.
  const loadDetails = detailsRequested || Boolean(preview &&
    !["waiting_homepage", "running"].includes(preview.summary.state.status) && preview.summary.counts.active === 0);
  const overview = data ?? partialOverview ?? preview;
  const inventoryOverview = data?.networkOverview ?? preview?.networkOverview;
  const inventoryView = preferredInventoryView ?? (journeyInventory || data?.networkOverview.identifiedServices === 0 ? "resources" : "services");
  const [detailPage, setDetailPage] = useState(""),
    [resource, setResource] = useState(""),
    [detailOffset, setDetailOffset] = useState(0);
  const [isFetching, setIsFetching] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const stopInFlight = useRef(false);
  const terminal = useRef(false);
  const detailRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!retainedReport || retainedReport.scanId !== scanId || retainedReport.data) return;
    let cached: FullSiteReportResponse | null = null;
    try {
      const saved = readFullSitePreviewSessionCache(window.sessionStorage, scanId, retainedReport.cacheScope);
      if (saved) { retainedReport.preview = saved; setPreview(saved); }
      cached = readFullSiteReportSessionCache(window.sessionStorage, scanId, retainedReport.cacheScope);
    } catch { /* Browser storage is optional; fresh report reads remain authoritative. */ }
    if (cached) {
      retainedReport.data = cached;
      setData(previous => previous ?? cached);
      setDetailsRequested(true);
    }
  }, [scanId, retainedReport]);
  useEffect(() => {
    if (!loadDetails && !initialPending && !refreshVersion && retainedReport?.preview && isCompletedFullSitePreview(retainedReport.preview)) {
      setPreview(retainedReport.preview); setIsFetching(false); setError(null); terminal.current = true;
      return;
    }
    if (!initialPending && filters === initialFilters && !offset && !detailPage && !refreshVersion &&
      retainedReport?.scanId === scanId && retainedReport.data && isCompletedFullSiteReport(retainedReport.data)) {
      terminal.current = true;
      // Clearing filters must restore the baseline, not leave filtered rows on screen.
      setData(retainedReport.data);
      setIsFetching(false);
      setError(null);
      return;
    }
    // This controller cancels report reads only; the background worker owns the crawl.
    const controller = new AbortController();
    terminal.current = false;
    const cooldownStorage = (() => { try { return window.localStorage; } catch { return null; } })();
    if (reportPauseScanRef.current !== scanId) {
      reportPauseScanRef.current = scanId;
      reportPauseRef.current = 0;
    }
    reportPauseRef.current = Math.max(reportPauseRef.current, readFullSiteReportCooldown(cooldownStorage, scanId));
    setReportPauseUntil(reportPauseRef.current);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const burst = API_READ_RATE_POLICY.profiles.status.windows[0];
    const pollMs =
      Math.ceil(
        (burst.windowSeconds *
          1000 *
          (detailPage
            ? API_READ_RATE_POLICY.weights.evidence
            : API_READ_RATE_POLICY.weights.ordinary)) /
          burst.limits.callerTarget,
      ) * 2;
    let loading = false;
    let failures = 0;
    let nextReadAt = 0;
    const load = async () => {
      if (loading || document.hidden || controller.signal.aborted || Date.now() < nextReadAt) return;
      reportPauseRef.current = Math.max(reportPauseRef.current, readFullSiteReportCooldown(cooldownStorage, scanId));
      if (Date.now() < reportPauseRef.current) {
        setReportPauseUntil(reportPauseRef.current);
        timer = setTimeout(() => void load(), reportPauseRef.current - Date.now());
        return;
      }
      loading = true;
      setIsFetching(true);
      let delay = Math.max(15000, pollMs);
      let rateLimited = false;
      // The verified relationship pass can exceed a minute on larger completed scans.
      // Supporting data arrives earlier on this same request; allow it to finish
      // rather than aborting and repeating the expensive read.
      const requestSignal = AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]);
      try {
        const params = new URLSearchParams({
          ...filters,
          stream: "1",
          offset: String(offset),
          ...(detailPage
            ? { detailPage, resource, detailOffset: String(detailOffset) }
            : {}),
        });
        for (const [key, value] of [...params]) if (!value) params.delete(key);
        const response = await fetch(
          `/api/scans/${scanId}/full-site?${loadDetails ? params : "view=overview"}`,
          { cache: "no-store", signal: requestSignal },
        );
        if (!response.ok) {
          if (response.status === 429) {
            rateLimited = true;
            reportPauseRef.current = saveFullSiteReportCooldown(cooldownStorage, scanId, response.headers.get("retry-after"));
            setReportPauseUntil(reportPauseRef.current);
            delay = Math.max(delay, reportPauseRef.current - Date.now());
          }
          throw new Error(
            response.status === 429 ? "Report read cooldown" : "Inventory updates are temporarily unavailable.",
          );
        }
        if (!loadDetails) {
          const next = await response.json() as FullSiteReportPreview;
          if (controller.signal.aborted) return;
          setPreview(next);
          if (retainedReport?.scanId === scanId) {
            retainedReport.preview = next;
            try { writeFullSitePreviewSessionCache(window.sessionStorage, scanId, retainedReport.cacheScope, next); } catch { /* Storage is optional. */ }
          }
          trackFullSiteCompletion(scanId, next.summary, homepageUrl);
          terminal.current = !["waiting_homepage", "running"].includes(next.summary.state.status) && next.summary.counts.active === 0;
        } else {
          const next = response.headers.get("content-type")?.includes("application/x-ndjson")
            ? await readFullSiteReportStream(response, nextOverview => {
                if (!controller.signal.aborted) setPartialOverview(nextOverview);
              }, supporting => {
                if (!controller.signal.aborted) setPartialSupporting(supporting);
              })
            : (await response.json()) as FullSiteReportResponse;
          if (controller.signal.aborted) return;
          // Bind completion to this response and request, not stale component state after navigation.
          trackFullSiteCompletion(scanId, next.summary, homepageUrl);
          if (retainedReport?.scanId === scanId && filters === initialFilters && !offset && !detailPage) {
            retainedReport.data = next;
            try {
              writeFullSiteReportSessionCache(window.sessionStorage, scanId, retainedReport.cacheScope, next);
            } catch { /* Browser storage must not interrupt a successful report read. */ }
          }
          setData(previous => offset && previous ? {
            ...next,
            resources: { ...next.resources, rows: [...new Map([...previous.resources.rows, ...next.resources.rows].map(row => [row.key, row])).values()] },
            pages: { ...next.pages, rows: [...new Map([...previous.pages.rows, ...next.pages.rows].map(row => [row.id, row])).values()] },
          } : next);
          terminal.current =
            !["waiting_homepage", "running"].includes(
              next.summary.state.status,
            ) && next.summary.counts.active === 0;
        }
        reportPauseRef.current = 0;
        clearFullSiteReportCooldown(cooldownStorage, scanId);
        setReportPauseUntil(0); setError(null); failures = 0;
      } catch (e) {
        if (rateLimited) {
          failures = 0;
          if (!controller.signal.aborted) setError(null);
        } else {
          failures += 1;
          delay = Math.max(delay, Math.min(120000, 15000 * 2 ** failures));
          if (!controller.signal.aborted) setError(requestSignal.reason?.name === "TimeoutError"
            ? "Report loading took too long. Please retry." : (e as Error).message);
        }
      }
      nextReadAt = Date.now() + delay;
      loading = false;
      if (!controller.signal.aborted) setIsFetching(false);
      if (!controller.signal.aborted && !document.hidden && !terminal.current)
        timer = setTimeout(() => void load(), delay);
    };
    const resume = () => {
      if (terminal.current || loading || Date.now() < nextReadAt) return;
      if (timer) clearTimeout(timer);
      if (!document.hidden) {
        setNow(Date.now());
        void load();
      }
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    timer = setTimeout(() => void load(), filters.q ? 300 : 0);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
      if (timer) clearTimeout(timer);
    };
  }, [scanId, loadDetails, filters, offset, detailPage, resource, detailOffset, refreshVersion, retainedReport, initialPending]);
  async function stopCrawl() {
    if (stopInFlight.current) return;
    stopInFlight.current = true;
    setStopping(true);
    setStopError(null);
    try {
      const response = await fetch(`/api/scans/${scanId}/full-site/stop`, {
        method: "POST", headers: { "x-certscore-full-site-action": "stop" }, signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error("Could not stop this crawl. Please try again.");
      // Reload persisted state; do not convert locally cached evidence or counts.
      setRefreshVersion(version => version + 1);
    } catch (error) {
      setStopError(error instanceof Error && error.name === "TimeoutError"
        ? "Stop could not be confirmed. Refresh the report or try again."
        : error instanceof Error ? error.message : "Could not stop this crawl. Please try again.");
    }
    finally { stopInFlight.current = false; setStopping(false); }
  }
  function filter(patch: Partial<Filters>, reset = false) {
    setFilters((previous) => ({
      ...(reset ? initialFilters : previous),
      ...patch,
    }));
    setOffset(0);
    setTab("resources");
  }
  function openResource(key: string, pageId?: string) {
    setResource(key);
    setDetailPage(
      pageId ??
        [
          ...(data?.resources.rows ?? []),
          ...(data?.discovery.beyond ?? []),
          ...(data?.discovery.widespread ?? []),
        ].find((r) => r.key === key)?.pageIds[0] ??
        "",
    );
    setDetailOffset(0);
    setTimeout(() => detailRef.current?.focus(), 0);
  }
  function openPage(id: string) {
    setDetailPage(id);
    setResource("");
    setDetailOffset(0);
    setTimeout(() => detailRef.current?.focus(), 0);
  }
  const s = overview?.summary,
    counts = s?.counts,
    state = s?.state;
  const awaitingActiveReport = !state && (initialNotice ? ["waiting_homepage", "running"].includes(initialNotice.status) : initialPending);
  const running = awaitingActiveReport || Boolean(state && (
    ["waiting_homepage", "running"].includes(state.status) ||
    (counts?.active ?? 0) > 0
  ));
  const valuesUpdating = awaitingActiveReport || Boolean(state && ["waiting_homepage", "running"].includes(state.status));
  const reportReadStatus = reportPauseUntil > Date.now()
    ? <p role="status" className="text-sm text-slate-600">Report updates are paused by a temporary read limit and will resume automatically.{running ? " The scan itself continues." : ""}</p>
    : error ? <p role="status" className="text-sm text-amber-800">
      {error} <button type="button" className="ml-2 underline" onClick={() => setRefreshVersion(version => version + 1)} disabled={isFetching}>Retry report</button>{" "} {overview?.score ? "Showing the last loaded sitewide results." : "The sitewide score and inventory will appear when report access resumes."}
    </p> : null;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  const startTime = Date.parse(state?.startedAt ?? initialNotice?.startedAt?.toString() ?? initialStartedAt ?? "");
  const elapsedSeconds = now !== null && Number.isFinite(startTime) ? Math.max(0, Math.floor((now - startTime) / 1000)) : 0;
  const finishedPages = (counts?.completed ?? 0) + (counts?.partial ?? 0) + (counts?.blockedFailed ?? 0);
  const scannedPages = counts ? counts.completed + counts.partial : null;
  const pageLimit = requested.maxPages;
  const queuedPages = Math.min(counts?.queued ?? 0, Math.max(0, requested.maxPages - finishedPages - (counts?.active ?? 0)));
  // Keep progress relative to the requested limit from the first render.
  // Discovery changes the queue, not the denominator; final outcomes may cover fewer pages.
  // Never imply completion while the crawl is active.
  const pageProgress = pageLimit > 0 ? Math.min(99, finishedPages / pageLimit * 100) : 0;
  const completed = state?.status === "completed" && !running;
  const crawlLimited = isRetainedCrawlLimitation(state?.status, state?.stopReason);
  const sitemapLimited = ["sitemap_discovery_limited", "sitemap_document_limit"].includes(state?.stopReason ?? "") ||
    (state?.discoveryDiagnostics?.some(diagnostic => diagnostic.stage === "sitemap") ?? false);
  const retainedAssessment = crawlLimited && Boolean(overview?.score);
  const reportActionsAvailable = completed || retainedAssessment;
  const finalizing = valuesUpdating && Boolean(overview?.finalizationStartedAt);
  const finalizationDelayed = finalizing && fullSiteFinalizationDelayed(overview?.finalizationStartedAt, now);
  const stoppingWorkers = state?.status === "cancelled" && running;
  const progressLabel = stoppingWorkers ? "Stopping" : finalizationDelayed ? "Finalization delayed" : finalizing ? "Finalizing results" : "In progress";
  const failedPages = data?.pageChoices.filter(page => ["partial", "failed", "blocked"].includes(page.status)) ?? preview?.failedPages ?? [];
  const coverage = data?.coverage ?? preview?.coverage;
  const reportTiming = data?.timing ?? preview?.timing;
  const outcomeText = counts ? `${counts.completed} succeeded · ${counts.partial} partial · ${counts.blockedFailed} failed or blocked` : "";
  const timingEnd = state?.completedAt ? Date.parse(state.completedAt) : now;
  const shortPage = (url: string) => url.length > 30 ? `${url.slice(0, 29)}…` : url;
  const evidenceSymbol = (label: string) => ({ "Non-essential": "△", Essential: "◇", Review: "♢", Contextual: "ⓘ" }[label] ?? "ⓘ");
  const evidenceStyle = (label: string) => ({ "Non-essential": "text-rose-500", Essential: "text-blue-500", Review: "text-amber-500", Contextual: "text-sky-500" }[label] ?? "text-zinc-500");
  const activeFilters = Object.entries(filters).filter(
    ([key, value]) => value && !["kind", "sort", "pageSort"].includes(key),
  );
  const pageName = (id: string) =>
    data?.pageChoices.find((p) => p.id === id)?.url ??
    (data?.evidence?.pageId === id ? data.evidence.page?.url : undefined) ??
    id;
  const selectedResource =
    data?.selectedResource ??
    data?.resources.rows.find((r) => r.key === resource) ??
    [
      ...(data?.discovery.beyond ?? []),
      ...(data?.discovery.widespread ?? []),
    ].find((r) => r.key === resource);
  const captureLimitations = failedPages.length ? <details className="mt-3 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-medium text-amber-950">{failedPages.length} pages with capture limitations — view reasons</summary>
          <p className="mt-2 text-xs text-slate-600">These are page capture outcomes. A page can return an HTTP error even when some content renders.</p>
          <ul className="mt-2 max-h-60 space-y-2 overflow-auto" aria-label="Page capture limitations">
            {failedPages.slice(0, 50).map(page => <li key={page.id} className="flex flex-wrap justify-between gap-1 border-t border-amber-100 pt-2">
              <span className="min-w-0 break-all text-xs text-slate-700">{page.url}</span>
              <strong className="text-xs font-medium text-amber-950">{describeFullSitePageFailure(page)}</strong>
            </li>)}
          </ul>
          {failedPages.length > 50 ? <p className="mt-2 text-xs text-slate-600">Showing the first 50 of {failedPages.length} affected pages.</p> : null}
        </details> : null;
  const scanDuration = duration(Number.isFinite(startTime) && timingEnd !== null ? Math.max(0, timingEnd - startTime) : null);
  const timing = <ReportCoverageTiming
    scanId={scanId}
    duration={scanDuration}
    showDurationInSummary={initialPending}
    groups={[{ title: "Coverage", rows: [["Pages discovered", coverage?.discovered ?? "Loading…"],
                  ["Robots-allowed", coverage ? coverage.unknown === coverage.discovered - coverage.outOfScope && coverage.unknown > 0 ? "Not verified" : coverage.allowed : "Loading…"],
                  ["Robots-blocked", coverage ? coverage.unknown === coverage.discovered - coverage.outOfScope && coverage.unknown > 0 ? "Not verified" : coverage.blocked : "Loading…"],
                  ...(coverage?.unknown ? [["Robots not verified", coverage.unknown]] : []),
                  ...(coverage?.outOfScope ? [["Outside crawl scope", coverage.outOfScope]] : []),
                  ["Page limit", requested.maxPages],
                  ...(sitemapLimited ? [["Sitemap discovery", "Limited — using discovered page links"]] : []),
                  ["Pages with capture limitations", data || preview ? failedPages.length : "Loading…"],
                  ["Excluded links", counts?.excluded ?? 0],
                  ["Stop reason", state?.stopReason === "max_pages" ? "Page limit reached" : state?.stopReason?.replaceAll("_", " ") ?? (running ? "In progress" : "Not stopped")],
                  ["Worker limit", state?.effective.concurrency ?? requested.concurrency],
                  ["Peak workers", state?.peakWorkers ?? "Unavailable"],
                  ["Start interval", `${formatReportSeconds((state?.effective.waitSeconds ?? requested.waitSeconds) * 1_000)}`],
                ] },
                { title: "Timing", rows: [
                  ...(state?.homepageDurationMs != null ? [["Starting-page audit", duration(state.homepageDurationMs)]] : []),
                  ["Resource crawl", duration(reportTiming?.crawlStartedAt && timingEnd !== null
                    ? Math.max(0, timingEnd - Date.parse(reportTiming.crawlStartedAt)) : null)],
                  ["Median page", duration(s?.timing.medianPageMs)],
                  ["Slowest page", duration(s?.timing.slowestPageMs)],
                  ["Page samples", s?.timing.sampleCount ?? 0],
                ] },
              ]}
    started={timestamp(state?.startedAt)} completed={timestamp(state?.completedAt)}
    pagesCsvHref={`/api/scans/${encodeURIComponent(scanId)}/full-site/coverage.csv`}
  />;
  const reportStatus = running ? progressLabel : !state ? "Loading report…" : retainedAssessment ? "Starting page completed · Crawl limited" : crawlLimited ? "Crawl limited" : state?.status === "cancelled" ? "Cancelled" : state?.status === "stopped" ? "Unsuccessful" : state?.status === "completed" ? "Completed" : state?.status.replaceAll("_", " ") ?? "Loading";
  const collectionSurfaces = data?.collectionSurfaces ?? partialSupporting?.collectionSurfaces;
  const crawlFormCount = collectionSurfaces?.rows.length ??
    (preview ? preview.forms.count + (overview?.score?.additionalAcceptForms ?? 0) : undefined);
  const formCount = crawlFormCount == null ? undefined : crawlFormCount + afterAcceptForms.length;
  const formsLimited = collectionSurfaces
    ? Boolean(collectionSurfaces.limitedPages || collectionSurfaces.pagesWithoutInventory)
    : preview?.forms.limited ?? true;
  const siteAfterAcceptLimited = afterAcceptFormsLimited || collectionSurfaces?.afterAcceptLimited || overview?.score?.additionalAcceptFormsLimited;
  const preliminary = initialPending && valuesUpdating && !overview?.score && !scannedPages && preliminarySiteInventoryMetrics(preConsentPreview);
  const inventorySummary = <FullSiteChoiceSummary focus={reviewFocus} inventory={inventoryOverview} preliminary={preliminary || undefined} coverage={overview?.score?.choiceCoverage}
    rejectJourneys={rejectJourneys} withdrawal={overview?.score?.withdrawalAfterAccept} laterRejectReturns={overview?.score?.laterRejectReturns}
    laterWithdrawalReturns={overview?.score?.laterWithdrawalReturns}
    activity={overview?.score?.choiceActivity} rejectCoverage={overview?.score?.rejectCoverage} openPage={openPage} forms={formCount}
    formsLimited={formsLimited || siteAfterAcceptLimited || Boolean(overview?.score?.choiceCoverage && overview.score.additionalAcceptForms == null)}
    optOut={homepageOptOut && { ...homepageOptOut, evidence: undefined, caption: homepageOptOut.count == null ? undefined : "Starting page" }} />;
  const homePriorities = homepageFindings.map(finding => ({ ...finding, pages: homepageUrl ? [{ id: scanId, url: homepageUrl, homepage: true }] : [] }));
  const cachedPriorities = overview?.score?.priorityReview;
  const priorityFindings = mergeHomepagePriorityFindings(cachedPriorities, homePriorities).map(finding => {
    if (finding.id !== withdrawalFindingId || !overview?.score?.withdrawalAfterAccept) return finding;
    const detail = withdrawalFinding(overview.score.withdrawalAfterAccept.pages, finding.rank);
    return detail ? { ...finding, summary: detail.summary, evidence: detail.evidence } : finding;
  });
  const reviewScore = overview?.score ? { ...overview.score, priorityReview: priorityFindings } : overview?.score;
  const comparableScoredPages = reviewScore && reviewScore.scoredPages > 1 &&
    reviewScore.value != null && reviewScore.californiaSiteScore?.score != null ? reviewScore.scoredPages : undefined;
  return (
    <FullSiteRegionContext.Provider value={localScanOrigin ?? ((state?.region ?? initialNotice?.region) === "Local" ? LOCAL_SCAN_ORIGIN : undefined)}>
    <FullSiteScanDurationContext.Provider value={scanDuration}>
    <FullSiteTimingContext.Provider value={timing}>
    <ServicesSnapshotContext.Provider value={{ overview: inventoryOverview, navigate: () => { requestDetails("site-resource-inventory"); setInventoryView("services"); setFilters(initialFilters); setOffset(0); (document.getElementById("site-resource-table") ?? document.getElementById("site-resource-inventory"))?.scrollIntoView({ behavior: "smooth", block: "start" }); } }}>
    <div
      className="mx-auto max-w-[1500px] px-4 py-4 text-zinc-900 sm:px-6"
      data-full-site-report
      onClickCapture={event => {
        const link = (event.target as HTMLElement).closest?.("a[href^='#']");
        const id = link?.getAttribute("href")?.slice(1);
        if (id && !["report-overview", "report-top-issues", "page-event-timeline"].includes(id)) requestDetails(id);
      }}
    >
      <header className="pb-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex w-full flex-wrap items-start justify-end gap-2 lg:w-auto lg:flex-1">
            {valuesUpdating ? <button type="button" className={button} onClick={() => void stopCrawl()} disabled={stopping}
              title="Stops additional page visits and keeps captured evidence. An initial page audit or active page visit may finish.">
              {stopping ? "Stopping…" : "Stop site crawl"}
            </button> : null}


          </div>
        </div>
        {state?.status === "cancelled" ? <p role="status" className="mt-3 text-sm text-slate-600">
          Site crawl cancelled. Captured evidence is preserved.{running ? " Active page visits are finishing; no additional visits will start." : ""}
        </p> : null}

        {captureLimitations}
        {stopError ? <p role="alert" className="mt-3 text-sm text-rose-700">{stopError}</p> : null}
        {state?.status === "stopped" ? <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200/70 bg-amber-50/50 px-4 py-3">
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-zinc-900">{retainedAssessment ? "Starting page completed · Additional crawling unavailable" : crawlLimited ? "Additional crawling unavailable" : "Full-site scan couldn’t finish"}</p>
            <p className="mt-1 max-w-2xl text-zinc-600">{state.stopReason === "dispatch_queue_unavailable" ? "Full site scan was unsuccessful. Partial results of the scan are shown below. Try to scan the site again. Contact support@certscore.ai if you encounter more issues." : scanFailureExplanation(state.stopReason).detail}</p>
          </div>
        </div> : null}
        <div className="mt-1 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-x-4 lg:gap-x-6 sm:[&>div:first-child]:contents sm:[&>div:first-child>header]:contents sm:[&>div:first-child>header>div:last-child]:col-span-full">
          <div>
            <FullSiteReviewFocusContext.Provider value={reviewFocus && <RegulatoryReviewFocus
              focus={reviewFocus}
              scoredPages={comparableScoredPages}
              scores={{ gdpr_eprivacy: reviewScore?.value, ccpa_cpra: reviewScore?.californiaSiteScore?.score ?? (scannedPages === 1 ? californiaScore?.score : null) }}
            />}>
              {completed && tab !== "resources" ? identity : identityWithoutSharing ?? identity}
            </FullSiteReviewFocusContext.Provider>
          </div>
          {reportActionsAvailable ? <div className="mt-3 flex justify-end sm:col-start-2 sm:row-start-1 sm:mt-0 sm:w-full sm:max-w-xl sm:justify-self-end">{scanNext}</div> : null}
        </div>
        {state &&
        (state.effective.concurrency !== requested.concurrency ||
          state.effective.waitSeconds !== requested.waitSeconds) ? (
          <p className="text-sm text-sky-800">
            Effective shared restrictions: at most {state.effective.concurrency}{" "}
            active page workers; at least {formatReportSeconds(state.effective.waitSeconds * 1_000)} between
            starts. Backoff and starting-page audits may pause dispatch.
          </p>
        ) : null}

        {running ? (
          <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/60 p-4" data-full-site-progress>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2 rounded-full bg-sky-100 px-3 py-1 font-medium text-sky-900">
                <ScanProgressSpinner className="h-4 w-4" /> {progressLabel}
              </span>
              <span className="tabular-nums text-slate-600">{elapsedSeconds}s elapsed</span>
            </div>
            <div role="progressbar" aria-label="Full site scan page progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pageProgress} aria-valuetext={pageLimit ? `${finishedPages} of ${pageLimit} pages processed; ${outcomeText}` : "Discovering pages"} className="h-2 overflow-hidden rounded-full bg-sky-100">
              <div className="h-full rounded-full bg-sky-600 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${pageProgress}%` }} />
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-sky-900" aria-live="polite">
              <span className="font-medium tabular-nums">{pageLimit ? `${finishedPages} / ${pageLimit} pages processed` : "Discovering pages"}</span>
              <span>{counts ? `${counts.active} active · ${queuedPages} queued · ` : ""}up to {requested.maxPages} pages</span>
            </div>
            <p className="mt-1 text-xs text-slate-600">{outcomeText || "Waiting for page outcomes"}</p>
            <p role={finalizationDelayed ? "status" : undefined} className="mt-1 text-xs text-slate-500">
              {stoppingWorkers ? "Waiting for active page visits to finish within their existing time limits."
                : finalizationDelayed ? "Page visits have finished, but finalization is taking longer than expected. You can stop this crawl and keep the captured evidence."
                : finalizing ? "Page visits have finished. Finalizing the retained results."
                : "Results update as pages finish. The scan may finish with fewer pages than the limit."}
            </p>
          </div>
        ) : null}
        {(data || partialSupporting || tab === "homepage") && reportReadStatus}
      </header>
      {tab !== "homepage" ? (
        <>
          {tab === "resources" ? <>
          <FullSiteExecutiveSummary scopePages={data?.pageChoices ?? preview?.completedPages} reportIdentity={homepageUrl ? {scanId, documentUrl: homepageUrl, sourceHash: californiaAssessment?.sourceHash} : undefined} reviewFocus={reviewFocus} californiaScore={californiaScore} inventorySummary={inventorySummary} actions={reportActionsAvailable ? executiveActions : null} statusLabel={reportStatus} score={reviewScore} pending={!overview || valuesUpdating} loadingSavedResult={!initialPending && !overview && !["waiting_homepage", "running"].includes(initialNotice?.status ?? "")} scannedPages={scannedPages} snapshot={executiveSnapshot} homepageVerdict={homepageVerdict} homepageHighlightLinks={homepageHighlightLinks} homepageHighlightExpansion={homepageHighlightExpansion} />
          {!(initialPending && !overview?.score) ? <SitePriorityReview carousel reportIdentity={homepageUrl ? {scanId, documentUrl: homepageUrl, sourceHash: californiaAssessment?.sourceHash} : undefined} californiaAssessment={californiaAssessment} reviewFocus={reviewFocus} scannedPages={scannedPages} findings={priorityFindings} pending={!overview || valuesUpdating} sitewideAvailable={Boolean(overview?.score)} /> : null}
          {homepageTimeline && <section className="my-3 bg-white" aria-label="Starting page timeline">
            <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-600">
              <p>Starting page · {homepageUrl}</p>
              {journeyInventory && <a className="font-medium text-sky-800 hover:underline" href="#site-resource-inventory">Full-site Services &amp; Resources ↓</a>}
            </div>
            {homepageTimeline}
          </section>}
          </> : null}
          {tab === "resources" && journeyInventory?.evidence ? <section id="site-resource-inventory" className="my-5 min-w-0 rounded-xl border border-zinc-200 bg-white p-4 lg:p-5">
            <h2 className="mb-3 text-xl font-semibold tracking-tight text-zinc-950">Full-site Services &amp; Resources</h2>
            {journeyInventory.evidence}
          </section> : !data && !partialSupporting ? <section id="site-resource-inventory" className="my-5 rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="text-xl font-semibold">Supporting details</h2>
            <div className="mt-3">
              {reportReadStatus ?? <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
                <ScanUpdatingIndicator active decorative />
                {running && !loadDetails ? "Supporting details will load when the scan finishes." : "Loading services, resources & evidence…"}
              </p>}
            </div>
          </section> : <section id="site-resource-inventory" className="my-5 min-w-0 rounded-xl border border-zinc-200 bg-white p-4 lg:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div>{tab !== "pages" ? <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">Pre-consent supporting evidence</p> : null}<h2 className="text-xl font-semibold tracking-tight text-zinc-950">{tab === "pages" ? "Page observations and coverage" : "Full-site Services & Resources"}</h2></div>{tab !== "pages" ? <div className="flex shrink-0 gap-1" role="group" aria-label="Inventory view">{(["services", "resources"] as const).map(view => <button key={view} type="button" aria-pressed={inventoryView === view} className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${inventoryView === view ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`} onClick={() => { setInventoryView(view); setOffset(0); }}>{view}</button>)}</div> : null}</div>

            <div className="my-2 flex items-start justify-between gap-3 text-xs text-slate-500">
              {tab === "pages" || inventoryView !== "services" ? <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 py-1.5 leading-5"><span className="shrink-0"><ScanLiveValue key={inventoryView} active={valuesUpdating} value={data ? `${tab === "pages" ? data.pages.total : data.resources.total} ${tab === "pages" ? "pages" : "resources"}` : "Loading inventory…"} /></span>{tab === "pages" ? <span className="text-slate-500">· Starting page audit and additional-page capture outcomes.</span> : null}</div> : null}
              {data && tab === "resources" ? <details key={`${scanId}-${inventoryView}`} className="min-w-0 flex-1"><summary className="w-fit cursor-pointer rounded px-1 py-1.5 text-xs font-medium leading-5 text-zinc-600 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">Resource breakdowns</summary><div className="mt-2 overflow-hidden rounded-lg border border-zinc-200 [&>section]:my-0 [&>section]:border-0"><SitewideInventorySummary mix={data.inventoryMix} updating={valuesUpdating} /></div></details> : null}
              <div className={tab === "pages" ? "hidden" : "ml-auto flex shrink-0 items-center gap-2"}><button type="button" onClick={() => setCollapseVersion(value => value + 1)} className="h-8 rounded px-2 text-xs text-sky-700 hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">Collapse all</button>{data ? <CopyJsonButton className="inline-flex h-8 w-8 items-center justify-center rounded border border-zinc-200 text-sky-700" label="Copy entire inventory table with all service and resource details as JSON" payload={JSON.stringify({ services: data.services, pages: data.pageChoices }, null, 2)} /> : null}</div>
            </div>
            {activeFilters.length ? <button className="mb-2 text-xs text-sky-800 underline" onClick={() => { setFilters(initialFilters); setOffset(0); }}>Show all resources</button> : null}
            <div className="group/scroll">
            <div id="site-resource-table" ref={inventoryRowLimit.ref} style={inventoryRowLimit.style} className="max-h-[376px] overflow-auto rounded-lg border border-zinc-200" tabIndex={0} aria-busy={isFetching} aria-label={tab === "pages" ? "Scrollable page observations" : `Scrollable ${inventoryView}`}
              onScroll={event => {
                const el = event.currentTarget;
                const table = tab === "pages" ? data?.pages : data?.resources;
                if ((tab === "pages" || inventoryView === "resources") && table && el.scrollTop + el.clientHeight >= el.scrollHeight - 40 && table.rows.length < table.total && table.offset === offset) setOffset(offset + table.limit);
              }}>

              {tab !== "pages" && inventoryView === "services" && data ? <FullSiteServices key={collapseVersion} scenario="pre_consent" services={data.services} pageName={pageName} pageChoices={data.pageChoices} homepageGraph={homepageGraph} /> : null}
              {tab !== "pages" && inventoryView === "services" && !data && partialSupporting ? <div role="status" className="p-4 text-sm text-slate-700">
                <p className="mb-2 text-xs text-slate-500">Identified services · Verifying resource relationships</p>
                <ul className="divide-y divide-zinc-100">{partialSupporting.services.map(service => <li key={service.key} className="flex justify-between gap-3 py-2"><span>{service.name}</span><span className="tabular-nums text-slate-500">{service.resourceCount} resources</span></li>)}</ul>
                {!partialSupporting.services.length ? <p>No named services were identified in the retained inventory.</p> : null}
              </div> : null}
              <div hidden={tab !== "pages" && inventoryView !== "resources"}>
              <InventoryResourceProvider projection={homepageGraph}><table className="w-full min-w-[1000px] text-left text-xs">
                <caption className="sr-only">
                  {tab === "pages" ? "Page observations" : "Resource evidence"};
                  {data?.score?.choiceCoverage ? "Page-level inventory and privacy observations." : "Additional pages receive inventory classification."}
                </caption>
                {tab === "pages" ? (
                  <>
                    <thead className="sticky top-0 z-10 h-10 bg-zinc-50 text-[10px] uppercase tracking-wider text-zinc-500">
                      <tr>
                        {[
                          "Page",
                          "Status",
                          "Services / cookies",
                          "Request / frame observations",
                          "Additional services",
                          "Duration",
                        ].map((h) => (
                          <th
                            className="whitespace-nowrap border-b p-3"
                            key={h}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data?.pages.rows.map((page) => (
                        <tr key={page.id} className="h-14 border-b border-zinc-100">
                          <td className="max-w-[260px] py-2 pr-3">
                            <button
                              className="block w-full truncate text-left text-sky-800 hover:underline"
                              onClick={() => openPage(page.id)}
                            >
                              {page.url}
                            </button>
                            {page.finalUrl && page.finalUrl !== page.url ? (
                              <p className="truncate text-xs text-zinc-500">
                                Final: {page.finalUrl}
                              </p>
                            ) : null}
                            <p className="text-xs text-zinc-500">
                              {page.limitations.map(value => value.replaceAll("_", " ")).join(", ")}
                            </p>
                          </td>
                          <td className="p-3">{page.status}{page.httpStatus !== null ? ` · HTTP ${page.httpStatus}` : ""}</td>
                          <td className="p-3">
                            {["completed", "partial"].includes(page.status)
                              ? `${page.services} / ${page.cookies}`
                              : "Unavailable"}
                          </td>
                          <td className="p-3">
                            {page.requestEvents ?? "—"} /{" "}
                            {page.embedInstances ?? "—"}
                          </td>
                          <td className="p-3">
                            {page.additionalServices ?? "—"}
                          </td>
                          <td className="p-3">{duration(page.durationMs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                ) : (
                  <>
                    <thead className="sticky top-0 z-10 h-10 bg-zinc-50 text-[10px] uppercase tracking-wider text-zinc-500">
                      <tr>
                        {[
                          "Observations", "Type", "Name", "Priority", "Purpose", "Policy disclosure", "Location", "First seen", "Domain", "Site relationship", "Page", "JSON",
                        ].map((h) => (
                          <th className={`h-10 whitespace-nowrap border-b ${!h ? "w-10 px-1" : h === "Count" ? "w-14 px-2 text-center" : "px-3"} ${h === "JSON" ? "sticky right-0 bg-zinc-50" : ""}`} key={h} aria-sort={sortKeys[h] && filters.sort.replace(/_desc$/, "") === sortKeys[h] ? filters.sort.endsWith("_desc") ? "descending" : "ascending" : undefined}>
                            <div className={`flex items-center gap-1 ${h === "Observations" ? "justify-center" : ""}`}>{sortKeys[h] ? <button className="flex items-center gap-1 rounded uppercase tracking-wider hover:text-sky-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500" onClick={() => { setFilters(current => ({ ...current, sort: current.sort === sortKeys[h] ? `${sortKeys[h]}_desc` : sortKeys[h]! })); setOffset(0); }}>{h}<span aria-hidden="true">{filters.sort === sortKeys[h] ? "↑" : filters.sort === `${sortKeys[h]}_desc` ? "↓" : "↕"}</span></button> : h === "JSON" || !h ? <span className="sr-only">{h === "JSON" ? "JSON evidence" : "Expand relationships"}</span> : h}{h === "Priority" ? <InventoryPriorityHelp/> : null}</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data?.resources.total === 0 ? <tr><td colSpan={12} className="px-4 py-6 text-center text-slate-500">No resources match these filters. Clear filters to see the full inventory.</td></tr> : null}
                      {data?.resources.rows.map((row) => (
                        <CrawlResourceScope key={row.key} source={data.pageChoices.find(page => page.id === row.pageIds[0])?.graphSource} homepage={data.pageChoices.find(page => page.id === row.pageIds[0])?.source === "homepage"}>
                        <ServiceResourceRows row={{ ...row, name: row.occurrence.label, kind: row.occurrence.kind }} resourceContext={row} pageName={pageName} scenario="pre_consent" collapseVersion={collapseVersion}/>

                        </CrawlResourceScope>
                      ))}
                    </tbody>
                  </>
                )}
              </table></InventoryResourceProvider></div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3">{tab !== "pages" ? <TableScrollHint scrollRef={inventoryRowLimit.ref} noun={inventoryView} /> : null}
            {<p className={tab === "pages" ? "mt-2 text-xs text-zinc-500" : "mt-0.5 text-[11px] leading-4 text-zinc-500"}>{!data ? partialSupporting ? "Verifying resource relationships…" : "Loading inventory…" : isFetching ? "Updating inventory…" : tab !== "pages" && inventoryView === "services"
                ? `${data.networkOverview.identifiedServices} services`
                : `${tab === "pages" ? data.pages.total : data.resources.total} rows${tab === "pages" && data.pages.total > 6 ? " · Up to 6 visible. Scroll for more." : ""}`}</p>}
            </div>
            </div>
          </section>}
          {tab === "resources" && (collectionSurfaces || formCount) ? <CollectionSurfacesTable
            rows={[...(collectionSurfaces?.rows ?? []), ...afterAcceptForms]}
            loading={!collectionSurfaces} scanning={valuesUpdating}
            pagesWithoutInventory={collectionSurfaces?.pagesWithoutInventory} limitedPages={collectionSurfaces?.limitedPages}
            afterAcceptLimited={siteAfterAcceptLimited} showWhenEmpty={collectionSurfaces?.afterAcceptLimited}
          /> : null}
          {tab === "resources" && collectionSurfaces ? formDestinationEvidence : null}
          {tab === "resources" ? <SitewideEvidenceContext.Provider value={overview?.score?.evidencePages ? { pages: overview.score.evidencePages, limitedPages: overview.score.limitedPages } : null}><SiteIntegritySiteContext.Provider value={overview?.score?.siteIntegrity ?? null}>{evidenceDirectory}</SiteIntegritySiteContext.Provider></SitewideEvidenceContext.Provider> : null}
          {detailPage ? (
            <section
              ref={detailRef}
              tabIndex={-1}
              className="mt-6 border-y-2 border-sky-200 bg-white py-5"
              aria-label="Page-specific inventory evidence"
            >
              <div className="flex justify-between gap-4">
                <div>
                  <h3 className="font-semibold">
                    {selectedResource?.occurrence.label ??
                      "Page inventory and evidence"}
                  </h3>
                  <p className="break-all text-sm text-zinc-600">
                    {pageName(detailPage)}
                  </p>
                </div>
                <button
                  className={button}
                  onClick={() => {
                    setDetailPage("");
                    setResource("");
                  }}
                >
                  Close
                </button>
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                {FULL_SITE_CONDITION} Page-relative timing; interior-page
                assessments: Not assessed.
              </p>
              {selectedResource ? (
                <div className="my-3 flex flex-wrap gap-2">
                  {selectedResource.pageIds.map((id) => (
                    <button
                      className={`${button} max-w-sm truncate`}
                      key={id}
                      onClick={() => {
                        setDetailPage(id);
                        setDetailOffset(0);
                      }}
                    >
                      {pageName(id)}
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="my-3 flex gap-3">
                <button
                  className="text-sm text-sky-800 underline"
                  onClick={() => filter({ page: detailPage })}
                >
                  Resources observed on this page
                </button>
                <a
                  className="text-sm text-sky-800 underline"
                  href={`/api/scans/${scanId}/full-site?detailPage=${detailPage}&resource=${encodeURIComponent(resource)}`}
                >
                  Evidence JSON
                </a>
              </div>
              {data?.evidence?.pageId === detailPage ? (
                <p className="my-2 break-all text-xs text-zinc-600">
                  Status: {data.evidence.page?.status} · Requested:{" "}
                  {data.evidence.page?.url} · Final:{" "}
                  {data.evidence.page?.finalUrl ?? "Unavailable"} ·{" "}
                  {data.evidence.page?.selectionReason} · Sources:{" "}
                  {data.evidence.page?.discoverySources?.join(", ")}
                </p>
              ) : null}
              <p className="my-2 text-xs text-zinc-600">
                {data?.evidence?.pageId === detailPage
                  ? data.evidence.page?.limitations.join(", ")
                  : error ?? "Loading page evidence…"}
              </p>
              {data?.evidence?.pageId === detailPage ? (
                <details className="my-3 text-xs">
                  <summary>Verified source and attempt provenance</summary>
                  <pre className="overflow-auto whitespace-pre-wrap break-all">
                    {JSON.stringify(
                      {
                        source: data.evidence.page?.evidence,
                        attempts: data.evidence.attempts,
                      },
                      null,
                      2,
                    )}
                  </pre>
                </details>
              ) : null}
              {data?.selectedResourceDetails?.key === resource && data.selectedResourceDetails.pageId === detailPage ? <FullSiteResourceContext context={data.selectedResourceDetails.context} destinations={data.selectedResourceDetails.destinations} /> : null}
              <ul className="divide-y divide-zinc-100">
                {(data?.evidence?.pageId === detailPage
                  ? data.evidence.rows
                  : []
                )?.map((row) => (
                  <li key={`${row.kind}:${row.id}`} className="py-3">
                    <div className="flex flex-wrap justify-between gap-3">
                      <strong className="break-all text-sm">{row.label}</strong>
                      <span className="text-xs">
                        {row.kind} · {duration(row.firstSeenMs)} from page start
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500">
                      {row.vendor ?? "Unknown vendor"} · {row.purpose} ·{" "}
                      {row.relationship} · confidence {row.confidence}
                    </p>
                    <InventoryResourceProvider key={`${detailPage}:${row.id}`} projection={data?.evidence?.page?.source === "homepage" ? homepageGraph : undefined} source={data?.pageChoices.find(page => page.id === detailPage)?.graphSource}>
                      <InventoryResourceMobile identity={{ nodeRefs: row.graphNodeRefs ?? row.evidenceRefs, cookieRefs: row.kind === "cookie" ? row.evidenceRefs : [], requests: [] }} facts={{ name: row.label, type: row.kind, purpose: row.purpose, evidencePage: pageName(detailPage), firstSeenMs: row.firstSeenMs, domains: row.domain ? [row.domain] : [], relationship: row.relationship }} />
                    </InventoryResourceProvider>
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer">
                        Retained evidence {row.id}
                      </summary>
                      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-zinc-50 p-3">
                        {JSON.stringify(
                          {
                            identity: row.identity,
                            evidenceRefs: row.evidenceRefs,
                            ...row.details,
                          },
                          null,
                          2,
                        )}
                      </pre>
                    </details>
                    {row.serviceId ? (
                      <button
                        className="mt-1 text-xs text-sky-800 underline"
                        onClick={() =>
                          openResource(`service:${row.serviceId}`, detailPage)
                        }
                      >
                        Service evidence on this page
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex gap-3">
                <button
                  className={button}
                  disabled={!detailOffset}
                  onClick={() =>
                    setDetailOffset(Math.max(0, detailOffset - 50))
                  }
                >
                  Previous evidence
                </button>
                <span className="self-center text-xs">
                  {data?.evidence?.pageId === detailPage ? `${data.evidence.total} retained rows` : "Evidence pending"}
                </span>
                <button
                  className={button}
                  disabled={detailOffset + 50 >= (data?.evidence?.total ?? 0)}
                  onClick={() => setDetailOffset(detailOffset + 50)}
                >
                  Next evidence
                </button>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
    </ServicesSnapshotContext.Provider>
    </FullSiteTimingContext.Provider>
    </FullSiteScanDurationContext.Provider>
    </FullSiteRegionContext.Provider>
  );
}
