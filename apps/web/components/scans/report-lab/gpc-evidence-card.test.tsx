import assert from "node:assert/strict";
import test from "node:test";
import {renderToStaticMarkup} from "react-dom/server";
import {GpcEvidenceIndexCard} from "./shadow-scan-report";
import { GpcInventoryProvider } from "../consent-tracking-summary";
import { GpcRequestBars } from "../gpc-report-observations";
import type {GpcResponseReportProjection} from "./shadow-report-data";

const projection = {
  assessment:{contractVersion:"certscore.gpc-response-assessment.v3",status:"indeterminate",
    observation:{status:"limited",sourceSha256:"a".repeat(64),sessionSha256:"b".repeat(64),documentUrlSha256:"c".repeat(64),
      delivery:{httpHeaderRetained:true,mainNavigatorReadbackRetained:true},acknowledgment:{observed:false},
      registration:{sale:"unknown",sharing:"unknown"},requests:{count:20,complete:false,classifiedCount:13,collectionCount:5,advertisingCollectionCount:1}},
    comparison:{deltas:{cookies:{shared:[],gpcOnly:[],gpcCount:0},trackers:{shared:[],gpcOnly:[],gpcCount:0}},enabledProof:{secGpcHeaderValue:"1",navigatorGlobalPrivacyControl:true,requestsWithSecGpc:20}}},
  californiaDeductionPoints:15,
  observedFacts:[{label:"GPC signal",value:"Observed on the page request and in the browser"}],
  headline:"Observation limited",comparisonHeadline:"Comparison incomplete",coverageSummary:"The paired comparison did not meet the required evidence coverage.",evidenceRefs:[],summary:"Retained positive observation",
} as unknown as GpcResponseReportProjection;

test("GPC detail exposes verified facts without score deduction wording",()=>{
  const before=structuredClone(projection);
  const html=renderToStaticMarkup(<GpcEvidenceIndexCard projection={projection} california requestDetails={[{
    kind: "gpc_signal", phase: "gpc_visit", evidenceRef: "signal", title: "GPC delivered", summary: "Duplicate delivery facts",
  }]} />);
  assert.doesNotMatch(html,/Signal verified/);
  assert.doesNotMatch(html,/deduct|15.point|penalt/i);
  assert.match(html,/13 classified tracking requests, including 5 collection requests/);
  assert.match(html,/Verified advertising collection: 1 request/);
  assert.match(html,/Browser<\/span><strong[^>]*>GPC on/);
  assert.match(html,/Request<\/span><strong[^>]*>Sec-GPC: 1/);
  assert.doesNotMatch(html,/GPC delivered|Duplicate delivery facts/);
  assert.doesNotMatch(html,/Capture was limited|Not assessed|Recorded opt-outs|Visible GPC acknowledgment|Request-level observations/);
  assert.doesNotMatch(html,/paired scan could not determine|Comparison with GPC disabled|Comparison incomplete|indeterminate/);
  assert.deepEqual(projection,before);
  const eu=renderToStaticMarkup(<GpcEvidenceIndexCard projection={projection} />);
  assert.doesNotMatch(eu,/15-point California risk deduction|15-point CA deduction/);
  assert.equal(eu,"","California GPC evidence cannot leak through a direct EU card render");
});

test("the California GPC card separates visible acknowledgment from qualifying collection", async () => {
  const { collectionPairFixture, collectionFixtureSource } = await import("../../../../../packages/certscore-scan-core/src/test-fixtures/gpc-collection-pair.cases");
  const { buildGpcResponseAssessment } = await import("../../../../../packages/certscore-scan-core/src/gpc-response-assessment");
  const { buildGpcProductionAssessment } = await import("../../../../../packages/certscore-scan-core/src/gpc-production-observation");
  const { buildGpcActivityComparison } = await import("../../../../../packages/certscore-scan-core/src/gpc-activity-comparison");
  const { buildGpcResponseReportProjection } = await import("./gpc-report-projection");
  const pair = collectionPairFixture();
  const baseline = collectionFixtureSource(pair.baseline), gpc = collectionFixtureSource(pair.gpc);
  const scanId = pair.gpc.scanId;
  const comparison = buildGpcResponseAssessment({ ...pair, baselineArtifact: baseline.pointer, gpcArtifact: gpc.pointer });
  const assessment = buildGpcProductionAssessment({ scanId, comparison, source: gpc });
  const activityComparison = buildGpcActivityComparison({ scanId, baseline, gpc, observation: assessment.observation });
  assert.ok(activityComparison?.collectionComparison);
  const findings = [{ unifiedFindingId: "gpc_response", summary: "Retained GPC observation.",
    presentationDecision: { status: "surface" }, details: { family: "privacy_signal", kind: "gpc_response", assessment, activityComparison } }] as const;
  const result = buildGpcResponseReportProjection(findings as never);
  assert.ok(result);
  const html = renderToStaticMarkup(<GpcEvidenceIndexCard projection={result} california />);
  assert.doesNotMatch(html.replace(/<pre\b[\s\S]*?<\/pre>/g, ""), /Visible GPC acknowledgment/);
  assert.match(html, /Qualifying advertising collection/);
  assert.match(html, /Observed with GPC · 1 without GPC, 1 with GPC in the matched/);
  const limited = structuredClone(activityComparison);
  limited.collectionComparison!.gpc.rowsTruncated = true;
  const limitedResult = buildGpcResponseReportProjection(findings as never, { scanId, activityComparison: limited });
  assert.ok(limitedResult);
  const limitedHtml = renderToStaticMarkup(<GpcEvidenceIndexCard projection={limitedResult} california />);
  assert.doesNotMatch(limitedHtml, /Qualifying advertising collection<\/dt>|Not assessed from this capture/);
  assert.doesNotMatch(limitedHtml, /1 without GPC, 1 with GPC in the matched/);

  const requestComparisonOnly = structuredClone(activityComparison);
  delete requestComparisonOnly.collectionComparison;
  requestComparisonOnly.activity.advertisingMarketing = { baselineRequests: 1, gpcRequests: 0, baselineServices: 1, gpcServices: 0 };
  const requestResult = buildGpcResponseReportProjection(findings as never, { scanId, activityComparison: requestComparisonOnly });
  assert.ok(requestResult);
  const requestHtml = renderToStaticMarkup(<GpcEvidenceIndexCard projection={requestResult} california />);
  assert.doesNotMatch(requestHtml, /Qualifying advertising collection<\/dt>|Matched collection proof unavailable/);
  assert.doesNotMatch(requestHtml, /None observed with GPC/);
});

test("GPC detail groups qualifying recipients and shows retained request timing without deduction copy",()=>{
  const timed=structuredClone(projection);
  if(timed.assessment.contractVersion !== "certscore.gpc-response-assessment.v3")throw Error('v3 required');
  timed.assessment.observation.requests.advertisingCollectionRecipients={contractVersion:'canonical_collection_recipients.v1',resolverVersion:'fixture',rows:[
    {entityId:'ent_5262e317b747',label:'Adobe Inc.',evidenceId:'request-a',observedAtMs:1655},
    {entityId:'ent_5262e317b747',label:'Adobe Inc.',evidenceId:'request-b',observedAtMs:3200},
  ]};
  timed.assessment.comparison.deltas.cookies.gpcCount = 1;
  const html=renderToStaticMarkup(<GpcEvidenceIndexCard projection={timed} california />);
  assert.match(html,/\/vendor-logos\/adobe\.png/);assert.match(html,/Adobe Inc\./);assert.match(html,/2 advertising collection requests/);
  assert.match(html,/1\.655–3\.2 s/);assert.match(html,/after GPC visit start/);
  assert.match(html,/Adobe Inc\..*1 cookie identity<\/summary>.*<summary[^>]*>Request sample<\/summary>/);
  assert.equal((html.match(/Adobe Inc\./g)??[]).length,1);
  assert.doesNotMatch(html,/deduct|penalt|15.point/i);
  delete timed.assessment.observation.requests.advertisingCollectionRecipients.rows[0]!.observedAtMs;
  delete timed.assessment.observation.requests.advertisingCollectionRecipients.rows[1]!.observedAtMs;
  const legacy=renderToStaticMarkup(<GpcEvidenceIndexCard projection={timed} california />);
  assert.match(legacy,/Adobe Inc\./);assert.doesNotMatch(legacy,/after GPC visit start/);
});

test("GPC cards show recipient evidence without explaining applied or withheld deductions",()=>{
 for(const points of [0,15,25,47] as const){
  const candidate=structuredClone(projection);
  candidate.californiaDeductionPoints=points;
  if(candidate.assessment.contractVersion!=="certscore.gpc-response-assessment.v3")throw Error("v3 required");
  candidate.assessment.observation.requests.advertisingCollectionRecipients={contractVersion:"canonical_collection_recipients.v1",resolverVersion:"fixture",rows:[
   {entityId:"linkedin-fixture",label:"LinkedIn Corporation",evidenceId:"request-a",observedAtMs:1500},
  ]};
  const html=renderToStaticMarkup(<GpcEvidenceIndexCard projection={candidate} california />);
  assert.match(html,/LinkedIn Corporation/);
  assert.doesNotMatch(html,/deduct|scoring|score (?:effect|impact)|point (?:penalty|breakdown)|\d+.point/i);
 }
});

test("verified five-second activity remains visible when the independent quiet-page response is indeterminate",()=>{
 const measured=structuredClone(projection);
 measured.activityComparison={contractVersion:'certscore.gpc-activity-comparison.v1',evidencePolicy:'page_http_signal.v2',scanId:'fixture',status:'measured',scope:'matched_post_commit_request_window',durationMs:5000,
   sourceHashes:{baseline:'a'.repeat(64),gpc:'b'.repeat(64)},activity:{advertisingMarketing:{baselineRequests:24,gpcRequests:18,baselineServices:13,gpcServices:10},analyticsReplay:{baselineRequests:1,gpcRequests:1,baselineServices:1,gpcServices:1}},scoreEffect:'none',causedByGpc:'not_established'};
 measured.observedFacts.push({label:'5-second matched comparison',value:'Over the same 5-second interval after page commit, advertising/marketing requests: 24 without GPC and 18 with GPC; analytics/replay requests: 1 without GPC and 1 with GPC.'});
 const html=renderToStaticMarkup(<GpcEvidenceIndexCard projection={measured} california />);
 assert.match(html, /Baseline<\/p>.*>24<\/dd>.*GPC enabled<\/p>.*>18<\/dd>/);
 assert.doesNotMatch(html,/Comparison incomplete|GPC is honored|deduct|penalt/i);
 assert.equal(measured.assessment.status,'indeterminate');
});

test("GPC request comparison sits directly in the GPC details before nested comparison evidence",()=>{
 const measured=structuredClone(projection);
 measured.activityComparison={contractVersion:'certscore.gpc-activity-comparison.v1',scanId:'fixture',status:'measured',scope:'matched_post_commit_request_window',durationMs:1000,
   sourceHashes:{baseline:'a'.repeat(64),gpc:'b'.repeat(64)},activity:{advertisingMarketing:{baselineRequests:1,gpcRequests:1,baselineServices:1,gpcServices:1},analyticsReplay:{baselineRequests:5,gpcRequests:5,baselineServices:1,gpcServices:1}},scoreEffect:'none',causedByGpc:'not_established'};
 measured.assessment.status='no_observable_response';
 measured.assessment.comparison.comparable=true;
 const before=structuredClone(measured);
 const html=renderToStaticMarkup(<GpcEvidenceIndexCard projection={measured} california />);
 const chartLabel = 'aria-label="Request counts by category"';
 assert.equal(html.split(chartLabel).length - 1, 1);
 assert.match(html, /Classified requests in the first 1 s after document commit on each visit/);
 assert.match(html, /<\/figure>.*aria-label="GPC visit evidence"/);
 assert.doesNotMatch(html, /Across the GPC visit|Baseline and GPC visits|Requests in matched windows<\/th>/);
 assert.match(html,/Advertising &amp; marketing/);
 assert.match(html,/Analytics &amp; session replay/);
 assert.deepEqual(measured,before);
});

test("GPC vendor evidence distinguishes identified activity and other retained requests without hiding either",()=>{
 const timed=structuredClone(projection);
 if(timed.assessment.contractVersion!=="certscore.gpc-response-assessment.v3")throw Error("v3");
 timed.assessment.observation.requests.advertisingCollectionRecipients={contractVersion:"canonical_collection_recipients.v1",resolverVersion:"fixture",rows:[
  {entityId:"ent_3ee0b5177739",label:"LinkedIn Corporation",evidenceId:"identified",observedAtMs:49},
  {entityId:"ent_3ee0b5177739",label:"LinkedIn Corporation",evidenceId:"other",observedAtMs:70},
 ]};
 timed.vendorFindings=[{entityId:"ent_3ee0b5177739",entity:"LinkedIn Corporation",requestCount:1,firstMs:49,evidenceIds:["identified"]}];
 const html=renderToStaticMarkup(<GpcEvidenceIndexCard projection={timed} california />);
 assert.match(html,/LinkedIn Corporation/);assert.match(html,/2 advertising collection requests/);
 assert.match(html,/1 identified advertising, audience or synchronization request with GPC enabled/);
 assert.doesNotMatch(html,/deduction|penalt|points/i);
});

test("GPC detail links a retained identifier match to its exact request and source evidence", () => {
  const result = structuredClone(projection);
  if (result.assessment.contractVersion !== "certscore.gpc-response-assessment.v3") throw Error("v3 required");
  const sourceEvidenceId = "e".repeat(32);
  result.assessment.observation.requests.requestLevelProof = {
    contractVersion: "gpc_request_level_proof.v1", scoreEffect: "none",
    rows: [{
      evidenceId: "net_20", responseEvidenceId: "resp_21", entityId: "ent_3ee0b5177739", secGpc: "1",
      observedAtMs: 49, responseAtMs: 53, httpStatus: 204, basis: "linkedin_ads_identifier",
      processing: { signals: [], headers: "complete", body: "complete" },
      sourceMatches: [{ evidenceId: sourceEvidenceId, kind: "exact", cookie: "_fbp", via: "body" }],
    }],
  };
  const html = renderToStaticMarkup(<GpcEvidenceIndexCard projection={result} california />);
  assert.match(html, /Identifier matches on GPC requests/);
  assert.match(html, /net_20<\/code> · HTTP 204 · 0\.049 s after GPC visit start/);
  assert.match(html, /_fbp matched in the body · source/);
  assert.ok(html.includes(sourceEvidenceId));
});

test("paired CMP table is neutral, independently timed, expandable and absent for EU focus",async()=>{
  const {gpcProductFixture}=await import("../../../lib/scans/test-fixtures/gpc-product");
  const {buildUnifiedFindingDisplayPackets}=await import("../../../lib/scans/unified-findings");
  const {buildGpcResponseReportProjection}=await import("./gpc-report-projection");
  const f=gpcProductFixture({contradiction:true});
  const findings=buildUnifiedFindingDisplayPackets({runtimeArtifacts:{gpcResponseAssessment:f.assessment,gpcCmpStateComparison:f.cmpStateComparison},reviewFindingCandidates:[],validationFindings:[],validationFindingLookup:new Map()});
  const result=buildGpcResponseReportProjection(findings)!;
  const html=renderToStaticMarkup(<GpcEvidenceIndexCard projection={result} california />);
  assert.match(html,/<caption[^>]*>Site-recorded opt-out settings/);
  assert.match(html,/Without GPC/);assert.match(html,/With GPC/);assert.match(html,/Sale opt-out/);assert.match(html,/Sharing opt-out/);
  assert.match(html,/Site<\/span><strong[^>]*>GPC received/);assert.match(html,/Snapshot evidence and timing/);
  assert.match(html,/each visit&#x27;s document commit/);
  assert.doesNotMatch(html,/What to check|delivery is not established/);
  assert.doesNotMatch(html,/saved-choice persistence was|unchanged|deduction|applied.*points|install GPP|compliance tick/);
  assert.equal(renderToStaticMarkup(<GpcEvidenceIndexCard projection={result} />),'');
});

test("GPC product customer projection and JSON evidence never expose producer document bindings",async()=>{
  const {gpcProductFixture}=await import("../../../lib/scans/test-fixtures/gpc-product");
  const {buildUnifiedFindingDisplayPackets}=await import("../../../lib/scans/unified-findings");
  const {buildGpcResponseReportProjection}=await import("./gpc-report-projection");
  const fixture=gpcProductFixture({contradiction:true});
  const findings=buildUnifiedFindingDisplayPackets({runtimeArtifacts:{gpcResponseAssessment:fixture.assessment,gpcCmpStateComparison:fixture.cmpStateComparison},reviewFindingCandidates:[],validationFindings:[],validationFindingLookup:new Map()});
  const before=JSON.stringify(findings);
  assert.match(before,/fixture-loader/,'internal proof must still retain its original binding');
  const projected=buildGpcResponseReportProjection(findings)!;
  const html=renderToStaticMarkup(<GpcEvidenceIndexCard projection={projected} california />);
  const {JsonEvidence}=await import("../report-finding-row");
  const legacyJson=renderToStaticMarkup(<JsonEvidence value={{assessment:fixture.assessment}} />);
  assert.doesNotMatch(legacyJson,/fixture-loader|independent-baseline-loader|prototypeCaptureBinding|documentToken/);
  for(const exposed of [JSON.stringify(projected),html])assert.doesNotMatch(exposed,/fixture-loader|independent-baseline-loader|prototypeCaptureBinding|documentToken/);
  assert.equal(JSON.stringify(findings),before,'customer redaction cannot mutate original canonical findings');
});

test("a measured zero in both GPC categories stays separate from later activity and baseline-only identities", async () => {
  const { gpcActivityComparisonFixture } = await import("../../../../../packages/certscore-contracts/src/test-fixtures/gpc-activity-comparison");
  const { buildConsentTrackingOverview } = await import("../../../lib/scans/consent-tracking-overview");
  const { SHADOW_REPORT } = await import("./shadow-report-data");
  const result = structuredClone(projection);
  result.activityComparison = gpcActivityComparisonFixture({
    durationMs: 1000,
    activity: {
      advertisingMarketing: { baselineRequests: 1, gpcRequests: 0, baselineServices: 1, gpcServices: 0 },
      analyticsReplay: { baselineRequests: 0, gpcRequests: 0, baselineServices: 0, gpcServices: 0 },
    },
  });
  const { deltas } = result.assessment.comparison;
  Object.assign(deltas.cookies, {
    gpcCount: 4, shared: ['["_fbp",".example.org","/"]'], gpcOnly: ['["unlisted_cookie","example.org","/"]', "opaque-legacy-key"],
    baselineOnly: ['["baseline_cookie","example.org","/"]'],
  });
  Object.assign(deltas.trackers, { gpcCount: 2, shared: [], gpcOnly: ["Example|Example Ads|advertising", "Meta|Meta Pixel|advertising"], baselineOnly: ["Unseen|Baseline vendor|analytics"] });
  const tile = buildConsentTrackingOverview({ scan: SHADOW_REPORT.scan, gpcResponse: result }, "ccpa_cpra").find(item => item.id === "gpc")!;
  assert.equal(tile.count, null, "cookie comparison identities alone cannot verify storage");
  assert.equal(tile.state, "unavailable");
  assert.equal(tile.breakdown, undefined);
  assert.deepEqual(tile.gpcWindow?.activity, result.activityComparison.activity);
  const html = renderToStaticMarkup(<GpcEvidenceIndexCard projection={result} california />);
  assert.ok(html.includes(renderToStaticMarkup(<GpcRequestBars comparison={tile.gpcWindow!} />)));
  assert.doesNotMatch(html, /Distinct flagged items|>NA<\/td>/);
  assert.match(html, /4 cookie identities<\/summary><p[^>]*>At least 1 classified non-essential<\/p>/);
  assert.match(html, /2 of 4 identities available for classification/);
  assert.match(html, /unlisted_cookie/);
  assert.doesNotMatch(html, /Example Ads|Meta Pixel|baseline_cookie|Baseline vendor|opaque-legacy-key/);
});

test("GPC evidence puts the branded inventory between the recipients and cookie disclosure", async () => {
  const { gpcActivityComparisonFixture } = await import("../../../../../packages/certscore-contracts/src/test-fixtures/gpc-activity-comparison");
  const { buildGpcTile } = await import("../../../lib/scans/consent-tracking-overview");
  const { SHADOW_REPORT } = await import("./shadow-report-data");
  const result = structuredClone(projection);
  result.activityComparison = gpcActivityComparisonFixture();
  if (result.assessment.contractVersion !== "certscore.gpc-response-assessment.v3") throw Error("v3 required");
  result.assessment.comparison.deltas.cookies.gpcCount = 4;
  result.assessment.observation.requests.advertisingCollectionRecipients = {
    contractVersion: "canonical_collection_recipients.v1", resolverVersion: "fixture",
    rows: [{ entityId: "ent_5262e317b747", label: "Adobe Inc.", evidenceId: "request-a" }],
  };
  const tile = { ...buildGpcTile({ scan: SHADOW_REPORT.scan, gpcResponse: result }), state: "partial" as const,
    count: 8, breakdown: { nonEssential: 0, review: 8 }, contributors: [
      { service: "Google Fonts", nonEssential: 0, review: 6 },
      { service: "cdnjs CDN", nonEssential: 0, review: 1 },
      { service: "jsDelivr CDN", nonEssential: 0, review: 1 },
    ] };
  const html = renderToStaticMarkup(<GpcInventoryProvider tile={tile}>
    <GpcEvidenceIndexCard projection={result} california />
  </GpcInventoryProvider>);
  assert.doesNotMatch(html, /Distinct flagged items/);
  assert.match(html, /<\/figure><section[^>]*aria-label="GPC visit evidence"><ul[^>]*aria-label="Advertising collection recipients".*<\/ul><details[^>]*><summary[^>]*>Flagged items by service.*<\/details><details[^>]*><summary[^>]*>4 cookie identities<\/summary>/);
  assert.match(html, /\/vendor-logos\/google\.png[^>]*><\/span><span[^>]*>Google Fonts/);
  assert.doesNotMatch(html, /google\.com\/s2\/favicons/);
});
