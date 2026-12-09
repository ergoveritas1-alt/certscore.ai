import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { getBetterAuthSessionUser } from "../better-auth/session";
import { normalizeEmail } from "../auth-flows/user";
import { getAuditRuleVerifiability } from "../../lib/scans/audit-rule-verifiability";
import { assessInitialConsentPreferences, type InitialConsentPreferences } from "@certscore/contracts";

const annotationReportId = "d6ff7645-557e-42cf-b225-6737490a241d";
const savedEvidenceScanId = "ed2e778e-8d72-45ca-849a-5491f10549f3";
const reviewers = new Set(["jonneke.roepers@sits.com", "bmasek@gmail.com"]);
const scanIdSchema = z.string().uuid();
const ruleSchema = z.object({
  id: z.string(),
  title: z.string(),
  result: z.enum(["Met", "Failed", "Critical failure", "Unassessed", "Not applicable"]),
  coverage: z.enum(["direct", "review", "gap"]),
  weight: z.number().min(0).max(1),
  scope: z.string().nullable(),
  evidence: z.string(),
  evidenceDetails: z.string().min(1).optional(),
  automaticAssessmentBasis: z.string().min(1).optional(),
  catalogPages: z.array(z.object({
    id: z.string().uuid(),
    label: z.string(),
    items: z.array(z.object({
      id: z.string(),
      kind: z.enum(["cookie", "request"]),
      name: z.string(),
      status: z.enum(["match", "review"]),
      purpose: z.string().optional(),
      vendor: z.string().optional(),
      source: z.object({
        resource: z.string(),
        occurrenceId: z.string().min(1).optional(),
        cookieEventId: z.string().min(1).optional(),
        cookieDomain: z.string().min(1).optional(),
        catalogRule: z.string().min(1).optional(),
      }),
    })),
  })).optional(),
  guide: z.object({
    sheet: z.string(),
    row: z.number().int().positive(),
    criterion: z.string(),
    guideRow: z.number().int().positive().nullable(),
    yes: z.string().nullable(),
    no: z.string().nullable(),
    notApplicable: z.string().nullable(),
    revision: z.object({
      criterion: z.string().min(1),
      explanation: z.string().min(1),
      originalAnswer: z.string().min(1).optional(),
      proposedAnswer: z.string().min(1).optional(),
      notApplicable: z.string().min(1).optional(),
    }).optional(),
    scoringClarification: z.object({
      failed: z.string().min(1),
      unassessed: z.string().min(1),
    }).optional(),
  }),
  evidenceItems: z.array(z.object({
    label: z.string(),
    summary: z.string().optional(),
    pointer: z.string().startsWith("/"),
    observation: z.unknown(),
    supportsFailure: z.boolean().optional(),
  })),
}).transform(({ automaticAssessmentBasis, ...rule }) => {
  const defaultVerifiability = getAuditRuleVerifiability(rule.id, rule.guide.revision?.explanation);
  const verifiability = automaticAssessmentBasis && rule.coverage === "direct" && rule.evidenceItems.length > 0 &&
    defaultVerifiability?.kind !== "manual"
    ? { kind: "automatic" as const, basis: automaticAssessmentBasis }
    : defaultVerifiability;
  if (rule.id === "CM-011" && rule.result === "Failed" && rule.coverage === "direct" &&
      rule.evidenceItems.some(item => item.supportsFailure && item.pointer.endsWith("/withdrawal/dirtySettingsInventory"))) {
    return { ...rule, verifiability: {
      kind: "automatic" as const,
      basis: "Match the replay request to the complete Cookie settings inventory for the same page. A verified non-essential request with no corresponding entry is enough to fail this check.",
    } };
  }
  if (rule.result === "Not applicable") {
    const confirmed = rule.coverage === "direct" && (rule.guide.notApplicable?.trim() || rule.guide.revision?.notApplicable?.trim()) &&
      rule.scope?.trim() && rule.evidence.trim() &&
      rule.evidenceItems.some(item => item.observation != null);
    const applicabilityBasis = (rule.guide.revision?.notApplicable && rule.guide.revision.explanation) ||
      (rule.id === "CO-015" && rule.evidenceItems.some(item => item.pointer.endsWith("/siteMetadata/embedActivationInventory"))
        ? "A complete initial DOM inventory with zero activation candidates and no observed frame events supports N/A on the scanned pages. The inventory checks deferred-embed markup, activation markers and English control labels."
        : undefined);
    return confirmed ? { ...rule, verifiability: applicabilityBasis ? { kind: "automatic" as const, basis: applicabilityBasis } : verifiability } : {
      ...rule, verifiability, result: "Unassessed" as const,
      coverage: rule.coverage === "direct" ? "gap" as const : rule.coverage,
    };
  }
  if (verifiability?.kind !== "manual") return { ...rule, verifiability };
  return {
    ...rule,
    verifiability,
    result: "Unassessed" as const,
    coverage: rule.coverage === "direct" ? "review" as const : rule.coverage,
  };
});
const snapshotSchema = z.object({
  evidenceScanId: scanIdSchema,
  pageCount: z.number().int().positive().optional(),
  focusedCriterionId: z.string().min(1).optional(),
  focusedCriterionIds: z.array(z.string().min(1)).min(1).optional(),
  cookieNames: z.array(z.string().min(1)).optional(),
  workbookSha256: z.string().regex(/^[a-f0-9]{64}$/),
  areas: z.array(z.object({
    name: z.string(),
    scope: z.string().optional(),
    axes: z.array(z.object({
      name: z.string(),
      label: z.string(),
      assessmentNote: z.object({
        status: z.literal("no_versions_verified"),
        detail: z.string().min(1),
      }).optional(),
      rules: z.array(ruleSchema).min(1),
    })).min(1),
  })).min(1).max(5),
}).transform(({ focusedCriterionId, focusedCriterionIds, ...snapshot }) => ({
  ...snapshot,
  focusedCriterionIds: focusedCriterionIds ?? (focusedCriterionId ? [focusedCriterionId] : undefined),
})).refine(snapshot => {
  if (!snapshot.focusedCriterionIds) {
    return snapshot.areas.length === 5 && snapshot.areas.every(area => area.axes.length >= 3);
  }
  const rules = snapshot.areas.flatMap(area => area.axes.flatMap(axis => axis.rules));
  const ids = new Set(snapshot.focusedCriterionIds);
  return rules.length === snapshot.focusedCriterionIds.length && rules.every(rule => ids.delete(rule.id));
});

export type LocalAuditRadarSnapshot = z.infer<typeof snapshotSchema>;

function assessCookiesRequiringConsent(rules: z.infer<typeof ruleSchema>[]) {
  const rule = rules.find(rule => rule.id === "CO-002");
  const catalogPages = rules.find(rule => rule.id === "CM-001")?.catalogPages;
  if (!rule || !catalogPages?.length) return;

  const observations = catalogPages.map((page, index) => {
    const cookies = page.items.filter(item => item.kind === "cookie");
    const matches = cookies.filter(({ status, name, purpose, vendor, source }) =>
      status === "match" && purpose && vendor && source.resource === name &&
      source.cookieDomain && source.cookieEventId && source.catalogRule);
    const needsReview = cookies.filter(cookie => !matches.includes(cookie));
    const summary = [
      matches.length ? matches.map(cookie => `${cookie.name} (${cookie.vendor}, ${cookie.purpose?.replaceAll("_", " ")})`).join(" · ") : null,
      needsReview.length ? `Consent requirement needs review: ${needsReview.map(cookie => cookie.name).join(", ")}` : null,
    ].filter(Boolean).join(" · ");
    return {
      page: page.label,
      evidence: {
        label: `${page.label} · Saved pre-choice cookie catalog`,
        pointer: `/rows/${index}/items`,
        observation: { pageId: page.id, matches, needsReview },
        summary: summary || "No cookies in the retained pre-choice sample. Site-wide absence remains unverified.",
      },
    };
  });
  const matchedPages = observations.filter(page => page.evidence.observation.matches.length);
  if (!matchedPages.length) return;

  const scope = matchedPages.map(page => page.page).join(" · ");
  rule.result = "Met";
  rule.coverage = "direct";
  rule.scope = `${scope} · Positive catalog matches`;
  rule.evidence = `The scan found optional cookies on ${scope} that require consent.`;
  rule.evidenceDetails = "The check uses known cookie names and purposes, such as advertising or session replay. CO-003 checks whether those cookies appeared before the visitor chose.";
  rule.evidenceItems = observations.map(page => page.evidence);
  rule.verifiability = {
    kind: "automatic",
    basis: "Treat an exact match to a non-essential catalog entry as requiring consent for this inventory check. One retained match establishes Yes. A No requires evidence that the relevant cookie inventory is complete and each item is classified.",
  };
}

function collectCookieNames(snapshot: LocalAuditRadarSnapshot) {
  const names = new Set(snapshot.cookieNames);
  const add = (name: unknown) => {
    if (typeof name === "string" && name.length <= 4096 && /^[!-~]+$/.test(name) && !/[=;,]/.test(name)) {
      names.add(name);
    }
  };
  const collect = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }
    const row = value as Record<string, unknown>;
    add(row.cookieName);
    if (row.column === "cookieName") add(row.value);
    if ([row.kind, row.storageType, row.type, row.method].includes("cookie")) add(row.name);
    if (Array.isArray(row.cookies)) {
      for (const cookie of row.cookies) {
        add(cookie && typeof cookie === "object" ? cookie.name : cookie);
      }
    }
    Object.values(row).forEach(collect);
  };

  for (const rule of snapshot.areas.flatMap(area => area.axes).flatMap(axis => axis.rules)) {
    for (const page of rule.catalogPages ?? []) collect(page.items);
    for (const item of rule.evidenceItems) collect(item.observation);
  }
  return [...names];
}

export async function loadLocalAuditRadar(
  scanId: string, host: string | null, preferences?: InitialConsentPreferences,
): Promise<LocalAuditRadarSnapshot | null> {
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? "")) return null;
  const evidenceScanId = scanId === annotationReportId ? savedEvidenceScanId : scanId;
  if (!scanIdSchema.safeParse(evidenceScanId).success) return null;
  const viewer = await getBetterAuthSessionUser({ disableCookieCache: true, requireVerifiedEmail: true });
  if (!viewer || !reviewers.has(normalizeEmail(viewer.email))) return null;

  const filename = evidenceScanId === savedEvidenceScanId ? "local-report-audit-radar.json"
    : `local-report-audit-radar-${evidenceScanId}.json`;
  const artifact = path.resolve(process.cwd(), "../../artifacts/jonneke-radar-first-pass", filename);
  try {
    const snapshot = snapshotSchema.safeParse(JSON.parse(await readFile(artifact, "utf8")));
    if (!snapshot.success || snapshot.data.evidenceScanId !== evidenceScanId) return null;
    const rules = snapshot.data.areas.flatMap(area => area.axes).flatMap(axis => axis.rules);
    if (evidenceScanId === scanId) assessCookiesRequiringConsent(rules);
    if (preferences && evidenceScanId === scanId) {
      const rule = rules.find(rule => rule.id === "CM-014");
      if (rule) {
        const { rows, result, explanation } = assessInitialConsentPreferences(preferences);
        rule.result = result;
        rule.coverage = result === "Unassessed" ? "review" : "direct";
        rule.scope = "Starting page · before any choice";
        rule.evidence = result === "Met" ? "All optional settings were already off when the scanner opened Cookie settings." : explanation;
        rule.evidenceItems = [{
          label: "Initial category and service states",
          pointer: "/individualSelection/initialPreferences",
          observation: preferences,
          summary: rows.map(row => `${row.label}: ${row.state.toLowerCase()}`).join(" · "),
        }];
      }
    }
    return { ...snapshot.data, cookieNames: collectCookieNames(snapshot.data) };
  } catch (error) {
    if (error instanceof SyntaxError || (error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
