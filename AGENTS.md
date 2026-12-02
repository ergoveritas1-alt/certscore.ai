# CertScore.ai Agent Notes

> **Project:** CertScore.ai (`certscore.ai`) — a production-minded MVP for scanning public websites for accessibility, privacy, cookie, policy, and disclosure risk signals.
> **Repo codename:** `WC01`
> **Package manager:** pnpm 10.6.3 (workspace monorepo with Turbo)
> **Node engines:** `>=22.0.0 <25.0.0` (Node 25 is unsupported and can fail DNS resolution on localhost)

## Required product name

Always write **CertScore.ai**, including the `.ai`, in all prose: user messages,
reports, UI copy, documentation, metadata, accessibility labels, and generated
content. Never shorten the product name by dropping `.ai`. Use **CertScore.ai’s**
for the possessive. Preserve existing technical identifiers, package names,
paths, protocol headers, and evidence keys; this naming rule is not authorization
to rename those contracts.

## Feature-flag authorization — November 10, 2026

Feature-flag changes needed for owner-requested work do not require a separate
approval solely because they change a flag. This supersedes blanket flag-change
prohibitions or repeat-approval requirements in earlier agent notes and audit
instructions. Preserve the requested task scope, cost-approval thresholds,
privacy-action eligibility, evidence validation and acquisition limits. This does
not activate unrelated experiments or expand scan/action permissions.

Honor an explicit deployment hold until the owner authorizes resuming deployment.

## Local capture-quality approval — October 17, 2026

The owner approved up to $50/month incremental at 100,000 scans for bounded
read-only preference-center and one navigation-menu accessibility inspection.
Use `coverage_25_gb_seconds.v1` for newly enabled preference dispatches; preserve
legacy recipe allowances. Menu work is at most 800 ms within the existing audit
window, after frozen privacy capture, on starting pages only and workers no
larger than 4096 MB. No privacy-choice mutation or form submission is authorized
by read-only inspection. Production preference/menu flags remain unchanged until
separate deployment authorization. See
`docs/certscore-v2/msnbc-capture-quality-policy-2026-10-17.md`.

## Local sale/sharing apex/www authorization — October 23, 2026

The owner approved local implementation and tests of
`bounded_sale_sharing_opt_out.v2-apex-www`: at most one server redirect between
the exact HTTPS apex and www homepages of a public-suffix-validated registrable
domain, excluding private tenant suffixes. Require public-network checks, native
TLS validation, original dispatch binding and retained redirect ancestry before
acting. Historical v1, other action lanes and scoring policies remain unchanged.
Keep the existing Lambda configuration and all scan budgets; no 4 GB worker
increase is approved. Incremental cost is limited to $10/month within the existing
$50 envelope, not an additional allowance. No deployment, flag changes, live
scans or historical rewrites are authorized. See
`docs/certscore-v2/opt-out-apex-www-authorization-policy-2026-10-23.md`.

## Local sale/sharing ten exact routes — October 23, 2026

The owner approved local `bounded_sale_sharing_opt_out.v3-exact-routes` for the
ten exact ordered routes in
`docs/certscore-v2/opt-out-exact-route-policy-2026-10-23.md`, excluding Salomon.
Only those source-specific grants may cross paths, named subdomains or domains;
maximum two server hops, with Jaguar's single exact query exception. Require
native TLS, public-network checks and complete per-hop request ancestry under
the original dispatch hash. Preserve historical v1/v2, existing recipes, other
lanes and canonical scoring. Share the existing $10/month inside $50 allowance;
keep the current Lambda and all scan budgets. No deployment, flag changes,
live scans or historical rewrites are authorized.

## Local passive CMP binding and recognition — October 23, 2026

The owner approved local ReadCube/Gimbal passive binding repairs and
Volkswagen/FC-Moto recognition, with tests and bounded live checks where useful.
Keep current budgets and action scope. Bind a visible policy control's label,
locator and source together. Recognize exact reviewed Ensighten Privacy and
CCM19 identities without adding action recipes, SDK opening, state adapters or
tag-manager-wide CMP inference. Preserve passive worker checkpoints, canonical
evidence flow and historical records. Expected incremental cost is below
$0.50/month at 100,000 scans, sharing the existing $10 inside $50 allowance;
local checks add no recurring AWS cost. No deployment or flag changes.
See `docs/certscore-v2/passive-cmp-binding-recognition-2026-10-23.md`.

## Local scoped opt-out canary gate — October 23, 2026

The owner approved local `sale_sharing_canary.v1` gate implementation/tests and
one bounded Gimbal category-state diagnostic. The trusted campaign source stays
inactive. Ordinary dispatch preserves v1 exact-target selection; new redirect
and Settings execution requires the exact two-slot ReadCube/Gimbal campaign,
us-west-1, 3,008 MB, immutable version/build binding, expiry within 24 hours and
durable conditional claims before dispatch, coordinator lanes and action work.
The second scan requires an operator-reviewed first terminal result. Preserve
all scan/action budgets, original route proof, GPP checks and canonical evidence
verification. No production campaign, deployment or flag change is authorized.
The one diagnostic is consumed: it returned `api_unavailable` at the bounded
checkpoint, with zero SDK calls/actions. No retry, external form or non-GPP
adapter is authorized. Local work adds $0 recurring AWS spend; proposed future
ledger overhead is under $0.01 per two-scan campaign inside its $0.25 cap and the
existing $10 within $50 allowance, subject to separate activation/preflight.
See `docs/certscore-v2/scoped-canary-gate-and-category-diagnostic-2026-10-23.md`.

## Local Gimbal availability diagnostic — October 23, 2026

The owner approved local availability-diagnostic implementation/tests and one
passive original-route Gimbal visit, with zero SDK calls or actions and no
external forms. That visit is consumed. Within the unchanged 2,750 ms capture,
the own OneTrust global was absent while the document was loading; exact script
Resource Timing remained unknown. Do not infer permanent API absence or opt-out
failure. No new visit, category read, broader lookup, non-GPP adapter, deployment,
flag change or canary activation is authorized. Keep current Lambda and scan
budgets. Local work adds $0 recurring AWS cost. See
`docs/certscore-v2/gimbal-availability-diagnostic-2026-10-23.md`.

## Local Gimbal setup overlap — October 23, 2026

The owner approved local Gimbal-only blank-page/guard setup overlap with offline
tests. Only the validated exact Gimbal v3 dispatch may overlap page creation
with the ordered identity-then-public-network guard installation. Await both
before remaining navigation/CDP guards and original-route navigation; retain
isolated context, blank-page checks, cancellation cleanup, original absolute
budgets and all action checks. Other routes remain serial. No public visits,
deployment, flag changes or canary activation are authorized. Local work adds
$0 recurring AWS cost; future activation remains within the existing shared
$10/month inside $50 allowance. Speed/readiness improvement is unverified. See
`docs/certscore-v2/gimbal-setup-overlap-2026-10-23.md`.

The owner subsequently approved one passive original-route overlap validation;
it is consumed. Guard installation overlapped page creation, but the one
2,603 ms snapshot still saw a loading document with no own OneTrust global.
Capture/cleanup finished at 2,640 ms within 2,750 ms, with zero SDK calls/actions.
No further public visit or rollout is authorized; keep existing budgets and
external-form exclusion. See
`docs/certscore-v2/gimbal-overlap-passive-validation-2026-10-23.md`.

## Local Gimbal request/lifecycle diagnostic — October 23, 2026

The owner approved local implementation/tests and one bounded passive original-
route visit. That visit is consumed. Retain seven exact resource roles and at
most 32 candidate inspections, sharing the existing 10 ms cooperative processing,
2,048-byte diagnostic and 32,000-byte packet caps within 2,750 ms capture. The final
HTML finished at 1,416 ms; three reviewed scripts remained pending at the 2,601 ms
checkpoint, with a loading document and absent own OneTrust global. Do not infer
the cause, permanent absence or opt-out failure. Zero SDK calls/actions, external
forms and AWS invocations; no production instrumentation, deployment or flag
changes. Local recurring AWS cost is $0. Further visits need separate approval.
See `docs/certscore-v2/gimbal-request-lifecycle-diagnostic-2026-10-23.md`.

## Local Gimbal route-handler diagnostic — October 23, 2026

The owner approved local implementation/tests and one passive original-route
visit; that visit is consumed. Preserve existing routing behavior/order and all
capture/processing/evidence caps. All three reviewed scripts finished; observed
navigation-handler and guard-validation intervals rounded to zero milliseconds.
No identity handler was installed in that session. The terminal page was complete
but the own OneTrust global remained absent. Do not infer CMP/action readiness,
a routing defect or earlier-session configuration. Zero SDK calls/actions,
external-form visits and AWS invocations; no deployment or flag changes.
Local recurring AWS cost is $0. Further visits require separate approval. See
`docs/certscore-v2/gimbal-route-handler-diagnostic-2026-10-23.md`.

## Local Gimbal CMP initialization diagnostic — October 23, 2026

The owner approved local implementation/tests and one passive original-route
visit; it is consumed. Seven exact slots share the existing 32-candidate allowance
across Document/Script/XHR/Fetch, 10 ms processing, 2,048-byte diagnostic and
2,750 ms capture. The visit finished at 2,630 ms; at 2,602 ms the page was loading
with absent own OneTrust global and all five exact CMP request roles unknown.
Only 14 candidates were inspected; this was not candidate truncation. No CMP
failure or readiness is established. Zero SDK calls/actions, external-form visits
and AWS invocations; no deployment or flag changes. Local recurring AWS cost is
$0. Further visits require separate approval. See
`docs/certscore-v2/gimbal-cmp-initialization-diagnostic-2026-10-23.md`.

## Local Gimbal six-second diagnostic — October 23, 2026

The owner approved one local passive original-route diagnostic with a 6,000 ms
capture plus the existing 250 ms cleanup reserve; that visit is consumed. All
other caps/guards remained unchanged. Five exact CMP resources completed by
2,652 ms; at the sole 5,855 ms snapshot, the page was complete and its own
OneTrust descriptor held an object. This does not establish the time the object
appeared, SDK/state/action readiness, or a need for six-second production scans.
35 offline tests and TypeScript passed. Zero SDK calls/actions, external forms
or AWS invocations; no production budget, deployment or flag changes. Local
recurring AWS cost is $0. Further visits require separate approval. See
`docs/certscore-v2/gimbal-six-second-diagnostic-2026-10-23.md`.

## Local Gimbal six-second category diagnostic — October 23, 2026

The owner approved local implementation/tests and one six-second original-route
visit with at most one reviewed GetDomainData call. The visit is consumed even
though no getter call occurred: the 5,852 ms snapshot found a loading page and
absent own OneTrust global, returning api_unavailable with zero groups visited.
Keep all other caps/guards and zero actions/external forms. 44 offline tests and
TypeScript passed. No category/state binding, production budget increase,
deployment or flag change is justified by this result. Local recurring AWS cost
is $0. Further visits require separate approval. See
`docs/certscore-v2/gimbal-category-six-second-diagnostic-2026-10-23.md`.

## Local Gimbal document-guard timing diagnostic — October 23, 2026

The owner approved local implementation/tests and one passive original-route
visit within the six-second diagnostic cap; the visit is consumed. Four fixed
document-stage timing slots share existing processing/evidence caps, preserving
all guard commands, validations, order and isolation. 46 offline tests and
TypeScript passed. Navigation took 762 ms; document validations took 104/36/2 ms
and each continuation acknowledgment 1 ms. The earlier slowdown did not recur;
its cause remains unresolved. The 5,853 ms snapshot saw a complete page and own
OneTrust object, without testing SDK/category/action readiness. Capture/cleanup
finished at 5,889 ms. Zero SDK calls, actions, external forms and AWS invocations;
no deployment, flag changes or production budget changes. Recurring AWS increment
is $0. Further visits require separate approval. See
`docs/certscore-v2/gimbal-document-guard-diagnostic-2026-10-23.md`.

## ReadCube/Gimbal rollout hold — October 23, 2026

The owner stopped Gimbal diagnostics for now and requested a retained-only
rollout review. Keep the local two-route canary inactive and make no flag change.
Neither Settings recipe has demonstrated live opt-out success within production
budgets. Gimbal's six-second passive object presence does not establish category
state/action readiness. Further Gimbal diagnostics require explicit resumption;
all earlier one-visit grants are consumed. A ReadCube-only canary is not supported
by the current two-target schema and requires separate local scope/tests and
deployment/run approval. Preserve current budgets and external-form exclusion.
See `docs/certscore-v2/readcube-gimbal-rollout-review-2026-10-23.md`.

## Local Red Hat scanner integration — November 5, 2026

The owner authorized local `bounded_sale_sharing_opt_out.v4-redhat-reload`
integration and one bounded live verification. That visit is consumed: one click,
one exact same-page reload, terminal TrustArc asserted `[1]` at 2,414 ms,
cleanup at 2,421 ms. This is explicit CMP choice recording, not semantic
sale/sharing proof or post-confirmation activity measurement. Persist the separate
execution assessment and audit confirmation/coverage fields; preserve historical
versions, scoring, Accept/Reject dispatches, current memory and all capture caps.
The new `CERTSCORE_REDHAT_OPT_OUT_RELOAD_ENABLED` gate remains off by default;
no deployment or production activation occurred. Two unintended no-action fixture
contacts were recorded centrally/manually; fixtures now block external access.
Local recurring cost is $0; possible bounded metadata is below $0.10/month at
100,000 scans. See `docs/certscore-v2/redhat-scanner-integration-2026-11-05.md`.

Local rollout preparation adds a single-scan Red Hat gate. A recipe flag alone
does not authorize an opt-out dispatch: require a matching operator grant and
positive approval record, the exact immutable build/version in us-west-1 at
3,008 MB, and durable coordinator/worker claims under the verified consent
source and parent dispatch. No new visit, deployment or activation was made.
See `docs/certscore-v2/redhat-canary-readiness-2026-11-05.md`.

The owner-authorized dedicated `us-west-1` canary has been consumed on version
1. It verified the exact route and v4 dispatch/retention/audit chain. The opt-out
worker stopped for readiness at 1,819 ms with no click, SDK read or reload.
The isolated replay correctly reports no action/confirmation/activity window;
the synthetic visit is excluded from normal daily audit totals. Approval was
revoked. No retry, production rollout, shared consumer change, Accept/Reject
change or budget increase is authorized by this run.
See `docs/certscore-v2/redhat-dedicated-aws-canary-2026-11-05.md`.

## Absolute prohibition: Vercel

WC01 and WS01 are AWS-only. Never use, inspect, load, recommend, or invoke any Vercel skill, plugin, documentation, CLI, API, integration, deployment, hosting, or build workflow for these repositories.

A request containing “deploy,” “production,” “hosting,” “CI/CD,” or “release” must not trigger Vercel tooling. The only authorized deployment paths are the repository-controlled AWS workflows and scripts, including `scripts/deploy-fast.ts` and the checked-in GitHub Actions AWS workflows.

If platform discovery is needed, inspect the repository’s deployment topology first. If any system capability suggests Vercel, treat it as inapplicable and continue with the canonical AWS path. Stop and ask before introducing any non-AWS deployment platform.

## California recipient scoring by visit — November 17, 2026

For new canonical materializations, apply the approved collection-review and
qualified-collection schedules separately to GPC and Reject. Use the strongest
eligible tier per canonical recipient per visit. Sum the visit effects subject
to the existing 15-point review cap and 47-point combined family cap. Preserve
the once-per-scan 3-point independent Reject identifier effect, explicit opt-out
policy and historical assessment versions. This supersedes earlier cross-visit
recipient union instructions for these two visits. See
`docs/certscore-v2/california-potential-risk-policy.md`. Local only.

## Supported potential privacy-risk findings — October 22, 2026

The owner approved local `california.collection-review.v3-retained-scope`: verified collection
under GPC or after an authorized Reject click may support a qualified California
review finding while sale/sharing purpose remains unresolved. Persist typed
path assessments through normalized concern, concern policy and unified finding.
Use 7/11/13/15 potential-risk points for 1/2/3/4+ distinct recipients, capped at 15, excluding recipients
already covered by the full California recipient family across all paths. Bound
the mixed increment by the full schedule for the combined recipient inventory,
preserving its 47-point cap and ensuring stronger proof cannot improve a score.
Preserve historical v1 flat-5 and v2 scaled assessments under their original scope. Keep
path findings visible despite score deduplication. Restricted-processing context
is retained without claiming compliance; absence alone never creates a finding.
Preserve the EU Reject non-essential presence rule and do not reinterpret GPC as
EU consent refusal. No new Options panels, capture budgets, deployment or
historical rewrite. See `docs/certscore-v2/california-potential-risk-policy.md`.

## California choice-enforcement scoring

### Dual posture score availability — October 21, 2026

Every reportable completed scan must have both a California and an EU score,
regardless of scan region, finding count, or policy/choice completeness. New
California materializations use `usable_starting_page_score.v1` with
`california-regulatory-posture.v12-observed`, bound to the verified original
starting-page visit. Keep coverage, unknown checks and score availability
separate. Unknown evidence creates neither a pass nor a deduction. Preserve
canonical finding eligibility, weights, recipient deduplication and historical
policy versions. Failed/no-go attempts do not become scored reports. No display
fallback, synthetic evidence, Options opening or extra capture is authorized.
See `docs/certscore-v2/dual-posture-score-availability-policy.md`.

### Scan-report scoring presentation — October 19, 2026

The owner requires verified findings to affect the score through the canonical
pipeline when the approved scoring policy makes them eligible. For GPC, verified
successful advertising/marketing collection under the delivered signal may
qualify; vendor presence or a script download alone does not.

Never show or explain scoring deductions in customer scan reports, including
finding cards, executive summaries, tooltips, evidence panels, or rendered report
exports. Do not add point breakdowns, deduction formulas, explanations of why a
deduction applied or was withheld, or phrases such as "scoring withheld because
capture verification was limited." Show the resulting score and factual findings
and evidence. Preserve typed score data for canonical computation, API contracts,
and internal diagnostics; this presentation rule does not authorize changing
scoring policy, hiding findings, or promoting unverified evidence.

October 17, 2026: the owner authorized local implementation of recipient-based
California choice-enforcement scoring, then raised its cap to 47. The totals
are 15/25/32/37/40/43/45/47 for 1 through 8+ distinct canonical recipient entities.
The first 15 includes the first recipient; a verified GPC acknowledgment with
the applicable opt-out still off can independently trigger the initial effect.
Union eligible recipients across GPC and explicit opt-out evidence and charge
one shared family total. Preserve the canonical pipeline, qualifying collection
proof, score-neutral unsupported evidence and EU scoring. This supersedes the
older flat-15 scoring instructions below for new materializations. See
`docs/certscore-v2/california-recipient-scoring-policy.md`. No deployment is
authorized. Estimated extra retained JSON storage is below $0.50/month at
100,000 scans and 30-day retention; no new browser work or model call.

## GPC sale/sharing qualification — October 21, 2026

New GPC observations retain `gpc_sale_sharing_evidence.v2` request roles and
processing declarations. `california-gpc-response.v7-gpp` qualifies
only supported identity-sync, audience or identified advertising activity;
generic ad delivery and unresolved payloads remain factual, score-neutral evidence.
Request-local RDP, NPA/limited-ads, Meta LDU and sale-opt-out declarations, invalid
privacy signals and unsupported/invalid GPP strings remain neutral. The pinned
offline IAB decoder supports US National v1/v2 and California v1, with bounded
header expansion, canonical re-encoding, request-local consistency and exact-time
CMP checks. Never infer an earlier choice from a later readback. Declarations neither
prove honoring nor cancel independently qualifying requests. Preserve verified
GPC acknowledgment/opt-out contradictions and the shared 47-point recipient cap.
Historical v1 qualifiers retain v6, and observations without a qualifier retain
v5 semantics. No new
capture, wait, model call, Options opening, deployment or production rewrite is
authorized. See `docs/certscore-v2/gpp-offline-decoder-policy.md`.

## Revised California qualification — October 22, 2026

The owner approved local `ca_sale_sharing_qualification.v2`, GPC qualifier v4 /
California GPC policy v9-qualified-disclosure, and post-Reject v2-qualified-disclosure.
No mandatory cookie match or persistent-cookie proof applies to supported
sale/sharing activity. NPA is retained as context and is not an automatic veto.
Supported role/purpose, successful collection, delivered signal or completed
applicable choice, canonical attribution and source/ancestry proof remain required.
Ordinary analytics CID/SID alone do not establish a qualifying role. Preserve
other approved restricted-processing treatment, historical versions, the shared
47-point recipient union, EU scoring and GPP scoring. No added capture budgets,
Options panels, deployment or historical report rewrite. See
`docs/certscore-v2/ca-qualified-disclosure-policy.md`. This supersedes earlier
blanket NPA-neutrality instructions for the new version only.

## GPC supplemental request discovery — October 22, 2026

The owner approved local `gpc_request_capture.v1` / `gpc_request_proof.v1`
POST body/header discovery within existing absolute scan budgets: at most 48
candidate inspections, 32 detailed proofs, one shared header read per selected
request, no added waits or visits. Prioritize distinct recipients and preserve
known request-local restrictions when detailed proof is evicted. Missing or
incomplete supplemental proof must not become a new prerequisite that removes
otherwise qualifying URL evidence. Actual same-request restrictions/conflicts
remain neutral; they do not cancel independently qualifying sibling requests.
Keep exact document/request provenance, successful collection, delivered GPC,
canonical recipient deduplication and historical versions. No Options panels,
deployment or historical report rewrite. See
`docs/certscore-v2/gpc-request-proof-policy.md`.

## Vendor findings and matching identity — October 22, 2026

Local owner-approved `gpc_sale_sharing_evidence.v3` /
`california-gpc-response.v8-identifiers` and `bounded_ca_request_proof.v3`
add reviewed LinkedIn hashed-email body and Meta pixel hashed email/phone
qualification. Preserve request-local restrictions, exact source proof and
historical versions. Keep vendor evidence visible on both GPC and Reject;
deduplicate recipients only in the shared California score family. EU Reject
continues to use non-essential presence without an identifier prerequisite.
See `docs/certscore-v2/choice-vendor-findings-policy.md` for endpoint/source
limits and minimum evidence. No budget increase, Options panels or deployment.

## Property-bound California collection qualification — October 22, 2026

The owner approved local `gpc_sale_sharing_evidence.v5` / GPC policy v10 and
California post-Reject v3 property-bound purpose corroboration. Explicit verified,
target-owned exact-property sale/sharing or advertising-audience declarations
may corroborate successful identified collection in the relevant choice session.
Preserve request-local processing restrictions, source/target/document binding,
original GPC delivery and Reject action proof, historical policies, the shared
47-point recipient union, EU scoring and the separate GPP family. Ordinary
Analytics identifiers or bare tag configuration alone do not establish purpose.
Retained collection metadata with unresolved purpose must not be described as
missing metadata. No Options panels, new capture work, model calls, increased
budgets, deployment or historical report rewrite is authorized. See
`docs/certscore-v2/ca-property-bound-qualification-policy.md`.

## Vendor coverage interpretation — October 22, 2026

New captures use cookie-purpose v6 documented exact identities and bounded CA
request-proof v4, preserving the shared 48-inspection/32-proof budgets. New EU
Reject assessments use `after_reject_nonessential_presence.v2-vendor-coverage`
and GDPR-ePrivacy v23 to classify positively retained cookie snapshots and
attribute canonical owners. Preserve original source hashes, path/identity/time
proof, deduplication, historical v1/v22 effects and unknown unsupported evidence.
No vendor-wide tracking inference, invented collection or new full CA purpose
qualification is authorized by recognition alone. No Options opening or deploy.
See `docs/certscore-v2/vendor-coverage-policy-2026-10-22.md`.
New reviewed collector envelopes use bounded CA request-proof v5 and canonical
resolver v14: exact protocol attribution, duplicate-safe bounded decoding and
endpoint-bound hashed identity facts apply to both GPC and Reject. Preserve
v1-v4 reads, source/signal/action/response proof, the 48/32 caps and existing
purpose evidence minimums. Source-reviewed advertising recipes require same-event
publisher routing and supported visitor identity. Shape or identifier recognition alone creates no new
full California purpose. Unsupported formats remain explicit. See
`docs/certscore-v2/vendor-protocol-hardening-policy-2026-10-22.md`.


## Canonical Reject presence scoring — October 21, 2026

The owner requires every completed authorized Reject path with retained,
canonically classified non-essential cookies and/or services to receive one
15/20/23/25/27/28/29/30-point family total for 1–8+ distinct canonical non-essential entities (30-point cap). Deduplicate each entity across cookies and services. Unattributed positive evidence supports the initial 15 only; it cannot add entity increments. Use
`after_reject_nonessential_presence.v1` / GDPR-ePrivacy v22, overall v13 and
full-site v12. Cookie persistence and classified service requests qualify;
identifier matching and semantic refusal registration are not prerequisites.
This supersedes the earlier measurement/performance tiers and storage-presence
neutrality for new Reject scoring, while preserving historical policy versions.

Keep original source/control/document verification, bounded path completion,
request ancestry and positive cookie snapshot proof. Unknown/essential evidence,
failed or changed-target captures and missing proof remain neutral. Presence is
not proof of active use, consent registration or a legal violation. Use the
persisted typed assessment -> normalized concern -> concern policy -> unified
finding/checklist -> score pipeline. Preserve first-layer reportability and
customer reports without deduction explanations. No deployment or historical
report rewrite is authorized. See
`docs/certscore-v2/reject-nonessential-presence-policy.md`.

## Bounded Reject request proof — October 21, 2026

The owner approved `california_reject_request.v2` body/header proof and distinct
recipient prioritization within existing capture budgets. Share the existing 48
inspection slots and header reads, retain at most 32 California request proofs,
and prefer distinct recipients with qualifying positive evidence. No new visit,
Options panel, wait, retry, model call or larger worker is authorized. Missing,
late, unsupported or truncated body/header facts stay neutral; raw identifiers
and payloads are not retained in the new proof. Preserve v1 and historical scans.
See `docs/certscore-v2/reject-request-proof-policy.md`. No deployment is authorized.

## California post-Reject assessment — October 21, 2026

The owner approved local California assessment of verified post-Reject evidence,
using `california_reject_request.v1` observed facts and the persisted
`california-post-reject.v1` assessment through normalized concerns, concern policy
and unified findings. Union eligible recipients with GPC and explicit opt-out
under the existing shared 47-point family; deduplicate across paths. Preserve EU
presence scoring and the separate GPP family. Do not infer collection or absence
of restricted-processing declarations from historical sanitized URLs, scripts or
cookie presence. Keep completed click and source/target/ancestry proof; no semantic
registration prerequisite is added. See
`docs/certscore-v2/california-post-reject-policy.md`. No deployment, new browser
work, Options opening or historical rewrite is authorized.

October 22: new assessments use `california-post-reject.v4-retained-scope` and
`california.collection-review.v3-retained-scope`. A retained v2 direct Reject
classification with consent context may establish cookie-tracking rejection
when the shared canonical classifier rechecks the exact label and the original
control read joins the same selector, frame, label source and authorized target.
Bare labels or CMP names alone do not supply context. Preserve old assessment
versions, collection/response proof, restricted-processing treatment, entity
deduplication and score weights. New effects use CA score v17. No semantic
registration prerequisite, new capture, Options opening or deployment is added.
See `docs/certscore-v2/california-reject-scope-policy.md`.

## Canonical GPP propagation scoring — October 21, 2026

The owner approved one separate California-only 5-point deduction per scan,
capped at 5, for verified GPP propagation inconsistencies under delivered GPC.
Use `gpp_propagation_evidence.v1` -> persisted typed assessment -> normalized
concern -> `california-gpp-propagation.v1` concern policy -> separate unified
finding -> California score. Require positive source/session/document-bound
request proof and the supported request-inventory or prior same-document CMP
corroboration defined in `docs/certscore-v2/gpp-propagation-scoring-policy.md`.
Unknown or unsupported data remains neutral. Preserve recipient eligibility,
entity counts, the shared recipient-family cap, EU/Reject scoring, historical
assessments and customer reports without deduction explanations. No deployment,
new browser work, Options panels or historical rewrite is authorized.

## Passive CMP details — October 21, 2026

New CMP preference workers must use `passive_cmp_inventory.v1`: no Options/Manage
clicks, SDK show/open calls, panel expansion, preference navigation, form submission
or privacy-choice mutation. Preserve the existing worker and absolute compute/time
allowances. Capture explicit already-loaded inventories and visible first-layer
facts with independent loader-bound checkpoints. Do not infer completeness,
absence, visibility or choice registration from a passive capture. Historical
opening evidence stays historical. See
`docs/certscore-v2/cmp-passive-inventory-policy-2026-10-21.md`.

## Cost-change approval

Any change that can increase recurring infrastructure cost, per-request or
per-scan spend, paid-service usage, model/API usage, storage/retention cost, or
reserved/provisioned capacity requires explicit product-owner approval before
implementation or deployment when the reasonably estimated incremental cost is
$1 USD/month or more. Changes reasonably estimated below $1 USD/month are
pre-approved, but the agent must disclose every such cost increase to the
product owner, including the estimate, before or when proceeding. Record the
estimate in the work summary. Present the expected cost, benefit, and lower-cost
alternatives before requesting approval for changes at or above the threshold.
Do not infer approval from a latency, reliability, or scaling request.
Cost-neutral diagnostics and optimizations may proceed normally.

---

## Project overview

This is a **pnpm workspace monorepo** managed with **Turbo**. It contains the product-facing web application, a background validation worker, shared libraries, and operational tooling.

CertScore.ai is a risk-signal and monitoring product, not a legal certification platform. The repo boundary is intentionally split:

- **`WC01` (this repo)** — product web flows, scan creation, reporting, validation, and control-plane workflows.
- **`WS01` (external repo)** — standalone scanner runtime, crawler identity, scheduled scans, heartbeat behavior, and scanner deploy flow. Do not add scanner runtime logic here.

### Canonical scan-to-report flow

All new scan-to-report logic must preserve the canonical CertScore.ai pipeline:

```text
WS01 observed evidence
→ WC01 normalized concern
→ WC01 concern policy
→ WC01 unified finding / checklist projection
→ executive/regulatory display
```

WC01 must consume scanner evidence through normalized concern construction, concern policy, and unified finding/checklist projection. Do not add synthetic evidence, display-layer promotion, repair-based findings, raw signal shortcuts, or one-off surfacing paths.

Agents have access to both WS01 and WC01. Keep their responsibilities separate:

- WS01 is responsible for observed runtime signal identification, evidence capture, and logging.
- WC01 must consume that evidence only through normalized concern -> concern policy -> unified finding/checklist projection -> executive/regulatory display.

Executive-summary and top-finding selection may rank, allowlist, suppress, or group already-projected findings, but must not create, upgrade, or infer findings from raw signals or display-only context.

If a valid signal is missing, add or fix the upstream WS01 observed evidence and the WC01 concern/policy mapping. Do not patch around missing evidence in display code. If a deviation from this flow seems necessary, stop and call it out before implementing.

### Canonical consent-control flow

Consent-control logic is a production specialization of the canonical scan-to-report flow:

```text
WS01 typed observations
→ verified retained evidence packet
→ WC01 ConsentControlAssessment v2
→ persisted typed assessment/evidence projection
→ normalized consent concerns
→ concern policy
→ unified findings/checklist
→ score, report, Overview, Admin Scans, and API Activity
```

WS01 owns pre-consent observation and retained evidence capture. WC01 owns typed assessment, persistence, normalized concerns, policy, findings, scoring, and presentation.

Persistence must preserve the assessment's contract version, provenance, retained-evidence references, and source hash. Persistence must not synthesize observations, upgrade confidence, or create findings.

Every downstream surface must consume the canonical persisted projection or its normalized concern, concern-policy, and unified finding/checklist outputs. Do not infer consent findings, status, severity, prominence, or score effects directly from raw labels, screenshots, DOM signals, or display-layer context.

Missing, malformed, stale, or unverifiable evidence must fail closed to an unknown, insufficient-evidence, or review state. It must not become an observed gap solely because evidence is absent.

If a downstream result is incorrect, trace the first broken stage in this sequence and fix it there. Do not add surface-specific fallbacks.

### Six-lane production Lambda evidence capture

Production sharded v2 DAG Lambda scans use four independent passive
browser-session lanes and up to two independently controlled action lanes, for
a six-lane topology. The GPC lane is always enabled for sharded scans; Accept
and Reject remain separately gated. The coordinator must await a terminal
outcome from every required enabled lane before it verifies and merges one
canonical evidence bundle for WC01 assessment or projection:

```text
consent-proof lane: typed first-layer A/R/O inventory + geometry + representative screenshot
runtime-evidence lane: network, cookies/storage, scripts/iframes/forms, vendors, journeys, and transport
policy-evidence lane: policy discovery, ownership, retrieval, retained text/excerpts, and policy diagnostics
gpc-observation lane: passive Sec-GPC: 1 execution paired with runtime-evidence baseline and retained comparison deltas
accept-observation lane: one authorized deterministic accept action + confirmed post-accept comparison evidence
reject-observation lane: one authorized deterministic reject action + confirmed post-refusal evidence
→ coordinator verifies and merges lane-owned evidence
→ CanonicalEvidenceBundle
→ ConsentControlAssessment v2 and the canonical downstream flow
```

The GPC lane must remain separate from baseline and Accept/Reject flows. It
uses the same passive protocol as runtime-evidence, retains proof that
`Sec-GPC: 1` and `navigator.globalPrivacyControl` were enabled, and compares
cookies/storage, trackers, advertising/measurement activity, and relevant
consent/CMP behavior. It produces exactly one jurisdiction-neutral
`responsive`, `no_observable_response`, or `indeterminate` assessment and uses
the labels “GPC response” or “No observable GPC response.” Legal interpretation
and the approved 15-point California-only scoring policy remain downstream in
WC01 concern policy; the GPC lane itself must not produce a legal conclusion or
score effect. The passive evidence quiet-window gate begins at 250 milliseconds
and may restart for newly observed qualifying activity without discarding raw
evidence.

The September 5, 2026 owner-approved GPC reliability policy is versioned as
`certscore.gpc-response-assessment.v2`; see
`docs/certscore-v2/gpc-evidence-policy.md`. New assessments must separately
retain actual signal delivery, paired comparison coverage, and observable
response. Do not equate configured injection with verified navigator delivery,
arbitrary storage/CMP variation with a privacy response, or bounded display
samples with complete comparison sets. Unverified worker-navigator delivery,
partial or mismatched captures, and failed/unverifiable GPC workers remain
indeterminate and score-neutral while other verified lanes are preserved.
The enabled GPC lane still reaches a terminal outcome before single-result
publication; no retries, extended waits, late refresh, or extra browser runs
are authorized by this policy. Preserve v1 records as v1, without silently
upgrading their proof. The California-only 15-point policy is unchanged.

On September 11, 2026, the owner approved production GPC bounded observation in
`certscore.gpc-response-assessment.v3`, with up to $5/month incremental compute
and evidence storage at 100,000 scans/month. See
`docs/certscore-v2/gpc-production-observation-policy.md`. Preserve the v2 paired
comparison and California-only scoring independently. A completed observation
is not GPC honoring. Retain actual main-document delivery, terminal semantic
readback and producer-bound session evidence in the existing GPC worker artifact;
verify original bytes before canonical assessment/persistence. Session/completion
v2 may separately retain exact same-Request CSP/mixed-content pre-transmission
blocks with absent network timing/response and matching main-document loader;
never invent their missing Sec-GPC header or promote diagnostic correlations.
Keep historical v1/v2 response records unchanged and add no lane, retry, model
call, timeout increase or later publication.

On September 14, 2026, the owner approved up to $50/month incremental cost at
100,000 scans/month for bounded navigation-recovery repairs and GPC sparse-page
finalization. See `docs/certscore-v2/gpc-production-observation-policy.md`.
Keep navigation stop/error-document settling and the single about:blank reset
inside the existing reset allowance; pending or failed reset must prevent the
next candidate. Empty transport responses may use the existing URL candidates,
without bypassing network guards. Defer the single GPC terminal semantic read
through already-required sparse-page confirmation work, preserving anchored
document invalidation and the independent paired-impact freeze. This approval
adds no lane, invocation, candidate, model call, timeout or late publication.

Start `reject_observation` 500 milliseconds after the four passive lanes to
avoid an immediate six-browser burst when both action lanes are enabled. Do
not publish a primary result before
that branch reaches a terminal outcome, and do not publish an independent
post-refusal artifact that triggers a later report generation. Reconcile,
score, persist, and publish exactly once. A neutral, unsupported, failed, stale,
or unverifiable reject outcome must not create a finding or affect score.
Unconfirmed registration is neutral except for the owner-approved, separately
verified `reject_click_tracking.v1` review policy described below. There must be no late refresh or report-regeneration path for
Reject Path evidence.
The coordinator may wait at most eight seconds beyond the slowest passive lane;
after that it must terminate its reject-lane wait and retain an explicit,
score-neutral coverage limitation in the single result.

Post-refusal storage persistence must require a completed settle window, exact
cookie name/domain/path/partition identity or exact web-storage
origin/type/key identity, and the same retained value hash before and after the
confirmed refusal. A changed value without a separately refusal-anchored write
remains neutral. Exact unchanged persistence by itself is a factual review
signal, not proof of active use, and must not affect score; only direct eligible
post-refusal requests/writes or a retained consent-signal contradiction receive
the canonical post-refusal scoring effect.

September 5, 2026 owner-approved action-evidence policy supersedes unconditional
cross-session absence cancellation: when consent-proof has a complete no-Accept
or no-Reject inventory, cancel an action lane that has not yet been invoked as
score-neutral `not_applicable`. An already-invoked independent action session may
return its own verified evidence during the existing passive-lane window. Do not
discard a returned verified action merely because another session saw no control.
At the passive barrier, an unfinished such lane becomes explicitly limited, not
`not_applicable`; add no tail wait solely to resolve passive absence. Aborting an
AWS invocation is best-effort; late output must not reopen or independently
publish a terminal result. See `docs/certscore-v2/consent-action-evidence-policy.md`.
October 22, 2026: the owner authorized local `reject_join_existing_work.v1` for
Pella's join/finalization repair. For an already-invoked Reject worker only,
snapshot its terminal state after already-required passive artifact verification,
merge and mirroring. An unfinished worker then cancels immediately, with zero
extra worker wait; a returned result uses the existing packet verification and
original eight-second absolute deadline. No grace sleep, polling, extra capture,
late publication or Accept change is authorized. This refines the immediate
Reject cancellation checkpoint above, preserving passive control states and
first-layer reportability. No deployment is authorized. See
`docs/certscore-v2/reject-existing-finalization-join-policy-2026-10-22.md`.
Customer-facing After Accept and After Reject sections require the corresponding
canonical first-layer control assessment state to be `observed`. A completed
independent action remains retained evidence but does not override `unknown` or
`not_observed` for report visibility. Apply this rule through the shared
reportability projection across reports and APIs, not in an individual card.

Retain bounded operational timing telemetry for every lane: coordinator-observed
invocation start, terminal-outcome time, elapsed duration, worker-reported
completion/duration when available, and each outcome's delta from the passive
lane barrier. Persist the typed timing summary with the terminal scan event so
cohort analysis can measure how often `reject_observation` adds latency, finishes
before the passive barrier, fails, or reaches the eight-second cap. Timing
telemetry must not create evidence, findings, or score effects.

The consent-proof lane must capture typed A/R/O, geometry, and the representative pre-consent screenshot from the same browser session. It may use bounded same-session settling and recapture, but it must not click consent controls. The runtime lane must not spend its budget on consent screenshots or screenshot recovery. The policy lane owns policy-surface work and must not depend on spare time left by consent or runtime capture.

Keep lane ownership strict when merging. Consent evidence and visuals come from consent-proof; runtime facts come from runtime-evidence; policy observations come from policy-evidence. Do not let one lane synthesize, infer, or overwrite another lane's evidence. Preserve lane artifact provenance, verify retained pointers, and publish only the merged canonical bundle through the existing persistence path.

The coordinator is orchestration only. It may dispatch `reject_observation`
when the feature is explicitly enabled and the target passes the interaction
authorization gate, but it must not run browser work in the coordinator
process. Worker artifacts use isolated lane prefixes while retaining the parent
scan identity. A failed or unverifiable lane must fail closed or remain
explicitly limited; it must not be filled from display context or another
lane's absence.

A `complete` `ConsentControlAssessment v2` must contain binary A/R/O states (`observed` or `not_observed`). If any required first-layer inventory is incomplete, stale, document-mismatched, or unbound to the representative evidence, the assessment remains `limited` with the affected controls `unknown`. Unknown reduction must come from better upstream evidence capture, never from probabilistic or display-layer conversion to absence.

On September 5, 2026, the product owner approved assessment contract 2.1's
`structured_control_evidence.v1` policy: verified, document-bound structured
inventory/geometry determines A/R/O; screenshot availability is recorded in a
separate `visualEvidence` field and must not veto that structured evidence.
Continue same-session screenshot capture and fail-closed visual safety review;
withheld images must never be served or relabeled as available. Do not add
capture/review latency or model calls for this change. Missing or mismatched
structured evidence remains limited, and missing controls become `not_observed`
only after complete structured inspection. Preserve stored 2.0 conclusions on
read; new canonical materializations use 2.1 with policy and source provenance.
Accept/Reject action authorization and semantic registration requirements are
unchanged. See `docs/certscore-v2/structured-consent-evidence-policy.md`.

On September 14, 2026, the owner approved the definitive first-layer control
implementation in `control_specific_inspection.v1` / assessment 2.2. New verified,
loader-bound captures retain per-control completeness, exact candidate roles,
frame/capture coverage, and inspection evidence references. A complete Reject
inspection may support `not_observed` while another control remains unknown and
the overall assessment stays limited. Untranslated/unlabeled possible decision
controls, capture overflow, unavailable frames, navigation drift, access failure,
and malformed/unbound proof still limit the affected conclusions. Historical
2.0/2.1 records retain their original states. New observation vocabulary and the
bounded initial optional-off category recipe do not authorize new clicks or
claim consent registration. Reports retain known binary states and present one
inspection limitation for unresolved controls. This does not change scoring
weights or permit display-layer inference. See
`docs/certscore-v2/control-specific-consent-inspection-policy.md`.

### Binary customer control summary

On September 27, 2026, the owner approved `observed_control_report.v1` for
local development. Reports use a shared, versioned projection of the retained
assessment to show A/R/O as Observed or Not observed on usable consent visits.
Not observed means the control was not identified in that visit; it does not
upgrade an internal unknown into verified absence. Preserve assessment versions,
source hashes, provenance, scoring, concern eligibility and action authorization.
Failed, blocked, malformed or document-unbound visits omit the control summary
rather than inventing three negatives. Do not show individual uncertainty or an
inspection-limited warning in that summary. After Accept/Reject remains visible
only when the same projection marks the respective control observed. This
supersedes earlier customer inspection-notice wording only. See
`docs/certscore-v2/observed-control-report-policy.md`. Production rollout was
authorized by the owner on September 27, 2026.

### Finding-domain classification

Consent-control visibility counts (such as “3 of 3 observed”) describe observed
control types. Do not flag that wording as a report defect solely because action
registration is unconfirmed; registration is a separate assessment. Preserve
the established visibility wording unless the underlying count is incorrect.

Classify changes by the finding type they produce:

- **Consent:** CMP or consent mechanism, Accept/Reject/Options (A/R/O), refusal or opt-out path, consent state, or control behavior.
- **Non-consent:** cookies/storage, trackers/vendors, fingerprinting, session replay, GDPR Transparency, Transport Security, policy or policy/runtime comparison, iframe, social-media, or third-party embeds.
- **Mixed:** pre-consent cookies or trackers. Keep consent and runtime evidence separate, then relate them through normalized concerns and concern policy.

If a finding concerns the visitor's ability to choose or refuse, use the consent flow. Otherwise use the non-consent flow. Downstream surfaces must consume the resulting canonical projection or unified finding/checklist only.

Changes to this flow require focused regression coverage at the affected boundaries:

- WS01 observation -> retained evidence contract
- retained evidence -> `ConsentControlAssessment v2`
- assessment -> persisted projection
- persisted projection -> normalized concern and concern policy
- unified projection -> score and every downstream surface

### CertScore.ai v2 internal diagnostic architecture

CertScore.ai v2 exists in this repo as a clean scanner/review architecture and internal diagnostic pipeline. Its current operating principle is:

```text
scan-core observes
Nano assists
review-engine interprets
report-adapter projects internal artifacts
web app presents only after separate approval
```

### Model-assisted review roles

Use explicit model roles rather than treating every task as generic Nano enrichment:

```text
deterministic evidence and registries
→ Nano extraction / routine triage
→ Mini interpretation when semantics or conflicts require it
→ optional bounded escalation
→ internal shadow artifact
```

- `CERTSCORE_EXTRACTION_MODEL` defaults to `gpt-5.4-nano`.
- `CERTSCORE_REVIEW_MODEL` defaults to `gpt-5.4-mini`.
- `CERTSCORE_ESCALATION_MODEL` is optional and has no default.
- Mini review and escalation are disabled by default.
- `CERTSCORE_MODEL_REVIEW_MODE` defaults to `shadow`.

Keep passage location, candidate-topic extraction, normalization, evidence compression, and routine taxonomy triage on the extraction role. Use the review role for substantive policy interpretation, contradictory evidence, legal-basis wording, retention, transfers, rights, vendor disclosure, and policy/runtime consistency. Use escalation only for bounded high-impact or conflicting cases that remain inconclusive or low-confidence after review.

Model outputs must use strict structured schemas, application-side validation, explicit provenance, bounded inputs/outputs, and safe failed/inconclusive states. Batch policy and finding review where possible and cache policy review by canonical content hash, contract version, prompt version, schema version, and model.

When `CERTSCORE_PARALLEL_POLICY_PROJECTION_ENABLED=1`, production report readiness must not start or await a fresh model call after `v2_lambda_result.received`. Static Mini review runs from the verified policy-evidence lane and caches by canonical policy content hash. Terminal projection may consume only a verified completed early/cached review plus deterministic runtime rows. If the semantic artifact is unavailable, fail closed without model-derived rows; directly comparable policy/runtime claims remain unknown. Do not restore terminal model fallback, polling delays, or display-derived findings to improve apparent coverage.

Deterministic code remains authoritative for observed runtime facts, timestamps, canonical registries, legal-framework dates/validity, thresholds, severity, finding eligibility, scoring, and display projection. Model-review artifacts must remain internal and non-production until a separate production integration is explicitly approved.

Model-review rollout evaluation must fail closed and must record review provenance honestly. `independently_reviewed` is reserved for evidence-only human review. `human_adjudicated` may be used when a named product owner reviews the retained evidence and a multi-model comparison, then personally decides every label. Human-adjudicated labels count for the approved precision-first observed-only production scope, but they must not be relabeled as independent review. The stricter full-status rollout gate still requires its canonical balance, coverage, precision, recall, and exact-agreement thresholds.

Independent policy-review labels must be created from evidence-only reviewer packets that omit Mini/Nano outputs, provisional labels, model-derived candidate classifications, and other reviewers' decisions. Bind every response to the packet's retained-evidence hash, require a named human reviewer plus explicit no-model/no-provisional-label attestations, require topic-level rationale and valid evidence references, and fail closed on evidence drift or malformed responses. Ingestion must write a review candidate rather than silently overwriting the canonical corpus.

The v2 packages and artifacts are not production report integration by default. V2 shadow, allowlist dry-run, concern-input dry-run, policy simulation, normalized-concern candidate, comparison, reviewer-packet, and evidence-preview outputs must remain artifact-only, internal-only, and non-persistent unless the user explicitly approves a separate production integration proposal.

Do not wire v2 outputs into production report cards, checklist builders, executive summaries, top findings, scoring, regulatory lenses, persisted normalized concerns, unified findings, or customer-facing copy without explicit approval. Do not map v2 dry-run rows directly to `gap_observed`.

The product owner approved one narrow production integration on July 25, 2026:
completed `gpt-5.4-mini` policy-semantic review may supplement GDPR
Transparency checklist coverage only when the artifact is in `enforced` mode,
is explicitly production-projectable, and every projected `observed` row has
passed the versioned deterministic topic-relevance, target-ownership,
coverage, retained-evidence, and confidence invariants. This approval does not
allow model output to create absence findings, scoring changes, executive/top
findings, legal conclusions, or direct display-layer findings. The approved
path remains persisted typed artifact -> normalized concern -> concern policy
-> checklist projection. Shadow, failed, incomplete, low-confidence,
ambiguous, conflicting, and insufficient-evidence rows remain non-production.
The owner also confirmed that their July 25 review covered all 200 topic rows
in the 25-case corpus. Those rows are canonical `human_adjudicated` calibration
labels. The approved observed-only scope is production-eligible when its
precision-first gate passes even if the separate full-status rollout gate
remains blocked by recall or exact agreement.

On August 18, 2026, the product owner set the operating goal that Mini be used
for fewer than 3% of unique policy hashes reviewed by Nano. The Nano-primary
precision mode uses one bounded Nano recovery pass for routine uncertainty;
remaining uncertainty stays `unknown` or review and must not invoke Mini merely
because confidence is low, evidence is insufficient, or absence is unproven.
Mini is reserved for invariant-verified retained contradictions and must record
row-level provenance. Cookie inventory remains deterministic. Only
high-confidence, evidence-bound Nano `observed` rows and bounded Mini conflict
adjudications may enter the existing observed-only GDPR Transparency path
through persisted artifact -> normalized concern -> concern policy ->
checklist projection. Nano absence, scoring changes, direct display findings,
and surface-specific fallbacks remain prohibited. Keep the production switch
off until corpus and fresh-cohort calibration demonstrate both the evidence
quality gate and the Mini invocation-rate goal.

Sensitive-context labels in v2 are review routing metadata only. They must not create stronger findings, customer-facing language, legal conclusions, or production eligibility.

General unbounded post-consent consent-flow runtime remains disabled for WC01
scanner runs. Bounded Accept and Reject observation lanes are authorized for
deterministic fixtures, explicitly owned canaries such as ErgoVeritas, per-run
public calibration targets selected through the canonical scan-quality and
contact controls, and ordinary customer scans that use the sharded
production Lambda topology. Every eligible sharded scan with the corresponding
explicit observation feature flag and `all_eligible` rollout receives a
non-reusable authorization bound to that scan's exact normalized HTTPS target
URL. That authorization may not be broadened to a host, origin, path prefix,
redirect destination, or later scan; each observer must fail closed when the
loaded document does not retain the authorized exact target. Do not infer
authorization from the presence of a banner, CMP signal, or Accept/Reject
label. Non-sharded scans and ineligible targets must not launch either action
lane.

The Accept observer may perform at most one deterministic first-layer `accept`
action in a fresh isolated browser context. Named CMPs must use the bounded
canonical CMP registry and a versioned Accept recipe. A non-CMP first layer may
use the canonical consent-control classifier only when it yields one uniquely
actionable, visible, enabled, correctly labelled control and an independently
verifiable consent-state transition. Improvised strings, feature-local regexes,
and guessed DOM/text fallbacks are prohibited. Multiple matches, unresolved
controls, and unconfirmed consent registration fail closed without projectable
evidence. It must not click Reject, Options/Manage, privacy opt-out, Save,
forms, authentication, purchases, or unrelated controls; follow deeper
preference-center paths; reuse visitor state; or interact where the action
could affect an account or transaction. Ordinary post-Accept activity remains
a score-neutral comparison baseline. Any retained consent-state contradiction
must enter production only through the canonical typed evidence, normalized
concern, concern policy, and unified finding/checklist path.

The reject observer may perform at most one deterministic first-layer `reject`
or necessary-only-equivalent action in a fresh isolated browser context. It
must use the bounded canonical CMP registry and a versioned Reject recipe for
named CMPs. A non-CMP first layer may use the same canonical consent-control
classifier only when it yields one uniquely actionable, visible, enabled,
correctly labelled control and an independently verifiable refusal-state
transition. Improvised strings, feature-local regexes, and guessed DOM/text
fallbacks are prohibited. Multiple matches and unresolved controls fail closed
without a click.
It must not click Accept, Options/Manage, privacy
opt-out, Save, forms, authentication, purchases, or unrelated controls; follow
deeper preference-center paths; reuse visitor state; or interact where the
action could affect an account or transaction. Evidence is eligible only after
confirmed semantic refusal registration, with an anchored grace rule for
already-in-flight activity. Coverage failure is score-neutral and must never be
converted to an observed gap.

Retain bounded, display-safe reject evidence and provenance; do not retain raw
TC strings, raw cookie values, sensitive query values, or unbounded bodies.
Consent-flow-dependent review rows remain evidence aids and must enter
production only through the typed retained-evidence contract, normalized
concern, concern policy, and unified finding/checklist path. Accept and Reject
interactions must remain separately disableable. When either is enabled, its
terminal outcome is part of the single canonical report-readiness barrier;
when both are disabled, the existing three passive lanes remain the complete
barrier.

### Versioned Accept/Reject confirmation policy

`registered_contextual_accept.v1` and action-control proof v2 allow a reviewed
canonical named-CMP contextual approval control (currently BST's “VERSTANDEN”)
to be exercised inside its exact registered first-layer scope. Require the
registered recipe/selector/label, one visible enabled hit target, a unique live
banner, exact-target authorization and a non-transactional native control. This
does not lower the generic label threshold or turn an acknowledgment receipt
into granted consent. Retain the contextual activation provenance and complete
the existing bounded after-action capture; semantic registration remains separate.
Legacy v1 proof remains readable. No timeout, lane, retry or screenshot is added.

`bounded_after_action_capture.v1` separates a safely completed control click,
bounded after-click capture, and semantic decision verification. Unknown CMP
identity or an unreadable decision must not block a uniquely actionable canonical
control. After an unconfirmed completed click, finish the remaining configured
window measured from dispatch (confirmation time overlaps it); preserve bounded
requests, main-document instrumented writes and hashed storage snapshots under
the typed after-action capture/projection. These are after-click facts, not
registered post-Accept/post-refusal observations. Cancellation, exact-target
changes and existing lane/result deadlines still stop capture. Failed or
uncertain clicks do not start an additional wait. No new invocation, rescan,
model call or tail-cap increase is authorized by this policy.

The owner approved the incremental full-window compute estimate of $30–$60 per
100,000 scans affected on both unverified action paths. Existing evidence-backed
deductions remain independent of action verification; unverified capture does not
erase them or establish successful refusal. No new unverified-refusal deduction
is enabled by this capture policy alone.

On September 14, 2026, the owner approved `choice_path_execution.v1`:
**Succeeded** means a verified completed Accept/Reject click and completed bounded
after-action observation path, regardless of consent registration. **Succeeded
with confirmation** adds a verified corresponding consent decision. A click alone
or interrupted/incomplete capture remains Limited. Persist the independent typed
execution outcome; preserve consent-decision, finding-eligibility and scoring
rules. Total successful-path metrics include both success statuses, with the
confirmation subset reported separately. See
`docs/certscore-v2/choice-path-execution-policy.md`.

`bounded_terminal_consent_decision.v1` retains one semantic read completed inside
the existing after-click window, bound to the exact target, fresh state hash and
complete capture. It may add operational confirmation through the canonical
execution assessment. Preserve the initial registration timestamp/protocol and
after-click request classification; do not start another window or suppress the
independent Reject-click tracking assessment. Late, cancelled, or mismatched reads
are discarded. Named action decoders bind to the live control's registered banner
ancestry, never merely a background CMP script.

The owner separately approved `reject_click_tracking.v1`: a completed authorized
Reject click followed by directly observed, canonically classified analytics,
advertising or session-replay requests may produce a scored review signal even
when refusal registration is unverified. Require document/control provenance,
the verified source packet hash, complete bounded capture, no post-action drops,
and v2 request ancestry proving the request chain began strictly after the click.
Persist the typed WC01 assessment before normalized concern -> concern policy ->
unified finding/checklist -> score. Do not relabel registration as confirmed.
Coverage failure, legacy capture without ancestry, pre-click redirect chains,
essential/CMP traffic, and storage presence alone remain neutral. The versioned
GDPR/ePrivacy posture policy uses the existing post-Reject activity deduction,
with only the strongest effect in that family; confirmed refusal/contradiction
must not be double-charged.
The October 14 owner-approved local `after_reject_measurement_tiers.v1` policy
supersedes that fixed deduction for new v20 assessments: verified optional
tracking/contradiction deducts 15, qualified storage-denied measurement deducts 5,
and verified performance-only or insufficient-evidence review deducts 0. Require
the source-bound typed assessment through the canonical concern and checklist
path. Unconfirmed registration is review-only in v20; historical v18/v19 amounts
remain unchanged. A zero deduction is not proof of successful refusal or legal
compliance. See `docs/certscore-v2/after-reject-measurement-tiers-policy.md`.
The October 21 owner-approved `after_reject_measurement_tiers.v2` correction
supersedes the semantic-registration prerequisite for new v21 assessments. A
verified completed authorized Reject click with eligible directly observed
post-click requests may qualify for the same 15/5/0 tiers while registration
remains unconfirmed. Retain verified original packet/control/document proof,
complete bounded v2 capture, zero drops, strictly post-click request ancestry
and purpose/identifier gates. A click alone, opaque analytics, missing capture,
pre-click chains and storage presence remain neutral. Registered-refusal
contradictions and storage-write effects retain their existing proof rules.
Persist the typed assessment through the same canonical pipeline and charge
only the strongest family effect once. Preserve historical assessments/scores;
never promote registration or explain deductions in customer reports. This adds
no browser work, invocation, model call, wait or retention; incremental bounded
CPU/metadata is estimated below $0.10/month at 100,000 scans. See the same policy
document for the current version and historical compatibility.
Production deployment requires separate authorization. Accept comparison and other independent deductions
are unchanged. This adds no waiting or invocations; bounded ancestry/provenance
metadata is estimated below $1/month at 100,000 scans/month and 30-day retention.

The owner-approved `semantic_consent_registration.v2` policy requires a verified
decision (granted for Accept, denied for Reject), fresh state-hash-bound semantic
proof, and explicit timestamp provenance. A click, hidden banner, acknowledgment,
changed receipt ID, opaque cookie mutation, or partial generic category map is
not proof of registration. Preserve opposite/mixed/unknown decisions neutrally.
Keep canonical named-CMP recipes and exact-target, unique-control, one-action
guards. Recheck abort and authorization after asynchronous pre-click work.
Protect post-action request retention from pre-action floods; post-action capture
overflow must be explicit and non-projectable. Semantic confirmation alone does
not broaden scoring; the separate approved click-tracking policy above does.

Action-storage identity validation is canonical in
`packages/certscore-contracts/src/action-storage-name.ts`, shared by Accept and
Reject packet schemas and their retained projections. Action packet v2 preserves
an observed empty cookie name or web-storage key exactly, requiring hostname and
exact identity hash (and snapshot identity basis/value hash); missing or malformed
identity evidence still fails closed. Do not filter unnamed snapshots, substitute
synthetic names, loosen semantic consent proof, or add site/local-only exceptions.
Legacy v1 keeps its original non-empty-name constraint. Every action observer must
await packet finalization before asynchronous browser cleanup. The shared Lambda
handler returns bounded schema-path/code diagnostics through the existing failed
lane outcome; failure remains coverage-limited, not successful consent or a new
score deduction. Preserve checksum verification, typed persistence, and the single
canonical report-publication barrier. See
`docs/certscore-v2/consent-action-evidence-policy.md` for the incident regression.

Reject may settle responses for at most 250 ms after its first eligible activity,
inside its existing observation window, without restarting or increasing action
tail budgets. The owner explicitly approved this bounded cost increase (estimated
$1–$2 per 100,000 affected scans). Screenshot availability remains independent
from structured control evidence and does not verify action registration.

### WC01 responsibility boundary

WC01 owns:

- scan creation, product web flows, reporting, validation, and control-plane workflows
- normalized concern construction
- concern policy
- unified findings and checklist/regulatory projection
- executive summary and report display for already-projected findings

WC01 does not own scanner runtime observation, crawler identity, or raw evidence capture. Those belong in WS01.

Agents may inspect WS01 for scanner evidence contract, runtime signal, and retained evidence context. Only edit WS01 when the user request explicitly spans both repos or when a WC01 concern/policy change exposes a missing or incorrect upstream WS01 signal.

### Canonical scoring policy

`apps/web/lib/scans/scoring-policy.ts` is the source of truth for approved score
rows, deductions, identity schedules, family caps, and single-page/full-site
scope. `/scoring-review` renders that registry directly. Scoring consumers must
import it rather than duplicate numbers or infer score effects in display code.
Preserve canonical evidence eligibility, cross-page identity deduplication, the
zero floor, and versioned historical results. See `docs/scoring-policy.md` for
scope, provenance, and regression requirements.

### Canonical API read-rate policy

`packages/shared/src/api-read-rate-policy.ts` `API_READ_RATE_POLICY` is the sole source of truth for completed-scan retrieval and status-polling windows, scope limits, and unit weights across the Pulse API, API v2, hosted MCP, and any future API or agent-facing read path. Import this policy; do not duplicate its numeric limits in route, SDK, MCP, worker, infrastructure, documentation, `.plist`, JSON, or environment-specific configuration. This file intentionally does not restate the current numbers.

The terminal-read and status-polling profiles are separate. Operation-to-weight mappings must be explicit and must obtain their unit values from the canonical policy. Rolling-window evaluation must use the windows and scoped limits from the canonical policy rather than service-local constants.

Enforcement storage remains service-owned: WC01 API paths use the shared database-backed event ledger for cross-instance bounds, while hosted MCP may reject composite calls at its HTTP boundary before internal fan-out. Rejected protected reads must return `429` with `Retry-After`, canonical bot-facing guidance, and machine-readable policy/profile/scope/window/usage metadata; they must not create API Activity rows or begin report/evidence projection work. Emit one structured denial log without bearer tokens, raw IPs, raw URLs, or target identifiers. Protection failure on direct API reads must fail closed with a retryable response.

The full public numeric policy table may appear only on approved developer and integration surfaces and must render through the shared server component that reads `API_READ_RATE_POLICY`. Approved customer, marketing, dashboard, and scan-report pages may render the compact automated-access notice, which must also derive its values from the canonical policy and link to the full developer reference. Static guides and READMEs must link to that rendered documentation or the machine-readable OpenAPI extension rather than copying numeric limits. Do not add either component to finding, checklist, executive-summary, or regulatory sub-surfaces where it could be mistaken for scan evidence or finding policy.

Documentation tests must verify both rendered policy components against the canonical policy, require exact policy parity in OpenAPI and agent-discovery documents, and enforce separate allowlists for pages permitted to render the full table and compact notice. Any policy change must update the canonical module first and include focused shared-policy, WC01 quota, MCP boundary, 429 contract/logging, and documentation-parity tests. Coordinate the database migration and all consuming service deployments so different services do not enforce different policy versions.

### Evidence contract discipline

WC01 should not consume loose, ad hoc, or display-only scanner fields. New scanner evidence consumed by WC01 should be structured, typed, bounded, and covered by focused fixtures/tests. Prefer shared runtime contract fixtures when adding or changing WS01 -> WC01 evidence shapes.

If WC01 starts consuming a new WS01 field, add or update a runtime contract fixture and the relevant normalized concern/policy test in the same change.

For CertScore.ai v2, artifact contracts must stay typed, bounded, display-safe where projected, and covered by focused fixtures/tests. Do not carry raw cookies, raw request/response bodies, sensitive query values, unbounded DOM/policy text, or raw Nano reasoning into reviewer, report-adapter, or web-facing artifacts.

Production v2 Lambda policy-semantic review must consume retained policy evidence from the checksum- and size-verified `CanonicalEvidenceBundle.json` S3 pointer recorded on `v2_lambda_result.received`. `scan_document_sources` is a legacy/fallback input and must not be assumed to contain v2 Lambda policy surfaces. Keep this handoff typed, bounded, restricted to approved scanner regions, and fail closed when retained artifact metadata does not verify.

### Canonical evidence items and output coverage

Use the v2 master catalog as the shared inventory of evidence items. Define each useful fact once with a stable record, field, and any meaningful dimensions. Reuse that identity across views and normalize equivalent labels, summaries, and aliases. Keep distinct evidence scopes and preserve legacy mappings when changing the catalog. [Master catalog](scripts/lib/audit-evidence-master-catalog.ts)

- Map items explicitly across the scan report, standard JSON evidence, full evidence, and daily audit. Treat Web, PDF, and DOCX as formats of the scan report. Align coverage rows with the report's evidence boxes and label audit-only items separately. [Coverage matrix](scripts/lib/audit-progress-coverage-matrix.ts)
- For `certscore.full-evidence.v2`, preserve the exact standard JSON and both report views after resolving references. Apply each historical export's own contract. [Value mappings](scripts/lib/audit-master-value-mappings.ts)
- For a forward gap, establish the item's utility and identify where its value stops flowing before changing capture or delivery. Verify parity using the same scan, original source, report generation, and applicable scope. Keep intentional omissions, unknowns, and unavailable or incompatible evidence explicit. Preserve audit-only evidence boundaries and run the relevant parity checks when changing a view or mapping. [Forward gap triage](docs/certscore-v2/mac-mini-audit-progress-procedure.md#forward-looking-gap-triage--november-6-owner-direction)

### Scan reliability and evidence quality

Ongoing scanner calibration is governed by `docs/certscore-v2/scan-quality-calibration-program.md`, its machine-readable registry, its central all-channel contact ledger, and its repository-controlled manual ledger. For scanner-quality changes, use deterministic fixtures and retained replay first, then owned canaries and a ledger-selected rotating public sample. The capability lanes are stable. Do not treat the latest three scans or any fixed public-site set as an acceptance sample. Run `pnpm v2:calibration-registry-check` before live calibration, require a successful central contact-history export, use the canonical target selector, persist the run with an idempotent key, and review/commit the generated repository ledger candidate. Owner-requested rescans are authorized to proceed within their stated scope regardless of the date of the previous scan. When needed, record the owner request through the canonical selector's override option. Preserve explicit contact holds and blocks. Live selection must fail closed when central history is unavailable. Luna owns benchmark and baseline decisions. SO owns production canaries, public-target eligibility, and operational escalation.

For GDPR/ePrivacy scan-quality work, start by auditing retained evidence, normalized concerns, concern policy, and unified finding projection before changing display code. Missing, downgraded, or unclear findings should be traced to the first broken point in the evidence pipeline.

Preserve evidence quality over deploy speed or runtime size. Full Chromium remains the default browser runtime for scanner/validation paths unless the user explicitly approves a browser-runtime change after an evidence-quality review.

Do not remove or downsample evidence artifacts, screenshots, browser traces, consent-flow proof, runtime diagnostics, or policy-surface context as a deploy optimization unless the change includes an explicit quality assessment and focused tests/fixtures showing GDPR/ePrivacy evidence is not degraded.

When a GDPR/ePrivacy signal is missing, prefer one of these fixes in order: upstream WS01 observed evidence capture, the WC01 typed evidence contract/fixture, WC01 normalized concern construction, WC01 concern policy, then unified finding/checklist projection. Do not create display-only fallbacks for missing evidence.

### Standing authorization for canonical AWS deployment canaries — November 3, 2026

An owner-authorized WC01 AWS scanner release includes permission to run the existing `scripts/check-regional-web-bot-auth.ts` post-promotion check without another routine approval:

- At most one `tiny` / `runtime_evidence` Lambda invocation in each of `eu-central-1`, `eu-west-1` and `us-west-1`, solely against `https://crawltest.com/cdn-cgi/web-bot-auth`; maximum three invocations per authorized release.
- Retrieve only the canonical artifacts newly produced by those exact invocations for the HTTP/signature check. Keep their bytes private; do not retrieve unrelated or historical artifacts or publish them as customer report evidence.
- Preserve `resultPurpose=synthetic_verification`, `productionFindingIntegration=false`, existing worker sizes, flags, timeouts and capture budgets. No choice actions, accounts, model calls, additional lanes or scheduled runs are authorized.
- Set the verification caller's `AWS_MAX_ATTEMPTS=1` to prevent automatic invocation retries. Additional canary invocations, retries, targets or regions require separate authorization.
- Run from the repository root with `TSX_TSCONFIG_PATH` pointing to its `tsconfig.base.json` when using `node --import tsx`; verify dependency imports locally before starting the canary checker.

These exact fixed transport canaries are exempt from the central contact-history export, rotating public-target selection and calibration-ledger prerequisites above. Record the release SHA, regions, time and outcomes in a sanitized internal release receipt. They are deployment transport checks, not a calibration acceptance sample or proof of GPC/CMP behavior, legal results or population coverage. Broader live calibration retains the registry, history, and ledger requirements above.

This standing grant adds no infrastructure, recurring schedule or capacity allowance. The existing cost-change approval rule remains in force; the current conservative estimate is at most $0.05 for one three-canary batch. A local-only task does not authorize these checks, and explicit task-specific prohibitions still take precedence.

### Scan timing triage

When asked why a scan was slow, inspect retained timing artifacts before guessing. For local v2 DAG Lambda scans, start with the scan artifact directory and read:

- `V2ScanCorePhases.json` for scanner-core checkpoints, module start/finish order, and whether policy-surface work overlapped pre-consent runtime.
- `CanonicalEvidenceBundle.json` `modulesRun[].timingBreakdown` for child timings such as page navigation, early screenshot capture, consent UI capture/recapture, rendered policy discovery, policy fetch groups, vendor resolver, and artifact writes.
- `LocalV2DagLambdaManifest.json` for Lambda phase timings, scan tuning, runtime diagnostics, target region, proxy/egress, viewport, and artifact upload durations.
- `LambdaArtifactMirrorManifest.json` and scan events such as `v2_lambda_result.received` for post-Lambda result handoff, SQS polling, artifact mirroring, and WC01 materialization timing.

Report scanner core time separately from post-completion handoff. Call out overlapping lanes explicitly; for example, policy-surface extraction may run in parallel with the pre-consent path, so its duration should not be added to scanner wall time unless the phase checkpoints show it was awaited after pre-consent. Preserve evidence quality when optimizing slow phases such as early screenshot capture or rendered footer/header discovery.

### Canonical classification registries

Use canonical tracker, vendor, CMP, and domain classification registries for classification logic. Do not create feature-specific, regulation-specific, or display-specific vendor/domain registries unless the user explicitly approves a new canonical registry.

If a module needs different thresholds, severity, or status treatment, express that as WC01 policy over canonical classifications, not duplicated domain/vendor lists.

`packages/shared/src/known-cmps.ts` `KNOWN_CMP_REGISTRY` is the canonical CMP registry. Use it for CMP identity, aliases, domains, cookies, DOM selectors, globals, standards, and infrastructure treatment. CMPs may also appear in vendor resolution and vendor lists as consent-management vendors, but do not create a competing CMP list when the classification belongs in `KNOWN_CMP_REGISTRY`.

For CertScore.ai v2 endpoint/vendor attribution, use `packages/certscore-vendor-resolver` as the canonical resolver home. Do not add local endpoint or vendor lists inside scan modules, report adapters, dry-run bridges, or docs when the classification belongs in the resolver.

When assigning one product to one resource, use `resolveCanonicalVendor`; do not
select the first match or the highest numeric confidence from a multi-observation
result. Preserve ambiguity and do not restore a guessed attribution through local
host/name fallbacks. Keep frozen registry entity/vendor/service IDs stable across
label changes and carry versioned `registryAttribution` when present; never invent
historical provenance for legacy evidence. Registry maintenance and review-status
requirements are documented in `docs/certscore-v2/vendor-registry-attribution-policy.md`.

Each canonical vendor rule declares a bounded `servicePurpose` (service-purpose v1).
This describes the identified product's role, independently of its technical
`purpose`, observed resource type, evidence classification, attribution confidence,
or scoring. Request and iframe inventory projections use this same registry
metadata; cookies retain their cookie-specific purposes. Precise product identity
is required: vendor or hostname ownership alone must not borrow another service's
purpose. Legacy retained observations may omit the field and resolve it through
the same canonical identity lookup. Do not use descriptive service-purpose labels
to create findings or change risk, necessity, consent, or score decisions.

`packages/certscore-contracts/src/legal-framework-validity.ts` `LEGAL_FRAMEWORK_VALIDITY_REGISTRY` is the canonical registry for named, time-sensitive legal or regulatory frameworks recognized in retained policy text. Use it for framework identity, aliases, subject area, effective dates, invalidation or supersession dates, successor relationships, authoritative source metadata, and safe review wording. Do not add checklist-specific or display-specific stale-framework lists. Framework status must be evaluated relative to the scan date and carried through typed evidence, normalized concern, concern policy, and checklist/finding projection.

Multilingual privacy-surface and consent-control coverage supports the 40 typed locales enumerated by `SUPPORTED_PRIVACY_EVIDENCE_LOCALES`. These surfaces and controls must use `PRIVACY_EVIDENCE_LOCALE_REGISTRY` plus their canonical classifiers. GDPR Transparency topic extraction has its separately calibrated locale set in `SUPPORTED_GDPR_TRANSPARENCY_LOCALES` and must use its canonical topic classifier. Localized text should normalize to typed evidence before findings. Do not add display-layer phrase lists, raw text shortcuts, or consent-clicking runtime behavior for multilingual coverage.

Consent UI control discovery must use the canonical consent-control label classifier/registry for label-based classification of accept, reject, options/manage, and privacy opt-out controls. Do not add feature-specific or display-specific accept/reject/options regexes when the same rule belongs in the canonical classifier. New language terms, CMP label variants, or consent-control synonyms should be added to the canonical registry with typed intent, locale, match strength, optional variant, and focused tests.

Consent-control discovery should use canonical control terms not only for final label classification, but also for bounded scanner control-inventory candidate discovery. If a CMP renders localized controls as spans, divs, custom elements, shadow DOM content, or other text-ish interactive surfaces, prefer feeding canonical consent-control terms and locale context into the inventory probe rather than adding scanner-local phrase lists. When broadening control discovery, guard against evidence inflation: do not retain composite parent containers that merely concatenate multiple child controls such as `Settings Reject Accept`. Retain the individual actionable controls instead, and cover new discovery behavior with focused fixtures/tests.

Keep consent-control intents distinct. `reject` means refusal of optional cookies, tracking, or consent, including necessary-only equivalents. `privacy_opt_out` is refusal-adjacent evidence for sale/share, targeted advertising, legitimate-interest objection, or broader privacy-choice surfaces, but it must not automatically satisfy GDPR/ePrivacy first-layer cookie-banner reject availability. `options` may indicate a path to choices, but does not prove reject availability without retained deeper-path evidence.

WC01 display, executive summary, checklist, and top-finding code must not infer consent findings directly from raw labels. Label evidence should flow through observed structured evidence, normalized concerns, concern policy, and unified finding/checklist projection.

### Display and summary rules

For everything a user sees—including product UI, reports, review tools and agent
messages—lead with the evidence we have, the useful result and the next action.
Keep disclaimers and missing-evidence callouts to a minimum. Include a brief
caveat only when it materially affects the user's interpretation or decision;
keep detailed diagnostics in internal records or optional evidence details.
Use `estimate` for tentative conclusions, with concise confidence where useful.
This presentation rule preserves truthful status, provenance, finding eligibility
and scoring; it does not turn an estimate into a verified observation.

Display copy may explain retained evidence and the already-determined policy/checklist status. Display copy must not create, upgrade, suppress, or infer findings, and must not change status, severity, eligibility, or regulatory posture.

Before introducing any new customer-facing disclaimer or coverage caveat, check
with the product owner and obtain approval for the proposed wording and placement.
Keep diagnostic limitations in retained internal evidence unless their customer
presentation is already approved. Routine status labels are not new disclaimers.

Executive summaries and top findings may rank, allowlist, suppress, or group already-projected findings only. Top findings should be traceable to unified finding IDs or checklist/regulatory projection rows. Do not create executive-only findings from raw signals or display context.

DB repair and backfill scripts may repair records, but must not create findings that bypass normalized concern construction, concern policy, and unified finding/checklist projection.

When retained evidence includes a resolved vendor and reliable first-seen timing, finding and checklist descriptors should identify the vendor and first-seen time. Keep this descriptive only: missing display detail must not change finding eligibility or cause display code to infer a vendor or timestamp.

Evidence Mix uses `Essential` only for genuinely necessary functional, security, authentication, transaction, or service-delivery runtime activity. Use `Contextual` for consent-management, disclosure, governance, policy-surface, or page-context evidence that explains the scan but is not itself essential runtime activity. CMP identity or banner context is `Contextual`; a genuinely necessary functional runtime request remains `Essential`.

### Policy semantic validity

Policy review must keep four questions separate: whether disclosure text exists, whether the evidence is relevant to the checklist topic, whether a named time-sensitive mechanism was current on the scan date, and whether legal compliance has been established. Evidence for one topic must not satisfy another topic merely because it appears nearby in the same excerpt.

Policy-review absence labels are coverage-gated. `not_observed_with_sufficient_coverage` is permitted only when the governing target source was retained, the document is usable and attributable to the target or a confirmed first-party brand, the relevant section is complete and untruncated, material linked supplements were retained or shown irrelevant, and any required runtime lane is usable. Otherwise use `insufficient_retained_evidence`. Caveats in rationale text must not rescue an absence label whose deterministic coverage preconditions failed.

Keep evidence-presence topics distinct from completeness or adequacy. One retained named vendor, recipient category, substantive right, or cookie/storage identifier may establish the corresponding presence signal; it does not establish that the disclosure or inventory is complete. Name findings for the evidence they prove. Canonical policy-review display labels are `Processing-purpose disclosure`, `Processing legal-basis language`, `Retention period or substantive criteria`, `International-transfer disclosure`, `Named vendors or recipient categories`, `Substantive privacy-rights signals`, `Observed cookie/storage names`, and `Policy/runtime comparison`.

`Policy/runtime comparison` is a comparison result, not a generic disclosure-presence row. Compare a specific retained policy promise only with a directly comparable runtime fact in the same jurisdiction and consent state. Use typed outcomes equivalent to no material mismatch retained, material contradiction retained, insufficient comparison evidence, or ambiguous comparison. Mutual silence is not alignment.

Policy-document ownership is part of evidence quality. Retain typed owner entity, target relationship, confidence, and reason codes. A service-provider or unrelated policy may be retained as vendor evidence but must not establish the scanned target's policy coverage or support a target-policy absence conclusion.

Invalidated, superseded, or not-yet-effective framework references are retained evidence and should produce an evidence-scoped review signal. They must not receive unqualified `Observed` credit, positive scoring that hides the stale reference, or customer-facing language implying that the named mechanism establishes compliance. Current framework or safeguard language may support disclosure presence, but does not by itself prove that the site qualifies for or correctly implements that mechanism.

International-transfer disclosure presence and transfer-framework validity are separate checks. An obsolete framework reference must produce the deterministic `Outdated transfer framework referenced` review signal and must not, by itself, turn an otherwise supported international-transfer disclosure row into `conflicting`.

Implement policy-validity rules in the shared evidence and policy pipeline, with deterministic fixtures covering topic separation and scan-date transitions. Do not implement validity checks as display-only keyword matching, Nano-only judgment, or executive-summary-only findings.

### Legal conclusion language

CertScore.ai reports risk signals, not legal determinations. User-facing copy must not state or imply definitive legal violations unless explicitly supported by product policy and retained evidence.

Prefer evidence-scoped language such as "signal observed", "review recommended", "not evaluated", or "insufficient evidence".

Internal v2 docs and artifacts should follow the same posture: no legal-conclusion language, no raw evidence leakage, no production eligibility claims, and no customer-facing copy unless separately approved.

### Monorepo structure

```text
WC01/
├─ apps/
│  ├─ web/                  # Product-facing Next.js web app (certscore.ai)
│  ├─ validation-web/       # Validation ops admin UI (lightweight Next.js app)
│  ├─ validation-worker/    # Background validation worker (TypeScript/Node)
│  └─ runtime-harness/      # Runtime harness (minimal scaffolding)
├─ packages/
│  ├─ certscore-contracts/   # CertScore.ai v2 typed scanner/review/report contracts
│  ├─ certscore-scan-core/   # CertScore.ai v2 browser evidence capture core
│  ├─ certscore-review-engine/ # CertScore.ai v2 evidence interpretation engine
│  ├─ certscore-report-adapter/ # CertScore.ai v2 internal projection, shadow, and dry-run adapters
│  ├─ certscore-vendor-resolver/ # CertScore.ai v2 canonical vendor/product resolver
│  ├─ certscore-sdk/         # CertScore.ai Pulse TypeScript SDK
│  ├─ certscore-mcp/         # CertScore.ai Pulse MCP server
│  ├─ shared/               # Shared constants, types, validators, scoring config, scheduling helpers
│  ├─ db/                   # PostgreSQL query helpers, migrations, seed SQL, env helpers
│  ├─ ui/                   # Reusable UI primitives (React, Tailwind)
│  ├─ validation-shared/    # Validation-specific types, constants, and finding-promotion helpers
│  └─ web-bot-auth/         # Server-only Web Bot Auth signing and key-directory helpers (Cloudflare Verified Bot)
├─ scripts/                 # Operational, migration, and audit scripts (TS via tsx)
├─ infra/aws/               # AWS infrastructure definitions (web-ecs, validation)
├─ docs/                    # Architecture docs, runbooks, and checklists
├─ .github/workflows/       # CI/CD pipelines
├─ package.json             # Root scripts and devDependencies
├─ pnpm-workspace.yaml      # Workspace declaration
├─ turbo.json               # Turbo pipeline (build, dev, typecheck, clean)
└─ tsconfig.base.json       # Shared TypeScript config with path mappings
```

### Workspace packages

| Package | Path | Purpose |
|---|---|---|
| `@website-signal-risk-scanner/web` | `apps/web` | Next.js 15 + React 19 product app. Public marketing pages, authenticated dashboard, API routes, scan reporting. |
| `@website-signal-risk-scanner/validation-worker` | `apps/validation-worker` | Long-running TypeScript worker. Processes validation jobs, nano-document retrieval, LLM-driven finding validation, and scheduler sweeps. |
| `@website-signal-risk-scanner/validation-web` | `apps/validation-web` | Next.js admin UI for validation ops. |
| `@website-signal-risk-scanner/shared` | `packages/shared` | Cross-cutting types, constants, validators, scoring rules, taxonomy, and scheduling utilities. |
| `@website-signal-risk-scanner/db` | `packages/db` | PostgreSQL client helpers, S3 helpers, migrations (`packages/db/migrations/`), and seed data. |
| `@website-signal-risk-scanner/ui` | `packages/ui` | Reusable UI primitives (Button, Card, Badge, etc.) built with React and Tailwind CSS. |
| `@website-signal-risk-scanner/validation-shared` | `packages/validation-shared` | Validation-specific types, financial-claims drafts, privacy-runtime findings, and promotion coverage reports. |
| `@website-signal-risk-scanner/web-bot-auth` | `packages/web-bot-auth` | Server-only HTTP Message Signatures signing and key-directory helpers for crawler authentication. |
| `@certscore/contracts` | `packages/certscore-contracts` | CertScore.ai v2 scanner, review, and projection contracts. |
| `@certscore/scan-core` | `packages/certscore-scan-core` | CertScore.ai v2 browser evidence capture core. |
| `@certscore/review-engine` | `packages/certscore-review-engine` | CertScore.ai v2 evidence review engine. |
| `@certscore/report-adapter` | `packages/certscore-report-adapter` | CertScore.ai v2 internal report projection, WC01 shadow, dry-run, reviewer-packet, and evidence-preview adapters. |
| `@certscore/vendor-resolver` | `packages/certscore-vendor-resolver` | High-confidence CertScore.ai v2 vendor and product resolver. |
| `@certscore/sdk` | `packages/certscore-sdk` | TypeScript SDK for the CertScore.ai Pulse API. |
| `@certscore/mcp` | `packages/certscore-mcp` | MCP server for CertScore.ai Pulse. |

### Technology stack

- **Runtime:** Node.js 22–24
- **Package manager:** pnpm 10.6.3 with `node-linker=hoisted`
- **Build orchestration:** Turbo 2.5
- **Web framework:** Next.js 15 (App Router, `output: "standalone"`)
- **UI library:** React 19, Tailwind CSS 3.4, clsx, tailwind-merge
- **Language:** TypeScript 5.8 (strict mode, `noUncheckedIndexedAccess: true`)
- **Auth:** Better Auth (email/password + Google OAuth), Nodemailer for Gmail SMTP
- **Database:** PostgreSQL (raw SQL via `pg` package; no ORM)
- **Storage:** AWS S3-compatible (AWS SDK v3 + presigned URLs)
- **Browser automation:** Playwright (Chromium) — used by validation worker
- **LLM integration:** OpenAI API with role-based routing (`gpt-5.4-nano` extraction, `gpt-5.4-mini` review, optional escalation)
- **Validation / Schema:** Zod
- **Testing:** Node.js built-in test runner (`node --test`) executed through `tsx`
- **CI/CD:** GitHub Actions
- **Deployment target:** AWS ECS/Fargate (Docker multi-stage builds)

---

## Build and test commands

### Root-level scripts

```bash
# Install dependencies
pnpm install

# Build everything (Turbo)
pnpm build

# Typecheck everything (Turbo)
pnpm typecheck

# Clean build artifacts (Turbo)
pnpm clean

# Fast change-aware preflight gate
pnpm preflight:fast

# Fast deploy-all gate for web, validation/DB, and all v2 Lambda scanner regions
pnpm preflight:all

# Full local preflight confidence gate
pnpm preflight:full

# Dev mode — web only (parallel via Turbo)
pnpm dev

# Dev mode — validation worker only
pnpm dev:validation

# Dev mode — web + validation worker together
pnpm dev:all

# Dev mode — storage (local MinIO)
pnpm dev:storage:local
```

### Web app (`apps/web`)

```bash
# Local dev (port 3000)
pnpm --filter @website-signal-risk-scanner/web dev

# Typecheck (includes next typegen)
pnpm --filter @website-signal-risk-scanner/web typecheck

# Build
pnpm --filter @website-signal-risk-scanner/web build

# Env / runtime checks (requires apps/web/.env.local)
pnpm check-env
pnpm --filter @website-signal-risk-scanner/web check-runtime
```

For local browser review, always use `http://localhost:3000`. If port 3000 is already occupied, inspect the existing listener before starting another server; do not switch to an alternate port for WC01 review unless the user explicitly asks.

### Validation worker (`apps/validation-worker`)

```bash
# Local dev (watched)
pnpm --filter @website-signal-risk-scanner/validation-worker dev

# Typecheck
pnpm --filter @website-signal-risk-scanner/validation-worker typecheck

# Build (tsc)
pnpm --filter @website-signal-risk-scanner/validation-worker build

# Run deterministic scan pipeline tests
pnpm test:scan-pipeline

# Run scheduler once
pnpm dev:validation:scheduler

# Env / runtime checks
pnpm check-env:validation
pnpm --filter @website-signal-risk-scanner/validation-worker check-runtime
```

### Workspace package builds

Shared packages must be built before the apps that depend on them:

```bash
pnpm --filter @website-signal-risk-scanner/shared build
pnpm --filter @website-signal-risk-scanner/ui build
pnpm --filter @website-signal-risk-scanner/db build
pnpm --filter @website-signal-risk-scanner/validation-shared build
pnpm --filter @website-signal-risk-scanner/web-bot-auth build
```

### CertScore.ai v2 commands

V2 commands are internal diagnostic commands unless a task explicitly says otherwise. See `docs/certscore-v2/README.md` for full command sequences and artifact expectations.

Common root scripts:

```bash
pnpm v2:scan
pnpm v2:review
pnpm v2:calibrate
pnpm v2:shadow-project
pnpm v2:wc01-shadow
pnpm v2:wc01-allowlist-dry-run
pnpm v2:wc01-concern-input-dry-run
pnpm v2:wc01-concern-policy-simulate
pnpm v2:wc01-normalized-concern-adapter
pnpm v2:wc01-concern-policy-compare
pnpm v2:wc01-reviewer-packet
pnpm v2:wc01-evidence-preview
pnpm v2:wc01-policy-copy-review
pnpm v2:wc01-production-readiness-gate
pnpm v2:wc01-product-surface-proposal
pnpm v2:wc01-artifact-chain-smoke
```

V2 commands that perform live browser scans typically require `apps/web/.env.local` and, for Nano-assisted paths, `OPENAI_API_KEY`.

---

## Code style guidelines

### TypeScript configuration

- Base config: `tsconfig.base.json` at repo root.
- Strict mode is enabled.
- `noUncheckedIndexedAccess: true` — always handle `undefined` when indexing arrays/records.
- `isolatedModules: true` — each file must be independently compilable.
- Path mappings are defined in `tsconfig.base.json` for all workspace packages.

### Naming and organization

- Use **kebab-case** for filenames (`create-preview-scan.ts`, `unified-findings.ts`).
- Co-locate related logic: a domain folder under `server/` or `lib/` contains the module, repository, and tests together.
- Tests are co-located as `*.test.ts` or `*.test.tsx` next to the source file.
- Server-only modules must import `"server-only"` to prevent accidental client bundling.

### Environment handling

- **Do not** use a root `.env.local` for app runtime configuration.
- **Local development:** use `apps/web/.env.local` as the single runtime env file.
- Copy `apps/web/.env.example` to `apps/web/.env.local` to get started.
- `.env.example` at the root is only a reference template.
- Environment variables are validated with Zod schemas scoped to each runtime (web vs. worker).

### Finding pipeline convention (critical)

New `WC01` finding surfacing or gating logic **must** follow this order:

1. **Normalize inputs into a concern**
2. **Apply concern policy**
3. **Promote eligible concerns into unified findings**

Avoid adding new raw signal-key or raw policy-row gating paths when the same rule can live in the normalized concern pipeline.

Key pipeline files:
- `apps/web/lib/scans/normalized-concerns.ts`
- `apps/web/lib/scans/concern-policy.ts`
- `apps/web/lib/scans/unified-findings.ts`
- `apps/web/lib/scans/finding-evidence-gates.ts`

V2 dry-run adapters may produce internal candidate artifacts for comparison and reviewer workflow, but they must not call production concern policy, persist normalized concerns, or create unified findings unless a production integration proposal is explicitly approved.

---

## Testing instructions

### Test framework

This repo uses **Node.js built-in test runner** (`node:test` and `node:assert/strict`), not Jest or Vitest. Tests are executed via `tsx` so TypeScript files run directly.

### Running tests

```bash
# Validation pipeline tests (deterministic, runs without external secrets)
pnpm test:scan-pipeline

# Web-bot-auth package tests
pnpm test:web-bot-auth

# Individual test files (example)
node --import tsx --test apps/web/server/preview-scan/create-preview-scan.test.ts
node --import tsx --test packages/shared/src/regulatory-review/regulatory-review.test.ts
```

### CertScore.ai v2 package tests

Run focused v2 tests for v2 package changes:

```bash
pnpm --filter @certscore/contracts test
pnpm --filter @certscore/vendor-resolver test
pnpm --filter @certscore/scan-core test
pnpm --filter @certscore/review-engine test
pnpm --filter @certscore/report-adapter test
```

Run focused v2 typechecks for v2 package changes:

```bash
pnpm --filter @certscore/contracts typecheck
pnpm --filter @certscore/vendor-resolver typecheck
pnpm --filter @certscore/scan-core typecheck
pnpm --filter @certscore/review-engine typecheck
pnpm --filter @certscore/report-adapter typecheck
```

### CI pipelines

- **`.github/workflows/accessibility-validation.yml`** — runs on PRs and `main` pushes:
  - `web-validation-contract` job: typechecks web, builds shared deps, runs cutover-contract and preview-scan tests.
  - `worker-scan-pipeline-tests` job: installs Playwright Chromium, typechecks validation-worker, runs `pnpm test:scan-pipeline`.
  - `live-validation-smoke` job: runs only when runtime secrets are configured; executes `smoke:validation` against the live database.
- **`.github/workflows/web-aws-ecs-deploy.yml`** — deploys `apps/web` to AWS ECS/Fargate on `main`.
- **`.github/workflows/validation-aws-deploy.yml`** — deploys validation web + worker + scheduler to AWS ECS/Fargate on `main`.

### Pre-ship verification

For deployment-bound changes, prefer the fast local gate before commit/push:

```bash
pnpm preflight:fast
```

`preflight:fast` is change-aware and runs only the deploy-targeted checks implied by the diff against `origin/main`, plus staged and unstaged local changes. Use `PREDEPLOY_BASE_REF=<ref>` or `-- --base <ref>` when comparing against a different deployed SHA.

When the user says **deploy all**, use the fast deploy-all gate before committing or pushing:

```bash
pnpm preflight:all
```

In this repo, **deploy all** means the public web app, validation worker, migrations applied from the target web image before ECS promotion, and the v2 DAG Lambda scanner images in all three approved scanner regions: `eu-central-1`, `eu-west-1`, and `us-west-1`. It does not run a separate production DB deployment lane. Treat those as the canonical Lambda scanner regions unless the user explicitly approves a region change.

Use the full local gate when the change touches shared build infrastructure, broad dependency surfaces, release-critical scan behavior, or when you need maximum local confidence before pushing:

```bash
pnpm preflight:full
```

For manual verification outside the preflight scripts, run:

```bash
pnpm turbo run typecheck
pnpm turbo run build
```

For validation changes, also run:

```bash
pnpm --filter @website-signal-risk-scanner/validation-worker typecheck
pnpm test:scan-pipeline
```

---

## Security considerations

### Auth and session

- Auth is handled by **Better Auth** with the `nextCookies()` plugin.
- Middleware (`apps/web/middleware.ts`) protects `/app/:path*` routes using `getSession` with `disableCookieCache: true` and `returnHeaders: true`.
- Unauthenticated users are redirected to `/login?next=...`.
- Google OAuth redirect URIs must be explicitly allow-listed in the provider console.
- Local auth credentials and secrets must never point at production.

### Database access

- The web app and validation worker share the same PostgreSQL database.
- DB access is through raw SQL via the `@website-signal-risk-scanner/db` package.
- Migrations live in `packages/db/migrations/` and must be applied in order.
- There is no ORM; queries are handwritten parameterized SQL.

### Production DB inspection

For production DB inspection, use the ECS psql one-off task instead of local DB connections or direct secret access:

- task definition: `certscore-prod-psql-oneoff:1`
- `PGSSLMODE=require`
- same network as `certscore-validation-worker`
- SQL passed via `QUERY_B64`
- output read from CloudWatch logs

Do not use local production DB tunnels, ECS Exec, or copied secrets for routine inspection. Prefer `SELECT`-only queries with tight predicates and `LIMIT`. Avoid broad scans, writes, repairs, or migrations unless the user explicitly approves them.

### Storage

- Report artifacts and PDFs are stored in an S3-compatible bucket.
- Presigned URLs are used for secure client-side access.
- Local development uses MinIO (`pnpm dev:storage:local`).

### Web Bot Auth

- Optional Cloudflare Verified Bot workflow.
- Requires a private key PEM and signature agent URL.
- Commands: `pnpm web-bot-auth:generate`, `pnpm web-bot-auth:print`, `pnpm web-bot-auth:test-request`.

### Environment isolation

- Keep local and production environments strictly isolated.
- Local `NEXT_PUBLIC_APP_URL` should be `http://localhost:3000`.
- Production secrets must exist only in the active AWS/web or worker deployment settings.
- Do not commit `.env.local` files.

---

## Git and deployment workflow

- Make changes in the repo, then stage the relevant files with `git add`.
- Create a commit with a clear message.
- Push the branch to GitHub instead of deploying an uncommitted working tree directly to any production host.
- Prefer Git-based deploy promotion through the connected AWS ECS deployment workflows, but verify which runtime is actually serving `certscore.ai` before claiming production is updated.
- Web deploys are forward-only: the target revision must contain the Git SHA currently reported by the production `/api/version` endpoint. Merge the live revision into the target branch before deploying; use the explicit non-descendant override only for an intentional emergency rollback.

### Default for prepare and deploy requests

Treat “prepare for deploy and then deploy when ready” as authorization to prepare, deploy after the required gates pass, and verify production. Follow the [AWS deployment runbook](docs/aws-ecs-deployment-runbook.md) and select the affected services against their installed revisions.

- Fetch `origin` and inventory local branches, remote branches, and linked worktrees before freezing the release. Identify which changes are already integrated, which belong in this release, and which need to stay separate. Preserve unique commits and uncommitted or untracked work. Integrate the release scope with current `origin/main` in an isolated clean checkout and resolve conflicts before verification. Ensure the exact verified candidate is the commit that lands on `main` and deploys. Revalidate the candidate if integration changes its SHA.
- Look for valid preflight receipts for the exact release commit before starting checks. Run any missing checks as soon as the candidate is ready and retain the resulting receipts for the deploy command.
- For an eligible coupled release, prefer the staged path when its repository setting is already approved and active. Prepare images and run required CI before promotion, then reuse the verified artifacts. Otherwise use the normal deployment path, which already prepares scanner artifacts alongside consumer deployments. Changing the staging setting requires separate approval because it changes what a push to `main` does.
- Keep required tests, CI, migrations, consumer ordering, and live verification in place. Use test sharding only through a reviewed release gate that verifies full test coverage. Keep experimental timing benchmarks outside the production release path.
- After verifying production, remove merged local branches and unused worktrees only after confirming that they contain no unique work and are not in use. Check for uncommitted and untracked files and preserve any needed local artifacts. Use Git's non-forced cleanup commands. Delete a merged remote branch only when it is a release branch whose cleanup is authorized. Preserve shared branches and any branch or worktree with uncertain ownership, use, or merge status.
- Finish with a clean local `main` synced to `origin/main`. If existing work or a concurrent remote update prevents that safely, preserve it and report the exact divergence or dirty checkout. Report what was integrated and cleaned up, what remains unresolved, the verified production revision, and preparation and rollout times separately. Include the longest stage and which work ran in parallel.

### Canonical deployment selection

Before deploying, require a clean committed worktree, discover the revision currently served by the production `/api/version` endpoint, and use that live revision as the comparison base when previewing the canonical deployment plan.

Use targeted deployment modes whenever scope is known:

- `pnpm deploy:web -- --base <live-sha> --plan` for public web changes.
- `pnpm deploy:validation -- --base <live-sha> --plan` for validation worker or scheduler changes.
- `pnpm deploy:scanners -- --base <live-sha> --plan` for v2 DAG Lambda scanner changes.
- `pnpm deploy:db -- --base <live-sha> --plan` only for an explicitly approved standalone migration.
- `pnpm deploy:all -- --base <live-sha> --plan` only for intentionally coupled cross-system changes.

Do not use deploy-all merely because deployment scope is uncertain. Run the change-aware readiness check and inspect runtime consumers first.

Files under `apps/web/server/scans/` are conservatively classified as validation-related because some scan modules are shared with validation workflows. Do not deploy validation solely because of that classification; determine whether the validation worker actually consumes the changed behavior.

A preflight result applies only to the exact source state that was tested. Rerun the relevant gate after any material change. The canonical deploy command may skip a duplicate local preflight only when the exact clean commit already passed it and the deployment workflow's required tests, typechecks, and guards remain enabled.

Routine scanner deployments must reuse the existing runtime base, build the scanner image once in the canonical build region, skip registry cache export, replicate the image to all approved regions, and verify digest parity and Lambda health. Use `--push-runtime-base` only when Chromium, Playwright, OS packages, workspace dependencies, or the Lambda runtime-base Docker stage genuinely changed.

Only the canonical build region needs that runtime base. A missing base in a
replication destination must not trigger a full Chromium rebuild. If the build
region's verified base is unavailable, stop before modifying production and
restore it or explicitly review a runtime rebuild; never silently install a new
browser during an application-only release.

Routine public web deployments use three ECR-managed artifacts in addition to the immutable Git-SHA image: `${WEB_IMAGE}:buildcache`, `${WEB_IMAGE}:runtime-base`, and `${WEB_IMAGE}:runtime-base-cache`. The web workflow publishes the BuildKit cache with `mode=max` and builds the runner from the reusable ARM64 runtime base. The first deployment after this contract is introduced may bootstrap the runtime base; subsequent application-only deployments should reuse it. Rebuild the web runtime base when the Node image, OS/runtime packages, runtime dependency versions, or the web runtime-base Docker stage changes. Do not delete or retag the mutable cache/base tags during cleanup, and treat cache export, runtime-base export, and image push as valid build progress when monitoring a deployment.

Deploy-all applies database migrations through the target web image before ECS promotion. It does not run a separate production DB lane. Use the standalone DB deployment only when an independently approved migration must run outside a web release.

After deployment, verify the workflow result, live revision, expected runtime target, and affected production behavior. Keep verification read-only by default. Do not create production scans, records, users, or other persistent state unless the user explicitly authorized that verification.

### Optimized deployment checklist

For every release, follow `docs/aws-ecs-deployment-runbook.md` and preserve these
optimization contracts:

- Compare against the live deployed SHA, inspect actual runtime consumers, and
  dispatch only affected services through the canonical AWS helpers/workflows.
- Record readiness results for the exact source/commit. Reuse a completed local
  preflight only under the existing exact-commit rule; keep required CI checks.
  A failed full gate remains unresolved even if a separate container build passes.
- For scan/report latency changes, reproduce publication races locally with
  concurrent HTTP requests and real database locks before deploying. Verify
  worker ownership, bounded recovery, and canonical report parity; resolve
  local failures before using production to measure the latency improvement.
- Run full application builds in an isolated clean checkout while the localhost
  development server is active; do not overwrite its `.next` output. Build
  workspace package prerequisites and retain the canonical Git origin there.
- Use native ARM64 builds. Restore and publish web/validation registry caches;
  preserve the scanner's existing build-once, no-cache-export, regional replication
  path. Keep nested environment files and generated local caches out of Docker.
- Use the shared runtime-base input detector. Web reuse additionally requires
  the published base's fingerprint to match current inputs. Missing/unverifiable
  bases must follow the documented bootstrap/rebuild gate. Do not force a
  Chromium/runtime-base rebuild for an application-only change.
- Only the successful required CI web typecheck may provide
  `WEB_TYPECHECK_VERIFIED_SHA`, and only for its exact image SHA. Never fabricate
  a receipt or disable checks to speed a release. Keep validation dependency
  compilation independent of the release SHA and ahead of application source.
- Preserve mutable cache/base tags during cleanup. Preview ECR lifecycle changes
  against actual repositories before applying them; do not apply Terraform as
  part of an ordinary application release. Consult the runbook's rollout status.
- Retain exact-image migrations before ECS promotion, service-stability waits,
  health checks, forward-deploy protection and production revision verification.
- Record total deployment time and the major stages (checks, build/cache/push,
  migrations, stabilization, verification). Distinguish cold/bootstrap releases
  from warm releases; claim savings only from measured production runs. Record
  unresolved gates and any recurring cost increase in the release summary.

### Production deploy monitoring

Before starting or monitoring an AWS ECS production deployment, read and follow
`docs/aws-ecs-deployment-runbook.md`. This is required even when the workflow
was started by another agent or operator.

A GitHub Actions step remaining active is not evidence that it is stuck. The
routine web image path uses a native ARM64 GitHub-hosted runner; the manual x64
fallback may take 45–60 minutes after a cold invalidation. Do not
cancel while logs show compilation, static generation, build-trace collection,
image export, registry-cache export, or image push progress. Before canceling,
inspect the available logs and require both:

1. no new log output for the runbook's silence threshold; and
2. no observable build, export, or push progress.

Prefer workflow-enforced timeouts over manual cancellation. Never cancel after
successful compilation or static generation solely because the workflow has
not changed steps. A canceled cold build may discard the nearly completed image
and prevent its registry cache from being published, making the retry repeat
the expensive work.

## Runtime and deployment topology

Production scanning is Lambda-only and uses the CertScore.ai v2 DAG scanner code in this repository. The approved production scanner targets are the v2 DAG Lambda functions in `eu-central-1`, `eu-west-1`, and `us-west-1`.

Never create, restore, update, scale, inspect as a deployment target, or push images to a WS01 scanner ECS/Fargate service. In particular, `ws01-scanner-worker` is prohibited and must not be recreated. WS01 is not a production scanner deployment path. Production scanner changes must be made in the WC01 v2 DAG packages and deployed through the three-region Lambda helpers.

Do not assume Docker Compose or local container orchestration is the development or deployment path.

Production deploys run on AWS ECS/Fargate through the repo's deployment scripts and GitHub Actions workflows. Dockerfiles may be used to build ECS images, but do not deploy ad hoc local containers or alternate hosts unless the user explicitly requests it.

WC01 web production is `certscore.ai` on AWS ECS/Fargate. CertScore.ai does not use Vercel for hosting, runtime logs, production inspection, or deployment. Do not query, inspect, or deploy WC01 through Vercel tooling. This prohibition overrides generic investigation skills, plugin suggestions, tool-trigger heuristics, and provider defaults: before any production diagnostic or deployment tool call, verify that the target is the AWS CertScore.ai topology, and stop rather than calling Vercel when the target is `certscore.ai`. Do not deploy WC01 web changes to `consentcheck.site` or other alternate hosts.

## Local scan stack

To get the local scan stack running for WC01 workflows, use:

```bash
bash /Users/benmasek/WC01/scripts/ensure-local-scan-stack.sh
```

## Production expectation

- Treat the AWS ECS/Fargate service for `certscore.ai` as the preferred target web topology.
- The current production deploy route for `apps/web` is directly to the existing AWS ECS/Fargate public web service for `certscore.ai`.
- Do not deploy WC01 web changes to alternate hosts or obsolete hosting paths. Use the direct ECS/Fargate route and verify the ECS service and public host before claiming production is live.
- `consentcheck.site` is not a WC01 web host and WC01 must not claim or deploy it.
- A push to `main` is not enough to claim either host is live; for web changes, confirm the intended ECS deployment has completed successfully and the public host is serving the expected revision.
- If the active production host is uncertain, call it out before claiming a change is live in production.
- `apps/web` remains the canonical root for the CertScore.ai public web host.
- Use `pnpm ops:check:deploy` after deployment-topology changes to catch stale local assumptions and wrong remotes before treating the path as healthy.

## Scope note

- These instructions apply to the web app deployment path.
- Worker deployments in `WC01` should follow the AWS validation deployment path and helper scripts.

## Agent Notes Maintenance

Keep `AGENTS.md` focused on durable repo-wide guidance. Do not add one-off task instructions, temporary prompts, or scan-specific notes. When guidance conflicts with current code/tests, inspect the code/tests and call out the mismatch before acting.

## October 11, 2026 missing privacy-policy scoring

The owner approved a nine-point deduction for a supported missing privacy policy.
Use the canonical scoring registry and its capped deduction projection for both
the score and visible attribution. Include the already-projected finding in the
site assessment when applicable, charge it once, and preserve historical score
versions and amounts. Incomplete discovery or failed retrieval alone does not
establish a missing-policy finding.

## Finding flow note

- New `WC01` finding surfacing or gating logic should prefer this order:
  1. normalize inputs into a concern
  2. apply concern policy
  3. promote eligible concerns into unified findings
- Avoid adding new raw signal-key or raw policy-row gating paths when the same rule can live in the normalized concern pipeline.

### October 3, 2026 obsolete transfer disclosure scoring

Owner-approved `outdated_transfer_disclosure.v1` deducts three points once
sitewide within the existing policy-transparency cap for verified retained,
target-owned policy wording presenting an obsolete transfer framework as current
guidance. Use the versioned typed assessment -> normalized concern -> concern
policy -> checklist -> central scoring registry path. Historical, explicitly
corrected, uncertain, unverified, and legacy bare references remain score-neutral.
This is a disclosure-quality finding, never proof of unlawful transfers. Keep the
scorecard registry-driven. See `docs/scoring-policy.md`. No new scan, lane,
model call, wait, or infrastructure is authorized by this scoring change.

## Local Weather capture follow-up — October 18, 2026

The owner approved conditional California notice recovery up to five seconds,
replacing the prior two-second/$10 ceiling with $25/month at 100,000 scans.
Memory-scaled capture plus cleanup remains within 14.6875 GB-seconds and existing
policy deadlines. One exact legal-text accordion may be expanded; no privacy
choice, form submission, retry, new lane, model call or late publication.
The owner also approved one observed, canonically classified same-origin
privacy-preference link visit within the existing `coverage_25_gb_seconds.v1`
worker budget. Preserve source/destination loader proof and crawler identity;
never follow a redirected destination or mutate a privacy choice. Keep linked
privacy controls separate from cookie categories and choice effectiveness.
See `docs/certscore-v2/weather-notice-linked-preferences-policy-2026-10-18.md`.
No deployment is authorized.


## Privacy-posture release authorization — October 26, 2026

The owner authorized preparing and deploying the reviewed privacy-posture release
through the existing AWS web workflow after release checks pass. Include only
GDPR candidates 1–2 (8/6 points, strongest consent-family effect), the three-point
California authorized-agent registration rule with existing rights deductions
absorbing its amount, and the GDPR surfacing-registry repair. Preserve historical
policy reads. GDPR candidates 3–5, opt-out verification and request-frequency
deductions remain inactive. Optional restriction research remains local,
score-neutral and nonpersistent; no production caller enables it. No new capture,
model calls, flags, scanner deployment or historical rewrite is authorized.
The registration/restriction estimate remains approximately $0.48/month under
the documented 100,000-scan/30-day assumptions, within its $0.50 envelope.
See docs/operations/2026-10-26-privacy-posture-release.md.
