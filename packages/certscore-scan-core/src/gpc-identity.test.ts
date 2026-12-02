import assert from "node:assert/strict";
import test from "node:test";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { retainExpandedIdentityEndpoint, retainedIdentityEndpoint, RUNTIME_EVIDENCE_GRAPH_LIMITS, sanitizeRuntimeGraphUrl, verifyRuntimeEvidenceGraph } from "@certscore/contracts";
import { inspectGpcRequestQualification } from "@certscore/vendor-resolver";
import { graphIdentity, RuntimeEvidenceGraphBuilder } from "./runtime-evidence-graph";
import { readPrebidIdentity, retainBeaconRequestUrl } from "./gpc-identity";
import { readBeaconFields } from "./gpc-beacon-fields";
import { LocalGpcIdentityScan } from "./local-gpc-identity-scan";
import {isRedditPixelScript, redditCookieUuidComponent, redditPixelScript, reviewRedditPixelScript} from "./reddit-uuid-trace";

test("Reddit UUID trace joins a cookie component and the reviewed initiating script to the exact request", async () => {
    const page = "https://publisher.test/";
    const uuid = randomUUID();
    const rawCookie = "1730123456789." + uuid;
    assert.equal(redditCookieUuidComponent(rawCookie), uuid);
    assert.equal(redditCookieUuidComponent(uuid), undefined);
    assert.equal(redditCookieUuidComponent("1730123456789." + uuid + ".extra"), undefined);
    assert.equal(isRedditPixelScript(redditPixelScript + "?fixture=1"), true);
    assert.equal(isRedditPixelScript("https://www.redditstatic.com.invalid/ads/pixel.js"), false);
    assert.equal(reviewRedditPixelScript(Buffer.from("fixture build")), "different_build");
    await LocalGpcIdentityScan.run("fixture", async scan => {
        const builder = new RuntimeEvidenceGraphBuilder({scanId:"fixture",captureId:"fixture:runtime_evidence",
            mode:"project",scenario:"pre_consent",browserVersion:"fixture",startedAt:new Date(Date.now()-1000).toISOString()}, scan);
        const event = (name: string, value: Record<string, unknown>) => builder.handle("main", name, value);
        event("Page.frameNavigated", {frame:{id:"frame",loaderId:"loader",url:page}});
        event("Runtime.executionContextCreated", {context:{id:1,auxData:{isDefault:true,frameId:"frame"}}});
        const loaded = redditPixelScript + "?fixture=1";
        const inPage = {frameId:"frame",loaderId:"loader",documentURL:page};
        event("Network.requestWillBeSent", {...inPage,requestId:"script",type:"Script",timestamp:1,wallTime:Date.now()/1000,
            request:{url:loaded,method:"GET"}});
        const asset = graphIdentity("main","request","script",0);
        // The response-body verifier supplies this status after checking the build.
        builder.identity!.observeRedditPixelSource(asset, "reviewed");
        builder.probe("main",1,{operation:"js_set",name:"_rdt_uuid",cookieLine:"_rdt_uuid=; Path=/",
            identityValue:rawCookie,success:true,stack:[loaded]});
        for (const requestId of ["hit","other","unbound"]) {
            event("Network.requestWillBeSent", {...inPage,requestId,type:"Fetch",timestamp:1.1,
                request:{url:"https://alb.reddit.com/rp",method:"POST"},
                initiator:{type:"script",stack:{callFrames:[{url:requestId==="unbound" ? page : loaded,scriptId:requestId==="unbound" ? "91":"90"}]}}});
        }
        builder.identity!.bind(graphIdentity("main","document","frame","loader"),page,3_000,true);
        const graph = builder.finish();
        const visit = builder.identity!.finish(graph, ["hit","other","unbound"].map((id,index) => ({
            eventId:"net_"+(index+1),sharedRequestId:graphIdentity("main","request",id,0),
            localVendorPost:{kind:"reddit_pixel" as const, coverage:"complete" as const, uuid:"present" as const,
                clickId:"absent" as const, bodyFields:["uuid" as const], queryFields:[],
                uuidToken:scan.tokenFor("fixture",id==="other" ? randomUUID() : uuid)},
        })))!;
        assert.deepEqual(visit.redditUuidTrace?.map(row=>[row.componentMatched,row.pixelScriptEvidenceId,row.pixelScriptReview]),
            [[true,asset,"reviewed"],[false,asset,"reviewed"],[true,null,"unavailable"]]);
        assert.ok(!JSON.stringify({graph,visit}).includes(uuid));
    });
});

test("a local scan key is bound to one scan and cannot be used after capture fails", async () => {
    let scan: LocalGpcIdentityScan | undefined;
    await assert.rejects(LocalGpcIdentityScan.run("fixture", async identity => {
        scan = identity;
        assert.throws(() => identity.copyKey("another-scan"), /scope mismatch/);
        const first = identity.copyKey("fixture");
        const second = identity.copyKey("fixture");
        try {
            assert.equal(first.length, 32);
            assert.deepEqual(first, second);
            first.fill(0);
            assert.ok(second.some(byte => byte !== 0), "one visit cannot erase the other visit's copy");
        } finally {
            first.fill(0);
            second.fill(0);
        }
        throw new Error("fixture capture failed");
    }), /fixture capture failed/);
    assert.throws(() => scan!.copyKey("fixture"), /scope mismatch/);
});

test("expanded URL redaction retains endpoint paths and request-local privacy flags", () => {
    const id = randomBytes(20).toString("base64url");
    const base = "https://vendor.test";
    assert.equal(retainExpandedIdentityEndpoint("/v2/collect?visitor_id=" + id + "&rdp=1", base), base + "/v2/collect?rdp=1");
    for (const path of ["/v2/cookie-sync/", "/collector/uid/"]) {
        assert.equal(retainExpandedIdentityEndpoint(base + path + id), base + path + "_redacted_");
        assert.equal(sanitizeRuntimeGraphUrl(base + path + id), base + path + "_redacted_");
    }
});

test("Microsoft UET vid matches a persisted _uetvid cookie in the existing visit pair", async () => {
    const page = "https://publisher.test/";
    const endpoint = "https://bat.bing.com/action/0";
    const id = randomBytes(16).toString("hex");
    const qualifiedUrl = endpoint + "?ti=7&vid=" + id;
    const urls = [
        qualifiedUrl,
        qualifiedUrl + "&vid=" + id,
        "https://bat.bing.com.evil.test/action/0?vid=" + id,
        "https://bat.bing.com/bat.js?vid=" + id,
    ];
    const metadata = randomBytes(16).toString("hex");
    const cookieValue = [id.slice(0, 8), id.slice(8, 12), id.slice(12, 16), id.slice(16, 20), id.slice(20)].join("-") + "|" + metadata;
    const cookie = { name: "_uetvid", domain: "publisher.test", path: "/", value: cookieValue };
    await LocalGpcIdentityScan.run("fixture", async scan => {
        const visits = (["pre_consent", "gpc"] as const).map(scenario => {
            const lane = scenario === "gpc" ? "gpc_observation" : "runtime_evidence";
            const builder = new RuntimeEvidenceGraphBuilder({ scanId: "fixture", captureId: "fixture:" + lane,
                mode: "project", scenario, browserVersion: "fixture", startedAt: new Date(Date.now() - 1000).toISOString() }, scan);
            const event = (method: string, body: Record<string, unknown>) => builder.handle("main", method, body);
            event("Page.frameNavigated", { frame: { id: "frame", loaderId: "loader", url: page } });
            event("Runtime.executionContextCreated", { context: { id: 1, auxData: { isDefault: true, frameId: "frame" } } });
            for (const name of [cookie.name, "_pubcid"])
                builder.probe("main", 1, { operation: "js_set", name, cookieLine: name + "=; Path=/",
                    identityValue: cookieValue, success: true, stack: ["https://bat.bing.com/bat.js"] });
            for (const [i, url] of urls.entries()) {
                const requestId = "uet-" + i;
                event("Network.requestWillBeSent", { requestId, frameId: "frame", loaderId: "loader", documentURL: page,
                    timestamp: 1 + i / 100, wallTime: Date.now() / 1000 + 0.1, type: "Image", request: { url, method: "GET" } });
                if (i !== 1) event("Network.requestWillBeSentExtraInfo", { requestId, headers: scenario === "gpc" ? { "Sec-GPC": "1" } : {} });
                event("Network.responseReceived", { requestId, timestamp: 1.1, hasExtraInfo: true, response: { url, status: 204, fromDiskCache: i === 1 } });
                event("Network.responseReceivedExtraInfo", { requestId, headers: {} });
            }
            builder.snapshot([cookie, { ...cookie, name: "_pubcid" }]);
            builder.identity!.bind(graphIdentity("main", "document", "frame", "loader"), page, 3_000, true);
            const graph = builder.finish();
            const visit = builder.identity!.finish(graph)!;
            assert.equal(visit.matchCoverage?.verifiedRequestCandidates, 1);
            assert.equal(visit.flows.length, 1);
            const flow = visit.flows[0]!;
            assert.equal(flow.sourceKey, "_uetvid");
            assert.equal(flow.destinationDomain, "bat.bing.com");
            assert.equal(flow.via, "query");
            assert.equal(flow.sourceTiming, "observed_by_request");
            assert.equal(visit.writes.find(row => row.evidenceId === flow.sourceEvidenceId)?.storageArea, "cookie");
            for (const value of [id, cookieValue, metadata]) assert.ok(!JSON.stringify({ graph, visit }).includes(value));
            const beacons = visit.beaconRequests!;
            assert.equal(beacons.length, 2);
            const cached = beacons.find(row => row.evidenceId !== flow.evidenceId)!;
            assert.equal(cached.secGpc, "unknown");
            assert.equal(cached.httpStatus, null);
            const paired = beacons.find(row => row.evidenceId === flow.evidenceId)!;
            assert.equal(paired.secGpc, scenario === "gpc" ? "1" : "absent");
            assert.equal(paired.httpStatus, 204);
            assert.deepEqual(paired.fields, { endpoint: "microsoft_uet", query: { adStorage: "absent", eventType: "absent", clickId: "absent" } });
            return flow;
        });
        assert.equal(visits[0]!.tokenId, visits[1]!.tokenId);
    });
    for (const url of [qualifiedUrl, urls[1]!, endpoint + "?vid=unknown", endpoint + "?vid=" + "a".repeat(2049)]) {
        const safe = retainBeaconRequestUrl(url);
        assert.ok(!safe.includes(id) && !safe.includes("a".repeat(2049)));
        assert.deepEqual(inspectGpcRequestQualification(safe), inspectGpcRequestQualification(url));
    }
    assert.equal(new URL(retainBeaconRequestUrl(qualifiedUrl)).searchParams.get("ti"), "7");
});
test("an unavailable or partial Prebid API is distinct from a successful empty read", t => {
    const win: {
        pbjs?: Record<string, unknown>;
    } = {};
    t.after(() => Reflect.deleteProperty(globalThis, "window"));
    Object.defineProperty(globalThis, "window", { configurable: true, value: win });
    assert.equal(readPrebidIdentity().status, "not_available");
    assert.equal(readPrebidIdentity().reason,"api_missing");
    win.pbjs = {};
    assert.equal(readPrebidIdentity().reason,"methods_missing");
    win.pbjs = { getUserIdsAsEids: () => [] };
    assert.equal(readPrebidIdentity().status, "partial");
    win.pbjs.getUserIds = () => ({});
    assert.deepEqual(readPrebidIdentity(), { status: "observed", reason:"observed", configured: [], ids: [] });
    win.pbjs.getUserIds = () => { throw Error("unavailable"); };
    assert.equal(readPrebidIdentity().status, "partial");
});
test("retained sync redirects redact query-only relative locations and opaque path values", () => {
    const id = randomBytes(20).toString("base64url");
    for (const url of ["https://vendor.test/match/" + id, "https://vendor.test/match?uid=" + id]) {
        assert.ok(!retainedIdentityEndpoint(url).includes(id));
        assert.ok(!sanitizeRuntimeGraphUrl(url)?.includes(id));
    }
    assert.equal(retainedIdentityEndpoint("?uid=" + id, "https://vendor.test/match"), "https://vendor.test/match");
    assert.equal(retainedIdentityEndpoint("/products", "https://vendor.test/"), "/products");
});
test("vendor cookie returns require the exact wire signal, observed setter and unblocked inclusion", () => {
    const value = randomBytes(24).toString("hex"), host = "doubleclick.net", url = "https://" + host + "/";
    for (const condition of ["sent", "blocked", "signal_missing", "different_value"]) {
        const builder = new RuntimeEvidenceGraphBuilder({ scanId: "fixture", captureId: "fixture:gpc_observation", scenario: "gpc", mode: "project",
            browserVersion: "fixture", startedAt: new Date(Date.now() - 1000).toISOString() }, true);
        const key: Buffer = Reflect.get(builder, "valueKey"), keyHex = key.toString("hex"), key64 = key.toString("base64");
        const cookie = { name: "_sharedid", domain: host, path: "/", value };
        for (const [i, requestId] of ["set", "return"].entries()) {
            const request = { requestId, frameId: "frame", loaderId: "loader", documentURL: url, timestamp: 1 + i / 10, request: { method: "GET", url } };
            builder.handle("main", "Network.requestWillBeSent", request);
            builder.handle("main", "Network.requestWillBeSentExtraInfo", { requestId, headers: condition === "signal_missing" ? {} : { "Sec-GPC": "1" },
                associatedCookies: i ? [{ cookie: { ...cookie, value: condition === "different_value" ? "unrelated-random-value" : value }, blockedReasons: condition === "blocked" ? ["UserPreferences"] : [] }] : [] });
            builder.handle("main", "Network.responseReceivedExtraInfo", { requestId, headers: i ? {} : { "set-cookie": "_sharedid=" + value + "; Path=/" }, blockedCookies: [] });
            builder.handle("main", "Network.responseReceived", { requestId, hasExtraInfo: true, timestamp: 1 + i / 10 + 0.01, response: { url, status: 200 } });
        }
        builder.snapshot([cookie]);
        builder.identity!.bind(graphIdentity("main", "document", "frame", "loader"), url, 2000, true);
        const graph = builder.finish(), visit = builder.identity!.finish(graph)!;
        assert.equal(visit.flows.some(f => f.returnedToVendor), condition === "sent", condition);
        assert.ok(key.every(byte => byte === 0), "visit key erased at finalization");
        const serialized = JSON.stringify({ graph, visit });
        for (const secret of [value, keyHex, key64])
            assert.ok(!serialized.includes(secret));
    }
});

test("local identity retention keeps late cookie, storage, and request proof within the existing graph cap", async () => {
    await LocalGpcIdentityScan.run("fixture", async scan => {
        const url = "https://doubleclick.net/";
        const cookieId = randomBytes(24).toString("hex");
        const storageId = randomBytes(24).toString("hex");
        const cookie = { name: "_sharedid", domain: "doubleclick.net", path: "/", value: cookieId };
        const builder = new RuntimeEvidenceGraphBuilder({ scanId: "fixture", captureId: "fixture:gpc_observation", scenario: "gpc",
            mode: "project", browserVersion: "fixture", startedAt: new Date(Date.now() - 1000).toISOString() }, scan);
        const event = (method: string, body: Record<string, unknown>) => builder.handle("main", method, body);
        event("Page.frameNavigated", { frame: { id: "frame", loaderId: "loader", url } });
        event("Runtime.executionContextCreated", { context: { id: 1, auxData: { isDefault: true, frameId: "frame" } } });
        for (let n = 1; n <= 480; n++) {
            const requestId = "asset-" + n;
            const asset = url + "assets/" + "image-".repeat(32) + n + ".png";
            event("Network.requestWillBeSent", { requestId, frameId: "frame", loaderId: "loader",
                documentURL: url, timestamp: 1 + n / 1000, type: "Image", request: { url: asset, method: "GET" },
                initiator: {type: "script", stack: {callFrames: Array.from({length: 12}, (_, index) => ({
                    url: asset, scriptId: String(n), lineNumber: index,
                }))}} });
            event("Network.responseReceived", { requestId, timestamp: 1 + n / 1000, hasExtraInfo: false, response: { url: asset, status: 200 } });
        }
        const requests = [
            { id:"set", suffix:"cookie/start", setCookie:"_sharedid=" + cookieId + "; Path=/", associatedCookies:[] },
            { id:"return", suffix:"cookie/end", associatedCookies:[{ cookie, blockedReasons:[] }] },
            { id:"visitor", suffix:"match?uid=" + storageId, associatedCookies:[] },
        ];
        builder.probe("main", 1, { operation:"setItem", storageType:"localStorage", name:"fixture_id",
            identityValue:storageId, success:true, stack:[url + "writer.js"] });
        for (const [index, request] of requests.entries()) {
            const requestId = request.id, target = url + request.suffix, timestamp = 1.5 + index / 100;
            event("Network.requestWillBeSent", { requestId, frameId:"frame", loaderId:"loader", documentURL:url,
                timestamp, type:"Fetch", request:{url:target, method:"GET"} });
            event("Network.requestWillBeSentExtraInfo", {requestId, headers:{"Sec-GPC":"1"}, associatedCookies:request.associatedCookies});
            event("Network.responseReceived", {requestId, timestamp, hasExtraInfo:true, response:{url:target,status:200}});
            event("Network.responseReceivedExtraInfo", {requestId, headers:request.setCookie ? {"Set-Cookie":request.setCookie} : {}});
        }
        builder.snapshot([cookie]);
        builder.probe("main", 1, {operation:"snapshot", storageType:"localStorage", name:"fixture_id", identityValue:storageId, success:true});
        builder.identity!.bind(graphIdentity("main", "document", "frame", "loader"), url, 3_000, true);
        const graph = builder.finish();
        const visit = builder.identity!.finish(graph)!;
        assert.ok(graph.coverage.droppedNodes > 0);
        assert.ok(Buffer.byteLength(JSON.stringify(graph)) <= RUNTIME_EVIDENCE_GRAPH_LIMITS.bytes);
        assert.ok(verifyRuntimeEvidenceGraph(graph, {scenario:"gpc",scanId:"fixture",sha256:s=>createHash("sha256").update(s).digest("hex")}).graph);
        assert.ok(visit.flows.some(row=>row.returnedToVendor && row.sourceKey === "_sharedid"));
        assert.ok(visit.flows.some(row=>row.via === "query" && row.destinationDomain === "doubleclick.net"));
        assert.ok(visit.writes.some(row=>row.writerScriptUrl === url + "writer.js"));
        for (const raw of [cookieId, storageId]) assert.ok(!JSON.stringify({graph,visit}).includes(raw));
    });
});

test("beacon query evidence distinguishes bounded coverage, conflicting values and UET's no-click sentinel", () => {
    const uet = "https://bat.bing.com/action/0?";
    const google = "https://www.google.com/pagead/1p-user-list/1234567?";
    const secret = randomBytes(16).toString("hex");
    assert.deepEqual(readBeaconFields(uet + "asc=D&evt=pageLoad&msclkid=" + secret + "-1")?.query,
        {adStorage:"denied", eventType:"page_load", clickId:"present"});
    assert.deepEqual(readBeaconFields(uet + "asc=D&asc=G&evt=" + secret + "&msclkid=N")?.query,
        {adStorage:"unrecognized", eventType:"unrecognized", clickId:"absent"});
    assert.deepEqual(readBeaconFields(google + "rdp=1&rdp=0&npa=0&ltd=")?.query, {rdp:"unrecognized", npa:"off", ltd:"unrecognized"});
    for (const extra of ["x".repeat(8300), "x=0&".repeat(257)])
        assert.equal(readBeaconFields(uet + extra)?.query, null);
    for (const url of [uet.replace(".com/", ".com.evil/"), google.replace("/1p-user-list/", "/other/"), uet.replace("https:", "http:")])
        assert.equal(readBeaconFields(url), undefined);
    for (const url of [uet + "vid=" + secret + "&msclkid=" + secret + "&evt=" + secret + "&asc=" + secret,
        google + "cid=" + secret + "&npa=" + secret + "&rdp=1"]) {
        assert.ok(!JSON.stringify(readBeaconFields(url)).includes(secret));
        const retained = retainBeaconRequestUrl(url);
        assert.ok(!retained.includes(secret));
        assert.deepEqual(inspectGpcRequestQualification(retained), inspectGpcRequestQualification(url));
    }
});
