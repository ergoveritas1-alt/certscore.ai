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

export function createGoogleAnalytics(measurementId: string) {
  const disableKey = `ga-disable-${measurementId}`;
  let loaded = false;
  let allowed = false;
  let lastPath: string | undefined;

  return function syncGoogleAnalytics(granted: boolean) {
    if (!/^G-[A-Z0-9]+$/.test(measurementId) || !["certscore.ai", "www.certscore.ai"].includes(window.location.hostname)) return;

    Reflect.set(window, disableKey, !granted);
    if (!granted) {
      if (allowed) window.gtag?.("consent", "update", getGoogleConsentModeState("denied"));
      allowed = false;
      lastPath = undefined;
      return;
    }

    const path = googleAnalyticsPagePath(window.location.pathname);
    const page = {
      page_location: `${window.location.origin}${path}`,
      page_referrer: "",
      page_title: path
    };

    if (!loaded) {
      const dataLayer = window.dataLayer ??= [];
      window.gtag ??= function (..._parameters: unknown[]) { dataLayer.push(arguments); };
      window.gtag("consent", "default", getGoogleConsentModeState("denied"));
    }
    if (!allowed) window.gtag?.("consent", "update", getGoogleConsentModeState("granted"));
    allowed = true;
    if (window.location.pathname !== lastPath) window.gtag?.("set", page);

    if (!loaded) {
      loaded = true;
      window.gtag?.("js", new Date());
      window.gtag?.("config", measurementId, {
        ...page,
        send_page_view: false,
        ignore_referrer: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false
      });
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.append(script);
    }

    if (window.location.pathname === lastPath) return;
    lastPath = window.location.pathname;
    window.gtag?.("event", "page_view", { ...page, send_to: measurementId });
  };
}
