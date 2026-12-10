import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {decodeOsanoReceipt,osanoReceiptDecision,consentDecisionEvidenceSchema,postAcceptEvidencePacketSchema,postRefusalEvidencePacketSchema,projectPostAcceptEvidenceForReport,projectPostRefusalEvidenceForReport} from '@certscore/contracts';
import {verifyOsanoReceipt,readVerifiedOsanoReceipt} from './osano-consent-receipt.js';
import {runPostAcceptObserver} from './post-accept-observer.js';
import {runPostRefusalObserver} from './post-refusal-observer.js';
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const vectors=JSON.parse(readFileSync(new URL('../fixtures/osano-receipt-vectors.json',import.meta.url),'utf8')).rows as Array<{mode:string;domain:string;ciphertext:string}>;
const source='https://cmp.osano.com/synthetic/config/osano.js';
for(const row of vectors)test(`Osano reviewed encoder vector: ${row.mode}`,()=>{
  const decoded=decodeOsanoReceipt(row.ciphertext,row.domain);
  if(['accept','reject','mixed','stale','future','empty_identity','empty_iab'].includes(row.mode)){
    assert.ok(decoded);assert.equal(osanoReceiptDecision(decoded),row.mode==='reject'?'denied':row.mode==='mixed'?'mixed':'granted');
  }else assert.equal(decoded,undefined);
  assert.equal(decodeOsanoReceipt(row.ciphertext,'foreign.test'),undefined);
  assert.equal(decodeOsanoReceipt(row.ciphertext+'A',row.domain),undefined);
});
for(const action of ['accept','reject'] as const){
  const value=vectors.find(r=>r.mode===action)!.ciphertext;
  const make=()=>({baseline:{documentUrl:'https://receipt.test/',configurationSha256:sha(source),capturedAtEpochMs:100,lastSequence:0,attempts:0},
    facts:{url:'https://receipt.test/',source,controlBound:true,localValue:value,writes:[{storageType:'cookie' as const,name:'osano_consentmanager',value,sequence:1,observedAtEpochMs:201,
      cookieAssignment:`osano_consentmanager=${value};Domain=receipt.test;Path=/;Secure`,documentUrl:'https://receipt.test/'}]},
    cookies:[{name:'osano_consentmanager',value,domain:'.receipt.test',path:'/',httpOnly:false,secure:true,session:false,sameSite:'Lax' as const,expires:-1}],actionAt:150,readAt:250});
  test(`Osano ${action}: exact fresh write yields typed proof`,()=>{
    const state=verifyOsanoReceipt(make());assert.ok(state?.osanoReceiptEvidence);
    assert.equal(state.decision,action==='accept'?'granted':'denied');
    assert.equal(JSON.stringify(state).includes(value),false);
    assert.equal(consentDecisionEvidenceSchema.safeParse({policyVersion:'semantic_consent_registration.v2',basis:'verified_state',decision:state.decision,
      observedStateSha256:state.stateHash,observedAtMs:201,timestampBasis:'instrumented_state_write',osanoReceiptEvidence:state.osanoReceiptEvidence}).success,true);
  });
  test(`Osano ${action}: a saved API event arriving during receipt capture blocks the fallback`, async () => {
    const { baseline, facts, cookies, actionAt } = make();
    const context = { cookies: async () => cookies } as unknown as Parameters<typeof readVerifiedOsanoReceipt>[0];
    const scope = {
      url: () => facts.url,
      evaluate: async () => ({ ...facts, apiEventSequence: 1 }),
    } as unknown as Parameters<typeof readVerifiedOsanoReceipt>[1];
    const reasons: string[] = [];
    const state = await readVerifiedOsanoReceipt(context, scope, baseline, actionAt, 0, reason => reasons.push(reason));
    assert.equal(state, undefined);
    assert.deepEqual(reasons, ['api_saved_event_unverified']);
  });
  const mutations:Record<string,(v:ReturnType<typeof make>)=>void>={
    no_write:v=>{v.facts.writes=[];},stale_write:v=>{v.facts.writes[0]!.observedAtEpochMs=140;},sequence_reuse:v=>{v.baseline.lastSequence=1;},
    duplicate_cookie:v=>{v.cookies.push({...v.cookies[0]!});},wrong_scope:v=>{v.facts.writes[0]!.cookieAssignment=`osano_consentmanager=${value};Domain=receipt.test;Path=/other`;},
    foreign_document:v=>{v.facts.writes[0]!.documentUrl='https://other.test/';},changed_document:v=>{v.facts.url='https://receipt.test/other';},
    conflicting_readback:v=>{v.facts.localValue='different';},changed_config:v=>{v.facts.source=source.replace('/config/','/other/');},
    deletion:v=>{v.facts.writes[0]!.cookieAssignment+= ';Max-Age=0';},http_only:v=>{v.cookies[0]!.httpOnly=true;},
    future_save:v=>{v.actionAt=210;},
    future_receipt:v=>{const value=vectors.find(r=>r.mode==='future')!.ciphertext;v.cookies[0]!.value=value;v.facts.localValue=value;v.facts.writes[0]!.value=value;v.facts.writes[0]!.cookieAssignment=`osano_consentmanager=${value};Domain=receipt.test;Path=/`;},
    stale_receipt:v=>{const value=vectors.find(r=>r.mode==='stale')!.ciphertext;v.cookies[0]!.value=value;v.facts.localValue=value;v.facts.writes[0]!.value=value;v.facts.writes[0]!.cookieAssignment=`osano_consentmanager=${value};Domain=receipt.test;Path=/`;},
    partitioned:v=>{Object.assign(v.cookies[0]!,{partitionKey:'https://other.test'});},reversal:v=>{v.facts.writes.push({...v.facts.writes[0]!,value:'reversed',sequence:2});},
  };
  for(const [name,mutate]of Object.entries(mutations))test(`Osano ${action} rejects ${name}`,()=>{const input=make();mutate(input);assert.equal(verifyOsanoReceipt(input),undefined);});
}


test('Osano plaintext receipt is accepted only for an exact host-only write with complete optional categories',()=>{
 const date=200;
 const categories={ESSENTIAL:'ACCEPT',ANALYTICS:'DENY',MARKETING:'DENY',PERSONALIZATION:'DENY',STORAGE:'DENY',OPT_OUT:'ACCEPT'};
 const value=JSON.stringify({consent:{...categories,extUsrData:'',iab:{v2:{p:{c:{},li:{}},v:{c:{},li:{}}}}},consentTimestamp:date});
 const url='https://receipt.test/eu/ireland/';
 const input={baseline:{documentUrl:url,configurationSha256:sha(source),capturedAtEpochMs:100,lastSequence:0,attempts:0},
   facts:{url,source,controlBound:true,localValue:value,writes:[{storageType:'cookie' as const,name:'osano_consentmanager',value,
     sequence:1,observedAtEpochMs:201,cookieAssignment:`osano_consentmanager=${value};Path=/;Secure`,documentUrl:url}]},
   cookies:[{name:'osano_consentmanager',value,domain:'receipt.test',path:'/',httpOnly:false,secure:true,session:false,sameSite:'Lax' as const,expires:-1}],
   actionAt:150,readAt:250};
 const proof=verifyOsanoReceipt(input);
 assert.equal(proof?.osanoReceiptEvidence?.policyVersion,'osano_host_only_json_receipt.v1');
 assert.equal(proof?.decision,'denied');
 assert.equal(JSON.stringify(proof).includes(value),false);
 const explicitDomain=structuredClone(input);
 explicitDomain.facts.writes[0]!.cookieAssignment+='; domain = receipt.test';
 assert.equal(verifyOsanoReceipt(explicitDomain),undefined);
 const domainCookie=structuredClone(input);
 domainCookie.cookies[0]!.domain='.receipt.test';
 assert.equal(verifyOsanoReceipt(domainCookie),undefined);
 assert.equal(decodeOsanoReceipt(value.replace('"ANALYTICS":"DENY",',''),'receipt.test'),undefined);
 assert.equal(decodeOsanoReceipt(value.replace('"OPT_OUT":','"OPT_OUT":"DENY","OPT_OUT":'),'receipt.test'),undefined);
 assert.equal(decodeOsanoReceipt(value.replace('"c":{}','"c":{"1":true}'),'receipt.test'),undefined);
});

// Independent test writer. Fixed vectors above were generated by the retained
// provider encoder, so decoder correctness is not asserted by self roundtrip.
function encode(text:string,domain:string){
 const input=Buffer.from(text),n=Math.max(2,Math.ceil(input.length/4)),v=new Uint32Array(n),k=new Uint32Array(4);
 for(let i=0;i<input.length;i++)v[i>>>2]|=input[i]!<<((i%4)*8);
 const key=Buffer.from(domain).subarray(0,16);for(let i=0;i<key.length;i++)k[i>>>2]|=key[i]!<<((i%4)*8);
 let sum=0,z=v[n-1]!;for(let r=0;r<6+Math.floor(52/n);r++){sum=(sum+0x9e3779b9)>>>0;const e=(sum>>>2)&3;
  for(let p=0;p<n;p++){const y=v[(p+1)%n]!;z=v[p]=(v[p]!+((((z>>>5)^(y<<2))+((y>>>3)^(z<<4)))^((sum^y)+(k[(p&3)^e]!^z))))>>>0;}}
 const out=Buffer.alloc(n*4);for(let i=0;i<n;i++)out.writeUInt32LE(v[i]!,i*4);return out.toString('base64').replace(/\+/g,'-').replace(/\//g,'_');
}
test('independent fixture writer matches reviewed encoder',()=>{
 const consent={ESSENTIAL:'ACCEPT',ANALYTICS:'ACCEPT',MARKETING:'ACCEPT',PERSONALIZATION:'ACCEPT',STORAGE:'DENY',OPT_OUT:'DENY'};
 assert.equal(encode(JSON.stringify({consent,consentTimestamp:200}),'receipt.test'),vectors.find(r=>r.mode==='accept')!.ciphertext);
});
for(const action of ['accept','reject']as const)for(const mode of ['saved','host_json','stale','mixed','conflicting_api','tcf','multiple_config']as const){
 test(`localhost duplicate Osano ${action}: ${mode}`,async()=>{
  let clicks=0;const consent={ESSENTIAL:'ACCEPT',ANALYTICS:action==='accept'?'ACCEPT':'DENY',MARKETING:action==='accept'?'ACCEPT':'DENY',PERSONALIZATION:action==='accept'?'ACCEPT':'DENY',STORAGE:'DENY',OPT_OUT:'DENY'};
  if(mode==='mixed')consent.MARKETING=action==='accept'?'DENY':'ACCEPT';
  const server=createServer((req,res)=>{
   if(req.url==='/save'){clicks++;res.setHeader('content-type','application/json');const receipt=JSON.stringify({consent:{...consent,extUsrData:'',iab:{v2:{p:{c:{},li:{}},v:{c:{},li:{}}}}},consentTimestamp:mode==='stale'?1:Date.now()});
      res.end(JSON.stringify({value:mode==='host_json'?receipt:encode(receipt,'127.0.0.1')}));return;}
   res.setHeader('content-type','text/html');res.end(`<script src="${source}"></script><script src="${mode==='multiple_config'?source.replace('/config/','/other/'):source}"></script>
    <section class="osano-cm-window"><p>We use optional cookies</p><button id="choice">${action==='accept'?'Accept all':'Reject all'}</button></section>
    <script>${mode==='tcf'?'window.__tcfapi=()=>{};':''}
    document.querySelector('button').onclick=async()=>{const {value}=await fetch('/save').then(r=>r.json());
      localStorage.setItem('osano_consentmanager',value);document.cookie='osano_consentmanager='+value+${JSON.stringify(mode==='host_json'?';Path=/':';Domain=127.0.0.1;Path=/')};
      ${mode==='conflicting_api'?`window.state={ESSENTIAL:'ACCEPT',ANALYTICS:'${action==='accept'?'DENY':'ACCEPT'}',MARKETING:'${action==='accept'?'DENY':'ACCEPT'}',PERSONALIZATION:'${action==='accept'?'DENY':'ACCEPT'}',STORAGE:'DENY',OPT_OUT:'DENY'};window.listeners.forEach(fn=>fn({...window.state}));`:''}
    };</script>`);
  });await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();assert.ok(address&&typeof address!=='string');
  const browser=await chromium.launch({headless:true}),newContext=browser.newContext.bind(browser);
  browser.newContext=async options=>{const context=await newContext(options);context.on('page',page=>{void page.route('**/*',route=>{
    const url=route.request().url();if(url.startsWith('http://127.0.0.1:'))return route.fallback();
    if(url===source||url===source.replace('/config/','/other/'))return route.fulfill({contentType:'text/javascript',body:`window.listeners=[];window.state={ESSENTIAL:'ACCEPT',ANALYTICS:'DENY',MARKETING:'DENY',PERSONALIZATION:'DENY',STORAGE:'DENY',OPT_OUT:'DENY'};window.Osano={cm:{getConsent:()=>({...window.state}),addEventListener:(name,fn)=>window.listeners.push(fn)}};`});
    return route.abort();});});return context;};
  try{
   const common={browser,scanId:`osano-receipt-${action}-${mode}`,url:`http://127.0.0.1:${address.port}/`,interactionAuthorization:{kind:'loopback',authorizationId:'loopback_local_lab'}as const,
     actionSearchTimeoutMs:1500,confirmationTimeoutMs:250,observationWindowMs:500,resultBudgetMs:5000,productionProjectable:true};
   const confirmation={kind:'cmp_api_consent_state_changed',provider:'osano'}as const;
   const packet=action==='accept'?await runPostAcceptObserver({...common,recipe:{artifactVersion:'certscore.post_accept_action_recipe.v1',recipeId:'local-osano-receipt-v3',cmpId:'Osano',controlSelector:'#choice',confirmation}}):
     await runPostRefusalObserver({...common,recipe:{artifactVersion:'certscore.post_refusal_action_recipe.v1',recipeId:'local-osano-receipt-v3',cmpId:'Osano',controlSelector:'#choice',confirmation}});
   assert.equal(clicks,1,JSON.stringify(packet.limitations));
   const registration='acceptanceRegistration'in packet?packet.acceptanceRegistration:packet.refusalRegistration;
   const proof=packet.decisionEvidence?.osanoReceiptEvidence??packet.terminalDecisionEvidence?.evidence.osanoReceiptEvidence;
   if(mode==='saved'||mode==='host_json'){
    assert.ok(proof,JSON.stringify(packet.confirmationDiagnostics));
    // An asynchronous save may confirm at the terminal read; both are explicit
    // verified decisions even if the initial registration window did not prove it.
    assert.equal(osanoReceiptDecision(proof),action==='accept'?'granted':'denied');
    const packetSha256=sha(JSON.stringify(packet));
    const projection='acceptanceRegistration'in packet?projectPostAcceptEvidenceForReport({packet,packetSha256}):projectPostRefusalEvidenceForReport({packet,packetSha256});
    assert.equal(projection.execution?.consentConfirmed,true);
    const policy=mode==='host_json'?'osano_host_only_json_receipt.v1':'osano_complete_cookie_receipt.v1';
    assert.equal(proof.policyVersion,policy);
    assert.ok(JSON.stringify(projection).includes(policy));
    assert.ok(packet.timing.totalMs<5000);
    const changed=structuredClone(packet);const p=changed.decisionEvidence?.osanoReceiptEvidence??changed.terminalDecisionEvidence?.evidence.osanoReceiptEvidence;
    p!.documentSha256='0'.repeat(64);assert.equal(('acceptanceRegistration'in changed?postAcceptEvidencePacketSchema:postRefusalEvidencePacketSchema).safeParse(changed).success,false);
   }else {assert.notEqual(registration.status,'confirmed',JSON.stringify(packet.confirmationDiagnostics));if(mode!=='mixed')assert.equal(proof,undefined);}
  }finally{await browser.close();server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
 });
}

test('Osano receipt fallback never exceeds two bounded attempts',async()=>{
 let reads=0;const context={cookies:async()=>{reads++;return [];}} as any;
 const scope={url:()=>"https://receipt.test/",evaluate:async()=>({url:"https://receipt.test/",source,controlBound:true,writes:[]})} as any;
 const baseline={documentUrl:scope.url(),configurationSha256:sha(source),capturedAtEpochMs:1,lastSequence:0,attempts:0};
 for(let n=0;n<10;n++)await readVerifiedOsanoReceipt(context,scope,baseline,2,0);
 assert.equal(reads,2);
});
