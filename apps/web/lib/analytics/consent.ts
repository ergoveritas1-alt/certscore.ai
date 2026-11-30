"use client";

import { clearCampaignAttribution } from "../attribution/campaign-attribution";
import { SCAN_CONVERSION_STORAGE_KEY } from "./scan-conversion-state";
import {
  ANALYTICS_CONSENT_CHANGE_EVENT,
  GOOGLE_ANALYTICS_SERVICE,
  KLARO_CONSENT_STORAGE_KEY,
  PILOT_REDDIT_CONSENT_KEY,
  isAnalyticsBlocked,
  type AnalyticsConsentChoice
} from "./consent-shared";

export { ANALYTICS_CONSENT_CHANGE_EVENT, type AnalyticsConsentChoice } from "./consent-shared";

declare global {
  interface Window {
    certscoreAnalyticsConsent?: AnalyticsConsentChoice;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function parseKlaroAnalyticsChoice(raw: string | null): AnalyticsConsentChoice | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(decodeURIComponent(raw))?.[GOOGLE_ANALYTICS_SERVICE];
    return value === true ? "granted" : value === false ? "denied" : null;
  } catch {
    return null;
  }
}

export function getStoredAnalyticsConsent(): AnalyticsConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    return parseKlaroAnalyticsChoice(window.localStorage.getItem(KLARO_CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function isAnalyticsBlockedInBrowser() {
  return isAnalyticsBlocked(window.location.pathname, (window.navigator as Navigator & { globalPrivacyControl?: boolean })?.globalPrivacyControl === true);
}

export function hasAnalyticsConsent() {
  return typeof window !== "undefined" && window.certscoreAnalyticsConsent === "granted" && !isAnalyticsBlockedInBrowser();
}

export function applyAnalyticsConsent(choice: AnalyticsConsentChoice, options?: { cleanup?: boolean; explicit?: boolean }) {
  const previous = window.certscoreAnalyticsConsent;
  window.certscoreAnalyticsConsent = choice;

  if (options?.cleanup ?? (choice === "denied")) {
    clearCampaignAttribution();
    try { window.localStorage.removeItem(PILOT_REDDIT_CONSENT_KEY); } catch { /* Storage may be unavailable. */ }
    try { window.sessionStorage.removeItem(SCAN_CONVERSION_STORAGE_KEY); } catch { /* Storage may be unavailable. */ }
  }

  if (previous !== choice || options?.explicit) {
    window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_CHANGE_EVENT, { detail: { choice, explicit: options?.explicit === true } }));
  }
}
