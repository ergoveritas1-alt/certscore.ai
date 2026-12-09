# ErgoVeritas privacy and accessibility canaries

## Test 1 PDF showcase

`test1.html` retains the original first-layer controls, six cookie signatures,
six initial tracker requests, canvas/audio fingerprinting and intentionally
ineffective Reject behavior. Its linked `test1-privacy-policy.html` describes
that behavior, rather than claiming effective consent enforcement. The existing
owned/synthetic disclosure stays in place. No report evidence or scoring rules
are overridden.

The policy provides six independently testable transparency topics: controller
contact, purposes, legal basis, recipients, retention and rights. Together with
policy availability these yield seven Observed rows out of eleven. Transfer,
supervisory-authority and automated-decision disclosures are deliberately omitted. A reserved
example contact is explicitly non-deliverable; no DPO appointment is claimed.
Observed disclosure text is not verification of legal adequacy or real rights
fulfilment. Local canonical concern-policy/checklist tests assert the six topic rows;
publication still needs a fresh scan to establish the actual report result.

The page also has three deliberate, rendered WCAG defects (`image-alt`, `label`
and `button-name`), plus a five-field enquiry form requesting name, email,
telephone, postal code and message. Fields are empty and for invented data only.
The preview does not read or serialize values. A submit guard and independent
`form-action 'none'` CSP prevent submission, including direct native submission
with JavaScript disabled. The existing analytics runtime must not receive form
values. No CRM, email, authentication or payment integration is added.

One off-screen outbound link targets reserved `promotion.example`. It is not
automatically followed. The existing integrity capture must retain its domain,
concealment method and code proof; the fixture does not assert compromise.

Validation:

```bash
pnpm --filter @certscore/scan-core exec tsx --tsconfig ../../tsconfig.base.json --test src/ergoveritas-test1-canary.test.ts
pnpm exec tsx --tsconfig tsconfig.base.json --test apps/web/lib/scans/ergoveritas-test1-transparency.test.ts
bash scripts/deploy-ergoveritas-test1-canary.sh
```

The last command is a dry run. After owner authorization, use an isolated clean,
committed checkout and `--apply`. The helper verifies the existing AWS account,
S3 region/versioning, CloudFront origin and unchanged shared runtime, uploads
only the policy and starting page, invalidates only those paths and verifies
both public hosts byte-for-byte. It prints the previous starting-page S3 version
for rollback. It does not deploy CertScore.ai or any scanner.

Estimated incremental static serving/storage at current canary traffic is below
$0.10/month; no service, scheduled scan, browser lane or model call is added.
One-time publication/verification is estimated below $0.05. A requested fresh
scan uses the existing canonical pipeline and ordinary bounded review budget.

## Test 2 privacy choices

`test2.html` is an owned, synthetic scanner fixture for GPC, Do Not Sell/Share,
privacy choices, cookie settings, and notice evidence. It keeps the existing
`certscore-review-canary.js` runtime unchanged. The checked-in copy must match
the live shared runtime before these assets are published.

On a fresh visit, the page writes six optional first-party test cookies and
loads six third-party requests covering analytics, advertising, session replay,
and product measurement. With GPC enabled, it suppresses the Meta advertising
request and its `_fbc` test cookie while the other five optional requests
remain. A **complete paired comparison** can therefore report a partial
reduction; an incomplete comparison remains indeterminate. The page
stops any stalled provider fetch after 120 milliseconds, preserving the existing
passive quiet-window budget while retaining the request attempts for inspection.
It leaves page navigation alone so an early privacy-choice click remains usable.
The page also retains a first-layer Accept/Reject/Options test banner. Its Reject behavior
is intentionally ignored by the shared runtime, independently of the manual
privacy-choice paths.

The starting page links directly to three named choices. Each destination lets
the visitor save a test-only opt-out that suppresses subsequent optional test
activity in that browser. The visible link alone does not verify that behavior
in an ordinary passive scan. The starting page also links to a substantive
test Privacy Policy, Cookie Policy, and Notice at Collection. The CCPA/CPRA
workpaper should retain the three visible choice links when the consent-proof
rendered-link evidence merges with the policy lane, plus the fetched, owned
Privacy Policy and its topic passages. The separate Notice at Collection and
Cookie Policy are useful linked context, but the current workpaper counts only
documents assigned the `policy_document` role as retained notices.

Run `pnpm --filter @certscore/scan-core exec tsx --test
src/ergoveritas-test2-canary.test.ts` from the repository root to verify the
browser behavior against a local server. `scripts/deploy-ergoveritas-test2-canary.sh`
prints a dry-run description by default. Publishing requires its explicit
`--apply` flag and the expected AWS account, bucket, distribution, and shared
runtime checksum. A production scan after publication is still required to
verify the report's actual GPC comparison and CCPA/CPRA workpaper.

## Intentional WCAG failures

The starting page also contains twelve independently detectable WCAG rule
failures under `data-certscore-accessibility-fixture="wcag-starting-page.v1"`.
They are rendered DOM examples, not synthetic scanner findings. The same
bundled axe-core audit used by production verifies their rule IDs and selectors
in the local browser test above. Existing privacy/GPC/choice assertions remain
part of that test. Images use inline data URLs, and fields are outside forms;
the fixtures add no asset requests or submission endpoint.

| axe rule | Intentional defect |
| --- | --- |
| `image-alt` | Image lacks alternative text |
| `input-image-alt` | Image input lacks alternative text |
| `label` | Text field lacks a programmatic label |
| `select-name` | Select lacks a programmatic label |
| `button-name` | Icon button lacks an accessible name |
| `link-name` | Icon link lacks an accessible name |
| `color-contrast` | Pale text on white fails contrast |
| `aria-valid-attr-value` | Checkbox has an invalid checked state |
| `aria-required-attr` | Checkbox omits its required checked state |
| `aria-allowed-attr` | Button role has an unsupported checked state |
| `nested-interactive` | A button contains another focusable button role |
| `target-size` | Closely spaced buttons are only 12 by 12 pixels |

Retained accessibility evidence should include these observed violations.
Only rule families supported by the existing canonical concern policy become
unified findings; the fixture does not change that policy or scoring. Automated
issues on this deliberately failing page are test signals, not an ADA legal
conclusion.

The five pages under `sentinels/` contain six required failing rule types each. Their
required rules/selectors are declared in `manifest.json` and verified by
`src/sentinel-accessibility-canary.test.ts`. The existing 20-minute rotating
monitor checks their typed retained WCAG evidence and alerts on a detection
failure; see `../sentinel-monitor/README.md`. Publish only these six assets with
`scripts/deploy-ergoveritas-canary-bundle.sh --sentinels-only --apply`, and publish
only `test2.html` with `scripts/deploy-ergoveritas-test2-canary.sh --page-only --apply`.

Fixture contract v2 adds shared and distinct image-only links to verify retained
DOM identity. Monitor check v3 also verifies the canonical 12-point accessibility
deduction and its category caps. Publish the static bundle and matching monitor
between scheduled slots; the old monitor does not accept the new manifest.
These additions are local pending release. See
`docs/certscore-v2/finding-calibration-gate.md` for rollout and calibration limits.
Incremental fixture/check growth is estimated below $0.10/month and adds no API
read, scan, browser lane, or model call.

Estimated incremental serving, audit compute, evidence and monitor-read cost is
below $0.50/month at up to 15,000 total canary scans and 2,160 scheduled monitor
runs/month. The one-time static publication and
checksum verification are estimated below $0.05. No service, recurring scan,
browser lane or model call is added.

## Cross-page Reject canary

The versioned `.well-known/certscore-canary/cross-page-reject-v1/` fixture has two
audited pages and a shared Reject page. Each journey starts in a fresh browser
context, visits the audited page before any choice, clicks Reject once on
`reject.html`, and returns to a fresh document at the original audited URL.

| Journey | Initial audited visit | Return after Reject |
| --- | --- | --- |
| Dirty → Reject → Dirty | One simulated analytics response, fixture storage present | One simulated analytics response, fixture storage present |
| Clean → Reject → Clean | One simulated analytics response, fixture storage present | Zero simulated analytics responses, fixture storage absent |

The signal is a static same-origin response. The pages send no visitor
identifier and use no third-party analytics. Both returning pages should read
Reject and hide the prompt. A late request from the Reject document must stay
out of the audited page’s activity.

The pilot observes each audited-page visit for five seconds after readback.
It allows up to three seconds to confirm Reject, then observes page B for two
seconds. Each navigation has up to four seconds, within the 28-second overall
journey budget. Saved receipts retain the windows they actually used.

Receipts can record the stage and reason for an early stop, the disposition
of a dispatched Reject, and verified evidence from a partial return. The
report also shows temporary prompt and decision transitions, including when
A receives the Reject cookie and reads back Accept or an undecided state.

The loopback tests exercise separately scoped cross-origin requests, iframes,
worker contexts, IndexedDB, Cache Storage, and storage removals. Worker
requests without document proof remain unattributed. Service workers are
blocked. The published canary uses the same exact-route and resource guards.

Run the same assets on loopback and generate the report preview data from the
repository root:

```sh
CERTSCORE_CROSS_PAGE_REJECT_PILOT_RECEIPT=artifacts/cross-page-reject-localhost/return-to-a-receipt.json \
CERTSCORE_CROSS_PAGE_REJECT_EXCEPTION_RECEIPT=artifacts/cross-page-reject-localhost/exception-receipts.json \
TSX_TSCONFIG_PATH=tsconfig.base.json \
node --import tsx --test apps/v2-dag-lambda/src/cross-page-reject-pilot.test.ts
```

The development web app renders that receipt at
`http://localhost:3000/dev-fixtures/cross-page-reject`. To replay a combined
live receipt saved as `ergoveritas-live-receipt.json` in the same artifact
directory, use `?source=live`.
Use `?source=exceptions` for the selected exception and extended-coverage cases.

The [scoped static publisher](../../../scripts/deploy-ergoveritas-canary-bundle.sh)
accepts `--cross-page-reject-only` for a dry run. Its apply mode creates only the
five versioned canary objects and verifies their public content hashes.

For an approved live calibration run, follow the
[contact and approval policy](../../../docs/certscore-v2/scan-quality-calibration-program.md).
Run the [one-journey command](../../../scripts/run-ergoveritas-cross-page-reject-canary.ts)
once with `dirty` and once with `clean`, serially, with the canary gate enabled
for each local process. It requires the canonical two-target selection saved as
`ergoveritas-selection.json` in the artifact directory. The command writes a
unique synthetic receipt. The pilot is dispatched directly, and its evidence
is score-neutral.

An ErgoVeritas homepage site scan with a page limit of three selects the
homepage, A Dirty and A Clean. Supporting visits such as the page used to
Reject and the linked privacy notice are evidence for those audited pages.
Robots rules still apply.

To seed the same three-page scope on loopback, start the Klaro fixture with
`--three-page-audit --cmp-details --evidence-fixtures --individual-selection --dirty-live`.
The homepage serves the CMP, privacy notice and starter security headers.
A Dirty and A Clean serve contrasting tracking and dummy contact forms.
Use the separate trusted HTTPS fixture for browser HSTS, certificate and TLS
checks.
The native three-page HTTPS report runner replays synthetic analytics,
advertising, and session replay requests at their vendor URLs. The scanner's
browser guard returns local responses for the exact fixture requests. The
fixture still uses local markers for consent-control evidence. Set
`CERTSCORE_LOCAL_KLARO_VENDOR_REPLAY=0` for both processes to run without
vendor replay.

For a local simulated scan of the live read-only audit bundle, set
`CERTSCORE_LOCAL_LIVE_VENDOR_REPLAY_SCAN_ID` to the same scan UUID as
`CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID`. The passive and GPC visits
pin the production HTML and add exact collector paths to the local copy's
connection policy. Chromium supplies synthetic responses. A normal live
scan captures production behavior with its original connection policy.

Set `CERTSCORE_LOCAL_LIVE_AUDIT_REJECT=1` in that local simulator to include
the existing cross-page Reject check for the three exact audit URLs. The
check verifies the link to the second page, Reject there, and the return
to the audited page. Treat a missing journey receipt as a failed canary
verification.
