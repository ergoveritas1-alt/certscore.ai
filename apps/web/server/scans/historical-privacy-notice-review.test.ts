import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { policySurfaceObservationSchema } from "@certscore/contracts";
import type { CollectionSurfaceTableRow } from "../../lib/scans/collection-surface-table-row";
import { buildHistoricalPrivacyNoticeReview, type HistoricalNoticeDocument } from "./historical-privacy-notice-review";

const URL = "https://fixture.test/privacy";
const documentId = "fixture-policy";

function fixtureDocument(text: string | null, options: {
  truncated?: boolean;
  tableRows?: { heading: string; textExcerpt: string }[];
} = {}): HistoricalNoticeDocument {
  return {
    surface: policySurfaceObservationSchema.parse({
      observationId: documentId, surfaceType: "privacy_policy", url: URL, finalUrl: URL, status: "fetched",
      documentRole: "policy_document", documentLanguage: "en", targetRelationship: "target_controller",
      confidence: 1, artifactRefs: [],
      documentTextCoverage: {
        status: options.truncated ? "truncated" : "complete", retainedTextChars: text?.length ?? 0,
        sourceTextChars: (text?.length ?? 0) + (options.truncated ? 100 : 0), limitationKeys: [],
      },
      retainedPolicySections: options.tableRows?.map(section => ({
        ...section, sourceUrl: URL, extractionMethod: "html_table_row", extractionState: "complete",
        evidenceTextSha256: createHash("sha256").update(section.textExcerpt).digest("hex"),
      })),
    }),
    applicable: true, artifact: null, text, limitations: [],
  };
}

function review(document: HistoricalNoticeDocument, options: Partial<Parameters<typeof buildHistoricalPrivacyNoticeReview>[0]> = {}) {
  return buildHistoricalPrivacyNoticeReview({
    scanId: "fixture-scan", documents: [document], completeTopicIds: [],
    coverageIssues: [], services: [],
    forms: { rows: [], passiveStatus: "limited", afterAcceptStatus: "unavailable" }, ...options,
  });
}

function assertExact(text: string, result: ReturnType<typeof review>) {
  for (const row of Object.values(result.results).flat()) {
    for (const passage of row.passages) {
      assert.equal(passage.documentId, documentId);
      assert.equal(text.slice(passage.start, passage.end), passage.text);
    }
  }
}

function reviewedGoverningSection(text: string, excerpt: string): HistoricalNoticeDocument {
  const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
  const document = fixtureDocument(text);
  return { ...document, surface: { ...document.surface, retainedPolicySections: [{
    sourceUrl: URL, heading: "Policy section", textExcerpt: excerpt, quality: "strong",
    extractionMethod: "visible_text_heading", extractionState: "complete", evidenceTextSha256: sha256(excerpt),
  }] }, artifact: { id: "policy-text", sha256: sha256(text), sizeBytes: Buffer.byteLength(text), uri: "s3://fixture/policy.txt" } };
}

const requestInstructions = "To ask what we hold about you, to correct it, or to have it deleted, write to privacy@example.test. If your request concerns a phone call, tell us the number called and the approximate date and time, and we will pass it to the business that made or received the call. We can delete call content before the 7-day period ends on request, but we must keep the do-not-call entry and the 5-year call record where the law requires.";

function verifiedRightsSection(text: string, excerpt: string): HistoricalNoticeDocument {
  const document = reviewedGoverningSection(text, excerpt);
  return {
    ...document,
    artifactVerificationStatus: "verified",
    surface: {
      ...document.surface,
      retainedPolicySections: document.surface.retainedPolicySections?.map(section => ({
        ...section, heading: "Your choices and requests", extractionMethod: "html_heading_hierarchy",
      })),
    },
  };
}

test("plain-language rights share the exact verified request and conditional forwarding instructions", () => {
  const prefix = "🔎 Your choices and requests ";
  const text = prefix + requestInstructions + " Changes and contact Questions about billing go to support@example.test.";
  const doc = verifiedRightsSection(text, requestInstructions);
  const options = { governingDocumentId: documentId };
  const result = review(doc, options);
  const rights = result.results["DSE-003"];
  assert.deepEqual(rights.filter(row => row.status === "passage_supported").map(row => row.subject),
    ["access", "rectification", "erasure"]);
  assert.deepEqual(rights.filter(row => row.status === "insufficient_retained_evidence").map(row => row.subject),
    ["restriction", "objection", "portability"]);
  for (const row of rights.filter(row => row.status === "passage_supported")) {
    assert.deepEqual(row.passages, [{
      documentId, start: prefix.length, end: prefix.length + requestInstructions.length,
      text: requestInstructions, section: "Your choices and requests",
      rightsRequest: { email: "privacy@example.test", handling: "phone_call_forwarded_to_business" },
    }]);
  }
  assertExact(text, result);
  const duplicated = verifiedRightsSection(text + " " + requestInstructions, requestInstructions);
  const mismatchedSection = {
    ...doc, surface: { ...doc.surface, retainedPolicySections: doc.surface.retainedPolicySections?.map(section => ({
      ...section, evidenceTextSha256: "a".repeat(64),
    })) },
  };
  for (const unbound of [
    review(duplicated, options), review(mismatchedSection, options),
    review({ ...doc, artifactVerificationStatus: "verification_failed" }, options), review(doc),
  ]) {
    assert.ok(unbound.results["DSE-003"].every(row => row.status !== "passage_supported"));
  }
});

test("rights on a restricted list do not inherit a generic or nearby email route", () => {
  const rights = "If you are located in the EU, you may have the right to rectification of your personal data, the right to request the deletion of your personal data, and the right to object to the processing of your personal data.";
  for (const contact of [
    "If you have any questions about this notice, write to support@example.test.",
    "For billing requests, write to billing@example.test. If your request concerns a phone call, tell us the number called and the approximate date and time, and we will pass it to the business that made or received the call.",
  ]) {
    const text = rights + " " + contact;
    const result = review(verifiedRightsSection(text, text), { governingDocumentId: documentId });
    const supported = result.results["DSE-003"].filter(row => row.status === "passage_supported");
    assert.deepEqual(supported.map(row => row.subject), ["rectification", "erasure", "objection"]);
    assert.ok(supported.every(row => row.passages.length === 1 && row.passages[0]?.text === rights &&
      !row.passages[0].rightsRequest));
  }
  const interrupted = requestInstructions.replace("write to privacy@example.test.",
    "see our privacy choices. For billing requests, write to support@example.test.");
  const result = review(verifiedRightsSection(interrupted, interrupted), { governingDocumentId: documentId });
  assert.ok(result.results["DSE-003"].every(row => row.status === "insufficient_retained_evidence"));
});

test("direct requests retain the alternative bases and the stated interest within the named channels", () => {
  const purpose = "Request by e-mail, telephone or fax If you contact us by e-mail, telephone or fax, your enquiry including all resulting personal data (name, enquiry) will be stored and processed by us for the purpose of processing your request.";
  const basis = "The processing of this data is based on Art. 6 (1) lit. b GDPR if your request is related to the performance of a contract or is necessary for the implementation of pre-contractual measures. In all other cases, the processing is based on your consent (Art. 6 (1) lit. a GDPR) and/or on our legitimate interests (Art. 6 (1) lit. f GDPR)";
  const interest = ", as we have a legitimate interest in effectively processing the enquiries addressed to us.";
  const section = (ending: string) => `${purpose} We will not pass on this data without your consent. ${basis}${ending}`;
  const reviewSection = (ending: string) => {
    const excerpt = section(ending);
    const text = `🔎 ${excerpt} Contact form. Our legitimate interest is in protecting the web server.`;
    const result = review(reviewedGoverningSection(text, excerpt), { governingDocumentId: documentId });
    assertExact(text, result);
    return result.results;
  };
  const subject = "Requests by email, telephone or fax";
  const withInterest = reviewSection(interest);
  assert.deepEqual(withInterest["DSE-004"].filter(row => row.subject === subject).map(row => row.passages[0]?.text), [purpose]);
  const legalBasis = withInterest["DSE-005"].find(row => row.subject === subject);
  const statedInterest = withInterest["DSE-015"].find(row => row.subject === subject);
  assert.equal(legalBasis?.status, "passage_supported");
  assert.equal(statedInterest?.status, "passage_supported");
  assert.equal(statedInterest?.passages[0]?.text, basis + interest);
  assert.equal(legalBasis?.passages[0]?.text, basis + interest);
  const basisOnly = reviewSection(".");
  assert.equal(basisOnly["DSE-005"].find(row => row.subject === subject)?.status, "passage_supported");
  const unresolved = basisOnly["DSE-015"].find(row => row.subject === subject);
  assert.equal(unresolved?.status, "ambiguous_association");
  assert.equal(unresolved?.passages[0]?.text, basis + ".");
});

test("a basis in the retained first table row does not acquire the next activity's interest", () => {
  const scope = "Note that we may process your personal data for more than one lawful ground depending on the specific purpose for which we are using your data. Please contact us if you need details about the specific legal ground we are relying on to process your personal data where more than one ground has been set out in the table below.";
  const headers = "Purpose/Activity Type of data Lawful basis for processing including basis of legitimate interest";
  const first = "To provide you with a quote (for insurance or travel) and to register you as a new customer Identity Contact Performance of a contract with you Necessary for our legitimate interests";
  const next = "For Ageas to do the following in relation to home or motor insurance products. Necessary for our legitimate interests in passing your query to Ageas.";
  const text = [scope, headers, first, next].join(" ");
  const subject = "Insurance or travel quotes and new-customer registration";
  const doc = reviewedGoverningSection(text, text);
  const result = review(doc, { governingDocumentId: documentId });
  const basis = result.results["DSE-005"].find(row => row.subject === subject);
  const interest = result.results["DSE-015"].find(row => row.subject === subject);
  assert.equal(basis?.status, "passage_supported");
  assert.equal(interest?.status, "ambiguous_association");
  assert.equal(basis?.passages[0]?.text, [scope, headers, first].join(" "));
  assert.equal(interest?.passages[0]?.text, basis?.passages[0]?.text);
  assertExact(text, result);
  for (const unverified of [review(doc), review({ ...doc, artifact: null }, { governingDocumentId: documentId })]) {
    assert.ok(!unverified.results["DSE-005"].some(row => row.subject === subject));
  }
});

test("transfer evidence retains exact location and conditional safeguard wording from the governing artifact", () => {
  const clauses = "We use IT service providers who are located in India, for example. As a result, your personal information may be transferred outside the UK. We will ensure that those service providers comply with any legal requirements that apply to the transfer of personal information outside the UK, including, where appropriate, requiring the service provider to enter into legal safeguards for transfers of data.";
  const text = `🔎 Privacy policy. Transferring information to other countries ${clauses} Security We keep records secure.`;
  const artifact = { id: "policy-text", sha256: createHash("sha256").update(text).digest("hex"), sizeBytes: Buffer.byteLength(text), uri: "s3://fixture/policy.txt" };
  const options = { governingDocumentId: documentId };
  const result = review({ ...fixtureDocument(text), artifact }, options);
  const [supported, limited] = result.transferDisclosure ?? [];
  assert.equal(supported?.status, "passage_supported");
  assert.equal(limited?.status, "ambiguous_association");
  const passage = supported?.passages[0];
  assert.ok(passage?.text.endsWith(clauses));
  assert.equal(passage?.end, text.indexOf(clauses) + clauses.length);
  assert.equal(passage?.text, text.slice(passage?.start, passage?.end));
  assert.equal(review({ ...fixtureDocument(null), artifact }, options).transferDisclosure?.[0]?.status, "artifact_unavailable");
  assert.equal(review({ ...fixtureDocument(text), artifact }).transferDisclosure, undefined);
});

test("separate activities keep their own purposes, bases, periods and conditional context", () => {
  const newsletter = "For newsletter subscriptions, we process your email to send our newsletter; the legal basis is consent and we retain email for 30 days.";
  const invoices = "For invoice processing, we process your data to provide invoices; the legal basis is a legal obligation and we retain the records for 7 years.";
  const text = [newsletter, invoices, "You can withdraw your consent at any time."].join("\n");
  const result = review(fixtureDocument(text));
  for (const id of ["DSE-004", "DSE-005", "DSE-006"] as const) {
    assert.deepEqual(result.results[id].map(row => [row.subject, row.status, row.passages[0]?.text]), [
      ["newsletter subscriptions", "passage_supported", newsletter],
      ["invoice processing", "passage_supported", invoices],
    ]);
  }
  assert.deepEqual(result.results["DSE-016"].map(row => row.status), ["ambiguous_association", "passage_supported"]);
  assertExact(text, result);
});

test("only verified ordered HTML cells recover a flattened table relationship", () => {
  const text = "Activity Legal basis Retention Order fulfilment Contract 7 years Newsletter Consent 30 days";
  const rows = [
    { heading: "Processing — Order fulfilment", textExcerpt: "Activity: Order fulfilment. Legal basis: Contract. Retention: 7 years" },
    { heading: "Processing — Newsletter", textExcerpt: "Activity: Newsletter. Legal basis: Consent. Retention: 30 days" },
  ];
  const result = review(fixtureDocument(text, { tableRows: rows }));
  assert.deepEqual(result.results["DSE-005"].filter(row => row.status === "passage_supported").map(row => row.passages[0]?.text), [
    "Order fulfilment Contract 7 years", "Newsletter Consent 30 days",
  ]);
  assert.deepEqual(result.results["DSE-006"].filter(row => row.status === "passage_supported").map(row => row.subject), ["Order fulfilment", "Newsletter"]);
  const scrambled = "Activity Legal basis Retention Order fulfilment Newsletter Contract Consent 7 years 30 days";
  const unresolved = review(fixtureDocument(scrambled, { tableRows: rows }));
  assert.ok(unresolved.results["DSE-005"].every(row => row.status !== "passage_supported"));
  assertExact(text, result);
});

test("truncation preserves earlier positives and precludes an absence finding", () => {
  const text = "You have the right to request correction of your personal data.\nYou have the right to lodge a complaint with the\n\n[Policy surface text truncated by CertScore artifact retention budget.]";
  const result = review(fixtureDocument(text, { truncated: true }), {
    coverageIssues: ["text_truncated"], completeTopicIds: ["DSE-017"],
  });
  assert.equal(result.results["DSE-003"].find(row => row.subject === "rectification")?.status, "passage_supported");
  assert.equal(result.results["DSE-017"][0]?.status, "insufficient_retained_evidence");
  assert.equal(review(fixtureDocument(null)).results["DSE-017"][0]?.status, "artifact_unavailable");
  assert.equal(review(fixtureDocument("The notice describes contact details."), { completeTopicIds: ["DSE-017"] })
    .results["DSE-017"][0]?.status, "not_observed_with_sufficient_coverage");
  assertExact(text, result);
});

test("a service, form or address mention cannot supply the missing relationship", () => {
  const form = {
    id: "form_01", form: { formRef: "form_01", title: "Newsletter form", surfaceType: "generic_form",
      evidenceRefs: [{ refId: "form-ref-01" }] }, capturedAt: "", snapshot: { status: "unavailable" },
  } as CollectionSurfaceTableRow;
  const options: NonNullable<Parameters<typeof review>[1]> = {
    customerProfile: "sits",
    services: [{ label: "MetricsCo", aliases: ["MetricsCo"], purpose: "Analytics", evidenceRef: "vendor:metrics",
      uses: [{ evidenceRef: "networkEvent:net_1", pageUrl: URL, phase: "fresh_pre_consent" }] }],
    forms: { rows: [form], passiveStatus: "observed", afterAcceptStatus: "unavailable" },
  };
  const text = "MetricsCo is listed. We use FirstMetrics for analytics to measure visits.\nNewsletter form. We process contact requests to respond to enquiries.\nData Protection Officer: dpo@fixture.test. Billing queries: dataprivacy@sits.com.";
  const result = review(fixtureDocument(text), options);
  for (const id of ["DSE-008", "DSE-009", "DSE-013"] as const) {
    assert.equal(result.results[id][0]?.status, "ambiguous_association");
    assert.ok(result.results[id][0]?.passages.length);
  }
  assert.deepEqual(result.results["DSE-008"][0]?.evidenceRefs, ["vendor:metrics", "networkEvent:net_1"]);
  assert.deepEqual(result.results["DSE-009"][0]?.evidenceRefs, ["form_01", "form-ref-01"]);
  assertExact(text, result);

  const bound = "We use MetricsCo to measure visits.\nWe process your email from the Newsletter form to send our newsletter.\nData Protection Officer: dataprivacy@sits.com.";
  const matched = review(fixtureDocument(bound), options);
  for (const id of ["DSE-008", "DSE-009", "DSE-013"] as const) {
    assert.equal(matched.results[id][0]?.status, "passage_supported");
  }
  assert.equal(review(fixtureDocument(bound)).results["DSE-013"][0]?.status, "reviewer_input_required");
  assertExact(bound, matched);
});

test("a parent-company alias cannot support a sibling product's processing", () => {
  const uses = [{ evidenceRef: "networkEvent:net_1", pageUrl: URL, phase: "fresh_pre_consent" }];
  const result = review(fixtureDocument("We use MetricsCo Analytics to measure visits."), {
    services: [
      { label: "MetricsCo Analytics", aliases: ["MetricsCo Analytics", "MetricsCo"], purpose: "Analytics", evidenceRef: "vendor:analytics", uses },
      { label: "MetricsCo Reporting", aliases: ["MetricsCo Reporting", "MetricsCo"], purpose: "Analytics", evidenceRef: "vendor:reporting", uses },
    ],
  });
  assert.deepEqual(result.results["DSE-008"].map(row => row.status), ["passage_supported", "ambiguous_association"]);
});

test("a newsletter passage is bound to the uniquely identified signup and its exact notice", () => {
  const signup = {
    id: "newsletter", form: { formRef: "newsletter", title: "Sign up to our newsletters", surfaceType: "newsletter",
      fields: [{ inputType: "email" }], evidenceRefs: [{ refId: "signup-source" }],
      privacyDisclosure: { version: 2, excerpts: [{ association: "inside_form", links: [{ url: URL }] }], truncated: false },
    }, capturedAt: "", snapshot: { status: "unavailable" },
  } as CollectionSurfaceTableRow;
  const neighbor = { ...signup, id: "email-form", form: {
    ...signup.form, formRef: "email-form", title: undefined, surfaceType: "generic_form" as const, evidenceRefs: [{ refId: "sibling-source" }],
  } } as CollectionSurfaceTableRow;
  const processing = "We use an email provider to deliver our monthly newsletters. If you sign up for our newsletter, we collect and store your email address for this purpose.";
  const text = "See our Cookies Policy . Newsletter " + processing +
    " If you contact us by email, telephone or fax, your enquiry will be stored for the purpose of handling your request.";
  const withForms = (...rows: CollectionSurfaceTableRow[]) => review(fixtureDocument(text), {
    forms: { rows, passiveStatus: "observed", afterAcceptStatus: "unavailable" },
  });
  const result = withForms(signup, neighbor);
  assert.deepEqual(result.results["DSE-009"].map(row => [row.status, row.passages[0]?.text]), [
    ["passage_supported", processing], ["insufficient_retained_evidence", undefined],
  ]);
  assert.ok(result.results["DSE-004"].some(row => row.subject === "Requests by email, telephone or fax" && row.status === "passage_supported"));
  assertExact(text, result);
  const duplicate = { ...signup, id: "same-page-second-signup" };
  assert.ok(withForms(signup, duplicate).results["DSE-009"].every(row => row.status !== "passage_supported"));
  const outside = { ...signup, form: { ...signup.form, privacyDisclosure: undefined } };
  assert.equal(withForms(outside).results["DSE-009"][0]?.status, "insufficient_retained_evidence");

  const searchPurpose = "Search queries are processed only to deliver relevant results and are not stored in a way that identifies you personally.";
  const searchRetention = "GA4 automatically deletes search-related event data after 2 months.";
  const basis = "Our lawful basis for processing your data is your consent, which you can withdraw at any time by clicking the unsubscribe link in any newsletter.";
  const retention = "We retain your subscription data until you unsubscribe, or after 2 years of ina ctivity.";
  const search = `(iv) Search Engine Our website uses WordPress’s built-in search feature. ${searchPurpose} ${searchRetention}`;
  const namedPurpose = processing.replace("an email provider to", "a third-party provider, Mailchimp, to");
  const recipient = "Your data is processed by Mailchimp on our behalf.";
  const newsletter = `(v) Newsletter ${namedPurpose} ${recipient} ${basis} ${retention}`;
  const hosting = "(vi) Hosting We use a hosting provider to maintain the website.";
  const imageWithdrawal = "You have the right to withdraw your consent at any time, and we will promptly remove or stop using your images upon request.";
  const emailWithdrawal = "You can revoke your consent at any time. All you need to do is send us an informal e-mail.";
  const numberedText = [search, newsletter, hosting, imageWithdrawal, emailWithdrawal].join(" ");
  const numbered = review(fixtureDocument(numberedText), { forms: {
    rows: [signup, neighbor], passiveStatus: "observed", afterAcceptStatus: "unavailable",
  } });
  const passages = (id: "DSE-004" | "DSE-005" | "DSE-006", subject: string) =>
    numbered.results[id].find(row => row.subject === subject)?.passages.map(row => row.text);
  assert.deepEqual(passages("DSE-004", "Newsletter subscriptions"), [namedPurpose]);
  assert.deepEqual(passages("DSE-005", "Newsletter subscriptions"), [basis]);
  assert.deepEqual(passages("DSE-006", "Newsletter subscriptions"), [retention]);
  const recipients = numbered.results["DSE-014"].filter(row => row.status === "passage_supported");
  assert.deepEqual(recipients.map(({ subject, passages }) => [subject, passages[0]?.text, passages[0]?.recipient]), [
    ["Newsletter subscriptions", recipient, { kind: "named", label: "Mailchimp" }],
  ]);
  assert.deepEqual(numbered.results["DSE-016"].map(({ subject, status, passages }) =>
    [subject, status, passages.map(row => row.text)]), [
    ["Newsletter subscriptions", "passage_supported", [basis]],
    ["Use of your images", "passage_supported", [imageWithdrawal]],
    ["Other consent withdrawal wording", "passage_supported", [emailWithdrawal]],
  ]);
  assert.deepEqual(passages("DSE-004", "Search Engine"), [searchPurpose]);
  assert.deepEqual(passages("DSE-006", "Search Engine"), [searchRetention]);
  assert.equal(numbered.results["DSE-005"].find(row => row.subject === "Search Engine")?.status, "ambiguous_association");
  assert.deepEqual(passages("DSE-005", "Search Engine"), []);
  assert.deepEqual(numbered.results["DSE-009"][0]?.passages.map(row => [row.activityTopic, row.text]), [
    ["purpose", namedPurpose], ["recipient", recipient], ["legal_basis", basis], ["retention", retention],
  ]);
  assert.deepEqual(numbered.results["DSE-009"][1]?.passages, []);
  assertExact(numberedText, numbered);

  const siblingText = [search, `(v) Newsletter ${processing} See our Cookies Policy.`, hosting, basis, retention].join(" ");
  const sibling = review(fixtureDocument(siblingText), { forms: {
    rows: [signup], passiveStatus: "observed", afterAcceptStatus: "unavailable",
  } });
  assert.deepEqual(sibling.results["DSE-009"][0]?.passages.map(row => row.text), [processing]);
  assert.ok(!sibling.results["DSE-016"].some(row => row.subject === "Newsletter subscriptions"));
  const misplaced = review(fixtureDocument([search, `(v) Newsletter ${namedPurpose}`, hosting, recipient].join(" ")));
  const mismatched = review(fixtureDocument(numberedText.replace("processed by Mailchimp", "processed by OtherCo")));
  for (const candidate of [misplaced, mismatched]) {
    assert.ok(candidate.results["DSE-014"].every(row => row.passages.every(passage => passage.recipient?.kind !== "named")));
  }
});

test("a delivery supplier category retains both sentences, and general recipients have no activity assignment", () => {
  const delivery = "We also work with a large number of suppliers who provide products and delivery services to us.";
  const role = "We will only provide these companies with the information they need to deliver the service we have engaged them for and they are prohibited from using that information for any other purpose.";
  const general = "We use trusted third parties to process personal data on our behalf.";
  const text = `Privacy policy. ${delivery} ${role} ${general}`;
  const document = { ...fixtureDocument(text), artifact: { id: "policy-text", sha256: createHash("sha256").update(text).digest("hex"), sizeBytes: Buffer.byteLength(text), uri: "s3://fixture/policy.txt" } };
  const result = review(document, {
    governingDocumentId: documentId,
    services: [{ label: "RuntimeVendor", aliases: ["RuntimeVendor"], purpose: "Delivery", evidenceRef: "vendor:runtime",
      uses: [{ evidenceRef: "networkEvent:net_1", pageUrl: URL, phase: "fresh_pre_consent" }] }],
  });
  assert.deepEqual(result.results["DSE-014"].filter(row => row.status === "passage_supported").map(({ subject, passages }) =>
    [subject, passages[0]?.text, passages[0]?.recipient]), [
    ["Product delivery", `${delivery} ${role}`, { kind: "category", label: "suppliers who provide products and delivery services" }],
    ["Activity not specified", general, { kind: "general", label: "trusted third parties" }],
  ]);
  assertExact(text, result);
  assert.ok(review(document).results["DSE-014"].every(row => row.passages.every(passage => !passage.recipient)));
  const separated = review({ ...document, text: text.replace(role, `New purpose. ${role}`) }, { governingDocumentId: documentId });
  assert.ok(separated.results["DSE-014"].every(row => row.passages.every(passage => passage.recipient?.kind !== "category")));
});


test("verified governing text retains EEA controller contact, promotion purpose and retention, recipient category and complaint wording", () => {
  const controller = "Example Holdings is the Data Controller of all personal information collected in the EEA, except where a supplemental policy says otherwise. If you have questions about or need further information concerning the legal basis for any specific processing activity or which to contact the Data Controller, please contact at PRIVACY@ EXAMPLE.COM.";
  const purpose = "We may use contact information provided to us through our promotions website to provide the prize or give away for the promotion.";
  const retention = "Once the promotion is over, we delete that information from our systems.";
  const recipient = "We may share your personal data with third party service providers.";
  const complaint = "In many countries you have a right to lodge a complaint with the appropriate data privacy authority if you have concerns.";
  const serviceRetention = "We retain your personal information for the period necessary to: provide you with the services you have requested of us, as needed to comply with legal obligations (e.g., legal hold requirements).";
  const interest = "where the processing is in our legitimate interests( such as processing for administrative purposes, preventing fraud or criminals acts and in support of information security) and not overridden by your data protection interests or fundamental rights and freedoms.";
  const rights = "You may request access to or corrections to your personal data. You may request access to or deletion of your personal information.";
  const text = [controller, "TO COMMUNICATE", purpose, retention, serviceRetention, "WITH THIRD PARTIES", recipient,
    complaint, `However, we will collect personal information from you only where we have your consent to do so, where we have a legal obligation to do so or ${interest}`, rights].join(" ");
  const doc = { ...reviewedGoverningSection(text, purpose), artifactVerificationStatus: "verified" };
  const result = review(doc, { governingDocumentId: documentId });
  for (const [id, quote] of [
    ["DSE-002", controller], ["DSE-004", purpose], ["DSE-006", retention],
    ["DSE-014", recipient], ["DSE-017", complaint],
    ["DSE-005", interest], ["DSE-015", interest], ["DSE-006", serviceRetention],
  ] as const) {
    assert.ok(result.results[id].some(row =>
      row.status === "passage_supported" && row.passages.some(passage => passage.text === quote)), id);
  }
  const category = result.results["DSE-014"].find(row => row.status === "passage_supported")?.passages[0]?.recipient;
  assert.equal(category?.kind, "general");
  assert.deepEqual(result.results["DSE-003"].filter(row => row.status === "passage_supported").map(row => row.subject),
    ["access", "rectification", "erasure"]);
  assertExact(text, result);

  const unverified = review({ ...doc, artifactVerificationStatus: "local_unverified" }, { governingDocumentId: documentId });
  assert.ok(!unverified.results["DSE-002"].some(row => row.status === "passage_supported"));
  assert.ok(!unverified.results["DSE-006"].some(row => row.status === "passage_supported"));
  const quoted = text.replace("we will collect personal information", "we do not collect personal information");
  const quotedDoc = { ...reviewedGoverningSection(quoted, purpose), artifactVerificationStatus: "verified" };
  assert.ok(!review(quotedDoc, { governingDocumentId: documentId }).results["DSE-015"]
    .some(row => row.status === "passage_supported"));
  const unrelated = text.replace(retention, `Marketing preferences have their own rules. ${retention}`);
  const unrelatedDoc = { ...reviewedGoverningSection(unrelated, purpose), artifactVerificationStatus: "verified" };
  assert.ok(!review(unrelatedDoc, { governingDocumentId: documentId }).results["DSE-006"]
    .some(row => row.status === "passage_supported" && row.passages.some(passage => passage.text === retention)));
});
