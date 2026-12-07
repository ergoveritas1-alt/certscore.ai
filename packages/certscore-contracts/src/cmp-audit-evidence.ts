import { classifyPrivacySurface } from "./privacy-surface-classifier";
import {accessibilityRuleObservationSchema} from "./accessibility-audit";
import {captureFailureDiagnosticSchema} from "./capture-failure-diagnostic";
import {cmpNetworkCookieInventorySchema,projectNetworkCmpCookies} from "./cmp-network-cookie-inventory";
import { z } from "zod";
import { consentScopeExclusionSchema } from "./consent-scope-exclusion";
import {cmpInventoryManifestSchema,cmpCaptureProgressSchema} from "./cmp-inventory-manifest";
import { cmpVisibleInventorySchema, projectVisibleCmpInventory } from "./cmp-visible-inventory";
import { cmpLoadedInventorySchema, projectLoadedCmpInventory } from "./cmp-loaded-inventory";
import { cmpSdkServiceInventorySchema, projectSdkCmpServices } from "./cmp-sdk-service-inventory";
import { parseNamedCmpPartnerDisclosure } from "./cmp-named-disclosure";
import { possibleCmpCookieTemplate } from "./cmp-cookie-template";
export { possibleCmpCookieTemplate } from "./cmp-cookie-template";
export { parseNamedCmpPartnerDisclosure } from "./cmp-named-disclosure";

// Item evidence supplements the historical name-overlap counters.
const cmpCookieDeclarationMatchSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("matched"),
    basis: z.enum(["exact_name", "wildcard_pattern"]),
    providerBasis: z.enum(["exact_domain", "retained_vendor", "canonical_vendor"]).optional(),
    observedDomain: z.string().min(1).max(255),
    pageUrl: z.string().url().max(1800),
    observationRef: z.string().max(240),
    visitRelation: z.enum(["same_document", "separate_visits"]),
    declaration: z.object({
      name: z.string().min(1).max(160), provider: z.string().min(1).max(240).nullable(),
      purpose: z.string().max(240), duration: z.string().max(240),
      source: z.enum(["cmp_visible_inventory", "cmp_api_inventory", "cmp_loaded_inventory"]),
      ref: z.string().max(240),
    }).strict(),
  }).strict(),
  z.object({
    status: z.enum(["ambiguous_cookie", "ambiguous_declaration", "provider_unresolved", "scope_unverified", "declaration_details_unavailable"]),
  }).strict(),
]);

const cmpNamedDisclosureSchema = z.object({
  version: z.literal("cmp_named_partner_disclosure.v1"), excerpt: z.string().min(1).max(600),
  names: z.array(z.string().min(1).max(80)).min(1).max(20),
}).strict().refine(value => {
  const parsed = parseNamedCmpPartnerDisclosure(value.excerpt);
  return parsed && JSON.stringify(parsed.names) === JSON.stringify(value.names);
}, "Named partners must match the retained literal disclosure.");

export const CMP_PREFERENCE_POLICY_VERSION = "bounded_cmp_preferences.v1" as const;
export const CMP_PREFERENCE_BUDGET_MS = 17_000;
export const CMP_PREFERENCE_JOIN_MS = CMP_PREFERENCE_BUDGET_MS + 2_000;
/** Reserve two seconds for worker setup/retention within the selected GB-second ceiling.
 * Unknown deployed memory fails conservatively to the maximum Lambda size. */
export function cmpPreferenceBudgetMs(memoryMb: number = 3008, policy?: "coverage_25_gb_seconds.v1"): number {
  const memory = Number.isFinite(memoryMb) && memoryMb >= 512 && memoryMb <= 10240 ? memoryMb : 10240;
  return Math.min(CMP_PREFERENCE_BUDGET_MS, Math.floor((policy === "coverage_25_gb_seconds.v1" ? 25_000 : 56_000) * 1024 / memory) - 2_000);
}
export const cmpAuditCriterionSchema = z.enum(["categories", "services", "privacy_access", "consent_record", "duration", "declared_not_found", "found_not_declared", "cookie_information"]);
export type ExtendedCmpCriterion = z.infer<typeof cmpAuditCriterionSchema> | "implementation" | "prominence";

/** Scanner integration coverage is independent of a CMP's product capabilities.
 * Registry recognition, a missing adapter, and an absent control cannot prove
 * that a product does not support a feature. */
export const cmpInspectionSupportSchema = z.object({
  state: z.enum(["supported", "partial", "unsupported", "unknown"]),
  provider: z.string().max(120).nullable(),
  recipeVersion: z.string().max(100).nullable(),
  reason: z.string().max(240),
});
export const cmpPreferenceDispatchSchema = z.object({
  computeBudgetPolicy: z.literal("coverage_25_gb_seconds.v1").optional(),
  policyVersion: z.literal(CMP_PREFERENCE_POLICY_VERSION),
  enabled: z.literal(true),
  scanId: z.string().min(1).max(160),
  exactTargetUrl: z.string().url().max(2000).refine(value => { const url = new URL(value); return !url.username && !url.password && (url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))); }, "Preference inspection requires HTTPS or a loopback fixture."),
});
export type CmpPreferenceDispatch = z.infer<typeof cmpPreferenceDispatchSchema>;

export const cmpPrivacyLinkSchema = z.object({
  url: z.string().url().max(2000), hitTargetBeforeAction: z.boolean(),
  access: z.object({ version: z.enum(["privacy_link_access.v1", "privacy_link_access.v2"]),
    outcome: z.enum(["reachable", "outside_viewport", "not_rendered", "hidden", "transparent", "inactive", "pointer_disabled", "hit_target_missed", "inspection_incomplete"]),
    exclusion: consentScopeExclusionSchema.optional(),
    scroll: z.object({ version: z.literal("privacy_link_scroll.v1"), initialOutcome: z.literal("outside_viewport"),
      beforeY: z.number().finite(), inspectedY: z.number().finite(), restored: z.boolean() }).strict().optional(),
  }).strict().refine(access => !access.exclusion ||
    (access.outcome === "hidden" && ["aria_hidden", "hidden"].includes(access.exclusion.reason)) ||
    (access.outcome === "inactive" && access.exclusion.reason === "inert") ||
    (access.outcome === "transparent" && access.exclusion.reason === "transparent"),
    "An exclusion reason must agree with the failed accessibility check.").refine(access => access.version === "privacy_link_access.v1" ? !access.scroll :
    Boolean(access.scroll && (access.scroll.restored || access.outcome === "inspection_incomplete")),
    "Scrolled link evidence requires a restoration witness; legacy reads cannot claim a scroll.").optional(),
}).refine(link => !link.access || link.hitTargetBeforeAction === (link.access.outcome === "reachable"),
  "Link accessibility diagnostics must agree with the retained click-target result.");

const configuredConsentCookiesSchema = z.array(z.object({
  version: z.literal("cmp_configured_cookie_identity.v1"),
  configurationPath: z.string().min(1).max(160),
  name: z.string().regex(/^[A-Za-z0-9_-]{1,160}$/),
}).strict()).max(4);

export const cmpCookieExpiryEvidenceSchema = z.object({
  visit: z.enum(["Accept", "Reject", "Before choice"]), domain: z.string().min(1).max(255).optional(), path: z.string().min(1).max(1024).optional(), name: z.string().min(1).max(160),
  capturedAtEpochSeconds: z.number().finite().positive(), expiresAtEpochSeconds: z.number().finite().positive(),
  remainingSeconds: z.number().finite().nonnegative(),
}).strict().refine(row => row.expiresAtEpochSeconds >= row.capturedAtEpochSeconds &&
  Math.abs(row.remainingSeconds - (row.expiresAtEpochSeconds - row.capturedAtEpochSeconds)) <= 0.000001,
  "Remaining time must match the retained capture and expiry timestamps.");

const categoryCapture = {
  visit: z.enum(["initial_visit", "separate_preference_visit"]),
  phase: z.enum(["before_choice", "after_opening_preferences", "unknown"]),
  page: z.string().url().max(1800),
};
const cmpCategoryEvidenceSchema = z.array(z.discriminatedUnion("kind", [
  z.object({ ...categoryCapture, kind: z.literal("configured"),
    sourceRef: z.enum(["CanonicalEvidenceBundle.json#cmpBasicEvidence.configuredCategories", "CanonicalEvidenceBundle.json#cmpPreferencesEvidence.configuredCategories"]),
    names: z.array(z.string().min(1).max(240)).min(1).max(64),
  }).strict(),
  z.object({ ...categoryCapture, kind: z.literal("visible_controls"),
    sourceRef: z.enum(["CanonicalEvidenceBundle.json#cmpBasicEvidence.controls", "CanonicalEvidenceBundle.json#cmpPreferencesEvidence.controls"]),
    controls: z.array(z.object({ name: z.string().min(1).max(240), enabled: z.boolean(), checked: z.boolean().nullable() }).strict()).min(1).max(100),
  }).strict(),
])).min(1).max(4);

/** Bounded, display-safe facts; never cookie values or a control test verdict. */
export const cmpInventoryTablesSchema = z.object({
  consentStorage: z.array(z.object({ visit: z.enum(["Accept", "Reject"]), name: z.string().min(1).max(160), change: z.enum(["stored", "updated"]) }).strict()).max(8).optional(),
  choiceActivity: z.array(z.object({ action: z.enum(["accept", "reject"]), clockOrigin: z.enum(["action_click", "consent_confirmation"]).optional(), windowMs: z.number().int().nonnegative().max(30000), requestCount: z.number().int().nonnegative(), nonEssentialRequestCount: z.number().int().nonnegative(),
    requests: z.array(z.object({ hostname: z.string().max(255), path: z.string().max(2048).refine(value => !/[?#]/.test(value), "Request paths omit query and fragment"), vendor: z.string().max(160), purpose: z.string().max(100), msAfterClick: z.number().int().nonnegative(), nonEssential: z.boolean() }).strict()).max(100),
  }).strict().refine(value => value.requests.length <= value.requestCount && value.nonEssentialRequestCount <= value.requestCount && value.requests.filter(row => row.nonEssential).length <= value.nonEssentialRequestCount, "Activity counts must agree with retained requests")).max(2).refine(values => new Set(values.map(value => value.action)).size === values.length, "One activity window per action").optional(),

  expiries: z.array(cmpCookieExpiryEvidenceSchema).max(4).optional(),
  privacyChoices: z.array(z.object({label:z.string().min(1).max(240),enabled:z.boolean(),checked:z.boolean().nullable()}).strict()).min(1).max(100).optional(),
  categories: z.array(z.object({ name: z.string().min(1).max(240), checked: z.boolean().nullable() }).strict()).max(100).optional(),
  categoryEvidence: cmpCategoryEvidenceSchema.optional(),
  services: z.array(z.object({ name: z.string().min(1).max(240), source: z.enum(["cmp_api_inventory", "labelled_control", "cmp_named_disclosure", "cmp_visible_inventory", "cmp_loaded_inventory"]), sourceRef: z.string().max(120).optional() }).strict()).max(100).optional(),
  serviceDisclosures: z.array(cmpNamedDisclosureSchema).max(1).optional(),
  declarations: z.array(z.object({ name: z.string().min(1).max(160), purpose: z.string().max(240), duration: z.string().max(240), source: z.enum(["cmp_visible_inventory", "cmp_api_inventory", "cmp_loaded_inventory"]), inferredPurpose: z.object({ category: z.string().min(1).max(80), basis: z.literal("canonical_cookie_registry.v1") }).strict().optional(),
    observedExpiry: cmpCookieExpiryEvidenceSchema.optional(),
  }).strict().refine(row => !row.observedExpiry || (row.observedExpiry.name === row.name && row.observedExpiry.visit === "Accept"), "Observed expiry requires an exact cookie-name and capture match")).max(100).optional(),
  cookies: z.array(z.object({ name: z.string().min(1).max(160), matchedPattern: z.string().min(1).max(160).nullable(), observedIn: z.array(z.enum(["before_choice", "after_accept"])).min(1).max(2),
    declarationMatch: cmpCookieDeclarationMatchSchema.optional(),
    possibleTemplateMatch: z.object({ pattern: z.string().min(1).max(160), basis: z.literal("ga4_placeholder.v1") }).strict().optional(),
    observedExpiry: cmpCookieExpiryEvidenceSchema.optional(),
  }).strict().superRefine((row, ctx) => {
    if (row.possibleTemplateMatch && (row.matchedPattern !== null || !possibleCmpCookieTemplate(row.possibleTemplateMatch.pattern, row.name)))
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Possible templates must remain separate from verified matches" });
    if (row.observedExpiry && (row.observedExpiry.name !== row.name || row.observedExpiry.visit !== "Accept" || !row.observedIn.includes("after_accept")))
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Observed expiry requires matching capture provenance" });
  })).max(100).optional(),
}).strict();

/** Optional positive-only audit of the actually opened, loader-bound panel.
 * This is separate from the required runtime-lane homepage audit. */
export const cmpPreferenceAccessibilitySchema=z.object({
  contractVersion:z.literal("certscore.cmp-preference-accessibility.v1"),
  scanId:z.string().min(1).max(160),sourceLane:z.literal("cmp_preferences"),scope:z.literal("opened_preference_panel"),
  documentUrl:z.string().url().max(2000),documentToken:z.string().min(1).max(160),panelSelector:z.string().min(1).max(400),
  engine:z.literal("axe-core"),engineVersion:z.string().min(1).max(40),
  status:z.enum(["completed","limited"]),positiveFindingsOnly:z.literal(true),
  startedAt:z.string().datetime(),completedAt:z.string().datetime(),durationMs:z.number().int().min(0).max(800),
  rulesEvaluated:z.array(z.string().min(1).max(100)).min(1).max(10),
  violations:z.array(accessibilityRuleObservationSchema).max(10),reviewItems:z.array(accessibilityRuleObservationSchema).max(10),
}).strict().superRefine((row,ctx)=>{
  if(Date.parse(row.completedAt)<Date.parse(row.startedAt)||Date.parse(row.completedAt)-Date.parse(row.startedAt)>800||
    new Set(row.rulesEvaluated).size!==row.rulesEvaluated.length||
    [...row.violations,...row.reviewItems].some(rule=>!row.rulesEvaluated.includes(rule.ruleId))||
    row.status==="completed"&&row.reviewItems.length)ctx.addIssue({code:"custom",message:"Invalid bounded preference audit"});
});
export type CmpPreferenceAccessibility=z.infer<typeof cmpPreferenceAccessibilitySchema>;
export const cmpPreferenceAccessibilityProjectionSchema=z.object({
  contractVersion:z.literal("certscore.cmp-preference-accessibility-projection.v1"),
  verificationStatus:z.literal("verified"),sourceHash:z.string().regex(/^[a-f0-9]{64}$/),
  evidenceRef:z.literal("CanonicalEvidenceBundle.json#cmpPreferencesEvidence.accessibilityAudit"),observation:cmpPreferenceAccessibilitySchema,
}).strict();


export const cmpPreferencesEvidenceSchema = z.object({
  contractVersion: z.literal("certscore.cmp-preferences-evidence.v1"),
  captureMode:z.literal("passive_cmp_inventory.v1").optional(),
  configuredCategories:z.array(z.string().min(1).max(240)).max(64).optional(),
  policyVersion: z.literal(CMP_PREFERENCE_POLICY_VERSION),
  scanId: z.string().min(1).max(160),
  parentDispatchSha256: z.string().regex(/^[a-f0-9]{64}$/),
  targetUrl: z.string().url().max(2000),
  finalUrl: z.string().url().max(2000).nullable(),
  navigationBinding: z.object({policyVersion:z.literal("passive_redirect_exact_document.v1"), requestedUrl:z.string().url().max(2000), finalUrl:z.string().url().max(2000), documentToken:z.string().min(1).max(160), redirectCount:z.number().int().min(0).max(8)}).strict().optional(),
  linkedPreferenceNavigation: z.object({
    policyVersion:z.literal("read_only_linked_preferences.v1"), sourceUrl:z.string().url().max(2000),
    sourceDocumentToken:z.string().min(1).max(160), label:z.string().min(1).max(160),
    destinationUrl:z.string().url().max(2000), documentToken:z.string().min(1).max(160),
  }).strict().optional(),
  documentToken: z.string().max(160).nullable(),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
  status: z.enum(["completed", "limited", "unsupported", "failed"]),
  support: cmpInspectionSupportSchema,
  action: z.object({ count: z.number().int().min(0).max(1), intent: z.literal("options"), label: z.string().max(160).nullable(), opened: z.boolean() }),
  controls: z.array(z.object({ label: z.string().max(240), kind: z.enum(["category", "service", "unclassified"]), enabled: z.boolean(), checked: z.boolean().nullable() })).max(100),
  controlInventoryComplete: z.boolean(),
  accessibilityAudit: cmpPreferenceAccessibilitySchema.optional(),
  privacyLinks: z.array(cmpPrivacyLinkSchema).max(16),
  declarations: z.array(z.object({ name: z.string().min(1).max(160), purpose: z.string().max(240), duration: z.string().max(240), source: z.enum(["cmp_visible_inventory", "cmp_api_inventory", "cmp_loaded_inventory"]) })).max(100),
  declarationInventoryComplete: z.boolean(),
  visibleInventory: cmpVisibleInventorySchema.optional(),
  loadedInventory: cmpLoadedInventorySchema.optional(),
  inventoryManifest: cmpInventoryManifestSchema.optional(),
  captureProgress: cmpCaptureProgressSchema.optional(),
  serviceNames: z.array(z.string().min(1).max(240)).max(100).optional(),
  configuredConsentCookies: configuredConsentCookiesSchema.optional(),
  serviceDisclosures: z.array(cmpNamedDisclosureSchema).max(1).optional(),
  limitations: z.array(z.string().max(120)).max(24),
  // Completed, document-bound sub-observations survive unrelated later timeouts.
  // Optional for historical v1 packets; absence must not upgrade old limited captures.
  checkpoints: z.object({
    version: z.literal("cmp_partial_capture.v1"),
    documentToken: z.string().min(1).max(160),
    privacyLinks: z.boolean(), declarations: z.boolean(), controls: z.boolean(),
    controlsSurface: z.enum(["first_layer", "preferences"]),
  }).optional(),
  declarationCoverage: z.object({
    scope: z.literal("configured_services"),
    configured: z.number().int().min(0).max(10000),
    resolved: z.number().int().min(0).max(100),
    unresolved: z.number().int().min(0).max(10000),
    truncated: z.boolean(),
  }).optional(),
  executionDiagnostic: captureFailureDiagnosticSchema.optional(),
  inspectionDiagnostic: z.object({
    revision: z.enum(["borlabs_preferences.v1", "cmp_preferences.v2", "cmp_preferences.v3", "cmp_preferences.v4", "cmp_preferences.v5", "cmp_preferences.v6", "cmp_preferences.v7", "cmp_preferences.v8", "cmp_preferences.v9", "cmp_preferences.v10", "cmp_preferences.v11", "cmp_preferences.v12", "cmp_preferences.v13", "cmp_preferences.v14", "cmp_preferences.v15", "cmp_preferences.v16", "cmp_preferences.v17", "cmp_preferences.v18", "cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"]), passiveDialogReveal: z.boolean().optional(), budgetMs: z.number().int().min(1).max(17_000),
    readiness: z.object({ version: z.literal("passive_cmp_readiness.v1"), documentToken: z.string().min(1).max(500),
      initial: z.enum(["overflow", "ambiguous", "loaded_nonempty", "loaded_empty", "configuration_unready", "scope_only", "script_only", "not_identified"]),
      final: z.enum(["overflow", "ambiguous", "loaded_nonempty", "loaded_empty", "configuration_unready", "scope_only", "script_only", "not_identified"]),
      checkpoint: z.enum(["not_needed", "existing_allowance"]), checkpointBudgetMs: z.number().int().min(0).max(100),
      documentReadyState: z.enum(["loading", "interactive", "complete"]),
    }).strict().optional(),
    identityScopes: z.object({ version: z.literal("cmp_scope_activity.v1"),
      providers: z.array(z.object({ provider: z.string().min(1).max(120), state: z.enum(["visible", "inactive", "unverified"]) }).strict()).max(40),
    }).strict().optional(),
    navigationHttpStatus: z.number().int().min(100).max(599).optional(),
    basicCaptureReserveMs: z.number().int().min(0).max(1000).optional(),
    linkedPageStage:z.enum(["navigation","readiness","controls","completed"]).optional(),
    configuration: z.object({ version: z.enum(["onetrust_loaded_configuration.v1", "onetrust_loaded_configuration.v2", "onetrust_loaded_configuration.v3", "onetrust_loaded_configuration.v4", "cookieyes_loaded_configuration.v1"]), status: z.enum(["available", "unavailable"]),
      groupCount: z.number().int().min(0).max(10000).optional(), retainedCookieCount: z.number().int().min(0).max(100).optional(), truncated: z.boolean().optional(),
    }).strict().optional(),
    openingStage: z.enum(["dispatch", "panel_visibility", "content_ready", "binding_verification", "completed"]).optional(),
    openingTiming: z.object({startedAtMs:z.number().int().nonnegative(), dispatchedAtMs:z.number().int().nonnegative().optional(),
      clickCompletedAtMs:z.number().int().nonnegative().optional(), panelVisibleAtMs:z.number().int().nonnegative().optional(), contentReadyAtMs:z.number().int().nonnegative().optional()}).strict().optional(),
    phase: z.enum(["browser_start", "navigation", "cmp_readiness", "control_inventory", "surface_binding", "opening", "preference_inventory", "completed"]),
    optionsResolution: z.object({
      version: z.literal("cmp_options_resolution.v1"),
      counts: z.object({ actionable: z.number().int().min(0).max(100), hidden: z.number().int().min(0).max(100), disabled: z.number().int().min(0).max(100), outside_viewport: z.number().int().min(0).max(100), covered: z.number().int().min(0).max(100), unavailable: z.number().int().min(0).max(100) }).strict()
        .refine(counts => Object.values(counts).reduce((sum, n) => sum + n, 0) <= 100, "Options diagnostics exceed the bounded candidate inventory."),
      overflow: z.boolean(),
    }).strict().optional(),
    surfaceBinding: z.object({
      version: z.literal("cmp_surface_binding.v1"),
      mode: z.enum(["aria_controls", "registered_existing", "registered_deferred", "registered_layer", "registered_portal", "borlabs"]),
      priorMatches: z.number().int().min(0).max(1000), priorVisible: z.boolean().optional(),
      outcome: z.enum(["checking", "ready", "opened", "missing", "ambiguous", "already_visible", "parent_unbound", "changed", "timed_out"]),
      verification: z.object({ version: z.literal("cmp_panel_verification.v1"),
        result: z.enum(["verified", "parent_missing_or_replaced", "parent_ambiguous", "panel_ambiguous", "panel_replaced", "outside_parent", "role_not_ready", "name_not_ready"]),
        role: z.string().max(32).nullable(),
      }).strict().optional(),
    }).strict().optional(),
  }).optional(),
}).superRefine((packet, ctx) => {
  const passive=packet.captureMode==="passive_cmp_inventory.v1";
  const readiness = packet.inspectionDiagnostic?.readiness;
  if (readiness && (!passive || packet.inspectionDiagnostic?.revision !== "cmp_preferences.v21" ||
      readiness.documentToken !== packet.documentToken ||
      (readiness.checkpoint === "not_needed" ? readiness.checkpointBudgetMs !== 0 : readiness.checkpointBudgetMs < 1))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Passive readiness must bind the original document and existing checkpoint allowance." });
  }
  if ((["cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"].includes(packet.inspectionDiagnostic?.revision ?? ""))!==passive || passive &&
    (packet.action.count!==0 || packet.action.opened || packet.action.label!==null || packet.controlInventoryComplete || packet.declarationInventoryComplete ||
     packet.accessibilityAudit || packet.linkedPreferenceNavigation || packet.inspectionDiagnostic?.surfaceBinding ||
     packet.inspectionDiagnostic?.openingStage || packet.inspectionDiagnostic?.openingTiming || packet.inspectionDiagnostic?.passiveDialogReveal ||
     packet.checkpoints?.controlsSurface==="preferences"))
    ctx.addIssue({code:"custom",message:"Passive CMP capture cannot open, navigate or mutate preferences or claim complete inventory."});
  if (packet.configuredCategories && (!passive || packet.support.provider!=="OneTrust" || !packet.checkpoints?.declarations || packet.captureProgress?.declarationsAtMs===undefined))
    ctx.addIssue({code:"custom",message:"Configured category names require the passive OneTrust declaration checkpoint."});
  if(packet.linkedPreferenceNavigation && (!["cmp_preferences.v17", "cmp_preferences.v18", "cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"].includes(packet.inspectionDiagnostic?.revision ?? "") ||
    !hasBoundCmpPreferenceDocument(packet) || packet.action.count!==0 || packet.action.opened || packet.controlInventoryComplete ||
    packet.controls.some(control=>control.kind!=="unclassified")))
    ctx.addIssue({code:"custom",message:"Read-only linked preferences require their own navigation proof and no choice action"});
  const audit=packet.accessibilityAudit;
  if(audit&&(!packet.action.opened||packet.action.count!==1||!packet.checkpoints?.controls||packet.checkpoints.controlsSurface!=="preferences"||
    !["cmp_preferences.v13","cmp_preferences.v14", "cmp_preferences.v15", "cmp_preferences.v16", "cmp_preferences.v17", "cmp_preferences.v18", "cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"].includes(packet.inspectionDiagnostic?.revision??"")||packet.inspectionDiagnostic?.surfaceBinding?.outcome!=="opened"||
    audit.scanId!==packet.scanId||audit.documentUrl!==packet.finalUrl||audit.documentToken!==packet.documentToken||
    Date.parse(audit.startedAt)<Date.parse(packet.startedAt)||Date.parse(audit.completedAt)>Date.parse(packet.completedAt)))
    ctx.addIssue({code:"custom",message:"Preference accessibility requires the versioned opened document checkpoint"});

  if (packet.captureProgress && (!packet.documentToken || packet.captureProgress.documentToken!==packet.documentToken ||
      !hasBoundCmpPreferenceDocument(packet) || !["cmp_preferences.v12","cmp_preferences.v13", "cmp_preferences.v14", "cmp_preferences.v15", "cmp_preferences.v16", "cmp_preferences.v17", "cmp_preferences.v18", "cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"].includes(packet.inspectionDiagnostic?.revision??"") ||
      [packet.captureProgress.controlsAtMs,packet.captureProgress.declarationsAtMs,packet.captureProgress.privacyLinksAtMs].some(at=>at!==undefined && at>Date.parse(packet.completedAt)-Date.parse(packet.startedAt))))
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"Capture progress must bind the current versioned document."});
  if (packet.inventoryManifest && (!packet.checkpoints?.declarations || packet.captureProgress?.declarationsAtMs===undefined ||
      !["cmp_preferences.v12","cmp_preferences.v13", "cmp_preferences.v14", "cmp_preferences.v15", "cmp_preferences.v16", "cmp_preferences.v17", "cmp_preferences.v18", "cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"].includes(packet.inspectionDiagnostic?.revision??"") ||
      packet.inventoryManifest.source.startsWith("cookieyes_") && packet.support.provider!=="CookieYes" ||
      packet.inventoryManifest.source.startsWith("onetrust_") && packet.support.provider!=="OneTrust" ||
      packet.inventoryManifest.source==="termly_cookie_response.v1" ||
      packet.inventoryManifest.source.startsWith("cookiebot_") && (packet.support.provider!=="Cookiebot" || !packet.loadedInventory || JSON.stringify(packet.inventoryManifest)!==JSON.stringify(packet.loadedInventory.inventoryManifest))))
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"Compact inventory requires its provider-bound declaration checkpoint."});
  const loadedDeclarations = packet.declarations.filter(row => row.source === "cmp_loaded_inventory");
  if (packet.loadedInventory || loadedDeclarations.length) {
    const projected = packet.loadedInventory ? projectLoadedCmpInventory(packet.loadedInventory).declarations : [];
    if (!packet.loadedInventory || !["cmp_preferences.v11","cmp_preferences.v12", "cmp_preferences.v13", "cmp_preferences.v14", "cmp_preferences.v15", "cmp_preferences.v16", "cmp_preferences.v17", "cmp_preferences.v18", "cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"].includes(packet.inspectionDiagnostic?.revision ?? "") ||
        packet.support.provider !== "Cookiebot" || packet.loadedInventory.version !== "cookiebot_loaded_declarations.v1" || !packet.action.opened || !packet.checkpoints?.declarations ||
        packet.inspectionDiagnostic?.surfaceBinding?.verification?.result !== "verified" ||
        packet.declarationInventoryComplete || loadedDeclarations.length !== projected.length ||
        projected.some(row => !loadedDeclarations.some(declared => declared.name === row.name && declared.purpose === row.purpose && declared.duration === row.duration)))
      ctx.addIssue({code: z.ZodIssueCode.custom, message: "Loaded declarations require exact versioned, bound, partial source projection."});
  }
  if (packet.visibleInventory) {
    const projected = projectVisibleCmpInventory(packet.visibleInventory);
    if (!["cmp_preferences.v9", "cmp_preferences.v10", "cmp_preferences.v11", "cmp_preferences.v12", "cmp_preferences.v13", "cmp_preferences.v14", "cmp_preferences.v15", "cmp_preferences.v16", "cmp_preferences.v17", "cmp_preferences.v18", "cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"].includes(packet.inspectionDiagnostic?.revision ?? "") || !packet.action.opened && !passive || !packet.checkpoints?.declarations || projected.declarations.some(row =>
        !packet.declarations.some(declared => declared.name === row.name && declared.purpose === row.purpose && declared.duration === row.duration && declared.source === row.source)))
      ctx.addIssue({code: z.ZodIssueCode.custom, message: "Visible inventory requires versioned exact declaration projection"});
  }
  if (packet.status === "completed" && (!packet.documentToken || !hasBoundCmpPreferenceDocument(packet))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Completed preference evidence requires exact document binding." });
  if (packet.inspectionDiagnostic?.surfaceBinding?.mode === "registered_portal" &&
      (!["cmp_preferences.v8", "cmp_preferences.v9", "cmp_preferences.v10", "cmp_preferences.v11", "cmp_preferences.v12", "cmp_preferences.v13", "cmp_preferences.v14", "cmp_preferences.v15", "cmp_preferences.v16", "cmp_preferences.v17", "cmp_preferences.v18", "cmp_preferences.v19", "cmp_preferences.v20", "cmp_preferences.v21"].includes(packet.inspectionDiagnostic.revision) || packet.action.opened &&
       packet.inspectionDiagnostic.surfaceBinding.verification?.result !== "verified"))
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Registered portal opening requires versioned verified binding." });
  if (packet.action.opened && packet.action.count !== 1) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Opening proof requires the single authorized Options action." });
  if (packet.action.opened && packet.inspectionDiagnostic?.optionsResolution && (packet.inspectionDiagnostic.optionsResolution.overflow || packet.inspectionDiagnostic.optionsResolution.counts.actionable !== 1))
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Options diagnostics must agree with unique opening proof." });
  if ((packet.controls.length || packet.controlInventoryComplete) && !packet.action.opened && !(packet.checkpoints?.controls && (packet.checkpoints.controlsSurface === "first_layer" || packet.linkedPreferenceNavigation && hasBoundCmpPreferenceDocument(packet)))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Preference controls require a verified opened surface." });
  if (packet.checkpoints && (!packet.documentToken || packet.checkpoints.documentToken !== packet.documentToken || !hasBoundCmpPreferenceDocument(packet))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Partial checkpoints require exact document binding." });
  if (packet.configuredConsentCookies?.length && (!packet.checkpoints || !packet.support.provider)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Configured cookie identity requires a provider-bound document checkpoint." });
  if (packet.declarationCoverage && packet.declarationInventoryComplete && (packet.declarationCoverage.truncated || packet.declarationCoverage.unresolved || packet.declarationCoverage.configured !== packet.declarationCoverage.resolved || !packet.checkpoints?.declarations)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Complete configured inventory requires verified source accounting." });
  if (Date.parse(packet.completedAt) < Date.parse(packet.startedAt)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid preference observation window." });
});
export type CmpPreferencesEvidence = z.infer<typeof cmpPreferencesEvidenceSchema>;

/** Passive facts captured by the required consent-proof visit. This is not an
 * Options action, a complete preference inventory, or a product-capability test. */
export const cmpBasicEvidenceSchema = z.object({
  contractVersion: z.enum(["certscore.cmp-basic-evidence.v1", "certscore.cmp-basic-evidence.v2", "certscore.cmp-basic-evidence.v3", "certscore.cmp-basic-evidence.v4", "certscore.cmp-basic-evidence.v5"]),
  sourceLane: z.literal("consent_proof"),
  documentBindingPolicy: z.literal("passive_final_document.v1").optional(),
  scanId: z.string().min(1).max(160), targetUrl: z.string().url().max(2000),
  documentUrl: z.string().url().max(2000), documentToken: z.string().min(1).max(160),
  capturedAtMs: z.number().finite().nonnegative(),
  provider: z.string().min(1).max(120),
  controls: cmpPreferencesEvidenceSchema.innerType().shape.controls,
  privacyLinks: cmpPreferencesEvidenceSchema.innerType().shape.privacyLinks,
  declarations: cmpPreferencesEvidenceSchema.innerType().shape.declarations,
  serviceNames: z.array(z.string().min(1).max(240)).max(100),
  configuredCategories: z.array(z.string().min(1).max(240)).max(64).optional(),
  visibleInventory: cmpVisibleInventorySchema.optional(),
  sdkServiceInventory: cmpSdkServiceInventorySchema.optional(),
  networkCookieInventory: cmpNetworkCookieInventorySchema.optional(),
  configuredConsentCookies: configuredConsentCookiesSchema.optional(),
  inventoryManifest: cmpInventoryManifestSchema.optional(),
  captureProgress: cmpCaptureProgressSchema.optional(),
  loadedInventory: cmpLoadedInventorySchema.optional(),
  loadedInventoryBinding: z.discriminatedUnion("version", [z.object({
    version: z.literal("cookiebot_passive_loaded_inventory.v1"),
    rootSelector: z.literal("#CybotCookiebotDialog"),
    panelSelector: z.literal("#CybotCookiebotDialogTabContentDetails"),
    documentToken: z.string().min(1).max(160),
  }).strict(), z.object({
    version: z.literal("consentmanager_passive_loaded_inventory.v1"),
    rootSelector: z.literal("#cmpbox"),
    panelSelector: z.literal(".cmpcookiesdescrbox table.cmpcookietbl"),
    documentToken: z.string().min(1).max(160),
  }).strict()]).optional(),
  privacyLinkInspection: z.object({
    version: z.literal("passive_public_privacy_links.v1"),
    scope: z.literal("same_origin_page"), documentToken: z.string().min(1).max(160),
  }).strict().optional(),
  serviceDisclosures: z.array(cmpNamedDisclosureSchema).max(1).optional(),
  limitations: z.array(z.string().min(1).max(120)).max(8),
}).strict().superRefine((packet,ctx)=>{
  const progress=packet.captureProgress;
  if (packet.configuredCategories && (!["OneTrust", "Klaro"].includes(packet.provider) || progress?.declarationsAtMs === undefined)) {
    ctx.addIssue({ code: "custom", message: "Configured categories require a supported provider and a bound declarations checkpoint" });
  }
  if(packet.visibleInventory && progress?.controlsAtMs===undefined)ctx.addIssue({code:"custom",message:"Visible tables require the bound control checkpoint"});
  const documentBound = packet.documentUrl === packet.targetUrl || packet.documentBindingPolicy === "passive_final_document.v1" && /^https?:$/.test(new URL(packet.documentUrl).protocol);
  if (progress && (progress.documentToken!==packet.documentToken || !documentBound ||
      [progress.controlsAtMs,progress.declarationsAtMs,progress.privacyLinksAtMs].some(at=>at!==undefined && at>packet.capturedAtMs) ||
      packet.controls.length>0 && progress.controlsAtMs===undefined ||
      (packet.declarations.length>0 || packet.serviceNames.length>0 || packet.inventoryManifest) && progress.declarationsAtMs===undefined ||
      packet.privacyLinks.length>0 && progress.privacyLinksAtMs===undefined))
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"Passive facts require exact completed document checkpoints."});
  if (packet.inventoryManifest && (!progress ||
      packet.inventoryManifest.source.startsWith("cookieyes_") && packet.provider!=="CookieYes" ||
      packet.inventoryManifest.source.startsWith("onetrust_") && packet.provider!=="OneTrust" ||
      packet.inventoryManifest.source==="termly_cookie_response.v1" && !packet.networkCookieInventory ||
      packet.inventoryManifest.source.startsWith("cookiebot_") && (!packet.loadedInventory ||
        JSON.stringify(packet.inventoryManifest)!==JSON.stringify(packet.loadedInventory.inventoryManifest))))
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"Passive compact inventory requires its canonical configured source."});
  const loadedDeclarations=packet.declarations.filter(row=>row.source==="cmp_loaded_inventory");
  if (packet.privacyLinkInspection && (!progress || progress.privacyLinksAtMs===undefined ||
      packet.privacyLinkInspection.documentToken!==packet.documentToken || !documentBound ||
      packet.privacyLinks.some(link=>{try{return new URL(link.url).origin!==new URL(packet.documentUrl).origin;}catch{return true;}})))
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"Public privacy links require a completed same-origin document checkpoint."});
  const hasLoaded=Boolean(packet.loadedInventory || packet.loadedInventoryBinding || loadedDeclarations.length);
  if (["certscore.cmp-basic-evidence.v2", "certscore.cmp-basic-evidence.v3"].includes(packet.contractVersion) || hasLoaded) {
    const projected=packet.loadedInventory ? projectLoadedCmpInventory(packet.loadedInventory).declarations : [];
    const providerBound = packet.contractVersion==="certscore.cmp-basic-evidence.v2" && packet.provider==="Cookiebot" &&
      packet.loadedInventory?.version==="cookiebot_loaded_declarations.v1" && packet.loadedInventoryBinding?.version==="cookiebot_passive_loaded_inventory.v1" ||
      packet.contractVersion==="certscore.cmp-basic-evidence.v3" && packet.provider==="Consentmanager" &&
      packet.loadedInventory?.version==="consentmanager_loaded_declarations.v1" && packet.loadedInventoryBinding?.version==="consentmanager_passive_loaded_inventory.v1";
    if (!providerBound ||
        !packet.loadedInventory || !packet.loadedInventoryBinding || !progress || progress.declarationsAtMs===undefined ||
        packet.loadedInventoryBinding.documentToken!==packet.documentToken || packet.serviceNames.length>0 ||
        !packet.limitations.includes("loaded_declarations_not_visibility_proof") ||
        !packet.limitations.includes("declaration_inventory_not_complete") ||
        packet.declarations.length!==projected.length || loadedDeclarations.length!==projected.length ||
        projected.some(row=>!loadedDeclarations.some(declared=>declared.name===row.name && declared.purpose===row.purpose && declared.duration===row.duration)))
      ctx.addIssue({code:z.ZodIssueCode.custom,message:"Passive loaded inventory requires exact versioned provider, document, source and partial declaration projection."});
  }
  if(packet.contractVersion === "certscore.cmp-basic-evidence.v5" || packet.networkCookieInventory){
    const network=packet.networkCookieInventory;
    if(packet.contractVersion!=="certscore.cmp-basic-evidence.v5" || packet.provider!=="Termly" || !network ||
      network.documentToken!==packet.documentToken || network.documentUrl!==packet.documentUrl ||
      !documentBound || network.completedAtMs>packet.capturedAtMs ||
      !progress || progress.declarationsAtMs!==network.completedAtMs || packet.loadedInventory || packet.sdkServiceInventory || packet.serviceNames.length ||
      JSON.stringify(packet.declarations)!==JSON.stringify(network && projectNetworkCmpCookies(network)) ||
      JSON.stringify(packet.inventoryManifest)!==JSON.stringify(network?.inventoryManifest))
      ctx.addIssue({code:z.ZodIssueCode.custom,message:"Passive response declarations require their exact source, document and completed checkpoint."});
  }
  if (packet.contractVersion === "certscore.cmp-basic-evidence.v4" || packet.sdkServiceInventory) {
    if (packet.contractVersion !== "certscore.cmp-basic-evidence.v4" || packet.provider !== "Didomi" || !packet.sdkServiceInventory ||
        !progress || progress.declarationsAtMs === undefined || packet.sdkServiceInventory.documentToken !== packet.documentToken ||
        !documentBound || packet.declarations.length || packet.loadedInventory || packet.inventoryManifest || packet.serviceDisclosures?.length ||
        !packet.limitations.includes("loaded_configuration_not_visibility_proof") || !packet.limitations.includes("service_inventory_not_complete") ||
        JSON.stringify(packet.serviceNames) !== JSON.stringify(packet.sdkServiceInventory ? projectSdkCmpServices(packet.sdkServiceInventory) : []))
      ctx.addIssue({code: z.ZodIssueCode.custom, message: "Passive SDK services require exact v4 provider, source, document and partial name projection"});
  }
});
export type CmpBasicEvidence = z.infer<typeof cmpBasicEvidenceSchema>;

const cmpServiceDeclarationSchema = z.object({
  name: z.string().min(1).max(240),
  source: z.enum(["cmp_api_inventory", "labelled_control", "cmp_named_disclosure", "cmp_visible_inventory", "cmp_loaded_inventory"]),
  ref: z.string().min(1).max(240),
}).strict();

const cmpServiceComparisonSchema = z.object({
  pageUrl: z.string().url().max(1800).refine(value => !/[?#]/.test(value)),
  phase: z.literal("before_choice"),
  visitRelation: z.enum(["separate_visits", "same_page_visit_unverified"]),
  cmp: z.string().min(1).max(120),
  inventory: z.enum(["captured_sample", "unavailable"]),
  omittedServiceCount: z.number().int().nonnegative(),
  rows: z.array(z.object({
    service: z.string().min(1).max(240),
    requestHost: z.string().regex(/^[a-z0-9.-]{1,253}$/),
    requestRef: z.string().regex(/^networkEvent:[a-zA-Z0-9_-]{1,100}$/),
    observationRef: z.string().regex(/^normalizedVendorObservation:[a-zA-Z0-9_-]{1,100}$/),
    requestKind: z.enum(["script", "other"]),
    match: z.discriminatedUnion("status", [
      z.object({
        status: z.literal("matched"),
        basis: z.literal("canonical_product_and_request_endpoint"),
        endpointRule: z.string().regex(/^[a-z0-9_:-]{1,120}$/),
        declaration: cmpServiceDeclarationSchema,
        processingDescriptionStatus: z.literal("not_captured"),
      }).strict(),
      z.object({
        status: z.literal("provider_only"),
        basis: z.literal("canonical_provider"),
        candidates: z.array(cmpServiceDeclarationSchema).min(1).max(3),
      }).strict(),
      z.object({ status: z.literal("unresolved") }).strict(),
    ]),
  }).strict()).min(1).max(16),
}).strict();

export const cmpAuditRowSchema = z.object({
    id: z.union([cmpAuditCriterionSchema, z.literal("implementation"), z.literal("prominence")]),
    status: z.enum(["observed", "not_observed", "review", "not_assessed", "partially_assessed", "feature_not_supported", "incomplete", "not_applicable"]),
    limitation: z.object({ group: z.enum(["preferences", "actions", "visual"]), code: z.string().min(1).max(120) }).strict().optional(),
    detail: z.string().max(500),
    evidenceRefs: z.array(z.string().max(240)).max(12),
    inventory: cmpInventoryTablesSchema.optional(),
    serviceComparison: cmpServiceComparisonSchema.optional(),
    cookieComparison: z.object({
      declarationPatternCount: z.number().int().nonnegative(),
      observedCookieNameCount: z.number().int().nonnegative(),
      unmatchedNameCount: z.number().int().nonnegative(),
      // Subset of names without a verified match; never subtracts from them.
      possibleTemplateNameCount: z.number().int().nonnegative().optional(),
      omittedAfterAcceptCookieCount: z.number().int().positive().optional(),
      unmatchedNames: z.array(z.string().min(1).max(160)).max(100),
      // Exact original entries remain retained; unnamed cookies never enter a name matcher.
      unnamedCookieRefs: z.array(z.string().min(1).max(240)).max(100).optional(),
      allUnmatchedOnlyAfterAccept: z.boolean(),
      declarationInventoryComplete: z.boolean().optional(),
    }).optional(),
    // Capability absence needs an explicit, version-bound product source. No
    // current generic DOM inspector emits this; unknown stays not_assessed.
    capabilityProof: z.object({ provider: z.string().min(1).max(120), productVersion: z.string().min(1).max(120), sourceUrl: z.string().url(), sourceSha256: z.string().regex(/^[a-f0-9]{64}$/) }).optional(),

}).superRefine((row, ctx) => {
  const inventory = row.inventory;
  if (row.serviceComparison && row.id !== "services")
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Service comparisons belong to the CMP services row." });
  if (inventory && (((inventory.categories || inventory.categoryEvidence) && row.id !== "categories") || (inventory.privacyChoices && (row.id !== "categories" || row.status !== "partially_assessed")) || (inventory.services && row.id !== "services") || (inventory.declarations && row.id !== "cookie_information") ||
    (inventory.consentStorage && row.id !== "consent_record") || (inventory.choiceActivity && row.id !== "implementation") || (inventory.cookies && row.id !== "found_not_declared") || (inventory.expiries && row.id !== "duration") || ["not_assessed", "incomplete", "not_applicable"].includes(row.status) || row.evidenceRefs.length === 0)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Inventory tables require the corresponding assessed criterion and retained evidence." });
  }
  const c = row.cookieComparison;
  if (c && (row.id !== "found_not_declared" ||
    (c.declarationInventoryComplete === undefined ? row.status !== "review" || c.unmatchedNameCount < 1 || c.unmatchedNames.length < 1
      : c.declarationInventoryComplete ? !["review", "not_observed", ...(c.unnamedCookieRefs?.length ? ["partially_assessed"] : [])].includes(row.status) || (row.status === "review") !== (c.unmatchedNameCount > 0) || (row.status === "not_observed" && Boolean(c.unnamedCookieRefs?.length))
      : row.status !== "partially_assessed") ||
    (c.possibleTemplateNameCount ?? 0) > c.unmatchedNameCount || c.unmatchedNameCount > c.observedCookieNameCount || c.unmatchedNames.length > c.unmatchedNameCount || c.unmatchedNames.join("").length > 500 ||
    new Set(c.unmatchedNames).size !== c.unmatchedNames.length)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Cookie comparison details require consistent bounded mismatch evidence." });
  }
});

export const cmpAuditAssessmentSchema = z.object({
  version: z.enum(["cmp_audit_assessment.v1", "cmp_audit_assessment.v2", "cmp_audit_assessment.v3", "cmp_audit_assessment.v4", "cmp_audit_assessment.v5", "cmp_audit_assessment.v6", "cmp_audit_assessment.v7"]),
  scanId: z.string().min(1),
  sourceSha256: z.string().regex(/^[a-f0-9]{64}$/),
  support: cmpInspectionSupportSchema,
  rows: z.array(cmpAuditRowSchema).min(8).max(10),
}).superRefine((assessment, ctx) => {
  const expectedIds = [...cmpAuditCriterionSchema.options, ...(["cmp_audit_assessment.v4", "cmp_audit_assessment.v5", "cmp_audit_assessment.v6", "cmp_audit_assessment.v7"].includes(assessment.version) ? ["implementation"] : []), ...(["cmp_audit_assessment.v5", "cmp_audit_assessment.v6", "cmp_audit_assessment.v7"].includes(assessment.version) ? ["prominence"] : [])];
  if (assessment.rows.length !== expectedIds.length || new Set(assessment.rows.map(row => row.id)).size !== expectedIds.length || expectedIds.some(id => !assessment.rows.some(row => row.id === id))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "CMP audit criteria must be unique." });
  for (const row of assessment.rows) {
    if (row.status === "partially_assessed" && !["cmp_audit_assessment.v4", "cmp_audit_assessment.v5", "cmp_audit_assessment.v6", "cmp_audit_assessment.v7"].includes(assessment.version)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Partial assessment requires the v4 scope." });
    if (!["cmp_audit_assessment.v5", "cmp_audit_assessment.v6", "cmp_audit_assessment.v7"].includes(assessment.version) && (row.limitation || ["incomplete", "not_applicable"].includes(row.status) ||
      row.cookieComparison?.declarationInventoryComplete !== undefined || row.inventory?.expiries?.some(item => item.visit === "Before choice")))
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Narrowed evidence scope requires v5." });
    if (!["cmp_audit_assessment.v6", "cmp_audit_assessment.v7"].includes(assessment.version) && (row.cookieComparison?.possibleTemplateNameCount !== undefined || row.cookieComparison?.omittedAfterAcceptCookieCount !== undefined || row.inventory?.consentStorage || row.inventory?.choiceActivity || row.inventory?.declarations?.some(item => item.inferredPurpose || item.observedExpiry) || row.inventory?.cookies?.some(item => item.possibleTemplateMatch || item.observedExpiry)))
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "After-click facts and inferred purpose require v6 scope." });
    if (row.cookieComparison?.unnamedCookieRefs !== undefined && assessment.version !== "cmp_audit_assessment.v7") ctx.addIssue({code:z.ZodIssueCode.custom,message:"Unnamed-cookie provenance requires v7 scope."});
    if (row.status === "incomplete" && !row.limitation) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Incomplete inspection requires its specific cause." });
    if (row.status === "not_applicable" && !row.capabilityProof) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Not applicable requires explicit applicability proof." });
    if (row.inventory?.expiries?.some(item => item.visit === "Before choice" && (!item.domain || !item.path?.startsWith("/")))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Baseline expiry requires retained cookie identity." });
    if (row.status !== "not_assessed" && row.evidenceRefs.length === 0) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Assessed CMP criteria require retained evidence." });
    if (row.status === "feature_not_supported" && (!row.capabilityProof || row.capabilityProof.provider !== assessment.support.provider)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Feature absence requires version-bound capability proof for this CMP." });
  }
});
export type CmpAuditAssessment = z.infer<typeof cmpAuditAssessmentSchema>;

/** JSONB may reorder object keys. Parse both rows into the same typed shape
 * before comparing; evidence content and array order must still match. */
export function cmpAuditRowsEqual(left: unknown, right: unknown): boolean {
  const a = cmpAuditRowSchema.safeParse(left), b = cmpAuditRowSchema.safeParse(right);
  return a.success && b.success && JSON.stringify(a.data) === JSON.stringify(b.data);
}

/** Redirect proof is produced before the one read-only Options action. Historical
 * packets still require exact original-target equality. */
export function hasBoundCmpPreferenceDocument(packet: {targetUrl:string;finalUrl:string|null;documentToken:string|null;navigationBinding?:{policyVersion:string;requestedUrl:string;finalUrl:string;documentToken:string;redirectCount:number};linkedPreferenceNavigation?:{policyVersion:string;sourceUrl:string;sourceDocumentToken:string;label:string;destinationUrl:string;documentToken:string}}):boolean {
 if(!packet.documentToken||!packet.finalUrl)return false;
 const proof=packet.navigationBinding;
 const linked=packet.linkedPreferenceNavigation;
 if(linked) {
  try {
   const source=new URL(linked.sourceUrl), destination=new URL(linked.destinationUrl);
   const labelType=classifyPrivacySurface({linkText:linked.label}).surfaceType;
   const parentBound=linked.sourceUrl===packet.targetUrl || Boolean(proof && proof.policyVersion==="passive_redirect_exact_document.v1" &&
    proof.requestedUrl===packet.targetUrl && proof.finalUrl===linked.sourceUrl && proof.documentToken===linked.sourceDocumentToken && proof.redirectCount<=8);
   return linked.policyVersion==="read_only_linked_preferences.v1" && parentBound && linked.destinationUrl===packet.finalUrl &&
    linked.documentToken===packet.documentToken && Boolean(linked.sourceDocumentToken) && linked.sourceDocumentToken!==linked.documentToken && source.origin===destination.origin && source.pathname!==destination.pathname &&
    (destination.protocol==="https:" || destination.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(destination.hostname)) &&
    !source.username && !source.password && !destination.username && !destination.password && !destination.search && !destination.hash &&
    ["consent_preferences","your_privacy_choices","do_not_sell_or_share"].includes(labelType);
  } catch {return false;}
 }
 if(!proof)return packet.finalUrl===packet.targetUrl;
 try {const target=new URL(proof.finalUrl);return proof.policyVersion==="passive_redirect_exact_document.v1" && proof.requestedUrl===packet.targetUrl && proof.finalUrl===packet.finalUrl && proof.documentToken===packet.documentToken && proof.redirectCount<=8 && target.protocol==="https:" && !target.username && !target.password && !target.hash;}catch{return false;}
}
