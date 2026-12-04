# CertScore.ai Klaro Reject confirmation release receipt

Verified on December 4, 2026 for the scanner release from [PR #242](https://github.com/ergoveritas1-alt/certscore.ai/pull/242).

| Release item | Verified value |
| --- | --- |
| Tested PR head | `c71a2b7963c1135abbfee048b6bfa9773831cf5d` |
| Merge and deployed scanner SHA | `58344e2ba01e8d2ac4dec6436a3e9b554cf33c03` |
| Deployed scanner image digest | `sha256:e2a4ef7eb7732e6c3664dcabba0899e94d2a8025c4bec00ff73bb5e840735bf4` |
| AWS scope | Primary and inventory scanner functions in `eu-central-1`, `eu-west-1`, and `us-west-1` |
| Rollback target | Previous scanner SHA `abc14094b36ce5a73d0f4522037819064961fbce` and digest `sha256:7ffcf2c292cee3e1cbd541a0933ca606ace943db2649afe8815abecbee9d49e5` in all three regions |
| Rollback outcome | No rollback was needed |

GitHub CI and all 22 release preflight groups passed. AWS readback verified the same build SHA and image digest on all six functions. At the final check, five minutes and 46 seconds after the last Lambda update, all six were active. CloudWatch recorded zero errors or throttles, the dispatch queues had zero backlog, and dead-letter counts held at their prior levels.

The deployed image passed all nine controlled Klaro cases. It confirmed fresh local-storage refusals under CertScore.ai’s key and an unrelated custom key, and standard cookie-backed confirmation also passed. Pre-existing refusals, re-encoded prior refusals, undecodable prior values, repair writes, and mixed or incomplete decisions stayed unverified. The custom-key confirmation reached the web report, report-evidence API, SDK, full and light MCP, JSON, PDF, and Word outputs.

The historical scan still records **eight completed Reject clicks and zero verified saves**. The bounded post-release check found no naturally occurring Klaro result. The release runner issued three artifact-only Web Bot Auth checks against the public verifier with customer publication disabled.
