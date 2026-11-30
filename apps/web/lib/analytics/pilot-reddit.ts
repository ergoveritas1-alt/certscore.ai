import { hasAnalyticsConsent } from "./consent";
import { ANALYTICS_CONSENT_CHANGE_EVENT, KLARO_CONSENT_STORAGE_KEY, PILOT_REDDIT_CONSENT_KEY } from "./consent-shared";

export const PILOT_REDDIT_LAYER = "certscorePilotDataLayer";
export const PILOT_REDDIT_LEAD_EVENT = "pilot_application_saved";

declare global {
  interface Window {
    certscorePilotDataLayer?: unknown[];
    certscoreCanRunPilotRedditTag?: () => boolean;
  }
}

export function pilotGtmContainerId(value: string | undefined) {
  return value && /^GTM-[A-Z0-9]+$/.test(value) ? value : undefined;
}

export function pilotGlobalPrivacyControl() {
  return (window.navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

export function getPilotRedditChoice() {
  try {
    return window.localStorage.getItem(PILOT_REDDIT_CONSENT_KEY) === "granted";
  } catch {
    return false;
  }
}

export function savePilotRedditChoice(allowed: boolean) {
  try {
    window.localStorage.setItem(PILOT_REDDIT_CONSENT_KEY, allowed ? "granted" : "denied");
  } catch {
    return;
  }
  updateTagConsent();
}

const pilotParameters: Record<string, RegExp> = {
  utm_source: /^reddit$/,
  utm_medium: /^paid_social$/,
  utm_campaign: /^guided_pro_pilot$/,
  utm_content: /^(gdpr|ccpa)$/,
  rdt_cid: /^[A-Za-z0-9_-]{16,180}$/,
  gtm_debug: /^\d{1,16}$/
};

function isSafePilotUrl(url: URL) {
  if (url.pathname !== "/pilot30" || (url.hash && url.hash !== "#pilot-application")) return false;
  for (const [key, value] of url.searchParams) {
    const pattern = Object.hasOwn(pilotParameters, key) ? pilotParameters[key] : undefined;
    if (!pattern?.test(value) ||
        url.searchParams.getAll(key).length !== 1) return false;
  }
  return true;
}

function isSafeReferrer() {
  if (!document.referrer) return true;
  const referrer = new URL(document.referrer);
  if (referrer.origin === window.location.origin && isSafePilotUrl(referrer)) return true;
  return [
    "https://www.reddit.com", "https://reddit.com", "https://old.reddit.com", "https://ads.reddit.com",
    "https://tagassistant.google.com"
  ].includes(referrer.origin) && referrer.pathname === "/" && !referrer.search && !referrer.hash;
}

export function canMeasurePilotRedditLead() {
  return !pilotGlobalPrivacyControl() &&
    getPilotRedditChoice() &&
    hasAnalyticsConsent() &&
    isSafePilotUrl(new URL(window.location.href)) &&
    isSafeReferrer();
}

let leadQueued = false;
let leadRevoked = false;

function updateTagConsent() {
  const layer = window.certscorePilotDataLayer;
  if (!leadQueued || !layer) return;
  leadRevoked ||= !canMeasurePilotRedditLead();
  pushTagConsent(layer, "update", leadRevoked ? "denied" : "granted");
}

function pushTagConsent(layer: unknown[], phase: "default" | "update", choice: "granted" | "denied") {
  // GTM reads Google consent commands as queued arguments objects.
  function command(..._args: unknown[]) { layer.push(arguments); }
  command("consent", phase, { ad_storage: choice });
}

export function emitPilotRedditLead(containerId: string) {
  if (leadQueued || !pilotGtmContainerId(containerId) || !canMeasurePilotRedditLead()) return;
  leadQueued = true;

  const layer = window.certscorePilotDataLayer ??= [];
  pushTagConsent(layer, "default", "denied");
  updateTagConsent();
  window.certscoreCanRunPilotRedditTag = () => !leadRevoked && canMeasurePilotRedditLead();
  window.addEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, updateTagConsent);
  window.addEventListener("storage", event => {
    if (!event.key || event.key === PILOT_REDDIT_CONSENT_KEY || event.key === KLARO_CONSENT_STORAGE_KEY) updateTagConsent();
  });

  layer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  layer.push({ event: PILOT_REDDIT_LEAD_EVENT });
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = `https://www.googletagmanager.com/gtm.js?id=${containerId}&l=${PILOT_REDDIT_LAYER}`;
  document.head.append(script);
}
