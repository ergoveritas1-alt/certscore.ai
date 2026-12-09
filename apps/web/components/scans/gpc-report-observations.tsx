import type { GpcReportSignal } from "../../lib/scans/gpc-report-observations";
import { formatReportSeconds } from "../../lib/scans/report-time";
import { gpcRequestCategories, type GpcRequestWindow } from "../../lib/scans/gpc-request-window";

const countLabel = (value: number) => value.toLocaleString("en-US");

export function GpcRequestBars({ comparison }: { comparison: GpcRequestWindow }) {
  const visits = [
    { label: "Baseline", field: "baselineRequests", colors: ["bg-slate-500", "bg-slate-400"] },
    { label: "GPC enabled", field: "gpcRequests", colors: ["bg-sky-700", "bg-sky-500"] },
  ] as const;
  const bars = visits.map(visit => ({
    label: visit.label,
    segments: gpcRequestCategories.map(([key, label], index) => ({
      label, count: comparison.activity[key][visit.field], color: visit.colors[index],
    })),
  }));
  const scale = Math.max(1, ...bars.map(bar => bar.segments.reduce((sum, segment) => sum + segment.count, 0)));

  return <figure className="rounded-xl bg-slate-50 p-3 sm:p-4" aria-label="Request counts by category">
    <figcaption className="mb-2 text-xs text-slate-600">Classified requests in the first {formatReportSeconds(comparison.durationMs)} after document commit on each visit.</figcaption>
    <ul className="space-y-3">
      {bars.map(visit => <li key={visit.label}>
        <p className="font-semibold text-slate-800">{visit.label}</p>
        <div aria-hidden="true" className="mt-1 flex h-2 overflow-hidden rounded-full bg-slate-200">
          {visit.segments.map(({ label, count, color }) =>
            <div key={label} className={color} style={{ width: `${count / scale * 100}%` }} />
          )}
        </div>
        <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
          {visit.segments.map(({ label, count, color }) => <div key={label} className="flex items-center gap-1.5">
            <dt className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${color}`} />
              {label}
            </dt>
            <dd className="font-semibold tabular-nums text-slate-950">{countLabel(count)}</dd>
          </div>)}
        </dl>
      </li>)}
    </ul>
  </figure>;
}

export function GpcSignalReadbacks({ received, compact = false }: { received: boolean; compact?: boolean }) {
  const readbacks = [
    { label: "Browser", value: "GPC on" },
    { label: "Request", value: "Sec-GPC: 1" },
    ...(received ? [{ label: "Site", value: "GPC received" }] : []),
  ];
  return <ul aria-label="Signal delivery and site readback" className="flex flex-wrap gap-1.5">
    {readbacks.map(({ label, value }) => <li key={label} className={`flex items-center rounded-lg bg-slate-50 px-2 ${compact ? "gap-1 py-1 text-[11px] leading-tight" : "min-w-[7rem] flex-1 gap-1.5 py-1.5 leading-4"}`}>
      <span aria-hidden="true" className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-sky-100 text-[11px] font-semibold text-sky-800">✓</span>
      <span><span className="block text-slate-600">{label}</span><strong className="block text-slate-950">{value}</strong></span>
    </li>)}
  </ul>;
}

export function GpcSignalEvidence({ signal }: { signal: GpcReportSignal }) {
  return <section aria-label="Verified GPC observations" className="space-y-2">
    <GpcSignalReadbacks received={signal.received} />
    {signal.headerCount !== undefined && <p>{countLabel(signal.headerCount)} captured requests carried <code>Sec-GPC: 1</code>.</p>}
    {signal.choices.length > 0 && <dl className={`grid overflow-hidden rounded-lg border border-slate-200 ${signal.choices.length === 2 ? "grid-cols-2 divide-x divide-slate-200" : ""}`}>
      {signal.choices.map(({ label, optedOut }) => <div key={label} className={`flex flex-wrap items-baseline gap-x-2 px-2.5 py-1 leading-4 ${optedOut ? "bg-emerald-50/70" : "bg-slate-50"}`}>
        <dt>{label}</dt><dd className={optedOut ? "font-semibold text-emerald-800" : "font-semibold text-slate-950"}>{optedOut ? "Opted out" : "Opt-out unset"}</dd>
      </div>)}
    </dl>}
    {(signal.registeredProvider || signal.visibleAcknowledgment) && <dl className="flex flex-wrap gap-x-6 gap-y-2 border-y border-slate-200 py-2">
      {signal.registeredProvider && <div><dt>GPP registered provider</dt><dd className="font-semibold text-slate-950">{signal.registeredProvider}</dd></div>}
      {signal.visibleAcknowledgment && <div><dt>Visible GPC acknowledgment</dt><dd className="font-semibold text-slate-950">Observed</dd></div>}
    </dl>}
  </section>;
}
