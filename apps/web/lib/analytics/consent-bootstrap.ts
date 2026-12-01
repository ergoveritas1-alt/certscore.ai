import { guardGa4Delivery } from "./ga4-transport";
import { getGoogleConsentModeState } from "./consent-shared";
import { normalizeAnalyticsRoute } from "../product-analytics/contract";

const privateRoutePrefixes = [
  "/scan", "/scans", "/scano", "/scanso", "/scanso2", "/preview", "/browser-scans",
  "/pulse", "/monitor-site/status", "/app", "/login", "/signup", "/reset-password",
  "/verify-email", "/invite", "/auth", "/oauth"
];

export function googleAnalyticsPagePath(pathname: string) {
  const path = normalizeAnalyticsRoute(pathname);
  const prefix = privateRoutePrefixes.find((candidate) => path.startsWith(`${candidate}/`));
  return prefix ? `${prefix}/:detail` : path;
}

export function createGoogleAnalytics(measurementId: string, californiaId?: string) {
  const configured = new Set<string>();
  let loaderId: string | undefined;
  let activeDestination: string | undefined;
  let lastPath: string | undefined;

  return function syncGoogleAnalytics(granted: boolean, california = false) {
    if (!/^G-[A-Z0-9]+$/.test(measurementId) || !["certscore.ai", "www.certscore.ai"].includes(window.location.hostname)) return;

    const destination = granted ? measurementId : california ? californiaId : undefined;
    const wasAllowed = activeDestination !== undefined;
    activeDestination = destination;
    for (const id of [measurementId, californiaId]) {
      // Google stops processing *both* streams if the original loader is disabled.
      // The transport guard separately limits delivery to the active destination.
      if (id) Reflect.set(window, `ga-disable-${id}`, !destination || (id !== destination && id !== loaderId));
    }
    if (!destination) {
      if (wasAllowed) window.gtag?.("consent", "update", getGoogleConsentModeState("denied"));
      lastPath = undefined;
      return;
    }

    const path = googleAnalyticsPagePath(window.location.pathname);
    const page = {
      page_location: `${window.location.origin}${path}`,
      page_referrer: "",
      page_title: path
    };
    const firstLoad = configured.size === 0;
    if (firstLoad) {
      loaderId = destination;
      guardGa4Delivery(californiaId ? [measurementId, californiaId] : [measurementId], () => activeDestination);
      const dataLayer = window.dataLayer ??= [];
      window.gtag ??= function (..._parameters: unknown[]) { dataLayer.push(arguments); };
      window.gtag("consent", "default", getGoogleConsentModeState("denied"));
    }
    if (!wasAllowed) window.gtag?.("consent", "update", getGoogleConsentModeState("granted"));
    if (window.location.pathname !== lastPath) window.gtag?.("set", page);
    if (firstLoad) window.gtag?.("js", new Date());

    if (!configured.has(destination)) {
      configured.add(destination);
      window.gtag?.("config", destination, {
        ...page,
        // Keep untargeted, explicitly consented site events in the primary group.
        ...(destination === californiaId ? { groups: "california_page_views" } : {}),
        send_page_view: false,
        ignore_referrer: true,
        restricted_data_processing: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false
      });
    }
    if (firstLoad) {
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = `https://www.googletagmanager.com/gtag/js?id=${destination}`;
      document.head.append(script);
    }

    if (window.location.pathname === lastPath) return;
    const historyView = lastPath !== undefined;
    lastPath = window.location.pathname;
    // The primary production stream already records browser history changes.
    if (californiaId && destination === measurementId && historyView) return;
    window.gtag?.("event", "page_view", { ...page, send_to: destination });
  };
}
