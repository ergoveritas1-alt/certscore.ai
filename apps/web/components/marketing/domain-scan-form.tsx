"use client";

import { applyVisitorScanFromDefault } from "../../lib/scans/visitor-scan-default";
import { useHomepageScanPreferences } from "./homepage-scan-preferences";
import { isServerScanFrom } from "@website-signal-risk-scanner/shared/scan-location";
import { useBrowserMarketplaceScope } from "../marketplace-browser/scope";
import { type FullSiteFormValue } from "../scans/full-site-controls";
import { Button, Input } from "@website-signal-risk-scanner/ui";
import { needsSearchResultsConfirmation, searchResultsScanTarget } from "@website-signal-risk-scanner/shared/validators/search-results-url";
import { usePathname, useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { getScanTargetType, type ScanSource, pushDataLayerEventBeforeNavigation } from "../../lib/analytics/data-layer";
import { trackAcceptedScan } from "../../lib/analytics/scan-conversions";
import { CERTSCORE_CHROME_EXTENSION_STORE_URL } from "../../lib/browser-extension";
import { captureCampaignAttribution } from "../../lib/attribution/campaign-attribution";
import {
  clearActiveScanSession,
  clearPendingScanSession,
  readActiveScanSession,
  readPendingScanSession,
  saveActiveScanSession,
  savePendingScanSession
} from "../../lib/scans/active-scan-session";
import { ScanFromSelect, type ScanFrom, type ServerScanFrom } from "../scans/scan-from-select";
import {
  ScanSubmissionPendingIndicator,
  normalizeLocalV2ScanProfile,
  type LocalV2ScanProfile
} from "../scans/scan-submit-progress";
import { useScanReportRescanTransition } from "../scans/scan-report-rescan-transition";

type DomainScanFormProps = {
  allowLocalExtensionScan?: boolean;
  allowRestrictedScanOptions?: boolean;
  buttonLabel?: string;
  compact?: boolean;
  defaultScanFrom?: ServerScanFrom;
  helperText?: string;
  inputLabel?: string;
  inputPlaceholder?: string;
  emptySubmitDomain?: string;
  mode?: "full" | "preview";
  sampleDomains?: string[];
  requestSource?: "homepage";
  scanSource?: ScanSource;
  variant?: "default" | "homepage-hero";
};

type ScanMode = NonNullable<DomainScanFormProps["mode"]>;

type ScanSubmitPayload = {
  code?: string | null;
  error?: string | null;
  previewUrl?: string | null;
  reusedExistingScan?: boolean | null;
  scanId?: string | null;
  scanUrl?: string | null;
};

type RecentScanAvailabilityPayload = {
  hasRecentReusableScan?: boolean | null;
};

type ScanSubmitAttempt = {
  ok: boolean;
  payload: ScanSubmitPayload;
  status: number;
};

function looksLikeHtmlDocument(raw: string) {
  const prefix = raw.trimStart().slice(0, 120).toLowerCase();
  return prefix.startsWith("<!doctype html") || prefix.startsWith("<html") || prefix.includes("<html");
}

export function parseScanSubmitPayload(raw: string): ScanSubmitPayload {
  if (!raw.trim()) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed as ScanSubmitPayload : {};
  } catch {
    if (looksLikeHtmlDocument(raw)) {
      return {
        code: "non_json_response",
        error: "The scan service returned an unexpected response. Please try again."
      };
    }

    return { error: raw.slice(0, 240) };
  }
}

function parseRecentScanAvailabilityPayload(raw: string): RecentScanAvailabilityPayload {
  if (!raw.trim()) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed as RecentScanAvailabilityPayload : {};
  } catch {
    return {};
  }
}

export function buildRecentScanAvailabilityUrl(input: { domain: string; scanFrom: ServerScanFrom }) {
  const params = new URLSearchParams({
    domain: input.domain,
    scanFrom: input.scanFrom
  });

  return `/api/full-scan/reuse-availability?${params.toString()}`;
}

export function buildScanSubmissionStatusUrl(requestId: string) {
  return `/api/full-scan/submission-status?requestId=${encodeURIComponent(requestId)}`;
}

export function shouldRecoverScanSubmission(attempt: ScanSubmitAttempt) {
  return attempt.payload.code === "non_json_response" || attempt.status === 502 ||
    attempt.status === 503 || attempt.status === 504;
}

async function readScanSubmitAttempt(response: Response): Promise<ScanSubmitAttempt> {
  return {
    ok: response.ok,
    payload: parseScanSubmitPayload(await response.text()),
    status: response.status
  };
}

export function shouldExpectRecentScanReuse(input: {
  freshRescan: boolean;
  hasRecentReusableScan: boolean;
  mode: ScanMode;
}) {
  return input.mode === "full" && input.hasRecentReusableScan && !input.freshRescan;
}

export function shouldUseFullPageScanSubmissionTransition(input: {
  compact: boolean;
  expectsRecentScanReuse: boolean;
  hasTransitionHost: boolean;
  mode: ScanMode;
  scanFrom: ScanFrom;
}) {
  return input.hasTransitionHost && input.compact && input.mode === "full" &&
    input.scanFrom !== "local_extension" && !input.expectsRecentScanReuse;
}

export function buildScanSubmitBody(input: {
  crawl?: FullSiteFormValue;
  allowRestrictedScanOptions: boolean;
  campaignAttribution: unknown;
  domain: string;
  confirmedSearchResultsUrl?: string;
  forceNewScan: boolean;
  localV2ScanProfile: LocalV2ScanProfile;
  localV2RunViaLambda: boolean;
  mode: ScanMode;
  requestId: string;
  scanFrom: ServerScanFrom;
}) {
  return JSON.stringify({
    ...(input.mode === "full" ? input.crawl : {}),
    domain: input.domain,
    ...(input.confirmedSearchResultsUrl ? { confirmedSearchResultsUrl: input.confirmedSearchResultsUrl } : {}),
    campaignAttribution: input.campaignAttribution,
    forceNewScan: input.forceNewScan,
    localV2ScanProfile: input.localV2ScanProfile,
    localV2RunViaLambda: input.allowRestrictedScanOptions || LOCALHOST_FULL_SCAN_QUEUE_ENABLED
      ? input.localV2RunViaLambda
      : true,
    scanFrom: input.scanFrom,
    requestId: input.requestId
  });
}

type ScanSubmitFailure = {
  code?: string | null;
  destination?: string | null;
  domain: string;
  error?: string | null;
  mode: ScanMode;
  stage: "api_rejected" | "missing_destination" | "request_failed";
  status?: number | null;
};

const GENERIC_SCAN_ERROR_MESSAGES: Record<ScanMode, string> = {
  full: "The full scan could not be started. Please try again.",
  preview: "The preview scan could not be started. Please try again."
};
const RECENT_SCAN_REUSED_MESSAGE = "Recently scanned. Select Fresh re-scan to run a new scan.";

const FULL_SCAN_ERROR_MESSAGES: Record<string, string> = {
  full_site_local_unavailable: "The local full-site worker isn’t ready. Start the local scan stack, then try again.",
  active_scan_exists: "A scan is already queued or running for this site. Open scan history or try again shortly.",
  domain_already_connected: "This site is already connected to your workspace. Sign in to open it from scan history.",
  full_scan_server_error: "The scan service hit an unexpected error. Try again in a minute.",
  invalid_domain: "Enter a valid website domain, like example.com.",
  monthly_usage_limit:
    "This account has reached its monthly scan limit. Review your plan after signing in, or email support@certscore.ai.",
  rescan_cooldown:
    "This site was scanned recently. Try again shortly, review your plan after signing in, or email support@certscore.ai if you need higher throughput.",
  scan_already_active: "A scan is already queued or running for this site. Open scan history or try again shortly.",
  scan_limit_reached:
    "This scan could not be started because of an account or recent-scan limit. Review your plan after signing in, or email support@certscore.ai.",
  scan_queue_rejected: "The scan request was rejected before queueing. Try again in a minute.",
  scan_queue_unavailable: "The scan queue is unavailable. Try again in a minute."
};

const FULL_SCAN_ERROR_GUIDANCE: Record<string, string> = {
  monthly_usage_limit: "Review your plan after signing in, or email support@certscore.ai.",
  rescan_cooldown: "Email support@certscore.ai if you need higher-throughput scanning."
};

const BX01_SCAN_WINDOW_MS = 15000;
const BX01_EXTENSION_TIMEOUT_MS = 1200;
const RECENT_SCAN_AVAILABILITY_CHECK_DELAY_MS = 350;
const HERO_IDLE_PLACEHOLDER = "Website URL";
const HERO_EXAMPLE_PLACEHOLDER = "yoursite.com";

const SAMPLE_SCAN_ACCENTS: Record<string, { accent: string; label: string; tone: string }> = {
  "caltech.edu": { accent: "bg-sky-400", label: "Higher ed", tone: "from-sky-500/20 to-cyan-400/5" },
  "latimes.com": { accent: "bg-rose-400", label: "Publisher", tone: "from-rose-500/20 to-orange-400/5" },
  "nbcnews.com": { accent: "bg-violet-400", label: "Media", tone: "from-violet-500/20 to-fuchsia-400/5" },
  "nvidia.com": { accent: "bg-emerald-400", label: "Enterprise", tone: "from-emerald-500/20 to-lime-400/5" }
};
const LOCALHOST_FULL_SCAN_QUEUE_ENABLED = process.env.NEXT_PUBLIC_CERTSCORE_LOCALHOST_FULL_SCAN_QUEUE_ENABLED === "true";

function getSampleScanAccent(domain: string) {
  return SAMPLE_SCAN_ACCENTS[domain.toLowerCase()] ?? { accent: "bg-slate-400", label: "Sample", tone: "from-slate-500/20 to-slate-400/5" };
}

function getSampleDomainLogoUrl(domain: string) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

type Bx01WindowMessage = {
  error?: string;
  requestId?: string;
  response?: {
    browserScanId?: string;
    error?: string;
    ok?: boolean;
    reportUrl?: string;
  };
  source?: string;
  status?: Bx01Status;
  type?: string;
};

type Bx01Status = {
  browserScanId?: string;
  busy?: boolean;
  label?: string;
  message?: string;
  phase?: string;
  reportUrl?: string;
  summary?: {
    bannerObserved?: boolean;
    cookieEventCount?: number;
    networkRequestCount?: number;
  };
  targetUrl?: string;
};

function getScanSubmitErrorMessage(mode: ScanMode, payload: ScanSubmitPayload): string {
  const code = payload.code ?? null;
  const guidance = mode === "full" && code ? FULL_SCAN_ERROR_GUIDANCE[code] : null;

  if (guidance && payload.error) {
    return `${payload.error} ${guidance}`;
  }

  const codedMessage = mode === "full" && code ? FULL_SCAN_ERROR_MESSAGES[code] : null;

  if (codedMessage) {
    return codedMessage;
  }

  return payload.error ?? GENERIC_SCAN_ERROR_MESSAGES[mode] ?? "The scan could not be started. Please try again.";
}

function createRequestId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `bx01-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeBrowserScanTarget(rawDomain: string) {
  const value = rawDomain.trim();
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  const url = new URL(withScheme);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Enter a website domain, like example.com.");
  }
  return url.toString();
}

function isValidScanTarget(rawDomain: string) {
  try {
    const normalized = normalizeBrowserScanTarget(rawDomain);
    return Boolean(new URL(normalized).hostname);
  } catch {
    return false;
  }
}

function waitForBx01Message(requestId: string, expectedType: string, timeoutMs: number) {
  return new Promise<Bx01WindowMessage>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", handleMessage);
      reject(new Error("CertScore.ai Chrome extension was not detected."));
    }, timeoutMs);

    function handleMessage(event: MessageEvent) {
      if (event.source !== window || !event.data || typeof event.data !== "object") {
        return;
      }

      const data = event.data as Bx01WindowMessage;
      if (data.source !== "certscore-bx01-extension" || data.type !== expectedType || data.requestId !== requestId) {
        return;
      }

      window.clearTimeout(timeout);
      window.removeEventListener("message", handleMessage);
      resolve(data);
    }

    window.addEventListener("message", handleMessage);
  });
}

function recordScanSubmitFailure(event: ScanSubmitFailure) {
  const body = JSON.stringify(event);

  if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
    const sent = navigator.sendBeacon("/api/scan-submit-events", new Blob([body], { type: "application/json" }));

    if (sent) {
      return;
    }
  }

  void fetch("/api/scan-submit-events", {
    body,
    headers: {
      "Content-Type": "application/json"
    },
    keepalive: true,
    method: "POST"
  }).catch(() => {});
}

function appendRecentScanReuseParam(destination: string, reusedExistingScan?: boolean | null) {
  if (!reusedExistingScan) {
    return destination;
  }

  try {
    const url = new URL(destination, window.location.origin);
    url.searchParams.set("recentScanReused", "1");
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    const separator = destination.includes("?") ? "&" : "?";
    return `${destination}${separator}recentScanReused=1`;
  }
}

function getCurrentRelativeUrl() {
  if (typeof window === "undefined") {
    return null;
  }

  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function isCurrentPageDestination(destination: string) {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    const destinationUrl = new URL(destination, window.location.origin);
    const currentUrl = new URL(getCurrentRelativeUrl() ?? window.location.href, window.location.origin);

    return (
      destinationUrl.pathname === currentUrl.pathname &&
      destinationUrl.search === currentUrl.search &&
      destinationUrl.hash === currentUrl.hash
    );
  } catch {
    return destination === getCurrentRelativeUrl();
  }
}

export function getScanSubmitDestination(mode: ScanMode, payload: ScanSubmitPayload) {
  const destination = mode === "preview"
    ? payload.previewUrl ?? null
    : payload.scanUrl ?? (payload.scanId ? `/app/scans/${payload.scanId}` : null);
  if (!destination || !payload.scanId) return destination;
  const reportPath = `/scan/${encodeURIComponent(payload.scanId)}`;
  const progressPath = `${reportPath}/progress`;
  // A submission saved before the progress page was removed can still be in this tab.
  if (destination.split(/[?#]/, 1)[0] === progressPath) {
    return reportPath + destination.slice(progressPath.length);
  }
  return destination;
}

export function restrictLocalExtensionScanFrom(input: {
  allowLocalExtensionScan: boolean;
  allowRestrictedScanOptions: boolean;
  scanFrom: ScanFrom;
}): ScanFrom {
  if (input.scanFrom === "local_extension" && (!input.allowLocalExtensionScan || !input.allowRestrictedScanOptions)) {
    return "eu_ie";
  }

  return input.scanFrom;
}

export function DomainScanForm(props: DomainScanFormProps) {
  const marketplaceBrowser = useBrowserMarketplaceScope();
  if (marketplaceBrowser) {
    return <a href="/marketplace/browser#browser-url" className="inline-flex min-h-10 items-center rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2">Scan another website →</a>;
  }
  return <StandardDomainScanForm {...props} />;
}

function StandardDomainScanForm({
  allowLocalExtensionScan = true,
  allowRestrictedScanOptions = false,
  buttonLabel = "Start full scan",
  compact = false,
  defaultScanFrom,
  emptySubmitDomain = "",
  helperText,
  inputLabel = "Website domain",
  inputPlaceholder,
  mode = "preview",
  requestSource,
  sampleDomains = [],
  scanSource = "unknown",
  variant = "default"
}: DomainScanFormProps) {
  const router = useRouter();
  const pathname = usePathname();
  const reportRescanTransition = useScanReportRescanTransition();
  const [crawlInput,setCrawlInput] = useState<FullSiteFormValue>();
  const canUseLocalExtensionScan = allowLocalExtensionScan && allowRestrictedScanOptions;
  const allowedDefaultScanFrom = restrictLocalExtensionScanFrom({
    allowLocalExtensionScan,
    allowRestrictedScanOptions,
    scanFrom: defaultScanFrom ?? "eu_ie"
  });
  const [domain, setDomain] = useState("");
  const [showSearchResultsWarning, setShowSearchResultsWarning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<"error" | "info">("error");
  const [localExtensionStatus, setLocalExtensionStatus] = useState<Bx01Status | null>(null);
  const [showExtensionInstructions, setShowExtensionInstructions] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [freshRescan, setFreshRescan] = useState(true);
  const [hasRecentReusableScan, setHasRecentReusableScan] = useState(false);
  const [localV2ScanProfile, setLocalV2ScanProfile] = useState<LocalV2ScanProfile>("standard");
  const [localV2RunViaLambda, setLocalV2RunViaLambda] = useState(true);
  const [localScanFrom, setScanFrom] = useState<ScanFrom>(allowedDefaultScanFrom);
  const homepagePreferences = useHomepageScanPreferences();
  const usesHomepagePreferences = mode === "full" && defaultScanFrom === undefined && homepagePreferences !== null;
  const scanFrom = usesHomepagePreferences ? homepagePreferences.scanFrom : localScanFrom;
  const [heroPlaceholder, setHeroPlaceholder] = useState(HERO_IDLE_PLACEHOLDER);
  const [recentScanReusedFromUrl, setRecentScanReusedFromUrl] = useState(false);
  useEffect(() => {
    if (requestSource !== "homepage") return;
    const target = new URLSearchParams(window.location.search).get("url");
    if (!target || target.length > 2048) return;
    try {
      const parsed = new URL(target);
      if (["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password) setDomain(parsed.href);
    } catch {}
  }, [requestSource]);
  const staticPlaceholder = inputPlaceholder ?? "Enter website here:";
  const isSubmittingRef = useRef(false);
  const scanFromManuallySelectedRef = useRef(false);
  useEffect(() => {
    // Preserve explicit account/report settings and the existing preview flow.
    if (mode !== "full" || defaultScanFrom !== undefined || usesHomepagePreferences) return;
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 1_500);
    void fetch("/api/public/scan-defaults", {
      cache: "no-store", credentials: "same-origin", signal: controller.signal,
    }).then(async response => {
      if (!response.ok) return;
      const payload: unknown = await response.json();
      if (!active || !payload || typeof payload !== "object") return;
      const suggested = "scanFrom" in payload ? payload.scanFrom : undefined;
      setScanFrom(current => applyVisitorScanFromDefault({
        current, initialDefault: allowedDefaultScanFrom, suggested,
        manuallySelected: scanFromManuallySelectedRef.current,
        submitting: isSubmittingRef.current,
      }));
    }).catch(() => { /* Keep the existing default when the hint is unavailable. */ })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [mode, defaultScanFrom, allowedDefaultScanFrom, usesHomepagePreferences]);
  const submissionProgressValueRef = useRef(0);
  const effectiveSubmitDomain = (domain || emptySubmitDomain).trim();
  const searchResultsTarget = searchResultsScanTarget(effectiveSubmitDomain);
  const scanButtonArmed = isValidScanTarget(effectiveSubmitDomain);
  const showFreshRescanOption = mode === "full" && scanFrom !== "local_extension" && hasRecentReusableScan;
  const expectsRecentScanReuse = shouldExpectRecentScanReuse({ freshRescan, hasRecentReusableScan, mode });
  const useFullPageSubmissionProgress = !crawlInput?.fullSite && shouldUseFullPageScanSubmissionTransition({
    compact,
    expectsRecentScanReuse,
    hasTransitionHost: reportRescanTransition !== null,
    mode,
    scanFrom
  });

  useEffect(() => {
    setRecentScanReusedFromUrl(new URLSearchParams(window.location.search).get("recentScanReused") === "1");
  }, [pathname]);

  useEffect(() => {
    if (!recentScanReusedFromUrl) {
      return;
    }

    setErrorMessage(RECENT_SCAN_REUSED_MESSAGE);
    setMessageTone("info");
  }, [recentScanReusedFromUrl]);

  useEffect(() => {
    if (!pathname.startsWith("/app/scans/") || recentScanReusedFromUrl) {
      return;
    }

    setErrorMessage(null);
    setMessageTone("error");
  }, [pathname, recentScanReusedFromUrl]);

  useEffect(() => {
    if (typeof window === "undefined" || window.location.pathname.startsWith("/scan/") || window.location.pathname.startsWith("/app/scans/")) {
      return;
    }

    const activeScan = readActiveScanSession();
    if (!activeScan) return;

    const destination = getScanSubmitDestination("full", {
      scanId: activeScan.scanId,
      scanUrl: activeScan.destination,
    });
    let cancelled = false;
    const controller = new AbortController();
    fetch(`/api/scan-status/${encodeURIComponent(activeScan.scanId)}?includeFindings=0`, {
      cache: "no-store",
      signal: controller.signal
    })
      .then(async (response) => {
        if (!response.ok || cancelled) return;
        const payload = await response.json() as {
          scan?: { status?: string | null } | null;
        };
        const status = payload.scan?.status;
        const terminal = status === "completed" || status === "completed_limited" || status === "failed" || status === "canceled" || status === "cancelled" || status === "expired" || status === "rate_limited";
        const unsuccessfulTerminal = status === "failed" || status === "canceled" || status === "cancelled" || status === "expired" || status === "rate_limited";
        if (status && !unsuccessfulTerminal && destination) {
          router.replace(destination);
        } else if (terminal) {
          clearActiveScanSession(activeScan.scanId);
        }
      })
      .catch((error) => {
        if (error instanceof Error && error.name === "AbortError") return;
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [router]);

  useEffect(() => {
    if (typeof window === "undefined" || window.location.pathname.startsWith("/scan/") || window.location.pathname.startsWith("/app/scans/")) {
      return;
    }

    const pendingScan = readPendingScanSession();
    if (!pendingScan || pendingScan.mode !== mode) {
      return;
    }

    setDomain(pendingScan.domain);
    void submitDomain(pendingScan.domain, pendingScan.requestId, pendingScan.confirmedSearchResultsUrl);
  }, [mode]);

  useEffect(() => {
    if (variant !== "homepage-hero") {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setHeroPlaceholder(HERO_IDLE_PLACEHOLDER);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function wait(durationMs: number) {
      return new Promise<void>((resolve) => {
        timer = setTimeout(resolve, durationMs);
      });
    }

    async function erase(value: string) {
      for (let length = value.length - 1; length >= 0 && !cancelled; length -= 1) {
        setHeroPlaceholder(value.slice(0, length));
        await wait(40);
      }
    }

    async function type(value: string) {
      for (let length = 1; length <= value.length && !cancelled; length += 1) {
        setHeroPlaceholder(value.slice(0, length));
        await wait(90);
      }
    }

    async function animatePlaceholder() {
      await wait(3500);

      while (!cancelled) {
        await erase(HERO_IDLE_PLACEHOLDER);
        await type(HERO_EXAMPLE_PLACEHOLDER);
        await wait(3800);
        await erase(HERO_EXAMPLE_PLACEHOLDER);
        await type(HERO_IDLE_PLACEHOLDER);
        await wait(6000);
      }
    }

    void animatePlaceholder();

    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [compact, variant]);

  useEffect(() => {
    if (!canUseLocalExtensionScan && scanFrom === "local_extension") {
      setScanFrom(allowedDefaultScanFrom);
      setLocalExtensionStatus(null);
      setShowExtensionInstructions(false);
    }
  }, [allowedDefaultScanFrom, canUseLocalExtensionScan, scanFrom]);

  useEffect(() => {
    if (LOCALHOST_FULL_SCAN_QUEUE_ENABLED && !allowRestrictedScanOptions) {
      setLocalV2RunViaLambda(false);
    }
  }, [allowRestrictedScanOptions]);

  useEffect(() => {
    if (mode !== "full" || scanFrom === "local_extension" || !effectiveSubmitDomain) {
      setHasRecentReusableScan(false);
      setFreshRescan(true);
      return;
    }

    setHasRecentReusableScan(false);
    setFreshRescan(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      fetch(buildRecentScanAvailabilityUrl({ domain: effectiveSubmitDomain, scanFrom: scanFrom as ServerScanFrom }), {
        headers: {
          Accept: "application/json"
        },
        signal: controller.signal
      })
        .then(async (response) => {
          if (!response.ok) {
            return false;
          }

          const payload = parseRecentScanAvailabilityPayload(await response.text());
          return Boolean(payload.hasRecentReusableScan);
        })
        .then((nextHasRecentReusableScan) => {
          setHasRecentReusableScan(nextHasRecentReusableScan);
          if (!nextHasRecentReusableScan) {
            setFreshRescan(true);
          }
        })
        .catch((error) => {
          if (error instanceof Error && error.name === "AbortError") {
            return;
          }
          setHasRecentReusableScan(false);
          setFreshRescan(true);
        });
    }, RECENT_SCAN_AVAILABILITY_CHECK_DELAY_MS);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [effectiveSubmitDomain, mode, scanFrom]);

  function resetValidationState() {
    setErrorMessage(null);
    setShowSearchResultsWarning(false);
    setMessageTone("error");
    if (!isSubmittingRef.current) {
      setLocalExtensionStatus(null);
    }
  }

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.source !== window || !event.data || typeof event.data !== "object") {
        return;
      }

      const data = event.data as Bx01WindowMessage;
      if (data.source !== "certscore-bx01-extension" || data.type !== "CERTSCORE_BX01_STATUS" || !data.status) {
        return;
      }

      setLocalExtensionStatus(data.status);
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  async function assertBx01ExtensionInstalled() {
    const requestId = createRequestId();
    const ready = waitForBx01Message(requestId, "CERTSCORE_BX01_READY", BX01_EXTENSION_TIMEOUT_MS);
    setLocalExtensionStatus({
      busy: true,
      label: "Connecting",
      message: "Checking for the CertScore.ai Chrome extension on this page.",
      phase: "extension-check"
    });
    window.postMessage({ requestId, type: "CERTSCORE_BX01_PING" }, window.location.origin);
    await ready;
  }

  async function startLocalExtensionScan(rawDomain: string) {
    const targetUrl = normalizeBrowserScanTarget(rawDomain);
    await assertBx01ExtensionInstalled();
    setLocalExtensionStatus({
      busy: true,
      label: "Starting",
      message: "Asking BX01 to open the target in Chrome and begin browser-side evidence capture.",
      phase: "starting",
      targetUrl
    });

    const requestId = createRequestId();
    const responsePromise = waitForBx01Message(requestId, "CERTSCORE_BX01_START_RESPONSE", 10000);
    window.postMessage(
      {
        freshVisit: true,
        requestId,
        returnToLauncherOnComplete: true,
        scanWindowMs: BX01_SCAN_WINDOW_MS,
        targetUrl,
        type: "CERTSCORE_BX01_START_SCAN"
      },
      window.location.origin
    );
    const message = await responsePromise;
    const response = message.response;
    if (message.error || !response?.ok || !response.browserScanId) {
      throw new Error(message.error ?? response?.error ?? "The local extension scan could not be started.");
    }
    setLocalExtensionStatus({
      browserScanId: response.browserScanId,
      busy: true,
      label: "Opening target",
      message: "BX01 is opening the target tab. CertScore.ai will move to the report automatically as evidence arrives.",
      phase: "open-target",
      targetUrl
    });

    await pushDataLayerEventBeforeNavigation({
      event: "scan_started",
      scan_source: scanSource,
      scan_target_type: getScanTargetType(targetUrl),
      scan_status: "queued"
    });

    router.push(response.reportUrl ?? `/browser-scans/${response.browserScanId}`);
  }

  async function submitDomain(rawDomain: string, recoveredRequestId?: string, confirmedSearchResultsUrl?: string) {
    if (isSubmittingRef.current) {
      return;
    }

    if (needsSearchResultsConfirmation(rawDomain, confirmedSearchResultsUrl)) {
      setShowSearchResultsWarning(true);
      return;
    }
    setShowSearchResultsWarning(false);

    isSubmittingRef.current = true;
    setErrorMessage(null);
    setMessageTone("error");

    const submittedDomain = rawDomain.trim();

    if (!submittedDomain) {
      isSubmittingRef.current = false;
      setErrorMessage("Enter a website domain to scan.");
      return;
    }

    setIsSubmitting(true);
    const submissionStartedAtMs = Date.now();
    if (useFullPageSubmissionProgress) {
      reportRescanTransition?.begin({
        profile: localV2ScanProfile,
        startedAtMs: submissionStartedAtMs,
        targetLabel: submittedDomain
      });
    }

    try {
      if (mode === "full" && canUseLocalExtensionScan && scanFrom === "local_extension") {
        try {
          await startLocalExtensionScan(submittedDomain);
        } catch (error) {
          if (/extension was not detected/i.test(error instanceof Error ? error.message : String(error))) {
            setLocalExtensionStatus(null);
            setShowExtensionInstructions(true);
            setErrorMessage(null);
          } else {
            setLocalExtensionStatus({
              busy: false,
              label: "Error",
              message: error instanceof Error ? error.message : "The local extension scan could not be started.",
              phase: "error"
            });
            setErrorMessage(error instanceof Error ? error.message : "The local extension scan could not be started.");
          }
          isSubmittingRef.current = false;
          setIsSubmitting(false);
        }
        return;
      }

      const candidateCanaryId = new URLSearchParams(window.location.search).get("ergoVeritasCanary");
      const canaryRequestId = /^e6201206-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(candidateCanaryId ?? "")
        ? candidateCanaryId : null;
      const requestId = recoveredRequestId ?? canaryRequestId ?? createRequestId();
      const campaignAttribution = captureCampaignAttribution().attribution;
      savePendingScanSession({
        campaignAttribution: campaignAttribution ?? undefined,
        confirmedSearchResultsUrl,
        domain: submittedDomain,
        mode,
        requestId,
        startedAtMs: submissionStartedAtMs
      });

      const submitUrl = mode === "preview" ? "/api/preview-scan" : "/api/full-scan";
      const submitBody = buildScanSubmitBody({
        crawl: crawlInput,
        allowRestrictedScanOptions,
        campaignAttribution,
        domain: submittedDomain,
        confirmedSearchResultsUrl,
        forceNewScan: !!canaryRequestId || (showFreshRescanOption ? freshRescan : false),
        localV2ScanProfile,
        localV2RunViaLambda,
        mode,
        scanFrom: scanFrom as ServerScanFrom,
        requestId
      });
      const submitHeaders = {
          "Content-Type": "application/json",
          "x-certscore-scan-source": requestSource ?? (scanSource === "dashboard" ? "manual-dashboard" : "browser")
        };
      const postSubmission = () => fetch(submitUrl, {
        body: submitBody,
        headers: submitHeaders,
        method: "POST"
      }).then(readScanSubmitAttempt);

      let attempt = await postSubmission();
      if (mode === "full" && shouldRecoverScanSubmission(attempt)) {
        setMessageTone("info");
        setErrorMessage("We couldn't confirm the scan submission. Checking its status…");
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        attempt = await postSubmission();

        if (shouldRecoverScanSubmission(attempt)) {
          const statusResponse = await fetch(buildScanSubmissionStatusUrl(requestId), {
            cache: "no-store",
            headers: { "x-certscore-scan-source": requestSource ?? (scanSource === "dashboard" ? "manual-dashboard" : "browser") }
          });
          if (statusResponse.ok) {
            attempt = await readScanSubmitAttempt(statusResponse);
          }
        }
      }

      const { payload } = attempt;
      const destination = getScanSubmitDestination(mode, payload);

      if (!attempt.ok) {
        setMessageTone("error");
        clearPendingScanSession(requestId);
        recordScanSubmitFailure({
          code: payload.code,
          domain: submittedDomain,
          error: payload.error,
          mode,
          stage: "api_rejected",
          status: attempt.status
        });
        setErrorMessage(getScanSubmitErrorMessage(mode, payload));
        reportRescanTransition?.cancel();
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        return;
      }

      if (!destination) {
        clearPendingScanSession(requestId);
        recordScanSubmitFailure({
          code: payload.code,
          domain: submittedDomain,
          error: payload.error,
          mode,
          stage: "missing_destination",
          status: attempt.status
        });
        setErrorMessage("The scan was accepted, but the result link was missing. Refresh and check scan history.");
        reportRescanTransition?.cancel();
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        return;
      }

      await trackAcceptedScan({
        scanId: payload.scanId,
        reusedExistingScan: payload.reusedExistingScan,
        source: scanSource,
        targetType: getScanTargetType(submittedDomain)
      });
      if (crawlInput?.fullSite && payload.scanId) {
        clearPendingScanSession(requestId);
        clearActiveScanSession();
        reportRescanTransition?.cancel();
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        router.push(`/app/scans/${payload.scanId}`);
        return;
      }
      const nextDestination = appendRecentScanReuseParam(destination, payload.reusedExistingScan);
      clearPendingScanSession(requestId);
      if (payload.reusedExistingScan) {
        reportRescanTransition?.cancel();
      }

      if (isCurrentPageDestination(nextDestination)) {
        reportRescanTransition?.cancel();
        router.refresh();
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        setMessageTone(payload.reusedExistingScan ? "info" : "error");
        setErrorMessage(payload.reusedExistingScan ? RECENT_SCAN_REUSED_MESSAGE : null);
        return;
      }

      // Clear transient submit state before navigating to the result. This is
      // important for fresh scans too: the report route can reuse this form
      // instance while the new scan is being materialized.
      isSubmittingRef.current = false;
      setIsSubmitting(false);

      if (payload.scanId) {
        saveActiveScanSession({
          campaignAttribution: campaignAttribution ?? undefined,
          destination: nextDestination,
          domain: submittedDomain,
          progressValue: submissionProgressValueRef.current,
          scanId: payload.scanId,
          startedAtMs: submissionStartedAtMs
        });
        router.push(nextDestination);
        return;
      }

      router.push(nextDestination);
    } catch (error) {
      recordScanSubmitFailure({
        domain: submittedDomain,
        error: error instanceof Error ? error.message : String(error),
        mode,
        stage: "request_failed"
      });
      setErrorMessage("The request did not complete. Check your connection and try again.");
      reportRescanTransition?.cancel();
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitDomain(domain || emptySubmitDomain);
  }

  async function handleSampleScan(sampleDomain: string) {
    setDomain(sampleDomain);
    await submitDomain(sampleDomain);
  }

  return (
    <form data-analytics-form="website-scan" className={compact ? "space-y-2" : "space-y-4"} onSubmit={(event) => void handleSubmit(event)}>
      <div className="space-y-2">
        <div className={variant === "homepage-hero"
          ? "relative z-30 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto_auto] max-sm:items-center max-sm:gap-1 max-sm:rounded-[16px] max-sm:border-[3px] max-sm:border-sky-400 max-sm:bg-white max-sm:p-1 max-sm:shadow-[0_0_0_1px_rgba(255,255,255,0.9),0_16px_42px_rgba(14,165,233,0.3)]"
          : "relative z-30"}>
          <Input
            autoComplete="url"
            className={
              variant === "homepage-hero"
                ? "min-w-0 rounded-[13px] border-0 bg-white px-2 text-base font-semibold text-slate-950 shadow-none placeholder:text-slate-400 focus:border-sky-300 focus:ring-4 focus:ring-sky-400/30 sm:h-16 sm:rounded-[16px] sm:border-[3px] sm:border-sky-400 sm:pl-6 sm:pr-48 sm:text-lg sm:shadow-[0_0_0_1px_rgba(255,255,255,0.9),0_16px_42px_rgba(14,165,233,0.3)]"
                : compact
                ? "h-12 rounded-[1.2rem] border-2 border-sky-500 pr-40 text-left text-sm font-semibold shadow-[0_12px_30px_rgba(14,165,233,0.12)] placeholder:text-left focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
                : "h-14 rounded-[1.6rem] border-2 border-sky-500 pr-32 text-base font-semibold shadow-[0_14px_34px_rgba(14,165,233,0.12)] focus:border-sky-600 focus:ring-2 focus:ring-sky-100"
            }
            id="domain"
            name="domain"
            onChange={(event) => {
              setDomain(event.target.value);
              resetValidationState();
            }}
            placeholder={variant === "homepage-hero" ? heroPlaceholder : staticPlaceholder}
            type="text"
            value={domain}
            aria-label={inputLabel}
          />
          {mode === "full" ? (
            <div className={variant === "homepage-hero"
              ? `sm:absolute ${isSubmitting ? "sm:right-[10.5rem]" : "sm:right-[9.25rem]"} sm:top-1/2 sm:-translate-y-1/2 sm:scale-150`
              : compact
              ? `absolute ${isSubmitting ? "right-[8.5rem]" : "right-[5.9rem]"} top-1/2 z-10 -translate-y-1/2`
              : `absolute ${isSubmitting ? "right-[10.25rem]" : "right-[8rem]"} top-1/2 -translate-y-1/2`}>
              <ScanFromSelect
                includeFullSiteOption
                onFullSiteChange={setCrawlInput}
                allowRestrictedScanOptions={allowRestrictedScanOptions}
                compact={compact}
                freshRescanValue={freshRescan}
                includeLocalV2ScanProfileOption
                includeFreshRescanOption={showFreshRescanOption}
                includeLocalExtension={canUseLocalExtensionScan}
                localV2ScanProfileValue={localV2ScanProfile}
                localV2RunViaLambdaValue={localV2RunViaLambda}
                onChange={(value) => {
                  scanFromManuallySelectedRef.current = true;
                  if (usesHomepagePreferences && isServerScanFrom(value)) homepagePreferences.selectScanFrom(value);
                  else setScanFrom(value);
                }}
                onFreshRescanChange={setFreshRescan}
                onLocalV2ScanProfileChange={(value) => setLocalV2ScanProfile(normalizeLocalV2ScanProfile(value))}
                onLocalV2RunViaLambdaChange={setLocalV2RunViaLambda}
                value={scanFrom}
                variant="icon"
              />
            </div>
          ) : (
            <div className={compact ? "absolute right-[5.9rem] top-1/2 -translate-y-1/2" : "absolute right-[8rem] top-1/2 -translate-y-1/2"}>
              <ScanFromSelect
                allowRestrictedScanOptions={allowRestrictedScanOptions}
                compact={compact}
                includeLocalV2ScanProfileOption
                includeScanFromOptions={false}
                localV2ScanProfileValue={localV2ScanProfile}
                localV2RunViaLambdaValue={localV2RunViaLambda}
                onLocalV2ScanProfileChange={(value) => setLocalV2ScanProfile(normalizeLocalV2ScanProfile(value))}
                onLocalV2RunViaLambdaChange={setLocalV2RunViaLambda}
                variant="icon"
              />
            </div>
          )}
          <Button
            aria-label={buttonLabel}
            className={
              variant === "homepage-hero"
                ? `h-11 w-[108px] sm:absolute sm:right-1.5 sm:top-1/2 ${isSubmitting ? "sm:w-[9rem]" : "sm:w-[126px]"} sm:-translate-y-1/2 rounded-[13px] border border-emerald-200 bg-[linear-gradient(135deg,#6ee7b7_0%,#34d399_100%)] px-2 text-sm font-bold text-[#022c22] shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_7px_18px_rgba(34,197,94,0.28)] enabled:hover:brightness-110 focus-visible:ring-4 focus-visible:ring-emerald-300/40 disabled:!opacity-100 sm:h-[52px] sm:px-4 sm:text-base`
                : compact
                ? scanButtonArmed
                  ? `scan-report-button scan-report-button-primary scan-form-button absolute right-2 top-1/2 z-20 h-8 ${isSubmitting ? "w-[7.5rem]" : "w-[4.5rem]"} -translate-y-1/2 rounded-full border border-sky-600 bg-[linear-gradient(180deg,#38bdf8_0%,#0284c7_100%)] px-4 text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_3px_0_0_rgba(3,105,161,0.55),0_10px_22px_-7px_rgba(14,165,233,0.7)] ring-1 ring-sky-300/70 transition-[filter,box-shadow] duration-150 hover:-translate-y-1/2 hover:border-sky-500 hover:brightness-110 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_4px_0_0_rgba(3,105,161,0.5),0_13px_24px_-7px_rgba(14,165,233,0.8)] active:-translate-y-1/2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 disabled:!opacity-100`
                  : "scan-report-button scan-report-button-primary absolute right-2 top-1/2 h-8 min-w-[4.5rem] -translate-y-1/2 rounded-full border-0 bg-[linear-gradient(180deg,#38bdf8_0%,#0284c7_100%)] px-4 text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_3px_0_0_rgba(3,105,161,0.55),0_10px_22px_-7px_rgba(14,165,233,0.7)] transition-[filter,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 disabled:!opacity-100"
                : `absolute right-3 top-1/2 h-11 ${isSubmitting ? "w-[8.5rem]" : "w-[104px]"} -translate-y-1/2 rounded-xl border-0 bg-[linear-gradient(135deg,#47b54a_0%,#5ec158_58%,#7ccf79_100%)] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(71,181,74,0.16)] hover:brightness-[1.04]`
            }
            disabled={isSubmitting || !scanButtonArmed}
            type="submit"
          >
            {isSubmitting ? (
              <span className="whitespace-nowrap text-xs">Scanning…</span>
            ) : (
              variant === "homepage-hero" ? (
                <span className="whitespace-nowrap">Run free scan</span>
              ) : compact ? (
                <span>Scan</span>
              ) : (
                <span className="whitespace-nowrap">Scan now</span>
              )
            )}
          </Button>
        </div>
      </div>
      {showSearchResultsWarning && searchResultsTarget ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" role="alert">
          <p className="font-semibold">This looks like a search results link.</p>
          <p>To scan a website from the results, open that website and copy its address here.</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button className="font-semibold underline" onClick={() => document.getElementById("domain")?.focus()} type="button">Edit address</button>
            <button className="font-semibold underline" onClick={() => void submitDomain(effectiveSubmitDomain, undefined, searchResultsTarget)} type="button">Scan search results page anyway</button>
          </div>
        </div>
      ) : null}
      {helperText && !compact ? (
        <div className="flex justify-start sm:justify-end">
          <p className="max-w-sm text-xs text-slate-500 sm:text-right">{helperText}</p>
        </div>
      ) : null}
      {isSubmitting && expectsRecentScanReuse ? (
        <p className="text-sm font-medium text-slate-600" role="status">Opening the recent completed report…</p>
      ) : null}
      {isSubmitting && scanFrom !== "local_extension" && !expectsRecentScanReuse && !useFullPageSubmissionProgress ? (
        <ScanSubmissionPendingIndicator
          compact={compact}
          onProgressValueChange={(value) => {
            submissionProgressValueRef.current = value;
          }}
          profileValue={localV2ScanProfile}
          targetLabel={effectiveSubmitDomain}
        />
      ) : null}
      {sampleDomains.length > 0 ? (
        <div className="relative z-0 overflow-hidden rounded-[1.25rem] border border-slate-800 bg-slate-950 shadow-[0_24px_60px_rgba(2,6,23,0.22)]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/70 px-4 py-3">
            <div>
              <div className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-sky-300">View sample scans</div>
              <p className="mt-1 text-xs text-slate-400">Open a live report with retained evidence.</p>
            </div>
          </div>
          <div className="space-y-px bg-slate-800">
            {sampleDomains.map((sampleDomain) => {
              const accent = getSampleScanAccent(sampleDomain);
              return (
                <button
                  key={sampleDomain}
                  className={`group relative w-full overflow-hidden bg-slate-950 bg-gradient-to-r ${accent.tone} px-4 py-2.5 text-left transition hover:z-10 hover:bg-slate-900 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 disabled:cursor-wait disabled:opacity-60`}
                  disabled={isSubmitting}
                  onClick={() => void handleSampleScan(sampleDomain)}
                  type="button"
                >
                  <span className="absolute left-0 top-0 h-full w-1 bg-slate-600" aria-hidden="true" />
                  <span className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-700/80 bg-slate-900/80 opacity-70 shadow-sm ring-1 ring-white/5 transition group-hover:opacity-85">
                        <img
                          alt=""
                          className="h-3.5 w-3.5 rounded-sm grayscale-[35%] saturate-75"
                          decoding="async"
                          draggable={false}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          src={getSampleDomainLogoUrl(sampleDomain)}
                        />
                      </span>
                      <span className="truncate font-mono text-[0.95rem] font-semibold tracking-wide text-slate-50 transition group-hover:text-sky-300">{sampleDomain}</span>
                      <span className="inline-flex shrink-0 rounded-full border border-slate-700 bg-slate-900/80 px-2 py-0.5 font-mono text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-slate-400">
                        {accent.label}
                      </span>
                    </span>
                    <span className="inline-flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-400 shadow-sm transition group-hover:translate-x-0.5 group-hover:border-sky-400/70 group-hover:text-sky-300">
                      <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" aria-hidden="true">
                        <path
                          d="M5 12h14M13 6l6 6-6 6"
                          fill="none"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.2"
                        />
                      </svg>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {errorMessage ? <p className={messageTone === "info" ? "text-sm text-slate-500" : "text-sm text-red-600"}>{errorMessage}</p> : null}
      {mode === "full" && scanFrom === "local_extension" && localExtensionStatus ? (
        <div className="rounded-2xl border border-sky-100 bg-sky-50/80 px-4 py-3 text-sm text-slate-700">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-semibold text-slate-950">{localExtensionStatus.label ?? "Chrome browser scan"}</p>
              <p className="mt-1 leading-6">{localExtensionStatus.message ?? "BX01 is preparing the browser scan."}</p>
            </div>
            {localExtensionStatus.phase ? (
              <span className="mt-1 w-fit rounded-full bg-white px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-sky-700 ring-1 ring-sky-100">
                {localExtensionStatus.phase}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
      {showExtensionInstructions ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 px-4 py-6" role="dialog" aria-modal="true" aria-labelledby="bx01-install-title">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_24px_80px_rgba(15,23,42,0.24)]">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">Chrome browser scan</p>
                <h2 id="bx01-install-title" className="text-xl font-semibold tracking-tight text-slate-950">Install the CertScore.ai Chrome extension</h2>
              </div>
              <button
                aria-label="Close extension install instructions"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
                onClick={() => setShowExtensionInstructions(false)}
                type="button"
              >
                <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 20 20">
                  <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
                </svg>
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-6 text-slate-700">
              <p>
                Browser scans run from your own Chrome session. CertScore.ai Browser Evidence was not detected on this page.
              </p>
              <ol className="list-decimal space-y-2 pl-5">
                <li>Add CertScore.ai Browser Evidence from its official Chrome Web Store listing.</li>
                <li>Reload this CertScore.ai tab after Chrome finishes installing the extension.</li>
                <li>Run the scan again with Chrome browser selected.</li>
              </ol>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                onClick={() => setShowExtensionInstructions(false)}
                type="button"
              >
                Close
              </button>
              <a
                className="inline-flex items-center justify-center rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-800 transition hover:border-sky-300 hover:bg-sky-100"
                href={CERTSCORE_CHROME_EXTENSION_STORE_URL}
                rel="noopener noreferrer"
                target="_blank"
              >
                Open Chrome Web Store
              </a>
              <button
                className="inline-flex items-center justify-center rounded-full bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
                disabled={isSubmitting}
                onClick={() => {
                  setShowExtensionInstructions(false);
                  void submitDomain(domain || emptySubmitDomain);
                }}
                type="button"
              >
                Check again
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
