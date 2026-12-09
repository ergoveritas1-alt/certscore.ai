import { PRIVACY_EVIDENCE_LOCALE_REGISTRY } from "./privacy-evidence-locale-registry";
import {
  SUPPORTED_PRIVACY_EVIDENCE_LOCALES,
  type SupportedPrivacyEvidenceLocale,
} from "./supported-languages";
import type { ConsentControlLinkDestination } from "./consent-control-link";

const CUSTOMIZE_OR_DENY_ALL = "customize or deny all";
export const CONSENT_CONTROL_LABEL_REGISTRY_VERSION = "consent-control-label-registry.v41";
export const OSANO_STORAGE_PREFERENCES_OBSERVATION_RECIPE = "osano.storage_preferences.v1";
const NO_REJECT_COOKIES_LABEL = "no, reject cookies";
export const ONETRUST_ITALIAN_ACCEPT_LABEL = "Accetto i cookie";

/** OneTrust's banner wrapper can repeat the labels of descendant controls. */
export function isOneTrustConsentBannerWrapper(element: {
  tagName?: unknown;
  role?: unknown;
  selectorHint?: unknown;
  containerSelectorHint?: unknown;
}): boolean {
  return element.tagName === "div" &&
    (element.role == null || element.role === "dialog" || element.role === "region") &&
    element.selectorHint === "#onetrust-banner-sdk" && element.containerSelectorHint === element.selectorHint;
}

export type ConsentControlIntent =
  | "accept"
  | "reject"
  | "options"
  | "privacy_opt_out"
  | "unknown";

export type ConsentControlLocale = SupportedPrivacyEvidenceLocale | "mk";

// Observation-only Macedonian control vocabulary does not expand policy review
// languages or authorize actions. Context is shared by passive capture paths.
export const CONSENT_CONTROL_CONTEXT_REGISTRY: readonly {
  locale: ConsentControlLocale; contextHints: readonly string[];
  cookiePolicyLabels: readonly string[]; cookieSettingsLabels: readonly string[];
}[] = [...PRIVACY_EVIDENCE_LOCALE_REGISTRY, {
  locale: "mk", contextHints: ["колачиња"], cookiePolicyLabels: [],
  cookieSettingsLabels: ["поставки за колачиња"],
}];

export type ConsentControlMatchStrength =
  | "direct"
  | "equivalent"
  | "contextual"
  | "weak";

export type ConsentControlSemanticRole =
  | "explicit_accept"
  | "ambiguous_acknowledgment"
  | "reject"
  | "necessary_only"
  | "preferences"
  | "dismiss"
  | "unknown";

export type ConsentControlClassifierProfile =
  | "production_default"
  | "multilingual_v1";

export type ConsentControlTerm = {
  locale: ConsentControlLocale;
  phrase: string;
  intent: Exclude<ConsentControlIntent, "unknown">;
  strength: ConsentControlMatchStrength;
  variant?: string;
  observationOnly?: boolean;
  exactLabelOnly?: boolean;
  requiredObservationRecipe?: string;
  requiresLabelBoundNecessaryOnlyContext?: boolean;
  /** An explicit positive euro price immediately follows this phrase on the control. */
  requiresLabelBoundPrice?: boolean;
  requiresConsentContext?: boolean;
  requiresPreferenceContext?: boolean;
  requiresContinueConsentContext?: boolean;
};

export type ConsentControlLabelClassifierInput = {
  label?: string | null;
  ariaLabel?: string | null;
  title?: string | null;
  value?: string | null;
  contextText?: string | null;
  /** Nearest paragraph or dialog text, without borrowing a sibling surface. */
  scopeText?: string | null;
  scopeKind?: "paragraph" | "dialog";
  /** Visible text node immediately following the control, captured by the producer. */
  adjacentText?: string;
  localeHints?: ConsentControlLocale[];
  classifierProfile?: ConsentControlClassifierProfile;
  usage?: "observation" | "action";
  observationRecipe?: string;
  hasConsentContext?: boolean;
  hasPreferenceContext?: boolean;
  /** Destination proof for link controls; omitted preserves legacy behavior. */
  linkDestination?: ConsentControlLinkDestination;
  /** Retained ARIA role, including non-decision tabs. */
  linkRole?: string;
};

export type ConsentControlLabelClassification = {
  registryVersion?: string;
  intent: ConsentControlIntent;
  semanticRole: ConsentControlSemanticRole;
  confidence: number;
  matchedTerm?: string;
  matchedLocale?: ConsentControlLocale;
  matchStrength?: ConsentControlMatchStrength;
  variant?: string;
  reasonCodes: string[];
  contextSatisfied: boolean;
  linkDestination?: ConsentControlLinkDestination;
};

export type ConsentSurfaceTextMatch = {
  kind: "context" | "control";
  locale: ConsentControlLocale;
  phrase: string;
  intent?: Exclude<ConsentControlIntent, "unknown">;
};

export type ConsentSurfaceTextClassification = {
  likelyPresent: boolean;
  recoveryHintObserved: boolean;
  confidence: number;
  matches: ConsentSurfaceTextMatch[];
  matchedLocales: ConsentControlLocale[];
  reasonCodes: string[];
};

type TermInput = Omit<ConsentControlTerm, "locale">;

const MULTILINGUAL_CONTEXT_HINT_PATTERN =
  /\b(cookie|cookies|consent|privacy|tracking|advertising|marketing|optional|essential|necessary|cmp|onetrust|trustarc|didomi|usercentrics|cookiebot|optanon|datenschutz|einwilligung|zustimmung|confidentialit[eé]|consentement|finalit[eé]s|privacidad|consenso|pubblicitarie|tracciamento|toestemming|noodzakelijk|adverteren|śledzenie|sledzenie|reklam|prywatno[śs][ćc]|zgod[ayęą]|niezb[eę]dne|danych osobowych|plik(?:i|ów) cookie)\b/i;

const PRIVACY_OPT_OUT_HINT_PATTERN =
  /\b(do not sell|do not share|sale|share|targeted advertising|privacy rights?|legitimate interest|berechtigtem interesse|widerspruch|opposition|int[eé]r[eê]t l[eé]gitime|droit d['’]opposition|gerechtvaardigd belang|bezwaar|sprzeciw|uzasadnion(?:y|ego) interes)\b/i;

const MULTILINGUAL_PREFERENCE_CONTEXT_PATTERN =
  /\b(preference|preferences|settings|choices?|options|purpose|purposes|präferenzen|einstellungen|auswahl|optionen|choix|param[eè]tres|pr[eé]f[eé]rences?|finalit[eé]s|preferencias?|configuraci[oó]n|opciones|preferenze|impostazioni|pubblicitarie|voorkeuren|instellingen|keuzes|doeleinden|ustawieni[ae]|preferencj[ae]|wybor(?:y|ów)|cel(?:e|ów))\b/i;

const NON_ACTIONABLE_REFERENCE_PATTERN =
  /\bpannello delle preferenze pubblicitarie\b/i;

const UTIQ_SCOPED_REJECT_PATTERN =
  /\butiq\b.*\b(?:ablehnen|widersprechen|reject|decline|refuse|opt(?:\s|-)?out)\b|\b(?:ablehnen|widersprechen|reject|decline|refuse|opt(?:\s|-)?out)\b.*\butiq\b/i;

const CONTINUE_AS_ACCEPT_CONTEXT_PATTERN =
  /\b(?:by\s+(?:using|continuing(?:\s+to\s+use)?|accessing|remaining\s+on)\s+(?:this\s+)?(?:site|website|service|page)|(?:using|continuing(?:\s+to\s+use)?|accessing|remaining\s+on)\s+(?:this\s+)?(?:site|website|service|page)\s+(?:means|constitutes|indicates)|you\s+(?:consent|agree)\s+to\s+(?:these\s+)?cookies?)\b/i;

const PRODUCTION_DEFAULT_CONSENT_CONTROL_LOCALES = new Set<ConsentControlLocale>(
  [...SUPPORTED_PRIVACY_EVIDENCE_LOCALES, "mk"],
);

const en = (terms: TermInput[]) => terms.map((term): ConsentControlTerm => ({ locale: "en", ...term }));
const de = (terms: TermInput[]) => terms.map((term): ConsentControlTerm => ({ locale: "de", ...term }));
const fr = (terms: TermInput[]) => terms.map((term): ConsentControlTerm => ({ locale: "fr", ...term }));
const es = (terms: TermInput[]) => terms.map((term): ConsentControlTerm => ({ locale: "es", ...term }));
const it = (terms: TermInput[]) => terms.map((term): ConsentControlTerm => ({ locale: "it", ...term }));
const nl = (terms: TermInput[]) => terms.map((term): ConsentControlTerm => ({ locale: "nl", ...term }));
const pl = (terms: TermInput[]) => terms.map((term): ConsentControlTerm => ({ locale: "pl", ...term }));

const DUTCH_SALE_OPT_OUT_LABELS = [
  "verkoop mijn persoonlijke informatie niet",
  "verkoop mijn persoonlijke informatie niet, opent het dialoogvenster van het voorkeurencentrum",
];
const NORMALIZED_DUTCH_SALE_OPT_OUT_LABELS = new Set(DUTCH_SALE_OPT_OUT_LABELS.map(normalizeConsentControlText));

export const CONSENT_CONTROL_PHRASE_REGISTRY: ConsentControlTerm[] = [
  // Retained OneTrust banner and its matching Dutch accessibility label.
  ...nl(DUTCH_SALE_OPT_OUT_LABELS.map((phrase): TermInput => ({phrase, intent: "privacy_opt_out", strength: "direct",
    exactLabelOnly: true, requiresConsentContext: true, observationOnly: true}))),
  // Retained Church of England preference control; observation only, no opening grant.
  { locale: "en", phrase: "set cookie preferences", intent: "options", strength: "direct",
    exactLabelOnly: true, requiresConsentContext: true, observationOnly: true },
  // October 30 retained geometry: exact observation vocabulary only.
  // Context, visibility and document verification remain producer requirements.
  ...([
    ["en", "reject non-necessary", "reject"],
    ["nl", "nee, liever niet", "reject"],
    ["lt", "tęsti be sutikimo", "reject"],
    ["lt", "valdyti sutikimus", "options"],
    ["da", "nødvendige", "reject"],
    ["da", "tilpas", "options"],
  ] as const).map(([locale, phrase, intent]): ConsentControlTerm => ({
    locale, phrase, intent, strength: intent === "reject" ? "equivalent" : "direct",
    ...(phrase === "nødvendige" ? { variant: "necessary_only" } : {}),
    exactLabelOnly: true, requiresConsentContext: true, observationOnly: true,
  })),
  // Retained German DOM inventory: consent approval, separate from paid ad-free subscription.
  // Observation vocabulary only; action recipes and semantic registration are unchanged.
  { locale: "de", phrase: "einwilligen und weiter", intent: "accept", strength: "direct",
    exactLabelOnly: true, requiresConsentContext: true, observationOnly: true },
  // Reviewed direct Portuguese refusal; keep exactness and consent context.
  { locale: "pt", phrase: "rejeitar", intent: "reject", strength: "direct",
    exactLabelOnly: true, requiresConsentContext: true },
  // These full accessible names explicitly accept cookie use. Short approval
  // or dismissal labels retain their existing observation-only treatment.
  { locale: "ru", phrase: "принять использование cookies", intent: "accept", strength: "direct",
    exactLabelOnly: true, requiresConsentContext: true },
  { locale: "tr", phrase: "çerez kullanımını kabul et", intent: "accept", strength: "direct",
    exactLabelOnly: true, requiresConsentContext: true },
  // October 9 retained-cohort audit: exact, contextual observation vocabulary.
  // These aliases do not extend the separately reviewed action recipes.
  ...([
    ["en", "allow and continue", "accept"],
    ["en", "i consent", "accept"],
    ["en", "agree & proceed", "accept"],
    ["en", "i decline", "reject"],
    ["en", "reject non-functional cookies", "reject"],
    ["fr", "tout interdire", "reject"],
    ["es", "aceptar y leer gratis", "accept"],
    ["sv", "tillåt alla", "accept"],
    ["it", ONETRUST_ITALIAN_ACCEPT_LABEL.toLowerCase(), "accept"],
    ["pt", "recusar", "reject"],
    ["cs", "povolit všechny soubory cookie", "accept"],
    ["cs", "povolit vše", "accept"],
    ["el", "αποδοχή", "accept"],
    ["tr", "kabul ediyorum", "accept"],
    ["nl", "alle cookies aanvaarden", "accept"],
  ] as const).map(([locale, phrase, intent]): ConsentControlTerm => ({
    locale, phrase, intent, strength: "direct", observationOnly: true,
    exactLabelOnly: true, requiresConsentContext: true,
    ...(phrase === "reject non-functional cookies" ? { variant: "non_functional_only" } : {}),
  })),
  // Visible labels from the CAIA cookie banner require local cookie context.
  { locale: "sv", phrase: "jag godkänner", intent: "accept", strength: "direct",
    exactLabelOnly: true, requiresConsentContext: true, observationOnly: true },
  { locale: "sv", phrase: "inställningar", intent: "options", strength: "direct",
    exactLabelOnly: true, requiresConsentContext: true, observationOnly: true },
  { locale: "en", phrase: "limit cookies", intent: "reject", strength: "equivalent",
    variant: "necessary_only", observationOnly: true, exactLabelOnly: true,
    requiresConsentContext: true, requiresLabelBoundNecessaryOnlyContext: true },
  ...["strictly necessary", "essential cookies"].map((phrase): ConsentControlTerm => ({
    locale: "en", phrase, intent: "reject", strength: "equivalent", variant: "necessary_only",
    observationOnly: true, exactLabelOnly: true, requiresConsentContext: true,
    requiresLabelBoundNecessaryOnlyContext: true,
  })),
  { locale: "en", phrase: "click here to reject all non-essential cookies", intent: "reject",
    strength: "direct", observationOnly: true, exactLabelOnly: true, requiresConsentContext: true },
  ...([
    ["се согласувам", "accept"], ["не се согласувам", "reject"], ["подесување", "options"],
  ] as const).map(([phrase, intent]): ConsentControlTerm => ({
    locale: "mk", phrase, intent, strength: "direct", observationOnly: true,
    exactLabelOnly: true, requiresConsentContext: true,
  })),
  { locale: "en", phrase: "accept essentials only", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  // September 27 retained-evidence review: observation vocabulary only.
  { locale: "en", phrase: "use necessary cookies", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "allow necessary cookies", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "use website with required cookies only (revocation) →", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "required cookies only", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, observationOnly: true },
  ...["configure cookies", "set your choices"].map((phrase): ConsentControlTerm => ({
    locale: "en", phrase, intent: "options", strength: "direct", exactLabelOnly: true,
    requiresConsentContext: true, observationOnly: true,
  })),
  { locale: "en", phrase: "cookie preferences", intent: "options", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "cookies manage your preferences about cookies", intent: "options", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "manage your preferences about cookies", intent: "options", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "open privacy settings", intent: "options", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "zh", phrase: "接受並關閉", intent: "accept", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  // Full, reviewed observation phrases. Do not broaden action recipes.
  // Retained-cohort review, September 22: exact contextual observation aliases.
  { locale: "tr", phrase: "kabul et", intent: "accept", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "tr", phrase: "reddet", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "ro", phrase: "acceptă", intent: "accept", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "ro", phrase: "refuză", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "cs", phrase: "souhlasím se všemi", intent: "accept", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "cs", phrase: "odmítnout všechny", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "nl", phrase: "accepteer alles", intent: "accept", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "ru", phrase: "принять", intent: "accept", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "ru", phrase: "отклонить", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true },
  { locale: "en", phrase: "accept necessary cookies only", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "accept only necessary", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "accept essential cookies only", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "decline non-necessary", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "reject non-essentials", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "es", phrase: "declinar consentimiento", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "de", phrase: "nur notwendige cookies akzeptieren", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
  { locale: "en", phrase: "accept only essential", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, observationOnly: true },
  { locale: "de", phrase: "nur essentielle cookies akzeptieren", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, observationOnly: true },
  { locale: "de", phrase: "nein danke", intent: "reject", strength: "contextual", requiresConsentContext: true, observationOnly: true },
  { locale: "nl", phrase: "alles afwijzen", intent: "reject", strength: "direct", requiresConsentContext: true, observationOnly: true },
  { locale: "ru", phrase: "отказаться", intent: "reject", strength: "direct", requiresConsentContext: true, observationOnly: true },
  { locale: "ru", phrase: "согласиться", intent: "accept", strength: "direct", requiresConsentContext: true, observationOnly: true },

  { locale: "ru", phrase: "настроить", intent: "options", strength: "contextual", requiresConsentContext: true, observationOnly: true },
  { locale: "pt", phrase: "aceitar cookies", intent: "accept", strength: "direct", requiresConsentContext: true, observationOnly: true },
  { locale: "pt", phrase: "rejeitar cookies", intent: "reject", strength: "direct", requiresConsentContext: true },
  { locale: "pt", phrase: "gerenciar cookies", intent: "options", strength: "direct", requiresConsentContext: true, observationOnly: true },
  ...en([
    { phrase: "show details", intent: "options", strength: "direct", requiresConsentContext: true, observationOnly: true, requiredObservationRecipe: "Cookiebot.options.v1" },
    { phrase: "storage preferences", intent: "options", strength: "direct", requiresConsentContext: true,
      exactLabelOnly: true, observationOnly: true, requiredObservationRecipe: OSANO_STORAGE_PREFERENCES_OBSERVATION_RECIPE },
    ...["agree to all", "allow"].map((phrase): TermInput => ({ phrase, intent: "accept", strength: "direct", requiresConsentContext: true, observationOnly: true })),
    { phrase: "accept additional cookies", intent: "accept", strength: "direct", requiresConsentContext: true, exactLabelOnly: true },
    ...["reject non-necessary cookies", "reject unnecessary cookies"].map((phrase): TermInput => ({ phrase, intent: "reject", strength: "direct", requiresConsentContext: true, observationOnly: true })),
    ...direct("accept", "accept"),
    ...direct("accept", "accept all"),
    ...direct("accept", "allow all"),
    ...direct("accept", "agree"),
    ...direct("accept", "i agree"),
    // Exact accessible label retained on Didomi's first-layer Agree button.
    // Keep the descriptive suffix intact; do not fall back to shorter text.
    { phrase: "i agree: agree to our data processing and close", intent: "accept", strength: "direct", requiresConsentContext: true, exactLabelOnly: true },
    ...direct("accept", "i accept"),
    ...direct("accept", "yes, i agree"),
    ...direct("accept", "consent"),
    ...direct("accept", "accept cookies"),
    ...direct("accept", "accept all cookies"),
    ...direct("accept", "accept optional"),
    ...direct("accept", "accept optional cookies"),
    ...direct("accept", "accept non-essential"),
    ...direct("accept", "accept non essential"),
    ...direct("accept", "accept non-essential cookies"),
    ...direct("accept", "accept non essential cookies"),
    ...direct("accept", "allow cookies"),
    ...direct("accept", "allow optional cookies"),
    ...direct("accept", "allow non-essential cookies"),
    ...direct("accept", "agree and close"),
    ...direct("accept", "agree and continue"),
    ...direct("accept", "agree and proceed"),
    ...direct("accept", "accept and continue"),
    ...direct("accept", "accept and close"),
    ...direct("accept", "accept selections"),
    ...direct("accept", "consent to all"),
    ...direct("accept", "accept use of cookies"),
    ...direct("accept", "allow selected"),
    ...direct("accept", "accept the use of cookies and other data for the purposes described"),
    ...direct("accept", "agree & continue"),
    equivalent("accept", "accept functional cookies", "category_functional"),
    equivalent("accept", "accept advertising cookies", "category_advertising"),
    equivalent("accept", "allow analytics", "category_analytics"),
    equivalent("accept", "accept analytics", "category_analytics"),
    equivalent("accept", "enable analytics", "category_analytics"),
    contextual("accept", "i'm happy with that", {
      requiresConsentContext: true,
      variant: "approval_acknowledgment",
    }),
    contextual("accept", "continue", { requiresContinueConsentContext: true, variant: "continue_as_accept" }),
    weak("accept", "ok", { requiresConsentContext: true }),
    weak("accept", "got it", { requiresConsentContext: true }),

    ...direct("reject", "reject"),
    ...direct("reject", "reject all"),
    ...direct("reject", "reject cookies"),
    ...direct("reject", "reject all cookies"),
    { phrase: "reject all - close without accepting cookies", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true },
    // The comma distinguishes the answer "No" from a qualifier of the action.
    { phrase: NO_REJECT_COOKIES_LABEL, intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true },
    { phrase: "decline all non-essential", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true },
    // Canonical Ketch first-layer wording: "non-essential" qualifies the
    // rejected categories; it is not a negation of the Reject action.
    { phrase: "reject all non-essential", intent: "reject", strength: "direct", requiresConsentContext: true, exactLabelOnly: true },
    ...direct("reject", "decline"),
    ...direct("reject", "decline all"),
    ...direct("reject", "refuse"),
    ...direct("reject", "refuse all"),
    ...direct("reject", "deny"),
    ...direct("reject", "deny all"),
    ...direct("reject", "deny non-essential"),
    ...direct("reject", "deny non essential"),
    ...direct("reject", "deny non-essential cookies"),
    ...direct("reject", "deny non essential cookies"),
    ...direct("reject", "disagree"),
    ...direct("reject", "i disagree"),
    ...direct("reject", "do not agree"),
    ...direct("reject", "do not consent"),
    ...direct("reject", "do not accept"),
    equivalent("reject", "continue without accepting"),
    equivalent("reject", "continue without consent"),
    equivalent("reject", "continue without agreeing"),
    equivalent("reject", "continue without cookies"),
    equivalent("reject", "decline and subscribe", "reject_with_subscription"),
    equivalent("reject", "subscribe and decline", "reject_with_subscription"),
    equivalent("reject", "reject and subscribe", "reject_with_subscription"),
    equivalent("reject", "reject all and subscribe", "reject_with_subscription"),
    contextual("reject", "reject and pay", {
      requiresConsentContext: true,
      variant: "reject_with_payment",
    }),
    contextual("reject", "reject all and pay", {
      requiresConsentContext: true,
      variant: "reject_with_payment",
    }),
    contextual("reject", "decline and pay", {
      requiresConsentContext: true,
      variant: "reject_with_payment",
    }),
    contextual("reject", "pay and reject", {
      requiresConsentContext: true,
      variant: "reject_with_payment",
    }),
    contextual("reject", "pay and decline", {
      requiresConsentContext: true,
      variant: "reject_with_payment",
    }),
    equivalent("reject", "use necessary cookies only", "necessary_only"),
    equivalent("reject", "necessary cookies only", "necessary_only"),
    equivalent("reject", "essential cookies only", "necessary_only"),
    equivalent("reject", "essential only", "necessary_only"),
    contextual("reject", "required only", { requiresConsentContext: true, variant: "necessary_only" }),
    contextual("reject", "only required", { requiresConsentContext: true, variant: "necessary_only" }),
    { phrase: "accept only required", intent: "reject", strength: "equivalent", variant: "necessary_only", requiresConsentContext: true, exactLabelOnly: true },
    contextual("reject", "accept required", { requiresConsentContext: true, variant: "necessary_only" }),
    equivalent("reject", "only necessary", "necessary_only"),
    equivalent("reject", "only essential", "necessary_only"),
    equivalent("reject", "only technically required", "necessary_only"),
    equivalent("reject", "only technically required cookies", "necessary_only"),
    equivalent("reject", "only technically necessary", "necessary_only"),
    equivalent("reject", "only technically necessary cookies", "necessary_only"),
    equivalent("reject", "strictly necessary only", "necessary_only"),
    equivalent("reject", "accept necessary only", "necessary_only"),
    equivalent("reject", "accept essential only", "necessary_only"),
    equivalent("reject", "accept necessary", "necessary_only"),
    equivalent("reject", "accept essential", "necessary_only"),
    equivalent("reject", "save necessary only", "necessary_only"),
    ...direct("reject", "reject optional"),
    ...direct("reject", "reject optional cookies"),
    ...direct("reject", "reject non-essential"),
    ...direct("reject", "reject non essential"),
    ...direct("reject", "reject non-essential cookies"),
    ...direct("reject", "decline non-essential"),
    ...direct("reject", "decline non essential"),
    ...direct("reject", "decline non-essential cookies"),
    ...direct("reject", "decline non essential cookies"),
    ...direct("reject", "decline optional"),
    ...direct("reject", "decline optional cookies"),
    ...direct("reject", "i decline optional cookies"),
    ...direct("reject", "refuse optional"),
    ...direct("reject", "refuse optional cookies"),
    ...direct("reject", "deny optional"),
    ...direct("reject", "deny optional cookies"),
    ...direct("reject", "reject additional cookies"),
    ...direct("reject", "decline cookies"),
    equivalent("reject", "proceed with required cookies only", "necessary_only"),
    equivalent("reject", "refuse functional cookies", "category_functional"),
    equivalent("reject", "refuse advertising cookies", "category_advertising"),
    ...direct("reject", "reject the use of cookies and other data for the purposes described"),
    ...direct("reject", "deny cookies"),
    equivalent("reject", "reject analytics", "category_analytics"),
    equivalent("reject", "deny analytics", "category_analytics"),
    equivalent("reject", "disable analytics", "category_analytics"),
    ...direct("reject", "do not allow"),
    ...direct("reject", "do not allow all"),
    ...direct("reject", "disable all"),
    ...direct("reject", "disable optional"),
    ...direct("reject", "turn off all"),
    ...direct("reject", "turn off optional"),
    weak("reject", "no thanks", { requiresConsentContext: true }),
    weak("reject", "no, thanks", { requiresConsentContext: true }),
    weak("reject", "not now", { requiresConsentContext: true }),
    weak("reject", "skip", { requiresConsentContext: true }),

    contextual("options", "manage", { requiresConsentContext: true }),
    ...direct("options", "cookie consent tool"),
    ...direct("options", "consent choices"),
    ...direct("options", "manage preferences"),
    ...direct("options", "manage cookies"),
    ...direct("options", "manage options"),
    { ...contextual("options", "manage settings", { requiresConsentContext: true }), exactLabelOnly: true },
    ...direct("options", "manage choices"),
    ...direct("options", "manage my choices"),
    ...direct("options", "set cookie options"),
    ...direct("options", "allow selection"),
    ...direct("options", "set preferences"),
    contextual("options", "set up the collection", { requiresConsentContext: true }),
    ...direct("options", "cookie settings"),
    { phrase: "cookies settings", intent: "options", strength: "direct", observationOnly: true },
    ...direct("options", "privacy settings"),
    { phrase: "individual preferences", intent: "options", strength: "contextual", requiresConsentContext: true, observationOnly: true },
    contextual("options", "preferences", { requiresConsentContext: true }),
    contextual("options", "parameters", { requiresConsentContext: true }),
    contextual("options", "personalise", { requiresConsentContext: true }),
    contextual("options", "personalize", { requiresConsentContext: true }),
    contextual("options", "customise", { requiresConsentContext: true }),
    contextual("options", "customize", { requiresConsentContext: true }),
    ...direct("options", "customize choices"),
    { phrase: CUSTOMIZE_OR_DENY_ALL, intent: "options", strength: "direct", requiresConsentContext: true, exactLabelOnly: true, observationOnly: true },
    ...direct("options", "customise choices"),
    ...direct("options", "customise my choices"),
    ...direct("options", "more options"),
    contextual("options", "more choices", { requiresConsentContext: true }),
    contextual("options", "functional cookies choice", { requiresConsentContext: true }),
    contextual("options", "advertising cookies choice", { requiresConsentContext: true }),
    contextual("options", "consent preference", { requiresConsentContext: true }),
    contextual("options", "view options", { requiresConsentContext: true }),
    contextual("options", "show purposes", { requiresConsentContext: true }),
    contextual("options", "options", { requiresConsentContext: true }),
    contextual("options", "save settings and proceed", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "settings", { requiresConsentContext: true }),
    contextual("options", "configure", { requiresConsentContext: true }),
    contextual("options", "choose", { requiresConsentContext: true }),
    ...direct("options", "preference center"),
    contextual("options", "preference cookies", { requiresConsentContext: true }),
    ...direct("options", "privacy center"),
    ...direct("options", "privacy preference center"),
    contextual("options", "save choices", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "save my choices", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "save consent", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "confirm my choices", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "learn more", { requiresConsentContext: true }),
    contextual("options", "details", { requiresConsentContext: true }),

    ...direct("privacy_opt_out", "do not sell"),
    // Some consent surfaces quote the statutory label. Keep this exact alias
    // passive-only rather than stripping quotes from every action label.
    { phrase: '"do not sell my personal information"', intent: "privacy_opt_out", strength: "direct",
      observationOnly: true, exactLabelOnly: true, requiresConsentContext: true },
    { phrase: "do not sell/share personal info", intent: "privacy_opt_out", strength: "direct",
      observationOnly: true, exactLabelOnly: true, requiresConsentContext: true },
    ...direct("privacy_opt_out", "do not share"),
    ...direct("privacy_opt_out", "do not sell or share"),
    ...direct("privacy_opt_out", "your privacy choices"),
    ...direct("privacy_opt_out", "privacy choices"),
    ...direct("privacy_opt_out", "review all privacy and ad settings"),
    ...direct("privacy_opt_out", "opt out"),
    ...direct("privacy_opt_out", "opt-out"),
    ...direct("privacy_opt_out", "opt-out form"),
    ...direct("privacy_opt_out", "opt out of sale"),
    ...direct("privacy_opt_out", "opt out of sharing"),
    ...direct("privacy_opt_out", "targeted advertising choices"),
    ...direct("privacy_opt_out", "limit use of sensitive personal information"),
    ...direct("privacy_opt_out", "submit data request"),
    ...direct("privacy_opt_out", "your us state privacy rights"),
    ...direct("privacy_opt_out", "us state privacy rights"),
    ...direct("privacy_opt_out", "your state privacy rights"),
    ...direct("privacy_opt_out", "state privacy rights"),
    ...direct("privacy_opt_out", "your data privacy rights"),
    ...direct("privacy_opt_out", "data privacy rights"),
    ...direct("privacy_opt_out", "object"),
    ...direct("privacy_opt_out", "object to all"),
    ...direct("privacy_opt_out", "object to legitimate interest"),
  ]),
  ...de([
    ...direct("accept", "akzeptieren"),
    ...direct("accept", "alle akzeptieren"),
    ...direct("accept", "alles akzeptieren"),
    ...direct("accept", "alle auswählen"),
    ...direct("accept", "zustimmen"),
    ...direct("accept", "annehmen"),
    ...direct("accept", "alle annehmen"),
    ...direct("accept", "alle zulassen"),
    ...direct("accept", "ich stimme zu"),
    ...direct("accept", "einverstanden"),
    ...direct("accept", "erlauben"),
    ...direct("accept", "alle erlauben"),
    ...direct("accept", "cookies akzeptieren"),
    ...direct("accept", "alle cookies akzeptieren"),
    ...direct("accept", "akzeptieren und fortfahren"),
    ...direct("accept", "auswahl übernehmen"),
    ...direct("accept", "alle zustimmen"),
    ...direct("accept", "alle cookies erlauben"),
    ...direct("accept", "akzeptieren und schließen"),
    ...direct("accept", "cookies verwenden"),
    ...direct("accept", "ausgewählte erlauben"),
    equivalent("accept", "funktionale cookies akzeptieren", "category_functional"),
    equivalent("accept", "werbe-cookies akzeptieren", "category_advertising"),
    contextual("accept", "verstanden", {
      requiresConsentContext: true,
      variant: "approval_acknowledgment",
    }),
    weak("accept", "ok", { requiresConsentContext: true }),
    weak("accept", "ja", { requiresConsentContext: true }),

    ...direct("reject", "ablehnen"),
    ...direct("reject", "alle ablehnen"),
    ...direct("reject", "ablehnen aller"),
    ...direct("reject", "nicht akzeptieren"),
    ...direct("reject", "nicht zustimmen"),
    ...direct("reject", "ich stimme nicht zu"),
    ...direct("reject", "keine zustimmung"),
    equivalent("reject", "ohne zustimmung fortfahren"),
    equivalent("reject", "ohne akzeptieren fortfahren"),
    equivalent("reject", "ohne cookies fortfahren"),
    equivalent("reject", "nur notwendige cookies", "necessary_only"),
    { phrase: "nur notwendige cookies zulassen", intent: "reject", strength: "equivalent",
      requiresConsentContext: true, variant: "necessary_only", exactLabelOnly: true },
    equivalent("reject", "nur erforderliche cookies", "necessary_only"),
    equivalent("reject", "nur essenzielle cookies", "necessary_only"),
    equivalent("reject", "nur essentielle cookies", "necessary_only"),
    { phrase: "nur notwendige", intent: "reject", strength: "equivalent", requiresConsentContext: true, variant: "necessary_only" },
    { phrase: "nur erforderliche", intent: "reject", strength: "equivalent", requiresConsentContext: true, variant: "necessary_only", exactLabelOnly: true },
    contextual("reject", "nur essenzielle", { requiresConsentContext: true, variant: "necessary_only" }),
    contextual("reject", "nur essentielle", { requiresConsentContext: true, variant: "necessary_only" }),
    equivalent("reject", "nur technisch notwendige cookies", "necessary_only"),
    equivalent("reject", "technisch notwendige cookies", "necessary_only"),
    equivalent("reject", "notwendige cookies verwenden", "necessary_only"),
    equivalent("reject", "erforderliche cookies verwenden", "necessary_only"),
    equivalent("reject", "nur notwendige akzeptieren", "necessary_only"),
    equivalent("reject", "nur erforderliche akzeptieren", "necessary_only"),
    equivalent("reject", "nur essenzielle akzeptieren", "necessary_only"),
    { phrase: "optionale cookies nicht verwenden", intent: "reject", strength: "direct",
      exactLabelOnly: true, requiresConsentContext: true, observationOnly: true },
    ...direct("reject", "optionale cookies ablehnen"),
    ...direct("reject", "nicht erforderliche cookies ablehnen"),
    ...direct("reject", "nicht wesentliche cookies ablehnen"),
    ...direct("reject", "alle nicht notwendigen ablehnen"),
    { phrase: "alle nicht-essentiellen ablehnen", intent: "reject", strength: "direct",
      exactLabelOnly: true, requiresConsentContext: true },
    ...direct("reject", "marketing cookies ablehnen"),
    ...direct("reject", "statistik cookies ablehnen"),
    ...direct("reject", "alle deaktivieren"),
    ...direct("reject", "optionale deaktivieren"),
    ...direct("reject", "deaktivieren"),
    ...direct("reject", "zusätzliche cookies ablehnen"),
    ...direct("reject", "cookies ablehnen"),
    equivalent("reject", "nur erforderliche cookies verwenden", "necessary_only"),
    equivalent("reject", "funktionale cookies ablehnen", "category_functional"),
    equivalent("reject", "werbe-cookies ablehnen", "category_advertising"),
    ...direct("reject", "cookies verweigern"),

    contextual("options", "einstellungen", { requiresConsentContext: true }),
    ...direct("options", "cookie-einstellungen"),
    ...direct("options", "cookie einstellungen"),
    ...direct("options", "datenschutzeinstellungen"),
    ...direct("options", "einwilligungs-einstellungen"),
    ...direct("options", "privatsphäre-einstellungen"),
    contextual("options", "präferenzen", { requiresConsentContext: true }),
    ...direct("options", "einstellungen verwalten"),
    ...direct("options", "cookies verwalten"),
    contextual("options", "verwalten", { requiresConsentContext: true }),
    ...direct("options", "auswahl verwalten"),
    ...direct("options", "meine auswahl"),
    ...direct("options", "cookie-optionen festlegen"),
    contextual("options", "weitere auswahl", { requiresConsentContext: true }),
    contextual("options", "einwilligungspräferenz", { requiresConsentContext: true }),
    contextual("options", "optionen anzeigen", { requiresConsentContext: true }),
    contextual("options", "optionen", { requiresConsentContext: true }),
    ...direct("options", "weitere optionen"),
    contextual("options", "anpassen", { requiresConsentContext: true }),
    contextual("options", "bearbeiten", { requiresConsentContext: true }),
    contextual("options", "personalisieren", { requiresConsentContext: true }),
    contextual("options", "konfigurieren", { requiresConsentContext: true }),
    ...direct("options", "präferenzcenter"),
    ...direct("options", "datenschutzcenter"),
    ...direct("options", "mehr informationen öffnet das einstellungscenter-dialogfeld"),
    contextual("options", "auswahl speichern", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "meine auswahl speichern", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "einstellungen speichern", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "auswahl bestätigen", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "meine auswahl bestätigen", { requiresPreferenceContext: true, variant: "save_preferences" }),
    contextual("options", "mehr erfahren", { requiresConsentContext: true }),
    contextual("options", "details", { requiresConsentContext: true }),

    ...direct("privacy_opt_out", "widersprechen"),
    ...direct("privacy_opt_out", "allen widersprechen"),
    ...direct("privacy_opt_out", "berechtigtem interesse widersprechen"),
    ...direct("privacy_opt_out", "widerspruch"),
    ...direct("privacy_opt_out", "opt-out"),
    ...direct("privacy_opt_out", "nicht verkaufen"),
    ...direct("privacy_opt_out", "nicht weitergeben"),
    ...direct("privacy_opt_out", "datenschutzoptionen"),
  ]),
  ...fr([
    ...direct("accept", "accepter"),
    ...direct("accept", "tout accepter"),
    ...direct("accept", "accepter tout"),
    ...direct("accept", "j'accepte"),
    ...direct("accept", "j’accepte"),
    ...direct("accept", "je consens"),
    ...direct("accept", "donner mon accord"),
    ...direct("accept", "d'accord"),
    ...direct("accept", "d’accord"),
    ...direct("accept", "oui, j'accepte"),
    ...direct("accept", "oui, j’accepte"),
    ...direct("accept", "continuer avec tout"),
    ...direct("accept", "autoriser"),
    ...direct("accept", "tout autoriser"),
    ...direct("accept", "accepter les cookies"),
    ...direct("accept", "accepter tous les cookies"),
    ...direct("accept", "accepter les cookies optionnels"),
    ...direct("accept", "accepter les recommandations"),
    ...direct("accept", "accepter et continuer"),
    ...direct("accept", "enregistrer et accepter"),
    ...direct("accept", "accepter la sélection"),
    ...direct("accept", "consentir à tout"),
    ...direct("accept", "accepter et fermer"),
    ...direct("accept", "accepter l'utilisation des cookies"),
    ...direct("accept", "autoriser la sélection"),
    equivalent("accept", "accepter les cookies fonctionnels", "category_functional"),
    equivalent("accept", "accepter les cookies publicitaires", "category_advertising"),
    weak("accept", "ok", { requiresConsentContext: true }),
    weak("accept", "oui", { requiresConsentContext: true }),
    weak("accept", "continuer", { requiresConsentContext: true }),

    ...direct("reject", "refuser"),
    ...direct("reject", "refuser tous"),
    ...direct("reject", "refuser tous les cookies"),
    ...direct("reject", "tout refuser"),
    ...direct("reject", "refuser tout"),
    ...direct("reject", "je refuse"),
    ...direct("reject", "ne pas accepter"),
    ...direct("reject", "ne pas consentir"),
    ...direct("reject", "je ne consens pas"),
    ...direct("reject", "sans consentement"),
    contextual("reject", "non merci", { requiresConsentContext: true }),
    equivalent("reject", "continuer sans accepter"),
    equivalent("reject", "continuer sans consentir"),
    equivalent("reject", "continuer sans cookies"),
    equivalent("reject", "continuer sans accepter les cookies"),
    equivalent("reject", "continuer sans consentement"),
    equivalent("reject", "refuser et s'abonner", "reject_with_subscription"),
    equivalent("reject", "uniquement les cookies nécessaires", "necessary_only"),
    equivalent("reject", "cookies nécessaires uniquement", "necessary_only"),
    equivalent("reject", "cookies essentiels uniquement", "necessary_only"),
    equivalent("reject", "cookies strictement nécessaires", "necessary_only"),
    equivalent("reject", "essentiel uniquement", "necessary_only"),
    equivalent("reject", "seulement les cookies nécessaires", "necessary_only"),
    equivalent("reject", "seulement les cookies essentiels", "necessary_only"),
    equivalent("reject", "accepter uniquement les nécessaires", "necessary_only"),
    equivalent("reject", "n’accepter que les cookies nécessaires", "necessary_only"),
    equivalent("reject", "n'accepter que les cookies nécessaires", "necessary_only"),
    ...direct("reject", "refuser les cookies"),
    ...direct("reject", "refuser les cookies optionnels"),
    ...direct("reject", "refuser les cookies non essentiels"),
    ...direct("reject", "désactiver tout"),
    ...direct("reject", "tout désactiver"),
    ...direct("reject", "désactiver les options"),
    ...direct("reject", "tout rejeter"),
    ...direct("reject", "rejeter tout"),
    ...direct("reject", "tout refuser et continuer"),
    ...direct("reject", "refuser les cookies supplémentaires"),
    ...direct("reject", "refuser les cookies"),
    equivalent("reject", "continuer avec les cookies nécessaires uniquement", "necessary_only"),
    equivalent("reject", "refuser les cookies fonctionnels", "category_functional"),
    equivalent("reject", "refuser les cookies publicitaires", "category_advertising"),
    ...direct("reject", "refuser l'utilisation des cookies et des données décrites"),
    ...direct("reject", "refuser les cookies"),

    contextual("options", "paramètres", { requiresConsentContext: true }),
    contextual("options", "préférences", { requiresConsentContext: true }),
    ...direct("options", "gestion des préférences"),
    ...direct("options", "gérer mes choix"),
    ...direct("options", "définir les options des cookies"),
    contextual("options", "plus de choix", { requiresConsentContext: true }),
    contextual("options", "choix des cookies fonctionnels", { requiresConsentContext: true }),
    contextual("options", "préférence de consentement", { requiresConsentContext: true }),
    contextual("options", "voir les options", { requiresConsentContext: true }),
    ...direct("options", "gérer les choix"),
    ...direct("options", "gérer le consentement"),
    ...direct("options", "gérer mes consentements"),
    ...direct("options", "gérer mes préférences"),
    ...direct("options", "gérer les préférences"),
    ...direct("options", "gérer les cookies"),
    contextual("options", "paramétrer", { requiresConsentContext: true }),
    contextual("options", "configurer", { requiresConsentContext: true }),
    contextual("options", "personnaliser", { requiresConsentContext: true }),
    ...direct("options", "personnaliser mes choix"),
    contextual("options", "choisir", { requiresConsentContext: true }),
    contextual("options", "faire un choix", { requiresConsentContext: true }),
    contextual("options", "mes choix", { requiresConsentContext: true }),
    contextual("options", "vos choix", { requiresConsentContext: true }),
    contextual("options", "options", { requiresConsentContext: true }),
    ...direct("options", "paramètres des cookies"),
    ...direct("options", "préférences cookies"),
    ...direct("options", "gestion des cookies"),
    ...direct("options", "choisir les finalités"),
    ...direct("options", "choisir les partenaires"),
    ...direct("options", "préférences de confidentialité"),
    ...direct("options", "paramètres de confidentialité"),
    ...direct("options", "paramètres de consentement"),
    ...direct("options", "centre de préférences"),
    ...direct("options", "centre de confidentialité"),
    ...direct("options", "modifier mes choix"),
    ...direct("options", "modifier mes préférences"),
    ...direct("options", "choix de confidentialité"),
    contextual("options", "plus d'options", { requiresConsentContext: true }),
    contextual("options", "plus d’options", { requiresConsentContext: true }),
    contextual("options", "plus d'informations", { requiresConsentContext: true }),
    contextual("options", "plus d’informations", { requiresConsentContext: true }),
    contextual("options", "en savoir plus", { requiresConsentContext: true }),
    contextual("options", "détails", { requiresConsentContext: true }),
    contextual("options", "voir les détails", { requiresConsentContext: true }),
    contextual("options", "enregistrer mes choix", { requiresPreferenceContext: true, variant: "save_preferences" }),

    ...direct("privacy_opt_out", "s'opposer"),
    ...direct("privacy_opt_out", "s’opposer"),
    ...direct("privacy_opt_out", "s'opposer à tout"),
    ...direct("privacy_opt_out", "s’opposer à tout"),
    ...direct("privacy_opt_out", "opposition à l'intérêt légitime"),
    ...direct("privacy_opt_out", "opposition à l’intérêt légitime"),
    ...direct("privacy_opt_out", "ne pas vendre"),
    ...direct("privacy_opt_out", "ne pas partager"),
    ...direct("privacy_opt_out", "ne pas vendre ni partager"),
    ...direct("privacy_opt_out", "mes choix de confidentialité"),
    ...direct("privacy_opt_out", "droit d’opposition"),
    ...direct("privacy_opt_out", "droit d'opposition"),
    ...direct("privacy_opt_out", "opt-out"),
  ]),
  ...es([
    { phrase: "rechazar por", intent: "reject", strength: "direct",
      variant: "reject_with_payment", requiresConsentContext: true, requiresLabelBoundPrice: true },
    ...direct("accept", "aceptar"),
    ...direct("accept", "acepto"),
    ...direct("accept", "aceptar todo"),
    ...direct("accept", "aceptar todos"),
    ...direct("accept", "aceptar y continuar"),
    ...direct("accept", "aceptar cookies"),
    ...direct("accept", "aceptar todas las cookies"),
    ...direct("accept", "aceptar selección"),
    ...direct("accept", "consentir todo"),
    ...direct("accept", "aceptar y cerrar"),
    ...direct("accept", "aceptar el uso de cookies"),
    ...direct("accept", "permitir seleccionadas"),
    equivalent("accept", "aceptar cookies funcionales", "category_functional"),
    equivalent("accept", "aceptar cookies publicitarias", "category_advertising"),

    ...direct("reject", "rechazar"),
    ...direct("reject", "rechazar todo"),
    ...direct("reject", "rechazar todos"),
    ...direct("reject", "rechazarlas todas"),
    ...direct("reject", "rechazar cookies"),
    ...direct("reject", "rechazar todas las cookies"),
    equivalent("reject", "continuar sin aceptar"),
    equivalent("reject", "continuar sin cookies"),
    equivalent("reject", "solo cookies necesarias", "necessary_only"),
    equivalent("reject", "solo las cookies necesarias", "necessary_only"),
    ...direct("reject", "rechazar cookies adicionales"),
    ...direct("reject", "rechazar cookies"),
    equivalent("reject", "continuar solo con las cookies necesarias", "necessary_only"),
    equivalent("reject", "rechazar cookies funcionales", "category_functional"),
    equivalent("reject", "rechazar cookies publicitarias", "category_advertising"),
    ...direct("reject", "denegar todas"),
    ...direct("reject", "denegar todo"),
    ...direct("reject", "denegar cookies"),

    contextual("options", "configurar", { requiresConsentContext: true }),
    contextual("options", "preferencias", { requiresConsentContext: true }),
    contextual("options", "opciones", { requiresConsentContext: true }),
    ...direct("options", "configurar cookies"),
    ...direct("options", "configuración de cookies"),
    ...direct("options", "gestionar opciones"),
    ...direct("options", "gestionar preferencias"),
    ...direct("options", "panel de preferencias"),
    ...direct("options", "gestionar mis opciones"),
    ...direct("options", "establecer opciones de cookies"),
    contextual("options", "más opciones", { requiresConsentContext: true }),
    contextual("options", "preferencia de consentimiento", { requiresConsentContext: true }),
    contextual("options", "ver opciones", { requiresConsentContext: true }),
  ]),
  ...it([
    ...direct("accept", "accetta"),
    ...direct("accept", "accetto"),
    ...direct("accept", "accetta tutto"),
    ...direct("accept", "accetta tutti"),
    ...direct("accept", "accetta tutte le condizioni e le impostazioni sulla privacy"),
    ...direct("accept", "accetta e continua"),
    ...direct("accept", "accetta i cookie"),
    ...direct("accept", "accetta tutti i cookie"),
    ...direct("accept", "accetta selezione"),
    ...direct("accept", "consenti tutto"),
    ...direct("accept", "accetta e chiudi"),
    ...direct("accept", "accetta l'uso dei cookie"),
    ...direct("accept", "consenti selezionati"),
    equivalent("accept", "accetta i cookie funzionali", "category_functional"),
    equivalent("accept", "accetta i cookie pubblicitari", "category_advertising"),

    ...direct("reject", "rifiuta"),
    ...direct("reject", "rifiuta tutto"),
    ...direct("reject", "rifiuta tutti"),
    ...direct("reject", "rifiuta tutte le condizioni e le impostazioni sulla privacy"),
    ...direct("reject", "rifiuta i cookie"),
    ...direct("reject", "rifiuta tutti i cookie"),
    equivalent("reject", "rifiuta e abbonati", "reject_with_subscription"),
    equivalent("reject", "continua senza accettare"),
    equivalent("reject", "continua senza cookie"),
    equivalent("reject", "solo cookie necessari", "necessary_only"),
    equivalent("reject", "solo i cookie necessari", "necessary_only"),
    contextual("reject", "accetta solo necessari", { requiresConsentContext: true, variant: "necessary_only" }),
    contextual("reject", "accetta solo i necessari", { requiresConsentContext: true, variant: "necessary_only" }),
    equivalent("reject", "consenti solo i cookie tecnici", "necessary_only"),
    equivalent("reject", "solo cookie tecnici", "necessary_only"),
    equivalent("reject", "solo i cookie tecnici", "necessary_only"),
    ...direct("reject", "rifiuta i cookie aggiuntivi"),
    ...direct("reject", "rifiuta i cookie"),
    equivalent("reject", "continua solo con i cookie necessari", "necessary_only"),
    equivalent("reject", "rifiuta i cookie funzionali", "category_functional"),
    equivalent("reject", "rifiuta i cookie pubblicitari", "category_advertising"),
    ...direct("reject", "nega i cookie"),

    contextual("options", "preferenze", { requiresConsentContext: true }),
    contextual("options", "impostazioni", { requiresConsentContext: true }),
    contextual("options", "personalizza", { requiresConsentContext: true }),
    contextual("options", "configura", { requiresConsentContext: true }),
    ...direct("options", "gestione cookie"),
    ...direct("options", "impostazioni cookie"),
    ...direct("options", "gestisci preferenze"),
    ...direct("options", "personalizza le mie scelte"),
    ...direct("options", "gestisci le mie scelte"),
    ...direct("options", "imposta le opzioni dei cookie"),
    contextual("options", "altre scelte", { requiresConsentContext: true }),
    contextual("options", "preferenza di consenso", { requiresConsentContext: true }),
    contextual("options", "visualizza opzioni", { requiresConsentContext: true }),
  ]),
  ...nl([
    ...direct("accept", "accepteren"),
    ...direct("accept", "alles accepteren"),
    ...direct("accept", "alle cookies accepteren"),
    ...direct("accept", "akkoord"),
    ...direct("accept", "ik ga akkoord"),
    ...direct("accept", "toestaan"),
    ...direct("accept", "alles toestaan"),
    ...direct("accept", "accepteren en doorgaan"),
    ...direct("accept", "selectie accepteren"),
    ...direct("accept", "alles toestaan"),
    ...direct("accept", "accepteren en sluiten"),
    ...direct("accept", "gebruik van cookies accepteren"),
    ...direct("accept", "geselecteerde toestaan"),
    equivalent("accept", "functionele cookies accepteren", "category_functional"),
    equivalent("accept", "advertentiecookies accepteren", "category_advertising"),
    weak("accept", "ok", { requiresConsentContext: true }),

    ...direct("reject", "weigeren"),
    ...direct("reject", "alles weigeren"),
    ...direct("reject", "cookies weigeren"),
    ...direct("reject", "alle cookies weigeren"),
    ...direct("reject", "niet accepteren"),
    ...direct("reject", "niet toestaan"),
    equivalent("reject", "doorgaan zonder accepteren"),
    equivalent("reject", "doorgaan zonder toestemming"),
    equivalent("reject", "doorgaan zonder cookies"),
    equivalent("reject", "alleen noodzakelijke cookies", "necessary_only"),
    equivalent("reject", "alleen noodzakelijke", "necessary_only"),
    equivalent("reject", "alleen essentiële cookies", "necessary_only"),
    equivalent("reject", "noodzakelijke cookies gebruiken", "necessary_only"),
    ...direct("reject", "optionele cookies weigeren"),
    ...direct("reject", "alles uitschakelen"),
    ...direct("reject", "extra cookies weigeren"),
    ...direct("reject", "cookies weigeren"),
    equivalent("reject", "doorgaan met alleen noodzakelijke cookies", "necessary_only"),
    equivalent("reject", "functionele cookies weigeren", "category_functional"),
    equivalent("reject", "advertentiecookies weigeren", "category_advertising"),
    ...direct("reject", "cookies ontzeggen"),

    contextual("options", "instellingen", { requiresConsentContext: true }),
    contextual("options", "voorkeuren", { requiresConsentContext: true }),
    contextual("options", "keuzes", { requiresConsentContext: true }),
    ...direct("options", "cookie-instellingen"),
    ...direct("options", "cookie instellingen"),
    ...direct("options", "cookies beheren"),
    ...direct("options", "voorkeuren beheren"),
    ...direct("options", "privacy-instellingen"),
    contextual("options", "zelf instellen", { requiresConsentContext: true }),
    ...direct("options", "mijn keuzes beheren"),
    ...direct("options", "cookie-opties instellen"),
    contextual("options", "meer keuzes", { requiresConsentContext: true }),
    contextual("options", "toestemmingsvoorkeur", { requiresConsentContext: true }),
    contextual("options", "opties bekijken", { requiresConsentContext: true }),
    contextual("options", "mijn keuzes opslaan", { requiresPreferenceContext: true, variant: "save_preferences" }),

    ...direct("privacy_opt_out", "bezwaar maken"),
    ...direct("privacy_opt_out", "bezwaar tegen gerechtvaardigd belang"),
    ...direct("privacy_opt_out", "niet verkopen"),
    ...direct("privacy_opt_out", "niet delen"),
    ...direct("privacy_opt_out", "privacykeuzes"),
  ]),
  ...pl([
    ...direct("accept", "akceptuję"),
    ...direct("accept", "akceptuj"),
    ...direct("accept", "zaakceptuj"),
    ...direct("accept", "akceptuj wszystko"),
    ...direct("accept", "zaakceptuj wszystko"),
    ...direct("accept", "akceptuj wszystkie"),
    ...direct("accept", "akceptuj wszystkie pliki cookie"),
    ...direct("accept", "zgadzam się"),
    ...direct("accept", "zezwól"),
    ...direct("accept", "zezwól na wszystkie"),
    ...direct("accept", "zezwalam"),
    ...direct("accept", "zezwalam na wszystkie"),
    ...direct("accept", "zaakceptuj wybór"),
    ...direct("accept", "wyraź zgodę na wszystko"),
    ...direct("accept", "zaakceptuj i zamknij"),
    ...direct("accept", "zaakceptuj użycie plików cookie"),
    ...direct("accept", "zezwól na wybrane"),
    equivalent("accept", "zaakceptuj funkcjonalne pliki cookie", "category_functional"),
    equivalent("accept", "zaakceptuj reklamowe pliki cookie", "category_advertising"),
    { phrase: "akceptuj niezbędne", intent: "reject", strength: "equivalent", variant: "necessary_only" },
    contextual("accept", "przejdź do serwisu", { requiresConsentContext: true }),
    weak("accept", "ok", { requiresConsentContext: true }),

    ...direct("reject", "odrzuć"),
    ...direct("reject", "odrzuć wszystko"),
    ...direct("reject", "odrzuć wszystkie"),
    ...direct("reject", "odrzuć pliki cookie"),
    ...direct("reject", "odrzuć wszystkie pliki cookie"),
    ...direct("reject", "nie akceptuję"),
    ...direct("reject", "nie zgadzam się"),
    equivalent("reject", "kontynuuj bez akceptacji"),
    equivalent("reject", "kontynuuj bez zgody"),
    equivalent("reject", "kontynuuj bez plików cookie"),
    equivalent("reject", "tylko niezbędne pliki cookie", "necessary_only"),
    equivalent("reject", "tylko wymagane pliki cookie", "necessary_only"),
    equivalent("reject", "tylko konieczne pliki cookie", "necessary_only"),
    equivalent("reject", "zezwól tylko na niezbędne", "necessary_only"),
    equivalent("reject", "używaj tylko niezbędnych plików cookie", "necessary_only"),
    ...direct("reject", "odrzuć opcjonalne pliki cookie"),
    ...direct("reject", "wyłącz wszystkie"),
    ...direct("reject", "odrzuć dodatkowe pliki cookie"),
    ...direct("reject", "odrzuć pliki cookie"),
    equivalent("reject", "kontynuuj tylko z wymaganymi plikami cookie", "necessary_only"),
    equivalent("reject", "odrzuć funkcjonalne pliki cookie", "category_functional"),
    equivalent("reject", "odrzuć reklamowe pliki cookie", "category_advertising"),
    ...direct("reject", "odrzuć pliki cookie"),

    contextual("options", "ustawienia", { requiresConsentContext: true }),
    contextual("options", "ustawienia zaawansowane", { requiresConsentContext: true }),
    contextual("options", "preferencje", { requiresConsentContext: true }),
    contextual("options", "opcje", { requiresConsentContext: true }),
    ...direct("options", "ustawienia cookies"),
    ...direct("options", "ustawienia plików cookie"),
    ...direct("options", "preferencje plików cookie"),
    ...direct("options", "dostosuj zgody"),
    ...direct("options", "dostosuj ustawienia"),
    ...direct("options", "dostosuj preferencje"),
    ...direct("options", "zarządzaj zgodami"),
    ...direct("options", "zarządzaj preferencjami"),
    ...direct("options", "centrum preferencji"),
    contextual("options", "zapisz moje wybory", { requiresPreferenceContext: true, variant: "save_preferences" }),
    ...direct("options", "zarządzaj moimi wyborami"),
    ...direct("options", "ustaw opcje plików cookie"),
    contextual("options", "więcej wyborów", { requiresConsentContext: true }),
    contextual("options", "preferencja zgody", { requiresConsentContext: true }),
    contextual("options", "pokaż opcje", { requiresConsentContext: true }),

    ...direct("privacy_opt_out", "sprzeciw"),
    ...direct("privacy_opt_out", "wnieś sprzeciw"),
    ...direct("privacy_opt_out", "sprzeciw wobec uzasadnionego interesu"),
    ...direct("privacy_opt_out", "nie sprzedawaj"),
    ...direct("privacy_opt_out", "nie udostępniaj"),
    ...direct("privacy_opt_out", "wybory dotyczące prywatności"),
  ]),
  ...PRIVACY_EVIDENCE_LOCALE_REGISTRY
    .flatMap((entry): ConsentControlTerm[] => [
      ...entry.consentControls.accept.map((phrase) => ({
        locale: entry.locale,
        phrase,
        intent: "accept" as const,
        strength: "direct" as const,
      })),
      ...entry.consentControls.reject.map((phrase) => ({
        locale: entry.locale,
        phrase,
        intent: "reject" as const,
        strength: "direct" as const,
      })),
      ...entry.consentControls.options.map((phrase, index) => ({
        locale: entry.locale,
        phrase,
        intent: "options" as const,
        strength: index === 0 ? "direct" as const : "contextual" as const,
        requiresConsentContext: index === 0 ? undefined : true,
      })),
      ...entry.consentControls.necessaryOnly.map((phrase) => ({
        locale: entry.locale,
        phrase,
        intent: "reject" as const,
        strength: "equivalent" as const,
        variant: "necessary_only",
        requiresConsentContext: true,
      })),
      ...(entry.contextualConsentControls?.accept ?? []).map((phrase) => ({
        locale: entry.locale,
        phrase,
        intent: "accept" as const,
        strength: "contextual" as const,
        requiresConsentContext: true,
      })),
      ...(entry.contextualConsentControls?.reject ?? []).map((phrase) => ({
        locale: entry.locale,
        phrase,
        intent: "reject" as const,
        strength: "contextual" as const,
        requiresConsentContext: true,
      })),
      ...(entry.contextualConsentControls?.options ?? []).map((phrase) => ({
        locale: entry.locale,
        phrase,
        intent: "options" as const,
        strength: "contextual" as const,
        requiresConsentContext: true,
      })),
      ...(entry.contextualConsentControls?.necessaryOnly ?? []).map((phrase) => ({
        locale: entry.locale,
        phrase,
        intent: "reject" as const,
        strength: "equivalent" as const,
        variant: "necessary_only",
        requiresConsentContext: true,
      })),
    ]),
  { locale: "fi", phrase: "vain välttämättömät", intent: "reject", strength: "equivalent", variant: "necessary_only" },
  { locale: "fi", phrase: "kiellä kaikki", intent: "reject", strength: "direct", exactLabelOnly: true, requiresConsentContext: true },
  { locale: "fi", phrase: "muokkaa evästeasetuksia", intent: "options", strength: "direct" },
];

export const consentControlTerms = CONSENT_CONTROL_PHRASE_REGISTRY;

// These short editorial/navigation phrases are meaningful only when they are
// the control's complete label. Allowing substring matches turns ordinary copy
// such as "Learn more about the OECD" or "markets continue to be resilient"
// into consent controls when unrelated privacy language exists elsewhere on
// the page.
const CONTEXTUAL_EXACT_LABEL_ONLY_PHRASES = new Set([
  "bearbeiten",
  "continue",
  "decline",
  "details",
  "learn more",
  "inställningar",
  "jag godkänner",
  "manage",
  "object",
  "settings",
  "privacy settings",
  "privacy center",
  "preferences",
]);

export function classifyConsentSurfaceText(input: {
  text?: string | null;
  localeHints?: ConsentControlLocale[];
  classifierProfile?: ConsentControlClassifierProfile;
}): ConsentSurfaceTextClassification {
  const normalizedText = normalizeConsentControlText(input.text);
  if (!normalizedText) {
    return {
      likelyPresent: false,
      recoveryHintObserved: false,
      confidence: 0.2,
      matches: [],
      matchedLocales: [],
      reasonCodes: ["empty_surface_text"],
    };
  }

  const profileLocales = activeLocalesForProfile(input.classifierProfile ?? "production_default");
  const localeHints = new Set(input.localeHints ?? []);
  const localeEligible = (locale: ConsentControlLocale) =>
    profileLocales.has(locale) && (localeHints.size === 0 || localeHints.has(locale));
  const contextMatches = CONSENT_CONTROL_CONTEXT_REGISTRY.flatMap((entry): ConsentSurfaceTextMatch[] => {
    if (!localeEligible(entry.locale)) return [];
    return uniqueStrings([
      ...entry.contextHints,
      ...entry.cookiePolicyLabels,
      ...entry.cookieSettingsLabels,
    ]).flatMap((phrase) =>
      normalizedText.includes(normalizeConsentControlText(phrase))
        ? [{ kind: "context", locale: entry.locale, phrase }]
        : []
    );
  });
  const controlMatches = CONSENT_CONTROL_PHRASE_REGISTRY.flatMap((term): ConsentSurfaceTextMatch[] => {
    if (!localeEligible(term.locale) || term.strength === "weak") return [];
    const phrase = normalizeConsentControlText(term.phrase);
    // Page-level text has no control boundary. Generic contextual labels must
    // be established by the bounded control inventory, not by prose matches.
    if (CONTEXTUAL_EXACT_LABEL_ONLY_PHRASES.has(phrase)) return [];
    return phrase && normalizedText.includes(phrase)
      ? [{ kind: "control", locale: term.locale, phrase: term.phrase, intent: term.intent }]
      : [];
  });
  const matches = uniqueSurfaceTextMatches([...contextMatches, ...controlMatches]).slice(0, 24);
  const contextLocales = new Set(contextMatches.map((match) => match.locale));
  const controlsByLocale = new Map<ConsentControlLocale, Set<Exclude<ConsentControlIntent, "unknown">>>();
  for (const match of controlMatches) {
    if (!match.intent) continue;
    const intents = controlsByLocale.get(match.locale) ?? new Set<Exclude<ConsentControlIntent, "unknown">>();
    intents.add(match.intent);
    controlsByLocale.set(match.locale, intents);
  }
  const pairedLocales = [...contextLocales].filter((locale) => (controlsByLocale.get(locale)?.size ?? 0) > 0);
  const strongLocales = pairedLocales.filter((locale) => (controlsByLocale.get(locale)?.size ?? 0) >= 2);
  const recoveryHintObserved = contextMatches.length > 0;
  const likelyPresent = strongLocales.length > 0;
  const matchedLocales = uniqueStrings(matches.map((match) => match.locale)) as ConsentControlLocale[];

  return {
    likelyPresent,
    recoveryHintObserved,
    confidence: likelyPresent ? 0.82 : recoveryHintObserved ? 0.58 : 0.2,
    matches,
    matchedLocales,
    reasonCodes: likelyPresent
      ? ["canonical_locale_context_matched", "multiple_canonical_control_intents_matched"]
      : recoveryHintObserved
        ? pairedLocales.length > 0
          ? ["canonical_locale_context_matched", "single_canonical_control_intent_matched"]
          : ["canonical_locale_context_matched", "control_intent_not_yet_matched"]
        : ["canonical_consent_surface_text_not_matched"],
  };
}

export function classifyConsentControlLabel(input: ConsentControlLabelClassifierInput): ConsentControlLabelClassification {
  return {
    ...classifyConsentControlLabelInternal(input),
    registryVersion: CONSENT_CONTROL_LABEL_REGISTRY_VERSION,
    ...(input.linkDestination !== undefined ? { linkDestination: input.linkDestination } : {}),
  };
}

/** A semantic veto in any label source must survive preferred-label selection. */
export function hasConsentControlSemanticVeto(classification: ConsentControlLabelClassification): boolean {
  return classification.reasonCodes.some((reason) => [
    "informational_consent_reference", "negated_accept_label", "negated_consent_choice",
    "conflicting_consent_decisions", "visible_accessible_intent_conflict",
    "non_decision_control_role", "notification_permission_control", "unproven_acknowledgment_consent",
    "audience_or_location_selection_control", "preferences_or_refusal_navigation",
  ].includes(reason));
}

function classifyConsentControlLabelInternal(
  input: ConsentControlLabelClassifierInput,
): ConsentControlLabelClassification {
  if (/^(?:tab|tablist|navigation|menuitem)$/i.test(input.linkRole ?? "")) {
    return unknown(["non_decision_control_role"]);
  }
  if (/\b(?:notifications?|push alerts?)\b/i.test(input.scopeText ?? "") &&
      !/\b(?:cookies?|tracking|analytics)\b/i.test(input.scopeText ?? "")) {
    return unknown(["notification_permission_control"]);
  }
  // Bind only the immediate text node, never another link, hidden element or
  // the surrounding paragraph's unrelated decisions. Observation only.
  if (input.usage !== "action" &&
      (input.hasConsentContext === true || hasCanonicalLocaleContext(input.contextText,
        activeLocalesForProfile(input.classifierProfile ?? "production_default"), "consent")) &&
      ![input.ariaLabel, input.title, input.value].some(value => value &&
        normalizeConsentControlText(value) !== normalizeConsentControlText(input.label)) &&
      normalizeConsentControlText(input.label) === "click here" &&
      normalizeConsentControlText(`${input.label} ${input.adjacentText ?? ""}`) === "click here to reject all non-essential cookies") {
    const bound = classifyConsentControlLabelInternal({
      ...input, label: `${input.label} ${input.adjacentText}`, adjacentText: undefined,
    });
    return { ...bound, reasonCodes: [...bound.reasonCodes, "adjacent_text_node_label_binding"] };
  }
  const fields = [
    input.label,
    input.ariaLabel,
    input.title,
    input.value,
  ]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .filter((value, index, values) => values.findIndex((candidate) =>
      normalizeConsentControlText(candidate) === normalizeConsentControlText(value)
    ) === index);
  if (input.usage === "action" && fields.some(label => normalizeConsentControlText(label) === CUSTOMIZE_OR_DENY_ALL)) {
    return unknown(["preferences_or_refusal_navigation"]);
  }
  if (fields.length > 1) {
    const dutchSaleLabels = fields.filter(label => NORMALIZED_DUTCH_SALE_OPT_OUT_LABELS.has(normalizeConsentControlText(label)));
    if (dutchSaleLabels.length > 0 && dutchSaleLabels.length !== fields.length) {
      return unknown(["visible_accessible_intent_conflict"]);
    }
    const classifications = fields.map((label) => classifyConsentControlLabelInternal({
      ...input, label, ariaLabel: undefined, title: undefined, value: undefined,
    }));
    const veto = classifications.find(hasConsentControlSemanticVeto);
    if (veto) return unknown(veto.reasonCodes);
    const intents = new Set(classifications.map((classification) => classification.intent)
      .filter((intent) => intent !== "unknown"));
    if (intents.size > 1) return unknown(["visible_accessible_intent_conflict"]);
    // Preserve a complete visible observation label instead of concatenating an
    // unrelated accessibility description into an unmatchable phrase. Genuine
    // semantic vetoes and opposite decisions above remain authoritative.
    if (input.usage !== "action" && classifications[0]?.intent !== "unknown") {
      return classifications[0]!;
    }
  }
  const labelText = fields.join(" ");
  const normalizedLabel = normalizeConsentControlText(labelText);
  // A visitor-selection dialog can coexist with a CMP. Bare English agreement
  // labels in that dialog describe its audience/location choice, not the
  // sibling CMP's cookies. Keep label-only legacy calls and explicit privacy
  // labels unchanged; a mixed-purpose dialog needs its own consent proposition.
  // This reviewed English exclusion does not claim multilingual purpose coverage.
  if (input.scopeKind === "dialog" && /^(?:accept|i accept|agree|i agree|yes i agree)$/.test(normalizedLabel)) {
    const localScope = (input.scopeText ?? "").normalize("NFKC").replace(/\s+/g, " ").toLowerCase().slice(0, 2_000);
    const selectsVisitor = /\b(?:select|choose|change) (?:your )?(?:location|country|region|language|investor type|audience|role)\b/.test(localScope) ||
      /\btell us a little about you\b/.test(localScope);
    const localConsentProposition = /\b(?:we|this (?:site|website))\b[^.!?]{0,60}\b(?:use|uses|store|stores|access|accesses)\b[^.!?]{0,100}\b(?:cookies?|tracking|analytics|advertising|personal data|data processing)\b/.test(localScope) ||
      /\b(?:consent|agree) to (?:the use of |our |all )?(?:cookies?|tracking|analytics|advertising|personal data|data processing)\b/.test(localScope);
    if (selectsVisitor && !localConsentProposition) {
      return unknown(["audience_or_location_selection_control"]);
    }
  }
  const normalizedContext = normalizeConsentControlText(input.contextText ?? "");
  const reasonCodes: string[] = [];
  const classifierProfile = input.classifierProfile ?? "production_default";
  const contextHintPattern = MULTILINGUAL_CONTEXT_HINT_PATTERN;
  const preferenceContextPattern = MULTILINGUAL_PREFERENCE_CONTEXT_PATTERN;
  const activeLocales = activeLocalesForProfile(classifierProfile);
  const hasConsentContext = input.hasConsentContext === true ||
    contextHintPattern.test(input.contextText ?? "") ||
    hasCanonicalLocaleContext(input.contextText, activeLocales, "consent");
  const hasPreferenceContext = input.hasPreferenceContext === true ||
    hasConsentContext && (
      preferenceContextPattern.test(input.contextText ?? "") ||
      hasCanonicalLocaleContext(input.contextText, activeLocales, "preference")
    );
  const hasContinueConsentContext = CONTINUE_AS_ACCEPT_CONTEXT_PATTERN.test(input.contextText ?? "");

  if (!normalizedLabel) {
    return unknown(["empty_label"]);
  }
  if (normalizedLabel.length > 220) {
    return unknown(["label_too_long"]);
  }
  if (NON_ACTIONABLE_REFERENCE_PATTERN.test(normalizedLabel)) {
    return unknown(["non_actionable_reference_label"]);
  }
  // An exact named-CMP notice control may acknowledge Terms and an updated
  // policy. That wording supplies no cookie-consent action or registration.
  const noticeContext=input.scopeKind==="dialog" && input.scopeText?.trim()?normalizeConsentControlText(input.scopeText):normalizedContext;
  if(input.usage!=="action" && input.observationRecipe==="onetrust.notice_continue.v1" && normalizedLabel==="continue" &&
    /\bby continuing,? you agree to our terms\b/.test(noticeContext) &&
    /\backnowledge that our (?:updated )?privacy policy applies\b/.test(noticeContext) &&
    !/\b(?:consent|agree) to (?:the use of |these |all |our )?(?:cookies|tracking)\b/.test(noticeContext)) {
    return {...unknown(["notice_acknowledgment_only","observation_only_label"]),semanticRole:"ambiguous_acknowledgment",contextSatisfied:hasConsentContext};
  }
  if (/^(?:close|close modal|dismiss|×|x)$/i.test(normalizedLabel)) {
    return {
      intent: "unknown",
      semanticRole: "dismiss",
      confidence: 0.84,
      matchedTerm: normalizedLabel,
      matchStrength: "direct",
      reasonCodes: ["matched_dismiss", "match_strength_direct"],
      contextSatisfied: hasConsentContext,
    };
  }
  // Informational wording is not proof of a preference mechanism, even inside a CMP.
  // Keep the candidate available for bounded geometry/coverage review.
  if (normalizedLabel === "learn more") {
    return unknown(["ambiguous_information_control"]);
  }
  const paragraphBoundUtiqRefusal = isParagraphBoundUtiqConsentRefusal(input, normalizedLabel);
  if (paragraphBoundUtiqRefusal || isUtiqScopedRejectLabel(normalizedLabel) ||
      (/^(?:jetzt )?ablehnen$/.test(normalizedLabel) && input.scopeKind === "paragraph" && /\butiq\b/i.test(input.scopeText ?? ""))) {
    return {
      intent: "privacy_opt_out",
      semanticRole: "unknown",
      confidence: 0.86,
      matchedTerm: "utiq reject",
      matchedLocale: "de",
      matchStrength: "equivalent",
      variant: "vendor_specific_opt_out",
      reasonCodes: [
        ...(paragraphBoundUtiqRefusal ? ["observation_only_label", "label_bound_vendor_refusal"] : []),
        "vendor_specific_privacy_opt_out",
        "matched_privacy_opt_out",
        "match_strength_equivalent",
        "context_satisfied",
      ],
      contextSatisfied: true,
    };
  }
  if (PRIVACY_OPT_OUT_HINT_PATTERN.test(`${labelText} ${input.contextText ?? ""}`)) {
    reasonCodes.push("privacy_opt_out_context");
  }

  // A question or explanatory link is not a choice, in any supported locale.
  // Evaluate punctuation before normalization strips it.
  const localeHints = new Set(input.localeHints ?? []);
  const semanticLocales = PRIVACY_EVIDENCE_LOCALE_REGISTRY.filter((entry) =>
    activeLocales.has(entry.locale) && (localeHints.size === 0 || localeHints.has(entry.locale)));
  if (/^(?:learn (?:how|why|about)|how to|why (?:we|you))\b/i.test(labelText) ||
    /[?？؟]/u.test(labelText) || semanticLocales.some((entry) =>
    entry.consentLabelGuards?.informationalPrefixes.some((prefix) =>
      semanticPrefix(normalizedLabel, normalizeConsentControlText(prefix), entry.locale)))) {
    return unknown(["informational_consent_reference"]);
  }
  // An instruction negating a necessary-only choice is not a refusal choice.
  if (/^(?:i )?do not accept (?:only (?:essential|necessary|required)|(?:essential|necessary|required) only)(?: cookies)?$/i.test(normalizedLabel)) {
    return unknown(["negated_consent_choice"]);
  }
  // The retained AdOpt dialog supplies the object of this short imperative.
  if (input.usage !== "action" && normalizedLabel === "não venda" && hasConsentContext &&
      input.scopeKind === "dialog" && input.scopeText?.trim() &&
      noticeContext.includes("controle sua privacidade") &&
      noticeContext.includes("desenvolvido por adopt") &&
      noticeContext.includes("usamos cookies para compartilhar dados de análise publicidade dados de usuários e personalização de anúncios com o google")) {
    return {
      intent: "privacy_opt_out",
      semanticRole: "unknown",
      confidence: 0.9,
      matchedTerm: "não venda",
      matchedLocale: "pt",
      matchStrength: "direct",
      reasonCodes: ["matched_privacy_opt_out", "observation_only_label", "adopt_sale_control_context", "match_strength_direct", "context_satisfied"],
      contextSatisfied: true,
    };
  }
  if (input.usage === "action" && CONSENT_CONTROL_PHRASE_REGISTRY.some(term =>
      term.observationOnly && term.variant === "necessary_only" && term.exactLabelOnly &&
      normalizeConsentControlText(term.phrase) === normalizedLabel)) {
    return unknown(["observation_only_necessary_choice"]);
  }
  const terms = CONSENT_CONTROL_PHRASE_REGISTRY.filter((term) =>
    activeLocales.has(term.locale) &&
    !(input.usage === "action" && term.observationOnly === true) &&
    (!term.requiredObservationRecipe || term.requiredObservationRecipe === input.observationRecipe) &&
    (term.phrase !== NO_REJECT_COOKIES_LABEL || labelText.toLowerCase() === NO_REJECT_COOKIES_LABEL) &&
    (!term.requiresLabelBoundNecessaryOnlyContext || hasLabelBoundNecessaryOnlyContext(input)) &&
    (!term.requiresLabelBoundPrice || hasLabelBoundPrice(input, term.phrase)) &&
    (localeHints.size === 0 || localeHints.has(term.locale))
  );
  const matches = terms
    .map((term) => ({ term, score: termScore(term, normalizedLabel, hasConsentContext, hasPreferenceContext, hasContinueConsentContext) }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) =>
      right.score - left.score ||
      strengthRank(right.term.strength) - strengthRank(left.term.strength) ||
      right.term.phrase.length - left.term.phrase.length
    );
  let match = matches[0];
  // A typed necessary-only equivalent qualifies the decision even when an
  // embedded generic Accept verb would otherwise win on match strength.
  const necessaryOnly = matches.find(({ term }) => term.variant === "necessary_only");
  if (necessaryOnly && match?.term.intent === "reject" && match.term.variant !== "necessary_only") {
    const choice = normalizeConsentControlText(match.term.phrase);
    const necessary = normalizeConsentControlText(necessaryOnly.term.phrase);
    const choiceStart = normalizedLabel.indexOf(choice), necessaryStart = normalizedLabel.indexOf(necessary);
    // "Do not accept only necessary cookies" negates the necessary-only choice;
    // a partial overlap must not borrow the registered "do not accept" refusal.
    if (choiceStart < necessaryStart + necessary.length && necessaryStart < choiceStart + choice.length &&
      !choice.includes(necessary) && !necessary.includes(choice)) return unknown(["conflicting_consent_decisions"]);
  }
  if (necessaryOnly && match?.term.intent === "accept") {
    if (!normalizeConsentControlText(necessaryOnly.term.phrase).includes(
      normalizeConsentControlText(match.term.phrase),
    )) {
      return unknown(["conflicting_consent_decisions"]);
    }
    match = necessaryOnly;
  }
  if (match && ["accept", "reject"].includes(match.term.intent)) {
    const phrase = normalizeConsentControlText(match.term.phrase);
    let outsideMatchedPhrase = normalizedLabel.replace(phrase, " ".repeat(phrase.length));
    // The winning registered phrase may contain the opposite verb (for example
    // "do not accept cookies"). Only independent decisions outside it conflict.
    if (terms.some((term) => term.intent === (match.term.intent === "accept" ? "reject" : "accept") &&
      term.strength !== "weak" &&
      contextRequirementSatisfied(term, hasConsentContext, hasPreferenceContext, hasContinueConsentContext) &&
      semanticToken(outsideMatchedPhrase, normalizeConsentControlText(term.phrase), term.locale))) {
      return unknown(["conflicting_consent_decisions"]);
    }
    // Negation inside a registered category description qualifies the cookies,
    // not the decision. Mask only those exact, bounded spans; other negatives
    // still veto the choice. Use original offsets even if a choice overlaps it.
    for (const entry of semanticLocales) {
      for (const category of entry.consentLabelGuards?.categoryPhrases ?? []) {
        outsideMatchedPhrase = maskSemanticPhrase(normalizedLabel, outsideMatchedPhrase,
          normalizeConsentControlText(category), entry.locale);
      }
    }
    if (semanticLocales.some((entry) =>
      entry.consentLabelGuards?.negationTokens.some((token) =>
        semanticToken(outsideMatchedPhrase, normalizeConsentControlText(token), entry.locale)))) {
      return unknown([match.term.intent === "accept" ? "negated_accept_label" : "negated_consent_choice"]);
    }
  }

  if (!match) {
    return unknown(reasonCodes.length > 0 ? reasonCodes : ["no_term_match"]);
  }

  // An acknowledgment is Accept only when local wording explicitly ties that
  // click to consent. CMP selector names and implied continued use are insufficient.
  if (match.term.intent === "accept" && match.term.strength === "weak" &&
      /^(?:ok|okay|got it)$/.test(normalizedLabel) &&
      !hasExplicitAcknowledgmentConsent(input.contextText ?? "", normalizedLabel)) {
    return { ...unknown(["unproven_acknowledgment_consent"]), semanticRole: "ambiguous_acknowledgment" };
  }
  const contextSatisfied = contextRequirementSatisfied(match.term, hasConsentContext, hasPreferenceContext, hasContinueConsentContext);
  const cookiePreferencesLink = input.usage !== "action" &&
    input.linkDestination === "same_origin_cookie_preferences" &&
    match.term.intent === "options" && match.term.variant !== "save_preferences" &&
    hasConsentContext && contextSatisfied;
  if (
    match.term.intent === "options" &&
    input.linkDestination !== undefined &&
    input.linkDestination !== "same_document" &&
    !cookiePreferencesLink &&
    !(input.usage !== "action" && input.linkDestination === "unverified" &&
      input.linkRole === "button" && hasConsentContext && match.term.strength === "direct")
  ) {
    return unknown(["unverified_preferences_navigation"]);
  }
  const confidence = confidenceFor(match.term, contextSatisfied);
  return {
    intent: match.term.intent,
    semanticRole: semanticRoleForTerm(match.term),
    confidence,
    matchedTerm: match.term.phrase,
    matchedLocale: match.term.locale,
    matchStrength: match.term.strength,
    variant: match.term.variant,
    reasonCodes: uniqueStrings([
      ...reasonCodes,
      `matched_${match.term.intent}`,
      ...(cookiePreferencesLink ? ["same_origin_cookie_preferences_navigation"] : []),
      ...(match.term.observationOnly ? ["observation_only_label"] : []),
      `match_strength_${match.term.strength}`,
      match.term.variant ? `variant_${match.term.variant}` : null,
      match.term.requiresConsentContext ? "requires_consent_context" : null,
      match.term.requiresLabelBoundPrice ? "requires_label_bound_price" : null,
      match.term.requiresPreferenceContext ? "requires_preference_context" : null,
      match.term.requiresContinueConsentContext ? "requires_continue_consent_context" : null,
      contextSatisfied ? "context_satisfied" : "context_not_satisfied",
    ]),
    contextSatisfied,
  };
}

function hasLabelBoundPrice(input: ConsentControlLabelClassifierInput, phrase: string): boolean {
  const prefix = normalizeConsentControlText(phrase) + " ";
  // Inspect each original label source independently: joined fields or dialog
  // prices cannot turn a free refusal into a transactional choice.
  return [input.label, input.ariaLabel, input.title, input.value].some(value => {
    const label = normalizeConsentControlText(value);
    if (!label.startsWith(prefix)) return false;
    const price = /^(?:(\d+(?:\s+\d+)?)\s*(?:€|euros?)|(?:€|euros?)\s*(\d+(?:\s+\d+)?))(?=\s|\/|$)/u
      .exec(label.slice(prefix.length));
    return Boolean(price && Number((price[1] ?? price[2])!.replace(/\s/g, "")) > 0);
  });
}

function hasLabelBoundNecessaryOnlyContext(input: ConsentControlLabelClassifierInput): boolean {
  // Require an explicit instruction naming this exact choice and its effect,
  // rather than borrowing a general statement about necessary cookies.
  const context = input.contextText ?? "";
  switch (normalizeConsentControlText(input.label ?? "")) {
    case "limit cookies":
      return /\bclick\s+[‘'"“]?limit cookies[’'"”]?\s+to\s+enable\s+only\s+necessary\s+cookies\b/i.test(context);
    case "strictly necessary":
      return /\bby clicking\s+[‘'"“]strictly necessary[’'"”]\s+you only agree to the storing of strictly necessary cookies\b/i.test(context);
    case "essential cookies":
      return /\brefuse them by clicking\s+[‘'"“]essential cookies[’'"”]/i.test(context);
    default:
      return false;
  }
}

function semanticRoleForTerm(term: ConsentControlTerm): ConsentControlSemanticRole {
  if (term.intent === "reject") {
    return term.variant === "necessary_only" ? "necessary_only" : "reject";
  }
  if (term.intent === "options") {
    return "preferences";
  }
  if (term.intent === "accept") {
    return term.strength === "weak" || term.variant === "continue_as_accept"
      ? "ambiguous_acknowledgment"
      : "explicit_accept";
  }
  return "unknown";
}

export function normalizeConsentControlText(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFKC")
    .replace(/[‘’´`]/g, "'")
    .replace(/[“”]/g, "\"")
    .replace(/[\u00a0\t\r\n]+/g, " ")
    .replace(/\s*[-–—]\s*/g, "-")
    .replace(/[.,;:!?()[\]{}]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\u0307/g, "");
}

export function isProductionCreditworthySupplementalConsentControlClassification(
  labelValue: string | null | undefined,
  classification: ConsentControlLabelClassification,
): boolean {
  if (classification.intent === "unknown") return false;
  const normalizedLabel = normalizeConsentControlText(labelValue);
  const strongMatch = classification.matchStrength === "direct" || classification.matchStrength === "equivalent";

  if (
    classification.matchedLocale === "pt" &&
    (classification.intent === "accept" ||
      classification.intent === "reject" ||
      classification.intent === "options") &&
    classification.matchStrength === "contextual" &&
    classification.contextSatisfied &&
    ((classification.intent === "accept" && normalizedLabel === "aceitar") ||
      (classification.intent === "reject" && normalizedLabel === "rejeitar") ||
      (classification.intent === "options" && normalizedLabel === "preferências"))
  ) {
    return true;
  }

  if (
    classification.matchedLocale &&
    classification.matchedLocale !== "nl" &&
    classification.matchedLocale !== "pl" &&
    !new Set<ConsentControlLocale>(["en", "de", "fr", "es", "it"]).has(classification.matchedLocale)
  ) {
    return strongMatch && (
      classification.variant !== "necessary_only" || classification.contextSatisfied
    );
  }

  if (classification.matchedLocale === "nl") {
    if (classification.intent === "accept") return strongMatch && /\b(?:alles accepteren|alle cookies accepteren|alle cookies aanvaarden|accepteren|akkoord|ik ga akkoord|toestaan|alles toestaan)\b/i.test(normalizedLabel);
    if (classification.intent === "options") return /(?:cookie-instellingen|cookie instellingen|privacy-instellingen|cookies beheren|voorkeuren beheren)/i.test(normalizedLabel) || (classification.contextSatisfied && normalizedLabel === "zelf instellen") || (strongMatch && /(?:voorkeuren|instellingen|keuzes)/i.test(normalizedLabel));
    if (classification.intent === "reject") return strongMatch && /(?:weigeren|niet accepteren|niet toestaan|zonder (?:accepteren|toestemming|cookies)|alleen (?:noodzakelijke|essenti[eë]le))/i.test(normalizedLabel);
    return false;
  }
  if (classification.matchedLocale !== "pl") return false;
  if (classification.intent === "accept") return strongMatch && /\b(?:akceptuj(?:e|ę)?|zaakceptuj|zgadzam się|zezw[oó]l|zezwalam)\b/i.test(normalizedLabel) && !/\bprzejd[zź]\b/i.test(normalizedLabel);
  if (classification.intent === "options") return /(?:centrum preferencji|ustawienia zaawansowane|preferencje plik|ustawienia (?:plik|cookies)|zarządzaj (?:zgodami|preferencjami)|dostosuj (?:zgody|ustawienia|preferencje))/i.test(normalizedLabel) || (classification.matchStrength === "contextual" && classification.contextSatisfied && classification.matchedTerm === "ustawienia" && normalizedLabel === "ustawienia") || (strongMatch && /(?:preferenc|ustawieni|wybor|zgod)/i.test(normalizedLabel));
  if (classification.intent === "reject") return strongMatch && /(?:odrzu|nie akceptuj|nie zgadzam|tylko (?:niezb[eę]dne|wymagane|konieczne))/i.test(normalizedLabel);
  return false;
}

function direct(intent: Exclude<ConsentControlIntent, "unknown">, phrase: string): TermInput[] {
  return [{ intent, phrase, strength: "direct" }];
}

function equivalent(intent: Exclude<ConsentControlIntent, "unknown">, phrase: string, variant?: string): TermInput {
  return { intent, phrase, strength: "equivalent", variant };
}

function contextual(
  intent: Exclude<ConsentControlIntent, "unknown">,
  phrase: string,
  options: Pick<ConsentControlTerm, "requiresConsentContext" | "requiresPreferenceContext" | "requiresContinueConsentContext" | "variant"> = {},
): TermInput {
  return { intent, phrase, strength: "contextual", ...options };
}

function weak(
  intent: Exclude<ConsentControlIntent, "unknown">,
  phrase: string,
  options: Pick<ConsentControlTerm, "requiresConsentContext" | "requiresPreferenceContext"> = {},
): TermInput {
  return { intent, phrase, strength: "weak", ...options };
}

function isUtiqScopedRejectLabel(normalizedLabel: string) {
  if (!UTIQ_SCOPED_REJECT_PATTERN.test(normalizedLabel)) {
    return false;
  }
  return !/\b(?:alle|all|cookies?|tracking|nicht erforderliche|optionale|optional|notwendige|necessary|essential)\b/i.test(normalizedLabel);
}

/** Recognize this longer observation label only when its own paragraph binds the purpose. */
function isParagraphBoundUtiqConsentRefusal(input: ConsentControlLabelClassifierInput, normalizedLabel: string) {
  if (input.usage === "action" || input.scopeKind !== "paragraph" || normalizedLabel !== "einwilligung jetzt ablehnen") {
    return false;
  }
  const scope = normalizeConsentControlText(input.scopeText).replace(/["„]/g, "");
  // Broad or negated consent wording is not a vendor-only refusal. A vendor
  // mentioned in a dialog or sibling paragraph cannot supply this binding.
  if (/\b(?:alle|all|sämtliche|gesamte|cookies?|tracking|nicht|keine?|ohne)\b/i.test(scope)) return false;
  if (!scope.includes(normalizedLabel)) return false;
  return /\beinwilligung für utiq können sie mit einwilligung jetzt ablehnen widerrufen\b/.test(scope) ||
    /\beinwilligung jetzt ablehnen oder später über utiq verwalten\b/.test(scope);
}

function termScore(
  term: ConsentControlTerm,
  normalizedLabel: string,
  hasConsentContext: boolean,
  hasPreferenceContext: boolean,
  hasContinueConsentContext: boolean,
) {
  const phrase = normalizeConsentControlText(term.phrase);
  if (!phrase) {
    return 0;
  }
  const exact = normalizedLabel === phrase;
  if (!exact && (term.observationOnly === true || term.exactLabelOnly === true || CONTEXTUAL_EXACT_LABEL_ONLY_PHRASES.has(phrase))) {
    return 0;
  }
  const phraseMatch = !exact && phrase.length >= 8 && paddedIncludes(normalizedLabel, phrase);
  if (term.strength === "weak" && !exact) {
    return 0;
  }
  if (!exact && !phraseMatch) {
    return 0;
  }
  const contextSatisfied = contextRequirementSatisfied(term, hasConsentContext, hasPreferenceContext, hasContinueConsentContext);
  if (!contextSatisfied && (
    term.intent === "options" ||
    term.strength === "contextual" ||
    term.strength !== "weak" && (
      term.requiresConsentContext === true ||
      term.requiresPreferenceContext === true ||
      term.requiresContinueConsentContext === true
    )
  )) {
    return 0;
  }
  return (exact ? 1000 : 500) +
    phrase.length +
    strengthRank(term.strength) * 100 +
    (term.variant === "reject_with_subscription" || term.variant === "reject_with_payment" ? 200 : 0) +
    (contextSatisfied ? 50 : 0);
}

// Scripts without word separators need literal matching. Other locales use
// Unicode letter/number boundaries, not ASCII \b (which misses many languages).
function semanticToken(label: string, token: string, locale: ConsentControlLocale) {
  if (["ja", "zh", "th", "ko"].includes(locale)) return label.includes(token);
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "u").test(label);
}

function maskSemanticPhrase(original: string, masked: string, phrase: string, locale: ConsentControlLocale) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = ["ja", "zh", "th", "ko"].includes(locale)
    ? new RegExp(escaped, "gu")
    : new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "gu");
  for (const match of original.matchAll(pattern)) {
    const index = match.index!;
    masked = masked.slice(0, index) + " ".repeat(match[0].length) + masked.slice(index + match[0].length);
  }
  return masked;
}

function semanticPrefix(label: string, prefix: string, locale: ConsentControlLocale) {
  return label.startsWith(prefix) && (label === prefix ||
    ["ja", "zh", "th", "ko"].includes(locale) ||
    !/[\p{L}\p{N}]/u.test(label.charAt(prefix.length)));
}

function paddedIncludes(normalizedLabel: string, phrase: string) {
  return ` ${normalizedLabel} `.includes(` ${phrase} `);
}

function contextRequirementSatisfied(
  term: ConsentControlTerm,
  hasConsentContext: boolean,
  hasPreferenceContext: boolean,
  hasContinueConsentContext: boolean,
) {
  return (term.requiresConsentContext !== true || hasConsentContext) &&
    (term.requiresPreferenceContext !== true || hasPreferenceContext) &&
    (term.requiresContinueConsentContext !== true || hasContinueConsentContext);
}

function confidenceFor(term: ConsentControlTerm, contextSatisfied: boolean) {
  const base =
    term.strength === "direct" ? 0.91 :
      term.strength === "equivalent" ? 0.9 :
        term.strength === "contextual" ? 0.78 :
          0.52;
  return Math.max(0.2, Math.min(0.95, contextSatisfied ? base : Math.min(base, 0.42)));
}

function strengthRank(strength: ConsentControlMatchStrength) {
  switch (strength) {
    case "direct":
      return 4;
    case "equivalent":
      return 3;
    case "contextual":
      return 2;
    case "weak":
      return 1;
  }
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

function uniqueSurfaceTextMatches(matches: ConsentSurfaceTextMatch[]) {
  const seen = new Set<string>();
  return matches.filter((match) => {
    const key = [
      match.kind,
      match.locale,
      match.intent ?? "context",
      normalizeConsentControlText(match.phrase),
    ].join(":");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function activeLocalesForProfile(profile: ConsentControlClassifierProfile) {
  if (profile === "multilingual_v1") {
    return new Set<ConsentControlLocale>([...SUPPORTED_PRIVACY_EVIDENCE_LOCALES, "mk"]);
  }
  return PRODUCTION_DEFAULT_CONSENT_CONTROL_LOCALES;
}

function hasCanonicalLocaleContext(
  contextText: string | null | undefined,
  activeLocales: Set<ConsentControlLocale>,
  kind: "consent" | "preference",
): boolean {
  const normalizedContext = normalizeConsentControlText(contextText);
  if (!normalizedContext) return false;
  return CONSENT_CONTROL_CONTEXT_REGISTRY.some((entry) => {
    if (!activeLocales.has(entry.locale)) return false;
    const hints = kind === "preference"
      ? entry.cookieSettingsLabels
      : entry.contextHints;
    return hints.some((hint) => {
      const normalizedHint = normalizeConsentControlText(hint);
      return normalizedHint.length >= 3 && normalizedContext.includes(normalizedHint);
    });
  });
}

function unknown(reasonCodes: string[]): ConsentControlLabelClassification {
  return {
    intent: "unknown",
    semanticRole: "unknown",
    confidence: 0.2,
    reasonCodes: uniqueStrings(reasonCodes),
    contextSatisfied: false,
  };
}

function hasExplicitAcknowledgmentConsent(context: string, label: string): boolean {
  const text = normalizeConsentControlText(context).replace(/["„”]/g, " ").replace(/\s+/g, " ");
  const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Bounded affirmative wording; do not borrow a separate Reject sentence.
  return new RegExp(`by (?:clicking|selecting|pressing) ${escapedLabel} (?:you )?(?:agree|consent|accept|allow)\\b`, "i").test(text) ||
    new RegExp(`zustimmung klick auf ${escapedLabel}\\b`, "i").test(text) ||
    new RegExp(`(?:mit|durch) (?:einen )?klick auf ${escapedLabel} (?:stimmen sie|willigen sie|akzeptieren sie)\\b`, "i").test(text);
}
