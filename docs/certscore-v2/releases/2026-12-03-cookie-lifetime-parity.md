# Cookie lifetime report parity

The retained replay used remote `main` at `a07613e6a4fd10ce17789295b2656e1ca22460f6`. Verification covered implementation tree `9e5f358215b447b66b2ce5eaf1bed9d0aa6169f1` before adding this receipt. The replay used existing captures and the normal verified report materialization path. It added no public visits, capture lanes, browser waits, production writes or deployments.

## Visit Finland

Scan `b22411fc-c616-49e4-bccd-bd8ae5b1b071`, cookie event `cookie_1330`, `nmstat` on `visitfinland.com`, path `/`. The existing CMP inventory match is preserved.

| Value | Retained source |
| --- | --- |
| CMP declared 1,000 days | `CanonicalEvidenceBundle.json#cmpBasicEvidence.loadedInventory.records.14` |
| 399.99998642571825 days remaining at the before-choice browser inspection | `CanonicalEvidenceBundle.json#cookieEvents.0` and `#cookieSnapshots.0.cookies.0`. The matched browser expiry minus the inspection timestamp is 34,559,998.827182055 seconds. |
| 399.99992981 days remaining at the after-Accept browser inspection | `CanonicalEvidenceBundle.json#postAcceptEvidence.storage.postAction.10` in the retained CMP audit |
| Configured lifetime at setting | The matched retained event has browser snapshot evidence. There is no linked setter duration for this cookie in the evidence used. |
| 365-day review threshold | `COOKIE_RETENTION_THRESHOLDS.mainReviewDays` in [cookie-retention-review.ts](../../../apps/web/lib/scans/cookie-retention-review.ts). The canonical evaluation used the before-choice remaining duration and the inclusive main threshold. |

The CMP view labels the visible values “CMP-stated duration: 1000 days” and “399.99992981 days (browser inspected after Accept click).” The finding reads:

> nmstat on visitfinland.com exceeded CertScore.ai’s 365-day cookie-retention review threshold. Time remaining at browser inspection was 399.99998642571825 days.

## Il Tirreno

Scan `213873b8-2e01-46d7-932e-f429a5068254`, cookie event `cookie_858`, `i` on `openx.net`, path `/`. `CanonicalEvidenceBundle.json#cookieEvents.8` links to response `resp_855` at `#networkResponseEvents.42`. The retained `Set-Cookie` `Max-Age` is 31,536,000 seconds, exactly 365 days. That configured lifetime met CertScore.ai’s inclusive `mainReviewDays` threshold and triggered the canonical finding. The executive summary reads:

> i on openx.net met CertScore.ai’s 365-day cookie-retention review threshold. Configured lifetime in Set-Cookie (Max-Age) was 365 days.

The thresholds belong to CertScore.ai. No customer-specific limit was applied. Tests covered one second below, exactly at, and one second above the applicable 180-, 365- and 730-day cutoffs. Additional retained replays confirmed Abercrombie’s exact 730-day `Max-Age`, Equinet’s exact 365 days from response observation to `Expires`, NovaBeyond’s `Expires` one second below 365 days alongside a separate qualifying browser observation, and a December full-site retained capture. All six replays preserved the canonical cookie match and scores.

## Customer surfaces

| Output | Verified |
| --- | --- |
| Web report | Rendered retained reports show the CMP versus browser distinction and the exact Il Tirreno finding. |
| Report-evidence API | Actual GET handler exercised locally for both named reports’ full packages and CMP sections. Both duration bases, the evidence refs and the threshold agree with the web model. |
| SDK | Reconstructed evidence matches the API through the source SDK. |
| Full MCP | In-memory tool transport returns the same evidence and qualification. |
| Light MCP | In-memory tool transport returns the same evidence and qualification. |
| JSON | Download and reconstruction match the API evidence. |
| PDF | Visit Finland’s declaration and after-Accept values appear on page 6. The finding appears on page 1, as does Il Tirreno’s exact summary. |
| Word | The DOCX XML and rendered pages agree. Visit Finland’s declaration and after-Accept values appear on page 6 and both reports’ exact summaries appear on page 1. |

The structured replay completed 215 local GETs across seven fixture/section cases. Customer HTML, report-evidence pages, SDK results, MCP responses, JSON, visible document text, and document metadata, links and Word XML had zero workbook criterion ID matches. PDF and Word each show one Visit Finland retention card in the executive summary. The focused suite passed 347 tests, the stale-evidence regression passed, 42 consumer tests passed, and Web and SDK typechecks passed.

## Finding identity and saved reports

The canonical ID `cookie_retention_lifetime_review_signal` and display ID `long_lived_cookie_retention_review` remain stable. Verified new captures can now populate the existing canonical finding through the normal producer. On a new materialization, its appearance can change `inputFindingIds` and therefore the assessment fingerprint. Score results and cookie matching are preserved. Canonical deduplication continues to use the canonical ID, executive deduplication uses the display ID, and document output joins those two existing IDs so a selected item is counted once. Cross-scan consumers can still correlate the same finding ID. The compatibility regression reads a saved legacy report with its original IDs and retained-duration semantics, reprojects a current packet with its own basis, and verifies saved content is unchanged and mixed inputs deduplicate. The SDK’s typed detail is optional for saved payloads.
