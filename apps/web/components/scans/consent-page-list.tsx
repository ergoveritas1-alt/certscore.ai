"use client";

import { useRef, type ReactNode } from "react";
import { TableScrollHint } from "./compact-scroll-hint";

export function ConsentPageList({ count, label, children }: { count: number; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  if (count <= 1) return children;
  const scroll = count > 3;
  return <div className="group/scroll">
    <div ref={ref} role={scroll ? "region" : undefined} aria-label={scroll ? label : undefined} tabIndex={scroll ? 0 : undefined}
      className={`space-y-2 ${scroll ? "max-h-[calc(6.75rem+22px)] overflow-y-auto overscroll-contain [scrollbar-gutter:stable] focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700" : ""}`}>
      {children}
    </div>
    {scroll && <TableScrollHint scrollRef={ref} noun="pages" />}
  </div>;
}
