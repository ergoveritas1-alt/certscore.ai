import { CALIFORNIA_SITE_INTEGRITY_SCORE_VERSION } from "../../lib/scans/site-integrity-score-policy";
import { CALIFORNIA_CHOICE_ENFORCEMENT_TOTALS, CALIFORNIA_PRESENCE_REVIEW_TOTALS, CALIFORNIA_VERIFIED_COLLECTION_TOTALS } from "../../lib/scans/california-choice-enforcement-policy";
import { CANONICAL_OVERALL_SCORE_VERSION } from "../../lib/scans/california-gpc-response-policy";
import { CALIFORNIA_ADDITIONAL_SCORE_VERSION, CALIFORNIA_REGULATORY_SCORE_RULES } from "../../lib/scans/california-regulatory-score";
import { SCORE_BASE, SCORE_FLOOR, SCORING_RULES, SCORING_FAMILIES, SCORING_POLICY_VERSION, SCORING_RULE_BY_ID, scoringRuleDescription } from "../../lib/scans/scoring-policy";

export const metadata = {
  title: "Scoring policy review",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default function ScoringReviewPage() {
  const integrityRule = SCORING_RULE_BY_ID.get("site_integrity_hidden_outbound_links")!;
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-sky-700">CertScore.ai · Scoring policy</p>
          <h1 className="text-3xl font-semibold tracking-tight">EU and California scoring policies</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">The two review postures use separate scoring policies over the same retained visit. California-specific findings affect the California score; the established overall score uses GDPR/ePrivacy-weighted rules.</p>
          <div className="mt-5 rounded-xl bg-slate-950 px-5 py-4 text-sm text-white">
            <strong>EU/overall score = max({SCORE_FLOOR}, {SCORE_BASE} − eligible deductions after shared category caps)</strong>
            <p className="mt-1 text-slate-300">The California score has its own policy below. The EU/overall score has a floor of {SCORE_FLOOR}. Highlighted rows apply across assessed pages under that policy. Repeated evidence counts once across the site. “Homepage only” carries the homepage deduction into the full-site score.</p>
          </div>
        </header>

        <section aria-labelledby="ccpa-scoring-heading" className="mb-7 rounded-xl border border-sky-200 bg-white p-5 sm:p-6">
          <h2 id="ccpa-scoring-heading" className="text-xl font-semibold tracking-tight">CCPA/CPRA posture score</h2>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-600">The California starting-page score uses its own versioned policy and assumes CCPA/CPRA applies. It begins at 100 and deducts only for supported canonical findings. Both postures include the same verified WCAG category effects, capped at 12 points per posture; repeated evidence does not multiply them. Concealed outbound links use the same 13-point first occurrence, 5-point increments and 37-point cap in both postures ({CALIFORNIA_SITE_INTEGRITY_SCORE_VERSION}); historical overall-only effects retain their original policy. The shared privacy-notice gap can affect both postures. The recipient schedules below apply separately to GPC and Reject. Each recipient receives its strongest eligible tier once per visit. The combined partial deduction is capped at {CALIFORNIA_PRESENCE_REVIEW_TOTALS.at(-1)} points and the whole family at {CALIFORNIA_CHOICE_ENFORCEMENT_TOTALS.at(-1)}. A mixed visit is also capped at the full schedule for its distinct recipient count. Explicit opt-out shares recipient credit. A verified GPC acknowledgment with the applicable opt-out still off can trigger the initial full effect. Supported deductions or verified complete governing-policy evidence can support a numerical score while unrelated capture remains limited. Coverage stays visible; unassessed checks do not become passes. For new captures, advertising activity plus strictly supported opt-out absence and a verified GPC contradiction uses that same recipient family, replacing overlapping opt-out and GPC effects. A supported recorded GPC opt-out plus independent proof that another method is required uses eight points when that method is not observed; it is absorbed by any stronger choice-enforcement family effect. Unknown GPC evidence creates neither combined branch. The current policy also deducts once for an evidence-bound core-rights disclosure omission after complete, owned, untranslated English policy inspection. Clause assessment separates consumer rights from retention/security wording. Ambiguous wording stays review; missing capture remains neutral. The authorized-agent registration rule shares the rights allowance: an existing rights-disclosure or rights-information destination deduction absorbs it. Collection-notice matching records field/activity relevance and notice association without adding an automatic deduction.</p>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-600">Under {CALIFORNIA_ADDITIONAL_SCORE_VERSION}, a complete search can support a missing collection notice, and complete linked notice text can support a verified retention omission. A shared privacy-notice gap and a missing collection notice count once when they describe the same absence. An explicit account requirement on a verified sale/sharing opt-out or sensitive-information limit destination also counts once. Qualified advertising collection after a recorded Reject appears in California findings under the existing recipient schedule. Verified sensitive form data sent to an external recipient is a review item.</p>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-600">California’s GPC processing-status display is currently a review check. The proposed 2-point deduction requires verified business applicability and a complete inspection showing the status was absent. The current scan evidence supports reporting visible messages and leaves incomplete results at zero. An existing scored GPC contradiction covers the same defect.</p>
          <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[600px] text-left text-sm">
              <caption className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-left font-semibold">California deductions · starting page</caption>
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600"><tr><th scope="col" className="px-4 py-2">Supported finding</th><th scope="col" className="px-4 py-2">Points</th><th scope="col" className="px-4 py-2">Evidence gate</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                <tr><th scope="row" className="px-4 py-3 font-medium">GPC or Reject · presence</th><td className="px-4 py-3">{CALIFORNIA_PRESENCE_REVIEW_TOTALS.slice(1).join(" / ")} points for 1–8+ recipients</td><td className="px-4 py-3">Verified non-essential cookie or service presence after an applicable Reject click or under delivered GPC. Request-specific processing restrictions apply.</td></tr>
                <tr><th scope="row" className="px-4 py-3 font-medium">GPC or Reject · verified collection</th><td className="px-4 py-3">{CALIFORNIA_VERIFIED_COLLECTION_TOTALS.slice(1).join(" / ")} points for 1–4+ recipients</td><td className="px-4 py-3">A successful collection event is verified for the recipient. Sale or sharing purpose remains unresolved. Request-specific processing restrictions apply.</td></tr>
                <tr><th scope="row" className="px-4 py-3 font-medium">GPC or Reject · full</th><td className="px-4 py-3">{CALIFORNIA_CHOICE_ENFORCEMENT_TOTALS.slice(1).join(" / ")} points for 1–8+ recipients</td><td className="px-4 py-3">Successful, attributed collection with request-specific evidence supporting a qualifying sale or sharing purpose.</td></tr>
                {CALIFORNIA_REGULATORY_SCORE_RULES.map(rule => <tr key={rule.policyKey}><th scope="row" className="px-4 py-3 font-medium">{rule.label}</th><td className="px-4 py-3">−{rule.findingId === "california_privacy_choice_not_observed" ? "8 / 15–47 (shared recipient family)" : rule.findingId === "california_sale_sharing_opt_out_activity" ? "15–47 (shared with GPC)" : "nonDiscriminationOnlyPoints" in rule && rule.nonDiscriminationOnlyPoints ? `${rule.nonDiscriminationOnlyPoints} (non-discrimination only) / ${rule.points} (broader rights)` : rule.points}</td><td className="px-4 py-3">Verified typed assessment → eligible concern policy → reportable unified finding</td></tr>)}
                <tr><th scope="row" className="px-4 py-3 font-medium">Hidden outbound links (shared)</th><td className="px-4 py-3">{scoringRuleDescription(integrityRule)}; capped at {SCORING_FAMILIES.site_integrity.cap}</td><td className="px-4 py-3">Verified retained occurrences → concern policy → reportable unified finding; duplicates count once</td></tr>
                <tr><th scope="row" className="px-4 py-3 font-medium">Privacy notice unavailable (shared)</th><td className="px-4 py-3">−10</td><td className="px-4 py-3">Canonical checklist gap from retained policy evidence</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-600">Coverage separately records privacy notices, California rights, request methods, collection notices, sale/sharing disclosures and choices. Completed rights omissions appear as assessed gaps, separately from unresolved review. Sale, advertising-related sharing, operational disclosures and analytics claims are assessed independently. Collection assessment separates data categories, purposes and notice association. Exact product-name lookups remain technical context. Completed policy/page assessments are labeled separately from unresolved purpose, recipient-role and obligation follow-ups. A named-choice inspection alone cannot yield a score. An absent named sale/sharing choice receives no automatic deduction while obligations and alternatives are unresolved. Retained policy claims and discoverable request methods do not establish legal applicability or successful request handling. Historical v1–v6 assessments retain their recorded policy and amounts. A score is a risk signal, not a compliance grade.</p>
        </section>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <caption className="border-b border-slate-200 px-5 py-4 text-left font-semibold">Canonical deductions <span className="ml-2 text-xs font-normal text-slate-500">Points subtracted · {SCORING_POLICY_VERSION} · {CANONICAL_OVERALL_SCORE_VERSION}</span></caption>
            <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
              <tr>{["Deduction type", "Single page", "Full site", "Shared category cap"].map(label => <th key={label} scope="col" className="px-5 py-3">{label}</th>)}</tr>
            </thead>
            <tbody>
              {SCORING_RULES.map((rule, index) => (
                <tr key={rule.id} id={`deduction-${rule.family === "accessibility" ? rule.id : rule.anchor}`} className={`border-t border-slate-100 align-top hover:bg-sky-50 ${rule.siteWide ? "bg-sky-50/50" : ""}`}>
                  <th scope="row" className="w-[28%] px-5 py-4 font-medium"><span className="mr-2 text-xs tabular-nums text-slate-400">{String(index + 1).padStart(2, "0")}</span>{rule.label}</th>
                  <td className="w-[26%] px-5 py-4 leading-6">{scoringRuleDescription(rule)}</td>
                  <td className="w-[29%] px-5 py-4 leading-6 text-slate-600">{rule.siteWide ? `Site-wide: ${scoringRuleDescription(rule)}. ${rule.identity ? rule.family === "site_integrity" ? "Each verified page/link occurrence counts once; the cap applies once across the site." : "Each eligible identity counts once." : "Applied once across assessed pages."}` : "Homepage only; applied once"}</td>
                  <td className="px-5 py-4 text-slate-600">{SCORING_FAMILIES[rule.family].label} · {SCORING_FAMILIES[rule.family].cap}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="mt-5 space-y-2 text-xs leading-5 text-slate-500">
          <p>Caps are shared across rows in the same category. Repeated page observations do not multiply flat deductions. Identity-based deductions count each eligible identity once across the site.</p>
          <p>Accessibility deducts at most {SCORING_FAMILIES.accessibility.cap} points from each EU and California posture score. Each category charges once across assessed pages. Keyboard and reproduced focus barriers share one allowance. Overlapping image/link barriers charge the stronger category once; unresolved overlap receives the same conservative allowance.</p>
          <p>Obsolete transfer guidance deducts {SCORING_RULES.find(rule => rule.id === "outdated_transfer_framework_reference")?.points} points once across the site only when verified retained policy text presents it as current guidance. Historical or explicitly corrected references remain neutral. This is a disclosure-quality finding, not proof of unlawful transfers.</p>
          <p>Missing or unverified evidence does not itself create a deduction. An inventory “Review” label does not automatically deduct points.</p>
          <p>Sources of truth: scoring-policy.ts and california-regulatory-score.ts. Evidence eligibility remains governed by canonical concern policy. Stored historical reports retain their recorded policy version.</p>
        </footer>
      </div>
    </main>
  );
}
