import { z } from "zod";

export const individualSelectionResources = {
  "selection-analytics-pageview.json": "analytics",
  "selection-analytics-engagement.json": "analytics",
  "selection-advertising-impression.json": "advertising",
} as const;

const selectionRequest = z.object({
  resource: z.enum(Object.keys(individualSelectionResources) as [keyof typeof individualSelectionResources]),
  httpStatus: z.number().int().min(100).max(599),
  afterVerificationMs: z.number().int().nonnegative(),
});

export const initialIndividualPreferencesSchema = z.object({
  capturedAt: z.string().datetime(),
  categories: z.object({ analytics: z.boolean(), advertising: z.boolean() }).strict(),
  services: z.object({
    pageview: z.boolean().nullable(),
    performance: z.boolean().nullable(),
    advertising: z.boolean().nullable(),
  }).strict().optional(),
}).strict();

export type InitialConsentPreferences = z.infer<typeof initialIndividualPreferencesSchema>;

export function assessInitialConsentPreferences(preferences: InitialConsentPreferences) {
  const rows = [
    { label: "Analytics category", checked: preferences.categories.analytics },
    { label: "Advertising category", checked: preferences.categories.advertising },
    { label: "Pageview Analytics service", checked: preferences.services?.pageview ?? null },
    { label: "Performance Analytics service", checked: preferences.services?.performance ?? null },
    { label: "Advertising service", checked: preferences.services?.advertising ?? null },
  ].map(row => ({ ...row, state: row.checked === null ? "Unobserved" : row.checked ? "On" : "Off" }));
  const preselected = rows.filter(row => row.checked === true);
  const missing = rows.filter(row => row.checked === null);
  const result: "Critical failure" | "Unassessed" | "Met" = preselected.length ? "Critical failure" : missing.length ? "Unassessed" : "Met";
  const explanation = preselected.length
    ? `The scanner observed these controls preselected before any choice (${preselected.map(row => row.label).join(", ")}).`
    : missing.length ? `Initial states remain unobserved for ${missing.map(row => row.label).join(", ")}.`
    : "The scanner opened Cookie settings in a fresh browser context on the starting page. Both optional categories and all three individual services were off before any toggle or save.";
  return { rows, result, explanation };
}

export const localConsentExpiryRenewalSchema = z.object({
  cookieName: z.literal("certscore_klaro_fixture"),
  declaredLifetimeSeconds: z.number().int().min(1).max(12),
  visits: z.array(z.object({
    choice: z.enum(["Accept", "Reject"]),
    clickedAtMs: z.number().int().positive(),
    expiresAtMs: z.number().int().positive(),
    cookieAbsentAtMs: z.number().int().positive(),
    renewedPromptAtMs: z.number().int().positive(),
  }).strict().refine(visit =>
    visit.clickedAtMs < visit.expiresAtMs && visit.expiresAtMs <= visit.cookieAbsentAtMs &&
    visit.cookieAbsentAtMs <= visit.renewedPromptAtMs)).max(2),
}).strict().refine(evidence =>
  new Set(evidence.visits.map(visit => visit.choice)).size === evidence.visits.length &&
  evidence.visits.every(visit => Math.abs((visit.expiresAtMs - visit.clickedAtMs) / 1_000 -
    evidence.declaredLifetimeSeconds) <= 2));

const base = {
  version: z.literal("local_individual_selection.v1"),
  url: z.string().url(),
  initialPreferences: initialIndividualPreferencesSchema.optional(),
  consentExpiryRenewal: localConsentExpiryRenewalSchema.optional(),
};
function independentSelectionSave<Pageview extends boolean, Performance extends boolean>(
  pageview: Pageview, performance: Performance,
) {
  const choices = z.object({
    pageview: z.literal(pageview),
    performance: z.literal(performance),
    advertising: z.literal(false),
  });
  return z.object({
    cookie: choices,
    manager: choices,
    cmpRecord: choices,
    savedAt: z.string().datetime(),
  });
}

export const independentAnalyticsSelectionSchema = z.tuple([
  independentSelectionSave(true, false),
  independentSelectionSave(false, true),
]);

export const localDirtyCookieNames = ["_clck", "fs_uid", "_ttp", "_pin_unauth"] as const;
export const localDirtyCookieServiceIds = ["clarity-replay", "fullstory-replay", "tiktok-advertising", "pinterest-advertising"] as const;
const dirtyCookiePresence = z.object({
  _clck: z.boolean(), fs_uid: z.boolean(), _ttp: z.boolean(), _pin_unauth: z.boolean(),
}).strict();

export const localConsentControlCoverageSchema = z.object({
  advertising: z.object({
    observationMs: z.number().int().positive(),
    durationMs: z.number().int().nonnegative(),
    saves: z.array(z.object({
      enabled: z.boolean(),
      readback: z.object({ cookie: z.boolean(), manager: z.boolean(), cmpRecord: z.boolean() }),
      verifiedAtMs: z.number().int().positive(),
      requests: z.array(selectionRequest).max(4),
    })).length(2),
  }).refine(evidence => evidence.saves.every((save, index) =>
    save.enabled === (index === 0) && Object.values(save.readback).every(state => state === save.enabled) &&
    save.requests.every(request => request.resource === "selection-advertising-impression.json" &&
      request.afterVerificationMs <= evidence.observationMs)) &&
    evidence.saves[0]!.verifiedAtMs + evidence.observationMs <= evidence.saves[1]!.verifiedAtMs).optional(),
  dirty: z.object({
    url: z.string().url(),
    durationMs: z.number().int().nonnegative(),
    beforeChoice: dirtyCookiePresence,
    allEnabled: dirtyCookiePresence,
    controls: z.array(z.object({
      cookieName: z.enum(localDirtyCookieNames),
      label: z.string().min(1).max(80),
      otherControlsStillEnabled: z.literal(true),
      disabledReadback: z.object({ cookie: z.literal(false), manager: z.literal(false) }),
      cookiesAfterSave: dirtyCookiePresence,
    })).length(localDirtyCookieNames.length),
  }).refine(evidence => evidence.controls.every((control, index) =>
    control.cookieName === localDirtyCookieNames[index] && control.label.endsWith(`(${control.cookieName})`))).optional(),
  addedWaitMs: z.number().int().nonnegative(),
}).strict();

export const localIndividualSelectionSchema = z.discriminatedUnion("status", [
  z.object({ ...base, status: z.literal("unavailable"), reason: z.string() }),
  z.object({
    ...base,
    status: z.literal("completed"),
    saved: z.object({ analytics: z.literal(true), advertising: z.literal(false) }),
    observationMs: z.number().int().positive(),
    requests: z.array(selectionRequest).max(24),
    independentAnalyticsSaves: independentAnalyticsSelectionSchema.optional(),
    consentControlCoverage: localConsentControlCoverageSchema.optional(),
  }),
]);

export type LocalIndividualSelection = z.infer<typeof localIndividualSelectionSchema>;

export function summarizeIndividualSelection(result: Extract<LocalIndividualSelection, { status: "completed" }>) {
  const successful = result.requests.filter(request => request.httpStatus >= 200 && request.httpStatus < 300);
  return {
    analytics: successful.filter(request => individualSelectionResources[request.resource] === "analytics").length,
    advertising: successful.filter(request => individualSelectionResources[request.resource] === "advertising").length,
  };
}
