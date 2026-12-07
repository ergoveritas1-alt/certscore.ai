"use client";

import { createContext, useContext, useRef, type ReactNode } from "react";
import type { FullSiteReportResponse, FullSiteReportPreview } from "../../server/scans/full-site-report";

// Keep the last unfiltered response through the homepage-ready server refresh.
// This lives only in the mounted scan route; it is never shared across visitors.
const ReportContinuity = createContext<{ scanId: string; cacheScope: string; data: FullSiteReportResponse | null; preview: FullSiteReportPreview | null } | null>(null);

export function FullSiteReportContinuity({ scanId, cacheScope, initialData = null, children }: {
  scanId: string; cacheScope: string; initialData?: FullSiteReportResponse | null; children: ReactNode;
}) {
  const snapshot = useRef({ scanId, cacheScope, data: initialData, preview: null as FullSiteReportPreview | null });
  if (snapshot.current.scanId !== scanId || snapshot.current.cacheScope !== cacheScope) snapshot.current = { scanId, cacheScope, data: initialData, preview: null };
  return <ReportContinuity.Provider value={snapshot.current}>{children}</ReportContinuity.Provider>;
}

export function useFullSiteReportContinuity() {
  return useContext(ReportContinuity);
}
