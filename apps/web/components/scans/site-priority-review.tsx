"use client";
import { contextualFindingSummary, contextualFindingTitle } from "../../lib/scans/assessment-finding-context";
import { californiaAssessmentPresentation } from "../../lib/scans/california-assessment-presentation";
import type { CaliforniaPrivacyReview } from "@certscore/contracts";
import React, { useLayoutEffect, useRef, useState } from "react";
import { useHasDetailedEvidence } from "./evidence-jump-link";
import { AssessmentHighlightsText } from "./assessment-highlights-text";
import { FindingRow } from "./report-finding-row";
import { CompactScrollHint } from "./compact-scroll-hint";
import { buildRegulatoryAssessmentHighlights } from "../../lib/scans/regulatory-assessment-highlights";
import type { AssessmentReportIdentity } from "../../lib/scans/california-assessment-result-summary";
import type { AssessmentHighlightsPresentation } from "../../lib/scans/assessment-highlights";
import { REVIEW_FOCUS_LABELS } from "../../lib/scans/report-review-focus";
import type { ReportReviewFocus } from "@certscore/api-contracts";
import type { SitePriorityFinding } from "../../lib/scans/full-site-priority-review";
import { GDPR_POST_REJECT_FINDING_ID } from "../../lib/scans/post-reject-finding-copy";
import { useCrawlReportScanId } from "./full-site-report-scope";
import { useScopedCrawlFindings } from "./full-site-report-scope";

type ReviewProps = { carousel?: boolean; reportIdentity?: AssessmentReportIdentity; californiaAssessment?: CaliforniaPrivacyReview | null; findings: SitePriorityFinding[]; pending: boolean; sitewideAvailable: boolean; scannedPages?: number | null; reviewFocus?: ReportReviewFocus };
export function SitePriorityReview({ reviewFocus = "gdpr_eprivacy", ...props }: ReviewProps) {
  const hasDetailedEvidence = useHasDetailedEvidence();
  const coverage = props.californiaAssessment && "reviewCoverage" in props.californiaAssessment ? props.californiaAssessment.reviewCoverage : undefined;
  const findings = useScopedCrawlFindings(props.findings) ?? [];
  const { topIssues, highlights } = buildRegulatoryAssessmentHighlights(findings, reviewFocus,
    props.scannedPages === 1 ? { kind: "page" } : { kind: "site", scannedPages: props.scannedPages ?? null }, {}, props.reportIdentity, coverage, hasDetailedEvidence);
  return <PrioritySection {...props} findings={topIssues} highlights={highlights} reviewFocus={reviewFocus} />;
}
function PrioritySection({ californiaAssessment, findings, pending, sitewideAvailable, scannedPages, carousel = false, highlights, reviewFocus = "gdpr_eprivacy" }: ReviewProps & { highlights: AssessmentHighlightsPresentation }) {
  const coverage = californiaAssessment && "reviewCoverage" in californiaAssessment ? californiaAssessment.reviewCoverage : undefined;
  const californiaPresentation = californiaAssessmentPresentation(coverage);
  const incompleteCalifornia = reviewFocus === "ccpa_cpra" && californiaPresentation.incomplete;
  const crawlScanId = useCrawlReportScanId();
  const visibleFindings = scannedPages === 1 ? 2 : 3;
  const scrollFindings = !carousel && findings.length > visibleFindings;
  const [selectedId, setSelectedId] = useState<string>();
  const activeIndex = Math.max(0, findings.findIndex(item => item.id === selectedId));
  const multipleSlides = carousel && findings.length > 1;
  const jumpTarget = useRef<string | null>(null);
  const slideIds = JSON.stringify(findings.map(item => item.id));
  useLayoutEffect(() => {
    if (!carousel) return;
    const reveal = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      const target = document.getElementById(id);
      const slide = target?.closest<HTMLElement>("[data-site-finding-slide]");
      if (!target || !slide?.dataset.siteFindingSlide) return;
      if (slide.hidden) {
        jumpTarget.current = id;
        setSelectedId(slide.dataset.siteFindingSlide);
      }
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [carousel, reviewFocus, slideIds]);
  useLayoutEffect(() => {
    if (!jumpTarget.current) return;
    document.getElementById(jumpTarget.current)?.scrollIntoView({ block: "start" });
    jumpTarget.current = null;
  }, [activeIndex]);
  const select = (offset: number) => setSelectedId(findings[(activeIndex + offset + findings.length) % findings.length]?.id);
  const listRef = useRef<HTMLDivElement>(null);
  const [listHeight, setListHeight] = useState<number>();
  const [atBottom, setAtBottom] = useState(false);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || !scrollFindings) return;
    const headers = Array.from(list.children).slice(0, visibleFindings).map(row => row.querySelector<HTMLElement>("[data-finding-header]")).filter(row => row !== null);
    const updateScrollPosition = () => setAtBottom(list.scrollHeight > list.clientHeight + 1 && list.scrollTop + list.clientHeight >= list.scrollHeight - 2);
    const measure = () => {
      const collapsedHeight = headers.reduce((height, row) => height + row.getBoundingClientRect().height + 1, 1);
      setListHeight(collapsedHeight);
      updateScrollPosition();
    };
    const observer = new ResizeObserver(measure);
    headers.forEach(row => observer.observe(row));
    observer.observe(list);
    Array.from(list.children).forEach(row => observer.observe(row));
    list.addEventListener("toggle", measure, true);
    list.addEventListener("scroll", updateScrollPosition, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      list.removeEventListener("toggle", measure, true);
      list.removeEventListener("scroll", updateScrollPosition);
    };
  }, [findings, scrollFindings, visibleFindings]);
  return <section id="report-top-issues" aria-label="Findings and review items" className={`my-3 border-y border-zinc-200 bg-white pt-3 ${scrollFindings ? "pb-1" : "pb-3"}`}>
    <header>
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{`Regulatory Risk Review · ${REVIEW_FOCUS_LABELS[reviewFocus]} & accessibility`}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-xl font-semibold">{scannedPages === 1 ? "Findings and review items on this page" : "Findings and review items across your site"}</h2>
        {multipleSlides ? <div role="group" aria-label="Finding navigation" className="flex shrink-0 items-center gap-2">
          <p aria-live="polite" aria-atomic="true" className="mr-1 whitespace-nowrap text-xs font-semibold tabular-nums text-slate-700">Finding {activeIndex + 1} of {findings.length}</p>
          <button type="button" aria-label="Previous finding" onClick={() => select(-1)} className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600"><span aria-hidden="true">← </span>Previous</button>
          <button type="button" aria-label="Next finding" onClick={() => select(1)} className="rounded-md bg-sky-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600">Next<span aria-hidden="true"> →</span></button>
        </div> : <span className="shrink-0 rounded-md border border-zinc-200 px-2 py-1 text-xs font-semibold text-zinc-600">{incompleteCalifornia && findings.length === 0 ? californiaPresentation.emptyLabel : `${findings.length} ${findings.length === 1 ? "issue" : "issues"}`}</span>}
      </div>
    </header>
    {pending || !sitewideAvailable ? <p className="mt-1 text-xs text-zinc-500">{pending ? (sitewideAvailable ? "Priority issues are updating as the scan progresses." : "Loading sitewide priority review…") : "Starting page issues shown. Sitewide priority assessment is unavailable for this scan."}</p> : null}
    {!findings.length ? <p className="mt-4 text-sm text-zinc-600">{pending || !sitewideAvailable ? "Priority issues will appear when assessed evidence is available." : <AssessmentHighlightsText text={highlights.text} links={highlights.links} expanded={highlights.expanded} />}</p> : <div className="group/scroll">
      <div ref={listRef} role="region" aria-label="Priority issues" tabIndex={scrollFindings ? 0 : undefined} style={scrollFindings ? { maxHeight: listHeight } : undefined} className={`mt-2 ${scrollFindings ? "max-h-96 overflow-y-auto overscroll-y-auto" : ""} border-t border-zinc-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500`}>
        {findings.map((item, index) => {
          const row = <FindingRow key={carousel && index === activeIndex ? "selected" : "inactive"} priority showFullSummary={carousel} reviewFocus={reviewFocus} idPrefix="sitewide-" finding={{...item, title: contextualFindingTitle(item, item.title), summary: contextualFindingSummary(item, item.summary), rank: index + 1, focus: "", vendors: []}} pages={scannedPages === 1 ? undefined : item.pages} affectedPageReportHref={crawlScanId && item.id === GDPR_POST_REJECT_FINDING_ID
            ? page => `/app/scans/${encodeURIComponent(crawlScanId)}?reviewFocus=${reviewFocus}&reportPage=${encodeURIComponent(page.id)}#report-top-issues`
            : undefined} observations={item.observations} />;
          return carousel
            ? <div key={item.id} data-site-finding-slide={item.id} hidden={index !== activeIndex}>{row}</div>
            : <React.Fragment key={item.id}>{row}</React.Fragment>;
        })}
      </div>
      {scrollFindings ? <CompactScrollHint atBottom={atBottom} onClick={() => {
        const list = listRef.current;
        if (!list) return;
        list.scrollBy({ top: atBottom ? -list.scrollHeight : list.clientHeight * 0.85,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }}>
        {atBottom ? "Scroll up to earlier findings." : "Scroll for more findings."}
      </CompactScrollHint> : null}
    </div>}
  </section>;
}
