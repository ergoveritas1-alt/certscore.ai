import {
  AUTOMATED_DECISION_PRACTICES_PATTERN,
  EXPLICIT_PROFILING_PRACTICE_PATTERN,
  RESIDENCE_RELATIVE_TRANSFER_PATTERN,
  NAMED_DATA_SERVICE_PURPOSE_PATTERN,
  STRUCTURED_DATA_PURPOSE_PATTERN,
  PROVIDED_ACCOUNT_INFORMATION_RETENTION_PATTERN,
  COMPETITION_ENTRANT_RETENTION_PATTERN,
  PERSONAL_CATEGORY_PURPOSE_RETENTION_PATTERN,
  COMPETITION_PRIZE_RECIPIENT_PATTERN,
  POLISH_CONTROLLER_POSTAL_STATEMENT_PATTERN,
  POLISH_CONSENT_PROCESSING_PERIOD_PATTERN,
  PORTUGUESE_PURPOSE_STORAGE_PERIOD_PATTERN,
  POLISH_CORRESPONDENCE_PURPOSE_PATTERN,
  POLISH_CORRESPONDENCE_BASIS_PATTERN,
  DUTCH_PRIVACY_POSTAL_CONTACT_PATTERN,
  POLISH_CONTROLLER_ENQUIRY_CONTACT_PATTERN,
  findBehavioralProfilingDisclosure,
  findGermanTransferDisclosure,
  classifyGdprTransparencyTopics,
  hasIncidentalGermanDisclosureTerms,
  hasOnlyOtherDutchControllerReferences,
  hasUnsupportedGermanBasisEvidence,
  hasOnlyPurposeIntroductionOrAssurance,
  hasOnlyAffiliateActorContext,
  findConcreteEnglishPurposeStatement,
  findBoundedUsageOrRecruitmentPurpose,
  findBoundedRetentionCriterion,
  hasOnlyPolishPurposeHeading,
  hasOnlyPortugueseDpoDefinition,
  hasUnsupportedGenericPrivacyContact,
  normalizeGdprTransparencyText,
} from "./gdpr-transparency-topic-classifier";
import { PRIVACY_EVIDENCE_LOCALE_REGISTRY } from "./privacy-evidence-locale-registry";

export const ARTICLE13_DISCLOSURE_TYPES = [
  "controller_contact",
  "processing_purposes",
  "legal_basis",
  "recipients_or_vendor_categories",
  "data_retention",
  "data_subject_rights",
  "international_transfers",
  "dpo_contact",
  "supervisory_authority",
  "automated_decision_making_or_profiling",
] as const;

export type Article13DisclosureType = (typeof ARTICLE13_DISCLOSURE_TYPES)[number];

export const ARTICLE13_DISCLOSURE_REJECT_REASONS = [
  "page_chrome_or_navigation",
  "table_of_contents_only",
  "insufficient_row_specific_terms",
  "generic_storage_not_retention",
  "code_or_non_policy_excerpt",
  "low_confidence_or_ambiguous",
] as const;

export type Article13DisclosureRejectReason = (typeof ARTICLE13_DISCLOSURE_REJECT_REASONS)[number];

export type Article13DisclosureRejectionMode =
  | "scan_core"
  | "retained_report"
  | "multilingual_classifier";

export type Article13DisclosureRejectReasonOptions = {
  mode?: Article13DisclosureRejectionMode;
};

export const ARTICLE13_DISCLOSURE_ELIGIBILITY_POLICY_VERSION = "article13_disclosure_eligibility.v13" as const;

/** A list of information the law requires is not the information itself.
 * This is a negative semantic guard, never a new source of positive credit. */
export function hasNonSubstantiveDisclosureContext(value: string, topic: string | undefined): boolean {
  if (!["data_retention", "recipients_or_vendor_categories", "dpo_contact"].includes(topic ?? "")) return false;
  const text = normalizeArticle13Whitespace(value);
  const plain = text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  if (topic === "recipients_or_vendor_categories") {
    if (hasSubstantiveRecipientsEvidence(text)) return false;
    // Notifying existing recipients about rectification/deletion describes a
    // rights procedure, without identifying a recipient or recipient category.
    if (/(?:informera|informer|notifier).{0,90}destinataires.{0,180}(?:effacement|rectification|limitation de traitement)/u.test(plain)) return true;
    if (/(?:partageons|transmettons|communiquons|tovabbitjuk|megosztjuk|weitergegeben).{0,160}(?:prestataires|hebergeurs|szolgaltato|adatfeldolgozo|dienstleister)/u.test(plain)) return false;
  }
  if (topic === "data_retention" && (hasSubstantiveRetentionEvidence(text) ||
      /\b\d{1,4}\s*(?:days?|weeks?|months?|years?|jours?|mois|ans?|tage?|monate?|jahre?|nap(?:ig)?|honap(?:ig)?|ev(?:ig)?)(?=$|[^\p{L}])/u.test(plain))) return false;
  if (topic === "dpo_contact" && /[\p{L}\d._%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}|\b(?:tel|phone|telefon)\s*[:+]\s*\d/iu.test(text)) return false;
  const list = /[•●▪]/u.test(text) || text.includes(";");
  const dutyPreamble = /(?:following|additional) information|(?:provide|shall provide|must provide).{0,60}information|folgenden informationen|informations? (?:suivantes|complementaires)|következő(?: kiegészítő)? információkat/iu.test(text) ||
    /kovetkezo(?: kiegeszito)? informaciokat/u.test(plain);
  const unfilledRecipientItem = topic === "recipients_or_vendor_categories" &&
    /(?:cimzettjei|cimzettek kategoriai).{0,35}ha van ilyen|(?:recipients|categories of recipients).{0,35}if any/u.test(plain);
  return list && (dutyPreamble || unfilledRecipientItem);
}

export function isArticle13DisclosureEvidenceUsable(
  value: string,
  disclosureType: Article13DisclosureType,
  options: Article13DisclosureRejectReasonOptions = {},
) {
  return article13DisclosureRejectReason(value, disclosureType, options) === null;
}

/** A rights witness stands on its own; a complaint is a separate topic. */
export function isDataSubjectRightsDisclosureEvidenceUsable(value: string) {
  return isArticle13DisclosureEvidenceUsable(value, "data_subject_rights", { mode: "retained_report" }) ||
    (classifyGdprTransparencyTopics({ text: value }).matches.some(match =>
      match.topic === "data_subject_rights" && ["direct", "equivalent"].includes(match.matchStrength)
    ) && isArticle13DisclosureEvidenceUsable(value, "data_subject_rights", { mode: "multilingual_classifier" }));
}

/** Data named in the same retained witness, including structural table cells. */
export function hasProcessingPurposeDataContext(value: string) {
  if (findBoundedUsageOrRecruitmentPurpose(value)) return true;
  if (POLISH_CORRESPONDENCE_PURPOSE_PATTERN.test(normalizeArticle13Whitespace(value))) return true;
  return /\b(?:personal data|personal information|your data|your information|this information|account data|information we collect|data we collect|cookies|processing of data|data will be processed|contact information|financial information|digital information|contact details|email address|device data|application data|application documents|your details|the data|payment information|donation information|technical data|contact data|usage data|name|account information|billing information)\b|\bdata categories\s*:\s*\S/i.test(value);
}

/** Passive noun lists still disclose a purpose when the same bounded witness
 * binds the list to named data. Do not borrow an antecedent across unrelated
 * sentences, accept a question, or turn a generic purpose heading into evidence. */
function hasBoundPassiveNominalPurposes(text: string) {
  const sentences = text.split(/(?<=[.!?])\s+/u);
  const namedDataStatement = /^(?:we|the controller|the company)\s+(?:may\s+)?(?:process|collect)\s+(?:limited\s+)?(?:personal|technical|account|usage) data\b[^!?]{0,360}[.]?$/i;
  const nominalPurpose = /^(?:ad(?:vertising)? delivery(?: and optimi[sz]ation)?|fraud prevention|analytics|system security|website delivery|customer support|payment processing|order fulfil(?:l)?ment)\b/i;
  return sentences.some((sentence, index) => {
    if (sentence.endsWith("?")) return false;
    const match = /\b((?:personal|technical|account|usage) data|personal information|this data)\s+(?:is|are)\s+(?:used|processed)\s+(?:solely\s+|only\s+)?for\s*:?\s*([^.!?]{1,350}?)(?=\s+(?:We|The controller|The company)\b|[.]|$)/i.exec(sentence);
    if (!match || !nominalPurpose.test(match[2]!) || /\b(?:not|never|no longer)\b/i.test(match[2]!)) return false;
    const prefix = sentence.slice(0, match.index).trim();
    if (match[1]!.toLowerCase() !== "this data") return prefix.length === 0;
    const context = prefix || sentences[index - 1] || "";
    return namedDataStatement.test(context);
  });
}

export function hasSubstantiveProcessingPurposesEvidence(value: string) {
  if (hasOnlyPurposeIntroductionOrAssurance(value)) return false;
  const text = normalizeArticle13Whitespace(value);
  if (POLISH_CORRESPONDENCE_PURPOSE_PATTERN.test(text) || hasBoundPassiveNominalPurposes(text)) return true;
  // A role/rights clause can mention handling data without saying what it is
  // used for. Require named data context in this same bounded witness.
  if (!hasProcessingPurposeDataContext(text)) return false;
  if (findConcreteEnglishPurposeStatement(text) || findBoundedUsageOrRecruitmentPurpose(text)) return true;
  const purposeOutcomePattern =
    /\b(?:provide|deliver|operate|maintain|improve|develop|personalize|communicate|respond|answer|process(?:ing)?(?=\s+(?:(?:your|the|an?)\s+)?(?:enquir\w*|inquir\w*|applications?|payments?|orders?|transactions?|requests?)\b)|fulfil|fulfill|protect|secure|prevent|detect|measure|analy[sz]e|understand|verify|validate|diagnose|comply|send|administer|manage|support|facilitate|handle(?=\s+(?:(?:your|the|an?)\s+)?(?:orders?|payments?|enquir\w*|inquir\w*|requests?|applications?|support|accounts?)\b)|perform|conduct|ensure|keep records?|follow[- ]?up|authenticate|optimise|optimize)\b/i;
  // A purpose heading/table header, or a reference to processing for purposes
  // previously consented to, does not say what the data is actually used for.
  // Require an outcome before any heading or grammatical form may qualify.
  const listedNominalPurpose = /\b(?:following purposes|purposes? of (?:the )?processing)\s*:\s*(?:website delivery|communication|security|fraud prevention|customer support|payment processing|order fulfilment)\b/i.test(text);
  const declaredNominalPurpose = /\b(?:we|the controller|the company|[a-z][a-z0-9&.'’-]*(?:\s+[a-z][a-z0-9&.'’-]*){0,5})\s+(?:process|processes|use|uses|collect|collects)\s+(?:your |the )?(?:personal data|personal information|account data)\s+for\s+(?:(?:the )?purpose of\s+)?(?!(?:(?:the|these|those|such|our|any)\s+)?(?:purposes?|reasons?|which|what|that|anything|example)\b)[a-z][a-z -]{2,100}/i.test(text);
  if (!purposeOutcomePattern.test(text) && !listedNominalPurpose && !declaredNominalPurpose) return false;
  if (NAMED_DATA_SERVICE_PURPOSE_PATTERN.test(normalizeGdprTransparencyText(text))) return true;
  if (STRUCTURED_DATA_PURPOSE_PATTERN.test(text)) return true;
  if (listedNominalPurpose || declaredNominalPurpose) return true;
  if (
    /\b(?:privacy shield|data privacy framework|\bdpf\b|standard contractual clauses?|\bsccs?\b|adequacy decision|international data transfer|cross-border transfer)\b/i.test(text) &&
    !/\b(?:purpose(?:s)? of (?:the )?(?:processing|collection|use)|why we (?:process|collect|use)|we (?:use|process|collect) (?:your )?(?:personal )?(?:data|information) (?:to|for))\b/i.test(text)
  ) {
    return false;
  }

  return (
    /\b(?:purpose(?:s)? of (?:the )?(?:processing|collection|use)(?: of (?:your )?(?:personal )?(?:data|information))?|(?:how|why) we (?:process|collect|use) (?:your |the )?(?:personal )?(?:data|information)|what do we use (?:your )?(?:personal )?(?:data|information) for|purposes? for which (?:we )?(?:process|collect|use))\b/i.test(text) ||
    (
      /\bwe use (?:this|your|the) (?:personal )?(?:data|information) to\b/i.test(text) &&
      purposeOutcomePattern.test(text)
    ) ||
    (
      /\b(?:we|[a-z][a-z0-9&.'’-]*(?:\s+[a-z][a-z0-9&.'’-]*){0,5})\s+(?:(?:use|uses|process|processes|collect|collects|store|stores)\s+(?:and\s+use\s+)?|describes?\s+processing\s+)(?:(?:your|this) )?(?:(?:personal )?(?:data|information)|account data|details|email address|contact details|name|payment information|donation information)\b.{0,100}\b(?:to|for(?: the purpose of)?)\b.{1,160}/i.test(text) &&
      purposeOutcomePattern.test(text)
    ) ||
    (
      /\b(?:personal data|personal information|your data|your information|your details|contact details|application data|application documents|(?:the )?data)\b.{0,100}\b(?:is|are|may be|will be)?\s*(?:used|processed|collected|stored)\b.{0,100}\b(?:to|for(?: the purpose of)?)\b.{1,160}/i.test(text) &&
      purposeOutcomePattern.test(text)
    ) ||
    (
      /\b(?:personal data|personal information|technical data|information we collect|data we collect)\b.{0,140}\b(?:used solely for|necessary for the purposes? of|collected for)\b/i.test(text) &&
      purposeOutcomePattern.test(text)
    )
  );
}

export function hasSubstantiveLegalBasisEvidence(value: string) {
  if (hasUnsupportedGermanBasisEvidence(value)) return false;
  if (POLISH_CORRESPONDENCE_BASIS_PATTERN.test(normalizeArticle13Whitespace(value))) return true;
  const text = normalizeArticle13Whitespace(value);
  const explicitBasisFraming =
    /\b(?:legal bas(?:is|es)|lawful bas(?:is|es)|basis for processing|art(?:icle)?\.?\s*6|pursuant to art(?:icle)?\.?\s*6)\b/i.test(text);
  if (explicitBasisFraming) {
    return true;
  }

  const segments = text
    .split(/(?<=[.!?;])\s+|\s+[|•]\s+/)
    .map((segment) => segment.trim())
    .filter(Boolean);
  const boundedSegments = segments.flatMap((segment, index) => [
    segment,
    segments[index + 1] ? `${segment} ${segments[index + 1]}` : null,
  ]).filter((segment): segment is string => Boolean(segment));
  return boundedSegments.some((segment) => {
    const processingContext =
      /\b(?:process|processing|use|using|collect|collecting|hold|holding)\b.{0,100}\b(?:personal data|personal information|your data|your information|data|information)\b/i.test(segment) ||
      /\b(?:personal data|personal information|your data|your information)\b.{0,100}\b(?:process|processing|processed|use|used|collect|collected|hold|held)\b/i.test(segment);
    if (!processingContext) {
      return false;
    }

    return (
      /\b(?:rely|relies|based|basis|necessary|needed|required)\b.{0,100}\b(?:consent|contract|legal obligation|legitimate interests?|public task|public interest|vital interests?)\b/i.test(segment) ||
      /\b(?:performance of (?:a )?contract|contractual necessity|legal obligation|legitimate interests?|public task|public interest|vital interests?)\b.{0,100}\b(?:basis|process|processing|use|collect|hold|necessary|required)\b/i.test(segment) ||
      /\b(?:we|the controller)\s+(?:process|use|collect|hold)\b.{0,160}\b(?:with your consent|to (?:perform|fulfil|fulfill) (?:a|our) contract|to comply with (?:a|our) legal obligation|for our legitimate interests?|in the public interest|to protect vital interests?)\b/i.test(segment) ||
      /\bwith your consent\b.{0,100}\b(?:we|the controller)\s+(?:process|use|collect|hold)\b/i.test(segment) ||
      /\b(?:obtain|obtains|obtained|rely|relies|relied)\b.{0,80}\bconsent\b.{0,80}\b(?:before|prior to|for)\b/i.test(segment)
    );
  });
}

// A data-subject review/objection right is useful rights evidence, but does not
// itself state the publisher's profiling practice. Keep the same guard in all
// read modes so incidental multilingual matches cannot bypass it.
const PROFILING_RIGHTS_CONTEXT_PATTERN = /\b(?:(?:you|residents|consumers|individuals|data subjects) (?:also |may )?have (?:the |a )?right|right to object|rights? (?:concerning|regarding)|if you object|this also applies to profiling)\b/i;

export function hasSubstantiveAutomatedDecisionOrProfilingEvidence(value: string) {
  const text = normalizeArticle13Whitespace(value);
  // A description of the service's actual decision practices, not a generic
  // statement that visitors have rights concerning automated decisions.
  if (AUTOMATED_DECISION_PRACTICES_PATTERN.test(text) || EXPLICIT_PROFILING_PRACTICE_PATTERN.test(text) || findBehavioralProfilingDisclosure(text)) return true;
  const topic = /\b(?:profiling|profiled|automated decision(?:-making| making|s)?|solely automated (?:processing|decision))\b/i;
  if (!topic.test(text)) return false;
  const dataOrEffectContext = /\b(?:personal data|personal information|user data|data about you|your data|your information|legal effects?|significantly affects?|similarly significant effects?|eligibility|credit|insurance|employment|access to (?:a )?service)\b/i;
  const explicitServiceNegative = /\b(?:this (?:site|website|service|platform|application|app|fixture)|the (?:site|website|service|platform|application|app))\b.{0,100}\b(?:do(?:es)? not|will not)\b.{0,100}\b(?:use|conduct|perform|carry out|engage in)\b.{0,180}\b(?:profiling|automated decision(?:-making| making|s)?|solely automated (?:processing|decision))\b/i;
  const passiveProfilingDisclosure = /\b(?:personal data|personal information|user data|your data|your information)\b.{0,140}\b(?:is|are) subject to\b.{0,100}\b(?:automatic|automated) processing\b.{0,100}\bprofiling\b/i;
  const referentialNegativeDisclosure = /\b(?:personal data|personal information|your data|your information)\b.{0,220}\bprofiling\b.{0,220}\bdecisions?\b.{0,140}\b(?:legal effects?|significantly affects?|similarly significant effects?)\b.{0,220}\bwe\b.{0,60}\b(?:do not|will not)\b.{0,80}\b(?:conduct|perform|carry out|engage in) such processing\b/i;
  if (
    (explicitServiceNegative.test(text) && dataOrEffectContext.test(text)) ||
    passiveProfilingDisclosure.test(text) ||
    referentialNegativeDisclosure.test(text)
  ) {
    return true;
  }

  const affirmativeOrNegativeDisclosure = /\b(?:do(?:es)? not|will not|not (?:be )?used|use|uses|used|perform|performs|conduct|conducts|carry out|carried out|engage in|based on|constitutes?)\b/i;
  const firstPartyDisclosure = /\b(?:we|the company|the controller|personal data|personal information|user data)\b/i;
  return text.split(/(?<=[.!?])\s+/u).some((sentence) =>
    !PROFILING_RIGHTS_CONTEXT_PATTERN.test(sentence) &&
    topic.test(sentence) && dataOrEffectContext.test(sentence) &&
    affirmativeOrNegativeDisclosure.test(sentence) &&
    firstPartyDisclosure.test(sentence)
  );
}

export function hasSubstantiveRecipientsEvidence(value: string) {
  if (hasOnlyAffiliateActorContext(value)) return false;
  const text = normalizeArticle13Whitespace(value);
  if (
    /\b(?:generic|aggregate(?:d)?)\b.{0,120}\b(?:not linked|not associated|de-identified|anonymous)\b.{0,120}\bpersonal (?:data|information)\b/i.test(text)
  ) {
    return false;
  }
  if (COMPETITION_PRIZE_RECIPIENT_PATTERN.test(text)) return true;
  const meaningfulCategory = /\b(?:service providers?|processors?|subprocessors?|suppliers?|payment processors?|payment (?:and )?delivery service providers?|hosting providers?|cloud providers?|analytics providers?|analytics partners?|advertising partners?|advertising networks?|social media providers?|delivery providers?|shipping providers?|professional advisers?|affiliates?|group companies|law enforcement|regulators?|authorities)\b/i;
  const disclosureAction = /\b(?:share[ds]?|pass(?:ed)? on|disclos(?:e[ds]?|ing)|provid(?:e[ds]?|ing)|transfer(?:red)?|send|sent|(?:make|made) available|receive[ds]?|access|process(?:ed)?|handle[ds]?)\b/i;
  const dataContext = /\b(?:personal data|personal information|your data|your information|information|data)\b/i;
  const namedRecipient = /\b(?:google|microsoft|amazon|aws|stripe|salesforce|meta|facebook|oracle|adobe|hubspot|mailchimp|[A-Z][A-Za-z0-9&.'’-]+\s+(?:Ltd|Limited|LLC|Inc|GmbH|AG|S\.A\.|SAS|BV))\b/;
  // Do not assemble a recipient disclosure from a rights sentence and an
  // unrelated provider mention elsewhere in the excerpt.
  return text.split(/(?<=[.!?;])\s+/u).some((sentence) => {
    if (/\b(?:right to|you (?:can|may) request|you have (?:a |the )?right)\b/i.test(sentence)) return false;
    const identifiedRecipient = meaningfulCategory.test(sentence) || namedRecipient.test(sentence);
    const labeledRecipient = /\brecipients? of (?:the |your |personal )?(?:data|information)\s*:/i.test(sentence);
    const appointedProcessor = /\bwe use (?:the |a |an |our )?(?:order |data )?processor\b/i.test(sentence) &&
      /\b(?:forms?|appointments?|personal data|personal information)\b/i.test(sentence);
    return identifiedRecipient && (labeledRecipient || appointedProcessor ||
      (dataContext.test(sentence) && disclosureAction.test(sentence)));
  });
}

export function hasSubstantiveRetentionEvidence(value: string) {
  const text = normalizeArticle13Whitespace(value);
  if (
    /\bright to retain and reuse\b/i.test(text) ||
    /\bchild under the age of \d+\b.{0,180}\bdelete\b.{0,120}\bpersonal (?:data|information)\b/i.test(text)
  ) {
    return false;
  }
  const dataContext = /\b(?:personal data|personal information|your data|your information|the data|data (?:you enter|in|collected)|account (?:data|information)|profile information|technical data|transaction data|records?|recordings?|comments?|metadata|server logs?|ip addresses?)\b/i;
  const lifecycleAction = /\b(?:retain(?:ed|ing)?|keep|kept|store(?:d)?|delete(?:d)?|erase(?:d)?|anonymi[sz](?:e|ed|ation))\b/i;
  const periodOrCriterion = /\b(?:for \d+\s*(?:days?|weeks?|months?|years?)|for (?:one|two|three|four|five|six|seven|eight|nine|ten) (?:days?|weeks?|months?|years?)|(?:set at|period (?:is|of)) \d+\s*(?:days?|weeks?|months?|years?)|indefinitely|as long as (?:is )?(?:necessary|required|we (?:need|require)|you (?:use|maintain)|(?:your |the )?account)|until (?:the account|you|closure|termination)|account (?:lifetime|closure|termination)|no longer (?:than )?(?:necessary|required)|purposes? for which (?:it|they|the data|the information) (?:was|were) (?:collected|processed))\b/i;
  // Recognize named records as the direct object of a fixed-duration
  // retention statement, including when the notice omits "personal data".
  const namedRecordDuration = /^(?:we|the controller) (?:retain|keep|store) (?:our |your |the )?(?:(?:customer )?support (?:messages|tickets|correspondence)|(?:optional (?:product )?|product |marketing )?email subscription (?:details|data|information)|(?:routine )?application (?:event )?logs) for (?:up to )?[1-9]\d*\s*(?:days?|weeks?|months?|years?)\b/i;
  const explicitStoragePeriod = /\b(?:retention|storage) period of (?:the |your |personal )?(?:data|information)\b.{0,100}\b(?:is (?:set at )?|of )\d+\s*(?:days?|weeks?|months?|years?)\b/i.test(text);
  const completedPurpose = /\b(?:the data|data you enter|your data|personal data)\b.{0,160}\b(?:remain|stored?|kept|retained?)\b.{0,160}\buntil\b.{0,220}\b(?:purpose.{0,80}no longer applies|completed processing (?:your|the) (?:enquiry|inquiry|request))\b/i.test(text);
  // Retention tables state the lifecycle in their header, not in every cell.
  const retentionTableRow = /\b(?:retention|storage period)\s*:\s*(?:normally\s+)?(?:up to\s+)?\d+\s*(?:days?|weeks?|months?|years?)\b/i.test(text) &&
    /\b(?:data|records?|consent choice|correspondence|logs?|responses?|identifiers?)\b/i.test(text);
  const accountLifecycle = /\b(?:personal data|personal information|account (?:data|information))\b.{0,100}\bfor the duration of (?:your |the |an )?account\b.{0,120}\b(?:delete|erase|anonymi[sz]e)\b.{0,60}\bafter (?:account )?closure\b/i.test(text);
  // In a policy witness, an explicit Data -> retention criterion -> disposal
  // lifecycle states a criterion even when it does not repeat "personal".
  // Keep generic storage, unrelated named objects, questions and headings out.
  const bareDataLifecycle = (sentence: string) => sentence.length <= 500 && !sentence.endsWith("?") &&
    /^data is retained\b/i.test(sentence) &&
    /\bafter which (?:it|the data) is (?:deleted|erased|anonymi[sz]ed)\b/i.test(sentence);
  return text.split(/(?<=[.!?])\s+/u).some((sentence) =>
    (!sentence.endsWith("?") && namedRecordDuration.test(sentence)) ||
    ((dataContext.test(sentence) || bareDataLifecycle(sentence)) && lifecycleAction.test(sentence) && periodOrCriterion.test(sentence))
  ) || Boolean(findBoundedRetentionCriterion(text)) || explicitStoragePeriod || completedPurpose || retentionTableRow || accountLifecycle ||
    PROVIDED_ACCOUNT_INFORMATION_RETENTION_PATTERN.test(text) ||
    COMPETITION_ENTRANT_RETENTION_PATTERN.test(text) ||
    PERSONAL_CATEGORY_PURPOSE_RETENTION_PATTERN.test(text) ||
    POLISH_CONSENT_PROCESSING_PERIOD_PATTERN.test(text) ||
    PORTUGUESE_PURPOSE_STORAGE_PERIOD_PATTERN.test(text) ||
    /\b(?:do not|does not|don['’]t|will not|won['’]t) keep (?:your )?(?:personal )?(?:data|information) (?:any )?longer than (?:is )?(?:necessary|required)\b/i.test(text) ||
    /\bkeep information for as long as we need (?:it )?to (?:fulfil|fulfill) the purpose\b/i.test(text);
}

function hasExplicitlyNegatedDpoDesignation(value: string) {
  const text = normalizeArticle13Whitespace(value);
  const rolePattern = "(?:data protection officer|dpo)";
  return [
    new RegExp(`\\b(?:do|does|did) not(?: currently)? (?:have|appoint|designate|name|publish|employ)\\b.{0,80}\\b${rolePattern}\\b`, "i"),
    new RegExp(`\\b(?:have|has|had) not(?: currently)? (?:appointed|designated|named|published|employed)\\b.{0,80}\\b${rolePattern}\\b`, "i"),
    new RegExp(`\\bno(?: separate| formal| appointed| designated| named){0,4} ${rolePattern}\\b`, "i"),
    new RegExp(`\\b${rolePattern}\\b.{0,80}\\b(?:has|have|is|was) not (?:been )?(?:appointed|designated|named|assigned)\\b`, "i"),
  ].some((pattern) => pattern.test(text));
}

function hasSubstantivePrivacyContactPoint(value: string) {
  const text = normalizeArticle13Whitespace(value);
  return (
    /\bprivacy contact point\b.{0,220}(?:@|email|e-mail|mail|address|phone|telephone|contact|request form)/i.test(text) ||
    /(?:@|email|e-mail|mail|address|phone|telephone|contact|request form).{0,220}\bprivacy contact point\b/i.test(text)
  );
}

/** Reject known cross-topic witnesses before any producer/legacy mode can
 * credit them. A rejected witness is uncertainty, never a missing disclosure. */
export function article13CrossTopicRejectReason(value: string, topic: Article13DisclosureType | string | undefined): Article13DisclosureRejectReason | null {
  const text = normalizeArticle13Whitespace(value);
  // This category-scoped declaration still needs a period or criterion. The
  // generic multilingual keyword path must not turn storage location alone
  // into retention disclosure; rejection remains uncertainty, never absence.
  if (topic === "data_retention" && /\bwe retain each category of personal information\b/i.test(text) &&
      !hasSubstantiveRetentionEvidence(text)) return "insufficient_row_specific_terms";
  const normalized = normalizeGdprTransparencyText(text);
  if (topic === "recipients_or_vendor_categories" && hasOnlyAffiliateActorContext(text)) return "insufficient_row_specific_terms";
  if (topic === "processing_purposes" && hasOnlyPurposeIntroductionOrAssurance(text)) return "insufficient_row_specific_terms";
  if (topic === "legal_basis" && hasUnsupportedGermanBasisEvidence(text)) return "insufficient_row_specific_terms";
  if (topic === "dpo_contact" && hasOnlyPortugueseDpoDefinition(text))
    return "insufficient_row_specific_terms";
  if (["processing_purposes", "legal_basis"].includes(topic ?? "") && hasOnlyPolishPurposeHeading(text))
    return "insufficient_row_specific_terms";
  if (topic === "controller_contact" && hasOnlyOtherDutchControllerReferences(text))
    return "insufficient_row_specific_terms";
  // Notifying existing recipients about a rights request does not identify a
  // recipient/category. Keep independent category disclosures eligible.
  if (topic === "recipients_or_vendor_categories" &&
      /\binform(?:er|era|eront|ons|e|ent)\b.{0,100}\bdestinataires\b/.test(normalized) &&
      /\b(?:effacement|rectification|limitation de traitement)\b/.test(normalized) &&
      !/\b(?:prestataires|partenaires|conseillers|sous.traitants|autorites|filiales)\b/.test(normalized))
    return "insufficient_row_specific_terms";
  // A legal reason to retain records is not a retention period or criterion.
  if (topic === "data_retention" && /\blegal obligations?\b/i.test(text) &&
      /\bretain(?:ed|ing)? records?\b/i.test(text) && !hasSubstantiveRetentionEvidence(text))
    return "insufficient_row_specific_terms";
  const explicitBasis = /\b(?:art(?:icle)?\.?\s*6|consent|contract(?:ual)?|legal obligations?|legitimate interests?|public (?:task|interest)|vital interests?|consentimiento|contrato|obligaci[oó]n legal|inter[eé]s leg[ií]timo)\b/i;
  const outbound = /\b(?:we|the company|the controller)\s+(?:(?:may|will|also)\s+){0,2}(?:share|disclose|send|transfer|provide|give)\b[^.!?]{0,160}\b(?:data|information)\b|\b(?:data|information)\b[^.!?]{0,100}\b(?:is|are|may be|will be)\s+(?:shared|disclosed|transferred|provided)\b/i;
  const actualPurpose = /\b(?:we|the company|the controller)\s+(?:(?:may|will|also)\s+){0,2}(?:use|process|collect|store)\b[^.!?]{0,100}\b(?:data|information|details|email address)\b[^.!?]{0,80}\b(?:to|for)\s+(?:(?:the|our|your)\s+)?(?:provid\w*|deliver\w*|operat\w*|maintain\w*|improv\w*|respond\w*|answer\w*|fulfil\w*|protect\w*|prevent\w*|detect\w*|measur\w*|analy[sz]\w*|verif\w*|send\w*|administ\w*|manag\w*|support\w*|authenticat\w*)\b|\b(?:personal data|personal information|your data|your information)\b[^.!?]{0,80}\b(?:is|are|will be)\s+(?:used|processed|collected)\s+to\s+(?:provide|respond|deliver|manage|improve|protect|prevent)\b/i;
  const listedPurpose = /\bfollowing purposes\s*:\s*(?:to\s+)?(?:register|manage|confirm|validate|activate|provide|respond|send|protect|prevent)\b/i.test(text);
  if (topic === "processing_purposes" && !actualPurpose.test(text) && !listedPurpose &&
      !NAMED_DATA_SERVICE_PURPOSE_PATTERN.test(normalizeGdprTransparencyText(text)) && !STRUCTURED_DATA_PURPOSE_PATTERN.test(text) &&
      /\b(?:this (?:privacy )?(?:policy|notice) (?:explains|describes|sets out)|business purposes|we collect[^.!?]{0,120}when you provide|information directly to us|to achieve.{0,30}purposes|shall not be regarded as recipients|data minimi[sz]ation|directly from you|information (?:you (?:provide|give)|provided (?:directly|by you))|(?:collect|receive)(?:d|s)?[^.!?]{0,100}\bfrom\b|personal (?:data|information) (?:means|is any|can be used)|(?:right|request)[^.!?]{0,80}(?:how we use|uses of)|data subject[^.!?]{0,100}entitled|upon written request|information about the ways in which|information regarding whether|necessary for (?:the )?(?:performance|execution) of (?:a |the )?contract)\b/i.test(text)) return "insufficient_row_specific_terms";
  const explicitDataUse = /\b(?:we|the company|the controller)\s+(?:(?:may|will|also)\s+){0,2}(?:use|process|collect)\b[^.!?]{0,100}\b(?:data|information)\b[^.!?]{0,80}\b(?:to|for)\b/i.test(text);
  if (topic === "processing_purposes" && hasSubstantiveRetentionEvidence(text) &&
      !actualPurpose.test(text) && !explicitDataUse && !listedPurpose && !NAMED_DATA_SERVICE_PURPOSE_PATTERN.test(normalizeGdprTransparencyText(text)) &&
      !STRUCTURED_DATA_PURPOSE_PATTERN.test(text)) return "insufficient_row_specific_terms";
  if (topic === "legal_basis" && !explicitBasis.test(text) &&
      /\b(?:legal bas(?:is|es)|lawful basis|require[^.!?]{0,80}basis|basis[^.!?]{0,80}processing)\b/i.test(text)) return "insufficient_row_specific_terms";
  if (topic === "legal_basis" && /\b(?:derecho|derechos|retirar|revocar)\b/i.test(text) &&
      !/\b(?:base(?:s)? (?:jur[ií]dica|legal)|fundamento|art[ií]culo\s*6|basad[oa]|se basa|sobre la base)\b/i.test(text)) return "insufficient_row_specific_terms";
  if (topic === "recipients_or_vendor_categories" && !outbound.test(text) &&
      /\b(?:(?:we|the company|the controller)\s+(?:(?:may|will|also)\s+){0,3}(?:receive|collect)|directly from you|information (?:we receive|collected from)|known as ["“]?(?:controllers|processors)|distinguish between organizations|(?:recipient|processor|controller) (?:means|is defined))\b/i.test(text)) return "insufficient_row_specific_terms";
  // An opt-out control can sit beside a copyright company name. Those words
  // are neither a sharing statement nor identification of a data recipient.
  if (topic === "recipients_or_vendor_categories" && !outbound.test(text) &&
      /\bdo not sell(?: or share)? (?:my|your) personal information\b/i.test(text))
    return "insufficient_row_specific_terms";
  if (topic === "international_transfers" && /\b(?:external websites|link destinations|no responsibility|not responsible)\b/i.test(text) &&
      !/\b(?:international|cross-border|transfers?|countries|country|jurisdictions?|eea|european union|united states|adequacy|standard contractual)\b/i.test(text)) return "insufficient_row_specific_terms";
  if (topic === "data_subject_rights" && /\b(?:dmca|copyright|intellectual property)\b/i.test(text) &&
      !/\b(?:personal data|personal information|your data|your information)\b/i.test(text)) return "insufficient_row_specific_terms";
  if (topic === "automated_decision_making_or_profiling" &&
      /\bautomated decision making\s*(?:&|and)\s*profiling\b/i.test(text) &&
      (text.match(/\b(?:how we use|lawful basis|legal rights|sharing and disclosing|cross border|cookie policy|indirectly collected)\b/gi) ?? []).length >= 4 &&
      !/\bwe\s+(?:do|use|perform|make|employ|carry)\b/i.test(text)) return "table_of_contents_only";
  if (topic === "automated_decision_making_or_profiling" && /\bprofiling (?:means|is defined as)\b/i.test(text) &&
      !/\b(?:we|the company|the controller)\b[^.!?]{0,120}\b(?:use|perform|carry out|do not use|does not use)\b/i.test(text)) return "insufficient_row_specific_terms";
  if (topic === "controller_contact" && /\b(?:another data controller|other data controllers?|faq|basiswissen)\b/i.test(text) &&
      !/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|\+?\d[\d ()-]{7,}\d|(?:controller is|responsible controller|verantwortlich[^.!?]{0,80}(?:gmbh|universit|stra[ßs]e)))/i.test(text)) return "insufficient_row_specific_terms";
  return null;
}

export function article13DisclosureRejectReason(
  value: string,
  disclosureType: Article13DisclosureType | string | undefined,
  options: Article13DisclosureRejectReasonOptions = {},
): Article13DisclosureRejectReason | null {
  const mode = options.mode ?? "scan_core";
  const text = normalizeArticle13Whitespace(value);
  if (hasNonSubstantiveDisclosureContext(text, disclosureType)) return "insufficient_row_specific_terms";
  const crossTopicReason = article13CrossTopicRejectReason(text, disclosureType);
  if (crossTopicReason) {
    if (looksLikeArticle13CodeOrConfigText(text)) return "code_or_non_policy_excerpt";
    if (looksLikeArticle13PageChrome(text, {mode})) return "page_chrome_or_navigation";
    if (looksLikeArticle13TableOfContents(text, {mode})) return "table_of_contents_only";
    return crossTopicReason;
  }
  if (/^(?:<!doctype\s+html\b|<html(?:\s|>))/i.test(text)) return "code_or_non_policy_excerpt";
  // Compact scripts can express a complete, narrowly matched practice in fewer
  // characters. Keep the general quality floor for every other disclosure.
  if (text.length < 35 && !(disclosureType === "automated_decision_making_or_profiling" &&
      findBehavioralProfilingDisclosure(text))) {
    return "low_confidence_or_ambiguous";
  }
  // These complete English sentences describe an authority as a recipient,
  // not a visitor complaint route. Keep the guard sentence-bound so another
  // disclosure (including a complaint in another language) is not erased.
  if (disclosureType === "supervisory_authority" &&
      /^(?:(?:privacy )?policy\.\s+)?(?:(?:this|your|personal) (?:data|information) (?:is|are) shared with[^.!?;]{0,260}\b(?:legal or regulatory authorities|regulatory authorities) as required|we (?:may )?(?:share|disclose|provide) personal (?:data|information) (?:to|with) (?:regulatory authorities|regulators|law enforcement) (?:as|when) required by law)\.$/i.test(text)) {
    return "insufficient_row_specific_terms";
  }
  if (disclosureType === "data_subject_rights" &&
    /\b(?:your rights|data subject rights|privacy controls|non-public (?:rdds|registration data directory service) data)\b/i.test(text) &&
    !hasSubstantiveRightsDisclosure(text)) return "insufficient_row_specific_terms";
  if (disclosureType === "automated_decision_making_or_profiling" &&
    PROFILING_RIGHTS_CONTEXT_PATTERN.test(text) &&
    !hasSubstantiveAutomatedDecisionOrProfilingEvidence(text)) {
    return "insufficient_row_specific_terms";
  }
  if (hasIncidentalGermanDisclosureTerms(text, disclosureType)) {
    return "insufficient_row_specific_terms";
  }
  if (disclosureType === "controller_contact" && hasUnsupportedGenericPrivacyContact(text)) {
    return looksLikeArticle13PageChrome(text, options) ? "page_chrome_or_navigation" : "insufficient_row_specific_terms";
  }
  if (
    disclosureType === "dpo_contact" &&
    hasExplicitlyNegatedDpoDesignation(text) &&
    !hasSubstantivePrivacyContactPoint(text)
  ) {
    return "insufficient_row_specific_terms";
  }
  if (
    disclosureType === "international_transfers" &&
    /\boutside (?:of )?(?:our|the|this)\s+(?:[\p{L}\d&\x27-]+\s+){0,5}(?:team|company|organisation|organization|university|institution|group)\b/iu.test(text) &&
    !/\b(?:international|cross-border|third countr|outside (?:the )?(?:eea|uk|eu|european)|standard contractual clauses|adequacy|transfer safeguard|foreign countries|other countries)\b/i.test(text) && !/\b(?:transferred|processed|stored|accessed)\b[^.!?]{0,180}\b(?:united states|usa|other jurisdictions|outside (?:of )?(?:your |the )?country)\b/i.test(text)
  ) {
    return "insufficient_row_specific_terms";
  }
  if (
    disclosureType === "recipients_or_vendor_categories" &&
    /\b(?:we|[a-z]+) do(?:es)? not sell\b/i.test(text) &&
    !/\b(?:share|disclose|provide|give|send|transfer)\b.{0,120}\b(?:personal data|personal information|data|information)\b.{0,180}\b(?:service providers?|processors?|recipients?|partners?|affiliates?|third parties)\b|\b(?:service providers?|processors?|recipients?|partners?|affiliates?)\b.{0,180}\b(?:receive|access|process|handle|share|disclose)\b/i.test(text)
  ) {
    return "insufficient_row_specific_terms";
  }

  if (mode === "multilingual_classifier") {
    return multilingualClassifierArticle13RejectReason(text, disclosureType);
  }

  if (mode === "retained_report") {
    return retainedReportArticle13RejectReason(text, disclosureType);
  }

  return scanCoreArticle13RejectReason(text, disclosureType);
}

export function assessArticle13PolicyTextQuality(
  value: string,
  options: { mode?: Exclude<Article13DisclosureRejectionMode, "multilingual_classifier"> } = {},
) {
  return assessPolicyTextQuality(value, options.mode ?? "scan_core");
}

export function looksLikeArticle13PageChrome(
  value: string,
  options: Article13DisclosureRejectReasonOptions = {},
) {
  const text = normalizeArticle13Whitespace(value);
  if (/\b(?:404|page not found)\b[\s\S]{0,180}\b(?:back home|page address|not found|slips away)\b/i.test(text)) {
    return true;
  }
  const productNavigationTokens = (text.match(/\b(?:products?|product categories|support|faq|downloads?|videos?|developers?|warranty policy|contact us|sign up|cookie preferences|all rights reserved|back home)\b/gi) ?? []).length;
  const substantivePrivacyVerbs = (text.match(/\b(?:we|controller|you)\s+(?:collect|process|retain|share|transfer|disclose|provide|may|can|have|request|exercise)\b/gi) ?? []).length;
  if (productNavigationTokens >= 6 && substantivePrivacyVerbs < 2) {
    return true;
  }
  if (/skip to main content|privacy policy\s+[-–]\s+privacy\s*&\s*terms|overview privacy policy terms of service technologies faq/i.test(text)) {
    return true;
  }
  const mode = options.mode ?? "scan_core";
  const navTokens = mode === "multilingual_classifier"
    ? (text.match(/\b(?:overview|privacy policy|terms of service|technologies|faq|introduction|privacy|terms|skip to main content|navigation|menu|search)\b/gi) ?? []).length
    : (text.match(/\b(?:home|overview|privacy policy|terms of service|technologies|faq|introduction|privacy|terms|contact us|accessibility|foia|no fear act|skip to main content)\b/gi) ?? []).length;
  const sentenceCount = (text.match(/[.!?]/g) ?? []).length;
  if (mode !== "multilingual_classifier") {
    return navTokens >= 5 && sentenceCount < 2;
  }
  const substantiveVerbCount = (text.match(/\b(?:collect|use|process|retain|share|transfer|contact|complain|access|delete|store|object)\b/gi) ?? []).length;
  return navTokens >= 5 && sentenceCount < 2 && substantiveVerbCount < 3;
}

export function looksLikeArticle13TableOfContents(
  value: string,
  options: Article13DisclosureRejectReasonOptions = {},
) {
  const text = normalizeArticle13Whitespace(value);
  const mode = options.mode ?? "scan_core";
  const tocTokens = mode === "multilingual_classifier"
    ? (text.match(/\b(?:introduction|information (?:we|google) collects?|why (?:we|google) collects?|your privacy controls|sharing your information|keeping your information|exporting|deleting|retaining|terms|faq|controller|legal basis|recipients|retention|rights|transfers|complaints)\b/gi) ?? []).length
    : (text.match(/\b(?:introduction|information (?:we|google) collects?|why (?:we|google) collects?|your privacy controls|sharing your information|keeping your information|exporting|deleting|retaining|terms|faq)\b/gi) ?? []).length;
  const hasDisclosureVerb = /\b(?:we|you|our)\s+(?:use|process|collect|retain|keep|store|share|transfer|disclose|provide|may|can|have|request|exercise)\b/i.test(text);
  const hasFactualDisclosureProse =
    /\b(?:personal data|personal information|account data|account records?|security logs?|individuals?|data subjects?)\b.{0,100}\b(?:collect(?:ed|s|ing)?|process(?:ed|es|ing)?|use(?:d|s|ing)?|retain(?:ed|s|ing)?|keep|kept|stor(?:e|ed|es|ing)|share(?:d|s|ing)?|transfer(?:red|s|ring)?|disclos(?:e|ed|es|ing)|delet(?:e|ed|es|ing)|request(?:ed|s|ing)?)\b/i.test(text) ||
    /\b(?:collect(?:ed|s|ing)?|process(?:ed|es|ing)?|use(?:d|s|ing)?|retain(?:ed|s|ing)?|keep|kept|stor(?:e|ed|es|ing)|share(?:d|s|ing)?|transfer(?:red|s|ring)?|disclos(?:e|ed|es|ing))\b.{0,100}\b(?:personal data|personal information|account data|account records?|security logs?)\b/i.test(text);
  if (mode === "multilingual_classifier" && looksLikeCanonicalTopicInventory(text)) {
    return true;
  }
  return tocTokens >= 4 && !hasDisclosureVerb && !hasFactualDisclosureProse;
}

function looksLikeCanonicalTopicInventory(value: string): boolean {
  const normalized = normalizeGdprTransparencyText(value);
  const matches = classifyGdprTransparencyTopics({ text: normalized }).matches;
  if (matches.length === 0) return false;

  let remainder = normalized;
  const removableTerms = [
    ...matches.map((match) => normalizeGdprTransparencyText(match.matchedTerm)),
    ...PRIVACY_EVIDENCE_LOCALE_REGISTRY.flatMap((entry) => entry.privacyPolicyLabels)
      .map((term) => normalizeGdprTransparencyText(term)),
  ].filter(Boolean).sort((left, right) => right.length - left.length);
  for (const term of removableTerms) {
    remainder = remainder.split(term).join(" ");
  }

  const remainderLetterCount = (remainder.match(/\p{L}/gu) ?? []).length;
  return matches.length === 1 && remainderLetterCount < 12;
}

export function isGenericArticle13StorageNotRetentionEvidence(value: string) {
  const text = normalizeArticle13Whitespace(value);
  const hasStorageMechanics =
    /\b(?:collect|store|storage|cookies?|local storage|databases?|server logs?)\b/i.test(text) ||
    /(?:collect(?:é|e|és|ées)|recogid[ao]s?|raccolt[oi]|verzameld|zbierane)/i.test(text);
  const hasRetentionLifecycle =
    hasSubstantiveRetentionEvidence(text) ||
    /\b(?:retain|retention|how long|kept for|stored for|delete|deletion|anonymi[sz]e|remove|expires?|as long as necessary|no longer needed|required by law|legal purposes|fraud|abuse)\b/i.test(text) ||
    /\bkeep (?:your )?(?:personal )?(?:data|information) for as long as (?:we )?(?:need|require)/i.test(text) ||
    /(?:aufbewahrung|speichern|gespeichert|solange|erforderlich|gesetzlich|conservation|conservons|conserv(?:é|e|és|ées)|durée|dispositions légales|finalités|conservación|conservamos|plazo|conservazione|conserviamo|periodo|bewaren|bewaartermijn|noodzakelijk|przechowywania|przechowujemy|okres)/i.test(text);
  return hasStorageMechanics && !hasRetentionLifecycle;
}

export function looksLikeArticle13CodeOrConfigText(value: string) {
  const text = normalizeArticle13Whitespace(value);
  if (/^(?:<!doctype\s+html\b|<html(?:\s|>))/i.test(text)) return true;
  const codeSignalCount = [
    /this\.gbar_/i,
    /\bCONFIG:\s*\[\[\[/,
    /Copyright The Closure Library/i,
    /SPDX-License-Identifier/i,
    /\b(?:var|const|let)\s+[A-Za-z_$][\w$]*\s*=/,
    /function\s*\(/,
    /=>/,
    /Object\.definePropert(?:y|ies)/,
  ].reduce((count, pattern) => count + (pattern.test(text) ? 1 : 0), 0);
  const sentenceCount = (text.match(/[.!?](?:\s|$)/g) ?? []).length;
  const symbolRatio = (text.match(/[{}[\];=<>]/g) ?? []).length / Math.max(text.length, 1);
  return codeSignalCount >= 2 || (symbolRatio > 0.12 && sentenceCount < 4);
}

export function normalizeArticle13Whitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function scanCoreArticle13RejectReason(
  text: string,
  disclosureType: Article13DisclosureType | string | undefined,
): Article13DisclosureRejectReason | null {
  if (!assessPolicyTextQuality(text, "scan_core").usable) {
    return "code_or_non_policy_excerpt";
  }
  if (looksLikeArticle13PageChrome(text, { mode: "scan_core" })) {
    return "page_chrome_or_navigation";
  }
  if (looksLikeArticle13TableOfContents(text, { mode: "scan_core" })) {
    return "table_of_contents_only";
  }
  if (disclosureType === "data_retention" && isGenericArticle13StorageNotRetentionEvidence(text)) {
    return "generic_storage_not_retention";
  }
  if (disclosureType === "data_subject_rights" && !hasSubstantiveRightsDisclosure(text)) {
    return "insufficient_row_specific_terms";
  }
  if (!hasScanCoreRowSpecificArticle13Terms(text, disclosureType)) {
    return "insufficient_row_specific_terms";
  }
  return null;
}

function retainedReportArticle13RejectReason(
  text: string,
  disclosureType: Article13DisclosureType | string | undefined,
): Article13DisclosureRejectReason | null {
  if (!assessPolicyTextQuality(text, "retained_report").usable) {
    return "code_or_non_policy_excerpt";
  }
  if (looksLikeArticle13PageChrome(text, { mode: "retained_report" })) {
    return "page_chrome_or_navigation";
  }
  if (looksLikeArticle13TableOfContents(text, { mode: "retained_report" })) {
    return "table_of_contents_only";
  }
  if (disclosureType === "data_retention" && isGenericArticle13StorageNotRetentionEvidence(text)) {
    return "generic_storage_not_retention";
  }
  if (!hasRetainedReportRowSpecificArticle13Terms(text, disclosureType)) {
    return "insufficient_row_specific_terms";
  }
  return null;
}

function multilingualClassifierArticle13RejectReason(
  text: string,
  disclosureType: Article13DisclosureType | string | undefined,
): Article13DisclosureRejectReason | null {
  if (looksLikeArticle13CodeOrConfigText(text) || !hasMinimumPolicyProseQuality(text)) {
    return "code_or_non_policy_excerpt";
  }
  if (looksLikeArticle13PageChrome(text, { mode: "multilingual_classifier" })) {
    return "page_chrome_or_navigation";
  }
  if (looksLikeArticle13TableOfContents(text, { mode: "multilingual_classifier" })) {
    return "table_of_contents_only";
  }
  if (disclosureType === "data_retention" && isGenericArticle13StorageNotRetentionEvidence(text)) {
    return "generic_storage_not_retention";
  }
  if (!hasLocalizedArticle13EvidenceContext(text, disclosureType)) {
    return "insufficient_row_specific_terms";
  }
  return null;
}

function assessPolicyTextQuality(
  value: string,
  mode: Exclude<Article13DisclosureRejectionMode, "multilingual_classifier">,
) {
  const normalized = normalizeArticle13Whitespace(value);
  if (!normalized) {
    return {
      alphabeticWordRatio: 0,
      codeSignalCount: 0,
      codeSymbolRatio: 0,
      naturalLanguageSentenceCount: 0,
      policyTermCount: 0,
      reason: "empty_policy_text",
      usable: false,
    };
  }

  const lower = normalized.normalize("NFKC").toLowerCase();
  const codeSignalPatterns = [
    /this\.gbar_/i,
    /\bCONFIG:\s*\[\[\[/,
    /Copyright The Closure Library/i,
    /SPDX-License-Identifier/i,
    /\b(?:var|const|let)\s+[A-Za-z_$][\w$]*\s*=/,
    /function\s*\(/,
    /=>/,
    /Object\.definePropert(?:y|ies)/,
  ];
  if (mode === "retained_report") {
    codeSignalPatterns.splice(7, 0, /_\.[A-Za-z_$][\w$]*\s*=/);
  }
  const codeSignalCount = codeSignalPatterns.reduce((count, pattern) => count + (pattern.test(normalized) ? 1 : 0), 0);
  const codeSymbolRatio = (normalized.match(/[{}[\];=<>]/g) ?? []).length / Math.max(normalized.length, 1);
  const totalTokens = normalized.split(/\s+/).filter(Boolean).length;
  const alphabeticWords = normalized.match(/[\p{L}][\p{L}'-]{2,}/gu) ?? [];
  const cjkCharacters = normalized.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? [];
  const alphabeticWordRatio = Math.max(
    alphabeticWords.length / Math.max(totalTokens, 1),
    cjkCharacters.length / Math.max(normalized.replace(/\s/g, "").length, 1)
  );
  const cjkNaturalLanguageSentenceCount = cjkCharacters.length > 0
    ? normalized
      .split(/[。！？]/u)
      .slice(0, -1)
      .filter((sentence) => sentence.trim().length >= 20)
      .length
    : 0;
  const englishNaturalLanguageSentenceCount =
    (normalized.match(/\b(?:we|you|your|our|users?|individuals?|customers?|visitors?|people)\b[^.!?]{20,}[.!?]/gi) ?? []).length +
    cjkNaturalLanguageSentenceCount;
  const unicodeNaturalLanguageSentenceCount = normalized
    .split(/[.!?。！？؟]+/u)
    .filter((sentence) =>
      sentence.trim().length >= 40 &&
      (sentence.match(/\p{L}+/gu) ?? []).length >= 6
    ).length;
  const naturalLanguageSentenceCount = Math.max(
    englishNaturalLanguageSentenceCount,
    unicodeNaturalLanguageSentenceCount,
  );
  const legacyPolicyTermCount = uniqueStrings((lower.match(/\b(?:privacy|collect|use|information|personal data|personal information|data|retain|delete|share|rights|contact|transfer|consent|controller|processor|legal basis|lawful basis)\b/g) ?? [])).length;
  const opening = lower.slice(0, 800);
  const canonicalPolicyTermCount = PRIVACY_EVIDENCE_LOCALE_REGISTRY.reduce((best, entry) => {
    const labels = entry.privacyPolicyLabels.map((term) => term.normalize("NFKC").toLowerCase());
    if (!labels.some((term) => opening.includes(term))) return best;
    const terms = uniqueStrings([...labels, ...entry.contextHints]
      .map((term) => term.normalize("NFKC").toLowerCase()));
    return Math.max(best, terms.filter((term) => lower.includes(term)).length);
  }, 0);
  const policyTermCount = Math.max(legacyPolicyTermCount, canonicalPolicyTermCount);
  const hasDelayedCanonicalPolicyLabel = canonicalPolicyTermCount === 0 && PRIVACY_EVIDENCE_LOCALE_REGISTRY.some((entry) =>
    entry.privacyPolicyLabels.some((term) => {
      const normalizedTerm = term.normalize("NFKC").toLowerCase();
      const index = lower.indexOf(normalizedTerm);
      return index >= 800;
    })
  );
  const escapedUrlCount = (normalized.match(/\\x2f|\\u003c|\\u003e|https?:\\\/\\\//gi) ?? []).length;
  const minifiedTokenCount = (normalized.match(/[A-Za-z_$][\w$]{0,8}\s*[=:]\s*\S{40,}/g) ?? []).length;
  const gdprTransparencyTopicMatchCount = classifyGdprTransparencyTopics({ text: normalized.slice(0, 40_000) }).matches.length;
  const accessChallengeSignalCount = [
    /\bclient challenge\b/i,
    // Short challenge interstitials can contain real privacy footer links.
    // Those links must not turn a robot check into usable notice text.
    ...(normalized.length < 2500 ? [/\brobot or human\s*\?/i, /\b(?:activate|press|click)\s+and\s+hold\b.{0,80}\b(?:confirm|verify)\b.{0,40}\bhuman\b/i] : []),
    /\ba required part of this site couldn[’']t load\b/i,
    /\bdisable any ad blockers\b/i,
    /\bplease check your connection\b/i,
    /\bentrez les caract[èe]res affich[ée]s\b/i,
    /\bt[ée]l[ée]charger le captcha audio\b/i,
    /\bcaptcha\b/i,
  ].filter((pattern) => pattern.test(normalized)).length;

  let reason: string | undefined;
  if (accessChallengeSignalCount >= 2) {
    reason = "low_quality_access_challenge";
  } else if (/\bthis\.gbar_|\bCONFIG:\s*\[\[\[|Copyright The Closure Library|SPDX-License-Identifier/i.test(normalized)) {
    reason = "low_quality_extracted_code_or_config";
  } else if (codeSignalCount >= 2 && naturalLanguageSentenceCount < 3) {
    reason = "low_quality_extracted_code_or_config";
  } else if (codeSymbolRatio > 0.12 && naturalLanguageSentenceCount < 4) {
    reason = "low_quality_extracted_code_or_config";
  } else if (escapedUrlCount >= 8 && naturalLanguageSentenceCount < 3) {
    reason = "low_quality_extracted_code_or_config";
  } else if (minifiedTokenCount >= 2 && naturalLanguageSentenceCount < 4) {
    reason = "low_quality_extracted_code_or_config";
  } else if (normalized.length >= 500 && alphabeticWordRatio < 0.42) {
    reason = "low_quality_extracted_code_or_config";
  } else if (normalized.length >= 500 && hasDelayedCanonicalPolicyLabel && gdprTransparencyTopicMatchCount < 2) {
    reason = "low_quality_non_policy_text";
  } else if (
    normalized.length >= 500 &&
    policyTermCount < 2 &&
    gdprTransparencyTopicMatchCount < 1 &&
    naturalLanguageSentenceCount < 2
  ) {
    reason = "low_quality_non_policy_text";
  }

  return {
    accessChallengeSignalCount,
    alphabeticWordRatio,
    codeSignalCount,
    codeSymbolRatio,
    naturalLanguageSentenceCount,
    policyTermCount,
    reason,
    usable: !reason,
  };
}

function hasScanCoreRowSpecificArticle13Terms(
  value: string,
  disclosureType: Article13DisclosureType | string | undefined,
) {
  const text = normalizeArticle13Whitespace(value);
  switch (disclosureType) {
    case "controller_contact":
      return POLISH_CONTROLLER_POSTAL_STATEMENT_PATTERN.test(text) || POLISH_CONTROLLER_ENQUIRY_CONTACT_PATTERN.test(text) || DUTCH_PRIVACY_POSTAL_CONTACT_PATTERN.test(text) || /\b(?:data controller|controller|google llc|google ireland limited|contact (?:our privacy team|google)|questions about (?:this )?(?:privacy )?(?:policy|notice)|privacy officer|privacy office|privacy questions?|privacy@|data protection office|data protection officer|\bdpo\b)\b/i.test(text) &&
        !looksLikeArticle13PageChrome(text, { mode: "scan_core" });
    case "processing_purposes":
      return hasSubstantiveProcessingPurposesEvidence(text);
    case "legal_basis":
      return hasSubstantiveLegalBasisEvidence(text);
    case "recipients_or_vendor_categories":
      return hasSubstantiveRecipientsEvidence(text);
    case "data_retention":
      return hasSubstantiveRetentionEvidence(text) && !isGenericArticle13StorageNotRetentionEvidence(text);
    case "data_subject_rights":
      return hasSubstantiveRightsDisclosure(text);
    case "international_transfers":
      return Boolean(findGermanTransferDisclosure(text)) || RESIDENCE_RELATIVE_TRANSFER_PATTERN.test(text) ||
        /\b(?:data transfers?|international transfer|cross-border transfer|standard contractual clauses|adequacy decision|servers around the world|processed? (?:on servers )?outside (?:your )?country|outside (?:of )?the country where you live|legal frameworks? relating to the transfer of data|data protection laws vary|outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)|third countr(?:y|ies)|data privacy framework|\bdpf\b|privacy shield|(?:personal data|personal information|information|data).{0,160}(?:transferred|processed|stored|accessed).{0,180}(?:united states|usa|other jurisdictions|other countries|outside)|transfer (?:your )?(?:personal )?(?:data|information).{0,220}(?:located )?outside (?:of )?(?:your )?country|(?:third parties|service providers?|business partners?|processors?|vendors?|recipients?).{0,220}outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union))\b/i.test(text);
    case "dpo_contact":
      return /\b(?:data protection officer|data privacy officer|office of the data privacy officer|\bdpo\b|data protection contact|privacy contact point|privacy counsel.{0,180}(?:contact|email|mail|address|@)|(?:contact|email|mail|address|@).{0,180}privacy counsel)\b/i.test(text);
    case "supervisory_authority":
      if (hasComplaintToAuthorityDisclosure(text)) return true;
      return /\b(?:(?:lodge|file|submit|make)\s+a\s+complaint.{0,160}(?:supervisory|data protection|regulator|authority|information commissioner)|complaints?.{0,200}(?:data protection authorit(?:y|ies)|supervisory authorit(?:y|ies)|regulator|information commissioner)|complain to (?:(?:a|your|the|our|local)\s+)?(?:(?:data protection|supervisory)\s+)?(?:regulator|authority|information commissioner)|(?:supervisory authority|data protection authority|local data protection authorit(?:y|ies)|information commissioner['’]s office).{0,160}complaint|compliance (?:and|&) cooperation with regulators.{0,320}(?:complaints?|regulatory authorities|local data protection authorities|resolve)|formal written complaints?.{0,180}(?:regulatory authorities|local data protection authorities|regulators?)|unresolved complaints?.{0,180}(?:regulatory authorities|local data protection authorities|regulators?)|regulators?.{0,120}(?:complaints?|authorities|resolve))\b/i.test(text);
    case "automated_decision_making_or_profiling":
      return hasSubstantiveAutomatedDecisionOrProfilingEvidence(text);
    default:
      return false;
  }
}

function hasRetainedReportRowSpecificArticle13Terms(
  value: string,
  disclosureType: Article13DisclosureType | string | undefined,
) {
  const text = normalizeArticle13Whitespace(value);
  switch (disclosureType) {
    case "controller_contact":
      return POLISH_CONTROLLER_POSTAL_STATEMENT_PATTERN.test(text) || POLISH_CONTROLLER_ENQUIRY_CONTACT_PATTERN.test(text) || DUTCH_PRIVACY_POSTAL_CONTACT_PATTERN.test(text) || /\b(?:data controller|controller|google llc|google ireland limited|contact (?:our privacy team|google)|questions about (?:this )?(?:privacy )?(?:policy|notice)|privacy officer|privacy office|privacy questions?|privacy@|data protection office|data protection officer|\bdpo\b)\b/i.test(text) &&
        !looksLikeArticle13PageChrome(text, { mode: "retained_report" });
    case "processing_purposes":
      return hasSubstantiveProcessingPurposesEvidence(text);
    case "legal_basis":
      return hasSubstantiveLegalBasisEvidence(text);
    case "recipients_or_vendor_categories":
      return hasSubstantiveRecipientsEvidence(text);
    case "data_retention":
      return hasSubstantiveRetentionEvidence(text) && !isGenericArticle13StorageNotRetentionEvidence(text);
    case "data_subject_rights":
      return hasSubstantiveRightsDisclosure(text);
    case "international_transfers":
      return Boolean(findGermanTransferDisclosure(text)) || RESIDENCE_RELATIVE_TRANSFER_PATTERN.test(text) ||
        /\b(?:data transfers?.{0,320}(?:servers around the world|outside (?:of )?the country|legal frameworks?|data privacy frameworks?|safeguards)|international transfer|cross-border transfer|standard contractual clauses|adequacy decision|servers around the world|processed? (?:on servers )?outside (?:your )?country|outside (?:of )?the country where you live|legal frameworks? relating to the transfer of data|data protection laws vary|outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)|third countr(?:y|ies)|data privacy framework|\bdpf\b|privacy shield|(?:personal data|personal information|information|data).{0,160}(?:transferred|processed|stored|accessed).{0,180}(?:united states|usa|other jurisdictions|other countries|outside)|transfer (?:your )?(?:personal )?(?:data|information).{0,220}(?:located )?outside (?:of )?(?:your )?country|(?:third parties|third-party|service providers?|business partners?|partners?|vendors?|processors?|subprocessors?|affiliates?|recipients?).{0,260}(?:outside (?:the )?(?:eea|european economic area|uk|united kingdom|eu|european union)|third countr(?:y|ies)|foreign countr(?:y|ies)|other countries|countries outside))\b/i.test(text);
    case "dpo_contact":
      return /\b(?:data protection officer|data privacy officer|office of the data privacy officer|\bdpo\b|data protection contact|privacy contact point|privacy counsel.{0,180}(?:contact|email|mail|address|@)|(?:contact|email|mail|address|@).{0,180}privacy counsel)\b/i.test(text);
    case "supervisory_authority":
      if (hasComplaintToAuthorityDisclosure(text)) return true;
      return /\b(?:(?:lodge|file|submit|make)\s+a\s+complaint.{0,160}(?:supervisory|data protection|regulator|authority|information commissioner)|complaints?.{0,200}(?:data protection authorit(?:y|ies)|supervisory authorit(?:y|ies)|regulator|information commissioner)|complain to (?:(?:a|your|the|our|local)\s+)?(?:(?:data protection|supervisory)\s+)?(?:regulator|authority|information commissioner)|(?:supervisory authority|data protection authority|local data protection authorit(?:y|ies)|information commissioner['’]s office).{0,160}complaint|compliance (?:and|&) cooperation with regulators.{0,320}(?:complaints?|regulatory authorities|local data protection authorities|resolve)|formal written complaints?.{0,180}(?:regulatory authorities|local data protection authorities|regulators?)|unresolved complaints?.{0,180}(?:regulatory authorities|local data protection authorities|regulators?)|regulators?.{0,120}(?:complaints?|authorities|resolve))\b/i.test(text);
    case "automated_decision_making_or_profiling":
      return hasSubstantiveAutomatedDecisionOrProfilingEvidence(text);
    default:
      return false;
  }
}

function hasComplaintToAuthorityDisclosure(text: string) {
  return /\b(?:you may|you can|right to) complain\b.{0,220}\b(?:supervisory authority|data protection authority|information commissioner)\b/i.test(text);
}

function hasLocalizedArticle13EvidenceContext(
  value: string,
  disclosureType: Article13DisclosureType | string | undefined,
) {
  const normalized = normalizeArticle13Whitespace(value);
  if (disclosureType === "data_retention" && hasSubstantiveRetentionEvidence(normalized)) {
    return true;
  }
  if (disclosureType === "recipients_or_vendor_categories" && hasSubstantiveRecipientsEvidence(normalized)) {
    return true;
  }
  // This validator receives already-retained section evidence. Preserve that
  // scope when rechecking the canonical classifier so substantive semantic
  // clauses do not lose their match merely because the bounded excerpt omits
  // the policy's broader privacy preamble.
  const canonicalMatch = classifyGdprTransparencyTopics({
    section: { body: normalized },
  }).matches
    .find((match) => match.topic === disclosureType);
  if (disclosureType === "processing_purposes" && !canonicalMatch &&
      /\b(?:purposes?|personal data|personal information|processing)\b/i.test(normalized)) {
    return hasSubstantiveProcessingPurposesEvidence(normalized);
  }
  if (canonicalMatch?.matchedLocale === "en") {
    if (disclosureType === "processing_purposes") return hasSubstantiveProcessingPurposesEvidence(normalized);
    if (disclosureType === "recipients_or_vendor_categories") return hasSubstantiveRecipientsEvidence(normalized);
    if (disclosureType === "data_retention") return hasSubstantiveRetentionEvidence(normalized);
    if (disclosureType === "automated_decision_making_or_profiling") return hasSubstantiveAutomatedDecisionOrProfilingEvidence(normalized);
  }
  if (
    canonicalMatch?.matchedLocale === "en" &&
    disclosureType === "legal_basis" &&
    !hasSubstantiveLegalBasisEvidence(normalized)
  ) {
    return false;
  }
  if (canonicalMatch && disclosureType !== "dpo_contact") {
    return true;
  }
  if (
    canonicalMatch &&
    /(?:reach|reached|available|contact|email|mail|address|postal|@\w|erreichen|kontakt|unter|postadresse|joignable|répond|repond|adresse|atiende|correo|contattar|contatto|risponde|indirizzo|bereikbaar|helpt|odpowiada|pytania|contato|endereço|correio eletrônico|контакт|связаться|連絡|お問い合わせ|联系|联系方式|聯絡|聯繫|聯絡方式|التواصل|الاتصال|kontaktuppgifter|kontakta|datele de contact|contacta|adresă|kontaktní údaje|kontaktovat|στοιχεία επικοινωνίας|επικοινωνήσετε|elérhetőségei|kapcsolatba léphet|kontaktoplysninger|kontakte|yhteystiedot|ottaa yhteyttä|kontaktné údaje|kontaktovať|данни за контакт|свържете|kontaktni podaci|kontaktirati|kontaktopplysninger|kontaktni podatki|stopite v stik|kontaktiniai duomenys|susisiekti|kontaktinformācija|sazināties|kontaktandmed|võtta ühendust|контактні дані|зв'язатися|iletişim bilgileri|iletişime geçin)/iu.test(normalized)
  ) {
    return true;
  }
  if (disclosureType === "data_subject_rights" && hasSubstantiveRightsDisclosure(normalized)) {
    return true;
  }
  const hasPrivacyDataContext =
    /(?:privacy|personal data|personal information|data protection|processing|controller|policy|notice|rights|privacy policy)/i.test(normalized) ||
    /(?:datenschutz|personenbezogene daten|traitement|données personnelles|protección de datos|datos personales|protezione dei dati|dati personali|trattamento dei dati|tuoi dati|suoi dati|persoonsgegevens|gegevensbescherming|dane osobowe|ochrona danych|proteção de dados|dados pessoais|tratamento de dados|política de privacidade)/i.test(normalized);
  if (!hasPrivacyDataContext) {
    return false;
  }

  switch (disclosureType) {
    case "controller_contact":
      return /(?:controller|privacy contact|data protection contact|verantwortlicher|verantwortlich für die datenverarbeitung|responsable du traitement|responsable del tratamiento|titolare del trattamento|titolari del trattamento|verwerkingsverantwoordelijke|administrator danych|controlador dos dados|responsável pelo tratamento|contato do controlador)/i.test(normalized);
    case "dpo_contact":
      return /(?:data protection officer|dpo|privacy contact point|privacy counsel|datenschutzbeauftrag|délégué à la protection|delegado de protección|responsabile della protezione|functionaris voor gegevensbescherming|inspektor ochrony danych|iod|encarregado de proteção de dados|responsabilul cu protecția datelor|pověřenec pro ochranu osobních údajů|υπεύθυνος προστασίας δεδομένων|adatvédelmi tisztviselő|databeskyttelsesrådgiver|tietosuojavastaava|zodpovedná osoba pre ochranu osobných údajov|длъжностно лице по защита на данните|službenik za zaštitu podataka|personvernombud|pooblaščena oseba za varstvo podatkov|duomenų apsaugos pareigūnas|datu aizsardzības speciālists|andmekaitsespetsialist|відповідальна особа із захисту даних|уповноважений із захисту даних|veri koruma görevlisi|資料保護長)/i.test(normalized) &&
        /(?:reach|reached|available|contact|email|mail|address|postal|@\w|erreichen|kontakt|unter|postadresse|joignable|répond|repond|adresse|atiende|correo|contattar|contatto|risponde|indirizzo|bereikbaar|helpt|odpowiada|pytania|contato|endereço|correio eletrônico|聯絡|聯繫|聯絡方式|datele de contact|contacta|adresă|kontaktní údaje|kontaktovat|στοιχεία επικοινωνίας|επικοινωνήσετε|elérhetőségei|kapcsolatba léphet|kontaktoplysninger|kontakte|yhteystiedot|ottaa yhteyttä|kontaktné údaje|kontaktovať|данни за контакт|свържете|kontaktni podaci|kontaktirati|kontaktopplysninger|kontaktni podatki|stopite v stik|kontaktiniai duomenys|susisiekti|kontaktinformācija|sazināties|kontaktandmed|võtta ühendust|контактні дані|зв'язатися|iletişim bilgileri|iletişime geçin)/i.test(normalized);
    case "processing_purposes":
      return /(?:purpose|purposes|why we process|we process|we use|zweck|zwecke|verarbeiten|verarbeitet|finalité|finalités|tratamos|finalidad|finalità|trattiamo|doeleinden|verwerken|cele|przetwarzamy|finalidade|finalidades|utilizamos|usamos)/i.test(normalized);
    case "legal_basis":
      return /(?:legal basis|lawful basis|legitimate interest|article 6|rechtsgrundlage|base légale|base jurídica|base legal|base giuridica|basi giuridiche|grondslag|podstawa prawna|bases legais|legítimo interesse)/i.test(normalized);
    case "recipients_or_vendor_categories":
      return /(?:recipients?|categories of recipients|service providers?|processors?|third parties|empfänger|webspace-provider|hosting-provider|dienstleister|destinataires|prestataires|destinatarios|proveedores|destinatari|fornitori|ontvangers|dienstverleners|odbiorcy|dostawcy|destinatários|prestadores de serviços|terceiros)/i.test(normalized);
    case "data_retention":
      return /(?:retention|retain|kept|storage period|how long|aufbewahrung|speichern|gespeichert|conservation|conservons|conserv(?:é|e|és|ées)|durée nécessaire|conservación|conservamos|conservazione|conserviamo|bewaren|bewaartermijn|przechowywania|przechowujemy|retenção|prazo de conservação|tempo necessário)/i.test(normalized);
    case "data_subject_rights":
      return hasSubstantiveRightsDisclosure(normalized) ||
        /(?:rights?|right to access|right to erasure|data subject|betroffenenrechte|recht auf|droits?|personnes concernées|derechos?|interesados|diritti?|interessati|rechten|betrokkenen|recht om bezwaar te maken|prawa|osób których dane dotyczą|direitos? do titular|direito de acesso|direito à eliminação)/i.test(normalized);
    case "international_transfers":
      return /(?:international transfer|outside (?:the )?(?:eea|eu|european union)|third countr|standard contractual|übermittlung|drittland|transfert|hors de|transferencia|fuera del|trasferiment|paesi terzi|doorgifte|buiten|transfer|poza|standardowe klauzule|transferências internacionais|fora do espaço econômico europeu|cláusulas contratuais padrão)/i.test(normalized);
    case "supervisory_authority":
      return /(?:supervisory authority|data protection authority|information commissioner['’]s office|lodge a complaint|aufsichtsbehörde|beschwerde|autorité de contrôle|plainte|autoridad de control|reclamación|autorità di controllo|reclamo|toezichthoudende autoriteit|klacht|organ nadzorczy|skarga|autoridade nacional de proteção de dados|reclamação|\banpd\b)/i.test(normalized);
    case "automated_decision_making_or_profiling":
      return /(?:automated decision|automated processing|profiling|solely automated|automatisierte entscheid|profiling|décision automatisée|profilage|decisiones automatizadas|elaboración de perfiles|decisioni automatizzate|profilazione|geautomatiseerde besluitvorming|profilering|zautomatyzowane podejmowanie decyzji|profilowanie|decisões automatizadas|tratamento automatizado|elaboração de perfis)/i.test(normalized);
    default:
      return false;
  }
}

const NON_PUBLIC_DIRECTORY_REQUEST = /(?:submit (?:a )?)?request to access non-public (?:RDDS|registration data directory service) data/giu;

export function hasSubstantiveRightsDisclosure(value: string) {
  // A third-party directory-access route is not a data subject's own access
  // right. Keep a separate personal-data right in the same passage eligible.
  const text = normalizeArticle13Whitespace(value).replace(NON_PUBLIC_DIRECTORY_REQUEST, " ");
  if (/\b(?:you|residents|consumers|individuals|data subjects) (?:also |may )?have (?:the |a )?right to review (?:the |your )?personal (?:data|information)\b/i.test(text)) return true;
  if (/\bright to withdraw (?:your )?consent\b/i.test(text) &&
      /\bprocessing of (?:your |the )?personal (?:data|information)\b/i.test(text)) return true;
  if (
    /\brights? to\s*:?[\s]*(?:request|obtain)\b.{0,100}\b(?:access|copy|correct|rectif\w*|delete|erase|restrict|portability)\b/i.test(text) ||
    /\byou (?:can|may) (?:request |obtain )?access your (?:personal )?(?:information|data)\b/i.test(text)
  ) {
    return true;
  }
  if (
    /\b(?:right to (?:access|delete|erasure|rectification|object|restrict|portability)|rights? to (?:access|delete|erasure|rectification|object|restrict|portability)|exercise (?:your )?rights|download a copy|export (?:your )?(?:data|information)|request to (?:remove|delete|access|correct))\b/i.test(text)
  ) {
    return true;
  }
  const exercisedRightCount = [
    /\b(?:access|review|obtain) (?:a copy of )?(?:your )?(?:personal )?(?:data|information|content)\b/i,
    /\b(?:download|export) (?:a copy of )?(?:your )?(?:personal )?(?:data|information|content)\b/i,
    /\b(?:delete|erase|remove) (?:your )?(?:personal )?(?:data|information|content)\b/i,
    /\b(?:correct|rectify|update) (?:your )?(?:personal )?(?:data|information)\b/i,
    /\b(?:restrict|object to) (?:the )?(?:processing|use)\b/i,
    /\bdata portability\b/i,
  ].filter((pattern) => pattern.test(text)).length;
  return exercisedRightCount >= 2 &&
    /\b(?:privacy|personal data|personal information|your data|your information|your account|content in your account|data subject)\b/i.test(text);
}

function hasMinimumPolicyProseQuality(value: string) {
  const text = normalizeArticle13Whitespace(value);
  if (text.length < 500) {
    return true;
  }
  const totalTokens = text.split(/\s+/).filter(Boolean).length;
  const alphabeticWordRatio = text.split(/\s+/).filter((token) => /^[\p{L}][\p{L}'-]{2,}$/u.test(token)).length / Math.max(totalTokens, 1);
  const sentenceCount = (text.match(/[.!?。！？](?:\s|$)?/g) ?? []).length;
  return alphabeticWordRatio >= 0.42 && sentenceCount >= 2;
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.filter((value): value is string => typeof value === "string" && value.trim().length > 0)));
}
