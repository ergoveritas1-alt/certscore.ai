import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
export const MASTER_SOURCE_REVIEW={
  "version": "certscore.audit-master-source-review.v1",
  "scope": "Owner-authorized production release review. Source changes reconciled with live ancestry; immutable historical receipts retain their original hashes.",
  "sources": [
    {
      "file": "apps/web/app/(marketing)/scan/[scanId]/page.tsx",
      "sha256": "29b1021e021ffd256b4490d6ea2aa44706c9715a14d200ffb6cfcb982741ad64",
      "bytes": 11547,
      "review": "Verified the already-deployed no-go browser guidance follows the scan status projection."
    },
    {
      "file": "apps/web/app/app/scans/[scanId]/page.tsx",
      "sha256": "42ef680f3c13fb76f80f344c5dc4ac5f9f742845c8c618c2c77dde2ab3d7cc49",
      "bytes": 10471,
      "review": "Load only verified scoped cross-page Reject evidence and bind the selected crawl page and timeline inventory to the retained report."
    },
    {
      "file": "apps/web/components/scans/accessibility-evidence.tsx",
      "sha256": "36e7e2ffb6b2437932f5b3f79a3e2dbd27757e2db1054001cfe6eee35028a176",
      "bytes": 8436,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: 991beeec3 Clarify when an accessibility audit needs manual review."
    },
    {
      "file": "apps/web/components/scans/cmp-details.tsx",
      "sha256": "bdf919910447e14641ff7dd1a299464009ea4017495225506c0062a8f0d8a8b8",
      "bytes": 24925,
      "review": "Preserve deployed CMP review layout and suppress empty controls where the selected crawl page has no CMP evidence."
    },
    {
      "file": "apps/web/components/scans/cms-security-evidence.tsx",
      "sha256": "753d64f30345e6184e3bdecdb87f7f5108687717f60759117ec9e3956df2dd9f",
      "bytes": 10695,
      "review": "Three-way reconciliation preserves integrated report/form fixes and adds owner-requested canonical output parity. Static source reviewed for generation binding and public evidence safety."
    },
    {
      "file": "apps/web/components/scans/evidence-columns.tsx",
      "sha256": "b0cac577f14e3593380515d56868f93fc764e72fb319bfa23eba63a2bd15d8cb",
      "bytes": 1242,
      "review": "Existing report/export capability review; bytes reverified unchanged."
    },
    {
      "file": "apps/web/components/scans/regulatory-review-focus.tsx",
      "sha256": "67370a8268fc50e3890551ed4f32b179b6055b8b06c7bcd7471f686488b3dc7b",
      "bytes": 36937,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: af668fb43 Integrate California report and retained consent evidence updates."
    },
    {
      "file": "apps/web/components/scans/report-lab/shadow-scan-report.tsx",
      "sha256": "96095f8619b602745363f6a4cc6eb0cda5e6028bd8bc4518e5a9cb0877694d43",
      "bytes": 123564,
      "review": "Render captured journeys, grouped evidence and scoped findings on the appropriate page or full-site overview."
    },
    {
      "file": "apps/web/components/scans/site-integrity-evidence.tsx",
      "sha256": "f8a279a51d197a8e3d5e61715989de0e8229ee4ab32a8d52d98977b215a47067",
      "bytes": 14919,
      "review": "Existing report/export capability review; bytes reverified unchanged."
    },
    {
      "file": "apps/web/components/scans/sitewide-evidence-card.tsx",
      "sha256": "9697fcdb688a3ce5d6e031ce6a36c99ba631b9477c5412e8bac180d78079b48c",
      "bytes": 4174,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: 3ec0b99a9 Release report evidence and GPC capture improvements."
    },
    {
      "file": "apps/web/lib/scans/accessibility-report.ts",
      "sha256": "2ee6cc823f91b2e8b26344f83f13597343305880c37ea511f56a8003f92e6d5f",
      "bytes": 5078,
      "review": "Existing report/export capability review; bytes reverified unchanged."
    },
    {
      "file": "apps/web/lib/scans/california-privacy-evidence.ts",
      "sha256": "dca36f6b2f39ff6d8099c9197569baf1d40e00fe5988cd2242211dd6dd79f460",
      "bytes": 3228,
      "review": "Existing report/export capability review; bytes reverified unchanged."
    },
    {
      "file": "apps/web/lib/scans/cmp-audit-projection.ts",
      "sha256": "b886a28c7487268faf42c78846cc477561167873fc4fee0c9f6438bf062e647f",
      "bytes": 34396,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: ede85bb67 Preserve verified first-layer options labels."
    },
    {
      "file": "apps/web/lib/scans/detailed-evidence-presentation.ts",
      "sha256": "4132a410eba006afa6f4fcb51458316b0713c19e2878c377e3ebfb4517d71f68",
      "bytes": 7836,
      "review": "Three-way reconciliation preserves integrated report/form fixes and adds owner-requested canonical output parity. Static source reviewed for generation binding and public evidence safety."
    },
    {
      "file": "apps/web/lib/scans/gpc-customer-policy.ts",
      "sha256": "ec3649cc132894ba4c440e1b296b1ee1820549621b1a6fd87c4fc72eca0ab266",
      "bytes": 2372,
      "review": "Existing report/export capability review; bytes reverified unchanged."
    },
    {
      "file": "apps/web/lib/scans/report-framework-scope.ts",
      "sha256": "b64f05e0f4f12f2d7a3de294939516a8fc45308cc32230574122b11e8f739db1",
      "bytes": 4048,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: 13ba641c0 Publish verified privacy notice evidence in customer reports."
    },
    {
      "file": "apps/web/lib/pulse/projection.ts",
      "sha256": "c0093720788026932b8eb3b19685f9e7865fb1d8ae4ea1f56ff1843df300277b",
      "bytes": 120997,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: fbf6b9f25 Release California report checks and round scan duration."
    },
    {
      "file": "packages/certscore-sdk/src/client.ts",
      "sha256": "0fb2f25cb11c3856e9aa9b43f76b97de29a1c341a4edd3a1fd24bb5074ffafda",
      "bytes": 36964,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: 59ebb3cca Deliver canonical report documents and guard staged site-scan promotion."
    },
    {
      "file": "packages/certscore-sdk/src/client.test.ts",
      "sha256": "245709779d6e74186ef80aa65be861ebd766a0ba7bd6e301c7e97c58dbf4095f",
      "bytes": 36983,
      "review": "Existing report/export capability review; bytes reverified unchanged."
    },
    {
      "file": "apps/web/app/api/v2/scans/[scanId]/report-evidence/route.ts",
      "sha256": "b8270b7c7132714c91253733ce88611dba09d8d2ad126c476fe1bf201e67d954",
      "bytes": 14152,
      "review": "Include bound full-site journey evidence and preserve the source-bound report and export contract."
    },
    {
      "file": "apps/web/lib/api-v2/report-display-export.ts",
      "sha256": "039e0c9143ed3207ab6b0bf7b73a2ed7f92ac6e17fdf8e749ca068a52abd0de2",
      "bytes": 7342,
      "review": "Render full-site journey results from the typed export projection with separate request and cookie evidence."
    },
    {
      "file": "apps/web/lib/api-v2/report-visible-fields.ts",
      "sha256": "72dc7fe5a27eaad1b66642e77b6ab50ef16546222989bc5dae7e18893e91b697",
      "bytes": 3399,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: dbbcb27f3 Show verified full-site Reject coverage across reports."
    },
    {
      "file": "apps/web/lib/scans/detailed-evidence-report.ts",
      "sha256": "ad363ee913db6c393063097219aa5648893c5df37ccb43ece0af51dbfe63077b",
      "bytes": 14415,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: 67429776e Align retained policy and consent coverage summaries."
    },
    {
      "file": "apps/web/lib/api-v2/after-action-summary.ts",
      "sha256": "dcc1aa545c41bc5a745d4eeedbf0f76e99333c7e0e1354e024af95d7f1e39010",
      "bytes": 3705,
      "review": "Existing report/export capability review; bytes reverified unchanged."
    },
    {
      "file": "apps/web/components/scans/report-lab/shadow-report-data.ts",
      "sha256": "48216c0ae8346352fea60c61f3d02e9ba2f94e4e096af0dc9fd42753478cc94c",
      "bytes": 40557,
      "review": "Carry separate verified journey evidence alongside retained policy evidence in the report model."
    },
    {
      "file": "scripts/lib/audit-progress-contracts.ts",
      "sha256": "786a7dc70a0f0526785bc26d48d6b94a00af6f609ee9786e5794a417c5f6a5e9",
      "bytes": 28916,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: a591df3c5 Recover bounded consent frame proof and retain action stages."
    },
    {
      "file": "packages/certscore-contracts/src/site-metadata.ts",
      "sha256": "56d386f050b3a48477b518738e31c1c429c05c84e41865968acd80da5391aed7",
      "bytes": 3910,
      "review": "describeSiteTechnology: page summary, WordPress indicators, combined declarations and Unknown version differ from detection records."
    },
    {
      "file": "packages/certscore-contracts/src/technology-inventory.ts",
      "sha256": "91d6f145797597bc778bb898174e4b38e1dd2d46c3e109edc7ce7b6335288887",
      "bytes": 11616,
      "review": "technologyInventorySchema and matchTechnologySignal: supplemental identities, scope, confidence, conflict states and exact signal rules."
    },
    {
      "file": "apps/web/server/scans/cms-security-projection.ts",
      "sha256": "b82e2636ca7e7ab4269ca864734c962dcd333dd31dfb8c89cf5c14be02fba5bf",
      "bytes": 6953,
      "review": "Astra High local review: the CMS companion must match the original runtime worker digest, exact terminal capture and uninterrupted same-document pre-consent evidence. Existing CMS signals and scoring retain their prior contracts."
    },
    {
      "file": "apps/web/server/scans/technology-inventory-projection.ts",
      "sha256": "3d9b6f1aeb72b3db408cde79d73a91cd57bd1aa20cc359bf630055e7c0f7c1c2",
      "bytes": 3303,
      "review": "projectTechnologyInventory: exact main-document request/response joins for headers; no host-only attribution."
    },
    {
      "file": "packages/certscore-contracts/src/collection-surface-form.ts",
      "sha256": "c070101d7bd6437223fb82cb916bb09bf5e1185e90e30c0667494a065e48aa45",
      "bytes": 5804,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: 6d0e00aad Improve form evidence and keep workbook IDs internal."
    },
    {
      "file": "apps/web/components/scans/collection-surfaces-table.tsx",
      "sha256": "7750d9f51ca752134e36c7811423c49b98ddb28949744c83eea78b0b5bc22aa9",
      "bytes": 23649,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: 2a751bedd Show configured form destinations and their provider evidence."
    },
    {
      "file": "packages/certscore-contracts/src/consent-action-stages.ts",
      "sha256": "7c3557eb252f9b6c6427c5b9d3ca4fe6b8c423032e63dc69e668e18f3ab62cdb",
      "bytes": 8216,
      "review": "Read registered terminal evidence through the same typed action stage. Initial registration and execution remain independent."
    },
    {
      "file": "packages/certscore-contracts/src/terminal-consent-decision.ts",
      "sha256": "35731413b3ebfa73408623321cb010684f0cb212542cc93840ae59ccbd463d72",
      "bytes": 6901,
      "review": "Bind the TrustArc reload readback to ordered pre-reload, reload and terminal timestamps."
    },
    {
      "file": "packages/certscore-contracts/src/gpc-cmp-state-comparison.ts",
      "sha256": "2c9352a4fb3579d6904af1f21cfedb12e5669134ff353387974cd501d6e7f7cf",
      "bytes": 4925,
      "review": "gpcCmpStateComparisonSchema: distinct source pairs, arm/purpose states and semantic checkpoints; v1/v2 scope separation."
    },
    {
      "file": "packages/certscore-contracts/src/gpc-activity-comparison.ts",
      "sha256": "829682227cc2a035339f3f657443d5531db489c3d363edd6432d0c5ff03834a7",
      "bytes": 2849,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: 3ec0b99a9 Release report evidence and GPC capture improvements."
    },
    {
      "file": "packages/certscore-contracts/src/cmp-audit-evidence.ts",
      "sha256": "43c2fa1b914d4ed39c92d3e3d48ee0ccd675864fb4b09ae40fe484b40b413e7e",
      "bytes": 52744,
      "review": "Unchanged from deployed 98d3f96e8. Latest source commit: cc9df07ce Distinguish configured and visible consent categories."
    },
    {
      "file": "packages/certscore-contracts/src/site-integrity.ts",
      "sha256": "d69b9295c1d6db571bccdbc79f43b486000e6b72764fe0188bebe474d357072b",
      "bytes": 7288,
      "review": "Inspected-link count and retained bounded records have different scopes."
    },
    {
      "file": "packages/certscore-api-contracts/src/accessibility-audit.ts",
      "sha256": "c30a9b7129c3e2d74a5320a1dda163e734587e312585c323787d126dfb5c4c83",
      "bytes": 2262,
      "review": "apiAccessibilityAuditSummarySchema: rule/node/review counts and separate example coverage."
    },
    {
      "file": "packages/certscore-api-contracts/src/privacy-audit.ts",
      "sha256": "1d8fae2ebf1d4588ce08ceed289bd96f375ab31935918925e4157716ceffbaba",
      "bytes": 4131,
      "review": "privacyAuditEvidenceSchema: bounded source-bound controls/notices, explicit unverified negative coverage and neutral summary scope."
    },
    {
      "file": "apps/web/components/scans/report-lab/timeline-report-model.ts",
      "sha256": "92ac15c2378eadbc7a97ae42d190e2c232b9fc455af55b5ec0e84d0a851b0b05",
      "bytes": 43916,
      "review": "Project verified withdrawal and cross-page Reject evidence while preserving scope-bound existing report data."
    }
  ]
} as const;
export function verifyMasterSources(){
 for(const s of MASTER_SOURCE_REVIEW.sources){const bytes=readFileSync(new URL('../../'+s.file,import.meta.url));if(bytes.length!==s.bytes||createHash('sha256').update(bytes).digest('hex')!==s.sha256)throw Error('Unreviewed master-catalog source change: '+s.file);}
 return MASTER_SOURCE_REVIEW;
}
