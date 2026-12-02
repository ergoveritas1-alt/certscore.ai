import { localOpenRtbGpp } from "./local-openrtb-gpp";
import assert from "node:assert/strict";
import test from "node:test";
import {runInNewContext} from "node:vm";
import type {BrowserContext} from "playwright";
import {installGpcSemanticMonitor} from "./gpc-semantic-monitor";
import type { CanonicalEvidenceBundle, NetworkEvent, GpcObservationSession } from "@certscore/contracts";
import {localCmpRequestClock} from "./local-cmp-request-clock";
import {graphIdentity} from "./runtime-evidence-graph";
import {cmpAtRequest,localRequestCmpReader} from "./gpc-request-evidence";
import {readMetaPixel} from "./gpc-meta-pixel";
import {retainBeaconRequestUrl} from "./gpc-identity";

test("request time respects earlier, later, invalidated and tied CMP samples", () => {
    const state = {apiVersion:"1.1",sectionId:8,sectionVersion:1,cmpStatus:"loaded",signalStatus:"ready",
        saleNotice:1,sharingNotice:1,saleOptOut:1,sharingOptOut:2,gpc:true} as const;
    const observed = {state,observedAtMs:20,status:"observed",stateSha256:"a".repeat(64)} as const;
    const semantic = {capturedAtMs:100,usca:state,gppStatus:"observed",
        stateTransitions:[observed,{...observed,state:null,stateSha256:null,status:"not_ready",observedAtMs:60}]} as Partial<NonNullable<GpcObservationSession["semanticObservation"]>>;
    const read=(at:number)=>cmpAtRequest(semantic as NonNullable<GpcObservationSession["semanticObservation"]>,at,5);
    assert.equal(read(4).timing,"unknown");
    assert.deepEqual(read(10),{timing:"observed_later",elapsedMs:10,sale:"unknown",sharing:"unknown",gpc:"unknown"});
    assert.equal(read(20).timing,"order_unknown");
    assert.deepEqual(read(30),{timing:"prior",elapsedMs:10,sale:"opted_out",sharing:"not_opted_out",gpc:"received"});
    assert.equal(read(70).sale,"unknown");
});
test("Meta GET, duplicate fields, unsupported bodies and truncation produce bounded classifications", () => {
    const url=new URL("https://www.facebook.com/tr/?ev=Purchase&fbc=fixture-private-value&ud%5Bph%5D=fixture-private-phone");
    const read=(body:string|null|undefined, type="application/x-www-form-urlencoded")=>readMetaPixel(url,"POST",body,type)!.safe;
    assert.equal(readMetaPixel(url,"GET",null,"")?.safe.phoneField,"present");
    assert.equal(read("fbc=second").fbc,"unknown");
    assert.equal(read("ud=%7B%7D").emailField,"absent");
    assert.equal(read("ud=%7B%7D").phoneField,"unknown");
    assert.equal(read('ud='+encodeURIComponent('{"em":"a","em":"b"}')).emailField,"unknown");
    assert.equal(read(undefined).coverage,"unavailable");
    assert.equal(read("{}", "application/json").ldu,"unknown");
    assert.equal(read("x".repeat(32769)).coverage,"truncated");
    assert.equal(readMetaPixel(new URL("https://www.facebook.com.evil.test/tr/"),"GET",null,""),undefined);
    assert.equal(retainBeaconRequestUrl(url.href),"https://www.facebook.com/tr/");
    assert.ok(!JSON.stringify(read(null)).includes("fixture-private"));
});

test("native request start joins only earlier samples from the same monitored document", () => {
    const state={apiVersion:"1.1",sectionId:8,sectionVersion:1,cmpStatus:"loaded",signalStatus:"ready",
        saleNotice:1,saleOptOut:1,sharingNotice:1,sharingOptOut:2,gpc:false} as const;
    const bundle={
        startedAt:new Date(0).toISOString(),completedAt:new Date(120).toISOString(),scanId:"fixture",
        gpcImpactCapture:{expectedEnabled:false,document:{token:"doc",urlSha256:"url",committedAtMs:5},readbackDocumentToken:"doc"},
        gpcImpactSemanticObservation:{scanId:"fixture",captureBinding:{documentToken:"doc"},documentUrlSha256:"url",
            navigatorGpc:false,documentStartedAtMs:2,capturedAtMs:90,limitationKeys:[],gppStatus:"observed",
            localRequestTimeline:{complete:true,endedAtMs:80,samples:[
                {atMs:20,source:"ping",state},
                {atMs:40,source:"listener",state:null},
                {atMs:60,source:"listener",state:{...state,saleOptOut:2}},
            ]}},
    } as unknown as CanonicalEvidenceBundle;
    const read=localRequestCmpReader(bundle);
    const run=(atMs:number,token="doc",isMainFrame=true)=>read({isMainFrame,localCmpRequestStart:{
        atMs,loaderRef:graphIdentity("cmp-loader",token)}} as NetworkEvent);
    const timeline=bundle.gpcImpactSemanticObservation!.localRequestTimeline!;
    timeline.cookiebot={complete:true,samples:[{atMs:22,source:"sdk_load",state:{marketing:false,hasResponse:false}},
      {atMs:42,source:"consent_ready",state:null},{atMs:55,source:"accept",state:{marketing:true,hasResponse:true}}]};
    const cookieRead=localRequestCmpReader(bundle);
    const sample=(atMs:number,token="doc")=>cookieRead({isMainFrame:true,localCmpRequestStart:{atMs,loaderRef:graphIdentity("cmp-loader",token)}} as NetworkEvent).cookiebot;
    assert.equal(sample(15).timing,"before_first_reading");
    assert.equal(sample(15).marketing,null);
    assert.equal(sample(22).timing,"millisecond_tie");
    assert.equal(sample(25).marketing,false);
    assert.equal(sample(45).timing,"unavailable_at_sample");
    assert.equal(sample(65).marketing,true);
    assert.equal(sample(65,"wrong").timing,"outside_monitored_document");
    assert.equal(sample(85).marketing,null);
    assert.equal(run(15).cmp.timing,"observed_later");
    assert.equal(run(20).cmp.timing,"order_unknown");
    assert.equal(run(25).cmp.sale,"opted_out");
    assert.equal(run(25).cmpSampleAtMs,20);
    assert.equal(run(45).cmp.sale,"unknown");
    assert.equal(run(65).cmp.sale,"not_opted_out");
    assert.equal(run(65,"replacement").cmp.timing,"unknown");
    assert.equal(run(65,"doc",false).cmp.timing,"unknown");
    assert.equal(run(85).cmp.timing,"unknown");
    bundle.gpcImpactSemanticObservation!.localRequestTimeline!.complete=false;
    assert.equal(localRequestCmpReader(bundle)({isMainFrame:true,localCmpRequestStart:{atMs:25,loaderRef:graphIdentity("cmp-loader","doc")}} as NetworkEvent).cmp.timing,"unknown");
});

test("native clock binds either delivery order and keeps distinct redirect hops", () => {
    const clock=localCmpRequestClock(1000);
    const request=(hop:number)=>({sharedRequestId:graphIdentity("main","request","cdp",hop)} as NetworkEvent);
    const stamp={frameId:"mainframe",requestId:"cdp",loaderId:"doc",wallTime:1.125};
    const first=request(0);clock.bind(first);clock.onStart(stamp,"mainframe");
    assert.equal(first.localCmpRequestStart?.atMs,125);
    clock.onStart({...stamp,redirectResponse:{},wallTime:1.5},"mainframe");
    const next=request(1);clock.bind(next);assert.equal(next.localCmpRequestStart?.atMs,500);
    const duplicate=request(0);clock.bind(duplicate);
    assert.equal(first.localCmpRequestStart,undefined);
    assert.equal(duplicate.localCmpRequestStart,undefined);
});

test("local lifecycle pings exclude queued and duplicate replies from the request timeline", async () => {
    let init="", late:(value:unknown,success:boolean)=>void=()=>{};
    const hooks=new Map<string,()=>void>();
    let probes=0;
    const ping={gppVersion:"1.1",cmpStatus:"loaded",signalStatus:"ready",applicableSections:[8],sectionList:[8],
        parsedSections:{usca:[{Version:1,SaleOptOutNotice:1,SharingOptOutNotice:1,SaleOptOut:1,SharingOptOut:2}]}};
    const window={top:null as unknown,addEventListener:()=>{},removeEventListener:()=>{},__gpp:(command:string,callback:typeof late)=>{
        if (command!=="ping") return;
        probes++;
        if (probes===1) {late=callback;return;}
        callback(ping,true);
        if (probes===2) callback(ping,true);
    }};
    window.top=window;
    await installGpcSemanticMonitor({addInitScript:({content}:{content:string})=>{init=content;}} as BrowserContext,"fixture",true);
    runInNewContext(init,{window,document:{addEventListener:(key:string,fn:()=>void)=>hooks.set(key,fn),removeEventListener:()=>{}},
        MutationObserver:class {observe(){} disconnect(){}}});
    late(ping,true);
    hooks.get("load")!(); hooks.get("DOMContentLoaded")!();
    const result=(window as unknown as {fixture:{finish:()=>{localTimeline:{samples:{state:{saleOptOut:number}|null}[]};history:unknown[]}}}).fixture.finish();
    assert.deepEqual(Array.from(result.localTimeline.samples,s=>s.state?.saleOptOut ?? null),[null,null,1]);
    assert.equal(result.history.length,0);
    assert.equal(probes,3);
});

test("publisher context requires a live chain and exact request and loader binding", () => {
    const clock=localCmpRequestClock(1000);
    const url="https://www.facebook.com/tr/", request={method:"GET",url};
    const root={id:"root",loaderId:"doc"}, child={id:"child",parentId:"root",loaderId:"frame-doc"};
    clock.navigate(root);clock.navigate(child);
    const start=(id:string,loaderId=child.loaderId)=>clock.onStart({requestId:id,frameId:"child",loaderId,wallTime:1.125,request},"root");
    const event=(id:string, address=url)=>{
        const row={method:"GET",isMainFrame:false} as NetworkEvent;
        clock.bindChild(row,id,address);
        return row;
    };
    const row=event("one");start("one");
    assert.deepEqual(row.localPublisherClock,{atMs:125,loaderRef:graphIdentity("cmp-loader","doc")});
    assert.equal(row.localCmpRequestStart,undefined);
    start("wrong-url");assert.equal(event("wrong-url",url+"another").localPublisherClock,undefined);
    start("wrong-loader","replacement");assert.equal(event("wrong-loader").localPublisherClock,undefined);
    clock.navigate({...root,loaderId:"next"});
    start("orphan");assert.equal(event("orphan").localPublisherClock,undefined);
});
test("bid body reader keeps typed sections, reports conflicts and rejects ambiguous envelopes", () => {
    const url=new URL("https://fastlane.rubiconproject.com/a/api/prebid-exchange.json");
    const raw="DBABBg~BVWSSSVY.YA";
    const body=JSON.stringify({regs:{gpp:raw,gpp_sid:[8]}});
    const fact=localOpenRtbGpp(url,body);
    assert.equal(fact?.decoded?.status,"decoded");
    assert.ok(!JSON.stringify(fact).includes(raw));
    assert.equal(localOpenRtbGpp(url,'{"regs":{},"regs":{}}')?.coverage,"unsupported");
    assert.equal(localOpenRtbGpp(url,"x".repeat(32769))?.coverage,"limited");
    assert.equal(localOpenRtbGpp(url,null)?.coverage,"body_unavailable");
    assert.equal(localOpenRtbGpp(new URL(url+"?gpp=x"),body)?.coverage,"query_body_disagreement");
    assert.equal(localOpenRtbGpp(new URL("https://example.org/openrtb/pbjs"),body),undefined);
});
