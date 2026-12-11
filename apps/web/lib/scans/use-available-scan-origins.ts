"use client";

import { useEffect, useState } from "react";
import { isServerScanFrom, type ServerScanFrom } from "@website-signal-risk-scanner/shared/scan-location";
import { LEGACY_SCAN_ORIGINS } from "./legacy-scan-origins";

export function useAvailableScanOrigins(load: boolean) {
  const [origins, setOrigins] = useState<readonly ServerScanFrom[]>(LEGACY_SCAN_ORIGINS);

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    void fetch("/api/scan-locations", { signal: controller.signal, cache: "no-store" })
      .then(async response => response.ok ? await response.json() as { origins?: unknown } : undefined)
      .then(result => {
        if (!controller.signal.aborted && Array.isArray(result?.origins) && result.origins.every(isServerScanFrom)) {
          setOrigins(result.origins);
        }
      })
      .catch(() => { /* Keep the current choices if availability cannot be refreshed. */ });
    return () => controller.abort();
  }, [load]);

  return origins;
}
