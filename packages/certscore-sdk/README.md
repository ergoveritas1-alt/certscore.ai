# CertScore.ai TypeScript SDK

Official TypeScript/JavaScript SDK for the CertScore.ai public API, Pulse API, and website risk-signal workflows.

CertScore.ai outputs are automated public-web observations for human and agentic review. They are not legal advice, certification, or a compliance determination. Always review the underlying evidence and consult qualified experts where appropriate.

## Status

The SDK is published as `@certscore/sdk` on npm. Use version `0.2.27` or newer for optional retained GPC collection comparisons, observation-availability details, evidence-backed GPC guidance and conservative paired CMP state snapshots, plus the GPC collection-review, vendor qualification, GPP consistency/propagation and property-bound sale/sharing evidence types, alongside post-Reject entity/timing evidence, California posture coverage and CMP inventory details. Typed EU and California posture scores are available on API v2 scan and report-evidence resources. See the [npm package](https://www.npmjs.com/package/@certscore/sdk) and [SDK source](https://github.com/ergoveritas1-alt/certscore.ai/tree/main/packages/certscore-sdk).

```bash
npm install @certscore/sdk
```

By default the SDK identifies its requests with `X-CertScore-Client: sdk`. The optional `clientName` setting is intended for trusted integrations that share the SDK runtime with MCP; regular SDK consumers should keep the default.

Completed no-go scans resolve normally with `status: "completed_limited"`, `resultDisposition: "no_go"`, and a typed `noGo` object. The object carries a stable reason, customer-safe explanation, target-site or scanner-limitation attribution through `limitationKind`, retry guidance, and a bounded `evidenceExcerpt` when available.

## Quick Start

```ts
import { CertScoreClient } from "@certscore/sdk";

const client = new CertScoreClient();
const pulse = await client.scan("https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html");
console.log(
  pulse.summary?.score,
  pulse.gpcResponse?.status,
  pulse.postAcceptObservation?.status,
  pulse.postRefusalObservation?.status,
  pulse.links?.fullReportUrl,
);
```

## Resource Clients

New integrations should prefer the resource-oriented API v2 clients for scan, status, finding, pre-consent cookie/tracker table, domain latest, and Pulse projection workflows.

```ts
import { CertScoreClient } from "@certscore/sdk";

const certscore = new CertScoreClient({
  apiKey: process.env.CERTSCORE_API_KEY
});

const created = await certscore.scans.create("https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html", {
  freshness: "latest",
  scanFrom: "eu_ie"
});

const completed = await certscore.scans.wait(created);
const scanId = completed.scanId;

console.log(
  completed.gpcResponse?.status,
  completed.postAcceptObservation?.verdict,
  completed.postRefusalObservation?.verdict,
);

const status = await certscore.scans.status(scanId);
const diagnostics = await certscore.scans.diagnostics(scanId);
const findings = await certscore.findings.list(scanId);
const preConsentTable = await certscore.scans.preConsentCookiesTrackers(scanId);
const firstFinding = findings.findings[0]
  ? await certscore.findings.get(scanId, findings.findings[0].id)
  : null;
const explanation = firstFinding
  ? await certscore.findings.explain(scanId, firstFinding.id)
  : null;
const pulseProjection = await certscore.pulse.get(scanId);
const pulseEvidence = await certscore.pulse.evidence(scanId);
const latestDomainScan = await certscore.domains.latest("ergoveritas.com");
const latestPreConsentTable = await certscore.domains.latestPreConsentCookiesTrackers("ergoveritas.com");

console.log(status.status, diagnostics.totalWallMs, diagnostics.policyDiscovery.phaseWallMs, preConsentTable.summary.rowCount, explanation?.title, pulseProjection.disclaimer, pulseEvidence.type, latestDomainScan.scan?.scanId, latestPreConsentTable.rows.length);
```

Read capture and registration separately:

```ts
const reject = completed.postRefusalObservation;
const accept = completed.postAcceptObservation;

for (const path of [accept, reject]) {
  if (!path) continue;
  console.log(path.interpretation);
  const successful = path.execution?.status === "succeeded" ||
    path.execution?.status === "succeeded_with_confirmation";
  console.log({ successful, execution: path.execution ?? "unavailable" });
  // Confirmation is a subset of success. A completed click alone is insufficient.
  // After-click facts remain useful even when registration is unconfirmed.
  if (path.afterAction) console.log(path.afterAction);
  // Use canonical findings for risk/scoring; request counts are not tracker counts.
}

const gpc = completed.gpcResponse;
console.log({
  observation: gpc?.observation?.status ?? "not_available_in_this_record",
  pairedResponse: gpc?.status,
  recordedState: gpc?.observation?.registration,
  requests: gpc?.observation?.requests,
});
// Complete observation does not mean GPC was honored.
// Historical records may omit execution, observation and afterAction entirely.
```

SDK 0.2.12 adds `ChoicePathExecution` and `isSuccessfulChoicePath(path.execution)`. Count both success statuses and report confirmation separately. Registered paths can omit `afterAction`; missing historical execution remains unavailable. SDK 0.2.11 added typed GPC v3 bounded observations and after-click summaries. SDK 0.2.10 can receive additional JSON fields but does not type them. These fields do not add scan invocations, extend observation windows or change scoring. New scans use the deployed backend; cached records retain their original evidence.

`certscore.scans.get()`, `certscore.scans.status()`, and `certscore.scans.wait()` expose scan timing where the API has enough evidence:

- `startedAt`
- `completedAt`
- `scanTimeSeconds`

`scanTimeSeconds` is `null` when timing is unavailable or incomplete. Client code should not coerce that value to `0`; reserve `0` only for an explicit numeric API value.

Available resource clients:

- `certscore.scans.create()`
- `certscore.scans.diagnostics()`
- `certscore.scans.get()`
- `certscore.scans.preConsentCookiesTrackers()`
- `certscore.scans.status()`
- `certscore.scans.wait()`
- `certscore.findings.list()`
- `certscore.findings.get()`
- `certscore.findings.explain()`
- `certscore.pulse.get()`
- `certscore.pulse.evidence()`
- `certscore.domains.latest()`
- `certscore.domains.latestPreConsentCookiesTrackers()`
- `certscore.scan()`

### Form totals and score deductions (0.2.15)

Scan resources, scan jobs and Pulse results expose typed `formsSummary` and `scoreExplanation` objects from the canonical report projection:

```ts
console.log({
  allObservedForms: completed.formsSummary?.totalObserved,
  preConsentForms: completed.formsSummary?.preConsentObserved,
  afterAcceptForms: completed.formsSummary?.afterAcceptObserved,
});

for (const deduction of completed.scoreExplanation?.deductions ?? []) {
  for (const rule of deduction.rules) {
    console.log(rule.label, rule.policyDeductionPoints, rule.decisionVerification);
  }
}
```

Phase counts can be `null` when unavailable. Use the returned deductions and decision-verification states; request counts alone do not establish a scoring issue. Historical records can omit either summary.

## Cookies & Trackers (Pre-consent)

Use the API v2 resource client when you need the public report table as JSON instead of parsing report HTML or Pulse prose.

```ts
const table = await certscore.scans.preConsentCookiesTrackers(scanId);

const grouped = new Map<string, typeof table.rows>();
for (const row of table.rows) {
  const key = [row.vendor, row.purpose, row.host].join("|");
  grouped.set(key, [...(grouped.get(key) ?? []), row]);
}

const latestTable = await certscore.domains.latestPreConsentCookiesTrackers("ergoveritas.com");
console.log(grouped.size, latestTable.summary.rowCount);
```

The response is a public-safe report projection. It does not include cookie values, raw request bodies, full request URLs, sensitive query strings, or internal scanner artifacts.
Server-side filters are intentionally deferred in the initial version; group or filter the returned table client-side by `kind`, `priority`, `party`, `vendor`, `purpose`, or `host`.

## Async Lifecycle

`scan()` calls `/api/v1/pulse` with `wait=60`. If CertScore.ai returns HTTP 202, the SDK polls the returned `statusUrl` or `nextCheckUrl`. It honors `Retry-After` on pending or throttled responses.

```ts
import { CertScoreClient, CertScoreTimeoutError } from "@certscore/sdk";

const client = new CertScoreClient();

try {
  const pulse = await client.scan("https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html", {
    detail: "standard",
    maxWaitMs: 300_000,
    // Omit for adaptive 1s → 2s → 5s polling; set explicitly for a fixed interval.
    onStatusUpdate(status) {
      console.log("Pulse status:", status.status, status.phase);
    }
  });

  if (pulse.scanStatus === "completed" || pulse.scanStatus === "completed_limited") {
    console.log("Result:", pulse.summary?.headline);
  }
} catch (error) {
  if (error instanceof CertScoreTimeoutError) {
    console.log("Resume later with:", error.jobId, error.scanId);
  } else {
    throw error;
  }
}
```

## Durable scanId Pattern

`scanId` is the durable audit/cache handle. `scan_id` may appear in API responses as a compatibility alias, but new integrations should store `scanId`.

```ts
const pulse = await client.scan("https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html");
const scanId = pulse.scanId;

await appDb.pulseScans.upsert({
  domain: "ergoveritas.com",
  scanId,
  reportUrl: pulse.links?.fullReportUrl
});

// Later:
const cachedPulse = await client.getScan(scanId!, { detail: "full" });
```

Use the full report URL for human review:

```ts
console.log(`https://certscore.ai/scan/${scanId}`);
```

## Error Handling

```ts
import {
  CertScoreApiError,
  CertScoreClient,
  CertScoreScanFailedError,
  CertScoreTimeoutError,
  InvalidUrlError,
  ThrottledError
} from "@certscore/sdk";

const client = new CertScoreClient();

try {
  await client.scan("https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html", { freshness: "refresh" });
} catch (error) {
  if (error instanceof InvalidUrlError) {
    console.error("Invalid URL:", error.message);
  } else if (error instanceof ThrottledError) {
    console.error("Retry after seconds:", error.retryAfterSeconds);
  } else if (error instanceof CertScoreTimeoutError) {
    console.error("Timed out; resume with:", error.jobId, error.scanId);
  } else if (error instanceof CertScoreScanFailedError) {
    console.error("Scan ended before completion:", error.jobId, error.scanId);
  } else if (error instanceof CertScoreApiError) {
    console.error("API error:", error.status, error.code, error.responseBody);
  } else {
    throw error;
  }
}
```

## Markdown Output

Markdown is useful for agent or human-facing summaries.

```ts
const markdown = await client.scan("https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html", {
  format: "markdown",
  detail: "standard"
});

console.log(markdown);
```

## Submit Without Polling

```ts
const job = await client.submitScan("https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html", {
  detail: "tiny"
});

console.log(job.status, job.jobId, job.scanId, job.statusUrl);
```

## CI/CD Example

Example GitHub Actions workflow:

```yaml
name: CertScore.ai Pulse

on:
  deployment_status:

jobs:
  pulse:
    if: github.event.deployment_status.state == 'success'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: node scripts/certscore-pulse-check.mjs
        env:
          TARGET_URL: https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html
```

Example `scripts/certscore-pulse-check.mjs`:

```js
import { CertScoreClient } from "@certscore/sdk";

const client = new CertScoreClient();
const pulse = await client.scan(process.env.TARGET_URL, {
  detail: "standard"
});

const criticalFindings = (pulse.topFindings ?? []).filter(
  (finding) => finding.criticality === "critical"
);

if (criticalFindings.length > 0) {
  console.error("CertScore.ai surfaced critical automated review signals:");
  for (const finding of criticalFindings) {
    console.error(`- ${finding.label ?? finding.id}`);
  }
  process.exit(1);
}

console.log("No critical automated review signals were surfaced in this Pulse.");
```

This CI example fails only on critical automated review signals surfaced by CertScore.ai. It does not make a legal or compliance conclusion. CertScore.ai provides automated public-web observations for human and agentic review, not legal advice, certification, or a compliance determination.

## API Notes

- `detail` supports `tiny`, `quick`, `standard`, and `full`; `quick` is an alias for `tiny`.
- `format` supports `json` and `markdown`.
- `freshness` supports `latest` and `refresh`.
- `wait` accepts `0` to `80` seconds and only controls the current HTTP request hold window.
- HTTP 202 and 429 may include `Retry-After`; the SDK uses it for polling/retry timing.
- Terminal usable statuses are `completed` and `completed_limited`.
- Terminal edge statuses include `failed`, `expired`, and `rate_limited`.

### Privacy audit workpapers (0.2.13)

```ts
const scan = await client.getScanResource(scanId);
console.log(scan.privacyAuditEvidence?.controls); // observed DNS/Share, privacy choices, cookie settings
console.log(scan.privacyAuditEvidence?.notices);  // retained notice passages
console.log(scan.gpcResponse?.observation);      // retained GPC observation
console.log(scan.gpcResponse?.activityComparison); // matched-window baseline/GPC request counts
const page = await client.getReportEvidencePage(scanId, { workpaper: "tracking" });
console.log(page.download?.url, page.download?.csvUrl);
// For pagination, retain workpaper: "tracking" along with pagination.nextCursor.
```

The workpaper covers the starting page and uses the same evidence as the report.
Private reports require the workspace credential; returned download links expire
after five minutes and must be kept confidential. Public reads remain limited to
eligible anonymous scans. Downloads and pages use existing read quotas.
Historical records can omit these fields. Controls are observed, not exercised;
notice passages are not an adequacy assessment. Per-vendor sale, sharing and GPC
honoring remain `not_assessed`. GPC observation and activity comparison do not
change the existing California scoring policy.


### PDF and Word reports

An advanced workspace member can download an existing report with
`client.downloadReportDocument(scanId, { format: "pdf", reviewFocus: "ccpa_cpra" })`.
Use `"docx"` for Word and `"gdpr_eprivacy"` for the EU view. The result includes the
document bytes, content type, and filename. `getReportDocumentLink` accepts the
same options and returns a confidential five-minute link.

### Focused report evidence (0.2.14)

Call `client.getReportEvidencePage(scanId, { section: "gpc" })` to retrieve selected retained report sections with shared scan, score, findings and coverage context. Supported sections are `consent`, `gpc`, `policy`, `tracking`, `transport`, `forms`, `accessibility`, `cmp`, and `cms`. Preserve `section` on every cursor request; it cannot be combined with `workpaper`. Missing or unselected fields do not establish absence. The returned JSON download also preserves selection. No scan is created.

### Typed Detailed Evidence

For a site scan, `client.getScanResource(scanId).then(scan => scan.siteAssessment)` returns the retained site scores and available consent counts. Read `siteAssessment.pagesScanned` for completed and partially captured pages, including the starting page when captured. `postureScores` describes the starting page. Use `await client.getReportEvidence(scanId)` to download the full report in one request, including both regulatory views. Passing `maxPages` selects bounded pagination.

```ts
const cmp = await client.getReportEvidence(scanId, { section: "cmp", maxPages: 5 });
console.log(cmp.detailedEvidence?.sections[0]?.recap); // same recap as the report
console.log(cmp.detailedEvidence?.sections[0]?.rows);  // concise wording and correction steps
console.log(cmp.cmpAudit?.rows);                      // 13 criterion outcomes and supporting comparisons
const cms = await client.getReportEvidence(scanId, { section: "cms" });
console.log(cms.cmsSecurity?.detections, cms.cmsSecurity?.advisories);
```

`getReportEvidence` follows bounded pagination only when called, checks snapshot and selector continuity, and resolves shared `reportContentRef` values. It returns typed `DetailedEvidenceReport`, `PublicCmpAudit`, and `PublicCmsSecurity` fields. Default `maxPages` is 20; use `getReportEvidencePage` for explicit one-request reads or manual continuation. Every page uses existing read quotas. `reconstructReportEvidencePages` also reconstructs already-retrieved pages without making requests.

For EU request evidence, use `reviewFocus: "gdpr_eprivacy"` and `section: "tracking"`. For California GPC evidence, use `reviewFocus: "ccpa_cpra"` and `section: "gpc"`. Each returned section can include typed `requestDetails`. Each detail identifies its phase and evidence reference. When present, `elapsedMs` measures time from scan start for before-choice requests, from the click for after-Reject requests, and from visit start for GPC requests.


Use `detailedEvidence` for report titles, summaries, display labels, correction steps and cross-links. `status` preserves the source assessment; `displayStatus` supplies its customer-facing label. Row sources identify the retained evidence field and row ID; `evidenceTarget` and shared targets are report anchors. CMP comparisons retain their scope and source hash. CMS results retain source and catalogue provenance. Audit rows are not additional entries in the canonical findings list. Raw diagnostic JSON, cookie values, document state and point deductions are excluded from these new sections. Policy passages and original accessibility examples remain in their existing evidence fields. Full exports and `section: "policy"` also retain `privacyAuditEvidence`: verified privacy-choice links, unverified link candidates, notice passages and provenance. California-focused reports include the matching `privacy` presentation section; these are passive observations, not tested opt-out functionality.

### EU and California summary scores

Completed reportable Pulse responses expose `summary.postureScores.gdprEprivacy`
and `summary.postureScores.ccpaCpra`, using the same canonical starting-page
projection as the scan resource. Each includes its score, policy version, scope
and coverage. The existing `summary.score` remains the EU-weighted score.
A null score stays unavailable; coverage limitations do not establish a pass.
Older immutable Pulse artifacts may omit `postureScores`. Failed and no-go
attempts do not gain posture scores. These observations are not a compliance
certification.


To match a specific web/PDF/Word framework view, pass `reviewFocus: "gdpr_eprivacy"`
or `reviewFocus: "ccpa_cpra"` to `getReportEvidence` or `getReportEvidencePage`.
Omitting it preserves the scan default. Preserve it on every manual cursor read;
download links retain it automatically. It cannot be combined with a tracking
workpaper. Both posture scores remain separately typed; this does not rescore or
create a scan.

For a California rights-disclosure review, call
`getReportEvidence(scanId, { reviewFocus: "ccpa_cpra", section: "policy" })`.
Read the returned `postureScores.ccpaCpra.score` and `policyVersion` together.
The finding `california_rights_disclosure_not_observed` has status `Review`,
low severity and, on updated report servers, `applicabilityGuidance` with coverage
checks and source links. Business applicability requires independent verification.
