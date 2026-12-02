import assert from "node:assert/strict";
import { once } from "node:events";
import { localGpcNetworkInventory } from "../../../scripts/lib/local-gpc-network-inventory";
import { createServer } from "node:http";
import { createCipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createServer as createTlsServer } from "node:https";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";
import { choiceReviewEndpoint, GPC_REQUEST_FINDINGS, gpcRequestFindingEvidence, isGpcRequestFindingId, isQualifyingSaleSharingRequest } from "@certscore/contracts";
import { buildUnifiedFindingDisplayPackets } from "../../../apps/web/lib/scans/unified-findings";
import { gpcBoundedObservationSchema as publicGpcObservationSchema } from "../../../packages/certscore-api-contracts/src/gpc-bounded-observation";
import { inspectGpcRequestQualification, resolveCanonicalVendor } from "@certscore/vendor-resolver";
import { buildGpcResponseAssessment } from "./gpc-response-assessment";
import { buildGpcProductionAssessment } from "./gpc-production-observation";
import type { CanonicalEvidenceBundle } from "@certscore/contracts";
import type { ScanDetailResponse } from "../../../apps/web/server/scans/get-scan-by-id";
import { describeGpcObservedFacts } from "../../../apps/web/lib/scans/gpc-observed-facts";
import { parseCanonicalEvidenceArtifact } from "@certscore/contracts/dist/canonical-evidence-artifact.js";
import { buildLocalV2DagLambdaLaneRun } from "../../../apps/v2-dag-lambda/src/handler";
import { buildGpcActivityComparison } from "./gpc-activity-comparison";
import { buildGpcProductionObservation } from "./gpc-production-observation";
import { runScan } from "./index";
import { LocalGpcIdentityScan } from "./local-gpc-identity-scan";
import { chromium } from "playwright";

function fixtureArtifact(bundle: CanonicalEvidenceBundle, name: string) {
    const bytes = Buffer.from(JSON.stringify(bundle));
    return {bytes, pointer:{uri:"fixture:" + name, sha256:createHash("sha256").update(bytes).digest("hex"), sizeBytes:bytes.length}};
}

async function fixtureScores(bundle: CanonicalEvidenceBundle, sha256: string) {
    const localRequire = createRequire(new URL("../../../apps/web/package.json", import.meta.url));
    (localRequire.cache as Record<string, unknown>)[localRequire.resolve("server-only")] = { exports: {}, loaded: true };
    const { buildMaterializedLocalV2Detail } = await import("../../../apps/web/server/scans/local-v2-dag-report");
    const { buildCanonicalGdprEprivacyShadowProjection } = await import("../../../apps/web/lib/pulse/projection");
    const { deriveCanonicalOverallScoreForReport } = await import("../../../apps/web/server/scans/canonical-overall-score");
    const { projectCaliforniaPrivacyReview } = await import("../../../apps/web/server/scans/california-privacy-review-projection");
    const { deriveCaliforniaRegulatoryScore } = await import("../../../apps/web/lib/scans/california-regulatory-score");
    const scan = { scan: { id: bundle.scanId, domainHostname: "127.0.0.1", status: "completed", displayStatus: "completed", createdAt: bundle.startedAt,
            startedAt: bundle.startedAt, completedAt: bundle.completedAt, scanType: "full", pagesRequested: 1, pagesScanned: 1 },
        events: [], pageEvidence: [], policyEnrichment: [], policyReviewQueue: [], preconsentViolations: [], primaryPolicyEnrichment: null,
        runtimeArtifacts: {}, signals: [], snapshot: {}, trackerVendors: [], validationFindings: [] } as unknown as ScanDetailResponse;
    const sourceBundle = { verificationStatus: "verified" as const, sha256, schemaVersion: bundle.schemaVersion, uri: "fixture:merged", sizeBytes: Buffer.byteLength(JSON.stringify(bundle)) };
    const detail = buildMaterializedLocalV2Detail(scan, bundle, { policyTextEvidenceContext: { scanId: bundle.scanId, sourceBundle,
            generatedAt: bundle.completedAt, localOutDir: null, artifactsById: new Map() } });
    const report = buildCanonicalGdprEprivacyShadowProjection(detail);
    const ca = deriveCaliforniaRegulatoryScore({ ...report, assessment: projectCaliforniaPrivacyReview(bundle, sourceBundle, bundle.normalizedUrl) });
    const eu = deriveCanonicalOverallScoreForReport({ ...report, scanRecord: detail });
    assert.equal(typeof ca.score, "number");
    assert.equal(typeof eu, "number");
    return { california: ca.score, eu, deductions: ca.deductions.map(({findingId, points}) => ({findingId, points})),
        findings: report.unifiedFindings.map(f => f.unifiedFindingId).filter(id => !isGpcRequestFindingId(id)).sort() };
}
for (const scenario of ["identity","beacons","post-fields","request-findings"] as const) test(scenario==="request-findings"
    ? "paired request findings verify chronology, contradictory GPP and cross-recipient sync with unchanged scores"
    : scenario==="post-fields"
    ? "paired vendor POST fields preserve redaction and same-traffic scores"
    : scenario==="beacons"
    ? "paired browser beacon observations preserve fixture scores and redaction"
    : "local paired visits capture Prebid, first writes and bounded identifier matches at the existing checkpoint", async (t) => {
    const withRequestFindings=scenario==="request-findings";
    const withBeacons=scenario==="beacons" || scenario==="post-fields", withVendorPosts=scenario==="post-fields";
    const id = randomBytes(24).toString("hex"), other = randomBytes(24).toString("hex");
    const [httpId, jsId, localId, sessionId, partnerId, discardedId] = Array.from({length: 6}, () => randomBytes(24).toString("hex")) as [string, string, string, string, string, string];
    const partnerSource = "fixture-eid.example";
    const vendorHost = "px.ads.linkedin.com";
    const vendorUrl = `https://${vendorHost}/collect`;
    const syncHost = "cm.g.doubleclick.net";
    const syncFrom = `https://${syncHost}/pixel?google_nid=fixture&cid=${id}`;
    const syncTo = vendorUrl + `?li_adsId=${id}&cid=${id}`;
    const conflictUrl = vendorUrl + `?li_adsId=${id}&gpp=DBABBg~BUoAAABA.YA&gpp_sid=8`;
    const googleHost = "pagead2.googlesyndication.com";
    const googleCollector = `https://${googleHost}/ccm/collect`;
    const unboundPageView = googleCollector + "?en=page_view";
    const clickId = randomBytes(16).toString("hex");
    const metaHost = "www.facebook.com";
    const metaUrl = "https://" + metaHost + "/tr/";
    const metaCookie = "fb.1.1700000000000." + randomBytes(12).toString("hex");
    const emailHash = randomBytes(32).toString("hex");
    const redditCookieValue = randomUUID().toUpperCase();
    const differentRedditCookie = randomBytes(24).toString("hex");
    const redditPostUuid = createHash("sha256").update(redditCookieValue.replace(/-/g,"").toLowerCase()).digest("hex").slice(0,24);
    const storedPostDigest = createHash("md5").update(redditPostUuid).digest("hex").toUpperCase();
    const storedBaselineCookieDigest = createHash("sha1").update(redditCookieValue).digest("base64url");
    const storedGpcCookieDigest = createHash("sha512").update(differentRedditCookie).digest("base64");
    const storedCookieVariant = createHash("sha1").update(redditCookieValue.toLowerCase()).digest("hex").slice(-24);
    const storedPostVariant = createHash("sha512").update(redditPostUuid.toUpperCase()).digest().subarray(0,12).toString("base64url");
    const encodedRedditPost = "%" + redditPostUuid.charCodeAt(0).toString(16) + redditPostUuid.slice(1);
    const encodedRedditCookie = Buffer.from(differentRedditCookie).toString("base64");
    const uetHost = "bat.bing.com";
    const uet = "https://" + uetHost + "/action/0";
    const audience = "https://" + googleHost + "/pagead/1p-user-list/1234567";
    const beaconUrls = (gpc: boolean) => !withBeacons ? [] : [
        uet + (gpc ? "?asc=D&evt=custom&msclkid=N" : "?asc=G&evt=pageLoad&msclkid=" + clickId + "-1"),
        audience + (gpc ? "?rdp=1&npa=1" : "?rdp=0") + "&cid=" + clickId,
    ];
    const redditPost="https://alb.reddit.com/rp";
    // Use a synthetic stack URL so the existing fixture needn't load another resource.
    const redditSessionFixture=`const id=navigator.globalPrivacyControl?${JSON.stringify(differentRedditCookie)}:${JSON.stringify(redditCookieValue)};
sessionStorage.setItem("fixture_reddit_session",JSON.stringify({
    nested:[{visitorKey:id,uuid:${JSON.stringify(redditCookieValue)}}],extra:${JSON.stringify(discardedId)},
    encoded:${JSON.stringify(encodedRedditPost)},provider:navigator.globalPrivacyControl?${JSON.stringify(encodedRedditCookie)}:"",
    signatures:navigator.globalPrivacyControl?[${JSON.stringify(storedGpcCookieDigest)}]:
        [${JSON.stringify(storedPostDigest)},${JSON.stringify(storedBaselineCookieDigest)},
            ${JSON.stringify(storedCookieVariant)},${JSON.stringify(storedPostVariant)}],
}));
//# sourceURL=https://www.redditstatic.com/ads/pixel.js`;
    const googlePost=googleCollector+"?fixture=flags";
    const bodyGppUrl="https://htlb.casalemedia.com/openrtb/pbjs";
    const cookieBotScript="https://consent.cookiebot.com/uc.js";
    const cmpScript = "https://cdn.cookielaw.org/scripttemplates/otSDKStub.js";
    let boundPageView: string;
    const aes = createCipheriv("aes-256-gcm", randomBytes(32), randomBytes(12));
    const cipher = Buffer.concat([aes.update(id, "utf8"), aes.final(), aes.getAuthTag()]).toString("base64url");
    const secrets = [metaCookie,emailHash,redditCookieValue,differentRedditCookie,redditPostUuid,storedPostDigest,storedBaselineCookieDigest,
        storedGpcCookieDigest,storedCookieVariant,storedPostVariant,encodedRedditPost,encodedRedditCookie,clickId, id, other, httpId, jsId, localId, sessionId,
        partnerId, discardedId, partnerSource, cipher, Buffer.from(id).toString("base64")];
    for(const name of ["log","warn","error","info","debug"] as const) {
        const original=console[name].bind(console);
        t.mock.method(console,name,(...args:unknown[])=>{
            const message=JSON.stringify(args);
            assert.ok(!secrets.some(secret=>message.includes(secret)), "raw fixture value in log output");
            original(...args);
        });
    }
    const server = createServer((req, res) => {
        const url = new URL(req.url!, "http://localhost");
        if (url.pathname === "/start" || url.pathname === "/new-start") {
            res.writeHead(302, { location: (url.pathname === "/start" ? "/match?uid=" : "/api/collect?visitor_id=") + id });
            res.end();
            return;
        }
        if (url.pathname === "/honor.js" || url.pathname === "/ignore.js") {
            res.setHeader("Content-Type", "application/javascript");
            res.end(url.pathname === "/honor.js" ? `if(!navigator.globalPrivacyControl){sessionStorage.setItem("uid2",${JSON.stringify(other)});provided.uid2=${JSON.stringify(other)};
                fetch('/baseline-only?visitor_id='+provided.uid2);}` :
                `localStorage.setItem("_sharedid",${JSON.stringify(id)});localStorage.setItem("_sharedid",${JSON.stringify(id)});
        document.cookie="_pubcid="+${JSON.stringify(jsId)}+"; Path=/";provided.sharedid=${JSON.stringify(id)};
        ${withRequestFindings ? `fetch(${JSON.stringify(syncFrom)});` : ""}
        for (const endpoint of (navigator.globalPrivacyControl ? ${JSON.stringify(beaconUrls(true))} : ${JSON.stringify(beaconUrls(false))})) fetch(endpoint);
        ${withBeacons ? `fetch(${JSON.stringify(metaUrl)}, {method:"POST",body:new URLSearchParams({id:"12345",ev:navigator.globalPrivacyControl?"Lead":"PageView",
          fbp:${JSON.stringify(metaCookie)},...(navigator.globalPrivacyControl?{"ud[em]":${JSON.stringify(emailHash)}}:{ud:JSON.stringify({em:${JSON.stringify(emailHash)}})}),dpo:navigator.globalPrivacyControl?'["LDU"]':'[]'})});` : ""}
        ${withBeacons ? `fetch(${JSON.stringify(bodyGppUrl)}, {method:"POST",body:JSON.stringify({regs:{gpp:"DBABBg~BVWSSSVY.YA",gpp_sid:[8]}})});` : ""}
        const value=provided.sharedid;
        fetch('/collect?visitor_id='+value);
        fetch('/v2/cookie-sync/'+value);
        fetch('/pixel',{headers:{'x-visitor-id':value}});
        fetch('/submit',{method:'POST',body:new URLSearchParams({user_id:value})});
        fetch('/new-start');
        fetch('/start'); for(const x of [btoa(provided.sharedid),${JSON.stringify(cipher)}]) fetch('/bid',{method:'POST',body:JSON.stringify({user:{ext:{eids:[{source:'sharedid.org',uids:[{id:x}]}]}}})});
        localStorage.setItem('fixture_local',JSON.stringify({id:${JSON.stringify(localId)}}));
        sessionStorage.setItem('fixture_session',${JSON.stringify(sessionId)});
        localStorage.setItem('fixture_removed',${JSON.stringify(discardedId)});
        localStorage.removeItem('fixture_removed');
        fetch('/custom-header',{headers:{'x-fixture-key':${JSON.stringify(sessionId)}}});
        fetch('/no-snapshot',{headers:{'x-fixture-key':${JSON.stringify(discardedId)}}});
        fetch('/custom-form',{method:'POST',body:new URLSearchParams({partner:${JSON.stringify(partnerId)}})});
        fetch('/custom-json',{method:'PATCH',body:JSON.stringify({event:[{info:{tag:${JSON.stringify(localId)}}}]})});
        fetch('/plain',{method:'PUT',body:${JSON.stringify(sessionId)}});
        fetch('/join/'+${JSON.stringify(httpId)});
        fetch(${JSON.stringify(vendorUrl)},{method:'POST',body:new URLSearchParams({li_adsId:${JSON.stringify(partnerId)}})})${withRequestFindings ? `.finally(()=>fetch(${JSON.stringify(conflictUrl)}))` : ""};
        fetch(${JSON.stringify(unboundPageView)},{method:'POST',body:JSON.stringify({event:{partner:${JSON.stringify(partnerId)}}})});
        fetch(${JSON.stringify(boundPageView)},{method:'POST',body:'event=page_view'});
        ${withVendorPosts ? `document.cookie="_rdt_uuid="+(navigator.globalPrivacyControl?${JSON.stringify(differentRedditCookie)}:${JSON.stringify(redditCookieValue)})+"; Path=/reddit-fixture-only";
        fetch(${JSON.stringify(redditPost)},{method:"POST",body:new URLSearchParams({uuid:${JSON.stringify(redditPostUuid)},event:"PageVisit",...(navigator.globalPrivacyControl?{click_id:${JSON.stringify(clickId)},dpm:"LDU",dpcc:"US",dprc:"US-CA"}:{})})});
        new Function(${JSON.stringify(redditSessionFixture)})();
        fetch(${JSON.stringify(googlePost)},{method:"POST",body:new URLSearchParams({npa:navigator.globalPrivacyControl?"1":"0",us_privacy:navigator.globalPrivacyControl?"1YYN":"1YNN",gcs:"G100",gcd:"fixture-private-declaration"})});` : ""}
        fetch('/event?anonymous_id='+${JSON.stringify(jsId)});`);
            return;
        }
        if (url.pathname === "/fixture-child") {
            res.setHeader("Content-Type","text/html");
            res.end('<script>fetch("https://www.facebook.com/tr/?ev=ViewContent",{mode:"no-cors"})</script>');
            return;
        }
        if (url.pathname !== "/") {
            res.end("ok");
            return;
        }
        res.setHeader("Content-Type", "text/html");
        res.setHeader("Set-Cookie", ["id5id=" + id + "; Path=/; HttpOnly", "fixture_http=" + httpId + "; Path=/; HttpOnly"]);
        res.end(`<!doctype html><title>Local fixture</title><h1>Product documentation</h1><p>${"Public product support and services. ".repeat(50)}</p>
      <script>${withBeacons ? `document.cookie="_fbp="+${JSON.stringify(metaCookie)}+"; Path=/";` : ""}const provided={};window.pbjs={getConfig:()=>({userIds:[{name:'sharedId',value:'configuration-secret-marker'}]}),
      getUserIds:()=>({...provided}),getUserIdsAsEids:()=>[...Object.entries(provided).map(([k,id])=>({source:k==='sharedid'?'sharedid.org':'uidapi.com',uids:[{id}]})),
      {source:${JSON.stringify(partnerSource)},uids:[{id:${JSON.stringify(partnerId)}}]}]};</script>
      ${withBeacons ? `<script src="${cookieBotScript}"></script>` : ""}<script src="${cmpScript}"></script>
      <div id="onetrust-consent-sdk"><div class="ot-optout-signal" id="fixture-ot-signal" hidden><span id="ot-pc-gpc-txt">Opt-Out Request Honored</span></div></div>
      <script>
        const received = navigator.globalPrivacyControl === true;
        document.getElementById("fixture-ot-signal").hidden = !received;
        window.__gpp = (command, callback) => {
          if (command === "ping") callback({gppVersion:"1.1",cmpStatus:"loaded",signalStatus:"ready",sectionList:[8],applicableSections:[8],
            ${withRequestFindings ? "cmpId:28," : ""}
            parsedSections:{usca:[{Version:1,SaleOptOutNotice:1,SharingOptOutNotice:1,SaleOptOut:1,SharingOptOut:1},{GpcSegmentType:1,Gpc:received}]}}, true);
        };
      </script>
      <script src="/honor.js"></script><script src="/ignore.js"></script>${withBeacons ? '<iframe title="Embedded fixture" src="/fixture-child"></iframe>' : ""}`);
    });
    const tmp = await mkdtemp(path.join(tmpdir(), "gpc-identity-"));
    let vendor: ReturnType<typeof createTlsServer> | undefined;
    const vendorRequests: Array<{pathname: string; documentParamPresent: boolean; secGpc: string | undefined}> = [];
    try {
        const key = path.join(tmp, "fixture.key"), cert = path.join(tmp, "fixture.crt");
        execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
            "-subj", "/CN=" + vendorHost, "-keyout", key, "-out", cert], {stdio:"ignore"});
        vendor = createTlsServer({key: await readFile(key), cert: await readFile(cert)}, (req, res) => {
            const target = new URL(req.url ?? "/", "https://fixture.test");
            if (withRequestFindings && target.pathname === "/pixel") {
                res.writeHead(302, {"Location":syncTo, "Access-Control-Allow-Origin":"*"}).end();
                return;
            }
            if (withRequestFindings && target.pathname === "/collect" && req.method === "GET") {
                res.writeHead(204, {"Access-Control-Allow-Origin":"*"}).end();
                return;
            }
            if (target.pathname === "/tr/" || target.pathname === "/action/0" || target.pathname === "/pagead/1p-user-list/1234567") {
                res.writeHead(204, {"Access-Control-Allow-Origin":"*"}).end();
                return;
            }
            if (!["/collect", "/ccm/collect"].includes(target.pathname) || req.method !== "POST") {
                res.writeHead(404).end();
                return;
            }
            vendorRequests.push({pathname: target.pathname, documentParamPresent: target.searchParams.has("dl"),
                secGpc: typeof req.headers["sec-gpc"] === "string" ? req.headers["sec-gpc"] : undefined});
            req.resume();
            res.writeHead(204, {"Access-Control-Allow-Origin":"*"}).end();
        });
        vendor.listen(0, "127.0.0.1");
        await once(vendor, "listening");
        const vendorPort = (vendor.address() as {port:number}).port;
        server.listen(0, "127.0.0.1");
        await once(server, "listening");
        const url = "http://127.0.0.1:" + (server.address() as {
            port: number;
        }).port + "/";
        boundPageView = unboundPageView + "&dl=" + encodeURIComponent(url);
        const vendorUrls = new Set([metaUrl, vendorUrl, unboundPageView, boundPageView, ...beaconUrls(true), ...beaconUrls(false)]);
        if (withRequestFindings) for (const endpoint of [syncFrom,syncTo,conflictUrl]) vendorUrls.add(endpoint);
        const launch = chromium.launch.bind(chromium);
        t.mock.method(chromium, "launch", async (options: Parameters<typeof chromium.launch>[0]) => {
            const browser = await launch({...options, args:[...(options?.args ?? []), "--no-proxy-server", "--disable-background-networking",
                `--host-resolver-rules=MAP ${vendorHost} 127.0.0.1:${vendorPort}, MAP ${syncHost} 127.0.0.1:${vendorPort}, MAP ${googleHost} 127.0.0.1:${vendorPort}, MAP ${uetHost} 127.0.0.1:${vendorPort}, MAP ${metaHost} 127.0.0.1:${vendorPort}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`]}), create = browser.newContext.bind(browser);
            browser.newContext = async (options) => {
                const context = await create({ ...options, ignoreHTTPSErrors: true, serviceWorkers: "block" });
                await context.route("**/*", route => {
                    const requested = route.request().url();
                    if (requested === metaUrl+"?ev=ViewContent") return route.fulfill({status:404,body:""});
                    if (requested === redditPost || requested === googlePost) return route.abort("blockedbyclient");
                    if (requested === bodyGppUrl) return route.fulfill({status:400,headers:{"Access-Control-Allow-Origin":"*"},body:""});
                    if (requested === cookieBotScript) return route.fulfill({contentType:"application/javascript",body:"window.Cookiebot={hasResponse:false,consent:{marketing:false}};"});
                    if (requested === cmpScript) return route.fulfill({contentType:"application/javascript",body:"/* local OneTrust fixture */"});
                    return vendorUrls.has(requested) || new URL(requested).origin === new URL(url).origin ? route.fallback() : route.abort();
                });
                return context;
            };
            return browser;
        });
        const timing: {
            mode: "off" | "scan" | "wide";
            baseline: number;
            gpc: number;
            pair: number;
            report: number;
        }[] = [];
        let reference: Awaited<ReturnType<typeof fixtureScores>> | undefined;
        const rounds = withRequestFindings ? 1 : Number(process.env.GPC_IDENTITY_FIXTURE_ROUNDS ?? 1);
        const orders = [["off", "scan", "wide"], ["wide", "scan", "off"], ["scan", "wide", "off"],
            ["off", "wide", "scan"], ["scan", "off", "wide"], ["wide", "off", "scan"]] as const;
        let previousToken: string | undefined;
        for (let i = 0; i < rounds; i++)
            for (const mode of withRequestFindings || process.env.GPC_IDENTITY_FIXTURE_PAIR_ONLY === "1" ? ["wide"] as const : orders[i % orders.length]!) {
                const scanId = "00000000-0000-4000-a000-000000000123";
                const start = performance.now();
                const vendorOffset = vendorRequests.length;
                const capture = (identity: boolean | LocalGpcIdentityScan) => Promise.all((["runtime_evidence", "gpc_observation"] as const).map(async (lane) => {
                    const at = performance.now(), outDir = path.join(tmp, String(i), mode, lane);
                    const bundle = await runScan({ scanId, url, outDir, evidenceLane: lane, profile: "standard", scenarioResourceMode: "lean",
                        runtimeGraph: { scanId, mode: "project", localGpcIdentity: identity }, retainGpcObservation: lane === "gpc_observation", preConsentScreenshotMode: "never" });
                    const end = performance.now(), elapsed = end - at;
                    bundle.scanLaneRuns = [buildLocalV2DagLambdaLaneRun({ bundle, workerLane: lane, region: bundle.region!, physicalInvocationId: "fixture-" + lane })];
                    return { outDir, elapsed, end, source: fixtureArtifact(bundle, lane), bundle };
                }));
                const keyEncodings: string[] = [];
                const visits = mode !== "off" ? await LocalGpcIdentityScan.run(scanId, async identity => {
                    const key = identity.copyKey(scanId);
                    keyEncodings.push(key.toString("hex"), key.toString("base64"), key.toString("base64url"));
                    key.fill(0);
                    // Let both existing visits finish (including cleanup) before releasing the key.
                    return capture(identity);
                }, mode === "wide" ? "wide" : "reviewed") : await capture(false);
                const [left, right] = visits, baseline = left!.source, gpc = right!.source;
                const projectionStart = performance.now();
                const observation = buildGpcProductionObservation({ scanId, source: gpc });
                const comparison = buildGpcActivityComparison({ scanId, baseline, gpc, observation });
                const workerWallMs = Math.max(left!.end, right!.end) - start;
                const pair = workerWallMs + performance.now() - projectionStart;
                assert.ok(comparison, "missing matched comparison");
                assert.equal(comparison.scoreEffect, "none");
                const assessed = buildGpcProductionAssessment({ scanId, source: gpc, comparison: buildGpcResponseAssessment({
                        baseline: left!.bundle, gpc: right!.bundle, baselineArtifact: baseline.pointer, gpcArtifact: gpc.pointer
                    }) });
                const merged = { ...left!.bundle, runtimeMetadataSnapshots: [...left!.bundle.domSnapshots].sort((a, b) => b.capturedAtMs - a.capturedAtMs).slice(0, 1), gpcResponseAssessment: assessed, gpcActivityComparison: comparison };
                const scores = await fixtureScores(merged, createHash("sha256").update(JSON.stringify(merged)).digest("hex"));
                timing.push({ mode, baseline: left!.elapsed, gpc: right!.elapsed, pair, report: workerWallMs + performance.now() - projectionStart });
                const served = vendorRequests.slice(vendorOffset);
                assert.equal(served.length, 6, "all three loopback vendor requests completed in each visit");
                for (const [pathname, hasDocument] of [["/collect", false], ["/ccm/collect", false], ["/ccm/collect", true]] as const) {
                    assert.deepEqual(served.filter(row=>row.pathname === pathname && row.documentParamPresent === hasDocument)
                        .map(row=>row.secGpc ?? "").sort(), ["", "1"], pathname);
                }
                assert.equal(observation.delivery.mainNavigatorReadbackRetained, true);
                assert.equal(observation.registration.cmpGpcSignal, "received");
                assert.equal(observation.cmpStatusReadback?.source, "visible_onetrust_gpc_notification");
                if (withRequestFindings) {
                    assert.deepEqual(publicGpcObservationSchema.parse(observation).passiveCmpIdentity, {
                        provider: "OneTrust", source: "gpp_registered_cmp_id",
                        observedAtMs: right!.bundle.gpcObservationSession?.semanticObservation?.capturedAtMs,
                    });
                    assert.equal(left!.bundle.gpcImpactSemanticObservation?.passiveCmpIdentity?.provider, "OneTrust");
                    const sameTraffic = {...merged, gpcResponseAssessment: {...assessed, observation: {...assessed.observation}}};
                    delete sameTraffic.gpcResponseAssessment.observation.passiveCmpIdentity;
                    assert.deepEqual(await fixtureScores(sameTraffic, fixtureArtifact(sameTraffic, "without-cmp-identity").pointer.sha256), scores);
                }
                const expectedHeaderCount = right!.bundle.gpcObservationSession?.requests.filter(row => row.secGpc === "1" && !row.preTransmissionBlock).length;
                assert.ok(expectedHeaderCount && expectedHeaderCount > 1);
                assert.equal(observation.requests.withGpcHeaderCount, expectedHeaderCount);
                const facts = describeGpcObservedFacts(observation);
                assert.ok(facts.some(row=>row.value.includes(`${expectedHeaderCount} captured requests carried Sec-GPC: 1`)));
                assert.ok(facts.some(row=>row.label.includes("OneTrust") && row.value === "Received"));
                const vendorRequest = right!.bundle.networkEvents.find(event=>event.requestUrl === vendorUrl);
                const vendorReview = observation.requests.collectionReview?.rows.find(row=>row.evidenceId === vendorRequest?.eventId);
                assert.ok(vendorReview, JSON.stringify({request: vendorRequest?.eventId, reviews: observation.requests.collectionReview, limitations: observation.limitationKeys}));
                assert.match(vendorReview.label, /LinkedIn/i);
                assert.equal(vendorReview.httpStatus, 204);
                assert.equal(inspectGpcRequestQualification(vendorUrl).activity, "unresolved");
                assert.equal(vendorReview.qualification.basis, "linkedin_ads_identifier");
                assert.equal(isQualifyingSaleSharingRequest(vendorReview.qualification), true);
                if ((withVendorPosts || withRequestFindings) && mode === "wide") {
                    const proof = assessed.observation.requests.requestLevelProof;
                    const row = proof?.rows.find(row => row.evidenceId === vendorRequest?.eventId);
                    assert.ok(row?.priorGpp, "fixture records the explicit CMP opt-out before the LinkedIn request");
                    assert.deepEqual([row.priorGpp.gpc, row.priorGpp.sale, row.priorGpp.sharing], ["received", "opted_out", "opted_out"]);
                    assert.ok(row.priorGpp.sampleAtMs < row.cmpRequestStartMs!);
                    assert.equal(row.sequence, "identified_collection_after_recorded_opt_out");
                    assert.equal(row.basis, "linkedin_ads_identifier");
                    assert.equal(row.secGpc, "1");
                    assert.equal(row.httpStatus, 204);
                    assert.equal(row.processing.body, "complete");
                    assert.deepEqual(row.sourceMatches, [], "a source discovered later cannot corroborate the earlier request");
                    if (withVendorPosts) assert.ok(proof?.rows.some(other => other.sourceMatches.some(match => match.cookie === "_fbp" && match.via === "body")),
                        "a cookie observed by send time can corroborate the exact Meta request");
                    assert.equal(proof?.scoreEffect, "none");
                    if (withRequestFindings) {
                        const requestFindings = gpcRequestFindingEvidence(assessed.observation);
                        assert.ok(requestFindings.gpc_collection_after_recorded_opt_out.some(item => item.evidenceId === row.evidenceId));
                        const conflict = requestFindings.gpc_outbound_gpp_opt_out_conflict[0];
                        assert.ok(conflict && conflict.sectionId === 8 && conflict.fields.includes("sale"));
                        assert.equal(requestFindings.gpc_cross_recipient_identity_sync.length, 1);
                        const sync = requestFindings.gpc_cross_recipient_identity_sync[0]!;
                        assert.equal(proof?.rows.find(item => item.evidenceId === sync.fromEvidenceId)?.httpStatus, 302);
                        assert.equal(proof?.rows.find(item => item.evidenceId === sync.toEvidenceId)?.httpStatus, 204);
                        const wrongSection = structuredClone(assessed.observation);
                        wrongSection.requests.requestLevelProof!.rows.find(item => item.evidenceId === conflict.row.evidenceId)!.priorGpp!.sectionId = 7;
                        assert.equal(gpcRequestFindingEvidence(wrongSection).gpc_outbound_gpp_opt_out_conflict.length, 0);
                        const unconfirmedRedirect = {...right!.bundle, networkEvents: right!.bundle.networkEvents.map(({localRedirectIdentityMatch: _, ...event}) => event)};
                        const replayed = buildGpcProductionObservation({scanId, source:fixtureArtifact(unconfirmedRedirect, "without-redirect-match")});
                        assert.equal(gpcRequestFindingEvidence(replayed).gpc_cross_recipient_identity_sync.length, 0);
                        const packets = buildUnifiedFindingDisplayPackets({reviewFindingCandidates:[], validationFindings:[], validationFindingLookup:new Map(),
                            runtimeArtifacts:{gpcResponseAssessment:assessed}}).filter(packet => isGpcRequestFindingId(packet.unifiedFindingId));
                        assert.deepEqual(packets.map(packet=>packet.unifiedFindingId).sort(), Object.keys(GPC_REQUEST_FINDINGS).sort());
                        assert.ok(packets.every(packet => packet.presentationDecision.status === "surface" && !packet.scoreEffects?.length));
                    }
                    const forbiddenProof = [...secrets, ...keyEncodings];
                    const proofJson = JSON.stringify(proof);
                    assert.ok(forbiddenProof.every(value => !proofJson.includes(value)) && !proofJson.includes("scan-"));
                    assert.deepEqual(publicGpcObservationSchema.parse(assessed.observation).requests.requestLevelProof, proof);
                    const {requestLevelProof: _proof, ...requests} = assessed.observation.requests;
                    const sameTraffic = {...merged, gpcResponseAssessment: {...assessed, observation: {...assessed.observation, requests}}};
                    assert.deepEqual(await fixtureScores(sameTraffic, fixtureArtifact(sameTraffic, "without-request-level-proof").pointer.sha256), scores);
                }
                const vendorProof = right!.bundle.gpcObservationSession?.requestProofCapture?.rows.find(row=>row.eventId === vendorRequest?.eventId);
                assert.equal(vendorProof?.proof.proof?.bodyStatus, "complete");
                assert.ok(vendorProof.proof.proof.identifiers.some(id=>id.source === "body" && id.field === "li_adsId"));
                // Both Google requests use the reviewed route. Only the second declares the observed publisher document.
                assert.equal(choiceReviewEndpoint(unboundPageView, "POST"), "google_ccm_page_view");
                const gapRequest = right!.bundle.networkEvents.find(event=>event.requestUrl === unboundPageView);
                const controlRequest = right!.bundle.networkEvents.find(event=>event.requestUrl === boundPageView);
                assert.ok(gapRequest && controlRequest);
                const gapAttribution = resolveCanonicalVendor({type:"request", url:gapRequest.requestUrl, matchSource:"network_request"}).observation;
                assert.equal(gapAttribution?.vendor, "Google");
                assert.equal(gapAttribution.registryAttribution?.matchKind, "hostname");
                assert.equal(gapRequest.collectionEndpointObserved, true);
                assert.equal(right!.bundle.gpcObservationSession?.requests.find(row=>row.eventId === gapRequest.eventId)?.secGpc, "1");
                assert.equal(right!.bundle.networkResponseEvents.find(row=>row.requestId === gapRequest.requestId)?.status, 204);
                assert.ok(!observation.requests.collectionReview?.rows.some(row=>row.evidenceId === gapRequest.eventId));
                assert.ok(!observation.presenceEvidence?.some(row=>row.evidenceId === gapRequest.eventId));
                const googleReview = observation.requests.collectionReview?.rows.find(row=>row.evidenceId === controlRequest.eventId);
                assert.equal(googleReview?.measurement, "google_ccm_document_page_view");
                assert.equal(googleReview.httpStatus, 204);
                const { assessGpcPotentialRisk, scoreCaliforniaCollectionReview } = await import("../../../apps/web/lib/scans/california-potential-risk-policy");
                const risk = assessGpcPotentialRisk(assessed);
                assert.ok(risk);
                assert.ok(!risk.rows.some(row=>row.evidenceId === gapRequest.eventId));
                assert.equal(risk.rows.find(row=>row.evidenceId === controlRequest.eventId)?.verifiedCollection, true);
                const reviewPointsFor = (evidenceId: string) => scoreCaliforniaCollectionReview([
                    {...risk, rows:risk.rows.filter(row=>row.evidenceId === evidenceId)},
                ]).reviewPoints;
                const unboundReviewPoints = reviewPointsFor(gapRequest.eventId);
                const boundReviewPoints = reviewPointsFor(controlRequest.eventId);
                assert.equal(unboundReviewPoints, 0);
                assert.equal(boundReviewPoints, 7);
                assert.ok(risk.rows.some(row=>row.evidenceId === vendorRequest?.eventId && row.treatment === "qualified_collection"));
                if (!withBeacons && !withRequestFindings) {
                    assert.equal(scores.deductions.reduce((sum, row)=>sum + row.points, 0), 22);
                    assert.equal(scores.california, 78);
                }
                const forbidden = [...secrets, ...keyEncodings, "configuration-secret-marker"];
                const comparisonJson = JSON.stringify(comparison, null, 2);
                assert.ok(forbidden.every(value => !comparisonJson.includes(value)), "raw value in GPC comparison");
                for(const {outDir,bundle} of visits) {
                    for (const file of await readdir(outDir, { recursive: true }))
                        if (file.endsWith(".json")) {
                            const raw = await readFile(path.join(outDir, file), "utf8");
                            const data = file === "CanonicalEvidenceBundle.json" ? parseCanonicalEvidenceArtifact(raw) : JSON.parse(raw);
                            const leaks: string[] = [];
                            function inspect(v: unknown, at: string) {
                                if (typeof v === "string" && forbidden.some(secret => v.includes(secret)))
                                    leaks.push(at);
                                else if (v && typeof v === "object")
                                    for (const [k, val] of Object.entries(v))
                                        inspect(val, at + "." + k);
                            }
                            inspect(data, file);
                            if(file==="CanonicalEvidenceBundle.json") {
                                assert.deepEqual((data as CanonicalEvidenceBundle).gpcIdentityVisit,bundle.gpcIdentityVisit);
                            }
                            assert.deepEqual(leaks, [], "raw fixture data at " + leaks.join(", "));
                        }
                }
                if (withRequestFindings) {
                    reference = scores;
                    continue;
                }
                if (withBeacons) {
                    const sides = [comparison.collectionComparison?.baseline, comparison.collectionComparison?.gpc];
                    for (const [index, side] of sides.entries()) {
                        const audienceRow = side?.rows.find(row => row.identifierBasis === "google_remarketing_audience");
                        assert.ok(audienceRow);
                        const request = visits[index]!.bundle.networkEvents.find(event => event.eventId === audienceRow.evidenceId);
                        const expected = mode === "off" ? undefined : {
                            rdp: index ? "on" : "off", npa: index ? "on" : "absent", ltd: "absent",
                        };
                        assert.deepEqual(request?.googleRemarketingFlags, expected, "flags on original request");
                        assert.deepEqual(audienceRow.googleRemarketingFlags, expected, "flags on verified comparison row");
                    }
                }
                if (!reference)
                    reference = scores;
                assert.deepEqual(scores, reference, "actual findings and scores with feature on/off");
                if (mode === "off") {
                    assert.equal(comparison.identityComparison, undefined);
                    continue;
                }
                const observed = comparison.identityComparison;
                assert.ok(observed, JSON.stringify(visits.map(v => ({ hasVisit: !!v.bundle.gpcIdentityVisit, graphs: v.bundle.runtimeEvidenceGraphs?.length, diagnostics: v.bundle.runtimeEvidenceGraphDiagnostics }))));
                assert.equal(observed.tokenScope, "scan");
                const additionalProvider = observed.gpc.idModules.find(row=>row.source.startsWith("eid-"))?.source;
                assert.equal(!!additionalProvider, mode === "wide");
                assert.deepEqual(observed.diff, { baselineOnly: ["uid2"], observedInBoth: ["sharedid", ...(additionalProvider ? [additionalProvider] : [])], gpcOnly: [] });
                let vendorGpcFlow: typeof observed.gpc.flows[number] | undefined;
                let gapGpcFlow: typeof observed.gpc.flows[number] | undefined;
                for (const [index, side] of [observed.baseline, observed.gpc].entries()) {
                    if (withBeacons) {
                        const meta = side.requestEvidence?.find(r=>r.metaPixel);
                        assert.ok(meta, "Meta request linked to main-document network evidence");
                        const bundle = visits[index]!.bundle;
                        assert.equal(bundle.networkEvents.find(r=>r.eventId===meta.networkEvidenceId)?.sharedRequestId,meta.sharedRequestId);
                        assert.equal(bundle.networkResponseEvents.find(r=>r.eventId===meta.responseEvidenceId)?.sharedRequestId,meta.sharedRequestId);
                        const network = localGpcNetworkInventory({...bundle, runtimeEvidenceGraphs: []});
                        assert.equal(side.prebidReadbackReason,"observed");
                        const native=(bundle.gpcObservationSession?.semanticObservation ?? bundle.gpcImpactSemanticObservation)?.localCookiebotState;
                        assert.deepEqual(native,{hasResponse:false,marketing:false});
                        const childPixel=network.find(row=>row.meta?.event==="view_content" && !row.mainFrame);
                        assert.equal(childPixel?.cmpCoverage,"child_frame");
                        assert.equal(childPixel?.publisherCmp?.cmpCoverage,"prior_sample");
                        assert.equal(childPixel.publisherCmp.cmp.gpc,index ? "received" : "not_received");
                        const body = network.find(row=>row.bodyGpp);
                        assert.equal(body?.bodyGpp?.decoded?.status,"decoded");
                        assert.equal(body?.bodyGpp?.decoded?.sections[0]?.gpc,true);
                        assert.equal(body?.httpStatus,400);
                        if (withVendorPosts) {
                            const redditRow=network.find(r=>r.vendorPost?.kind==="reddit_pixel");
                            const reddit=redditRow?.vendorPost;
                            assert.ok(reddit?.kind==="reddit_pixel");
                            assert.deepEqual([reddit.uuid,reddit.clickId,reddit.coverage],["present",index ? "present":"absent","complete"]);
                            assert.deepEqual(reddit.processing, {event:"page_visit",dpm:index ? "ldu":"absent",
                                dpcc:index ? "US":"absent",dprc:index ? "CA":"absent"});
                            assert.ok(reddit.uuidToken);
                            assert.equal(reddit.uuidToken.scopeRef,side.tokenScopeRef);
                            assert.equal(side.redditCookieWrites?.length,1);
                            const cookie=side.redditCookieWrites![0]!;
                            assert.equal(cookie.name,"_rdt_uuid");
                            assert.notEqual(cookie.tokenId,reddit.uuidToken.id);
                            assert.deepEqual(side.redditUuidTrace,[{networkEvidenceId:redditRow!.networkEvidenceId,
                                comparedCookieWriteEvidenceIds:[],componentMatched:null,
                                pixelScriptEvidenceId:null,pixelScriptReview:"unavailable"}]);
                            assert.deepEqual(side.redditCookiePostHashMatches,[{
                                networkEvidenceId:redditRow!.networkEvidenceId,
                                cookieWriteEvidenceIds:[cookie.evidenceId],
                                algorithms:[],
                                variants:index ? [] : [{algorithm:"sha256",normalization:["remove_uuid_hyphens","lowercase"],part:"prefix"}],
                            }]);
                            const write=bundle.runtimeEvidenceGraphs?.flatMap(g=>g.nodes).find(n=>n.id===cookie.evidenceId);
                            assert.equal(write?.cookie?.name,"_rdt_uuid");
                            assert.equal(write?.operation,"js_set");
                            assert.equal(write?.outcome,"native_call_returned");
                            assert.equal(write?.observedAtMs,cookie.msFromVisitStart);
                            assert.equal(side.redditSessionStorageWrites?.length,1);
                            const session=side.redditSessionStorageWrites![0]!;
                            assert.ok("jsonComparison" in session);
                            assert.deepEqual(session.jsonComparison,{shape:"object",postMatches:[{
                                networkEvidenceId:redditRow!.networkEvidenceId,matched:false,
                            }],cookieMatched:true,encodingMatches:{
                                posts:[{networkEvidenceId:redditRow!.networkEvidenceId,urlEncoded:true,base64Encoded:false}],
                                cookie:{urlEncoded:false,base64Encoded:index===1},
                            },digestMatches:{
                                posts:[{networkEvidenceId:redditRow!.networkEvidenceId,algorithms:index ? [] : ["md5"]}],
                                cookie:index ? ["sha512"] : ["sha1"],
                            },digestVariantMatches:{
                                posts:[{networkEvidenceId:redditRow!.networkEvidenceId,matches:index ? [] :
                                    [{algorithm:"sha512",normalization:["uppercase"],part:"prefix"}]}],
                                cookie:index ? [] : [{algorithm:"sha1",normalization:["lowercase"],part:"suffix"}],
                            }});
                            assert.ok(!JSON.stringify(session).includes(cookie.tokenId));
                            assert.ok(!JSON.stringify(session).includes("visitorKey"));
                            assert.equal(session.writerScriptUrl,"https://www.redditstatic.com");
                            const sessionNode=bundle.runtimeEvidenceGraphs?.flatMap(g=>g.nodes).find(n=>n.id===session.evidenceId);
                            assert.equal(sessionNode?.storageType,"sessionStorage");
                            assert.equal(sessionNode?.operation,"setItem");
                            assert.equal(sessionNode?.outcome,"native_call_returned");
                            assert.equal(sessionNode?.observedAtMs,session.msFromVisitStart);
                            const other=localGpcNetworkInventory(visits[1-index]!.bundle).find(r=>r.vendorPost?.kind==="reddit_pixel")?.vendorPost;
                            assert.ok(other?.kind==="reddit_pixel");
                            assert.deepEqual(other.uuidToken,reddit.uuidToken,"same fixture UUID across the paired visits");
                            const google=network.find(r=>r.vendorPost?.kind==="google_ads_ccm" && r.vendorPost.gcd==="present")?.vendorPost;
                            assert.ok(google?.kind==="google_ads_ccm");
                            assert.deepEqual([google.npa,google.saleOptOut,google.rdp,google.gcs],[index ? "on":"off",index ? "yes":"no","absent","G100"]);
                            assert.ok(!JSON.stringify(network).includes("fixture-private-declaration"));
                        }
                        const pixel = network.find(row => row.networkEvidenceId === meta.networkEvidenceId);
                        assert.equal(pixel?.sharedRequestId, meta.sharedRequestId);
                        assert.equal(pixel?.httpStatus, 204);
                        const direct = localGpcNetworkInventory({...bundle,networkResponseEvents:[]}).find(r=>r.networkEvidenceId===meta.networkEvidenceId);
                        assert.equal(direct?.httpStatus,204);
                        assert.equal(direct?.responseCoverage,"native_redirect_hop");
                        assert.ok(direct?.httpHopRef);
                        assert.equal(pixel?.secGpc, index ? "1" : "absent");
                        assert.deepEqual(pixel?.meta, meta.metaPixel);
                        const uet = network.find(row => row.endpoint === "microsoft_uet" && row.method !== "OPTIONS");
                        assert.equal(uet?.uet?.adStorage, index ? "denied" : "granted");
                        assert.ok(forbidden.every(value => !JSON.stringify(network).includes(value)));
                        assert.equal(meta.httpStatus,204);
                        assert.equal(meta.secGpc,index ? "1" : "absent");
                        assert.deepEqual(meta.metaPixel,{coverage:"inspected",event:index ? "lead" : "page_view",ldu:index ? "declared" : "explicit_empty",
                            fbp:"present",fbc:"absent",emailField:"present",phoneField:"absent"});
                        assert.equal(pixel?.cookiebot.timing,"prior");
                        assert.equal(pixel.cookiebot.marketing,false);
                        assert.equal(pixel.cookiebot.hasResponse,false);
                        assert.ok(pixel.cookiebot.sampleAtMs! < pixel.requestStartMs!);
                        const navigation=localGpcNetworkInventory(bundle,true).find(r=>r.mainFrame && r.resource==="document");
                        assert.ok(navigation);
                        assert.notEqual(navigation.cookiebot.timing,"prior");
                        assert.equal(navigation.cookiebot.marketing,null);
                        assert.deepEqual(meta.cmp,pixel.cmp);
                        if (pixel.cmpCoverage==="millisecond_tie") {
                            assert.equal(pixel.cmpSampleAtMs,pixel.requestStartMs);
                            assert.equal(meta.cmp.timing,"order_unknown");
                            assert.equal(meta.cmp.sale,"unknown");
                        } else {
                            assert.equal(pixel.cmp.timing,"prior");
                            assert.equal(pixel.cmpSource,"ping");
                            assert.ok(pixel.cmpSampleAtMs! < pixel.requestStartMs!);
                            assert.equal(meta.cmp.sale,"opted_out");
                            assert.equal(meta.cmp.gpc,index ? "received" : "not_received");
                        }
                        assert.deepEqual(meta.matchedMetaCookies,["_fbp"]);
                        if (index) {
                            const classified=observation.requests.collectionReview?.rows.find(r=>r.evidenceId===meta.networkEvidenceId);
                            assert.equal(classified?.sharedRequestId,meta.sharedRequestId);
                        }
                        assert.ok(side.flows.some(f=>f.evidenceId===meta.sharedRequestId && f.metaField==="fbp" && f.via==="body"));
                    }
                    const beacons = side.beaconRequests ?? [];
                    assert.deepEqual(beacons.map(row => row.fields.endpoint).sort(), withBeacons ? ["google_remarketing", "microsoft_uet"] : []);
                    for (const row of beacons) {
                        assert.equal(row.secGpc, index ? "1" : "absent");
                        assert.equal(row.httpStatus, 204);
                        if (row.fields.endpoint === "microsoft_uet")
                            assert.deepEqual(row.fields.query, {adStorage: index ? "denied" : "granted", eventType: index ? "custom" : "page_load", clickId: index ? "absent" : "present"});
                        else assert.deepEqual(row.fields.query, {rdp: index ? "on" : "off", npa: index ? "on" : "absent", ltd: "absent"});
                    }
                    assert.equal(side.idModules.find(r => r.source === "sharedid")?.count, 1);
                    assert.deepEqual(side.configured, ["sharedid"]);
                    assert.ok(side.writes.some(w=>w.name==="uid2" && w.writerScriptUrl?.endsWith("/honor.js")) === (side===observed.baseline));
                    const writes = side.writes.filter(w => w.name === "_sharedid");
                    assert.equal(writes.length, 1);
                    assert.ok(writes[0]!.writerScriptUrl?.endsWith("/ignore.js"));
                    assert.ok(writes[0]!.msFromVisitStart >= 0);
                    assert.ok(side.writes.some(w => w.name === "id5id" && w.writerDomain === "127.0.0.1"));
                    assert.ok(side.flows.some(r => r.sourceKey === "_sharedid" && r.via === "redirect"), JSON.stringify(side));
                    assert.ok(side.flows.some(r => r.sourceKey === "_sharedid" && r.via === "body"));
                    assert.equal(new Set(side.flows.filter(r => r.via === "body" && r.destinationDomain!==metaHost).map(r => r.evidenceId)).size, mode === "wide" ? 7 : 2, "ciphertext POST cannot match plaintext");
                    const graph = visits[index]!.bundle.runtimeEvidenceGraphs![0]!;
                    const flowAt = (pathname: string) => side.flows.find(f => graph.nodes.some(n => n.id === f.evidenceId && n.url?.endsWith(pathname)));
                    const vendorRequests = graph.nodes.filter(node => node.kind === "request" && node.url === vendorUrl && node.method === "POST");
                    assert.equal(vendorRequests.length, 1, "the request is unique in each independently captured inventory");
                    const vendorFlow = side.flows.find(flow => flow.evidenceId === vendorRequests[0]!.id);
                    if (index === 1) vendorGpcFlow = vendorFlow;
                    assert.equal(!!vendorFlow, mode === "wide", "only the wider collector links this custom Prebid ID to the reviewed request");
                    const googleRequests = graph.nodes.filter(node => node.kind === "request" && node.url === googleCollector && node.method === "POST");
                    assert.equal(googleRequests.length, withVendorPosts ? 3 : 2);
                    const googleFlows = side.flows.filter(flow => googleRequests.some(request=>request.id === flow.evidenceId));
                    assert.equal(googleFlows.length, mode === "wide" ? 1 : 0, "only the unbound page-view request carries the fixture ID");
                    if (index === 1) gapGpcFlow = googleFlows[0];
                    assert.equal(flowAt("/no-snapshot"), undefined, "a removed storage value cannot supply a flow");
                    if (mode === "wide") {
                        const cases = [
                            ["/custom-header", "header", "sessionStorage"], ["/custom-json", "body", "localStorage"],
                            ["/plain", "body", "sessionStorage"], ["/join/_redacted_", "path", "cookie"],
                        ] as const;
                        for (const [pathname, via, area] of cases) {
                            const flow = flowAt(pathname);
                            assert.ok(flow && flow.via === via, pathname);
                            assert.match(flow.sourceKey, /^key-/);
                            assert.ok(side.writes.some(w => w.name === flow.sourceKey && w.storageArea === area));
                        }
                        assert.equal(flowAt("/custom-form")?.sourceKey, additionalProvider);
                        assert.equal(flowAt("/custom-form")?.sourceOwnerDomain, null);
                        assert.equal(flowAt("/event")?.sourceKey, "_pubcid");
                        assert.equal(vendorFlow?.sourceKey, additionalProvider);
                        assert.equal(vendorFlow?.via, "body");
                        assert.equal(vendorFlow?.destinationDomain, vendorHost);
                        assert.match(vendorFlow?.destinationVendor ?? "", /LinkedIn/i);
                        assert.equal(googleFlows[0]?.via, "body");
                        assert.equal(googleFlows[0]?.sourceKey, additionalProvider);
                        assert.equal(googleFlows[0]?.tokenId, vendorFlow?.tokenId);
                    }
                }
                if (mode === "wide") {
                    const captured = right!.bundle;
                    const replay = async (gpcBundle: CanonicalEvidenceBundle, name: string) => {
                        const source = fixtureArtifact(gpcBundle, name);
                        const observation = buildGpcProductionObservation({scanId, source});
                        assert.ok(observation.positiveEvidence?.representativeDocument);
                        const comparison = buildGpcActivityComparison({scanId, baseline, gpc:source, observation});
                        assert.ok(comparison);
                        const assessment = buildGpcProductionAssessment({scanId, source,
                            comparison:buildGpcResponseAssessment({baseline:left!.bundle, gpc:gpcBundle, baselineArtifact:baseline.pointer, gpcArtifact:source.pointer})});
                        const report = {...merged, gpcActivityComparison:comparison, gpcResponseAssessment:assessment};
                        const scores = await fixtureScores(report, fixtureArtifact(report, name + "-report").pointer.sha256);
                        return {observation, comparison, scores};
                    };
                    const {gpcIdentityVisit: _identity, ...captureWithoutMatch} = captured;
                    const withoutMatch = await replay({
                        ...captureWithoutMatch,
                        networkEvents: captureWithoutMatch.networkEvents.map(({metaPixel: _meta,sharedRequestId: _join,...event})=>event),
                        networkResponseEvents: captureWithoutMatch.networkResponseEvents.map(({sharedRequestId: _join,...response})=>response),
                    }, "gpc-without-identity-match");
                    assert.equal(withoutMatch.comparison.identityComparison, undefined);
                    assert.deepEqual(withoutMatch.scores, scores);

                    // Remove optional protocol proof only in an in-memory test replay of this same capture.
                    // Regenerate the synthetic fixture digest; never persist it as an original browser artifact.
                    const originalSession = captured.gpcObservationSession;
                    const binding = captured.gpcPrototypeSessionBinding;
                    assert.ok(originalSession?.requestProofCapture && binding);
                    if (withBeacons) {
                        const legacySession=structuredClone(originalSession);
                        assert.ok(legacySession.semanticObservation?.localRequestTimeline);
                        delete legacySession.semanticObservation.localRequestTimeline;
                        delete legacySession.semanticObservation.localCookiebotState;
                        const legacy=await replay({...captured,gpcObservationSession:legacySession,
                            networkEvents:captured.networkEvents.map(({localVendorPost: _post,localHttpOutcome: _http,localCmpRequestStart: _start,localPublisherClock: _publisher,localChildMetaPixel: _pixel,localBodyGpp: _body,...event})=>event),
                            gpcPrototypeSessionBinding:{...binding,sessionSha256:createHash("sha256").update(JSON.stringify(legacySession)).digest("hex")},
                        },"gpc-without-local-cmp-timing");
                        assert.ok(!legacy.observation.requests.requestLevelProof?.rows.some(row => row.sequence));
                        assert.deepEqual(legacy.scores,scores,"CMP timing changes neither score nor finding inventory");
                        if (withVendorPosts) {
                            const tiedSession = structuredClone(originalSession);
                            const timeline = tiedSession.semanticObservation?.localRequestTimeline;
                            const atMs = vendorRequest?.localCmpRequestStart?.atMs;
                            const observed = timeline?.samples.find(sample => sample.state);
                            assert.ok(timeline && atMs !== undefined && observed);
                            timeline.samples = [{...observed, atMs}];
                            const tied = await replay({...captured, gpcObservationSession: tiedSession,
                                gpcPrototypeSessionBinding: {...binding, sessionSha256: createHash("sha256").update(JSON.stringify(tiedSession)).digest("hex")},
                            }, "gpc-with-tied-cmp-reading");
                            const tiedRow = tied.observation.requests.requestLevelProof?.rows.find(row => row.evidenceId === vendorRequest.eventId);
                            assert.ok(tiedRow && !tiedRow.priorGpp && !tiedRow.sequence, "a millisecond tie cannot prove the opt-out came first");
                            assert.deepEqual(tied.scores, scores);
                            const strip=(bundle:CanonicalEvidenceBundle)=>{
                                const {redditCookieWrites: _writes,redditSessionStorageWrites: _storage,
                                    redditCookiePostHashMatches: _digests,redditUuidTrace: _trace,...identityVisit}=bundle.gpcIdentityVisit!;
                                return {...bundle,gpcIdentityVisit:identityVisit,networkEvents:bundle.networkEvents.map(({localVendorPost: _field,...rest})=>rest)};
                            };
                            const sameTraffic=await replay(strip(captured),"gpc-without-post-fields");
                            assert.deepEqual(sameTraffic.scores,scores,"same fixture requests with and without POST field observations");
                        } else assert.deepEqual([scores.california,scores.eu],[72,72],JSON.stringify(scores));
                    }
                    const {requestProofCapture: _, requestDiagnostics: _dependentDiagnostics, ...session} = originalSession;
                    const withoutProof = await replay({...captured, gpcObservationSession:session,
                        gpcPrototypeSessionBinding:{...binding, sessionSha256:createHash("sha256").update(JSON.stringify(session)).digest("hex")}},
                    "gpc-without-supplemental-proof");
                    assert.deepEqual(withoutProof.comparison.identityComparison?.gpc.flows, observed.gpc.flows);
                    const replayReview = withoutProof.observation.requests.collectionReview?.rows.find(row=>row.evidenceId === vendorRequest?.eventId);
                    assert.equal(replayReview?.qualification.activity, "unresolved");
                    if (!withBeacons) assert.equal(withoutProof.scores.california, 89);
                    assert.equal(withoutProof.scores.eu, scores.eu);
                    const flowsFor = (side: typeof observed.gpc) => side.flows.filter(row => row.sourceKey === "_sharedid");
                    const leftFlows = flowsFor(observed.baseline);
                    const rightFlows = flowsFor(observed.gpc);
                    assert.deepEqual(rightFlows.map(row => row.via).sort(), ["body", "body", "header", "path", "query", "redirect", "redirect"]);
                    assert.ok(rightFlows.some(row => row.via === "path" && row.syncEndpoint));
                    assert.ok(rightFlows.some(row => row.via === "redirect" && !row.syncEndpoint));
                    const token = rightFlows[0]!.tokenId;
                    assert.match(token, /^scan-[a-f0-9]{32}$/);
                    assert.ok([...leftFlows, ...rightFlows].every(row => row.tokenId === token));
                    assert.ok(observed.baseline.flows.some(row => row.sourceKey === "uid2" && row.tokenId !== token));
                    assert.notEqual(token, previousToken, "the same fixture ID gets a fresh token in an independent scan");
                    previousToken = token;
                    if (process.env.GPC_IDENTITY_FIXTURE_OUTPUT)
                        await writeFile(process.env.GPC_IDENTITY_FIXTURE_OUTPUT, comparisonJson + "\n");
                    if (process.env.GPC_VENDOR_FIXTURE_OUTPUT) {
                        await writeFile(process.env.GPC_VENDOR_FIXTURE_OUTPUT, JSON.stringify({
                            facts, vendorReview, vendorGpcFlow, boundPageView: {review: googleReview, standaloneReviewPoints: boundReviewPoints},
                            unboundPageView: {url: unboundPageView, eventId: gapRequest.eventId, httpStatus: 204, secGpc: "1",
                                match: gapGpcFlow, collectionReview: false, presence: false, standaloneReviewPoints: unboundReviewPoints},
                            scores, replayWithoutIdentityMatch: withoutMatch.scores,
                            replayWithoutSupplementalProof: {sameGpcIdentityFlows: true, vendorReview: replayReview, scores: withoutProof.scores},
                        }, null, 2) + "\n");
                    }
                }
            }
        console.log("GPC_IDENTITY_FIXTURE_SCORES", JSON.stringify(reference));
        console.log("GPC_IDENTITY_FIXTURE_MS", JSON.stringify(timing));
    }
    finally {
        server.closeAllConnections();
        server.close();
        vendor?.closeAllConnections();
        vendor?.close();
        await rm(tmp, { recursive: true, force: true });
    }
});
