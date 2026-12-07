"use client";

import type { ReactNode } from "react";
import { TableScrollHint } from "./compact-scroll-hint";
import { useTableRowLimit } from "./use-table-row-limit";

export function JourneyEvidenceTable({ label, rows, children }: { label: string; rows: number; children: ReactNode }) {
  const scroll = rows > 3;
  const viewport = useTableRowLimit(3, 0, scroll);
  return <div className="group/scroll">
    <div ref={viewport.ref} style={viewport.style} role={scroll ? "region" : undefined}
      aria-label={scroll ? label : undefined} tabIndex={scroll ? 0 : undefined}
      className="overflow-auto rounded-md border border-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600">
      {children}
    </div>
    {scroll && <TableScrollHint scrollRef={viewport.ref} noun="resources" />}
  </div>;
}
