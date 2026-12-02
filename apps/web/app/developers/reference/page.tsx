import type { Metadata } from "next";
import { createPageMetadata } from "../../../lib/seo";
import { ApiReadRatePolicyDetails, CodeBlock, DeveloperShell, Section, apiV2Routes } from "../developer-pages";

const description =
  "Reference for the CertScore.ai API v2 resource model, OpenAPI contract, status lifecycle, public-safe evidence summaries, errors, throttling, and legal posture.";

export const metadata: Metadata = createPageMetadata({
  description,
  path: "/developers/reference",
  robots: {
    follow: true,
    index: true
  },
  title: "CertScore.ai API reference"
});

export default function DeveloperReferencePage() {
  return (
    <DeveloperShell activePath="/developers/reference" title="API reference" description={description}>
      <div className="space-y-12">
        <Section id="forms-evidence" eyebrow="Report evidence" title="Forms, fields and snapshot links">
          <p className="text-sm leading-7 text-slate-600">Follow <code>scan.links.formsEvidence</code>, or request <code>GET /api/v2/scans/&#123;scanId&#125;/report-evidence?section=forms</code>. The response includes retained field metadata, evidence references, capture phase and screenshot links, including forms observed after Accept. Follow its cursor with the same section for all entries, or add <code>format=download</code> for one JSON document. Resolve <code>reportContentRef</code> pointers within the document.</p>
          <p className="mt-3 text-sm leading-7 text-slate-600">Download each available <code>snapshot.url</code> separately for its verified JPEG, using the same API read bearer credential as the report. Eligible anonymous scans require no credential. Form and image reads reuse retained evidence and do not start a new scan.</p>
          <p className="text-sm leading-7 text-slate-600">Add <code>workpaper=tracking</code> for the starting-page tracking inventory, observed privacy choices, notice passages and GPC evidence. The response includes JSON and CSV download links; preserve the workpaper selector on cursor continuation. Workspace access and existing read quotas apply. Scan resources expose <code>privacyAuditEvidence</code> and <code>gpcResponse.activityComparison</code> when retained. The <code>gpcResponse.californiaStatusDisplay</code> field reports a verified visitor-facing message or an undetermined result. The <code>postureScores.ccpaCpra.privacyPolicyRevision</code> field carries the retained California revision-date assessment.</p>
          <p className="mt-3 text-sm leading-7 text-slate-600">Public reports and workspace reports keep their existing access boundaries. Full-site exports include retained additional-page forms only after the crawl completes. Missing or withheld snapshots remain unavailable. Inventory review labels do not establish a finding or consent validity.</p>
          <p className="mt-3 text-sm leading-7 text-slate-600">Reports provide verified, masked form crops when screenshot capture succeeds; not every detected form has a screenshot. A declared/configured destination is the form action, not evidence that CertScore.ai submitted the form or observed a transfer.</p>
          <a className="mt-4 inline-block text-sky-700 underline" href="/guides/website-form-scanning">Forms coverage and review guide</a>
        </Section>
        <Section eyebrow="Routes" title="API v2 resources">
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-[760px] table-fixed w-full text-left text-sm">
              <colgroup>
                <col className="w-[12%]" />
                <col className="w-[34%]" />
                <col className="w-[54%]" />
              </colgroup>
              <thead className="bg-slate-100 text-xs uppercase tracking-[0.14em] text-slate-600">
                <tr>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {apiV2Routes.map(([method, route, purpose]) => (
                  <tr key={`${method}-${route}`}>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-950">{method}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800">{route}</td>
                    <td className="px-4 py-3 leading-6 text-slate-600">{purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section eyebrow="Contract" title="OpenAPI and operation IDs">
          <CodeBlock>{`GET https://certscore.ai/api/v2/openapi.json`}</CodeBlock>
          <p className="max-w-3xl text-sm leading-7 text-slate-600">
            The OpenAPI contract uses stable operation IDs, explicit status examples, error examples, retry guidance, and public-safe
            evidence language for generic AI agents and developer tools.
          </p>
        </Section>

        <Section eyebrow="Scoring" title="EU and California postures">
          <p className="max-w-3xl text-sm leading-7 text-slate-600">
            Completed scan and status resources expose <code>postureScores.gdprEprivacy</code> and <code>postureScores.ccpaCpra</code>, each with a score, policy version, coverage and starting-page scope. New California assessments also expose <code>ccpaCpra.coverageSummary</code> with six evidence families, score readiness and the assumption that CCPA applies; actual business applicability remains undetermined. In California policy evidence, a missing core rights disclosure appears as a low-priority Review item. Its optional <code>applicabilityGuidance</code> gives coverage checks and sources. Treat policy versions as versioned identifiers. The existing <code>score</code> remains the EU-weighted overall score for compatibility. Current reportable completed scans receive both scores even when individual checks remain unresolved; coverage completeness is separate from score availability. Historical and failed-capture resources may retain null scores. Both scores interpret the retained visit; changing posture does not change where the scan ran or establish legal compliance.
          </p>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">
            The same <code>postureScores</code> object appears in full and focused report-evidence responses and in MCP scan bundles. Use the coverage field before comparing scores across sites or scan locations.
          </p>
        </Section>

        <Section id="what-is-pulse" eyebrow="Projection" title="What is Pulse?">
          <p className="max-w-3xl text-sm leading-7 text-slate-600">
            Pulse is CertScore.ai&apos;s compact public projection for agents and developer workflows. It packages the scan summary,
            top findings, evidence highlights, caveats, links, and disclaimer text derived from the same already-projected public scan
            resources and findings. API v2 exposes the scan resource as the durable object, while the Pulse wrapper is useful when an
            agent needs the report-style projection in one response. Response types such as{" "}
            <code className="rounded bg-white px-1">certscore_pulse</code> and{" "}
            <code className="rounded bg-white px-1">certscore_pulse_evidence</code> refer to that projection.
          </p>
        </Section>

        <Section eyebrow="Examples" title="Small response shapes">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-950">Scan creation</h3>
              <CodeBlock>{`{
  "type": "certscore_scan_job",
  "jobId": "job_123",
  "scanId": "00000000-0000-4000-8000-000000000123",
  "domain": "ergoveritas.com",
  "status": "queued",
  "retryAfterSeconds": 1
}`}</CodeBlock>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-950">Pending or running status</h3>
              <CodeBlock>{`{
  "type": "certscore_scan_job",
  "jobId": "job_123",
  "scanId": "00000000-0000-4000-8000-000000000123",
  "status": "running",
  "phase": "runtime_observation",
  "retryAfterSeconds": 2
}`}</CodeBlock>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-950">Completed scan</h3>
              <CodeBlock>{`{
  "type": "certscore_scan",
  "scanId": "00000000-0000-4000-8000-000000000123",
  "domain": "ergoveritas.com",
  "status": "completed",
  "score": 72,
  "postAcceptObservation": {
    "status": "confirmed_observation",
    "verdict": "eligible_nonessential_activity_observed_after_confirmed_acceptance",
    "productionProjectable": true
  },
  "postRefusalObservation": {
    "status": "confirmed_observation",
    "verdict": "eligible_nonessential_activity_observed_after_confirmed_refusal",
    "productionProjectable": true
  },
  "gpcResponse": {
    "status": "indeterminate",
    "scoreEffect": "none",
    "legalInterpretation": "not_assessed"
  },
  "links": {
    "findings": "https://certscore.ai/api/v2/scans/00000000-0000-4000-8000-000000000123/findings",
    "preConsentCookiesTrackers": "https://certscore.ai/api/v2/scans/00000000-0000-4000-8000-000000000123/pre-consent-cookies-trackers",
    "report": "https://certscore.ai/scan/00000000-0000-4000-8000-000000000123"
  }
}`}</CodeBlock>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-950">Partial or failed scan</h3>
              <CodeBlock>{`{
  "type": "certscore_scan",
  "scanId": "00000000-0000-4000-8000-000000000123",
  "status": "completed_limited",
  "coverage": {
    "status": "partial",
    "summary": "Automated public-web scan completed with coverage limitations."
  }
}`}</CodeBlock>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-950">Findings</h3>
              <CodeBlock>{`{
  "type": "certscore_finding_list",
  "scanId": "00000000-0000-4000-8000-000000000123",
  "findings": [
    {
      "id": "pre_consent_tracking_detected",
      "label": "Third-party tracking observed before recorded consent",
      "criticality": "high",
      "evidence": {
        "basis": "public_report_projection",
        "exampleCount": 3,
        "examplesShown": 2
      }
    }
  ]
}`}</CodeBlock>
            </div>
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-950">Pre-consent cookies/trackers</h3>
              <CodeBlock>{`{
  "type": "certscore_pre_consent_cookies_trackers",
  "summary": {
    "rowCount": 28,
    "trackerCount": 24,
    "cookieCount": 4,
    "requestCount": 14
  },
  "rows": [
    {
      "kind": "tracker",
      "vendor": "LinkedIn Insight Tag",
      "host": "snap.licdn.com",
      "purpose": "Advertising",
      "evidenceBasis": "public_report_projection"
    }
  ]
}`}</CodeBlock>
            </div>
          </div>
        </Section>

        <Section id="choice-path-results" eyebrow="Typed observations" title="Accept and Reject result fields">
          <div className="max-w-4xl space-y-4 text-sm leading-7 text-slate-600">
            <p><code className="rounded bg-white px-1">postAcceptObservation</code> is present on eligible completed scans where acceptance was attempted. It is a score-neutral comparison baseline: ordinary activity after confirmed acceptance is expected and never projects a negative finding.</p>
            <p><code className="rounded bg-white px-1">postRefusalObservation</code> describes an eligible refusal or necessary-only-equivalent attempt. Registered post-refusal verdicts require confirmed refusal and eligible retained activity. The separately approved Reject-click tracking policy may yield a canonical review finding after a completed Reject click with independently verified tracking evidence, without confirming refusal. Consume returned findings; do not infer a deduction from request counts.</p>
            <p>GPC observations remain retained internally; current customer API results omit them and do not score them.</p>
            <p>Use <code>execution.status</code> for path completion: both <code>succeeded</code> and <code>succeeded_with_confirmation</code> count as successful. Confirmation is a separate subset. Registered paths can omit <code>afterAction</code>; a completed click alone does not prove completed capture. Missing historical execution stays unavailable. An independent verified action can be reported even when the passive session did not observe that control.</p>
            <p>Both action results may include <code>afterAction</code>: retained click status, capture stop reason, request and storage-write counts, dropped-request count, and storage-snapshot availability. These facts remain useful with unconfirmed registration. The legacy <code>status</code>, <code>verdict</code>, and <code>productionProjectable</code> describe registered-decision evidence; they do not erase separately retained after-click observations. Missing fields in historical records do not establish failure or absence.</p>
          </div>
          <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="bg-slate-100 text-xs uppercase tracking-[0.12em] text-slate-600"><tr><th className="px-4 py-3">Field</th><th className="px-4 py-3">How to interpret it</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                <tr><td className="px-4 py-3 font-mono text-xs">status</td><td className="px-4 py-3 leading-6 text-slate-600"><code>confirmed_observation</code> and <code>confirmed_clean</code> are results. <code>unconfirmed</code> describes registration, and can coexist with a successful execution. Use <code>execution.status</code> for operational completion; these status values do not establish consent honoring.</td></tr>
                <tr><td className="px-4 py-3 font-mono text-xs">verdict</td><td className="px-4 py-3 leading-6 text-slate-600">The registered-decision outcome; afterAction separately describes retained after-click facts. Do not reconstruct a verdict by counting evidence rows; confirmation, temporal anchoring, and in-flight exclusion are applied server-side.</td></tr>
                <tr><td className="px-4 py-3 font-mono text-xs">coverageLimitations</td><td className="px-4 py-3 leading-6 text-slate-600">Names behavior or persistence that was not measured. It bounds the observation; it does not describe the site.</td></tr>
                <tr><td className="px-4 py-3 font-mono text-xs">termination</td><td className="px-4 py-3 leading-6 text-slate-600"><code>kind=evidence_satisfied</code> with <code>intentional=true</code> means the observer stopped after retaining qualifying evidence. Counts are not comparable as volume across scans.</td></tr>
                <tr><td className="px-4 py-3 font-mono text-xs">productionProjectable</td><td className="px-4 py-3 leading-6 text-slate-600">Whether an observation may project a public finding. Non-projectable evidence can still be valid for review.</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-4xl text-sm leading-7 text-slate-600">None of these fields expresses a legal conclusion. They are automated observations with retained evidence for human and agentic review.</p>
        </Section>

        <Section eyebrow="Runtime inventory" title="Pre-consent Cookies & Trackers JSON">
          <CodeBlock>{`GET /api/v2/scans/{scanId}/pre-consent-cookies-trackers
GET /api/v2/domains/{domain}/latest/pre-consent-cookies-trackers

{
  "type": "certscore_pre_consent_cookies_trackers",
  "summary": {
    "rowCount": 12,
    "trackerCount": 6,
    "cookieCount": 8,
    "requestCount": 10
  },
  "rows": [
    {
      "kind": "cookie",
      "vendor": "Google",
      "host": "doubleclick.net",
      "purpose": "Advertising",
      "phase": "pre_consent",
      "evidenceBasis": "public_report_projection"
    }
  ]
}`}</CodeBlock>
          <p className="max-w-3xl text-sm leading-7 text-slate-600">
            This endpoint exposes the public report projection used for the Pre-consent Cookies & Trackers table. It strips cookie
            values, raw request bodies, full request URLs, sensitive query strings, internal artifacts, and scanner-only details.
            The initial version returns the complete table; server-side filters are deferred while integrations validate usage. Clients
            can group or filter rows by kind, priority, party, vendor, purpose, and host.
          </p>
        </Section>

        <Section eyebrow="Auth" title="API keys, scopes, and rate limits">
          <CodeBlock>{`Authorization: Bearer <token>

Current scopes:
- scan:read
- scan:create
- mcp`}</CodeBlock>
          <p className="max-w-3xl text-sm leading-7 text-slate-600">
            Authentication is optional for low-volume scan creation: unauthenticated <code className="rounded bg-white px-1">POST /api/v2/scans</code>
            permits up to 20 new scans per requester IP per UTC day, and eligible recent-result reuse is free. Contact support@certscore.ai for a higher-volume allowance. Scoped integrations use bearer
            API keys. Read-only + MCP keys are self-serve for signed-in verified users through{" "}
            <code className="rounded bg-white px-1">POST /api/v2/keys/request</code>. Scan creation keys remain developer-preview;
            request those at{" "}
            <a className="font-semibold text-sky-700 hover:text-sky-900" href="mailto:support@certscore.ai">
              support@certscore.ai
            </a>{" "}
            with your organization, integration type, expected volume, and requested scopes. Self-serve keys expire after 90 days, are
            prefixed <code className="rounded bg-white px-1">cs_ro_</code>, and are capped at 60 requests/minute and 500 scan reads/day.
            HTTP 202 pending responses and HTTP 429 throttled responses may include <code className="rounded bg-white px-1">Retry-After</code>;
            agents and SDKs should honor that value rather than tight polling.
          </p>
        </Section>

        <Section id="read-rate-limits" eyebrow="Read protection" title="Weighted scan-resource limits">
          <ApiReadRatePolicyDetails />
        </Section>

        <Section eyebrow="Errors" title="Public-safe error envelope">
          <CodeBlock>{`{
  "type": "certscore_api_error",
  "error": {
    "code": "not_found",
    "message": "Scan not found."
  },
  "links": {
    "docs": "https://certscore.ai/developers/reference"
  }
}`}</CodeBlock>
          <div className="grid gap-5 pt-2 lg:grid-cols-3">
            <CodeBlock>{`HTTP 401
{
  "type": "certscore_api_error",
  "error": {
    "code": "unauthorized",
    "message": "Missing or invalid API key."
  }
}`}</CodeBlock>
            <CodeBlock>{`HTTP 429
Retry-After: 60
{
  "type": "certscore_api_error",
  "error": {
    "code": "rate_limited",
    "message": "Retry later.",
    "retryAfterSeconds": 60
  }
}`}</CodeBlock>
            <CodeBlock>{`HTTP 500
{
  "type": "certscore_api_error",
  "error": {
    "code": "internal_error",
    "message": "CertScore.ai API v2 is temporarily unavailable."
  }
}`}</CodeBlock>
          </div>
        </Section>

        <Section eyebrow="Status" title="Polling and retry behavior">
          <div className="grid gap-5 md:grid-cols-3">
            {[
              ["completed", "The scan resource and public-safe projections are ready."],
              ["pending/running/finalizing", "Poll the status resource and honor Retry-After when present."],
              ["failed/not_found/throttled", "Use the public error envelope and do not infer missing findings from failed work."]
            ].map(([title, body]) => (
              <div key={title} className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="font-semibold text-slate-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="Evidence discipline" title="What API v2 exposes">
          <p className="max-w-3xl text-sm leading-7 text-slate-600">
            API v2 exposes scan resources, status, already-projected findings, public-safe evidence summaries, latest-domain lookup,
            and report-ready review context. It does not expose raw DOM, raw request bodies, internal scanner artifacts, internal reasoning, or
            display-only findings.
            Failed or partial scans should be surfaced as incomplete evidence, not compliance failures. Do not infer legal conclusions from
            scan output.
          </p>
        </Section>
      </div>
    </DeveloperShell>
  );
}
