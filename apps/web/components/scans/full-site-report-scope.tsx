"use client";

import React, { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { getGdprEprivacyPostureTone } from "../../lib/scans/regulatory-coverage-score";
import type { SitePriorityFinding } from "../../lib/scans/full-site-priority-review";

export type CrawlReportPage = { id: string; url: string; status: string; source: string };
type Scores = { eu: number | null; ca: number | null };
type ScoreIndex = { site: Scores; pages: Record<string, Scores> };
type ScopeContext = { pages: CrawlReportPage[]; selected: string; scanId?: string; scoreIndex?: ScoreIndex; fixtureSource?: string };
const Scope = createContext<ScopeContext | null>(null);

export function CrawlReportScope({ pages, selected = "", scanId, scoreIndex, fixtureSource, children }: Omit<ScopeContext, "selected"> & {
  selected?: string; children: ReactNode;
}) {
  return <Scope.Provider value={{ pages, selected, scanId, scoreIndex, fixtureSource }}>{children}</Scope.Provider>;
}

export function useCrawlReportFixtureSource() {
  return useContext(Scope)?.fixtureSource;
}

export function useCrawlReportPage() {
  return useContext(Scope)?.selected;
}

export function useCrawlReportScanId() {
  return useContext(Scope)?.scanId;
}

export function useIsStartingCrawlPage() {
  const scope = useContext(Scope);
  return Boolean(scope?.selected && scope.pages.some(page => page.id === scope.selected && page.source === "homepage"));
}

export function useScopedCrawlFindings(findings: SitePriorityFinding[] | undefined) {
  const selected = useCrawlReportPage();
  // Site-level findings can contain combined summaries and evidence. Page views
  // receive their own projection, with the selected page as its only source.
  return selected ? findings?.filter(finding => finding.pages.length > 0 &&
    finding.pages.every(page => page.id === selected) &&
    (finding.observations ?? []).every(observation => observation.pages.every(page => page.id === selected))) : findings;
}

function ScorePair({ scores }: { scores?: Scores }) {
  return <span className="inline-flex shrink-0 items-center gap-2">
    {(["eu", "ca"] as const).map(key => {
      const score = scores?.[key];
      const label = key.toUpperCase();
      const description = `${label} score ${score == null ? "unavailable" : `${score} out of 100`}`;
      return <span key={key} className="inline-flex items-center gap-1" title={description}>
        <span className="sr-only">{description}</span>
        <span aria-hidden="true" className="text-[10px] font-semibold text-slate-600">{label}</span>
        <span aria-hidden="true" data-score={key} className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 bg-white text-[10px] font-semibold tabular-nums text-slate-900"
          style={{ borderColor: score == null ? "#cbd5e1" : getGdprEprivacyPostureTone(score).ringColor }}>{score ?? "—"}</span>
      </span>;
    })}
  </span>;
}

function StartingPageBadge() {
  return <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium leading-4 text-slate-700">Starting page</span>;
}

export function ReportScopeSelect({ updatedPages, index, current }: {
  updatedPages?: CrawlReportPage[]; index?: ScoreIndex; current?: Scores;
}) {
  const scope = useContext(Scope);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [location, setLocation] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<{ id: string; index: ScoreIndex } | null>(null);
  const [failed, setFailed] = useState(false);
  const scanId = scope?.scanId;
  const scores = index ?? scope?.scoreIndex ?? (loaded?.id === scanId ? loaded?.index : undefined);
  useEffect(() => {
    if (!location) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setLocation(null);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [location]);
  useEffect(() => {
    if (!location || !scanId || scores) return;
    const controller = new AbortController();
    fetch(`/api/scans/${encodeURIComponent(scanId)}/full-site?view=scope-scores`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Overview unavailable");
        const result = await response.json();
        if (result?.scanId !== scanId || !result.site || !result.pages) throw new Error("Scores unavailable");
        if (!controller.signal.aborted) setLoaded({ id: scanId, index: { site: result.site, pages: result.pages } });
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [location, scanId, scores]);

  if (!scope) return null;
  const pages = (updatedPages ?? scope.pages).filter(page => page.status === "completed");
  const entries = [{ id: "", label: `Full site (${pages.length} ${pages.length === 1 ? "page" : "pages"})`, scores: scores?.site, starting: false },
    ...pages.map(page => ({ id: page.id, label: page.url, scores: scores?.pages[page.id], starting: page.source === "homepage" }))];
  const selected = entries.find(entry => entry.id === scope.selected) ?? entries[0]!;
  const activeScores = selected.scores ?? current;
  const triggerLabel = `Report scope: ${selected.label}${selected.starting ? ", Starting page" : ""}, EU ${activeScores?.eu ?? "unavailable"}, CA ${activeScores?.ca ?? "unavailable"}`;
  return <div ref={root} className="relative ml-auto min-w-0 max-w-full sm:max-w-[55%]"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setLocation(null); }}
    onKeyDown={event => {
      if (event.key === "Escape" && location) {
        event.preventDefault(); setLocation(null); trigger.current?.focus(); return;
      }
      if (!location || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>("nav a"));
      const at = links.indexOf(document.activeElement as HTMLAnchorElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1
        : event.key === "ArrowDown" ? (at + 1) % links.length : at <= 0 ? links.length - 1 : at - 1;
      links[next]?.focus();
    }}>
    <button ref={trigger} type="button" aria-label={triggerLabel} aria-expanded={Boolean(location)} aria-controls={id}
      className="inline-flex max-w-full items-center gap-2 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800"
      onClick={() => { setFailed(false); setLocation(location ? null : window.location.href); }}>
      <ScorePair scores={activeScores} /><span className="truncate">{selected.label}</span>
      {selected.starting && <StartingPageBadge />}<span aria-hidden="true">▾</span>
    </button>
    {location && <nav id={id} aria-label="Report scopes" className="absolute right-0 z-30 mt-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
      style={{width:"min(34rem, calc(100vw - 5rem))", maxHeight:"min(22rem, 50vh)"}}>
      {!scores && scanId && <div role="status" className="px-2 py-1 text-xs text-slate-600">{failed ? "Page scores could not be loaded." : "Loading page scores…"}</div>}
      {entries.map(entry => {
        const url = new URL(location);
        if (entry.id) url.searchParams.set("reportPage", entry.id);
        else url.searchParams.delete("reportPage");
        url.hash = "report-overview";
        const active = selected.id === entry.id;
        return <a key={entry.id} href={url.href} aria-current={active ? "page" : undefined} title={entry.label}
          onClick={() => { if (active) { setLocation(null); trigger.current?.focus(); } }}
          className={`flex items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-slate-100 focus-visible:outline-sky-600 ${active ? "bg-sky-50 font-semibold" : "text-slate-800"}`}>
          <ScorePair scores={entry.scores ?? (active ? current : undefined)} />
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="min-w-0 break-all">{entry.label}</span>{entry.starting && <StartingPageBadge />}
          </span>
        </a>;
      })}
    </nav>}
  </div>;
}
