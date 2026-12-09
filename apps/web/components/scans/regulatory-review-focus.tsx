import type { PublicOptOutSurfaces } from "../../lib/scans/public-first-layer-consent-evidence";
import { signalSnapshotValueClass } from "./signal-snapshot-styles";
import { FindingDisclosureSummary } from "./finding-disclosure-summary";
import type { CaliforniaChoicePresence, CaliforniaPolicyChoiceMethods, CaliforniaFrictionlessGpcException, CaliforniaOptOutPresence } from "../../lib/scans/california-choice-presence";
import { EvidenceJumpLink } from "./evidence-jump-link";
import { DisclosureChevron } from "./report-finding-row";
import { EvidenceStatusBadge } from "./evidence-status-badge";
import { DetailedEvidenceFinding } from "./detailed-evidence-finding";
import { ShadowPolicyEvidenceViewer } from "./report-lab/shadow-policy-evidence-viewer";
import { CaliforniaReviewCoverage as CaliforniaChoiceInspection } from "./california-review-coverage";
import { californiaPrivacyReviewSchema, type CaliforniaPrivacyReview } from "@certscore/contracts";
import React from "react";
import type { PrivacyAuditEvidence } from "@certscore/api-contracts";
export { RegulatoryReviewFocus } from "./report-posture-tabs";
import { type californiaPrivacyEvidence, PRIVACY_TOPIC_LABELS as topicLabels } from "../../lib/scans/california-privacy-evidence";
import { CALIFORNIA_REVIEW_FAMILY_LABELS,californiaCoverageFamilyLabel, type CaliforniaReviewCoverage, type CaliforniaRightsClauseAssessment, type CaliforniaCollectionNoticeAssessment,type CaliforniaCollectionNoticeV2,type CaliforniaCollectionNoticeV3,type CaliforniaCollectionNoticeV4,type CaliforniaCollectionNoticeV5,type RuntimeStoragePurposeV2,type RuntimeScriptEvidence,type CaliforniaSaleSharingAssessment } from "@certscore/contracts";

type CollectionPoint=(CaliforniaCollectionNoticeAssessment|CaliforniaCollectionNoticeV2|CaliforniaCollectionNoticeV3|CaliforniaCollectionNoticeV4|CaliforniaCollectionNoticeV5)["points"][number];
function CollectionNoticePoint({point}:{point:CollectionPoint}) {
  const technical="assessmentScope" in point && point.assessmentScope === "technical_context";
  const label=technical?point.technicalMatch === "exact_name_retained"?"Product mention retained":point.technicalMatch === "not_assessed"?"Product attribution unresolved":"Product mention not retained":
    point.status === "matched_text"?"Category/purpose text matched":point.status === "policy_text_only"?"Partial wording retained":point.status === "not_matched"?"Wording not located":"Limited";
  return <div className="mt-2"><strong>{point.label}: {label}</strong>
    <p>{point.reason}</p>{"categoryMatch" in point && !technical?<p>Category: {point.categoryMatch.replaceAll("_"," ")} · Purpose: {point.purposeMatch.replaceAll("_"," ")} · Association: {point.association.replaceAll("_"," ")}</p>:
      "purposeMatch" in point && !technical?<p>Purpose: {point.purposeMatch.replaceAll("_"," ")}{point.recipientMatch!=="not_assessed"?` · Recipient: ${point.recipientMatch.replaceAll("_"," ")}`:""}{point.scope === "resource_contact_only"?" · Resource contact only":""}</p>:null}
    {"purposeBasis" in point&&point.purposeBasis === "declared_only"?<p>Purpose evidence: website declaration</p>:null}
    {point.passages.map((passage,index)=><blockquote key={index} className="mt-1 border-l-2 border-zinc-200 pl-2">{passage.excerpt}</blockquote>)}
  </div>;
}

function StoragePurposeItem({item,sources}:{item:RuntimeStoragePurposeV2["items"][number];sources:RuntimeScriptEvidence[]}) {
  const declared=item.declaredPurpose;
  const purpose=item.purpose!=="unknown"?item.purpose:declared&&declared.purpose!=="unknown"?`Declared ${declared.purpose} use`:"Unresolved";
  return <div className="mt-2"><strong>{item.name} · {item.kind}</strong><p>Purpose: {purpose}{item.dataOrigin === "document_referrer"?" · Data source: document.referrer":""}</p>
    <p>{declared&&item.purpose === "unknown"?"Named-cookie purpose wording retained in the website’s declaration.":item.reason}</p>
    {declared?<blockquote className="mt-1 border-l-2 border-zinc-200 pl-2"><strong>Website declaration: </strong>{declared.passage.excerpt}</blockquote>:null}
    {item.readUse?<div className="mt-2"><strong>Storage-read/use trace</strong><p>{item.readUse.reason}</p>
      {item.readUse.reads.map(read=><p key={read.evidenceRef}>{read.context.replaceAll("_"," ")} · {read.count} {read.count===1?"read":"reads"} · {read.valueState === "empty"?"empty value":read.valueState === "nonempty"?"non-empty value; contents omitted":read.valueState} · {read.callerUrl}:{read.line}:{read.column}</p>)}
    </div>:null}
    {sources.filter(source=>source.sourceSha256===item.sourceSha256).flatMap(source=>source.facts.filter(fact=>fact.name===item.name||fact.keySource === "enumerated_storage_key"&&item.readUse?.reads.some(read=>read.sourceSha256===source.sourceSha256&&fact.callsite&&read.line===fact.callsite.line&&read.column>=fact.callsite.column&&read.column<fact.callsite.endColumn)).flatMap(fact=>fact.excerpts)).map((excerpt,index)=><pre key={index} className="mt-1 whitespace-pre-wrap break-all rounded bg-zinc-50 p-2 text-[11px]"><code>{excerpt.text}</code></pre>)}
    <p className="text-zinc-500">{item.basis.replaceAll("_"," ")}{item.sourceSha256?` · Source ${item.sourceSha256.slice(0,12)}`:""}</p>
  </div>;
}

type CaliforniaCoverageProps = {coverage?:CaliforniaReviewCoverage;
  rightsAssessment?:CaliforniaRightsClauseAssessment;collectionNoticeAssessment?:CaliforniaCollectionNoticeAssessment|CaliforniaCollectionNoticeV2|CaliforniaCollectionNoticeV3|CaliforniaCollectionNoticeV4|CaliforniaCollectionNoticeV5;saleSharingAssessment?:CaliforniaSaleSharingAssessment};

function californiaCoverageLabel(coverage: CaliforniaReviewCoverage) {
  const supported = coverage.families.filter(row=>row.status === "observed" || row.status === "not_triggered_in_scope").length;
  const review = coverage.families.filter(row=>row.status === "review").length;
  const limited = coverage.families.filter(row=>row.status === "unknown").length;
  const gaps = coverage.families.filter(row=>row.status === "assessed_gap").length;
  if (coverage.contractVersion === "certscore.california-review-coverage.v4") {
    const completed = coverage.families.filter(row=>row.assessmentState === "completed").length;
    const partial = coverage.families.filter(row=>row.assessmentState === "partial").length;
    const limitedCapture = coverage.families.filter(row=>row.assessmentState === "limited").length;
    return `${completed} fully assessed${partial ? ` · ${partial} partial` : ""}${limitedCapture ? ` · ${limitedCapture} limited` : ""}${gaps ? ` · ${gaps} ${gaps === 1 ? "gap" : "gaps"}` : ""}`;
  }
  return `${supported} supported${gaps ? ` · ${gaps} assessed ${gaps === 1 ? "gap" : "gaps"}` : ""} · ${review} to review${limited ? ` · ${limited} limited` : ""}`;
}

export function CaliforniaCoverageSummary({coverage, choicePresence, policyChoiceMethods, frictionlessGpcException, optOutPresence, optOutSurfaces}: Pick<CaliforniaCoverageProps, "coverage"> & {choicePresence?: CaliforniaChoicePresence | null; policyChoiceMethods?: CaliforniaPolicyChoiceMethods | null; frictionlessGpcException?: CaliforniaFrictionlessGpcException | null; optOutPresence?: CaliforniaOptOutPresence; optOutSurfaces?: PublicOptOutSurfaces}) {
  const observedEntrance = Boolean(optOutSurfaces?.bannerControls.length || optOutSurfaces?.footerLinks.length ||
    optOutSurfaces?.siteNavigationControls?.length);
  const optOutState = optOutPresence?.state ?? choicePresence?.state ?? "unknown";
  const optOutLabel=optOutState === "observed" ? "Observed" : optOutState === "not_observed" ? "Not observed" : "Unknown";
  const optOutSummary=<><span className="min-w-0 flex-1 font-medium text-zinc-900">Sale/sharing opt-out</span><span className="shrink-0" data-opt-out-status={optOutState}><EvidenceStatusBadge label={optOutLabel} tone={optOutState === "observed" ? "positive" : optOutState === "not_observed" ? "neutral" : "context"} /></span></>;
  const exceptionReason = !frictionlessGpcException ? "" : frictionlessGpcException.assessment.basis === "qualifying_collection_under_gpc"
    ? "Advertising collection observed under GPC." : frictionlessGpcException.assessment.basis === "required_signal_disclosures_missing"
    ? "Required signal disclosure absent from the complete policy assessment." : "GPC handling and full scope unverified.";
  const coverageLabel = coverage ? californiaCoverageLabel(coverage) : optOutLabel;
  return <details suppressHydrationWarning className="group/signal border-b border-zinc-200 py-2" data-california-coverage>
    <summary className="flex flex-wrap cursor-pointer list-none items-center justify-between gap-x-3 gap-y-1 text-xs leading-4 [&::-webkit-details-marker]:hidden">
      <span className="text-xs font-medium text-zinc-500">California coverage</span>
      <span className={`${signalSnapshotValueClass} max-w-full`}><span>{coverageLabel}</span><DisclosureChevron className="shrink-0 text-zinc-400 group-open/signal:rotate-180" /></span>
    </summary>
    <div className="mt-3 space-y-2 text-xs leading-5 text-zinc-600">
      <div className="border-b border-zinc-200 pb-1" data-california-opt-out-presence>
        {optOutPresence?.signal || optOutPresence?.absenceScope || choicePresence?.labels.length || frictionlessGpcException || policyChoiceMethods?.methods.length ? <details className="group/opt-out-evidence" data-opt-out-evidence>
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded hover:bg-sky-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 [&::-webkit-details-marker]:hidden">{optOutSummary}<span aria-hidden="true" className="inline-flex h-7 w-8 shrink-0 items-center justify-center rounded border border-zinc-200 bg-white text-base font-semibold text-sky-800">…</span><span className="sr-only group-open/opt-out-evidence:hidden">Show opt-out assessment details</span><span className="sr-only hidden group-open/opt-out-evidence:inline">Hide opt-out assessment details</span></summary>
          <div className="space-y-1 pt-2 text-xs">
            {optOutPresence?.absenceScope?<><p>Scope: {optOutPresence.absenceScope}</p><p>{observedEntrance ? "No qualifying opt-out signal was found within this search scope." : "No qualifying opt-out signal was found in the captured evidence."}</p></>:null}
            {optOutPresence?.absenceLimitations?.map(limit=><p key={limit}>{limit}</p>)}
            {optOutPresence?.absenceSourceUrl?<a className="break-all text-sky-800 underline underline-offset-2" href={optOutPresence.absenceSourceUrl} target="_blank" rel="noreferrer">Source page ↗</a>:null}
            {choicePresence?.labels.map(label=><p key={label}>“{label}”</p>)}
            {optOutPresence?.signal ? <>
              {optOutPresence.signal.scopeLabel?<p className="font-medium text-zinc-800">Scope: {optOutPresence.signal.scopeLabel}</p>:null}
              {optOutPresence.signal.evidenceLimitations?.map(limit=><p key={limit}>{{instruction_destination_unverified:'Instruction link destination was not retained.',template_wording_retained:'Policy contains template wording.'}[limit]}</p>)}
              {optOutPresence.signal.sourceQualityPassage?<blockquote className="border-l-2 border-sky-200 pl-2">Template text retained: {optOutPresence.signal.sourceQualityPassage.excerpt}</blockquote>:null}
              {optOutPresence.signal.contextPassage?<blockquote className="border-l-2 border-sky-200 pl-2">{optOutPresence.signal.contextPassage.excerpt}</blockquote>:null}
              <blockquote className="border-l-2 border-sky-200 pl-2">{optOutPresence.signal.passage.excerpt}</blockquote><a className="break-all text-sky-800 underline underline-offset-2" href={optOutPresence.signal.sourceDocumentUrl} target="_blank" rel="noreferrer">{optOutPresence.signal.basis==="visible_dom_opt_out_label"||optOutPresence.signal.scope==="localized_page"?`Source page: ${optOutPresence.signal.sourceDocumentUrl} ↗`:"Source policy ↗"}</a></> : null}
            {policyChoiceMethods?.methods.length ? <section className="mt-3 border-t border-zinc-200 pt-3" data-policy-choice-methods>
              <h3 className="text-xs font-medium text-zinc-600">Methods listed in policy · {policyChoiceMethods.methods.length}</h3>
              <div className="space-y-2 py-2">
                <p>Listed in a linked privacy policy. Homepage availability, sale/sharing scope and effectiveness are not established.</p>
                {policyChoiceMethods.methods.map(method=><div key={method.evidenceRef} className="border-t border-zinc-200 pt-2">
                  <p className="font-medium text-zinc-900">“{method.label}” · {method.method === "email" ? "Email link" : "Web link"}</p>
                  <p className="break-all">{method.destination}</p>
                  <a href={method.sourceDocumentUrl} target="_blank" rel="noreferrer" className="break-all text-sky-800 underline underline-offset-2">Source policy ↗</a>
                </div>)}
              </div>
            </section> : null}
            {frictionlessGpcException ? <section className="mt-3 border-t border-zinc-200 pt-3" data-frictionless-gpc-exception>
              <h3 className="text-xs font-medium text-zinc-600">Frictionless GPC exception</h3>
              <div className="mt-1" data-frictionless-evidence>
                <p><strong className="font-medium text-zinc-800">{frictionlessGpcException.assessment.status === "unresolved" ? "Unresolved" : "Conflicting evidence"}</strong><span className="ml-1.5">· {exceptionReason}</span></p>
                <div className="mt-2 space-y-2">
                  <table className="w-full text-left text-xs"><caption className="sr-only">Frictionless GPC policy declarations</caption>
                    <thead><tr><th scope="col" className="py-1">Policy disclosure</th><th scope="col">Evidence</th></tr></thead>
                    <tbody>{frictionlessGpcException.assessment.disclosures.map(row=><tr key={row.id} className="border-t border-zinc-200">
                      <td className="py-1 pr-2">{{opt_out_right:"Opt-out right described in policy",frictionless_processing:"Frictionless processing statement",signal_setup:"Instructions to enable the signal",other_request_methods:"Other request instructions"}[row.id]}</td>
                      <td>{row.status === "declared" ? "Declared" : "Unresolved"}</td>
                    </tr>)}</tbody>
                  </table>
                  {frictionlessGpcException.assessment.disclosures.flatMap(row=>row.passage?[<blockquote key={row.id} className="border-l-2 border-sky-200 pl-2">{row.passage.excerpt}</blockquote>]:[])}
                  <p>Remaining checks: signal processing, fees, equivalent experience, signal-triggered interruptions and full sale/sharing scope.</p>
                  {frictionlessGpcException.sources.map(source=><a key={source.evidenceRef} href={source.url} target="_blank" rel="noreferrer" className="mr-3 text-sky-800 underline underline-offset-2">Source policy ↗</a>)}
                </div>
              </div>
            </section> : null}
          </div>
        </details> : <div className="flex items-center justify-between gap-3">{optOutSummary}</div>}
      </div>
      {observedEntrance || optOutSurfaces?.footerInspection || optOutSurfaces?.sameVisitFooter || optOutSurfaces?.bannerTimingLimitation || Boolean(optOutSurfaces?.vendorRefusals.length) ? <details data-captured-privacy-controls>
        <summary className="cursor-pointer font-medium text-zinc-800">Captured website controls</summary>
        <div className="mt-2 space-y-2">
            {optOutSurfaces?.bannerControls.length ? <section><h3 className="font-medium text-zinc-800">Banner controls</h3>
              {optOutSurfaces.bannerControls.map(row => <p key={row.evidenceRef}>“{row.label}”{row.settingsEntranceSource === "same_banner_notice" ? " · Banner instructions identify this button as opening privacy settings" : row.opensPreferenceCenter ? " · Labeled to open privacy settings" : ""}</p>)}</section> : null}
            {optOutSurfaces?.siteNavigationControls?.length ? <section><h3 className="font-medium text-zinc-800">Site navigation controls</h3>
              {optOutSurfaces.siteNavigationControls.map(row => <p key={row.evidenceRef}>“{row.label}”</p>)}</section> : null}
            {optOutSurfaces?.bannerTimingLimitation ? <p>Banner timing limited the first-layer inspection.</p> : null}
            {optOutSurfaces?.sameVisitFooter ? <p>Starting-page footer inspection · {optOutSurfaces.sameVisitFooter.coverage === "complete"
              ? "Completed within the inspected footer regions" : optOutSurfaces.sameVisitFooter.coverage === "limited"
              ? "Partial coverage" : "No verified starting-page footer capture"}</p> : null}
            {optOutSurfaces?.sameVisitFooterCapture && <FooterCaptureDetail status={optOutSurfaces.sameVisitFooterCapture}/>}
            {optOutSurfaces?.footerInspection ? <p>{optOutSurfaces.sameVisitFooter ? "Separate policy scan" : "Footer link inspection"} · {optOutSurfaces.footerInspection.status === "complete"
              ? "Completed for rendered named controls" : optOutSurfaces.footerInspection.status === "limited"
              ? "Partial coverage" : optOutSurfaces.footerInspection.status === "unavailable" && optOutSurfaces.footerInspection.reason === "no_policy_run"
              ? "Policy scan did not run" : "No verified inspection for this page"}</p> : null}
            {optOutSurfaces?.footerLinks.length ? <section><h3 className="font-medium text-zinc-800">Footer links</h3>
              {optOutSurfaces.footerLinks.map(row => <p key={row.evidenceRef}>“{row.label}”{row.placement ? " · End-of-page strip" : ""}{row.choiceScope === "ads_privacy" ? " · Ads privacy choices" : ""}{row.destinationKind === "privacy_policy" ? " · Links to a privacy policy" : ""}{row.visibility === "rendered_exposed"
                ? " · Reached by the pointer hit test" : row.visibility === "covered"
                ? " · Covered at the sampled points" : optOutSurfaces.sameVisitFooter ? " · Observed on the policy scan" : ""}</p>)}</section> : null}
            {optOutSurfaces?.sameVisitFooter?.otherControls.length ? <section><h3 className="font-medium text-zinc-800">Other footer observations</h3>
              {optOutSurfaces.sameVisitFooter.otherControls.map(row => <p key={row.evidenceRef}>“{row.label}” · {row.visibility === "hidden"
                ? "Hidden at capture" : row.visibility === "offscreen_unverified" ? "Outside the inspected viewport" : "Visibility unverified"}</p>)}</section> : null}
            {optOutSurfaces?.vendorRefusals.length ? <section><h3 className="font-medium text-zinc-800">Vendor-specific refusals</h3>
              {optOutSurfaces.vendorRefusals.map(row => <p key={row.evidenceRef}>“{row.label}”</p>)}</section> : null}
            {observedEntrance ? <p>Opt-out submission and effectiveness were not verified from these controls.</p> : null}
        </div>
      </details> : null}
      <EvidenceJumpLink targetId="california-privacy-evidence" className="inline-block text-xs">View California assessment ↓</EvidenceJumpLink>
    </div>
  </details>;
}

type CoverageFamily = CaliforniaReviewCoverage["families"][number];
type CoveragePassage = { label: string; excerpt: string; evidenceRef: string; textSha256?: string };

function coveragePassages(family: CoverageFamily["id"], coverage: CaliforniaReviewCoverage, assessments: CaliforniaCoverageProps): CoveragePassage[] {
  if (family === "california_rights" && assessments.rightsAssessment)
    return assessments.rightsAssessment.topics.flatMap(topic => topic.passages.map(passage => ({
      ...passage, label: `${topic.topic.replaceAll("_", " ")} · ${topic.status.replaceAll("_", " ")} · ${topic.context.replaceAll("_", " ")}`,
    })));
  if (family === "sale_sharing" && assessments.saleSharingAssessment)
    return assessments.saleSharingAssessment.topics.flatMap(topic => topic.passages.map(passage => ({
      ...passage, label: `${topic.topic.replaceAll("_", " ")} · ${topic.status.replaceAll("_", " ")}`,
    })));
  if (family === "collection_notice" && assessments.collectionNoticeAssessment)
    return assessments.collectionNoticeAssessment.points.filter(point => !("assessmentScope" in point) || point.assessmentScope !== "technical_context")
      .flatMap(point => point.passages.map(passage => ({ ...passage, label: point.label })));
  const topics: Record<CoverageFamily["id"], readonly string[]> = {
    privacy_notice: ["categories", "purposes", "retention"],
    california_rights: ["right_to_know", "right_to_delete", "right_to_correct", "non_discrimination"],
    request_methods: ["request_method"], sale_sharing: ["sale_sharing_statement"],
    collection_notice: [], privacy_choices: [],
  };
  return coverage.topics.filter(row => topics[family].includes(row.topic))
    .map(row => ({ ...row, label: row.topic.replaceAll("_", " ") }));
}

export function CaliforniaCoverageDetails({coverage,rightsAssessment,collectionNoticeAssessment,saleSharingAssessment}: CaliforniaCoverageProps) {
  if (!coverage) return null;
  const technicalPoints=(collectionNoticeAssessment?.contractVersion === "certscore.california-collection-notice-matching.v3" || (collectionNoticeAssessment?.contractVersion === "certscore.california-collection-notice-matching.v4" || collectionNoticeAssessment?.contractVersion === "certscore.california-collection-notice-matching.v5"))?collectionNoticeAssessment.points.filter(point=>point.assessmentScope === "technical_context"):[];
  return <section className="text-xs leading-5 text-zinc-600" data-california-assessment-coverage>
    <h3 className="font-semibold text-sm text-zinc-800">Assessment coverage</h3>
    <p className="mt-2">Assessed against CCPA/CPRA requirements assuming the law applies. Business applicability is undetermined.</p>
    <div className="mt-3 divide-y divide-zinc-200 border-t border-zinc-200">{coverage.families.map(row => {
      const title = CALIFORNIA_REVIEW_FAMILY_LABELS[row.id];
      const description = californiaCoverageFamilyLabel(row);
      const [status, followUp] = description.split(" · ");
      const tone = row.status === "assessed_gap" ? "concern" : row.status === "unknown" ? "limited"
        : row.status === "review" ? "review" : row.status === "not_triggered_in_scope" ? "context" : "positive";
      const passages = coveragePassages(row.id, coverage, {rightsAssessment, collectionNoticeAssessment, saleSharingAssessment})
        .flatMap(passage => {
          const source = coverage.sourceDocuments.find(doc => doc.evidenceRef === passage.evidenceRef &&
            (!passage.textSha256 || doc.sha256 === passage.textSha256));
          return source && row.evidenceRefs.includes(source.evidenceRef) ? [{ passage, source }] : [];
        });
      return <DetailedEvidenceFinding key={row.id} title={title} summary={row.reason}
        badge={<EvidenceStatusBadge label={status!} description={description} tone={tone} />}
        headerActions={passages.length > 0 && <ShadowPolicyEvidenceViewer findingLabel={title}>
          {passages.map(({passage, source}, index) => <section key={index}>
            <h3 className="font-semibold text-zinc-900">{passage.label}</h3>
            <blockquote className="my-2 border-l-2 border-sky-200 pl-3">{passage.excerpt}</blockquote>
            <a className="break-all text-sky-800 underline" href={source.url} target="_blank" rel="noreferrer">{source.url}</a>
          </section>)}
        </ShadowPolicyEvidenceViewer>}
        showEvidenceTools={false} evidenceJson={{}} correctionSteps={[]}>
        {followUp && <p>Follow-up: {followUp}.</p>}
        {row.evidenceRefs.length ? <><p className="font-medium">Evidence references</p><ul className="space-y-1 break-all">
          {row.evidenceRefs.map((ref, i) => <li key={i}>{ref}</li>)}
        </ul></> : <p>No evidence references retained for this assessment.</p>}
      </DetailedEvidenceFinding>;
    })}</div>
    {rightsAssessment ? <details className="mt-3" data-california-rights-clauses><summary className="cursor-pointer font-medium">Rights clause assessment</summary>
      <p className="mt-1">General consumer wording is distinguished from California-specific wording. Retention or security text does not establish a consumer deletion right.</p>
      {rightsAssessment.topics.map(topic=><div key={topic.topic} className="mt-2"><strong>{topic.topic.replaceAll("_"," ")}: {topic.status === "disclosed" ? "Rights wording retained" : topic.status === "not_observed" ? "Not observed" : "Needs interpretation"}</strong>
        <p>{topic.reason}</p>{topic.status === "disclosed" ? <p>{topic.context.replaceAll("_"," ")}</p> : null}
        {topic.passages.map((passage,index)=><blockquote key={index} className="mt-1 border-l-2 border-zinc-200 pl-2">{passage.excerpt}</blockquote>)}
        {topic.excludedPassages.length ? <details className="mt-1"><summary className="cursor-pointer">Excluded retention/security wording</summary>{topic.excludedPassages.map((passage,index)=><blockquote key={index} className="mt-1 border-l-2 border-zinc-200 pl-2">{passage.excerpt}</blockquote>)}</details> : null}
      </div>)}
    </details> : null}
    {saleSharingAssessment ? <details className="mt-3" data-california-sale-sharing-clauses><summary className="cursor-pointer font-medium">Sale/sharing clause assessment</summary>
      <p className="mt-1">Policy claims are assessed separately for sale, advertising-related sharing, operational disclosures and analytics. Recipient legal roles and actual practices remain separate.</p>
      {saleSharingAssessment.topics.map(topic=><div key={topic.topic} className="mt-2"><strong>{topic.topic.replaceAll("_"," ")}: {topic.status.replaceAll("_"," ")}</strong>
        <p>{topic.reason}</p>{topic.passages.map((passage,index)=><blockquote key={index} className="mt-1 border-l-2 border-zinc-200 pl-2">{passage.excerpt}</blockquote>)}
      </div>)}
    </details> : null}
    {collectionNoticeAssessment ? <details className="mt-3" data-california-collection-matching><summary className="cursor-pointer font-medium">Collection-notice matching</summary>
      <p className="mt-1">Matches compare observed fields or activity with retained notice text and its association. Notice timing and legal adequacy remain unassessed.</p>
      {collectionNoticeAssessment.points.filter(point=>!("assessmentScope" in point) || point.assessmentScope!=="technical_context").map(point=><CollectionNoticePoint key={point.id} point={point}/>)}
      {(collectionNoticeAssessment.contractVersion === "certscore.california-collection-notice-matching.v4" || collectionNoticeAssessment.contractVersion === "certscore.california-collection-notice-matching.v5")?<details className="mt-3" data-runtime-storage-purposes><summary className="cursor-pointer font-medium">Cookie/storage purpose evidence</summary>
        {collectionNoticeAssessment.runtimePurposeAssessment.items.map(item=><StoragePurposeItem key={`${item.kind}:${item.name}`} item={item} sources={collectionNoticeAssessment.runtimePurposeAssessment.retainedSources}/>)}
      </details>:null}
      {technicalPoints.length?<details className="mt-3" data-california-technical-context><summary className="cursor-pointer font-medium">Technical product lookups · {technicalPoints.length}</summary>
        {technicalPoints.map(point=><CollectionNoticePoint key={point.id} point={point}/>)}</details>:null}
      {!collectionNoticeAssessment.points.length ? <p className="mt-2">No collection points were available for matching in this retained inventory.</p> : null}
    </details> : null}
    {coverage.topics.length ? <details className="mt-2"><summary className="cursor-pointer">Retained policy passages</summary>
      {coverage.topics.map((row,index)=><blockquote className="mt-2 border-l-2 border-zinc-200 pl-2" key={`${row.topic}-${index}`}>
        <strong>{row.topic.replaceAll("_"," ")}</strong>: {row.excerpt}
      </blockquote>)}</details> : null}
  </section>;
}

const californiaNoticeLabels = {
  privacy_policy: "Privacy policy",
  california_notice: "California privacy notice",
  notice_at_collection: "Notice at collection",
} as const;

export function CaliforniaNoticeEvidence({ notices, rightsAssessment }: {
  notices: PrivacyAuditEvidence["notices"];
  rightsAssessment?: CaliforniaCoverageProps["rightsAssessment"];
}) {
  const rightsLabels = { right_to_know: "Access", right_to_delete: "Deletion", right_to_correct: "Correction", non_discrimination: "Non-discrimination" } as const;
  const rights = rightsAssessment?.topics.filter(topic => topic.status === "disclosed" && topic.passages.length)
    .map(topic => rightsLabels[topic.topic]) ?? [];
  if (!notices.length && !rights.length) return null;
  return <div className="mt-3 space-y-3 text-xs leading-5" data-california-notice-evidence>
    {notices.map(notice => <div key={notice.evidenceRef}>
      <a className="break-words font-medium text-sky-800 underline" href={notice.url} target="_blank" rel="noreferrer">{californiaNoticeLabels[notice.kind]}</a>
      {notice.passages.length ? <ul aria-label="Notice topics" className="mt-1 flex flex-wrap gap-1.5">
        {[...new Set(notice.passages.map(passage => passage.topic))].map(topic =>
          <li key={topic} className="rounded-md bg-slate-50 px-2 py-0.5 text-slate-700">{topicLabels[topic]}</li>)}
      </ul> : null}
    </div>)}
    {rights.length ? <div>
      <p className="font-medium text-zinc-800">Rights wording found</p>
      <ul aria-label="Rights wording found" className="mt-1 flex flex-wrap gap-1.5">
        {rights.map(right => <li key={right} className="rounded-md bg-slate-50 px-2 py-0.5 text-slate-700">{right}</li>)}
      </ul>
    </div> : null}
  </div>;
}

export function CaliforniaVerifiedPrivacyControls({ controls }: { controls: PrivacyAuditEvidence["controls"] }) {
  if (!controls.length) return null;
  return <section className="mt-3 space-y-1.5 text-xs leading-5" data-california-verified-controls>
    <h4 className="font-semibold text-zinc-800">Verified privacy controls</h4>
    <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200">
      {controls.map(control => <li key={control.evidenceRef} className="px-3 py-2">
        {control.destinationUrl ?
          <a className="break-words font-medium text-sky-800 underline" href={control.destinationUrl} target="_blank" rel="noreferrer">{control.label}</a> :
          <span className="break-words font-medium text-zinc-800">{control.label}</span>}
        <p className="text-zinc-600">{control.placement.replaceAll("_", " ")} · {control.retrieval === "fetched" ? "Destination retrieved" : control.retrieval === "not_attempted" ? "Destination not fetched" : `Destination fetch ${control.retrieval.replaceAll("_", " ")}`}</p>
        <p className="break-words text-zinc-500">Evidence {control.evidenceRef}</p>
      </li>)}
    </ul>
  </section>;
}

export function CaliforniaPrivacyWorkpaper({ privacy, scanId, assessment, gpcAvailable = false, homepage = false, ...coverageProps }: CaliforniaCoverageProps & {
  privacy: ReturnType<typeof californiaPrivacyEvidence>;
  scanId?: string;
  assessment?: CaliforniaPrivacyReview | null;
  gpcAvailable?: boolean;
  homepage?: boolean;
}) {
  const { evidence, candidates } = privacy;
  const parsedAssessment = californiaPrivacyReviewSchema.safeParse(assessment);
  const registration = parsedAssessment.success && parsedAssessment.data.contractVersion === "certscore.california-privacy-review.v10" &&
    (!scanId || parsedAssessment.data.scanId === scanId) ? parsedAssessment.data.agentRegistrationAssessment : undefined;
  return <details id="california-privacy-evidence" className="mt-3 scroll-mt-6 text-xs text-zinc-700" data-california-review-details>
    <summary className="report-evidence-link w-fit cursor-pointer py-1 font-medium">View California assessment</summary>
    <div className="mt-2 space-y-4 border-l border-zinc-200 pl-3">
      <CaliforniaCoverageDetails {...coverageProps} />
      {registration ? <section data-california-agent-registration>
        <h4 className="font-semibold">Authorized-agent registration requirement</h4>
        <blockquote className="mt-2 border-l-2 border-zinc-200 pl-3">{registration.excerpt}</blockquote>
        <p className="mt-2 text-xs">Review the stated registration condition and available authorization routes for individuals acting as agents.</p>
        <a className="mt-1 inline-block break-all text-sky-800 underline" href={registration.sourceDocumentUrl} target="_blank" rel="noreferrer">Retained policy source</a>
        <p className="text-xs text-zinc-500">Evidence {registration.evidenceRef}</p>
      </section> : null}
      <CaliforniaChoiceInspection assessment={assessment && (!scanId || assessment.scanId === scanId) ? assessment : undefined} homepage={homepage} />
      {!evidence ? <p>No verified privacy-choice or notice evidence was retained for this visit.</p> : <>
        {candidates.length ? <section className="space-y-2">
          <h4 className="font-semibold">Unverified privacy links</h4>
          {candidates.map(row => <div key={row.evidenceRef} className="text-zinc-600">
            <span>Link identified: “{row.label}” · {row.verification === "visibility_unverified" ? "visibility not verified" : "accessible name not verified"}.</span>
            <a className="ml-2 break-all text-sky-800 underline" href={row.destinationUrl} target="_blank" rel="noreferrer">Retained destination</a>
            <p className="text-xs text-zinc-500">Evidence {row.evidenceRef}</p>
          </div>)}
        </section> : null}
        {evidence.notices.length ? <section className="space-y-2">
          <h4 className="font-semibold">Retained notice passages</h4>
          {evidence.notices.map(notice => <div key={notice.evidenceRef} className="space-y-2">
            <p className="font-medium">{californiaNoticeLabels[notice.kind]}</p>
            <p className="text-zinc-500">{notice.directlyLinkedFromScannedPage ? "Linked from the scanned page" : "Direct link not established"} · Evidence {notice.evidenceRef}</p>
            {notice.passages.length ? notice.passages.map(passage => <blockquote className="border-l-2 border-zinc-200 pl-3 leading-5" key={passage.topic}>
              <p className="font-medium">{topicLabels[passage.topic]}</p>
              <p>{passage.excerpt}</p>
            </blockquote>) : <p>No supported topic passage located in the retained excerpt.</p>}
          </div>)}
        </section> : null}
        {evidence.truncated ? <p>Display limits apply; this workpaper is not an exhaustive inventory of privacy surfaces.</p> : null}
        <dl className="space-y-2 border-t border-zinc-200 pt-3 text-xs leading-5 text-zinc-600">
          <div><dt className="font-medium text-zinc-800">Evidence scope</dt><dd>This passive scan verifies visible links, retained destinations, and located notice topics. It does not submit opt-out choices or determine whether the notice is complete.</dd></div>
          <div><dt className="font-medium text-zinc-800">Evidence provenance</dt><dd className="break-words">Captured {evidence.capturedAt} · Source SHA-256: {evidence.sourceHash}</dd></div>
        </dl>
      </>}
      {gpcAvailable ? <EvidenceJumpLink targetId="gpc-evidence">View GPC evidence ↓</EvidenceJumpLink> : null}
    </div>
  </details>;
}

function FooterCaptureDetail({status}: {status: NonNullable<import("../../lib/scans/public-first-layer-consent-evidence").PublicOptOutSurfaces["sameVisitFooterCapture"]>}) {
  const descriptions: Partial<Record<typeof status.reason,string>> = {
    no_budget:"The capture budget ended before the footer read.",timed_out:"The footer read timed out.",
    aborted:"The scan stopped before the footer read completed.",page_closed:"The page closed before the footer read completed.",
    source_unavailable:"The scanner could not verify the original page identity.",document_mismatch:"The footer and report evidence refer to different documents.",
    read_failed:"The browser could not complete the footer read.",invalid_packet:"The retained footer evidence could not be verified.",
    lane_stopped:"The consent scan stopped before the footer checkpoint.",not_retained:"The scan retained no footer checkpoint.",
    primary_snapshot_missing:"The original page snapshot was unavailable.",primary_snapshot_ambiguous:"Several snapshots claimed to be the original page.",
  };
  return <>{descriptions[status.reason] && <p>{descriptions[status.reason]}</p>}
    {status.unsupportedControlName && <p>A privacy-related footer control had an unverified purpose.</p>}
    {status.unverifiedGeometry && <p>Visibility or pointer access remained unverified for a named footer control.</p>}</>;
}
