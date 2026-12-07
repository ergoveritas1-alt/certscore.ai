import { loadFullSiteRejectAssessment } from "./full-site-reject-evidence";
import { summarizeSiteIntegrityLinks } from "../../lib/scans/site-integrity-report";
import { projectSiteExecutiveRuntimeCards } from "../../lib/scans/executive-runtime-cards";
import { buildNetworkInventoryOverview } from "../../lib/scans/network-inventory-overview";
import { reconcileStorageInventory } from "../../lib/scans/storage-inventory-reconciliation";
import { fullSiteFinalizationStartedAt } from "../../lib/scans/full-site-finalization";
import { serviceEvidencePageIds } from "../../lib/scans/service-evidence-pages";
import { serviceIntegrationGroup, serviceIntegrationPurposes, groupedOrigin } from "../../lib/scans/service-integration-group";
import { summarizeDiscoveredCoverage } from "../../lib/scans/full-site-coverage";
import "server-only";
import { inventoryPurposeGroups } from "../../lib/scans/inventory-purpose-presentation";
import { matchesInventoryPurpose } from "../../lib/scans/inventory-search";
import { identifyCrawlService, describeCrawlService } from "../../lib/scans/full-site-resource-context";
import { loadFullSiteReviewedPolicies } from "./full-site-reviewed-policies";
import { loadFullSiteRelationshipCounts } from "./full-site-relationship-counts";
import { loadAdditionalAcceptFormRows, loadFullSiteScore } from "./full-site-score";
import { summarizeAdditionalPageNoticeCoverage, type AdditionalPageNoticeCoverage } from "./full-site-california-notice-coverage";
import { fullSiteReportSourceKey, isDefaultFullSiteReport, readFullSiteReportCache, writeFullSiteReportCache } from "./full-site-report-cache";
import type { CollectionSurfaceTableRow } from "../../components/scans/collection-surfaces-table";
import { withFormDestinationEvidence } from "../../lib/scans/form-destination-evidence";
import { unscannedCrawlPageLimitation } from "../../lib/scans/full-site-crawl-limitation";
import { classifyCrawlInventoryResource } from "../../lib/scans/full-site-inventory-classification";
import {
  aggregateFullSite,
  crawlDiscoveryDiagnosticsSchema,
  robotsRestrictionMessage,
  type RobotsPolicy,
  crawlDisplayUrl,
  crawlObservationSchema,
  type CrawlPage,
  type CrawlState,
  type CrawlOccurrence,
} from "@website-signal-risk-scanner/shared";
import {
  loadFullSiteCrawl,
  loadFullSitePages,
  query,
  type FullSiteCrawlRow,
} from "@website-signal-risk-scanner/db";

export type FullSiteReportOverview = {
  summary: Omit<ReturnType<typeof aggregateFullSite>, "resources"> & { resources: undefined };
  score: Awaited<ReturnType<typeof loadFullSiteScore>>;
  additionalPageNoticeCoverage?: AdditionalPageNoticeCoverage;
  finalizationStartedAt: ReturnType<typeof fullSiteFinalizationStartedAt>;
};

export type FullSiteReportSupporting = {
  collectionSurfaces: { pagesWithoutInventory: number; limitedPages: number; rows: CollectionSurfaceTableRow[]; afterAcceptLimited?: boolean };
  services: Array<{ key: string; name: string; resourceCount: number }>;
};
type ReportOptions = { crawl?: FullSiteCrawlRow | null; onOverview?: (overview: FullSiteReportOverview) => void; onSupporting?: (supporting: FullSiteReportSupporting) => void; onIncompleteDetails?: () => void };
const pendingReports = new Map<string, { result: Promise<FullSiteReportResponse | null>; overview?: FullSiteReportOverview; supporting?: FullSiteReportSupporting; overviewListeners: Set<NonNullable<ReportOptions["onOverview"]>>; supportingListeners: Set<NonNullable<ReportOptions["onSupporting"]>> }>();

// Refresh cached withdrawal projections that lack the retained Accept inventory.
function hasCurrentWithdrawalEvidence(withdrawal: NonNullable<FullSiteReportOverview["score"]>["withdrawalAfterAccept"]) {
  return !withdrawal || withdrawal.pages.every(page => page.acceptRequestCount === null || Array.isArray(page.acceptRequests));
}

export async function loadFullSiteReport(
  scanId: string,
  params = new URLSearchParams(),
  exportAllPages = false,
  options: ReportOptions = {},
): Promise<FullSiteReportResponse | null> {
  const started = performance.now();
  if (!isDefaultFullSiteReport(params, exportAllPages)) return buildFullSiteReport(scanId, params, exportAllPages, options);
  let sourceKey: string | null = null;
  try {
    sourceKey = await fullSiteReportSourceKey(scanId);
    if (sourceKey) {
      const cached = await readFullSiteReportCache(scanId, sourceKey) as FullSiteReportResponse | null;
      if (cached?.summary?.state?.scanId === scanId && cached.summary.state.status === "completed" &&
          Array.isArray(cached.resources?.rows) && Array.isArray(cached.pages?.rows) &&
          hasCurrentWithdrawalEvidence(cached.score?.withdrawalAfterAccept)) {
        options.onOverview?.({ summary: cached.summary, score: cached.score,
          additionalPageNoticeCoverage: cached.additionalPageNoticeCoverage, finalizationStartedAt: cached.finalizationStartedAt });
        console.info("[full-site-report]", { scanId, cache: "hit", elapsedMs: Math.round(performance.now() - started) });
        return cached;
      }
    }
  } catch { console.warn("[full-site-report] cache unavailable", { scanId }); }
  if (!sourceKey) return buildFullSiteReport(scanId, params, exportAllPages, options);
  const pending = pendingReports.get(sourceKey);
  if (pending) {
    if (options.onOverview) {
      pending.overviewListeners.add(options.onOverview);
      if (pending.overview) options.onOverview(pending.overview);
    }
    if (options.onSupporting) {
      pending.supportingListeners.add(options.onSupporting);
      if (pending.supporting) options.onSupporting(pending.supporting);
    }
    return pending.result;
  }
  const entry: { result: Promise<FullSiteReportResponse | null>; overview?: FullSiteReportOverview; supporting?: FullSiteReportSupporting; overviewListeners: Set<NonNullable<ReportOptions["onOverview"]>>; supportingListeners: Set<NonNullable<ReportOptions["onSupporting"]>> } = {
    result: Promise.resolve(null), overviewListeners: new Set(options.onOverview ? [options.onOverview] : []), supportingListeners: new Set(options.onSupporting ? [options.onSupporting] : []),
  };
  const key = sourceKey;
  let complete = true;
  entry.result = (async () => {
    const result = await buildFullSiteReport(scanId, params, exportAllPages, { ...options,
      onIncompleteDetails: () => { complete = false; options.onIncompleteDetails?.(); },
      onOverview: overview => { entry.overview = overview; for (const listener of entry.overviewListeners) listener(overview); },
      onSupporting: supporting => { entry.supporting = supporting; for (const listener of entry.supportingListeners) listener(supporting); },
    });
    let saved = false;
    if (result?.score && complete) {
      try { saved = await writeFullSiteReportCache(scanId, key, result); }
      catch { console.warn("[full-site-report] cache write unavailable", { scanId }); }
    }
    console.info("[full-site-report]", { scanId, cache: "miss", saved, complete, elapsedMs: Math.round(performance.now() - started) });
    return result;
  })().finally(() => { if (pendingReports.get(key) === entry) pendingReports.delete(key); });
  if (pendingReports.size < 16) pendingReports.set(key, entry);
  return entry.result;
}

async function loadFullSiteReportInputs(scanId: string, retainedCrawl?: FullSiteCrawlRow | null, onIncompleteEvidence?: () => void) {
  const crawl = retainedCrawl === undefined ? await loadFullSiteCrawl(scanId) : retainedCrawl;
  if (!crawl || crawl.scan_id !== scanId) return null;
  const records = await loadFullSitePages(scanId);
  const pagesLoadedAt = performance.now();
  const state: CrawlState = {
    scanId,
    status: crawl.status as CrawlState["status"],
    requested: crawl.requested_json,
    effective: {
      concurrency: crawl.effective_concurrency,
      waitSeconds: crawl.effective_wait_seconds,
    },
    region: (crawl.policy_json as { localExecution?: boolean }).localExecution ? "Local" : crawl.region,
    configurationHash: crawl.configuration_hash ?? "",
    startedAt: new Date(crawl.started_at).toISOString(),
    completedAt: crawl.completed_at
      ? new Date(crawl.completed_at).toISOString()
      : null,
    homepageDurationMs: crawl.homepage_duration_ms,
    stopReason: crawl.stop_reason,
    discoveryDiagnostics: crawlDiscoveryDiagnosticsSchema.safeParse(
      (crawl.policy_json as { discoveryDiagnostics?: unknown }).discoveryDiagnostics,
    ).data ?? [],
    robotsRestriction:
      crawl.stop_reason === "robots_unavailable_or_blocked"
        ? "robots.txt could not be verified. Additional crawling was stopped."
        : crawl.stop_reason === "robots_delay_exceeds_crawl_budget"
          ? "robots.txt requires a crawl delay beyond this crawl’s budget. Additional crawling was stopped."
          : crawl.robots_json
            ? robotsRestrictionMessage(crawl.robots_json as RobotsPolicy)
            : null,
    discoveryExhausted: crawl.discovery_exhausted,
    discovered: records.length,
    peakWorkers: crawl.crawl_started_at ? crawl.peak_workers : null,
    pauseMs: null,
  };
  const pages: CrawlPage[] = records.map((row) => ({
    id: row.id,
    url: crawlDisplayUrl(row.target_url),
    finalUrl: row.final_url ? crawlDisplayUrl(row.final_url) : null,
    source: row.source.startsWith("sitemap:")
      ? `sitemap:${crawlDisplayUrl(row.source.slice(8))}`
      : row.source,
    selectionReason: row.selection_reason,
    discoveryCount: row.discovery_count,
    discoverySources: [row.source, ...row.discovery_sources].map((source) =>
      source.startsWith("sitemap:")
        ? `sitemap:${crawlDisplayUrl(source.slice(8))}`
        : source,
    ),
    status: unscannedCrawlPageLimitation(crawl, row)
      ? "excluded" : row.status as CrawlPage["status"],
    limitation: unscannedCrawlPageLimitation(crawl, row) ?? row.limitation,
    attemptCount: row.attempt_count,
    observation: row.compact_json
      ? crawlObservationSchema.parse(row.compact_json)
      : null,
  }));
  const aggregate = aggregateFullSite(state, pages);
  const score = await loadFullSiteScore(crawl, pages, { onIncompleteEvidence });
  const additionalPageNoticeCoverage = summarizeAdditionalPageNoticeCoverage(pages, scanId, state.configurationHash);
  return { crawl, records, pagesLoadedAt, state, pages, aggregate, score, additionalPageNoticeCoverage };
}

async function buildFullSiteReport(
  scanId: string,
  params = new URLSearchParams(),
  exportAllPages = false,
  options: ReportOptions = {},
) {
  const buildStarted = performance.now();
  const inputs = await loadFullSiteReportInputs(scanId, options.crawl, options.onIncompleteDetails);
  if (!inputs) return null;
  const { crawl, records, pagesLoadedAt, state, pages, aggregate, score, additionalPageNoticeCoverage } = inputs;
  // Publish the canonical assessment before fetching supporting policy/graph details.
  options.onOverview?.({ summary: { ...aggregate, resources: undefined }, score, additionalPageNoticeCoverage,
    finalizationStartedAt: fullSiteFinalizationStartedAt(crawl, records) });
  const overviewAt = performance.now();
  const { storageReconciliation, inventoryClassification } = classifyReportInventory(score, aggregate.resources);
  const additionalServiceIds = new Set(aggregate.resources.filter(row => row.occurrence.kind === "service" && row.homepage === "not_observed").map(row => row.occurrence.serviceId).filter(Boolean));
  const kind = (params.get("kind") ?? "service") as CrawlOccurrence["kind"] | "all";
  const q = (params.get("q") ?? "").toLowerCase().slice(0, 200),
    pageFilter = params.get("page"),
    status = params.get("status"),
    additional = params.get("additional") === "true";
  const matchesStatus = (value: string) =>
    !status ||
    (status === "observed"
      ? ["completed", "partial"].includes(value)
      : value === status);
  const allowedPages = new Set(
    pages
      .filter(
        (p) => (!pageFilter || p.id === pageFilter) && matchesStatus(p.status),
      )
      .map((p) => p.id),
  );
  const matchesCategory = (values: string[], filter: string | null) =>
    !filter ||
    (filter === "mixed"
      ? values.length > 1
      : values.length === 1 && values[0] === filter);
  let resources = aggregate.resources.filter(
    (row) =>
      (kind === "all" ? ["cookie", "storage", "request", "embed"].includes(row.occurrence.kind) : kind === "cookie" ? ["cookie", "storage"].includes(row.occurrence.kind) : row.occurrence.kind === kind) &&
      row.pageIds.some((id) => allowedPages.has(id)) &&
      (!additional || row.homepage === "not_observed") &&
      matchesInventoryPurpose(row.purposes, row.relationships, params.get("purpose") ?? "") &&
      matchesCategory(row.relationships, params.get("relationship")) &&
      (!params.get("assessment") ||
        inventoryClassification(row) === params.get("assessment")!) &&
      (!params.get("confidence") ||
        row.confidences.includes(params.get("confidence")!)) &&
      (!params.get("persistence") ||
        String(row.occurrence.details.persistence ?? "unknown") ===
          params.get("persistence")) &&
      (!params.get("resourceType") ||
        row.occurrence.resourceType === params.get("resourceType")) &&
      (!q ||
        [
          row.occurrence.label,
          row.occurrence.vendor,
          row.occurrence.domain,
          ...pages.filter((p) => row.pageIds.includes(p.id)).map((p) => p.url),
        ].some((v) => v?.toLowerCase().includes(q))),
  );
  const [reviewedPolicies, additionalForms] = await Promise.all([
    loadFullSiteReviewedPolicies(scanId, options.onIncompleteDetails),
    loadAdditionalAcceptFormRows(crawl, pages, score).catch(() => ({ rows: [], incomplete: true })),
  ]);
  if (additionalForms.incomplete) options.onIncompleteDetails?.();
  const policiesLoadedAt = performance.now();
  if (reviewedPolicies.some(policy => !policy.complete)) options.onIncompleteDetails?.();
  const serviceContexts = new Map<string, ReturnType<typeof describeCrawlService>>();
  const resourceContext = (row: (typeof aggregate.resources)[number]) => {
    const identity = identifyCrawlService(row.occurrence);
    const key = identity ? JSON.stringify([identity.entity, identity.vendor, identity.product]) : "unclassified";
    if (!serviceContexts.has(key)) serviceContexts.set(key, describeCrawlService(identity, reviewedPolicies));
    return { key, context: serviceContexts.get(key)! };
  };
  const sort = params.get("sort") ?? "priority";
  const field = sort.replace(/_desc$/, "");
  const direction = sort.endsWith("_desc") ? -1 : 1;
  const priorityRank: Record<string, number> = { "Non-essential": 0, Review: 1, Contextual: 2, Essential: 3 };
  const sortValue = (row: (typeof resources)[number]): string | number | null => {
    switch (field) {
      case "priority": return priorityRank[inventoryClassification(row)] ?? 4;
      case "vendor": return row.occurrence.vendor ?? row.occurrence.domain;
      case "label": return row.occurrence.label;
      case "purpose": return row.purposes.join(", ");
      case "policy": return resourceContext(row).context.policy.status;
      case "transfer": {
        return row.destinations.map(destination => destination.countryCode ?? destination.country ?? "").filter(Boolean).sort().join(", ") || "Location unavailable";
      }
      case "time": return row.occurrence.firstSeenMs;
      case "page": return pages.find(page => page.id === row.pageIds[0])?.url ?? null;
      case "events": return -row.eventCount;
      default: return -row.pageIds.length;
    }
  };
  // Sort the complete result before slicing, with stable ties across scroll batches.
  resources.sort((a, b) => {
    const left = sortValue(a), right = sortValue(b);
    if (left === null || right === null) return left === right ? a.key.localeCompare(b.key) : left === null ? 1 : -1;
    const comparison = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right));
    return direction * comparison || a.key.localeCompare(b.key);
  });
  const offset = Math.max(
      0,
      Math.min(100000, Number.parseInt(params.get("offset") ?? "0", 10) || 0),
    ),
    limit = 50;
  const pageRows = pages.map((page) => {
    const rows = aggregate.resources.filter((row) =>
      row.pageIds.includes(page.id),
    );
    const obs =
      page.observation?.configurationHash === state.configurationHash
        ? page.observation
        : null;
    return {
      ...page,
      observation: undefined,
      httpStatus: obs?.httpStatus ?? null,
      evidence: page.observation
        ? {
            attemptId: page.observation.attemptId,
            sourceHash: page.observation.sourceHash,
            configurationHash: page.observation.configurationHash,
            executionProfile: page.observation.executionProfile,
          }
        : null,
      services:
        obs && ["completed", "partial"].includes(obs.status)
          ? rows.filter((r) => r.occurrence.kind === "service").length
          : null,
      cookies:
        obs && ["completed", "partial"].includes(obs.status)
          ? rows.filter((r) => r.occurrence.kind === "cookie").length
          : null,
      requestEvents:
        obs && ["completed", "partial"].includes(obs.status)
          ? obs.occurrences
              .filter((r) => r.kind === "request")
              .reduce((n, r) => n + r.eventCount, 0)
          : null,
      embedInstances:
        obs && ["completed", "partial"].includes(obs.status)
          ? obs.occurrences
              .filter((r) => r.kind === "embed")
              .reduce((n, r) => n + r.eventCount, 0)
          : null,
      additionalServices:
        aggregate.baselineComplete &&
        obs &&
        ["completed", "partial"].includes(obs.status)
          ? rows.filter(
              (r) =>
                r.occurrence.kind === "service" &&
                r.homepage === "not_observed",
            ).length
          : null,
      durationMs: obs
        ? Math.max(0, Date.parse(obs.completedAt) - Date.parse(obs.startedAt))
        : null,
      limitations: [
        ...new Set(
          [
            page.limitation,
            ...(obs?.limitations ?? []),
            ...(page.observation && !obs
              ? ["configuration_not_comparable"]
              : []),
          ].filter((v): v is string => !!v),
        ),
      ],
    };
  });
  const breakdown = (
    type: CrawlOccurrence["kind"],
    field: "purposes" | "resourceType" | "relationships" | "persistence",
  ) => {
    const counts = new Map<string, number>();
    for (const row of aggregate.resources.filter(
      (row) => row.occurrence.kind === type,
    )) {
      const label =
        field === "purposes"
          ? row.purposes.length > 1
            ? "mixed"
            : (row.purposes[0] ?? "unknown")
          : field === "relationships"
            ? row.relationships.length > 1
              ? "mixed"
              : (row.relationships[0] ?? "unknown")
            : field === "persistence"
              ? String(row.occurrence.details.persistence ?? "unknown")
              : row.occurrence.resourceType;
      counts.set(
        label,
        (counts.get(label) ?? 0) +
          (type === "request" || type === "embed" ? row.eventCount : 1),
      );
    }
    return [...counts]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  };
  // Use the complete aggregate, independent of table filters and pagination.
  // Count each resource identity once; services group resources and scripts
  // duplicate request evidence, so neither belongs in this denominator.
  const inventoryRows = aggregate.resources.filter((row) =>
    ["cookie", "storage", "request", "embed"].includes(row.occurrence.kind),
  );
  const inventoryBreakdown = (field: "kind" | "assessments" | "purposes" | "relationships") => {
    const counts = new Map<string, number>();
    for (const row of inventoryRows) {
      const values = field === "kind" ? [row.occurrence.kind] : field === "purposes" ? inventoryPurposeGroups(row.purposes, row.relationships) : row[field];
      const label = field === "assessments" ? inventoryClassification(row) : values.length > 1 ? "mixed" : values[0] || "unknown";
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts].map(([label, count]) => ({ label, count }))
      .sort((a, b) => Number(a.label.toLowerCase().startsWith("unknown")) - Number(b.label.toLowerCase().startsWith("unknown")) || b.count - a.count || a.label.localeCompare(b.label));
  };
  const detailId = params.get("detailPage"),
    resourceKey = params.get("resource");
  let evidence: null | {
    pageId: string;
    page: (typeof pageRows)[number] | undefined;
    total: number;
    offset: number;
    rows: CrawlOccurrence[];
    attempts: unknown[];
  } = null;
  if (detailId && /^[a-f0-9-]{36}$/i.test(detailId)) {
    const [row] = await loadFullSitePages(scanId, detailId);
    if (row) {
      const observation = row.observation_json
        ? crawlObservationSchema.parse(row.observation_json)
        : null;
      const selected = (observation?.occurrences ?? []).filter(
        (o) =>
          !resourceKey ||
          `${o.kind}:${o.identity}` === resourceKey ||
          `service:${o.serviceId}` === resourceKey,
      );
      const detailOffset = Math.max(
        0,
        Number.parseInt(params.get("detailOffset") ?? "0", 10) || 0,
      );
      evidence = {
        pageId: detailId,
        page: pageRows.find((p) => p.id === detailId),
        total: selected.length,
        offset: detailOffset,
        rows: selected.slice(detailOffset, detailOffset + limit),
        attempts: (
          await query(
            `select id,ordinal,status,started_at,completed_at,limitation from full_site_attempts where page_id=$1 order by ordinal`,
            [detailId],
          )
        ).rows,
      };
    }
  }
  let filteredPages = pageRows.filter(
    (p) => (exportAllPages || !["excluded", "cancelled"].includes(p.status)) && (!q || p.url.toLowerCase().includes(q)) && matchesStatus(p.status),
  );
  const pageSort = params.get("pageSort");
  filteredPages.sort((a, b) =>
    pageSort === "duration"
      ? (b.durationMs ?? -1) - (a.durationMs ?? -1)
      : pageSort === "services"
        ? (b.services ?? -1) - (a.services ?? -1)
        : pageSort === "status"
          ? a.status.localeCompare(b.status)
          : a.url.localeCompare(b.url),
  );
  const inventoriedPages = pages.filter(page => ["completed", "partial"].includes(page.status));
  const collectionSurfaces = {
    pagesWithoutInventory: pages.filter(page => !["excluded", "cancelled", "queued", "active"].includes(page.status) && (!page.observation?.collectionSurfaces || page.observation.configurationHash !== state.configurationHash)).length,
    limitedPages: inventoriedPages.filter(page => page.observation?.collectionSurfaces?.inventory.coverage.status !== "complete" && page.observation?.collectionSurfaces).length,
    afterAcceptLimited: score?.additionalAcceptFormsLimited || additionalForms.incomplete,
    rows: [...inventoriedPages.flatMap(page => {
      const retained = page.observation?.collectionSurfaces;
      if (!retained || page.observation?.configurationHash !== state.configurationHash) return [];
      return retained.inventory.forms.map(form => {
        const snapshot = retained.snapshots.find(item => item.formRef === form.formRef);
        return {
          id: `${page.id}:${form.formRef}`,
          form: { ...form, pageUrl: crawlDisplayUrl(form.pageUrl) },
          capturedAt: snapshot?.capturedAt ?? page.observation!.completedAt,
          snapshot: snapshot?.status === "available" && retained.sourceSizeBytes
            ? { status: "available" as const, url: `/api/scans/${scanId}/full-site?formPage=${encodeURIComponent(page.id)}&formRef=${encodeURIComponent(form.formRef)}` }
            : { status: snapshot?.status === "withheld" ? "withheld" as const : "unavailable" as const, ...(snapshot?.reason ? { reason: snapshot.reason } : {}) },
        };
      });
    }), ...additionalForms.rows].map(withFormDestinationEvidence),
  };
  const serviceGroups = new Map<string, { key: string; name: string; context: ReturnType<typeof describeCrawlService>; pageIds: string[]; purposes: string[]; resources: Array<{context: ReturnType<typeof describeCrawlService>; key: string; name: string; kind: string; pageIds: string[]; occurrence: (typeof resources)[number]["occurrence"]; purposes: string[]; relationships: string[]; eventCount: number; inventoryEvidence: string}> }>();
  for (const row of resources) {
    const { context } = resourceContext(row);
    const { key, name } = serviceIntegrationGroup(context.identity);
    const group = serviceGroups.get(key) ?? { key, name, context, pageIds: [], purposes: [], resources: [] };
    group.pageIds = [...new Set([...group.pageIds, ...row.pageIds])];
    group.purposes = [...new Set([...group.purposes, ...row.purposes])];
    group.resources.push({ context, key: row.key, name: row.occurrence.label, kind: row.occurrence.kind, pageIds: row.pageIds, occurrence: row.occurrence, purposes: row.purposes, relationships: row.relationships, eventCount: row.eventCount, inventoryEvidence: inventoryClassification(row) });
    serviceGroups.set(key, group);
  }
  // Retained forms and service identities do not require graph-origin reads.
  // Publish them before slower verified relationship details without inferring parentage.
  options.onSupporting?.({ collectionSurfaces, services: [...serviceGroups.values()].map(service => ({ key: service.key, name: service.name, resourceCount: service.resources.length })) });
  const displayedResources = exportAllPages ? resources : resources.slice(offset, offset + limit);
  const relationshipPageIds = serviceEvidencePageIds({
    localAudit: process.env.NODE_ENV !== "production" && Boolean((crawl.policy_json as {localExecution?: boolean}).localExecution),
    pages, displayedPageIds: displayedResources.map(row => row.pageIds[0]!).filter(Boolean), detailId,
  });
  const relationshipCounts = await loadFullSiteRelationshipCounts(scanId, pages, relationshipPageIds, state.configurationHash, crawl);
  console.info("[full-site-report] assembly", { scanId, pages: pages.length,
    pageReadMs: Math.round(pagesLoadedAt - buildStarted), overviewMs: Math.round(overviewAt - buildStarted),
    policyAndInventoryMs: Math.round(policiesLoadedAt - overviewAt),
    inventoryAndGraphMs: Math.round(performance.now() - policiesLoadedAt) });
  if (pages.some(page => relationshipPageIds.includes(page.id) && page.observation?.runtimeGraph && !relationshipCounts.has(page.id))) options.onIncompleteDetails?.();
  const resourcesByKey = new Map(resources.map(row => [row.key, row]));
  const destinationSummary = (row: (typeof resources)[number]) => ({
    destinations: row.destinationAssessedCount > 0 ? row.destinations : relationshipCounts.get(row.pageIds[0] ?? "")?.get(row.occurrence.id)?.destinations ?? [],
    destinationAssessedCount: row.destinationAssessedCount,
    destinationMissingCount: row.destinationMissingCount,
    destinationsTruncated: row.destinationsTruncated,
  });
  const originsByService = new Map<string, Array<import("../../lib/scans/service-origins").ServiceOrigin & { pageId: string; resourceKey: string; occurrenceId: string; eventCount: number }>>();
  for (const page of pages) {
    const summaries = relationshipCounts.get(page.id);
    if (!summaries) continue;
    for (const occurrence of page.observation?.occurrences ?? []) {
      const origins = summaries.get(occurrence.id)?.origins ?? [];
      if (!origins.length) continue;
      const identity = identifyCrawlService(occurrence);
      if (!identity) continue;
      const key = serviceIntegrationGroup(identity).key;
      const existing = originsByService.get(key) ?? [];
      for (const origin of origins) {
        const grouped = groupedOrigin(origin);
        if (grouped.key !== key) existing.push({ ...origin, ...grouped, pageId: page.id, occurrenceId: occurrence.id, eventCount: occurrence.eventCount, resourceKey: `${occurrence.kind}:${occurrence.identity}` });
      }
      originsByService.set(key, existing);
    }
  }
  return {
    finalizationStartedAt: fullSiteFinalizationStartedAt(crawl, records),
    services: [...serviceGroups.values()].map(service => ({ ...service,
      purposes: serviceIntegrationPurposes(service.resources),
      context: { ...service.context, policy: {
        ...service.context.policy,
        status: service.resources.every(row => row.context.policy.status === "mentioned") ? "mentioned" as const : service.resources.every(row => row.context.policy.status === "not_found") ? "not_found" as const : "unknown" as const,
        mentions: [...new Map(service.resources.flatMap(row => row.context.policy.mentions).map(mention => [JSON.stringify(mention), mention])).values()],
      } },
      origins: originsByService.get(service.key) ?? [],
      resources: service.resources.map(resource => {
        const aggregateRow = resourcesByKey.get(resource.key)!;
        return { ...resource, ...destinationSummary(aggregateRow) };
      }),
    })).sort((a,b) => a.name.localeCompare(b.name)),
    collectionSurfaces,
    additionalPageNoticeCoverage,
    executiveRuntimeCards: score ? projectSiteExecutiveRuntimeCards(score) : undefined,
    score,
    storageReconciliation: { matched: storageReconciliation.matched.size, unmatched: storageReconciliation.unmatched },
    summary: { ...aggregate, resources: undefined },
    networkOverview: buildNetworkInventoryOverview(aggregate.resources.map(row => {
      const { context } = resourceContext(row);
      return { key: serviceIntegrationGroup(context.identity).key, context, resources: [{ key: row.key, kind: row.occurrence.kind, context, inventoryEvidence: inventoryClassification(row) }] };
    })),
    priorityTotals: Object.fromEntries((["cookies", "requests", "embeds"] as const).map(group => {
      const rows = aggregate.resources.filter(row => group === "cookies"
        ? ["cookie", "storage"].includes(row.occurrence.kind)
        : row.occurrence.kind === (group === "requests" ? "request" : "embed"));
      const count = (priority: string) => rows.reduce((total, row) => total +
        (inventoryClassification(row) === priority ? group !== "cookies" ? row.eventCount : 1 : 0), 0);
      return [group, { nonEssential: count("Non-essential"), review: count("Review"), contextual: count("Contextual"), essential: count("Essential"), unclassified: count("Unclassified") }];
    })),
    resources: {
      rows: displayedResources.map(row => ({ ...row, relationshipCount: relationshipCounts.get(row.pageIds[0] ?? "")?.get(row.occurrence.id)?.count, context: resourceContext(row).context, ...destinationSummary(row), inventoryEvidence: inventoryClassification(row), serviceOnlyAdditional: !!row.occurrence.serviceId && additionalServiceIds.has(row.occurrence.serviceId) })),
      total: resources.length,
      offset,
      limit,
    },
    pages: {
      rows: exportAllPages
        ? filteredPages
        : filteredPages.slice(offset, offset + limit),
      total: filteredPages.length,
      offset,
      limit,
    },
    pageChoices: pageRows
      .filter((p) => !["excluded", "cancelled"].includes(p.status))
      .map((p) => { const observation = pages.find(page => page.id === p.id)?.observation; return { id: p.id, url: p.url, source: p.source, status: p.status, limitation: p.limitation, httpStatus: p.httpStatus, graphSource: observation?.runtimeGraph && observation.configurationHash === state.configurationHash ? { href: `/api/scans/${scanId}/full-site?graphPage=${p.id}`, scanId: p.id, sha256: observation.sourceHash } : undefined }; }),
    facets: {
      purposes: [
        ...new Set(
          aggregate.resources
            .filter((r) => kind === "all" ? ["cookie", "storage", "request", "embed"].includes(r.occurrence.kind) : kind === "cookie" ? ["cookie", "storage"].includes(r.occurrence.kind) : r.occurrence.kind === kind)
            .flatMap((r) =>
              r.purposes.length > 1 ? [...inventoryPurposeGroups(r.purposes, r.relationships), "mixed"] : inventoryPurposeGroups(r.purposes, r.relationships),
            ),
        ),
      ].sort(),
      relationships: [
        ...new Set(
          aggregate.resources.flatMap((r) =>
            r.relationships.length > 1
              ? [...r.relationships, "mixed"]
              : r.relationships,
          ),
        ),
      ].sort(),
      confidences: [
        ...new Set(aggregate.resources.flatMap((r) => r.confidences)),
      ].sort(),
      assessments: [
        ...new Set(aggregate.resources.map((r) => inventoryClassification(r))),
      ].sort(),
      resourceTypes: [
        ...new Set(
          aggregate.resources
            .filter((r) => kind === "all" ? ["cookie", "storage", "request", "embed"].includes(r.occurrence.kind) : kind === "cookie" ? ["cookie", "storage"].includes(r.occurrence.kind) : r.occurrence.kind === kind)
            .map((r) => r.occurrence.resourceType),
        ),
      ].sort(),
    },
    resourceGroups: Object.fromEntries(["cookie", "request", "embed"].map(kind => {
      const rows = aggregate.resources.filter(row => kind === "cookie" ? ["cookie", "storage"].includes(row.occurrence.kind) : row.occurrence.kind === kind);
      return [kind, {
        services: new Set(rows.map(row => row.occurrence.serviceId).filter(Boolean)).size,
        additionalServices: new Set(rows.filter(row => !!row.occurrence.serviceId && additionalServiceIds.has(row.occurrence.serviceId)).map(row => row.occurrence.serviceId).filter(Boolean)).size,
      }];
    })),
    inventoryMix: {
      type: inventoryBreakdown("kind"),
      evidence: inventoryBreakdown("assessments"),
      purpose: inventoryBreakdown("purposes"),
      relationship: inventoryBreakdown("relationships"),
    },
    charts: {
      cookies: breakdown("cookie", "purposes"),
      cookieRelationship: breakdown("cookie", "relationships"),
      cookiePersistence: breakdown("cookie", "persistence"),
      requests: breakdown("request", "resourceType"),
      requestPurpose: breakdown("request", "purposes"),
      embeds: breakdown("embed", "purposes"),
      services: breakdown("service", "purposes"),
    },
    discovery: {
      beyond: aggregate.baselineComplete
        ? aggregate.resources
            .filter(
              (r) =>
                r.occurrence.kind === "service" &&
                r.homepage === "not_observed",
            )
            .slice(0, 5)
        : [],
      widespread: aggregate.resources
        .filter((r) => r.occurrence.kind === "service")
        .slice(0, 5),
      review: pageRows
        .filter((p) => p.status !== "excluded" && ((p.additionalServices ?? 0) > 0 || p.limitations.length))
        .slice(0, 8),
    },
    evidence,
    selectedResourceDetails: resourceKey && evidence?.rows[0] ? { key: resourceKey, pageId: detailId,
      context: describeCrawlService(identifyCrawlService(evidence.rows[0]), reviewedPolicies),
      destinations: relationshipCounts.get(detailId ?? "")?.get(evidence.rows[0].id)?.destinations ?? [] } : null,
    selectedResource:
      aggregate.resources.find((r) => r.key === resourceKey) ?? null,
    coverage: summarizeDiscoveredCoverage(records.map(row => row.target_url), crawl.robots_json as RobotsPolicy | null, crawl.hosts),
    timing: {
      crawlStartedAt: crawl.crawl_started_at
        ? new Date(crawl.crawl_started_at).toISOString()
        : null,
    },
  };
}
export type FullSiteReportResponse = Omit<NonNullable<Awaited<ReturnType<typeof buildFullSiteReport>>>,
  "additionalPageNoticeCoverage"> & Pick<FullSiteReportOverview, "additionalPageNoticeCoverage">;

export async function loadFullSiteExport(scanId: string, record: Parameters<typeof loadFullSiteRejectAssessment>[0]) {
  const report = await loadFullSiteReport(scanId, new URLSearchParams({ kind: "all" }), true);
  if (!report) return undefined;
  const crossPageReject = await loadFullSiteRejectAssessment(record, report.pageChoices);
  return {
    scope: report.score?.choiceCoverage ? "Full homepage audit plus resource inventory, GPC, Accept and Reject on eligible additional pages" : "Full homepage audit plus additional-page resource inventories",
    scoreScope: "Full-site score",
    ...(crossPageReject ? { crossPageReject } : {}),
    score: report.score,
    ...(report.additionalPageNoticeCoverage ? { additionalPageNoticeCoverage: report.additionalPageNoticeCoverage } : {}),
    condition: report.score?.choiceCoverage ? "Fresh baseline and independent choice visits." : "Fresh visit, no consent action.",
    countingScope:
      "Across observed pages; independent visits. Positive partial evidence included.",
    summary: report.summary,
    timing: report.timing,
    pages: report.pages.rows,
    resources: report.resources.rows,
    ...(report.collectionSurfaces ? { collectionSurfaces: report.collectionSurfaces } : {}),
    inventoryHref: `/api/scans/${scanId}/full-site`,
    pageEvidenceHrefTemplate: `/api/scans/${scanId}/full-site?detailPage={pageId}`,
  };
}
export type FullSiteReportExport = NonNullable<
  Awaited<ReturnType<typeof loadFullSiteExport>>
>;

function classifyReportInventory(score: Awaited<ReturnType<typeof loadFullSiteScore>>, resources: ReturnType<typeof aggregateFullSite>["resources"]) {
  const storageReconciliation = reconcileStorageInventory(score?.assessedStorageRecords ?? [], resources);
  const inventoryClassification = (row: (typeof resources)[number]) =>
    ["cookie", "storage"].includes(row.occurrence.kind) && storageReconciliation.matched.has(row.occurrence.identity) ? "Non-essential" :
    row.occurrence.kind !== "embed" && row.purposes.length > 1 ? "Review" : classifyCrawlInventoryResource(row.occurrence);
  return { storageReconciliation, inventoryClassification };
}

/** Saved first view only. Detailed evidence remains in the canonical report and
 * is fetched on demand; omitted arrays are never presented as empty evidence. */
export type FullSiteReportPreview = {
  version: "full-site-report-preview.v1";
  summary: FullSiteReportOverview["summary"];
  score: Omit<NonNullable<FullSiteReportOverview["score"]>, "sources"> | null;
  additionalPageNoticeCoverage?: AdditionalPageNoticeCoverage;
  finalizationStartedAt: FullSiteReportOverview["finalizationStartedAt"];
  networkOverview: FullSiteReportResponse["networkOverview"];
  forms: { count: number; limited: boolean };
  hiddenLinks: ReturnType<typeof summarizeSiteIntegrityLinks> | null;
  hiddenLinkDestinations: Array<[string, number]>;
  coverage: FullSiteReportResponse["coverage"];
  timing: FullSiteReportResponse["timing"];
  completedPages?: Array<Pick<FullSiteReportResponse["pageChoices"][number], "id" | "url" | "status" | "source">>;
  failedPages: Array<Omit<FullSiteReportResponse["pageChoices"][number], "graphSource">>;
  cacheable: boolean;
  homepageUrl: string | null;
};
const pendingPreviews = new Map<string, Promise<FullSiteReportPreview | null>>();

export async function loadFullSiteReportPreview(scanId: string, retainedCrawl?: FullSiteCrawlRow | null): Promise<FullSiteReportPreview | null> {
  // Same durable, checksum-verified and globally bounded cache as the full view.
  const source = await fullSiteReportSourceKey(scanId).catch(() => null);
  const key = source ? `${source}:overview.v1` : null;
  if (key) {
    const cached = await readFullSiteReportCache(scanId, key).catch(() => null) as FullSiteReportPreview | null;
    if (cached?.version === "full-site-report-preview.v1" && cached.summary?.state?.scanId === scanId &&
        hasCurrentWithdrawalEvidence(cached.score?.withdrawalAfterAccept)) return cached;
    const pending = pendingPreviews.get(key);
    if (pending) return pending;
  }
  const task = (async () => {
    let complete = true;
    const inputs = await loadFullSiteReportInputs(scanId, retainedCrawl, () => { complete = false; });
    if (!inputs) return null;
    const { crawl, records, state, pages, aggregate, score, additionalPageNoticeCoverage } = inputs;
    const { inventoryClassification } = classifyReportInventory(score, aggregate.resources);
    const identities = new Map<string, ReturnType<typeof identifyCrawlService>>();
    const networkOverview = buildNetworkInventoryOverview(aggregate.resources.map(row => {
      const identityKey = JSON.stringify([row.occurrence.kind, row.occurrence.label, row.occurrence.domain]);
      if (!identities.has(identityKey)) identities.set(identityKey, identifyCrawlService(row.occurrence));
      const identity = identities.get(identityKey)!;
      return { key: serviceIntegrationGroup(identity).key, context: { identity },
        resources: [{ key: row.key, kind: row.occurrence.kind, context: { identity }, inventoryEvidence: inventoryClassification(row) }] };
    }));
    const forms = pages.filter(page => ["completed", "partial"].includes(page.status))
      .map(page => page.observation?.configurationHash === state.configurationHash ? page.observation.collectionSurfaces : undefined);
    const destinations = new Map<string, number>();
    const findings = new Map((score?.siteIntegrity?.findings ?? []).map(finding => [finding.evidence.observation.documentUrl, finding]));
    for (const finding of findings.values()) for (const link of finding.evidence.observation.links) {
      destinations.set(link.destinationDomain, (destinations.get(link.destinationDomain) ?? 0) + 1);
    }
    const preview: FullSiteReportPreview = {
      version: "full-site-report-preview.v1", cacheable: complete,
      summary: { ...aggregate, resources: undefined },
      additionalPageNoticeCoverage,
      // Keep complete priority findings: California editorial joins require their
      // bound evidence. Bulk page/checklist and inventory evidence stays deferred.
      score: score ? { version: score.version, value: score.value, scoredPages: score.scoredPages,
        limitedPages: score.limitedPages, scope: score.scope, priorityReview: score.priorityReview,
        californiaSiteScore: score.californiaSiteScore,
        pageScores: score.pageScores,
        withdrawalAfterAccept: score.withdrawalAfterAccept,
        laterRejectReturns: score.laterRejectReturns,
        laterWithdrawalReturns: score.laterWithdrawalReturns,
        choiceCoverage: score.choiceCoverage,
        consentControls: score.consentControls,
        choiceActivity: score.choiceActivity,
        rejectCoverage: score.rejectCoverage,
        additionalAcceptForms: score.additionalAcceptForms,
        additionalAcceptFormsLimited: score.additionalAcceptFormsLimited,
        assessedNonEssentialStorage: score.assessedNonEssentialStorage } : null,
      finalizationStartedAt: fullSiteFinalizationStartedAt(crawl, records), networkOverview,
      forms: { count: forms.reduce((n, form) => n + (form?.inventory.forms.length ?? 0), 0),
        limited: forms.some(form => !form || form.inventory.coverage.status !== "complete") || pages.some(page =>
          !["excluded", "cancelled", "queued", "active"].includes(page.status) && (!page.observation?.collectionSurfaces || page.observation.configurationHash !== state.configurationHash)) },
      hiddenLinks: score?.siteIntegrity ? summarizeSiteIntegrityLinks(score.siteIntegrity) : null,
      hiddenLinkDestinations: [...destinations].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
      coverage: summarizeDiscoveredCoverage(records.map(row => row.target_url), crawl.robots_json as RobotsPolicy | null, crawl.hosts),
      timing: { crawlStartedAt: crawl.crawl_started_at ? new Date(crawl.crawl_started_at).toISOString() : null },
      completedPages: pages.filter(page => page.status === "completed").map(({ id, url, source, status }) => ({ id, url, source, status })),
      failedPages: pages.filter(page => ["partial", "failed", "blocked"].includes(page.status)).map(page => ({
        id: page.id, url: page.url, source: page.source, status: page.status, limitation: page.limitation,
        httpStatus: page.observation?.configurationHash === state.configurationHash ? page.observation.httpStatus : null,
      })),
      homepageUrl: pages.find(page => page.source === "homepage")?.url ?? null,
    };
    if (key && preview.score && complete) await writeFullSiteReportCache(scanId, key, preview, "overview").catch(() => false);
    return preview;
  })().finally(() => { if (key && pendingPreviews.get(key) === task) pendingPreviews.delete(key); });
  if (key && pendingPreviews.size < 16) pendingPreviews.set(key, task);
  return task;
}
