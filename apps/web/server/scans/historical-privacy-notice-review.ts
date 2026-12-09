import "server-only";
import { createHash } from "node:crypto";
import {
  classifyGdprTransparencyTopics,
  findBoundedRetentionCriterion,
  type PolicySurfaceObservation,
} from "@certscore/contracts";
import { isAfterAcceptForm, type CollectionSurfaceTableRow } from "../../lib/scans/collection-surface-table-row";

const RULE_IDS = [
  "DSE-002", "DSE-003", "DSE-004", "DSE-005", "DSE-006", "DSE-008",
  "DSE-009", "DSE-013", "DSE-014", "DSE-015", "DSE-016", "DSE-017",
] as const;
type RuleId = typeof RULE_IDS[number];
type Status = "passage_supported" | "ambiguous_association" | "artifact_unavailable" |
  "insufficient_retained_evidence" | "not_observed_with_sufficient_coverage" |
  "no_applicable_activity_established" | "reviewer_input_required";

export type HistoricalNoticeDocument = {
  surface: PolicySurfaceObservation;
  applicable: boolean;
  artifact: { id: string; path?: string; sha256: string; sizeBytes: number; uri: string } | null;
  artifactVerificationStatus?: string;
  text: string | null;
  limitations: string[];
};
export type HistoricalNoticeService = {
  label: string;
  aliases: string[];
  purpose: string;
  evidenceRef: string;
  unboundEvidenceRefs?: string[];
  uses: { evidenceRef: string; pageUrl: string; phase: string | null }[];
};
const ACTIVITY_RULE = { purpose: "DSE-004", legal_basis: "DSE-005", retention: "DSE-006", recipient: "DSE-014", legitimate_interest: "DSE-015" } as const;
type ActivityTopic = keyof typeof ACTIVITY_RULE;
type Passage = {
  documentId: string;
  start: number;
  end: number;
  text: string;
  section?: string;
  activityTopic?: ActivityTopic;
  recipient?: { kind: "named" | "category" | "general"; label: string };
  rightsRequest?: { email: string; handling: "phone_call_forwarded_to_business" };
};
type Answer = {
  subject: string;
  status: Status;
  reason: string;
  passages: Passage[];
  evidenceRefs?: string[];
  contactRole?: "controller" | "processor" | "dpo";
};
type Answers = Record<RuleId, Answer[]>;
type ActivityPassage = { subject: string; passage: Passage; fields?: Partial<Record<RuleId, string>> };
type ReviewDocument = { source: HistoricalNoticeDocument; passages: Passage[]; sections: Passage[]; tableRows: ActivityPassage[] };

const PROCESSING = /\b(?:we (?:use|process|collect|store|retain|share|disclose|transfer|send)|(?:your|the|personal) (?:data|details|information) (?:is|are|will be|that we)|(?:cookies|personal data) to)\b/i;
const PURPOSE = /\b(?:for the (?:sole )?purpose of|in order to|processed (?:solely |only )?to|(?:use|used|process|collect)\b[^.!?]{1,170}\b(?:to|for) (?:[a-z]+ing\b|(?:send|provide|respond|measure|deliver|protect|manage|analyse|analyze|record|personalize|operate|fulfil)\b)|for (?:marketing|analytics|advertising|security) purposes)\b/i;
const BASIS = /\b(?:legal basis|lawful basis|based on|acts? under|rel(?:y|ies) on|art(?:icle)?\.?\s*6\s*\(1\)(?=\s))\b|\b(?:consent|performance of a contract|legitimate interests?|legal obligation) is (?:our|the) (?:legal|lawful) basis\b/i;
const BASIS_VALUE = /\b(?:consent|contract|legitimate interests?|legal obligation|vital interests?|public (?:interest|task)|art(?:icle)?\.?\s*6\s*\(1\)\s*(?:1\s*)?(?:lit\.?\s*)?\(?[a-f]\b)/i;
const INTEREST = /\b(?:our (?:specific )?legitimate interest (?:is|in)|(?:our|the) legitimate interests?\b.{0,160}\b(?:as we|consists? in|namely))\s+.{8,}/i;
const LEGITIMATE_BASIS = /\b(?:based on|rely on|(?:legal|lawful) basis\s*(?:is|:)?)\s+(?:our\s+)?legitimate interests?\b|\bart(?:icle)?\.?\s*6\s*\(1\)\s*(?:1\s*)?(?:lit\.?\s*)?\(?f\b/i;
const CONSENT_BASIS = /\b(?:based on|rely on|(?:legal|lawful) basis\s*(?:is|:)?)\s+(?:your\s+)?(?:express\s+)?consent\b|\bart(?:icle)?\.?\s*6\s*\(1\)\s*(?:1\s*)?(?:lit\.?\s*)?\(?a\b/i;
const NEWSLETTER_CONSENT_BASIS = /^Our lawful basis for processing your data is your consent\b/i;
const RECIPIENT = /\b(?:(?:we (?:share|disclose|transfer|send|provide)|(?:shared|disclosed|transferred|sent|passed|provided))\b[^.!?]{1,135}\b(?:with|to)\s+[\p{L}]|(?:employees|providers|processors|authorities|recipients)\b[^.!?]{0,90}\b(?:have access|receive|process)\b|we (?:engage|use) (?:the |a |an )?(?:order |data )?processor\s+[\p{L}][^.!?]{1,80}\bto\s+[\p{L}])/iu;
const WITHDRAWAL = /\b(?:(?:withdraw|revoke)\s+(?:your |the )?consent\b[^.!?]{0,100}\bat any time|at any time\b[^.!?]{0,100}\b(?:withdraw|revoke)\s+(?:your |the )?consent)\b/i;
const CONSENT_BASIS_WITHDRAWAL = /\bconsent, which you can (?:withdraw|revoke) at any time\b/i;
const WITHDRAWAL_ROUTE_CONTINUATION = /^(?:All you need to do is send us an informal e-mail|Please make the appropriate settings via our banner)\.$/i;
const IMAGE_USE_WITHDRAWAL = /\b(?:remove or stop using|stop using) your images upon request\b/i;
const COMPLAINT = /\bright to (?:lodge|file|submit|make|bring) (?:a |your )?complaint\b[^.!?]{0,140}\b(?:supervisory|data (?:privacy|protection)) authority\b/i;
const EEA_CONTROLLER_CONTACT = /(?:^|(?<=[.!?] ))(?!No |Not |Neither )[\p{Lu}][\p{L}&’'-]*(?: [\p{Lu}][\p{L}&’'-]*){0,6} is the [Dd]ata [Cc]ontroller of all personal (?:information|data) collected in the (?:EEA|European Economic Area)(?:, except where a supplemental policy says otherwise)?\. If you have questions about or need further information concerning the legal basis for any specific processing activity or which to contact the [Dd]ata [Cc]ontroller, please contact at [\w.+%-]+@\s?[\w.-]+\.[a-zA-Z]{2,}\./gu;
const PROMOTION_PURPOSE = /\bWe (?:may )?use contact information provided to us through our promotions website to (?:provide|deliver) the (?:prize(?: or give ?away)?|give ?away) for the promotion\./gi;
const PROMOTION_RETENTION = /^ Once the promotion is over, we delete that information from our systems\./i;
const REQUESTED_SERVICE_RETENTION = /\bWe retain your personal (?:information|data) for the period necessary to:\s*provide you with the services you have requested of us(?:,(?:e\.g\.|[^.!?\n]){0,390})?\./gi;
const GOVERNING_EEA_INTEREST = /(?<=\bwe will collect personal (?:information|data) from you only where we have your consent to do so,[^.!?]{0,190}\bor )where the processing is in our legitimate interests\s*\(\s*such as processing for administrative purposes, preventing fraud or criminals? acts and in support of information security\) and not overridden by your data protection interests or fundamental rights and freedoms\./gi;
const EMAIL = /[\w.+%-]+@[\w.-]+\.[a-z]{2,}\b/gi;
const CONTACT = /\b(?:e-?mail|phone|tel\.?\s*:|postal address)\b|[\w.+%-]+@[\w.-]+\.[a-z]{2,}\b/i;
const DPO = /\b(?:data protection officer|dpo)\b/i;
const PROCESSOR = /\b(?:data |order )?processors?\b/i;
const CONTROLLER = /\b(?:data controller|controller pursuant to|controller (?:is|contact)|joint controllers?)\b/i;
const RIGHTS = {
  access: /\b(?:right (?:of|to) access|right to (?:obtain|receive) (?:a copy of|information about)|request access to)\b/i,
  rectification: /\b(?:right (?:of|to) rectification|right to (?:request )?(?:the )?correction|request (?:the )?(?:correction|rectification)|request access to or corrections? to your personal (?:data|information))\b/i,
  erasure: /\b(?:right (?:of|to) erasure|right to (?:request )?(?:the )?(?:deletion|erasure)|request access to or deletion of your personal (?:data|information)|(?:correction|rectification) or (?:deletion|erasure) of)\b/i,
  restriction: /\b(?:right to (?:request )?(?:the )?restriction|right to restrict processing)\b/i,
  objection: /\bright to object\s+to\s+(?:the |our )?(?:processing|collection|direct marketing)\b/i,
  portability: /\b(?:right to (?:data )?portability|right to have data.{0,145}(?:handed over|transmitted|transferred))\b/i,
};
const ROUTED_RIGHTS = new Set(["access", "rectification", "erasure"]);
const RIGHTS_REQUEST_HEADING = "Your choices and requests";
const RIGHTS_REQUEST_SECTION = /^To ask what we hold about you, to correct it, or to have it deleted, write to ([\w.+%-]+@[\w.-]+\.[a-z]{2,})\. If your request concerns a phone call, tell us the number called and the approximate date and time, and we will pass it to the business that made or received the call\. We can delete call content before the 7-day period ends on request, but we must keep the do-not-call entry and the 5-year call record where the law requires\.$/i;
const TRUNCATION = /\s*\[Policy surface text truncated by (?:CertScore(?:\.ai)? )?artifact retention budget\.\]\s*$/i;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const NEWSLETTER = /\bnewsletters?\b/i;
const SIGNUP_TITLE = /\b(?:sign[\s-]*up|subscribe|subscriptions?)\b/i;
const NEWSLETTER_DELIVERY = /(?:^|[.!?]\s+)(?:(?:\([ivxlcdm]+\)\s+)?Newsletters?\s+)?(We (?:use|engage)\b[^.!?]{1,200}\bto (?:deliver|send) (?:our |the |your )?(?:(?:daily|weekly|bi-weekly|monthly|quarterly|or) )*(?:e-)?newsletters?\.)$/i;
const NEWSLETTER_SIGNUP = /^If you (?:sign up for|subscribe to) (?:our |the )?(?:e-)?newsletters?,\s+we (?:collect|store|use|process)\b[^.!?]{1,220}\be-?mail address\b[^.!?]{0,100}\bfor this purpose\.$/i;
const DIRECT_CONTACT_CHANNELS = /^(?:Requests? by e-?mail, telephone or fax )?If you contact us by e-?mail, telephone or fax,/i;
const TRANSFER_CONTEXT = /\b(?:outside|abroad|other countr(?:y|ies)|international(?:ly| (?:data )?transfers?)|overseas|cross-border)\b/i;
const TRANSFER_MECHANISM = /\b(?:standard contractual clauses|adequacy (?:decisions?|regulations?)|binding corporate rules|data (?:privacy framework|bridge|transfer agreements?)|explicit consent)\b/i;
const GENERIC_TRANSFER_SAFEGUARDS = /\b(?:legal|appropriate|adequate) safeguards\b/i;

function passage(documentId: string, text: string, start: number, end: number, section?: string): Passage {
  return { documentId, start, end, text: text.slice(start, end), ...(section ? { section } : {}) };
}

function locateUnique(text: string, part: string) {
  const start = text.indexOf(part);
  return start >= 0 && text.indexOf(part, start + 1) === -1 ? start : -1;
}

function readDocument(source: HistoricalNoticeDocument): ReviewDocument {
  const { surface } = source;
  const text = (source.text ?? "").replace(TRUNCATION, "");
  const documentId = surface.observationId;
  const truncated = surface.documentTextCoverage?.status === "truncated" || text !== source.text;
  const passages = [...text.matchAll(/\S[\s\S]*?(?:(?<!\b(?:Art|Dr|Mr|Ms|No|Tel|e\.g))\.(?=\s+(?:[A-Z]|\d+\.))|[!?](?=\s)|(?=\r?\n)|$)/g)]
    .filter(match => !truncated || match.index + match[0].length < text.length)
    .map(match => passage(documentId, text, match.index, match.index + match[0].trimEnd().length));
  const retainedSections = (surface.retainedPolicySections ?? []).filter(section =>
    [surface.finalUrl, surface.normalizedUrl, surface.url].includes(section.sourceUrl) &&
    !!section.evidenceTextSha256 && digest(section.textExcerpt) === section.evidenceTextSha256 && !!section.textExcerpt);
  const sections = retainedSections.flatMap(section => {
    const start = locateUnique(text, section.textExcerpt);
    const end = start + section.textExcerpt.length;
    if (start < 0 || (truncated && end >= text.length)) return [];
    return [passage(documentId, text, start, end, section.heading)];
  });
  const tableRows = retainedSections.flatMap(section => {
    if (section.extractionMethod !== "html_table_row" || section.extractionState !== "complete") return [];
    const cells = [...section.textExcerpt.matchAll(/(?:^|\. )(Activity|Processing activity|Purpose\/activity|Purpose|Legal basis|Lawful basis|Retention(?: period)?|Storage period|Recipients?|Recipient categories|Legitimate interest|Consent withdrawal):\s*(.*?)(?=\. (?:Activity|Processing activity|Purpose\/activity|Purpose|Legal basis|Lawful basis|Retention(?: period)?|Storage period|Recipients?|Recipient categories|Legitimate interest|Consent withdrawal):|$)/gi)];
    const activity = cells[0]?.[1]?.toLowerCase();
    const subject = cells[0]?.[2];
    if (!subject || !activity || !["activity", "processing activity", "purpose/activity"].includes(activity) || cells.length < 2) return [];
    const headings = new Set(cells.map(cell => cell[1]!.toLowerCase()));
    if (headings.size !== cells.length) return [];
    // Verify the ordered cell contents against the retained flattened artifact.
    // Column labels injected by the HTML extractor stay in the structural record.
    const rowText = cells.map(cell => cell[2]).join(" ");
    const exact = locateUnique(text, rowText);
    const labeled = locateUnique(text, section.textExcerpt);
    const start = exact < 0 ? labeled : exact;
    const end = start + (exact < 0 ? section.textExcerpt : rowText).length;
    if (start < 0 || (truncated && end >= text.length)) return [];
    const fields: ActivityPassage["fields"] = {};
    const fieldNames: [RuleId, RegExp][] = [
      ["DSE-004", /^purpose$/i], ["DSE-005", /^(?:legal|lawful) basis$/i],
      ["DSE-006", /retention|storage period/i], ["DSE-014", /^recipient/i],
      ["DSE-015", /^legitimate interest$/i], ["DSE-016", /^consent withdrawal$/i],
    ];
    for (const [id, rule] of fieldNames) {
      const cell = cells.find(candidate => rule.test(candidate[1]!));
      if (cell?.[2]) fields[id] = cell[2];
    }
    return [{ subject, fields, passage: passage(documentId, text, start, end, section.heading) }];
  });
  return { source, passages, sections, tableRows };
}

/** Match the complete request instructions as one unit, including the conditional handoff. */
function rightsRequestPassage(document: ReviewDocument): Passage | undefined {
  const { source } = document;
  if (!source.artifact || source.artifactVerificationStatus !== "verified") return undefined;
  const sections = source.surface.retainedPolicySections?.filter(section =>
    section.heading === RIGHTS_REQUEST_HEADING && section.extractionMethod === "html_heading_hierarchy" &&
    section.extractionState === "complete");
  if (sections?.length !== 1) return undefined;
  // readDocument has already checked the section's URL, digest and unique alignment in the artifact.
  const located = document.sections.find(section =>
    section.section === RIGHTS_REQUEST_HEADING && section.text === sections[0]?.textExcerpt);
  const email = located?.text.match(RIGHTS_REQUEST_SECTION)?.[1];
  return located && email ? { ...located, rightsRequest: { email, handling: "phone_call_forwarded_to_business" } } : undefined;
}

function answer(subject: string, status: Status, reason: string, passages: Passage[] = [], evidenceRefs?: string[]): Answer {
  return { subject, status, reason, passages, ...(evidenceRefs?.length ? { evidenceRefs } : {}) };
}

function references(passages: Passage[]) {
  return [...new Map(passages.map(row => [`${row.documentId}:${row.start}:${row.end}`, row])).values()];
}

function containsName(text: string, name: string) {
  if (name.trim().length < 3) return false;
  const literal = name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, "iu").test(text);
}

function excludesAssertion(text: string) {
  return /\b(?:do(?:es)? not|never|is not|are not|no right|not entitled to|not (?:processed|used|kept|shared|retained)|refuse|whether)\b/i.test(text);
}

function activitySections(document: ReviewDocument): ActivityPassage[] {
  const { surface } = document.source;
  const htmlHeadings = new Set((surface.retainedPolicySections ?? [])
    .filter(section => section.extractionMethod === "html_heading_hierarchy").map(section => section.heading));
  const headings = document.sections.filter(row => row.section && htmlHeadings.has(row.section) &&
    !/\b(?:right|access|data privacy|data protection|controller|overview|general|policy|miscellaneous)\b/i.test(row.section) &&
    /\b(?:contact|requests?|enquir(?:y|ies)|newsletter|appointment|tracking|analytics|host(?:ing)?|server logs?|recruitment|registration|applications?|orders?|payment|account|form|subscription|download|cookies?|advertising)\b/i.test(row.section));
  const explicit = document.passages.flatMap(row => {
    const subject = row.text.match(/^(?:For|When you use) (?:the |our |your )?([^,.:;]{3,90}),\s+(?=(?:we|your|the)\b)/i)?.[1];
    return subject && !/^(?:these|those|such|this|all other)\b/i.test(subject) ? [{ ...row, section: subject }] : [];
  });
  return [...headings, ...explicit].flatMap(row => row.section ? [{ subject: row.section, passage: row }] : [])
    .concat(document.tableRows);
}

function governingActivityClauses({ source }: ReviewDocument): ActivityPassage[] {
  const text = source.text ?? "";
  const subject = "Website promotions";
  const promotions = [...text.matchAll(PROMOTION_PURPOSE)].slice(0, 4).flatMap(match => {
    const start = match.index;
    const end = start + match[0].length;
    const retention = PROMOTION_RETENTION.exec(text.slice(end, end + 100));
    return [
      { subject, passage: { ...passage(source.surface.observationId, text, start, end), activityTopic: "purpose" as const } },
      ...(retention ? [{ subject, passage: {
        ...passage(source.surface.observationId, text, end + 1, end + retention[0].length), activityTopic: "retention" as const,
      } }] : []),
    ];
  });
  const matchClaim = (pattern: RegExp, subject: string, topics: ActivityTopic[]): ActivityPassage[] =>
    [...text.matchAll(pattern)].slice(0, 1).flatMap(match => topics.map(activityTopic => ({
      subject,
      passage: { ...passage(source.surface.observationId, text, match.index, match.index + match[0].length), activityTopic },
    })));
  return [
    ...promotions,
    ...matchClaim(REQUESTED_SERVICE_RETENTION, "Delivery of requested services", ["retention"]),
    ...matchClaim(GOVERNING_EEA_INTEREST, "Administration, fraud prevention and information security", ["legal_basis", "legitimate_interest"]),
  ];
}

/** Recover exact claims from bounded, named subsections in flattened text. */
function newsletterAndSearchActivities(document: ReviewDocument) {
  const text = document.source.text ?? "";
  const headings = [...text.matchAll(/(?:^|(?<=[.!?]\s)|(?<=\n))\([ivxlcdm]+\)\s+(?=[A-Z])/g)];
  const delivery = newsletterSignupPassages(document);
  return headings.flatMap((heading, index) => {
    const start = heading.index + heading[0].length;
    const end = headings[index + 1]?.index;
    if (end === undefined || end - start > 1600) return [];
    const section = text.slice(start, end);
    if (/[.!?]\s+\d+\.\s*(?:\d+\s+)?[A-Z]/.test(section)) return [];

    const cite = (activityTopic: ActivityTopic, pattern: RegExp) => {
      const matches = [...section.matchAll(pattern)];
      const match = matches[0];
      if (matches.length !== 1 || !match) return [];
      const offset = start + match.index;
      return [{ ...passage(document.source.surface.observationId, text, offset, offset + match[0].length), activityTopic }];
    };
    if (/^Newsletter\s+(?=We (?:use|engage)\b)/i.test(section)) {
      const purposes = delivery.filter(item => item.start >= start && item.end <= end);
      if (purposes.length !== 1) return [];
      const purpose = purposes[0]!;
      const provider = purpose.text.match(/^We (?:use|engage) a third-party provider, ([\p{Lu}][\p{L}\p{N}'’-]{2,40}(?: [\p{Lu}][\p{L}\p{N}'’-]{1,30}){0,3}), to /u)?.[1];
      const role = text.slice(purpose.end, end).match(/^(\s+)(Your data is processed by ([^.!?]{3,100}) on our behalf\.)/);
      const recipient = provider && role?.[3] === provider
        ? [{ ...passage(purpose.documentId, text, purpose.end + role[1]!.length, purpose.end + role[0].length),
          activityTopic: "recipient" as const, recipient: { kind: "named" as const, label: provider } }]
        : [];
      return [{ subject: "Newsletter subscriptions", passages: [
        { ...purpose, activityTopic: "purpose" as const },
        ...recipient,
        ...cite("legal_basis", /\bOur lawful basis for processing your data is your consent(?:, which you can withdraw\b[^.!?]{1,300})?\./gi),
        ...cite("retention", /\bWe retain your subscription data until you unsubscribe, or after \d{1,2} years? of ina\s*ctivity\./gi),
      ] }];
    }
    if (!/^Search Engine\s+(?=Our website uses\b)/i.test(section)) return [];
    const purposes = cite("purpose", /\bSearch queries are processed only to deliver relevant results(?: and are not stored in a way that identifies you personally)?\./gi);
    if (!purposes.length) return [];
    return [{ subject: "Search Engine", passages: [
      ...purposes,
      ...cite("retention", /\bGA4 automatically deletes search-related event data after \d{1,2} months?\./gi),
    ] }];
  });
}

/** Read only the reviewed, bounded layouts in verified governing text. */
function scopedLegitimateInterestActivities(document: ReviewDocument): ActivityPassage[] {
  const text = document.source.text!;
  const rows = document.sections.flatMap((section): ActivityPassage[] => {
    const cite = (subject: string, match: RegExpMatchArray, activityTopic: ActivityTopic, heading: string): ActivityPassage => {
      const start = section.start + match.index!;
      return { subject, passage: { ...passage(section.documentId, text, start, start + match[0].length, heading), activityTopic } };
    };
    if (/^Request by e-mail, telephone or fax If you contact us by e-mail, telephone or fax,/.test(section.text)) {
      const purpose = section.text.match(/^Request by e-mail, telephone or fax If you contact us by e-mail, telephone or fax,[^.!?]+for the purpose of processing your request\./);
      const basis = section.text.match(/(?<=\. We will not pass on this data without your consent\. )The processing of this data is based on Art\. 6 \(1\) lit\. b GDPR if your request is related to the performance of a contract or is necessary for the implementation of pre-contractual measures\. In all other cases, the processing is based on your consent \(Art\. 6 \(1\) lit\. a GDPR\) and\/or on our legitimate interests \(Art\. 6 \(1\) lit\. f GDPR\)(?:, as we have a legitimate interest in effectively processing the enquiries addressed to us)?\./);
      if (!purpose || !basis) return [];
      const subject = "Requests by email, telephone or fax";
      const heading = "Request by e-mail, telephone or fax";
      return [cite(subject, purpose, "purpose", heading), cite(subject, basis, "legal_basis", heading),
        ...(basis[0].endsWith("effectively processing the enquiries addressed to us.")
          ? [cite(subject, basis, "legitimate_interest", heading)] : [])];
    }

    // The retained table is flattened. Require the column order, first row and
    // following row boundary before attributing the first row's basis.
    const basis = section.text.match(/Note that we may process your personal data for more than one lawful ground depending on the specific purpose for which we are using your data\. Please contact us if you need details about the specific legal ground we are relying on to process your personal data where more than one ground has been set out in the table below\. Purpose\/Activity Type of data Lawful basis for processing including basis of legitimate interest To provide you with a quote \(for insurance or travel\) and to register you as a new customer Identity Contact Performance of a contract with you Necessary for our legitimate interests(?= For Ageas to do the following in relation to home or motor insurance products)/);
    if (!basis) return [];
    const subject = "Insurance or travel quotes and new-customer registration";
    const heading = "How we use your personal data";
    const purpose = section.text.match(/To provide you with a quote \(for insurance or travel\) and to register you as a new customer(?= Identity Contact Performance of a contract with you)/);
    return [...(purpose ? [cite(subject, purpose, "purpose", heading)] : []), cite(subject, basis, "legal_basis", heading)];
  });
  return [...new Map(rows.map(row => [`${row.passage.start}:${row.passage.activityTopic}`, row])).values()];
}

function governingRecipientDisclosures({ source, passages }: ReviewDocument): Answer[] {
  const supported: Answer[] = [];
  for (const [index, row] of passages.entries()) {
    const supplier = row.text.match(/^We (?:also )?work with (?:a large number of )?(suppliers who provide products and delivery services) to us\.$/i);
    const next = passages[index + 1];
    if (supplier?.[1] && next && /^\s+$/.test(source.text!.slice(row.end, next.start)) &&
        /^We will only provide these companies with the information they need to deliver the service we have engaged them for and they are prohibited from using that information for any other purpose\.$/i.test(next.text)) {
      supported.push(answer("Product delivery", "passage_supported",
        "The notice describes what information the suppliers receive and limits its use to the service they were engaged to deliver.",
        [{ ...passage(row.documentId, source.text!, row.start, next.end), recipient: { kind: "category", label: supplier[1] } }]));
    }
    const general = row.text.match(/^(?:WITH THIRD PARTIES )?(?<statement>We (?:may )?share your personal (?:data|information) with (?<category>third[- ]party service providers)\.)$/i)?.groups ??
      row.text.match(/^(?:Data Processors )?(?<statement>We use (?<category>trusted third parties) to process personal data on our behalf\.)$/i)?.groups ??
      row.text.match(/^(?<statement>Whenever we share personal information about our customers or visitors to our website with our (?<category>service providers), we will put in place contracts which require the service provider to protect the information and keep it secure\.)$/i)?.groups;
    if (general?.statement && general.category) {
      const quote = passage(row.documentId, source.text!, row.end - general.statement.length, row.end);
      supported.push(answer("Activity not specified", "passage_supported",
        "The notice describes these recipients in general terms. The activity assignment requires review.",
        [{ ...quote, recipient: { kind: "general", label: general.category } }]));
    }
  }
  return supported;
}

function retainedDpoContacts(docs: ReviewDocument[]) {
  return docs.flatMap(({ source }) => {
    const text = (source.text ?? "").replace(TRUNCATION, "");
    return [...text.matchAll(/\b(?:data protection officer|dpo)\b/gi)].flatMap(role => {
      // Only a direct role label followed by an endpoint or a named contact.
      const lead = text.slice(Math.max(0, role.index - 45), role.index);
      if (/\b(?:not (?:the |our )?|former |example of (?:a |the )?)$/i.test(lead)) return [];
      const after = text.slice(role.index + role[0].length, role.index + role[0].length + 150);
      const address = after.match(/^\s*(?:(?:is|contact)\s+|[:–-]\s*)?(?:(?:Dr\.?\s+)?[\p{Lu}][\p{L}'’-]+(?:\s+[\p{Lu}][\p{L}'’-]+){0,3},\s*)?(?:[Ee]-?[Mm]ail\s*:\s*)?([\w.+%-]+@[\w.-]+\.[A-Za-z]{2,})\b/u);
      if (!address?.[1] || /\b(?:sales|support|processor|controller)\b/i.test(address[0].split("@")[0] ?? "")) return [];
      const end = role.index + role[0].length + address[0].length;
      if (source.surface.documentTextCoverage?.status === "truncated" && end >= text.length) return [];
      return [{ address: address[1], passage: passage(source.surface.observationId, text,
        role.index, end, "DPO contact") }];
    });
  });
}

export function buildHistoricalPrivacyNoticeReview(input: {
  scanId: string;
  documents: HistoricalNoticeDocument[];
  governingDocumentId?: string;
  governingTransferExcerpts?: string[];
  coverageIssues: string[];
  completeTopicIds: RuleId[];
  services: HistoricalNoticeService[];
  forms: { rows: CollectionSurfaceTableRow[]; passiveStatus: string; afterAcceptStatus: string };
  customerProfile?: "sits";
}) {
  const docs = input.documents.filter(row => row.applicable && row.text).map(readDocument);
  const passages = docs.flatMap(doc => doc.passages);
  const sections = docs.flatMap(doc => doc.sections);
  const all = [...sections, ...passages];
  let transferDisclosure: Answer[] | undefined;
  const governing = input.documents.find(doc => doc.applicable && doc.surface.observationId === input.governingDocumentId);
  if (governing && (!governing.text || !governing.artifact)) {
    transferDisclosure = [answer("Governing privacy notice", "artifact_unavailable",
      "The original governing privacy notice text could not be verified for this scan.")];
  }
  const topics = docs.flatMap(({ source, passages }) => {
    const matches = classifyGdprTransparencyTopics({ text: source.text, maxMatches: 64 }).matches;
    return matches.flatMap(match => {
      const excerpt = match.evidenceExcerpt.trim();
      const exact = excerpt && locateUnique(source.text!, excerpt);
      if (source === governing && source.artifact && match.topic === "international_transfers" &&
          (match.matchStrength === "direct" || match.matchStrength === "equivalent") &&
          typeof exact === "number" && exact >= 0) {
        transferDisclosure = transferPassageAnswers(source, passages, exact, exact + excerpt.length, input.governingTransferExcerpts ?? []);
      }
      const located = typeof exact === "number" && exact >= 0
        ? passages.find(row => row.start <= exact && row.end >= exact + excerpt.length) ??
          sections.find(row => row.start <= exact && row.end >= exact + excerpt.length)
        : undefined;
      return located ? [{ topic: match.topic, matchedLocale: match.matchedLocale,
        strength: match.matchStrength, passage: located }] : [];
    });
  });
  const results = Object.fromEntries(RULE_IDS.map(id => [id, []])) as unknown as Answers;
  const fallback = (id: RuleId, subject: string, candidates: Passage[] = [], reason?: string) => {
    if (candidates.length) return answer(subject, "ambiguous_association",
      reason ?? "The retained wording leaves the required relationship unresolved.", references(candidates));
    if (input.documents.some(row => row.applicable && !row.text && row.artifactVerificationStatus !== "verified"))
      return answer(subject, "artifact_unavailable", "An applicable governing text artifact could not be retrieved or verified.");
    if (input.coverageIssues.length === 0 && input.completeTopicIds.includes(id))
      return answer(subject, "not_observed_with_sufficient_coverage", "No matching passage was found in the adequately covered retained text for this check.",
        [], docs.map(doc => `policy-surface:${doc.source.surface.observationId}`));
    return answer(subject, "insufficient_retained_evidence", "The retained capture cannot establish the absence of this wording.");
  };
  const positive = (subject: string, why: string, found: Passage[], refs?: string[]) =>
    answer(subject, "passage_supported", why, references(found), refs);

  const controllerSections = sections.filter(row => CONTROLLER.test(row.section ?? "") && CONTACT.test(row.text) &&
    !DPO.test(row.text) && !PROCESSOR.test(row.text));
  const explicitControllers = passages.filter(row => /\b(?:the |our )?(?:data )?controller (?:is|:)\s*\w/i.test(row.text) &&
    CONTACT.test(row.text) && !DPO.test(row.text) && !PROCESSOR.test(row.text) && !excludesAssertion(row.text));
  const governingDocument = docs.find(doc => doc.source === governing);
  const governingText = governingDocument?.source.text ?? "";
  const joinedController = governingDocument?.source.artifactVerificationStatus === "verified" &&
    governingDocument.source.artifact &&
    governingDocument.source.surface.documentTextCoverage?.status === "complete" ?
    [...governingText.matchAll(EEA_CONTROLLER_CONTACT)].slice(0, 1).map(match =>
      passage(governingDocument.source.surface.observationId, governingText, match.index, match.index + match[0].length)) : [];
  const controllers = references([...controllerSections, ...explicitControllers, ...joinedController]);
  results["DSE-002"] = [controllers.length
    ? { ...positive("Controller identity and stated contact details", "The retained controller wording identifies the party and gives its contact details.", controllers), contactRole: "controller" }
    : fallback("DSE-002", "Controller identity and stated contact details", all.filter(row => CONTROLLER.test(row.text)).slice(0, 6))];
  const roleContacts = [
    ...all.filter(row => PROCESSOR.test(row.text) && CONTACT.test(row.text))
      .map(row => ({ role: "processor" as const, passage: row })),
  ].filter(row => !CONTROLLER.test(row.passage.text) && !DPO.test(row.passage.text));

  const rightsRequest = governingDocument && rightsRequestPassage(governingDocument);
  for (const [right, pattern] of Object.entries(RIGHTS)) {
    if (rightsRequest && ROUTED_RIGHTS.has(right)) {
      results["DSE-003"].push(positive(right, "The quoted instructions describe how to request this right.", [rightsRequest]));
      continue;
    }
    const supporting = passages.filter(row => pattern.test(row.text) && !excludesAssertion(row.text) &&
      /\b(?:you|your|data subjects?|personal data|information about)\b/i.test(row.text));
    const related = all.filter(row => pattern.test(row.text)).slice(0, 8);
    results["DSE-003"].push(supporting.length
      ? positive(right, "The text grants or describes this right in the quoted context.", supporting)
      : fallback("DSE-003", right, related));
  }

  const scopedActivities = new Map(docs.map(doc => [doc, newsletterAndSearchActivities(doc)]));
  const activities = new Map<string, { subject: string; rows: ActivityPassage[] }>();
  for (const row of docs.flatMap(doc => [
    ...activitySections(doc),
    ...(scopedActivities.get(doc) ?? []).flatMap(activity => activity.passages.map(passage => ({ subject: activity.subject, passage }))),
    ...(doc.source === governing && doc.source.artifact ? [
      ...scopedLegitimateInterestActivities(doc),
      ...(doc.source.artifactVerificationStatus === "verified" &&
        doc.source.surface.documentTextCoverage?.status === "complete" ? governingActivityClauses(doc) : []),
    ] : []),
  ])) {
    const key = `${row.passage.documentId}:${row.subject.toLowerCase()}`;
    const existing = activities.get(key);
    if (existing) existing.rows.push(row);
    else activities.set(key, { subject: row.subject, rows: [row] });
  }
  const activityRules = [
    ["DSE-004", "Processing purpose", PURPOSE],
    ["DSE-005", "Legal basis", BASIS],
    ["DSE-006", "Retention period or criterion", /\b(?:retain\w*|stored|kept|delet\w*|retention)\b/i],
    ["DSE-014", "Recipients or recipient categories", RECIPIENT],
    ["DSE-015", "Article 6(1)(f) interest", INTEREST],
    ["DSE-016", "At-any-time consent withdrawal", WITHDRAWAL],
  ] as const;
  for (const [id, label, pattern] of activityRules) {
    const reviewedOnly = (activity: { rows: ActivityPassage[] }) => activity.rows.every(row => row.passage.activityTopic);
    const eligible = [...activities.values()].filter(activity => {
      if (reviewedOnly(activity)) {
        const legitimateBasis = activity.rows.some(({ passage }) => passage.activityTopic === "legal_basis" &&
          (LEGITIMATE_BASIS.test(passage.text) ||
            /\b(?:necessary for|the processing is in) our legitimate interests\b/i.test(passage.text)));
        if (id === "DSE-015") return legitimateBasis;
        if (legitimateBasis) return id === "DSE-004" || id === "DSE-005";
        if (id === "DSE-016") return activity.rows.some(({ passage }) =>
          passage.activityTopic === "legal_basis" &&
          (CONSENT_BASIS.test(passage.text) || NEWSLETTER_CONSENT_BASIS.test(passage.text)));
        return Object.values(ACTIVITY_RULE).some(rule => rule === id);
      }
      if (id === "DSE-015") return activity.rows.some(({ passage, fields }) => LEGITIMATE_BASIS.test(fields?.["DSE-005"] ?? passage.text) ||
        Boolean(fields?.["DSE-005"] && /\blegitimate interests?\b/i.test(fields["DSE-005"])));
      if (id === "DSE-016") return activity.rows.some(({ passage, fields }) => CONSENT_BASIS.test(fields?.["DSE-005"] ?? passage.text) ||
        Boolean(fields?.["DSE-005"] && /\bconsent\b/i.test(fields["DSE-005"])));
      return true;
    });
    const matches = (row: Passage) => {
      if (!pattern.test(row.text)) return false;
      if (id === "DSE-005") return BASIS_VALUE.test(row.text) && !/\b(?:following|possible|various) (?:legal bases|lawful bases|legal basis)\b/i.test(row.text);
      if (id === "DSE-006") return Boolean(findBoundedRetentionCriterion(row.text) ||
        /\b(?:retain\w*|stor\w*|kept|keep|delet\w*|remain with us)\b[^.!?]{0,140}\b(?:\d+\s+(?:days?|weeks?|months?|years?)|until\b[^.!?]{4,100})\b/i.test(row.text));
      return true;
    };
    const matchingActivity = ({ passage, fields }: ActivityPassage) => {
      if (id === "DSE-016" && passage.activityTopic === "legal_basis") {
        return WITHDRAWAL.test(passage.text) || CONSENT_BASIS_WITHDRAWAL.test(passage.text);
      }
      if (passage.activityTopic) return ACTIVITY_RULE[passage.activityTopic] === id;
      if (!fields) {
        // Test each sentence inside a source-bound activity section. One broad
        // section may contain a negated transfer alongside an affirmative one.
        return passage.text.split(/(?<=[.!?])\s+(?=[A-Z])/).some(clause =>
          matches({ ...passage, text: clause }) && (id !== "DSE-014" || !excludesAssertion(clause)));
      }
      const value = fields[id];
      if (!value || /^(?:-|—|none|n\/?a|not applicable)$/i.test(value)) return false;
      if (id === "DSE-005") return BASIS_VALUE.test(value);
      if (id === "DSE-006") return /\b(?:\d+\s+(?:days?|weeks?|months?|years?)|until\s+[\p{L}]|as long as\s+[\p{L}])/iu.test(value);
      if (id === "DSE-015") return /\b(?:protect\w*|prevent\w*|secur\w*|operat\w*|respond\w*|detect\w*|defend\w*|enforc\w*|maintain\w*|ensur\w*|improv\w*)\b\s+.{4,}/i.test(value);
      if (id === "DSE-016") return WITHDRAWAL.test(value);
      return true;
    };
    const governingDoc = id === "DSE-014" ? docs.find(doc => doc.source === governing) : undefined;
    const recipientDisclosures = governingDoc?.source.artifact ? governingRecipientDisclosures(governingDoc) : [];
    const unmatched = references(all.filter(row => {
      if (!matches(row)) return false;
      if (recipientDisclosures.some(disclosure => disclosure.passages.some(quote =>
        quote.documentId === row.documentId && quote.start <= row.start && row.end <= quote.end))) return false;
      if (id === "DSE-015" && eligible.some(activity => activity.rows.some(({ passage: quote }) =>
        quote.activityTopic === "legitimate_interest" && quote.documentId === row.documentId &&
        row.start <= quote.start && quote.end <= row.end &&
        !INTEREST.test(row.text.slice(0, quote.start - row.start)) &&
        !INTEREST.test(row.text.slice(quote.end - row.start))))) return false;
      return !eligible.some(activity => activity.rows.some(candidate =>
        candidate.passage.documentId === row.documentId && candidate.passage.start <= row.start &&
        candidate.passage.end >= row.end && matchingActivity(candidate)));
    })).slice(0, 12);
    results[id] = eligible.map(activity => {
      const supporting = activity.rows.filter(matchingActivity).map(row => row.passage);
      if (supporting.length) return positive(activity.subject,
        `${label} appears in the same explicit activity clause or in a verified retained heading or table row.`, supporting);
      if (id === "DSE-015" && reviewedOnly(activity)) {
        return answer(activity.subject, "ambiguous_association",
          "The notice cites legitimate interests for this activity. The specific interest could not be confirmed from the retained notice.",
          activity.rows.filter(({ passage }) => passage.activityTopic === "legal_basis").map(row => row.passage));
      }
      return answer(activity.subject, "ambiguous_association", `The retained activity does not have a uniquely bound ${label.toLowerCase()} passage.`,
        reviewedOnly(activity) ? [] : references([...activity.rows.map(row => row.passage), ...(id === "DSE-014" ? [] : unmatched)]));
    });
    if (recipientDisclosures.length) results[id].push(...recipientDisclosures);
    if (id === "DSE-016") {
      const assigned = results[id].filter(row => row.status === "passage_supported").flatMap(row => row.passages);
      const other = docs.flatMap(doc => doc.passages.flatMap((row, index) => {
        if (!WITHDRAWAL.test(row.text) || excludesAssertion(row.text) ||
            assigned.some(clause => clause.documentId === row.documentId && clause.start < row.end && row.start < clause.end)) return [];
        const next = doc.passages[index + 1];
        const text = doc.source.text!;
        if (next && /^ +$/.test(text.slice(row.end, next.start)) && WITHDRAWAL_ROUTE_CONTINUATION.test(next.text)) {
          return [passage(row.documentId, text, row.start, next.end, row.section)];
        }
        return [row];
      }));
      const images = other.filter(row => IMAGE_USE_WITHDRAWAL.test(row.text));
      if (images.length) results[id].push(positive("Use of your images",
        "The notice describes withdrawing consent for use of your images.", images));
      const unassigned = other.filter(row => !images.includes(row));
      if (unassigned.length) results[id].push(positive("Other consent withdrawal wording",
        "The notice states that consent may be withdrawn at any time in the circumstances described in the quoted text.", unassigned));
    }
    if (!eligible.length && (id === "DSE-015" || id === "DSE-016")) {
      const trigger = id === "DSE-015" ? LEGITIMATE_BASIS : CONSENT_BASIS;
      const candidates = all.filter(row => trigger.test(row.text)).slice(0, 8);
      if (candidates.length || docs.length) results[id].push(candidates.length
        ? fallback(id, label, candidates, "The legal basis appears in the text but could not be assigned to a specific activity.")
        : answer(label, "no_applicable_activity_established", "No applicable activity could be established from the retained evidence. Applicability is open."));
    } else if (!results[id].length) {
      results[id].push(fallback(id, label, unmatched));
    } else if (unmatched.length && id !== "DSE-016") {
      results[id].push(answer(`Other ${label.toLowerCase()} wording`, "ambiguous_association",
        "These passages have no verified activity or table-row association.", unmatched));
    }
  }
  const directContact = passages.filter(row => DIRECT_CONTACT_CHANNELS.test(row.text) &&
    PURPOSE.test(row.text) && !excludesAssertion(row.text) && !results["DSE-004"].some(result =>
      result.status === "passage_supported" && result.passages.some(quote =>
        quote.documentId === row.documentId && quote.start === row.start && quote.end === row.end)));
  if (directContact.length) results["DSE-004"].unshift(positive("Requests by email, telephone or fax",
    "The notice states how enquiries through these contact channels are processed.", directContact));

  const explicitProcessor = passages.filter(row =>
    /^we (?:engage|use) (?:the |a |an )?(?:order |data )?processor\s+[\p{L}][^.!?]{1,80}\bto\s+[\p{L}]/iu.test(row.text) &&
    !excludesAssertion(row.text));
  if (explicitProcessor.length) results["DSE-014"].push(positive("Named processor and stated service",
    "The same statement explicitly identifies the processor and the service for which it is used.", explicitProcessor));

  const complaint = passages.filter(row => COMPLAINT.test(row.text) && !excludesAssertion(row.text));
  results["DSE-017"] = [complaint.length
    ? positive("Right to complain to a supervisory authority", "The clause expressly describes the right and identifies the type of authority.", complaint)
    : fallback("DSE-017", "Right to complain to a supervisory authority",
      topics.filter(row => row.topic === "supervisory_authority").map(row => row.passage))];

  const dpoContacts = retainedDpoContacts(docs);
  if (input.customerProfile === "sits") {
    const expected = "dataprivacy@sits.com";
    const supporting = dpoContacts.filter(row => row.address.toLowerCase() === expected);
    const exactEmail = all.filter(row => [...row.text.matchAll(EMAIL)].some(match => match[0].toLowerCase() === expected));
    results["DSE-013"] = [supporting.length
      ? { ...positive(expected, "The configured SITS address is expressly presented as the DPO contact.", supporting.map(row => row.passage)), contactRole: "dpo" }
      : fallback("DSE-013", expected, exactEmail.length ? exactEmail : dpoContacts.map(row => row.passage),
        exactEmail.length ? "The specified address appears without a verified DPO role." : "The notice identifies a different DPO address. Check the customer requirement and applicable historical notice scope.")];
  } else {
    results["DSE-013"] = [answer("Customer-specific DPO address", "reviewer_input_required", "Confirm the customer requirement applies to this scan before comparing a specific address.")];
  }

  for (const service of input.services) {
    const named = passages.filter(row => service.aliases.some(alias => containsName(row.text, alias)));
    const processing = named.filter(row => PROCESSING.test(row.text) && PURPOSE.test(row.text) &&
      !excludesAssertion(row.text) && compatibleServicePurpose(service.purpose, row.text) &&
      boundServiceName(row.text, service.label));
    const refs = [service.evidenceRef, ...service.uses.map(use => use.evidenceRef)];
    if (!service.uses.length) {
      results["DSE-008"].push(answer(service.label, "insufficient_retained_evidence",
        "The canonical service label has no retained request bound to the starting-page document in the compared visit.", named,
        [...refs, ...(service.unboundEvidenceRefs ?? [])]));
      continue;
    }
    results["DSE-008"].push(processing.length
      ? positive(service.label, `The notice names the observed service in the same processing clause as its retained service function (${service.purpose}).`, processing, refs)
      : { ...fallback("DSE-008", service.label, named, named.some(row => containsName(row.text, service.label))
        ? "The service is named without a clear description of its processing."
        : "The notice contains related wording. Processing for this service could not be confirmed."), evidenceRefs: refs });
  }
  if (!input.services.length) results["DSE-008"].push(answer("Observed services", "no_applicable_activity_established",
    "No source-bound service was established in the retained comparison scope. Service inventory completeness is open."));

  for (const row of input.forms.rows) {
    const form = row.form;
    const label = form.title?.trim() || form.surfaceType.replaceAll("_", " ");
    const uniqueType = input.forms.rows.filter(candidate => candidate.form.surfaceType === form.surfaceType).length === 1;
    const formName = uniqueType && /^(?:contact|newsletter|registration|application|search|booking)(?:_form)?$/.test(form.surfaceType)
      ? `${form.surfaceType.replace(/_form$/, "")} form` : null;
    const normalizedTitle = form.title?.trim().toLowerCase();
    const uniqueTitle = normalizedTitle && input.forms.rows.filter(candidate =>
      candidate.form.title?.trim().toLowerCase() === normalizedTitle).length === 1;
    const aliases = [uniqueTitle ? form.title?.trim() : null, formName].filter((value): value is string => Boolean(value && !/^(?:form|generic form|submit)$/i.test(value)));
    const refs = [row.id, ...form.evidenceRefs.map(ref => ref.refId)];
    const named = passages.filter(candidate => aliases.some(alias => containsName(candidate.text, alias)));
    const linked = named.filter(candidate => PROCESSING.test(candidate.text) && PURPOSE.test(candidate.text) && !excludesAssertion(candidate.text) &&
      aliases.some(alias => boundFormName(candidate.text, alias)));
    if (linked.length) {
      results["DSE-009"].push(positive(label, "The notice describes processing and purpose for the same explicit form name or form type.", linked, refs));
      continue;
    }
    const newsletterSignup = form.surfaceType === "newsletter" &&
      NEWSLETTER.test(form.title ?? "") && SIGNUP_TITLE.test(form.title ?? "") &&
      form.fields.some(field => field.semanticCategory === "email" || field.inputType === "email") &&
      input.forms.rows.every(candidate => candidate === row ||
        isAfterAcceptForm(candidate) !== isAfterAcceptForm(row) ||
        (candidate.form.surfaceType !== "newsletter" && !NEWSLETTER.test(candidate.form.title ?? "")));
    const signupPassages = newsletterSignup ? docs.flatMap(document => {
      if (!newsletterFormLinksNotice(document, form)) return [];
      return newsletterSignupPassages(document).flatMap(purpose => {
        const activity = scopedActivities.get(document)?.find(({ passages }) =>
          passages.some(item => item.activityTopic === "purpose" && item.start === purpose.start && item.end === purpose.end));
        return activity?.passages ?? [purpose];
      });
    }) : [];
    if (signupPassages.length) {
      results["DSE-009"].push(positive(label,
        "The captured form is a newsletter signup that links to this notice. The cited wording applies to newsletter subscriptions.",
        signupPassages, refs));
      continue;
    }
    const unresolved = "The retained notice does not tie a processing explanation to this form’s captured identity.";
    const result = fallback("DSE-009", label, named, unresolved);
    results["DSE-009"].push({
      ...result, evidenceRefs: refs,
      ...(result.status === "insufficient_retained_evidence" && docs.length ? { reason: unresolved } : {}),
    });
  }
  if (!input.forms.rows.length) results["DSE-009"].push(answer("Observed forms", "no_applicable_activity_established",
    "No applicable form could be established within the retained inventory and capture phases. Check the inventory coverage before treating this as absence."));

  return { results, topics, transferDisclosure, contactContext: { dpo: dpoContacts, processorCandidates: roleContacts } };
}

function transferPassage(text: string, sentences: Passage[], start: number, end: number) {
  const firstIndex = sentences.findIndex(row => row.start <= start && row.end > start);
  const first = sentences[firstIndex];
  const lastIndex = sentences.findIndex(row => row.start < end && row.end >= end);
  const last = sentences[lastIndex];
  if (!first || !last || !/[.!?]$/.test(last.text)) return undefined;
  const previous = sentences[firstIndex - 1];
  // Keep contiguous context for a clause that refers back to a possible transfer.
  // The report quotes it as written and does not infer destination-to-safeguard pairs.
  const needsContext = /^(?:As a result|Whenever we transfer|We (?:will )?ensure)\b/i.test(first.text);
  const contextStart = needsContext && previous && TRANSFER_CONTEXT.test(previous.text)
    ? previous.start : first.start;
  const following = sentences[lastIndex + 1];
  const continuesTransfer = following && /[.!?]$/.test(following.text) &&
    /\b(?:these transfers|such transfers|those service providers)\b/i.test(following.text) &&
    (GENERIC_TRANSFER_SAFEGUARDS.test(following.text) || TRANSFER_MECHANISM.test(following.text)) &&
    following.end - contextStart <= 720;
  const contextEnd = continuesTransfer ? following.end : last.end;
  if (contextEnd - contextStart > 720) return undefined;
  const quote = passage(first.documentId, text, contextStart, contextEnd);
  if (!TRANSFER_CONTEXT.test(quote.text)) return undefined;
  return { quote, statement: text.slice(first.start, contextEnd) };
}

function transferPassageAnswers(source: HistoricalNoticeDocument, sentences: Passage[], start: number, end: number, retainedExcerpts: string[]) {
  const text = source.text!;
  const primary = transferPassage(text, sentences, start, end);
  if (!primary) return undefined;
  const { quote, statement } = primary;
  const passages = [quote];
  const answers = [answer("International transfer wording", "passage_supported",
    "The governing notice contains this transfer wording.", passages)];
  // Preserve a separately retained transfer clause when the full-text match
  // points to a different section of the governing notice.
  for (const excerpt of retainedExcerpts) {
    const exact = locateUnique(text, excerpt);
    if (exact < 0 || (exact < quote.end && exact + excerpt.length > quote.start)) continue;
    const related = transferPassage(text, sentences, exact, exact + excerpt.length)?.quote;
    if (related && (related.end <= quote.start || related.start >= quote.end)) {
      passages.push(related);
      break;
    }
  }
  if (GENERIC_TRANSFER_SAFEGUARDS.test(statement) && !TRANSFER_MECHANISM.test(statement)) {
    answers.push(answer("Transfer safeguards", "ambiguous_association",
      "The cited passage refers to safeguards in general terms."));
  }
  return answers;
}

function newsletterFormLinksNotice(document: ReviewDocument, form: CollectionSurfaceTableRow["form"]) {
  const { surface } = document.source;
  const urls = [surface.finalUrl, surface.normalizedUrl, surface.url];
  return form.privacyDisclosure?.excerpts.some(excerpt => excerpt.association === "inside_form" &&
    excerpt.links.some(link => urls.includes(link.url)));
}

function newsletterSignupPassages(document: ReviewDocument) {
  const { text } = document.source;
  if (!text) return [];
  return document.passages.flatMap((current, index) => {
    const previous = document.passages[index - 1];
    const purpose = previous?.text.match(NEWSLETTER_DELIVERY)?.[1];
    if (!previous || !purpose || !NEWSLETTER_SIGNUP.test(current.text) ||
        excludesAssertion(purpose) || excludesAssertion(current.text) ||
        text.slice(previous.end, current.start).trim()) return [];
    return [passage(current.documentId, text, previous.end - purpose.length, current.end)];
  });
}

function boundServiceName(text: string, name: string) {
  return containsName(text, name) && text.split(/\b(?:whereas|however|while|whereby)\b|[;]/i).some(clause =>
    containsName(clause, name) && /\b(?:we (?:use|engage|retain)|cookies? (?:from|by)|(?:operated|provided) by)\b/i.test(clause) && PURPOSE.test(clause));
}

function boundFormName(text: string, name: string) {
  return text.split(/\b(?:whereas|however|while)\b|[;]/i).some(clause => containsName(clause, name) &&
    /\b(?:via|through|using|from|submit(?:ted)? (?:via|through|using|to))\b/i.test(clause) &&
    PROCESSING.test(clause) && PURPOSE.test(clause));
}

function compatibleServicePurpose(purpose: string, text: string) {
  const functionTerms: readonly [RegExp, RegExp][] = [
    [/consent/i, /\b(?:manage|record|remember|store|obtain)\b[^.!?]{0,75}\b(?:consent|privacy|cookie preferences|choices)\b/i],
    [/analytics|measurement/i, /\b(?:analytics|measure|analy[sz]e|statistics)\b/i],
    [/advertising/i, /\b(?:advertising|ads|campaigns|retargeting)\b/i],
    [/session replay/i, /\b(?:session replay|record\w* (?:user )?sessions)\b/i],
    [/maps/i, /\b(?:display|embed|show|provide)\b[^.!?]{0,60}\bmaps?\b/i],
  ];
  return functionTerms.some(([type, wording]) => type.test(purpose) && wording.test(text));
}
