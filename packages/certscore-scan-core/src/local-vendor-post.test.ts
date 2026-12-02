import {LocalGpcIdentityScan} from "./local-gpc-identity-scan";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import test from "node:test";
import {readLocalVendorPost,readRedditSessionJson,redditDigestCandidatesFromText,redditDigestTokens,redditDigestTokenFromText} from "./local-vendor-post";
import {matchRedditDigestVariants,redditDigestVariants} from "./reddit-id-digests";

test("Reddit POST processing fields distinguish LDU, absence, ambiguity, and incomplete bodies", () => {
    const url=new URL("https://alb.reddit.com/rp");
    const read=(body:string|null|undefined,type:string,query="")=>{
        const sample=readLocalVendorPost(new URL(url.href+query),"POST",body,type);
        assert.ok(sample?.kind==="reddit_pixel");
        return sample.processing;
    };
    assert.deepEqual(read("event=PageVisit&dpm=LDU&dpcc=US&dprc=US-CA","text/plain"),
        {event:"page_visit",dpm:"ldu",dpcc:"US",dprc:"CA"});
    assert.equal(read('{"dpm":["LDU"]}',"application/json")?.dpm,"ldu");
    assert.equal(read("dpm=LDU","text/plain","?dpm=LDU")?.dpm,"duplicate");
    assert.equal(read("event=Purchase","text/plain")?.dpm,"absent");
    assert.equal(read(undefined,"text/plain")?.dpm,"unknown");
    assert.equal(read("dpm=fixture-private","text/plain")?.dpm,"unrecognized");
});

test("Reddit session JSON inspects nested string values under other keys",()=>{
    const input="fixture-uuid-value-8371", other="fixture-other-value-3760";
    const token="scan-"+"a".repeat(32);
    const hash=(value:string)=>{assert.equal(value,input);return token;};
    const nested=readRedditSessionJson(JSON.stringify([{uuid:other,otherKey:[input],_rdt_uuid:other}]),hash);
    assert.equal(nested.shape,"array");
    assert.deepEqual(nested.tokens,new Set([token]));
    assert.equal(readRedditSessionJson(JSON.stringify(input),hash).tokens.size,0);
    assert.equal(readRedditSessionJson(JSON.stringify([input]),hash).tokens.size,0);
    assert.deepEqual(readRedditSessionJson(`{"id":"${input}","id":"${other}"}`,hash),{shape:"not_json_or_unsupported",tokens:new Set()});
    assert.deepEqual(readRedditSessionJson(undefined,hash),{shape:"unavailable",tokens:new Set()});
});

test("Reddit digest comparisons normalize full hex and Base64 digests",()=>{
    const input="fixture-reddit-source-37", tokenize=(value:string)=>value;
    const tokens=redditDigestTokens(input,tokenize);
    for(const algorithm of ["md5","sha1","sha256","sha512"] as const){
        const digest=createHash(algorithm).update(input).digest();
        assert.equal(redditDigestTokenFromText(digest.toString("hex").toUpperCase(),tokenize),tokens.get(algorithm));
        assert.equal(redditDigestTokenFromText(digest.toString("base64"),tokenize),tokens.get(algorithm));
        assert.equal(redditDigestTokenFromText(digest.toString("base64url"),tokenize),tokens.get(algorithm));
    }
    const truncated=createHash("sha256").update(input).digest("hex").slice(0,32);
    assert.ok(![...tokens.values()].includes(redditDigestTokenFromText(truncated,tokenize)!));
    assert.equal(redditDigestTokenFromText("not-a-full-digest",tokenize),undefined);
});

test("Reddit digest variants check common normalization and leading or trailing parts",()=>{
    const source=" 1234567890123.AB014882-F7C7-4442-821D-A40B84CD4480 ";
    const variants=redditDigestVariants(encodeURIComponent(source));
    const normalized=source.trim().replace(/-/g,"").toLowerCase();
    const match=(text:string)=>matchRedditDigestVariants(redditDigestCandidatesFromText(text),variants);
    const sha256=createHash("sha256").update(normalized).digest("hex");
    const steps=["url_decode","trim","remove_uuid_hyphens","lowercase"];
    assert.deepEqual(match(sha256.toUpperCase()),[{algorithm:"sha256",normalization:steps,part:"full"}]);
    assert.deepEqual(match(sha256.slice(0,20)),[{algorithm:"sha256",normalization:steps,part:"prefix"}]);
    assert.deepEqual(match(Buffer.from(sha256,"hex").subarray(-12).toString("base64url")),
        [{algorithm:"sha256",normalization:steps,part:"suffix"}]);
    assert.deepEqual(match(Buffer.from(sha256,"hex").toString("base64url").slice(0,19)),
        [{algorithm:"sha256",normalization:steps,part:"prefix"}]);
    assert.deepEqual(match(sha256.slice(5,26)),[]);
    assert.deepEqual(match(sha256.slice(0,7)),[]);
});

test("Reddit session encoding checks accept strict single decodes only",()=>{
    const input="fixture/ID+ 🙂", token="scan-"+"b".repeat(32);
    const tokenize=(value:string)=>value===input ? token : "nonmatch";
    const url=encodeURIComponent(input);
    const padded=Buffer.from(input).toString("base64");
    const urlSafe=Buffer.from(input).toString("base64url");
    const nested=readRedditSessionJson(JSON.stringify({uuid:url, more:[padded,urlSafe]}),tokenize);
    assert.deepEqual(nested.encodings,{url:new Set([token]),base64:new Set([token])});
    assert.deepEqual(readRedditSessionJson(url,tokenize).encodings?.url,new Set([token]));
    assert.deepEqual(readRedditSessionJson(JSON.stringify(padded),tokenize).encodings?.base64,new Set([token]));
    assert.equal(readRedditSessionJson(url.replace("%20","+"),tokenize).encodings?.url.has(token),true);
    const invalid=readRedditSessionJson(JSON.stringify([padded+"==","//8=", "%GG",encodeURIComponent(url)]),tokenize);
    assert.deepEqual(invalid.encodings?.base64,new Set());
    assert.equal(invalid.encodings?.url.has(token),false);
    assert.equal(readRedditSessionJson('{"duplicate":1,"duplicate":2}',tokenize).encodings,undefined);
});

test("Reddit field identity and provenance are redacted across query, form and JSON",()=>{
    const raw="private-fixture-id-8f13";
    const url=new URL("https://alb.reddit.com/rp.gif?uuid="+raw);
    const read=(body:string|undefined,mime:string)=>readLocalVendorPost(url,"POST",body,mime);
    const both=read(JSON.stringify({click_id:raw}),"application/json");
    assert.ok(both?.kind==="reddit_pixel");
    assert.deepEqual([both.uuid,both.clickId,both.queryFields,both.bodyFields],["present","present",["uuid"],["click_id"]]);
    assert.ok(!JSON.stringify(both).includes(raw));
    const duplicate=read("uuid="+raw+"&click_id=","application/x-www-form-urlencoded");
    assert.ok(duplicate?.kind==="reddit_pixel");
    assert.deepEqual([duplicate.uuid,duplicate.clickId],["duplicate","empty"]);
    for(const [body,mime] of [[undefined,"text/plain"],['{"click_id":"a","click_id":"b"}',"application/json"],["opaque","application/octet-stream"]] as const){
        const out=read(body,mime);assert.ok(out?.kind==="reddit_pixel");
        assert.equal(out.clickId,"unknown");assert.notEqual(out.coverage,"complete");
    }
    for(const host of ["https://alb.reddit.com.evil.test/rp","https://alb.reddit.com/other"]) assert.equal(readLocalVendorPost(new URL(host),"POST",null,""),undefined);
});

test("Google CCM on either visit retains only enumerated flags; ambiguity and incomplete reads stay visible",()=>{
    const url=new URL("https://pagead2.googlesyndication.com/ccm/collect?npa=1&gcd=private-bits");
    const read=(body:string)=>readLocalVendorPost(url,"POST",body,"text/plain");
    const a=read("us_privacy=1YYN&gcs=G100&rdp=0");
    assert.ok(a?.kind==="google_ads_ccm");
    assert.deepEqual([a.npa,a.rdp,a.ltd,a.gcs,a.gcd,a.saleOptOut,a.gpp],["on","off","absent","G100","present","yes","absent"]);
    assert.ok(!JSON.stringify(a).includes("private-bits"));
    const bad=read("npa=0&us_privacy=junk");assert.ok(bad?.kind==="google_ads_ccm");
    assert.deepEqual([bad.npa,bad.saleOptOut],["duplicate","unrecognized"]);
    const big=read("x".repeat(32769));assert.ok(big?.kind==="google_ads_ccm");
    assert.deepEqual([big.coverage,big.rdp,big.npa],["limited","unknown","on"]);
    assert.equal(readLocalVendorPost(url,"OPTIONS",null,""),undefined);
});

test("Reddit UUID tokens compare exact values only inside a live scan scope", async ()=>{
    const url=new URL("https://alb.reddit.com/rp");
    const inspect=(uuid:string,sign:(v:string)=>ReturnType<LocalGpcIdentityScan["tokenFor"]>)=>{
        const fact=readLocalVendorPost(url,"POST",JSON.stringify({uuid}),"application/json",sign);
        assert.ok(fact?.kind==="reddit_pixel");
        return fact.uuidToken;
    };
    const value="Private-fixture-12345";
    let expired:(v:string)=>ReturnType<LocalGpcIdentityScan["tokenFor"]>;
    const a=await LocalGpcIdentityScan.run("first",async scan=>{
        const sign=(v:string)=>scan.tokenFor("first",v); expired=sign;
        const first=inspect(value,sign);assert.ok(first);
        assert.deepEqual(inspect(value,sign),first);
        assert.notEqual(inspect(value.toLowerCase(),sign)?.id,first.id);
        const query=new URL(url+"?uuid="+encodeURIComponent(value));
        const form=readLocalVendorPost(query,"POST","event=x","text/plain",sign);
        assert.ok(form?.kind==="reddit_pixel");assert.deepEqual(form.uuidToken,first);
        for(const body of ["uuid=second",undefined]){
            const fact=readLocalVendorPost(query,"POST",body,"text/plain",sign);
            assert.ok(fact?.kind==="reddit_pixel");assert.equal(fact.uuidToken,undefined);
        }
        assert.ok(!JSON.stringify(first).includes(value));
        assert.throws(()=>scan.tokenFor("wrong",value));
        return first;
    });
    assert.throws(()=>expired(value));
    await LocalGpcIdentityScan.run("second",async scan=>{
        const second=inspect(value,v=>scan.tokenFor("second",v));
        assert.notEqual(second?.id,a.id);assert.notEqual(second?.scopeRef,a.scopeRef);
    });
});
