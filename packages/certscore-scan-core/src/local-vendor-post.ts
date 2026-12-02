import {createHash} from "node:crypto";
import {redditDigestAlgorithms, redditUuidCookieName, type NetworkEvent, type RedditDigestAlgorithm, type RedditSessionJson} from "@certscore/contracts";
import {isAdvertisingIdentityValue, readBoundedProtocolJson, type ProtocolJson} from "@certscore/vendor-resolver";
import {addRedditDigestCandidate, type RedditDigestCandidates} from "./reddit-id-digests.js";

type Observation=NonNullable<NetworkEvent["localVendorPost"]>;
type Name=Observation["queryFields"][number];
const reddit:Name[]=["uuid","click_id","dpm","dpcc","dprc","event"];
const google:Name[]=["rdp","npa","ltd","us_privacy","gcs","gcd","gpp","gpp_sid"];
const invalid=Symbol("non-string field");

export function isHashableRedditUuid(value: unknown): value is string {
    return isAdvertisingIdentityValue("uuid", value) && !/[\uFFFD\uD800-\uDFFF]/u.test(value);
}

type Tokenize = (value: string) => string;
const digestByteLengths = new Set([16, 20, 32, 64]);
const digestToken = (hex: string, tokenize: Tokenize) => tokenize("reddit:digest:" + hex);

export function redditDigestTokens(value: string, tokenize: Tokenize): Map<RedditDigestAlgorithm, string> {
    return new Map(redditDigestAlgorithms.map(algorithm => [
        algorithm, digestToken(createHash(algorithm).update(value, "utf8").digest("hex"), tokenize),
    ]));
}

export function redditDigestTokenFromText(text: string, tokenize: Tokenize): string | undefined {
    return tokenFromDigestRepresentation(text, canonicalBase64Bytes(text), tokenize);
}

export function redditDigestCandidatesFromText(text: string): RedditDigestCandidates {
    const candidates = {hex: new Set<string>(), base64: new Set<string>()};
    addRedditDigestCandidate(candidates, text, canonicalBase64Bytes(text));
    return candidates;
}

function tokenFromDigestRepresentation(text: string, bytes: Buffer | undefined, tokenize: Tokenize): string | undefined {
    if (digestByteLengths.has(text.length / 2) && /^[0-9a-f]+$/i.test(text))
        return digestToken(text.toLowerCase(), tokenize);
    if (bytes && digestByteLengths.has(bytes.length)) return digestToken(bytes.toString("hex"), tokenize);
}

export function readRedditSessionJson(value: unknown, tokenize: (field: string) => string): {
    shape: RedditSessionJson["shape"]; tokens: Set<string>;
    encodings?: {url: Set<string>; base64: Set<string>};
    digests?: Set<string>;
    digestCandidates?: RedditDigestCandidates;
} {
    const tokens = new Set<string>();
    if (typeof value !== "string" || value.length > 1024) return {shape: "unavailable", tokens};
    const encodings = {url: new Set<string>(), base64: new Set<string>()};
    const digests = new Set<string>();
    const digestCandidates = {hex: new Set<string>(), base64: new Set<string>()};
    function inspectEncoding(text: string) {
        if (/%[a-f0-9]{2}/i.test(text)) {
            const forms = text.includes("+") ? [text, text.replace(/\+/g, " ")] : [text];
            for (const form of forms) {
                try {
                    const decoded = decodeURIComponent(form);
                    if (decoded !== text && isHashableRedditUuid(decoded)) encodings.url.add(tokenize(decoded));
                } catch { /* Reject malformed percent encoding. */ }
            }
        }
        const bytes = canonicalBase64Bytes(text);
        const base64 = bytes && decodeUtf8(bytes);
        if (base64 !== text && isHashableRedditUuid(base64)) encodings.base64.add(tokenize(base64));
        const token = tokenFromDigestRepresentation(text, bytes, tokenize);
        if (token) digests.add(token);
        addRedditDigestCandidate(digestCandidates, text, bytes);
    }
    let decoded: ProtocolJson;
    try {
        decoded = readBoundedProtocolJson(value, 0);
    } catch {
        // A malformed or over-limit JSON envelope cannot support a negative comparison.
        if (/^[\[{"]/.test(value.trimStart())) return {shape: "not_json_or_unsupported", tokens};
        inspectEncoding(value);
        return {shape: "not_json_or_unsupported", tokens, encodings, digests, digestCandidates};
    }
    function inspect(node: ProtocolJson, otherKey: boolean) {
        if (Array.isArray(node)) {
            for (const value of node) inspect(value, otherKey);
        } else if (node && typeof node === "object") {
            for (const [name, value] of Object.entries(node)) {
                inspect(value, name !== "uuid" && name !== redditUuidCookieName);
            }
        } else if (typeof node === "string") {
            if (otherKey && isHashableRedditUuid(node)) tokens.add(tokenize(node));
            inspectEncoding(node);
        }
    }
    inspect(decoded, false);
    if (decoded === null || typeof decoded === "boolean" || typeof decoded === "number") inspectEncoding(value);
    const shape = Array.isArray(decoded) ? "array" : decoded && typeof decoded === "object" ? "object" : "scalar";
    return {shape, tokens, encodings, digests, digestCandidates};
}

function canonicalBase64Bytes(text: string): Buffer | undefined {
    if (!/^[A-Za-z0-9+/_-]{4,}={0,2}$/.test(text) || (/[-_]/.test(text) && /[+/]/.test(text))) return;
    const normalized = text.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Buffer.from(normalized, "base64");
    const canonical = bytes.toString("base64");
    if (normalized !== canonical && normalized !== canonical.replace(/=+$/, "")) return;
    return bytes;
}

function decodeUtf8(bytes: Buffer): string | undefined {
    try {
        return new TextDecoder("utf-8", {fatal: true, ignoreBOM: true}).decode(bytes);
    } catch { return undefined; }
}

/** Only exact POST collectors, already-observed bytes, and reviewed top-level names.
 * All values stay ephemeral. Query positives remain visible if body inspection is partial. */
export function readLocalVendorPost(url:URL, method:string, body:string|null|undefined, contentType:string,
    tokenizeUuid?:(uuid:string)=>NonNullable<Extract<Observation,{kind:"reddit_pixel"}>["uuidToken"]>):Observation|undefined {
    if (method!=="POST" || url.username || url.password || url.hash) return;
    const isReddit=url.origin==="https://alb.reddit.com" && /^\/rp(?:\.gif)?$/.test(url.pathname);
    if (!isReddit && !(url.origin==="https://pagead2.googlesyndication.com" && url.pathname==="/ccm/collect")) return;
    const names=isReddit ? reddit : google;
    const values=new Map<Name,Array<string|typeof invalid>>();
    const queryFields:Name[]=[], bodyFields:Name[]=[];
    function add(name:string,value:unknown,where:Name[]) {
        const k=names.find(key=>key===name);
        if (!k) return;
        if (!where.includes(k)) where.push(k);
        const list=values.get(k) ?? [];
        if (k==="dpm" && Array.isArray(value) && value.length===1 && value[0]==="LDU") value="LDU";
        list.push(typeof value==="string" ? value : invalid);
        values.set(k,list);
    }
    let coverage:Observation["coverage"]="complete";
    if (url.href.length>8192 || url.searchParams.size>128) coverage="limited";
    else if (/%(?![a-f0-9]{2})/i.test(url.search)) coverage="invalid_query";
    else {
        for (const [key,value] of url.searchParams) add(key,value,queryFields);
        if (body===undefined) coverage="body_unavailable";
        else if (body) {
            const mime=contentType.split(";")[0]?.trim().toLowerCase();
            if (body.length>32768 || Buffer.byteLength(body)>32768) coverage="limited";
            else if ((!mime || mime==="text/plain" || mime==="application/json") && body.trimStart().startsWith("{")) {
                try {
                    const obj=readBoundedProtocolJson(body,url.searchParams.size);
                    if (!obj || typeof obj!=="object" || Array.isArray(obj)) coverage="unsupported_body";
                    else for (const k of names) if (Object.hasOwn(obj,k)) add(k,obj[k],bodyFields);
                } catch { coverage="unsupported_body"; }
            } else if ((!mime || mime==="text/plain" || mime==="application/x-www-form-urlencoded") &&
                !/[\r\n{}]/.test(body) && !/%(?![a-f0-9]{2})/i.test(body) && body.split("&").every(x=>x.includes("="))) {
                const form=new URLSearchParams(body);
                if (form.size+url.searchParams.size>128) coverage="limited";
                else for (const [key,value] of form) add(key,value,bodyFields);
            } else coverage="unsupported_body";
        }
    }
    function read<T extends string>(k:Name,classify:(value:string)=>T):T|"unrecognized"|"duplicate"|"absent"|"unknown" {
        const vs=values.get(k);
        if (!vs) return coverage==="complete" ? "absent" : "unknown";
        if (vs.length!==1) return "duplicate";
        const v=vs[0];
        return typeof v==="string" ? classify(v) : "unrecognized";
    }
    const common={coverage,queryFields,bodyFields};
    const id=(k:Name)=>read(k,v=>!v ? "empty" : isAdvertisingIdentityValue(k,v) ? "present" : "unrecognized");
    if (isReddit) {
        const uuid=id("uuid"), value=values.get("uuid")?.[0];
        // Compare exact decoded field values. Incomplete envelopes can hide duplicates;
        // malformed Unicode can collapse distinct inputs during UTF-8 encoding.
        const token=coverage==="complete" && uuid==="present" && isHashableRedditUuid(value)
            ? tokenizeUuid?.(value) : undefined;
        const eventNames = new Map<string,"page_visit"|"view_content"|"lead"|"purchase"|"sign_up">([
            ["pagevisit","page_visit"],["viewcontent","view_content"],["lead","lead"],["purchase","purchase"],["signup","sign_up"],
        ]);
        return {...common,kind:"reddit_pixel",uuid,clickId:id("click_id"),...(token ? {uuidToken:token} : {}),
            processing:{
                dpm:read("dpm",v=>v==="LDU" || v==='["LDU"]' ? "ldu" : "unrecognized"),
                dpcc:read("dpcc",v=>v==="US" ? "US" : /^[A-Z]{2}$/.test(v) ? "other" : "unrecognized"),
                dprc:read("dprc",v=>v==="CA" || v==="US-CA" ? "CA" : /^[A-Z0-9]{1,3}(?:-[A-Z0-9]{1,4})?$/.test(v) ? "other" : "unrecognized"),
                event:read("event",v=>v ? eventNames.get(v.replace(/_/g,"").toLowerCase()) ?? "other" : "unrecognized"),
            }};
    }
    const flag=(k:Name)=>read(k,v=>v==="1" ? "on" : v==="0" ? "off" : "unrecognized");
    const present=(k:Name)=>read(k,v=>v ? "present" : "empty");
    return {...common,kind:"google_ads_ccm",rdp:flag("rdp"),npa:flag("npa"),ltd:flag("ltd"),
        saleOptOut:read("us_privacy",v=>!/^1[YN-]{3}$/.test(v) ? "unrecognized" :
            v[2]==="Y" ? "yes" : v[2]==="N" ? "no" : "not_applicable"),
        gcs:read("gcs",v=>v==="G100" || v==="G101" || v==="G110" || v==="G111" ? v : "unrecognized"),
        gcd:present("gcd"),gpp:present("gpp"),gppSid:present("gpp_sid")};
}
