"use client";

import { getContentContext } from "./content-context";
import { hasAnalyticsConsent } from "./consent";
import { googleAnalyticsPagePath } from "./consent-bootstrap";
import { getStoredCampaignAttribution, type CampaignAttribution } from "../attribution/campaign-attribution";

export type CtaLocation = "header" | "homepage" | "footer" | "unknown";
export type GptCtaLocation = "footer" | "api_pulse" | "guides_findings" | "homepage";
export type GuidePageType = "guide" | "benchmark" | "unknown";
export type GuideCtaType = "scan" | "contact" | "pricing" | "unknown";
export type ReportCtaType = "share" | "email" | "monitor" | "checklist" | "sample_report" | "pricing" | "unknown";
export type PricingCtaType = "free_scan" | "sample_report" | "one_time_review" | "monitoring" | "contact_sales" | "unknown";
export type LeadFormType = "contact_sales" | "monitor_request" | "demo_request";
export type ScanSource = "homepage" | "header" | "dashboard" | "release" | "study" | "unknown";
export type ScanTargetType = "domain" | "url" | "unknown";
export type McpLightAction = "copy" | "scan" | "connect" | "support";

type BaseDataLayerEvent =
  | { event: "pricing_viewed"; page_path: "/pricing" }
  | { event: "sample_report_viewed"; page_path: "/sample-report" }
  | { event: "contact_clicked"; cta_location: CtaLocation }
  | { event: "sign_in_clicked"; cta_location: Extract<CtaLocation, "header" | "unknown"> }
  | { event: "guide_cta_clicked"; page_type: GuidePageType; cta_type: GuideCtaType }
  | { event: "report_cta_clicked"; cta_type: ReportCtaType }
  | { event: "hero_book_demo_clicked" }
  | { event: "hero_sample_report_clicked" }
  | { event: "pricing_cta_clicked"; cta_type: PricingCtaType; plan: string }
  | { event: "gpt_cta_clicked"; location: GptCtaLocation; destination: "certscore_gpt"; url: string }
  | { event: "lead_form_submit_attempted"; form_type: LeadFormType }
  | { event: "scan_started"; scan_source: ScanSource; scan_target_type: ScanTargetType; scan_status: "queued" }
  | { event: "scan_completed"; scan_source: Exclude<ScanSource, "header">; scan_status: "completed" }
  | { event: "campaign_landing_page_viewed"; page_path: string }
  | { event: "registration_completed"; auth_method: "password" | "google" | "unknown" }
  | { event: "first_scan_completed"; scan_source: Exclude<ScanSource, "header"> }
  | { event: "second_distinct_domain_scanned"; scan_source: Exclude<ScanSource, "header"> }
  | { event: "mcp_light_action"; action: McpLightAction; target: string };

export type CertScoreDataLayerEvent = BaseDataLayerEvent & { page_type?: GuidePageType | "release" | "study" | "solution"; content_id?: string; cta_location?: CtaLocation | "inline_scan" };

export type CampaignAttributedDataLayerEvent = CertScoreDataLayerEvent & {
  campaign_attribution?: CampaignAttribution;
};

type CertScoreDataLayerNavigationEvent = CampaignAttributedDataLayerEvent & {
  eventCallback?: () => void;
  eventTimeout?: number;
};

const pushedEventKeys = new Set<string>();

function withCampaignAttribution(event: CertScoreDataLayerEvent): CampaignAttributedDataLayerEvent {
  const attribution = getStoredCampaignAttribution();
  const editorial = !event.content_id ? getContentContext(window.location?.pathname ?? "") : undefined;
  // A landing identifies content, but does not imply that its scan CTA was used.
  const context = event.event === "scan_started" ? editorial
    : event.event === "campaign_landing_page_viewed" && editorial
      ? { page_type: editorial.page_type, content_id: editorial.content_id } : undefined;
  return { ...context, ...event, ...(attribution ? { campaign_attribution: attribution } : {}) };
}

function pushGoogleAnalyticsEvent(event: CampaignAttributedDataLayerEvent, eventCallback?: () => void, eventTimeout?: number) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }

  const { event: eventName, campaign_attribution, ...properties } = event;
  const parameters: Record<string, unknown> = properties;
  // These caller-supplied destinations are useful locally and may contain private URLs.
  delete parameters.url;
  delete parameters.target;
  if (typeof parameters.page_path === "string") parameters.page_path = googleAnalyticsPagePath(parameters.page_path);
  window.gtag("event", eventName, {
    ...parameters,
    ...campaign_attribution,
    ...(eventCallback ? { event_callback: eventCallback } : {}),
    ...(eventTimeout ? { event_timeout: eventTimeout } : {})
  });
}

export function pushDataLayerEvent(event: CertScoreDataLayerEvent) {
  if (typeof window === "undefined") {
    return;
  }

  if (!hasAnalyticsConsent()) {
    return;
  }

  window.dataLayer = window.dataLayer ?? [];
  const attributedEvent = withCampaignAttribution(event);
  window.dataLayer.push(attributedEvent);
  pushGoogleAnalyticsEvent(attributedEvent);
}

export function pushDataLayerEventBeforeNavigation(event: CertScoreDataLayerEvent, timeoutMs = 300) {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }

  if (!hasAnalyticsConsent()) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    let didResolve = false;
    const finish = () => {
      if (didResolve) {
        return;
      }

      didResolve = true;
      resolve();
    };
    const timeout = window.setTimeout(finish, timeoutMs);
    const attributedEvent = withCampaignAttribution(event);
    const eventWithCallback: CertScoreDataLayerNavigationEvent = {
      ...attributedEvent,
      eventCallback: () => {
        window.clearTimeout(timeout);
        finish();
      },
      eventTimeout: timeoutMs
    };

    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push(eventWithCallback);
    pushGoogleAnalyticsEvent(attributedEvent, finish, timeoutMs);
  });
}

export function pushDataLayerEventOnce(key: string, event: CertScoreDataLayerEvent) {
  if (typeof window === "undefined" || !hasAnalyticsConsent() || pushedEventKeys.has(key)) {
    return;
  }

  pushedEventKeys.add(key);
  pushDataLayerEvent(event);
}

export function getScanTargetType(value: string): ScanTargetType {
  const normalized = value.trim().toLowerCase();

  if (!normalized) {
    return "unknown";
  }

  if (/^https?:\/\//.test(normalized) || normalized.includes("/")) {
    return "url";
  }

  if (normalized.includes(".")) {
    return "domain";
  }

  return "unknown";
}
