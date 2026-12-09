import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {CALIFORNIA_RUNTIME_LINK_POLICY,consentControlAssessmentSchema,deriveConsentControlAssessment} from '@certscore/contracts';
import source from './opt-out-joybuy.fixture.json';
import {californiaCoverageFixture,CA_FIXTURE_URL,CA_FIXTURE_SOURCE} from './california-review-coverage.fixture';
import {projectCaliforniaPrivacyReview} from './california-privacy-review-projection';
import {buildUnifiedFindingDisplayPackets} from '../../lib/scans/unified-findings';
import {projectCaliforniaOptOutPresence} from '../../lib/scans/california-choice-presence';
import {deriveCaliforniaRegulatoryScore} from '../../lib/scans/california-regulatory-score';
const require=createRequire(import.meta.url),serverOnly=require.resolve('server-only');
require.cache[serverOnly]={exports:{},filename:serverOnly,id:serverOnly,loaded:true} as NodeModule;

function fixture(text=source.text){
 const f=JSON.parse(JSON.stringify(californiaCoverageFixture(text)).replaceAll(CA_FIXTURE_URL,source.documentUrl).replaceAll('2026-10-17','2026-10-24')) as ReturnType<typeof californiaCoverageFixture>;
 f.bundle.normalizedUrl='https://joybuy.com/';
 f.bundle.policySurfaceInspection!.californiaReviewPolicy='california-privacy-review.v10';
 f.bundle.policySurfaceInspection!.californiaDisclosureChoicePolicy=CALIFORNIA_RUNTIME_LINK_POLICY;
 const surface=f.bundle.policySurfaceObservations[0]!;
 const artifactId='policy_surface_text_joybuy';
 Object.assign(surface,structuredClone(source.surface),{observationId:'joybuy',retrievedAt:'2026-10-24T12:00:01.000Z',textExcerpt:text,
  contentCoverage:{...source.surface.contentCoverage,sourceTextChars:text.length},
  documentTextCoverage:{status:'complete',sourceTextChars:text.length,retainedTextChars:text.length,limitationKeys:[]},
  artifactRefs:[{artifactId,path:`/tmp/${artifactId}.txt`,artifactType:'other'}]});
 f.bundle.policySurfaceObservations=[surface];
 const artifacts=new Map([[artifactId,{artifactId,fileName:artifactId+'.txt',text,sha256:createHash('sha256').update(text).digest('hex'),sizeBytes:Buffer.byteLength(text),verificationStatus:'verified' as const}]]);
 const context={artifactsById:artifacts,scanId:f.bundle.scanId,generatedAt:f.bundle.completedAt,sourceBundle:{...CA_FIXTURE_SOURCE,verificationStatus:'verified' as const,schemaVersion:'fixture'}};
 return {...f,artifacts,context};
}
function persist(review:NonNullable<ReturnType<typeof projectCaliforniaPrivacyReview>>){
 const parent=deriveConsentControlAssessment({scan:{scanId:review.scanId,finalUrl:review.documentUrl}});parent.californiaPrivacyReview=review;
 const saved=consentControlAssessmentSchema.parse(JSON.parse(JSON.stringify(parent)));
 const packets=buildUnifiedFindingDisplayPackets({reviewFindingCandidates:[],validationFindings:[],validationFindingLookup:new Map(),runtimeArtifacts:{consentControlAssessment:saved}});
 return {presence:projectCaliforniaOptOutPresence(packets,review.scanId,review.documentUrl),packets,score:deriveCaliforniaRegulatoryScore({assessment:saved.californiaPrivacyReview,checklistRows:[],unifiedFindings:packets})};
}
async function canonical(f=fixture()){
 const {buildPositiveOptOutPolicyEvidence}=await import('./local-v2-dag-report');
 const positive=buildPositiveOptOutPolicyEvidence(f.bundle,source.documentUrl,f.context);
 const review=projectCaliforniaPrivacyReview(f.bundle,CA_FIXTURE_SOURCE,source.documentUrl,undefined,positive)!;
 assert.ok(review?.contractVersion==='certscore.california-privacy-review.v10');
 return {review,positive,...persist(review)};
}
test("the former Joybuy route does not promote new cross-domain policy evidence", async () => {
 const f = fixture(), original = structuredClone(f.bundle);
 const result = await canonical(f);
 assert.equal(result.presence.state, "unknown");
 assert.equal(result.presence.signal, undefined);
 assert.equal(result.review.reviewCoverage.sourceDocuments.length, 0);
 assert.equal(result.positive.projection.documents.length, 0);
 assert.deepEqual(f.bundle, original);
});

const changes:Array<[string,(f:ReturnType<typeof fixture>)=>void]>=[
 ['wrong source page',f=>{f.bundle.policySurfaceObservations[0]!.linkSourcePageUrl='https://www.joybuy.co.uk/country-selection';}],
 ['wrong report identity',f=>{f.bundle.normalizedUrl='https://www.joybuy.com/';}],
 ['unobserved link',f=>{f.bundle.policySurfaceObservations[0]!.linkObservationState='candidate';}],
 ['guessed link',f=>{f.bundle.policySurfaceObservations[0]!.discoveryMethod='guessed_common_path';}],
 ['missing direct link',f=>{f.bundle.policySurfaceObservations[0]!.directlyLinkedFromScannedPage=false;}],
 ['nonclickable link',f=>{f.bundle.policySurfaceObservations[0]!.clickable=false;}],
 ['missing ancestry',f=>{f.bundle.policySurfaceObservations[0]!.redirectChain=[];}],
 ['extra redirect',f=>{f.bundle.policySurfaceObservations[0]!.redirectChain!.splice(1,0,'https://www.joybuy.com/other');}],
 ['changed source href',f=>{f.bundle.policySurfaceObservations[0]!.redirectChain![0]+='?site=other';}],
 ['changed locale destination',f=>{f.bundle.policySurfaceObservations[0]!.finalUrl='https://www.joybuy.fr/help/cookie-policy';}],
 ['wrong language',f=>{f.bundle.policySurfaceObservations[0]!.documentLanguage='en-us';}],
 ['translation',f=>{f.bundle.policySurfaceObservations[0]!.translationApplied=true;}],
 ['duplicate observation',f=>{f.bundle.policySurfaceObservations.push(structuredClone(f.bundle.policySurfaceObservations[0]!));}],
 ['source outside visit',f=>{f.bundle.policySurfaceObservations[0]!.retrievedAt='2026-10-25T12:00:00.000Z';}],
 ['source before grant',f=>{f.bundle.startedAt='2026-10-23T12:00:00.000Z';f.bundle.completedAt='2026-10-23T12:00:02.000Z';}],
 ['truncated body',f=>{f.bundle.policySurfaceObservations[0]!.documentTextCoverage!.status='truncated';}],
 ['changed retained bytes',f=>{f.artifacts.values().next().value!.text+=' altered';}],
 ['missing retained bytes',f=>{f.artifacts.clear();}],
 ['unverified source bundle',f=>{f.context.sourceBundle.sha256='f'.repeat(64);}],
];
for(const [name,change] of changes)test(`Joybuy rejects ${name}`,async()=>{
 const f=fixture();change(f);const r=await canonical(f);assert.notEqual(r.presence.state,'observed');assert.equal(r.presence.signal,undefined);
});
test('Joybuy generic cookies, analytics-only text and disclaimed instructions cannot supply the new rule',async()=>{
 for(const text of [source.text.replace(source.context,'3.5 Analytics cookies are used for reporting.'),source.text.replace(source.instruction,'You can manage cookies.'),source.text.replace(source.instruction,'For example: '+source.instruction)]){
  assert.equal((await canonical(fixture(text))).presence.signal,undefined);
 }
});
