"use client";

import { isServerScanFrom, type ServerScanFrom } from "@website-signal-risk-scanner/shared/scan-location";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  homepageAudienceText,
  homepageHeroText,
  parseHomepageLocation,
  resolveSampleScanFrom,
  type HomepageLocation,
} from "../../lib/marketing/homepage-location";

type HomepageScanPreferences = {
  scanFrom: ServerScanFrom;
  manualScanFrom: ServerScanFrom | null;
  location: HomepageLocation;
  locationOverride: HomepageLocation | null;
  selectScanFrom: (value: ServerScanFrom) => void;
};

const Preferences = createContext<HomepageScanPreferences | null>(null);

export function useHomepageScanPreferences() {
  return useContext(Preferences);
}

export function HomepageScanPreferencesProvider({ children }: { children: ReactNode }) {
  const [scanFrom, setScanFrom] = useState<ServerScanFrom>("eu_ie");
  const [manualScanFrom, setManualScanFrom] = useState<ServerScanFrom | null>(null);
  const [location, setLocation] = useState<HomepageLocation>("EU");
  const [locationOverride, setLocationOverride] = useState<HomepageLocation | null>(null);
  const manuallySelected = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let countryDefault: "california" | "eu_ie" | null = null;
    let countryLocation: HomepageLocation = "EU";
    function applyLocation() {
      const override = parseHomepageLocation(new URLSearchParams(window.location.search).get("loc"));
      setLocationOverride(override);
      setLocation(override ?? countryLocation);
      if (!manuallySelected.current) {
        setScanFrom(resolveSampleScanFrom({
          locationOverride: override,
          countryDefault,
          detectedLocation: countryLocation,
        }));
      }
      return override;
    }
    const override = applyLocation();
    window.addEventListener("popstate", applyLocation);
    const timeout = window.setTimeout(() => controller.abort(), 1_500);
    // The URL override also works with a signed-in browser, without changing auth.
    if (!override) {
      void fetch("/api/public/scan-defaults", {
        cache: "no-store", credentials: "same-origin", signal: controller.signal,
      }).then(async response => {
        if (!response.ok) return;
        const payload: unknown = await response.json();
        if (!active || !payload || typeof payload !== "object") return;
        const suggested = "scanFrom" in payload ? payload.scanFrom : null;
        const locationHint = parseHomepageLocation("homepageLocation" in payload ? payload.homepageLocation : null);
        if (suggested === "california" || suggested === "eu_ie") countryDefault = suggested;
        // Older endpoint responses supply only scanFrom during a rolling deploy.
        countryLocation = locationHint ?? (countryDefault === "california" ? "US" : "EU");
        applyLocation();
      }).catch(() => { /* An unavailable hint keeps Ireland. */ })
        .finally(() => window.clearTimeout(timeout));
    }
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
      window.removeEventListener("popstate", applyLocation);
    };
  }, []);

  function selectScanFrom(value: ServerScanFrom) {
    if (!isServerScanFrom(value)) return;
    manuallySelected.current = true;
    setManualScanFrom(value);
    setScanFrom(value);
  }

  return <Preferences.Provider value={{ scanFrom, manualScanFrom, location, locationOverride, selectScanFrom }}>
    {children}
  </Preferences.Provider>;
}

export function HomepageHeroCopy() {
  const location = useHomepageScanPreferences()?.location ?? "EU";
  return <p className="text-base leading-7 text-slate-300 sm:text-xl sm:leading-8">{homepageHeroText(location)}{" "}<strong className="font-semibold text-sky-200">For DPOs, web agencies and developers.</strong></p>;
}

export function HomepageHeroAudience() {
  const location = useHomepageScanPreferences()?.location ?? "EU";
  return <p className="max-w-[600px] text-xs leading-5 text-slate-400">{homepageAudienceText(location)}</p>;
}
