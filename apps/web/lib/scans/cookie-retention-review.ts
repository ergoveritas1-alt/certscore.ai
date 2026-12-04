import { sanitizeEvidenceRequestUrl } from "@certscore/contracts";

export const COOKIE_RETENTION_THRESHOLDS = {
  contextDays: 90,
  moderateReviewDays: 180,
  mainReviewDays: 365,
  euPracticeReferenceDays: 395,
  severeReviewDays: 730
} as const;

export type CookieRetentionReviewSeverity = "high" | "medium" | "low";
export type CookieRetentionReviewConfidence = "strong" | "good" | "moderate";
export type CookieRetentionReviewDisposition = "eligible" | "audit_only" | "suppress";

export type CookieRetentionEvidence = {
  category: "tracking" | "analytics" | "unknown" | "essential" | "session" | "other";
  classification: string | null;
  domain: string;
  durationDays: number | null;
  expiresAt: string | null;
  initiatorUrl: string | null;
  lifespanSource?: "browser_expiry" | "expires";
  lifespanSeconds?: number;
  maxAgeSeconds: number | null;
  name: string;
  pageUrl: string;
  party: "first_party" | "third_party" | "unknown";
  path: string | null;
  responseUrl: string | null;
  setAtMs: number | null;
  setBeforeConsent: boolean | null;
  setMethod: string | null;
  sourceRequestUrl: string | null;
  sourceRefs?: string[];
  thresholdBasis: string;
  vendor: string | null;
};

export type CookieRetentionReviewEvaluation = {
  confidence: CookieRetentionReviewConfidence;
  disposition: CookieRetentionReviewDisposition;
  evidence: CookieRetentionEvidence[];
  label: string;
  negativeEvidenceFlags: string[];
  severity: CookieRetentionReviewSeverity;
  trigger?: { cookie: CookieRetentionEvidence; thresholdDays: number; context?: string };
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function getString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

function getNumber(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim().length > 0) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

function getBoolean(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "boolean") {
      return value;
    }
  }
  return null;
}

function getRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    const record = asRecord(entry);
    if (record) {
      return [record];
    }
    if (typeof entry !== "string" || entry.trim().length === 0) {
      return [];
    }
    try {
      const parsed: unknown = JSON.parse(entry);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
      }
      const parsedRecord = asRecord(parsed);
      return parsedRecord ? [parsedRecord] : [];
    } catch {
      return [];
    }
  });
}

function getEvidenceRows(rawEvidence: Record<string, unknown> | null | undefined) {
  if (!rawEvidence) {
    return [];
  }
  return [
    ...getRows(rawEvidence.longLivedCookieEvidence),
    ...getRows(rawEvidence.long_lived_cookie_evidence),
    ...getRows(rawEvidence.cookieRetentionEvidence),
    ...getRows(rawEvidence.cookie_retention_evidence),
    ...getRows(rawEvidence.runtimeCookieEvidence),
    ...getRows(rawEvidence.runtime_cookie_evidence),
    ...getRows(rawEvidence.cookieInventory),
    ...getRows(rawEvidence.cookie_inventory),
    ...getRows(rawEvidence.cookies),
    ...(Array.isArray(rawEvidence.signalValue) ? getRows(rawEvidence.signalValue) : [])
  ];
}

function getDurationDays(row: Record<string, unknown>) {
  const explicit = getNumber(row, ["durationDays", "duration_days", "lifetimeDays", "lifetime_days", "retentionDays", "retention_days"]);
  if (explicit !== null) {
    return explicit;
  }
  const maxAgeSeconds = getNumber(row, ["maxAge", "max_age", "maxAgeSeconds", "max_age_seconds"]);
  if (maxAgeSeconds !== null && maxAgeSeconds > 0) {
    return maxAgeSeconds / 86400;
  }
  return null;
}

function getMaxAgeSeconds(row: Record<string, unknown>) {
  const value = getNumber(row, ["maxAge", "max_age", "maxAgeSeconds", "max_age_seconds"]);
  return value !== null && value > 0 ? value : null;
}

function normalizeCategory(classification: string | null, name: string) {
  const haystack = `${classification ?? ""} ${name}`.toLowerCase();
  if (/session\b/.test(haystack)) {
    return "session" as const;
  }
  if (/essential|strictly necessary|necessary|functional|security|authentication/.test(haystack)) {
    return "essential" as const;
  }
  if (/advert|marketing|retarget|targeting|adtech|identity|pixel|cross[-\s]?context|tracking/.test(haystack)) {
    return "tracking" as const;
  }
  if (/analytics|measurement|statistics|performance/.test(haystack)) {
    return "analytics" as const;
  }
  if (/unknown|unclassified|uncategorized|unmapped/.test(haystack)) {
    return "unknown" as const;
  }
  if (/^(_fbp|_fbc|gcl_|fr$|bcookie|li_sugr|muid|demdex|uuid2|ttclid|ttp)/i.test(name)) {
    return "tracking" as const;
  }
  if (/^(_ga|_gid|_gat|ga_|clck|clsk)/i.test(name)) {
    return "analytics" as const;
  }
  return "other" as const;
}

function normalizeParty(value: string | null, thirdParty: boolean | null): CookieRetentionEvidence["party"] {
  if (thirdParty === true || /third/i.test(value ?? "")) {
    return "third_party";
  }
  if (thirdParty === false || /first/i.test(value ?? "")) {
    return "first_party";
  }
  return "unknown";
}

export function getCookieRetentionEvidence(rawEvidence: Record<string, unknown> | null | undefined): CookieRetentionEvidence[] {
  return getEvidenceRows(rawEvidence).flatMap((row) => {
    const name = getString(row, ["name", "cookieName", "cookie_name", "key"]);
    const domain = getString(row, ["domain", "cookieDomain", "cookie_domain", "host", "hostname"]);
    const pageUrl = getString(row, ["pageUrl", "page_url", "scanUrl", "scan_url", "sourcePageUrl", "source_page_url"]);
    const durationDays = getDurationDays(row);
    const maxAgeSeconds = getMaxAgeSeconds(row);
    const lifespanSource = getString(row, ["lifespanSource", "lifespan_source"]);
    const lifespanSeconds = getNumber(row, ["lifespanSeconds", "lifespan_seconds"]);
    const classification = getString(row, ["classification", "category", "purpose", "vendorCategory", "vendor_category", "cookieCategory", "cookie_category"]);
    const vendor = getString(row, ["vendor", "vendorName", "vendor_name", "provider"]);
    const sourceRequestUrl = getString(row, ["sourceRequestUrl", "source_request_url", "requestUrl", "request_url", "responseUrl", "response_url"]);
    const sourceRefs = Array.isArray(row.sourceRefs) ? row.sourceRefs.filter((ref: unknown): ref is string =>
      typeof ref === "string" && /^CanonicalEvidenceBundle\.json#(?:cookieEvents\.\d+|cookieSnapshots\.\d+\.cookies\.\d+|networkResponseEvents\.\d+)$/.test(ref)).slice(0, 2) : [];
    const thresholdBasis = getString(row, ["thresholdBasis", "threshold_basis", "basis"]) ??
      (durationDays !== null ? `${Math.round(durationDays)} days observed against CertScore.ai cookie-retention review thresholds.` : "");
    const category = normalizeCategory(classification, name ?? "");
    const party = normalizeParty(getString(row, ["party", "firstPartyStatus", "first_party_status"]), getBoolean(row, ["thirdParty", "third_party"]));

    if (!name || !domain || !pageUrl || durationDays === null || !classification || thresholdBasis.length === 0) {
      return [];
    }

    return [{
      category,
      classification,
      domain,
      durationDays,
      expiresAt: getString(row, ["expiresAt", "expires_at", "cookieExpirationDate", "cookie_expiration_date"]),
      initiatorUrl: getString(row, ["initiatorUrl", "initiator_url", "cookieInitiatorUrl", "cookie_initiator_url"]),
      ...(lifespanSource === "browser_expiry" || lifespanSource === "expires" ? { lifespanSource } : {}),
      ...(lifespanSeconds !== null ? { lifespanSeconds } : {}),
      maxAgeSeconds,
      name,
      pageUrl,
      party,
      path: getString(row, ["path", "cookiePath", "cookie_path"]),
      responseUrl: getString(row, ["responseUrl", "response_url"]),
      setAtMs: getNumber(row, ["setAtMs", "set_at_ms"]),
      setBeforeConsent: getBoolean(row, ["setBeforeConsent", "set_before_consent", "beforeConsent", "before_consent"]),
      setMethod: getString(row, ["setMethod", "set_method", "cookieSetMethod", "cookie_set_method"]),
      sourceRequestUrl,
      ...(sourceRefs.length ? { sourceRefs } : {}),
      thresholdBasis,
      vendor,
    }];
  });
}

function hasRetentionEscalationEvidence(cookie: CookieRetentionEvidence) {
  return cookie.setBeforeConsent === true;
}

export function evaluateCookieRetentionReview(rawEvidence: Record<string, unknown> | null | undefined): CookieRetentionReviewEvaluation {
  const concreteEvidence = getCookieRetentionEvidence(rawEvidence);
  const eligibleEvidence = concreteEvidence.filter((cookie) =>
    cookie.durationDays !== null &&
    cookie.durationDays >= COOKIE_RETENTION_THRESHOLDS.moderateReviewDays &&
    cookie.category !== "essential" &&
    cookie.category !== "session"
  );
  const mainThresholdEvidence = eligibleEvidence.filter((cookie) => cookie.durationDays !== null && cookie.durationDays >= COOKIE_RETENTION_THRESHOLDS.mainReviewDays);
  const trackingEvidence = eligibleEvidence.filter((cookie) => cookie.category === "tracking");
  const analyticsEvidence = eligibleEvidence.filter((cookie) => cookie.category === "analytics");
  const unknownEvidence = eligibleEvidence.filter((cookie) => cookie.category === "unknown" || cookie.category === "other");
  const severeTrackingEvidence = trackingEvidence.filter((cookie) => cookie.durationDays !== null && cookie.durationDays >= COOKIE_RETENTION_THRESHOLDS.severeReviewDays);
  const mainThresholdClassifiedEvidence = eligibleEvidence.filter((cookie) =>
    (cookie.category === "tracking" || cookie.category === "analytics") &&
    (cookie.durationDays ?? 0) >= COOKIE_RETENTION_THRESHOLDS.mainReviewDays
  );
  const highEscalationEvidence = eligibleEvidence.filter((cookie) =>
    (cookie.category === "tracking" || cookie.category === "analytics" || cookie.category === "unknown" || cookie.category === "other") &&
    ((cookie.durationDays ?? 0) >= COOKIE_RETENTION_THRESHOLDS.severeReviewDays || hasRetentionEscalationEvidence(cookie))
  );
  const moderateTrackingReviewEvidence = trackingEvidence.filter((cookie) =>
    (cookie.durationDays ?? 0) >= COOKIE_RETENTION_THRESHOLDS.moderateReviewDays &&
    (cookie.durationDays ?? 0) < COOKIE_RETENTION_THRESHOLDS.mainReviewDays
  );
  const moderateTrackingReviewQualifies =
    moderateTrackingReviewEvidence.length >= 2 ||
    moderateTrackingReviewEvidence.some((cookie) => Boolean(cookie.vendor || cookie.sourceRequestUrl));

  if (concreteEvidence.length === 0) {
    return {
      confidence: "moderate",
      disposition: "suppress",
      evidence: [],
      label: "Long-lived cookie retention review",
      negativeEvidenceFlags: ["missing_cookie_duration"],
      severity: "low"
    };
  }

  if (eligibleEvidence.length === 0) {
    return {
      confidence: "moderate",
      disposition: "suppress",
      evidence: [],
      label: "Long-lived cookie retention review",
      negativeEvidenceFlags: [],
      severity: "low"
    };
  }

  const severity: CookieRetentionReviewSeverity =
    severeTrackingEvidence.length > 0 ||
    highEscalationEvidence.length > 0
      ? "high"
      : mainThresholdClassifiedEvidence.length > 0 || moderateTrackingReviewQualifies || mainThresholdEvidence.length > 0
        ? "medium"
        : "low";
  const disposition: CookieRetentionReviewDisposition =
    severity === "high"
      ? "eligible"
      : severity === "low" ||
        (mainThresholdEvidence.length === 0 && !moderateTrackingReviewQualifies) ||
        (mainThresholdClassifiedEvidence.length === 0 && moderateTrackingReviewEvidence.length === 0)
      ? "audit_only"
      : "eligible";
  const confidence: CookieRetentionReviewConfidence =
    trackingEvidence.some((cookie) => (cookie.durationDays ?? 0) >= COOKIE_RETENTION_THRESHOLDS.mainReviewDays && Boolean(cookie.vendor || cookie.sourceRequestUrl))
      ? "strong"
      : mainThresholdEvidence.some((cookie) => cookie.category === "tracking" || cookie.category === "analytics")
        ? "good"
        : "moderate";
  const label =
    trackingEvidence.length > 0 && unknownEvidence.length > 0
      ? "Long-lived tracking and unclassified cookies observed"
      : trackingEvidence.length > 0 || analyticsEvidence.length > 0
        ? "Long-lived tracking cookies observed"
        : unknownEvidence.length > 0
          ? "Long-lived unclassified cookies observed"
          : "Long-lived cookie retention review";

  // Use the same qualifying groups as eligibility and severity. Lower-tier
  // observations in the evidence list can be useful context without triggering review.
  const longest = (rows: CookieRetentionEvidence[]) =>
    rows.reduce<CookieRetentionEvidence | undefined>((best, cookie) =>
      !best || (cookie.durationDays ?? 0) > (best.durationDays ?? 0) ? cookie : best, undefined);
  const severe = longest(highEscalationEvidence.filter(cookie => (cookie.durationDays ?? 0) >= COOKIE_RETENTION_THRESHOLDS.severeReviewDays));
  const beforeConsent = longest(highEscalationEvidence.filter(hasRetentionEscalationEvidence));
  const main = longest(mainThresholdClassifiedEvidence);
  const moderate = longest(moderateTrackingReviewEvidence.length >= 2 ? moderateTrackingReviewEvidence
    : moderateTrackingReviewEvidence.filter(cookie => cookie.vendor || cookie.sourceRequestUrl));
  const mixed = longest(mainThresholdEvidence);
  const trigger = disposition !== "eligible" ? undefined
    : severe ? { cookie: severe, thresholdDays: COOKIE_RETENTION_THRESHOLDS.severeReviewDays }
    : beforeConsent ? { cookie: beforeConsent, thresholdDays: COOKIE_RETENTION_THRESHOLDS.moderateReviewDays, context: "A pre-consent write was also retained." }
    : main ? { cookie: main, thresholdDays: COOKIE_RETENTION_THRESHOLDS.mainReviewDays }
    : moderate ? { cookie: moderate, thresholdDays: COOKIE_RETENTION_THRESHOLDS.moderateReviewDays,
      context: moderateTrackingReviewEvidence.length >= 2 ? "At least two tracking cookies met the moderate review threshold." : "The tracking cookie had retained vendor or request evidence." }
    : mixed ? { cookie: mixed, thresholdDays: COOKIE_RETENTION_THRESHOLDS.mainReviewDays, context: "A separate tracking cookie met the moderate review threshold." }
    : undefined;

  return {
    confidence,
    disposition,
    evidence: eligibleEvidence,
    label,
    negativeEvidenceFlags: [],
    severity,
    ...(trigger ? { trigger } : {}),
  };
}

export function hasConcreteCookieRetentionReviewEvidence(rawEvidence: Record<string, unknown> | null | undefined) {
  return evaluateCookieRetentionReview(rawEvidence).disposition === "eligible";
}

export function describeCookieRetentionReview(review: CookieRetentionReviewEvaluation) {
  if (!review.trigger) return undefined;
  const { cookie: trigger, thresholdDays, context } = review.trigger;
  const { durationDays } = trigger;
  if (durationDays === null) return undefined;
  const matchesRecordedSeconds = trigger.lifespanSeconds !== undefined && durationDays === trigger.lifespanSeconds / 86400;
  const hasExpiryAtSetCookie = trigger.lifespanSource === "expires" && matchesRecordedSeconds && trigger.maxAgeSeconds === null &&
    trigger.setMethod === "set_cookie_header" && trigger.setAtMs !== null && trigger.setAtMs >= 0 &&
    trigger.expiresAt !== null && Number.isFinite(Date.parse(trigger.expiresAt));
  const durationBasis = trigger.lifespanSource === "browser_expiry" &&
    (trigger.lifespanSeconds === undefined || matchesRecordedSeconds) ? "browser_expiry"
    : trigger.maxAgeSeconds !== null && durationDays === trigger.maxAgeSeconds / 86400 ? "max_age"
    : hasExpiryAtSetCookie ? "expires"
    : "retained_duration";
  const durationLabel = durationBasis === "browser_expiry" ? "Time remaining at browser inspection"
    : durationBasis === "max_age" ? trigger.setMethod === "set_cookie_header"
      ? "Configured lifetime in Set-Cookie (Max-Age)" : "Configured lifetime (Max-Age)"
    : durationBasis === "expires" ? "Time to configured expiry at Set-Cookie observation"
    : "Retained runtime duration (source unspecified)";
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 20 });
  const relation = durationDays === thresholdDays ? "met" : "exceeded";
  const threshold = `CertScore.ai’s ${thresholdDays}-day cookie-retention review threshold`;
  return {
    cookieName: trigger.name,
    domain: trigger.domain,
    path: trigger.path,
    pageUrl: sanitizeEvidenceRequestUrl(trigger.pageUrl, { query: "omit" }) ?? null,
    sourceRequestUrl: trigger.sourceRequestUrl ? sanitizeEvidenceRequestUrl(trigger.sourceRequestUrl, { query: "omit" }) ?? null : null,
    ...(trigger.sourceRefs?.length ? { sourceRefs: trigger.sourceRefs } : {}),
    durationDays,
    durationBasis,
    thresholdDays,
    thresholdOperator: "greater_than_or_equal" as const,
    thresholdOwner: "CertScore.ai" as const,
    summary: `${trigger.name} on ${trigger.domain} ${relation} ${threshold}. ${durationLabel} was ${number.format(durationDays)} days.${context ? ` ${context}` : ""}`,
  };
}

export type CookieRetentionReviewPresentation = NonNullable<ReturnType<typeof describeCookieRetentionReview>>;
