export const ANALYTICS_CONSENT_STORAGE_KEY = "certscore:analytics-consent:v1";
export const KLARO_CONSENT_STORAGE_KEY = "certscore:cookie-preferences:v1";
export const CALIFORNIA_ANALYTICS_ID = "G-MPWCKS9H9V";
export const GOOGLE_ANALYTICS_SERVICE = "google-analytics";
export const GOOGLE_ANALYTICS_ID = "G-B6TQVX35ZB";
export const ANALYTICS_CONSENT_CHANGE_EVENT = "certscore:analytics-consent-change";
export const PILOT_REDDIT_CONSENT_KEY = "certscore:pilot-reddit-measurement:v1";

export type AnalyticsConsentChoice = "granted" | "denied";

export type GoogleConsentModeState = {
  ad_personalization: AnalyticsConsentChoice;
  ad_storage: AnalyticsConsentChoice;
  ad_user_data: AnalyticsConsentChoice;
  analytics_storage: AnalyticsConsentChoice;
};

export function getGoogleConsentModeState(choice: AnalyticsConsentChoice): GoogleConsentModeState {
  return {
    ad_personalization: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    analytics_storage: choice
  };
}

export function isConsentSurfaceExcluded(pathname: string) {
  return pathname === "/pilot30/activate" || pathname === "/black-friday/activate" || pathname.startsWith("/calibration/");
}

export function isAnalyticsBlocked(pathname: string, gpc: boolean) {
  return isConsentSurfaceExcluded(pathname) || (gpc && (pathname === "/pilot30" || pathname.startsWith("/black-friday")));
}
