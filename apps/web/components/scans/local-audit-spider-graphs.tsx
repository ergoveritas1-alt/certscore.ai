"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { LocalAuditRadarSnapshot } from "../../server/scans/local-audit-radar";
import type { AuditRuleVerifiability } from "../../lib/scans/audit-rule-verifiability";
import { TableScrollHint } from "./compact-scroll-hint";
import { CopyJsonButton } from "./copy-json-button";
import { InventoryTypeGlyph } from "./inventory-type-icon";
import { ReportScoreDoughnut } from "./report-score-doughnut";

type Area = LocalAuditRadarSnapshot["areas"][number];
type Rule = Area["axes"][number]["rules"][number];
const auditColor = "#a72e3e";
const directColor = "#087c6b";
const reviewColor = "#215981";
const evidenceStatus = { direct: "Direct evidence", review: "Needs review", gap: "No evidence retained" };
const axisColumns = "grid-cols-[minmax(0,1fr)_4.5rem_4rem_0.5rem]";
const verifiabilityBadge = {
  automatic: { label: "Auto-verifiable", className: "border-teal-200 bg-teal-50 text-teal-900" },
  interpretation: { label: "Needs interpretation", className: "border-amber-200 bg-amber-50 text-amber-900" },
  manual: { label: "Manual review", className: "border-slate-300 bg-slate-100 text-slate-800" },
} satisfies Record<AuditRuleVerifiability, { label: string; className: string }>;
const ruleResultIndicator = {
  Met: { symbol: "✓", className: "border-teal-200 bg-teal-50 text-teal-900" },
  Failed: { symbol: "×", className: "border-rose-200 bg-rose-50 text-rose-900" },
  "Critical failure": { symbol: "KO", className: "border-rose-200 bg-rose-50 text-rose-900" },
  "Not applicable": { symbol: "N/A", className: "border-indigo-200 bg-indigo-50 text-indigo-900" },
  Unassessed: { symbol: "?", className: "border-slate-300 bg-slate-100 text-slate-700" },
} satisfies Record<Rule["result"], { symbol: string; className: string }>;

function VerifiabilityBadge({ kind }: { kind: AuditRuleVerifiability }) {
  const badge = verifiabilityBadge[kind];
  return <span className={`ml-1.5 inline-block whitespace-nowrap rounded border px-1.5 text-[10px] font-medium leading-4 ${badge.className}`}>{badge.label}</span>;
}

function KnockoutBadge() {
  return <span className="ml-1.5 inline-block rounded border border-rose-200 bg-rose-50 px-1.5 text-[10px] font-semibold leading-4 text-rose-900" title="Knockout criterion failure">KO</span>;
}

function WorkbookRevisionIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Local workbook revision"
    className="ml-1 inline-block size-3 align-[-0.125em] text-amber-700">
    <title>Local workbook revision</title>
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z" />
  </svg>;
}
function hasWorkbookRevision(guide: Rule["guide"]) {
  return Boolean(guide.revision || guide.scoringClarification);
}

const urlTextPattern = /(?<![\w@/])(https?:\/\/[^\s<>"'()]+|\/[\w.%~-][^\s<>"'()]*|(?:[\w.-]+\/)*[\w-][\w.-]*\.(?:html?|json|m?js|css|php|aspx?|svg|png|webp|pdf)\b(?:[?#][^\s<>"'()]*)?)/gi;

type FormatEvidenceText = (text: string) => ReactNode;

function CookieName({ name }: { name: string }) {
  return <code className="inline-block max-w-full break-all font-serif italic">
    <InventoryTypeGlyph kind="cookie" className="mr-1 inline-block size-3 align-[-0.125em]" />
    {name}
  </code>;
}

function formatFixturePageNames(text: string) {
  return text.split(urlTextPattern).map((part, index) => index % 2 === 0
    ? part.replace(/\bA[ _]+([Cc]lean|[Dd]irty)\b/g, (_, page: string) => page.toLowerCase() + ".html")
    : part).join("");
}

function criterionScopeLabel(rule: Rule, scanPageCount?: number) {
  const scope = rule.scope?.trim();
  if (!scope) return "Scope not recorded";

  const text = formatFixturePageNames(scope).toLowerCase();
  const partial = text.match(/\b(\d+) of (\d+) pages?\b/);
  const count = text.match(/\b(\d+|three|six) (?:scanned |fixture )?pages\b/)?.[1];
  const scopedCount = count === "three" ? 3 : count === "six" ? 6 : Number(count);
  if (/\ball (?:(?:three|six|\d+) )?(?:scanned |fixture )?pages\b|\ball six page observations\b/.test(text)) return "All scanned pages";
  if (partial) return `${partial[1]} of ${partial[2]} pages`;
  if (Number.isInteger(scopedCount) && scopedCount > 0) {
    return scopedCount === scanPageCount ? "All scanned pages" : `${scopedCount} pages`;
  }

  const names = new Set(text.match(/\b(?:clean|dirty)\.html\b/g));
  const starter = /\b(?:starting[ -]page|starter(?:[ -]page)?|homepage)\b/.test(text);
  if (/\b(?:tested|affected|observed) pages\b|\bpage cookies\b/.test(text)) return "Selected pages";
  const pageCount = names.size + Number(starter);
  if (pageCount > 1) return scanPageCount && pageCount <= scanPageCount ? `${pageCount} of ${scanPageCount} pages` : `${pageCount} pages`;
  if (names.size === 1) return [...names][0]!;
  if (/\b(?:privacy notice|governing notice|linked notice|shared policy)\b/.test(text) ||
    rule.evidenceItems.length > 0 && rule.evidenceItems.every(item => item.pointer.startsWith("/policySurfaceObservations/"))) {
    return /\bforms\b|\bfixture endpoints\b/.test(text) ? "Notice + forms" : "Privacy notice";
  }
  if (starter) return "Starter only";
  if (/cross-page reject|measured consent journeys|saved service choices/.test(text)) return "Consent journeys";
  if (/\b(?:contact|upload|form-consent) forms?\b|\bform-consent flows\b/.test(text)) {
    return text.includes("upload") ? "Upload forms" : "Contact forms";
  }
  return formatFixturePageNames(scope);
}

function partialPageScopeDetail(rule: Rule, scopeLabel: string) {
  const count = /^(\d+) of (\d+) pages$/.exec(scopeLabel);
  if (!count || Number(count[1]) >= Number(count[2]) || !rule.scope) return;

  const detail = formatFixturePageNames(rule.scope).split(/\s*·\s*/)
    .filter(part => part && part.toLowerCase() !== scopeLabel)
    .join(" · ");
  if (/^(?:clean|dirty)\.html and (?:clean|dirty)\.html$/i.test(detail)) {
    if (rule.id === "CM-013") return `Withdrawal tested on ${detail}`;
    if (rule.id === "CO-013") return `Post-withdrawal requests checked on ${detail}`;
  }
  return detail;
}

function makeEvidenceFormatter(cookieNames: string[]): FormatEvidenceText {
  const escapedNames = [...new Set(cookieNames)]
    .sort((first, second) => second.length - first.length)
    .map(name => name.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"));
  const cookiePattern = escapedNames.length
    ? new RegExp("(?<![\\w-])(" + escapedNames.join("|") + ")(?![\\w-])")
    : null;

  return text => formatFixturePageNames(text).split(urlTextPattern).map((part, index) => {
    if (index % 2 === 0) {
      return cookiePattern ? part.split(cookiePattern).map((token, tokenIndex) =>
        tokenIndex % 2 === 0 ? token : <CookieName key={tokenIndex} name={token} />
      ) : part;
    }
    const url = part.replace(/[.,;:!?\]}]+$/, "");
    return <span key={index}><code className="break-all font-mono italic">{url}</code>{part.slice(url.length)}</span>;
  });
}

const percent = (fraction: number) => Math.round(fraction * 100) + "%";

function axisResults(rules: Rule[]) {
  const applicable = rules.filter(rule => rule.result !== "Not applicable");
  const decided = applicable.filter(rule => rule.result !== "Unassessed");
  const direct = applicable.filter(rule => rule.coverage === "direct").length;
  const review = applicable.filter(rule => rule.coverage === "review").length;
  const passed = decided.filter(rule => rule.result === "Met");
  const critical = decided.filter(rule => rule.result === "Critical failure").length;
  const score = decided.length ? passed.reduce((sum, rule) => sum + rule.weight, 0) : null;
  return {
    score, direct, review, assessed: decided.length, total: applicable.length,
    passed: passed.length, failed: decided.length - passed.length - critical, critical,
    notApplicable: rules.length - applicable.length,
  };
}

function axisResultLabel(axis: Area["axes"][number], result: ReturnType<typeof axisResults>) {
  if (!result.total) return "Not applicable";
  if (result.score !== null) return percent(result.score);
  return axis.assessmentNote?.status === "no_versions_verified" ? "None observed" : "Unassessed";
}

function RadarPlot({ area }: { area: Area }) {
  const center = [160, 110] as const;
  const point = (index: number, value: number): [number, number] => {
    const angle = index * 2 * Math.PI / area.axes.length - Math.PI / 2;
    return [center[0] + Math.cos(angle) * 73 * value, center[1] + Math.sin(angle) * 73 * value];
  };
  const coords = (index: number, value: number) => point(index, value).join(",");
  const metrics = area.axes.map(axis => axisResults(axis.rules));
  const audit = { name: "Audit results", color: auditColor, values: metrics.map(axis => axis.score), width: 4.3 };
  const series: { name: string; color: string; values: (number | null)[]; width: number; dash?: string }[] = [
    audit,
    { name: "Direct evidence", color: directColor, values: metrics.map(axis => axis.total ? axis.direct / axis.total : null), width: 2.6 },
    { name: "Direct evidence plus needs review", color: reviewColor, values: metrics.map(axis => axis.total ? (axis.direct + axis.review) / axis.total : null), dash: "4 4", width: 1.6 },
  ];
  const segments = (values: (number | null)[], fill = false) => values.map((value, index) => {
    const next = (index + 1) % values.length;
    const end = values[next];
    if (value === null || end === null || end === undefined) return "";
    const startPoint = coords(index, value), endPoint = coords(next, end);
    return fill ? `M${center.join(",")}L${startPoint} ${endPoint}Z` : `M${startPoint}L${endPoint}`;
  }).join("");

  return <svg viewBox="0 0 320 225" className="mx-auto block w-full max-w-[24rem]" role="img" aria-label={`${area.name} spider graph`}>
    <desc>{area.axes.map((axis, index) => {
      const readouts = series.map(({ name, values }) => {
        const value = values[index];
        const result = metrics[index]!;
        const label = typeof value === "number" ? percent(value)
          : name === "Audit results" ? axisResultLabel(axis, result) : "Not applicable";
        return `${name}: ${label}`;
      });
      return `${axis.name}, ${readouts.join(", ")}`;
    }).join(". ")}</desc>
    {[.25, .5, .75, 1].map(level => <polygon key={level} points={area.axes.map((_, index) => coords(index, level)).join(" ")} fill="none" stroke="#dbe5ee" />)}
    <path d={segments(audit.values, true)} fill={auditColor} fillOpacity=".22" />
    {area.axes.map((axis, index) => {
      const [x, y] = point(index, 1);
      const [labelX, labelY] = point(index, 1.16);
      return <g key={axis.name}>
        <line x1={center[0]} y1={center[1]} x2={x} y2={y} stroke="#dbe5ee" />
        <text x={labelX} y={labelY} textAnchor={Math.abs(x - center[0]) < 10 ? "middle" : x > center[0] ? "start" : "end"} dominantBaseline="middle" fill="#475569" fontSize="11">
          {axis.label}{metrics[index]?.total && metrics[index]?.score === null ? " ×" : ""}
        </text>
      </g>;
    })}
    {series.map(line => <g key={line.name} data-radar-series={line.name}>
      <path d={segments(line.values)} fill="none" stroke={line.color} strokeWidth={line.width} strokeDasharray={line.dash} />
      {line.values.map((value, index) => {
        if (value === null) return null;
        const [x, y] = point(index, value);
        if (line.color === auditColor) return <rect key={index} x={x - 3.6} y={y - 3.6} width="7.2" height="7.2" rx="1" fill={line.color} />;
        return <circle key={index} cx={x} cy={y} r={line.dash ? 5 : 2.7} fill={line.dash ? "none" : line.color} stroke={line.color} />;
      })}
    </g>)}
    <text x={center[0]} y="218" textAnchor="middle" fill="#475569" fontSize="11">0% center · 100% outer ring</text>
  </svg>;
}

function RuleObservation({ item, evidenceScanId, showFailure, formatEvidenceText }: {
  item: Rule["evidenceItems"][number]; evidenceScanId: string; showFailure: boolean;
  formatEvidenceText: FormatEvidenceText;
}) {
  const [jsonOpen, setJsonOpen] = useState(false);
  const payload = jsonOpen ? JSON.stringify({
    scanId: evidenceScanId,
    receiptPointer: item.pointer,
    observation: item.observation,
  }, null, 2) : "";
  return <li>
    <details data-evidence-no-auto-open="" onToggle={event => setJsonOpen(event.currentTarget.open)}
      className={`group/observation rounded border ${showFailure ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-white"}`}>
      <summary className={`cursor-pointer rounded px-2 py-1.5 ${showFailure ? "text-rose-900" : "text-slate-700"}`}>
        {showFailure ? <span className="sr-only">Failure evidence. </span> : null}
        {formatEvidenceText(item.label)} <span className={`whitespace-nowrap ${showFailure ? "text-rose-800" : "text-sky-800"}`}>· JSON evidence</span>
        {item.summary ? <span className={`ml-3 line-clamp-2 text-[11px] group-open/observation:line-clamp-none ${showFailure ? "text-rose-800" : "text-slate-600"}`}>{formatEvidenceText(item.summary)}</span> : null}
      </summary>
      {jsonOpen ? <div className="relative mx-2 mb-2 min-w-0 rounded bg-slate-50">
        <CopyJsonButton payload={payload} label={`Copy JSON evidence for ${formatFixturePageNames(item.label)}`} />
        <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all p-2 pr-10 text-[11px]">{payload}</pre>
      </div> : null}
    </details>
  </li>;
}

const visibleObservationLimit = 3;

function RuleObservations({ rule, evidenceScanId, failed, formatEvidenceText }: {
  rule: Rule; evidenceScanId: string; failed: boolean; formatEvidenceText: FormatEvidenceText;
}) {
  const items = rule.evidenceItems;
  const scroll = items.length > visibleObservationLimit;
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [visibleHeight, setVisibleHeight] = useState<number>();

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!scroll || !list) return;
    const visibleItems = Array.from(list.children).slice(0, visibleObservationLimit);
    const lastItem = visibleItems.at(-1);
    if (!lastItem) return;
    const measure = () => {
      const height = lastItem.getBoundingClientRect().bottom - list.getBoundingClientRect().top;
      if (height > 0) setVisibleHeight(Math.ceil(height));
    };
    const resize = new ResizeObserver(measure);
    visibleItems.forEach(item => resize.observe(item));
    measure();
    return () => resize.disconnect();
  }, [items, scroll]);

  const list = <ul ref={listRef} className="space-y-1">
    {items.map(item => <RuleObservation key={`${item.label}:${item.pointer}`} item={item} evidenceScanId={evidenceScanId}
      showFailure={failed && item.supportsFailure === true} formatEvidenceText={formatEvidenceText} />)}
  </ul>;

  return <div className="group/scroll mt-1.5">
    {scroll ? <>
      <div ref={scrollRef} role="region" aria-label={`JSON evidence for ${rule.id}`} tabIndex={0}
        style={visibleHeight ? { maxHeight: `min(${visibleHeight}px, 16rem)` } : undefined}
        className="max-h-64 overflow-y-auto overscroll-contain rounded-sm [scrollbar-gutter:stable] focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
        {list}
      </div>
      <TableScrollHint scrollRef={scrollRef} noun="JSON evidence" />
    </> : list}
  </div>;
}

function AuditRuleSection({ title, children }: { title: ReactNode; children: ReactNode }) {
  return <details data-evidence-no-auto-open="" className="group/subsection rounded border border-slate-200">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded px-2 py-1.5 font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-700 [&::-webkit-details-marker]:hidden">
      <span>{title}</span>
      <span aria-hidden="true" className="-mt-1 size-1.5 shrink-0 rotate-45 border-b border-r border-slate-500 group-open/subsection:mt-1 group-open/subsection:rotate-[225deg]" />
    </summary>
    <div className="px-2 pb-2">{children}</div>
  </details>;
}

function CatalogEvidence({ pages, formatEvidenceText }: {
  pages: NonNullable<Rule["catalogPages"]>;
  formatEvidenceText: FormatEvidenceText;
}) {
  return <AuditRuleSection title="Cookie and request observations before choice">
    <p className="mt-1 text-slate-600">Items needing review include page loads and scripts with an unclassified purpose.</p>
    <ul className="mt-2 space-y-2">
      {pages.map(page => <li key={page.id} className="rounded border border-slate-200 p-2">
        <p className="font-semibold">{formatEvidenceText(page.label)}</p>
        {(["match", "review"] as const).map(status => {
          const items = page.items.filter(item => item.status === status);
          return <div key={status} className="mt-1.5">
            <p className={status === "match" ? "font-medium text-teal-900" : "font-medium text-amber-900"}>
              {status === "match" ? "Matched non-essential catalog" : "Needs classification review"}
            </p>
            {items.length ? <ul className="ml-4 list-disc">
              {items.map(item => <li key={item.id} title={item.source.resource}>
                <span className="text-slate-600">{item.kind === "cookie" ? "Cookie" : "Request"}</span>{" · "}
                {item.kind === "cookie" ? <CookieName name={item.name} /> : <code className="break-all font-mono italic">{item.name}</code>}
                {item.vendor ? ` · ${item.vendor}` : ""}
                {item.purpose ? ` · ${item.purpose.replaceAll("_", " ")}` : ""}
              </li>)}
            </ul> : <p className="text-slate-600">None in the retained inventory.</p>}
          </div>;
        })}
      </li>)}
    </ul>
  </AuditRuleSection>;
}

function AuditRule({ rule, evidenceScanId, scanPageCount, formatEvidenceText }: {
  rule: Rule; evidenceScanId: string; scanPageCount?: number; formatEvidenceText: FormatEvidenceText;
}) {
  const criticalFailure = rule.result === "Critical failure";
  const failed = rule.result === "Failed" || criticalFailure;
  const resultLabel = criticalFailure ? "Critical failure (KO)" : rule.result === "Failed" ? "Fail" : rule.result;
  const indicator = ruleResultIndicator[rule.result];
  const { guide, verifiability } = rule;
  const showRevisionIcon = hasWorkbookRevision(guide);
  const scopeLabel = criterionScopeLabel(rule, scanPageCount);
  const scopeDetail = partialPageScopeDetail(rule, scopeLabel);
  return <li className="border-l-2 border-slate-200">
    <details data-evidence-no-auto-open="" className="group/rule">
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_0.5rem] items-center gap-x-2 rounded px-2 py-1.5 focus-visible:outline-2 focus-visible:outline-sky-700 [&::-webkit-details-marker]:hidden">
        <span className="font-medium">
          <span className="mr-1.5 whitespace-nowrap font-mono text-slate-600">
            {rule.id}{showRevisionIcon ? <WorkbookRevisionIcon /> : null}
          </span>{rule.title}
          {verifiability ? <VerifiabilityBadge kind={verifiability.kind} /> : null}
        </span>
        <span role="img" aria-label={resultLabel} title={resultLabel}
          className={`row-span-2 inline-flex h-5 min-w-7 items-center justify-center rounded border px-1 text-[11px] font-semibold leading-none ${indicator.className}`}>
          {indicator.symbol}
        </span>
        <span aria-hidden="true" className="-mt-1 row-span-2 size-1.5 rotate-45 border-b border-r border-slate-500 group-open/rule:mt-1 group-open/rule:rotate-[225deg]" />
        <span className="col-start-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-600">
          <span>{evidenceStatus[rule.coverage]}</span>
          <span className={`inline-block max-w-full rounded border px-1.5 text-[10px] font-medium leading-4 ${rule.scope?.trim()
            ? "border-sky-200 bg-sky-50 text-sky-900" : "border-slate-300 bg-slate-100 text-slate-700"}`}
            title={rule.scope ? formatFixturePageNames(rule.scope) : undefined}>
            <span className="sr-only">Evidence scope </span>{formatEvidenceText(scopeLabel)}
          </span>
          {scopeDetail ? <span className="min-w-0 text-[11px]">{formatEvidenceText(scopeDetail)}</span> : null}
        </span>
      </summary>
      <div className="space-y-1.5 px-2 pb-2 pt-1 leading-relaxed">
        <AuditRuleSection title={<>Workbook criterion{showRevisionIcon ? <WorkbookRevisionIcon /> : null}</>}>
          <p className="text-[11px] text-slate-600">{guide.sheet} · row {guide.row}{guide.guideRow ? ` · Scoring Guide row ${guide.guideRow}` : ""}</p>
          {guide.revision ? <div className="mt-2 overflow-hidden rounded border border-rose-200">
            <div className="bg-rose-50 p-2 text-rose-900">
              <p className="font-semibold">Original wording</p>
              <p className="mt-1">{formatEvidenceText(guide.criterion)}</p>
              {guide.revision.originalAnswer && <p className="mt-1 font-medium">{guide.revision.originalAnswer}</p>}
            </div>
            <div className="border-t border-rose-200 bg-white p-2 text-slate-900">
              <p className="font-semibold">Proposed wording</p>
              <p className="mt-1">{formatEvidenceText(guide.revision.criterion)}</p>
              {guide.revision.notApplicable && <p className="mt-1">{guide.revision.notApplicable}</p>}
              {guide.revision.proposedAnswer && <p className="mt-1 font-medium">{guide.revision.proposedAnswer}</p>}
            </div>
          </div> : <p className="mt-1">{formatEvidenceText(guide.criterion)}</p>}
          {guide.revision && guide.guideRow ? <p className="mt-2 font-medium">Original scoring guide</p> : null}
          {guide.guideRow ? <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1">
            <dt className="font-medium">Yes</dt><dd>{formatEvidenceText(guide.yes ?? "")}</dd>
            <dt className="font-medium">No</dt><dd>{formatEvidenceText(guide.no ?? "")}</dd>
            <dt className="font-medium">Not applicable</dt><dd>{formatEvidenceText(guide.notApplicable ?? "")}</dd>
          </dl> : null}
          {guide.scoringClarification ? <div className="mt-2 rounded border border-amber-200 bg-amber-50 p-2 text-slate-900">
            <p className="font-semibold text-amber-900">Local scoring guide clarification<WorkbookRevisionIcon /></p>
            <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1">
              <dt className="font-medium">Failed</dt><dd>{formatEvidenceText(guide.scoringClarification.failed)}</dd>
              <dt className="font-medium">Unassessed</dt><dd>{formatEvidenceText(guide.scoringClarification.unassessed)}</dd>
            </dl>
          </div> : null}
        </AuditRuleSection>
        {verifiability ? <AuditRuleSection title={verifiability.kind === "automatic" && (guide.revision || ["CM-001", "CM-003", "CM-009", "CM-012", "CM-013", "CM-015", "CO-002", "DSE-002"].includes(rule.id)) ? <>Assumption for<VerifiabilityBadge kind="automatic" /></>
            : verifiability.kind === "automatic" ? "How this criterion can be assessed"
            : verifiability.kind === "manual" ? "What to verify manually"
            : <>Gap to make this<VerifiabilityBadge kind="automatic" /></>}>
          <p className="mt-1">{formatEvidenceText(verifiability.basis)}</p>
        </AuditRuleSection> : null}
        <AuditRuleSection title={verifiability?.kind === "manual" ? "Evidence for manual review" : "How the scan supports this result"}>
          {rule.scope ? <p className="mb-1 text-[11px] text-slate-600"><span className="font-medium">Evidence scope</span>
            {" · "}{formatEvidenceText(rule.scope)}</p> : null}
          <p className="mt-1 text-black">{formatEvidenceText(rule.evidence)}</p>
          {rule.evidenceDetails ? <details data-evidence-no-auto-open="" className="mt-1 text-xs text-slate-700">
            <summary className="w-fit cursor-pointer rounded py-0.5 font-medium text-sky-800 hover:underline focus-visible:outline-2 focus-visible:outline-sky-700">More detail</summary>
            <p className="mt-1">{formatEvidenceText(rule.evidenceDetails)}</p>
          </details> : null}
          {rule.evidenceItems.length ? <RuleObservations rule={rule} evidenceScanId={evidenceScanId}
            failed={failed} formatEvidenceText={formatEvidenceText} /> : null}
        </AuditRuleSection>
        {rule.catalogPages?.length ? <CatalogEvidence pages={rule.catalogPages} formatEvidenceText={formatEvidenceText} /> : null}
      </div>
    </details>
  </li>;
}

function AuditAxis({ axis, evidenceScanId, scanPageCount, formatEvidenceText }: {
  axis: Area["axes"][number]; evidenceScanId: string; scanPageCount?: number; formatEvidenceText: FormatEvidenceText;
}) {
  const result = axisResults(axis.rules);
  const score = result.score === null ? null : Math.round(result.score * 100);

  return <details data-evidence-no-auto-open="" className="group/axis border-t border-slate-100">
    <summary className={`grid min-h-11 cursor-pointer list-none ${axisColumns} items-center gap-x-2 rounded px-2 py-2 text-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-sky-700 [&::-webkit-details-marker]:hidden`}>
      <span className="font-medium">{axis.name}{axis.rules.some(rule => hasWorkbookRevision(rule.guide)) ? <WorkbookRevisionIcon /> : null}</span>
      <span className="flex justify-center text-center text-xs text-slate-600">
        {score === null ? axisResultLabel(axis, result) : <ReportScoreDoughnut score={score} size="medium" label={`Score ${score} out of 100`} />}
      </span>
      <span className="grid min-w-12 gap-1 text-center text-xs tabular-nums text-slate-600">
        {result.total ? <span title="Direct evidence">
          <span className="sr-only">Direct evidence </span>{result.direct}/{result.total}
        </span> : "—"}
        {result.total > 0 ? <span aria-hidden="true" className="mx-auto flex h-1 w-12 overflow-hidden rounded-full bg-slate-200">
          <span style={{ width: percent(result.direct / result.total), background: directColor }} />
          <span style={{ width: percent(result.review / result.total), background: "#a4bbcf" }} />
        </span> : null}
      </span>
      <span aria-hidden="true" className="-mt-1 block size-1.5 rotate-45 border-b border-r border-slate-500 group-open/axis:mt-1 group-open/axis:rotate-[225deg]" />
      {result.assessed || result.notApplicable || result.review ? <span className="col-span-3 text-xs text-slate-600">
        {result.score !== null && result.assessed < result.total ? "Provisional · " : ""}
        {result.assessed > 0 ? <>
          {result.passed} pass
          {result.failed > 0 || result.critical === 0 ? <>
            {", "}<span className={result.failed ? "font-medium text-rose-800" : undefined}>{result.failed} fail</span>
          </> : null}
          {result.critical > 0 ? <>
            {", "}<span className="inline-block whitespace-nowrap font-medium text-rose-800">
              {result.critical} Critical {result.critical === 1 ? "failure" : "failures"}<KnockoutBadge />
            </span>
          </> : null}
        </> : null}
        {result.notApplicable ? `${result.assessed ? " · " : ""}${result.notApplicable} not applicable` : ""}
        {result.review ? `${result.assessed || result.notApplicable ? " · " : ""}${result.review} for review` : ""}
      </span> : null}
    </summary>
    {axis.assessmentNote && result.score === null && result.total > 0
      ? <p className="px-2 pb-1 pt-1 text-xs text-slate-600">{formatEvidenceText(axis.assessmentNote.detail)}</p> : null}
    <ul className="space-y-2 px-2 pb-3 pt-1 text-xs">
      {axis.rules.map(rule => <AuditRule key={rule.id} rule={rule} evidenceScanId={evidenceScanId} scanPageCount={scanPageCount} formatEvidenceText={formatEvidenceText} />)}
    </ul>
  </details>;
}

export function LocalAuditSpiderGraphs({ snapshot, reportScanId }: {
  snapshot: LocalAuditRadarSnapshot;
  reportScanId: string;
}) {
  const separateCapture = reportScanId !== snapshot.evidenceScanId;
  const formatEvidenceText = makeEvidenceFormatter(snapshot.cookieNames ?? []);

  return <section id="audit-spider-graphs" aria-labelledby="audit-spider-graphs-title" className="scroll-mt-6 border-t border-zinc-200 bg-white py-5">
    <details open data-evidence-no-auto-open="" className="group/graphs">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded focus-visible:outline-2 focus-visible:outline-sky-700 [&::-webkit-details-marker]:hidden">
        <div>
          <h2 id="audit-spider-graphs-title" className="text-xl font-semibold">Audit results and evidence</h2>
          <p className="mt-1 text-sm text-slate-600">
            {separateCapture ? "Local preview using a separate saved six-page ErgoVeritas localhost scan."
              : `Evidence from this localhost scan · ${snapshot.pageCount ?? 6} pages`}
          </p>
        </div>
        <span aria-hidden="true" className="mr-1 mt-2.5 size-2 shrink-0 rotate-45 border-b border-r border-slate-500 group-open/graphs:rotate-[225deg]" />
      </summary>
      {snapshot.focusedCriterionIds ? <div className="mt-3 space-y-3">
        {snapshot.areas.map(area => <article key={area.name} className="rounded-xl border border-slate-200 p-3 sm:p-4">
          <h3 className="font-semibold">{area.name}</h3>
          <ul className="mt-2 space-y-2 text-xs">
            {area.axes.flatMap(axis => axis.rules).map(rule => <AuditRule key={rule.id} rule={rule}
              evidenceScanId={snapshot.evidenceScanId} scanPageCount={snapshot.pageCount} formatEvidenceText={formatEvidenceText} />)}
          </ul>
        </article>)}
      </div> : <>
      <div className="mb-4 mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        <span><span aria-hidden="true" className="mr-1.5 inline-block h-2 w-4 border-t-2 border-rose-800 bg-rose-100" />Audit results</span>
        <span>× No assessed rules</span>
        <span><span aria-hidden="true" className="mr-1.5 inline-block w-4 align-middle border-t-2 border-teal-700" />Direct evidence</span>
        <span><span aria-hidden="true" className="mr-1.5 inline-block w-4 align-middle border-t-2 border-dashed border-sky-800" />Direct evidence + needs review</span>
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {snapshot.areas.map(area => <article key={area.name} className="min-w-0 rounded-xl border border-slate-200 p-3 sm:p-4">
          <h3 className="font-semibold">{area.name}</h3>
          {area.scope ? <p className="mt-1 text-xs text-slate-600">{formatEvidenceText(area.scope)}</p> : null}
          <RadarPlot area={area} />
          <div className={`grid ${axisColumns} gap-x-2 px-2 pb-1 text-xs text-slate-600`} aria-hidden="true">
            <span>Axis</span><span className="text-center">Score</span><span className="text-center">Evidence</span>
          </div>
          {area.axes.map(axis => <AuditAxis key={axis.name} axis={axis} evidenceScanId={snapshot.evidenceScanId} scanPageCount={snapshot.pageCount}
            formatEvidenceText={formatEvidenceText} />)}
        </article>)}
      </div>
      </>}
    </details>
  </section>;
}
