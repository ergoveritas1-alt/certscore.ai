import type { ReactNode } from "react";

export function AuditResultsSection({ summary, children }: { summary: string; children: ReactNode }) {
  return <section id="audit-spider-graphs" aria-labelledby="audit-spider-graphs-title" className="scroll-mt-6 border-t border-zinc-200 bg-white py-5 print:hidden">
    <details open data-evidence-no-auto-open="" className="group/graphs">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded focus-visible:outline-2 focus-visible:outline-sky-700 [&::-webkit-details-marker]:hidden">
        <div>
          <h2 id="audit-spider-graphs-title" className="text-xl font-semibold">Audit results and evidence</h2>
          <p className="mt-1 text-sm text-slate-600">{summary}</p>
        </div>
        <span aria-hidden="true" className="mr-1 mt-2.5 size-2 shrink-0 rotate-45 border-b border-r border-slate-500 group-open/graphs:rotate-[225deg]" />
      </summary>
      {children}
    </details>
  </section>;
}
