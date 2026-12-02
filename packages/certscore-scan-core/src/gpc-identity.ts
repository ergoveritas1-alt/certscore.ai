import { isMetaPixel, readMetaPixel } from "./gpc-meta-pixel.js";
import { beaconEndpoint, readBeaconFields } from "./gpc-beacon-fields.js";
import { createHmac } from "node:crypto";
import { gpcIdentityVisitSchema, identityNames, redditDigestAlgorithms, redditUuidCookieName, type GpcIdentityVisit, type NetworkEvent, type RuntimeEvidenceGraph, type RuntimeGraphNode } from "@certscore/contracts";
import { additionalFlowIdentityFields, flowIdentityFields, flowSyncPath, identityFlowPathValues, opaqueIdentityPathValues, redirectQueryIdentityFields } from "@certscore/contracts";
import { isAdvertisingIdentityValue, resolveCanonicalVendor } from "@certscore/vendor-resolver";
import { isHashableRedditUuid, readRedditSessionJson, redditDigestCandidatesFromText, redditDigestTokenFromText, redditDigestTokens } from "./local-vendor-post.js";
import {matchRedditDigestVariants, redditDigestVariants, type RedditDigestCandidates} from "./reddit-id-digests.js";
import {isRedditPixelScript, redditCookieUuidComponent} from "./reddit-uuid-trace.js";
type Source = GpcIdentityVisit["idModules"][number]["source"];

const redirectIdentityFields = [...flowIdentityFields, ...redirectQueryIdentityFields];

/** Both URLs belong to a browser-confirmed redirect. Keep only exact equality of reviewed ID fields. */
export function hasRedirectQueryIdentityMatch(from: string, to: string) {
    if (from.length > 8192 || to.length > 8192 || !URL.canParse(from) || !URL.canParse(to)) return false;
    const first = new URL(from), second = new URL(to);
    if (first.protocol !== "https:" || second.protocol !== "https:" || first.hostname === second.hostname) return false;
    const values = (url: URL) => redirectIdentityFields.flatMap(field => {
        const matches = url.searchParams.getAll(field);
        const value = matches[0];
        return matches.length === 1 && value && /^[a-z0-9.-]{16,128}$/i.test(value) &&
            new Set(value.toLowerCase()).size >= 8 && isAdvertisingIdentityValue(field, value) ? [value] : [];
    });
    const sent = new Set(values(first));
    return sent.size > 0 && values(second).some(value => sent.has(value));
}
type Via = GpcIdentityVisit["flows"][number]["via"];
type Witness = {
    token: string;
    via: Via;
    sourceCookie?: "_uetvid" | "_fbp" | "_fbc";
};
const knownKey = (value: unknown): value is typeof identityNames[number] => identityNames.some(name => name === value);
const syncPath = /^\/(?:usersync|setuid|getuid|match|cm)(?:\/|$)/i;
const bidPath = /\/(?:openrtb2?\/auction|openrtb|auction|bid)\/?$/i;
const flowHeaders = ["x-user-id", "x-sharedid", "x-visitor-id", "x-device-id", "x-client-id"];
const widerFields = [...flowIdentityFields, ...additionalFlowIdentityFields];
const safeProtocol = (url: URL) => ["http:", "https:"].includes(url.protocol);
const isUetEvent = (url: URL) => url.origin === "https://bat.bing.com" && url.pathname === "/action/0";
const uetCookie = "_uetvid";
const uetVisitorId = /^[a-f0-9]{32}$/i;
export const redditScriptOrigin = "https://www.redditstatic.com";
const vendor = (host: string) => resolveCanonicalVendor({ type: "request", url: "https://" + host + "/", evidenceId: "identity-destination" }).observation?.vendor ?? null;
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
function writerUrl(input?: string) {
    if (!input)
        return null;
    try {
        const u = new URL(input);
        if (safeProtocol(u))
            return u.origin + (/^\/[a-zA-Z_-]{1,32}\.js$/.test(u.pathname) ? u.pathname : "");
    }
    catch { /* Inline scripts can lack a URL. */ }
    return null;
}

export function retainBeaconRequestUrl(input: string, base?: string) {
    if (!input.includes("?")) return input;
    try {
        const url = new URL(input, base);
        if (isMetaPixel(url)) return url.origin + url.pathname;
        const endpoint = beaconEndpoint(url);
        if (!endpoint) return input;
        const keys = endpoint === "microsoft_uet" ? ["vid", "msclkid", "asc", "evt"] : ["cid", "auid", "npa", "rdp", "ltd"];
        let changed = false;
        for (const key of keys) {
            const values = url.searchParams.getAll(key);
            const safe = values.map(value => {
                if (["vid", "msclkid", "cid", "auid"].includes(key))
                    return isAdvertisingIdentityValue(key, value) ? "_redacted_" : "";
                if (key === "asc" && ["D", "G"].includes(value) || key === "evt" && ["pageLoad", "custom"].includes(value) ||
                    ["rdp", "npa", "ltd"].includes(key) && ["0", "1"].includes(value)) return value;
                return "_unrecognized_";
            });
            if (safe.some((value, i) => value !== values[i])) {
                changed = true;
                url.searchParams.delete(key);
                for (const value of safe) url.searchParams.append(key, value);
            }
        }
        return changed ? url.href : input;
    } catch {
        return input;
    }
}
/** Executed at the existing main-document checkpoint. Only reviewed names and bounded ID primitives cross CDP. */
export function readPrebidIdentity(wideCoverage = false) {
    const api = (window as any).pbjs;
    const names: Record<string, Source> = { sharedid: "sharedid", pubcid: "sharedid", "sharedid.org": "sharedid", "pubcid.org": "sharedid",
        idl_env: "liveramp", liverampid: "liveramp", "liveramp.com": "liveramp", id5id: "id5", "id5-sync.com": "id5", uid2: "uid2", "uidapi.com": "uid2" };
    const source = (k: unknown) => typeof k === "string" && k.length <= 64 && Object.hasOwn(names, k.toLowerCase()) ? names[k.toLowerCase()] : undefined;
    const ids: {
        source: Source;
        value: string;
        unrecognized?: true;
    }[] = [];
    const configured: Source[] = [];
    if (!api) return {status: "not_available", reason:"api_missing", configured, ids} as const;
    let partial = false, succeeded = 0;
    const add = (s: Source | undefined, id: unknown, unrecognized?: true) => {
        if (s && typeof id === "string" && id.length && id.length <= 1024 && ids.length < 64)
            ids.push({ source: s, value: id, ...(unrecognized ? { unrecognized } : {}) });
        else if (s)
            partial = true;
    };
    try {
        const cfg = api.getConfig("userSync")?.userIds;
        if (Array.isArray(cfg))
            for (const item of cfg.slice(0, 32)) {
                const s = source(item?.name);
                if (s && !configured.includes(s))
                    configured.push(s);
            }
    }
    catch { /* ID getters have independent coverage. */ }
    try {
        const eids = api.getUserIdsAsEids();
        if (Array.isArray(eids)) {
            succeeded++;
            partial ||= eids.length > 32;
            for (const eid of eids.slice(0, 32))
                if (Array.isArray(eid?.uids)) {
                    partial ||= eid.uids.length > 16;
                    const known = source(eid.source);
                    const other = wideCoverage && typeof eid.source === "string" && /^[a-z0-9][a-z0-9_.-]{0,95}$/i.test(eid.source) ? eid.source.toLowerCase() : undefined;
                    for (const uid of eid.uids.slice(0, 16))
                        add(known ?? other, uid?.id, !known && other ? true : undefined);
                }
        }
    }
    catch { /* Missing or throwing getter. */ }
    try {
        const raw = api.getUserIds();
        if (raw && typeof raw === "object" && !Array.isArray(raw) && typeof raw.then !== "function") {
            succeeded++;
            for (const k of ["sharedid", "pubcid", "idl_env", "id5id", "uid2"]) {
                const v = raw[k];
                if (v != null)
                    add(source(k), typeof v === "string" ? v : v.id ?? v.uid);
            }
        }
    }
    catch { /* Missing or throwing getter. */ }
    const reason = succeeded === 2 && !partial ? "observed" : succeeded ? "partial" :
        !("getUserIdsAsEids" in Object(api)) && !("getUserIds" in Object(api)) ? "methods_missing" : "call_failed_or_unsupported";
    return { reason, status: !succeeded ? "not_available" : succeeded === 2 && !partial ? "observed" : "partial", configured, ids } as const;
}
export class GpcIdentityCollector {
    private checkpoint?: {
        documentRef: string;
        domain: string;
        ms: number;
        settled: boolean;
    };
    private prebid?: {
        status: GpcIdentityVisit["prebidStatus"];
        reason?: GpcIdentityVisit["prebidReadbackReason"];
        configured: Source[];
        ids: Map<Source, Set<string>>;
    };
    private readonly prebidTokens = new Map<Source, Set<string>>();
    private readonly requests = new Map<string, Witness[]>();
    private readonly storage = new Map<string, string[]>();
    private readonly storageSnapshots = new Map<string, string[]>();
    private readonly redditCookieTokens = new Map<string, string>();
    private readonly redditCookieComponentTokens = new Map<string, string>();
    private readonly redditPixelReviews = new Map<string, "reviewed" | "different_build">();
    private readonly redditSessionJson = new Map<string, ReturnType<typeof readRedditSessionJson>>();
    private readonly redditCookieDigests = new Map<string, {
        source: ReturnType<typeof redditDigestTokens>; variants: ReturnType<typeof redditDigestVariants>;
    }>();
    private readonly redditPostDigests = new Map<string, {
        source: ReturnType<typeof redditDigestTokens>; digest?: string;
        variants: ReturnType<typeof redditDigestVariants>; candidates: RedditDigestCandidates;
    }>();
    get scanScoped() { return !!this.scopeRef; }
    private readonly beacons = new Map<string, Pick<NonNullable<GpcIdentityVisit["beaconRequests"]>[number], "fields" | "secGpc">>();
    observeBeacon(request: RuntimeGraphNode, url: string, signal: unknown) {
        if (this.beacons.size >= 32 || !this.checkpoint || request.sessionId !== "main" ||
            request.documentId !== this.checkpoint.documentRef || request.observedAtMs > this.checkpoint.ms) return;
        const fields = readBeaconFields(url);
        if (fields) this.beacons.set(request.id, { fields, secGpc:
            signal === undefined ? "unknown" : signal === null ? "absent" : signal === "1" ? "1" : "unrecognized" });
    }
    private readonly wire = new Set<string>();
    constructor(private readonly key: Buffer, private readonly scopeRef?: string, readonly wideCoverage = false) { }
    private hash(value: string) { return createHmac("sha256", this.key).update(value).digest("hex"); }
    private redditToken(value: string) { return "scan-" + this.hash(value).slice(0, 32); }
    observeRedditPixelSource(requestEvidenceId: string, review: "reviewed" | "different_build") {
        this.redditPixelReviews.set(requestEvidenceId, review);
    }
    observeRedditPostUuid(tokenId: string, value: string) {
        if (!this.scopeRef || this.redditPostDigests.size >= 32 || this.redditPostDigests.has(tokenId)) return;
        const tokenize = (text: string) => this.redditToken(text);
        this.redditPostDigests.set(tokenId, {source: redditDigestTokens(value, tokenize),
            digest: redditDigestTokenFromText(value, tokenize), variants: redditDigestVariants(value),
            candidates: redditDigestCandidatesFromText(value)});
    }
    observeRedditWrite(area: "cookie" | "sessionStorage", nodeId: string, value: unknown) {
        if (!this.scopeRef) return;
        const token = (text: string) => this.redditToken(text);
        if (area === "sessionStorage" && this.redditSessionJson.size < 16)
            this.redditSessionJson.set(nodeId, readRedditSessionJson(value, token));
        if (area === "cookie" && this.redditCookieTokens.size < 16 && isHashableRedditUuid(value) && value.length <= 1024) {
            this.redditCookieTokens.set(nodeId, token(value));
            const component = redditCookieUuidComponent(value);
            if (component) this.redditCookieComponentTokens.set(nodeId, token(component));
            this.redditCookieDigests.set(nodeId, {source: redditDigestTokens(value, token), variants: redditDigestVariants(value)});
        }
    }
    private tokens(value: unknown, uetSource = false) {
        if (typeof value !== "string" || value.length < 16 || value.length > 1024)
            return [];
        const variants = new Set([value]);
        try {
            variants.add(decodeURIComponent(value));
        }
        catch { /* Literal value only. */ }
        if (uetSource) {
            // UET can append insights metadata after a pipe and omit UUID hyphens on the wire.
            for (const text of [...variants]) {
                const id = text.split("|", 1)[0]!.replace(/-/g, "");
                if (uetVisitorId.test(id)) variants.add(id.toLowerCase());
            }
        }
        for (const text of [...variants]) {
            if (/^[a-zA-Z0-9+/_=-]{20,}$/.test(text)) {
                const bytes = Buffer.from(text, "base64");
                const base64 = text.replace(/-/g,"+").replace(/_/g,"/");
                if (base64 !== bytes.toString("base64") && base64 !== bytes.toString("base64").replace(/=+$/,"")) continue;
                const decoded = bytes.toString("utf8");
                if (/^[\x20-\x7e]+$/.test(decoded))
                    variants.add(decoded);
            }
        }
        for (const text of [...variants])
            if (text.startsWith("{"))
                try {
                    const obj = record(JSON.parse(text));
                    for (const field of ["id", "uid"])
                        if (typeof obj[field] === "string")
                            variants.add(obj[field]);
                }
                catch { /* Unsupported encoding. */ }
        return [...variants].filter(v => {
            if (v.length < 16) return false;
            const counts = new Map<string, number>();
            for (const character of v) counts.set(character, (counts.get(character) ?? 0) + 1);
            let entropy = 0;
            for (const count of counts.values()) {
                const frequency = count / v.length;
                entropy -= frequency * Math.log2(frequency);
            }
            return entropy >= 3;
        }).map(v => this.hash(v));
    }
    bind(documentRef: string, url: string, ms: number, settled: boolean) {
        this.checkpoint = { documentRef, domain: new URL(url).hostname, ms, settled };
    }
    readback(data: Omit<ReturnType<typeof readPrebidIdentity>,"reason"> & {reason?:GpcIdentityVisit["prebidReadbackReason"]}) {
        const ids = new Map<Source, Set<string>>();
        let status = data.status;
        for (const row of data.ids.slice(0, 64)) {
            const source = row.unrecognized ? "eid-" + this.hash("prebid-source:" + row.source).slice(0, 32) : row.source;
            if (!ids.has(source) && ids.size >= 16) {
                status = "partial";
                continue;
            }
            const set = ids.get(source) ?? new Set<string>();
            const raw = this.hash(row.value);
            if (set.has(raw)) continue;
            set.add(raw);
            const variants = this.prebidTokens.get(source) ?? new Set<string>();
            for (const token of this.tokens(row.value)) variants.add(token);
            this.prebidTokens.set(source, variants);
            ids.set(source, set);
        }
        this.prebid = { status, reason:status === "partial" ? "partial" : data.reason, configured: data.configured, ids };
    }
    storageValue(nodeId: string, name: unknown, value: unknown, snapshot = false): boolean {
        const inventory = this.wideCoverage && snapshot ? this.storageSnapshots : this.storage;
        const limit = !this.wideCoverage ? 128 : snapshot
            ? 128 - this.storage.size : Math.min(64, 128 - this.storageSnapshots.size);
        if ((!this.wideCoverage && !knownKey(name)) || (!inventory.has(nodeId) && inventory.size >= limit))
            return false;
        const tokens = this.tokens(value, name === uetCookie);
        if (!tokens.length) return false;
        inventory.set(nodeId, tokens);
        return true;
    }
    private snapshotTokens(nodeId: string) {
        return (this.wideCoverage ? this.storageSnapshots : this.storage).get(nodeId) ?? [];
    }
    hasSnapshotCandidate(nodeId: string) { return this.snapshotTokens(nodeId).length > 0; }
    hasRequestCandidate(nodeId: string) { return Boolean(this.requests.get(nodeId)?.length); }
    request(id: string, request: Record<string, unknown>, redirected: boolean) {
        if (this.requests.size >= 48 || typeof request.url !== "string" || request.url.length > 8192)
            return;
        let url: URL;
        try {
            url = new URL(request.url);
        }
        catch {
            return;
        }
        const sync = syncPath.test(url.pathname);
        const expanded = !!this.scopeRef;
        if (!expanded && !sync && !bidPath.test(url.pathname))
            return;
        const rows: Witness[] = [];
        const seen = this.wideCoverage ? new Set<string>() : undefined;
        const add = (v: unknown, via: Via, sourceCookie?: Witness["sourceCookie"]) => {
            if (rows.length >= 32)
                return;
            for (const token of this.tokens(v)) {
                if (rows.length >= 32) break;
                const key = via + token + (sourceCookie ?? "");
                if (seen?.has(key)) continue;
                seen?.add(key);
                rows.push({ token, via, sourceCookie });
            }
        };
        const via = (place: "query" | "path") => redirected ? "redirect" : place;
        if (expanded) {
            if (isMetaPixel(url)) {
                const headers = record(request.headers);
                const type = Object.entries(headers).find(([key]) => key.toLowerCase() === "content-type")?.[1];
                const data = typeof request.postData === "string" ? request.postData : request.hasPostData ? undefined : null;
                const meta = readMetaPixel(url, String(request.method), data, String(type ?? ""));
                if (meta) for (const field of ["fbp","fbc"] as const) {
                    add(meta[field], meta.via(field), field === "fbp" ? "_fbp" : "_fbc");
                }
            }
            if (isUetEvent(url)) {
                const values = url.searchParams.getAll("vid");
                if (values.length === 1 && isAdvertisingIdentityValue("vid", values[0])) {
                    const vid = values[0].replace(/-/g, "");
                    add(uetVisitorId.test(vid) ? vid.toLowerCase() : values[0], via("query"), uetCookie);
                }
            }
            const reviewedFields = this.wideCoverage ? widerFields : flowIdentityFields;
            const fields = flowSyncPath.test(url.pathname) ? [...reviewedFields, "id"] : reviewedFields;
            for (const field of fields) {
                const values = url.searchParams.getAll(field);
                if (values.length === 1) add(values[0], via("query"));
            }
            for (const value of identityFlowPathValues(url.pathname).slice(0, 16)) add(value, via("path"));
            if (this.wideCoverage)
                for (const value of opaqueIdentityPathValues(url.pathname).slice(0, 16)) add(value, via("path"));
        } else if (sync) {
            for (const field of ["uid", "id", "user_id", "partner_uid"]) {
                const values = url.searchParams.getAll(field);
                if (values.length === 1) add(values[0], redirected ? "redirect" : "query");
            }
            const pathId = url.pathname.split("/");
            if (pathId.length === 3)
                add(pathId[2], redirected ? "redirect" : "path");
        }
        let form = false, plain = false;
        for (const [header, value] of Object.entries(record(request.headers)).slice(0, 64)) {
            const name = header.toLowerCase();
            if ((expanded ? flowHeaders : flowHeaders.slice(0, 2)).includes(name) ||
                (this.wideCoverage && name.startsWith("x-")))
                add(value, "header");
            if (expanded && name === "content-type" && typeof value === "string") {
                form = /^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(value);
                plain = /^text\/plain(?:\s*;|$)/i.test(value);
            }
        }
        if ((request.method === "POST" || this.wideCoverage && (request.method === "PATCH" || request.method === "PUT")) &&
            typeof request.postData === "string" && request.postData.length <= 32768) {
            if (form) {
                const body = new URLSearchParams(request.postData);
                const fields = this.wideCoverage ? [...new Set(body.keys())].slice(0, 48) : flowIdentityFields;
                for (const field of fields) {
                    const values = body.getAll(field);
                    if (values.length === 1) add(values[0], "body");
                }
            } else
            try {
                const body = record(JSON.parse(request.postData));
                const user = record(body.user);
                if (expanded)
                    for (const field of flowIdentityFields) {
                        add(body[field], "body");
                        add(user[field], "body");
                    }
                add(user.id, "body");
                add(user.buyeruid, "body");
                for (const eids of [user.eids, record(user.ext).eids])
                    if (Array.isArray(eids))
                        for (const eid of eids.slice(0, 16))
                            if (Array.isArray(eid?.uids))
                                for (const u of eid.uids.slice(0, 8))
                                    add(u?.id, "body");
                if (this.wideCoverage) {
                    const fields: Array<{ value: unknown; depth: number }> = [{ value: body, depth: 0 }];
                    for (let i = 0; i < fields.length && rows.length < 32; i++) {
                        const { value, depth } = fields[i]!;
                        if (typeof value === "string") add(value, "body");
                        else if (value && typeof value === "object" && depth < 5)
                            for (const child of Object.values(value).slice(0, 64 - fields.length))
                                fields.push({ value: child, depth: depth + 1 });
                    }
                }
            }
            catch { if (this.wideCoverage && plain) add(request.postData.trim(), "body"); }
        }
        if (!expanded || rows.length) this.requests.set(id, rows);
    }
    verifiedWire(id: string) { this.wire.add(id); }
    finish(graph: RuntimeEvidenceGraph,
        networkEvents: readonly Pick<NetworkEvent, "localVendorPost" | "sharedRequestId" | "eventId">[] = []): GpcIdentityVisit | undefined {
        const check = this.checkpoint;
        if (!check)
            return;
        const nodes = new Map(graph.nodes.map(n => [n.id, n]));
        const redditPosts: Array<{networkEvidenceId: string; tokenId: string; graphId: string; at: number}> = [];
        if (this.scopeRef && (this.redditSessionJson.size || this.redditCookieDigests.size || this.redditPixelReviews.size)) {
            for (const event of networkEvents) {
                if (redditPosts.length === 32) break;
                const post = event.localVendorPost;
                if (post?.kind !== "reddit_pixel" || !post.uuidToken || post.uuidToken.scopeRef !== this.scopeRef ||
                    !event.sharedRequestId || !/^net_\d+$/.test(event.eventId)) continue;
                const node = nodes.get(event.sharedRequestId);
                if (node?.kind !== "request" || node.sessionId !== "main" || node.documentId !== check.documentRef ||
                    node.hostname !== "alb.reddit.com" || node.method !== "POST" || node.observedAtMs > check.ms) continue;
                redditPosts.push({networkEvidenceId: event.eventId, tokenId: post.uuidToken.id, graphId: node.id, at: node.observedAtMs});
            }
        }
        const incoming = new Map<string, RuntimeEvidenceGraph["edges"]>();
        const response = new Map<string, RuntimeGraphNode>();
        const included = new Map<string, RuntimeGraphNode[]>();
        for (const edge of graph.edges) {
            const list = incoming.get(edge.to) ?? [];
            list.push(edge);
            incoming.set(edge.to, list);
            if (edge.relation === "response_to")
                response.set(edge.from, nodes.get(edge.to)!);
            if (edge.relation === "cookie_included") {
                const rows = included.get(edge.to) ?? [];
                rows.push(nodes.get(edge.from)!);
                included.set(edge.to, rows);
            }
        }
        const parent = (id: string, relation: string) => { const e = incoming.get(id)?.find(e => e.relation === relation); return e && nodes.get(e.from); };
        const writes: GpcIdentityVisit["writes"] = [], flows: GpcIdentityVisit["flows"] = [];
        const sources: {
            tokens: string[];
            name: GpcIdentityVisit["flows"][number]["sourceKey"];
            domain: string | null;
            ref: string;
            cookie?: RuntimeGraphNode;
            at: number;
        }[] = [];
        const redditCookieWrites: NonNullable<GpcIdentityVisit["redditCookieWrites"]> = [];
        const redditSessionStorageWrites: Extract<NonNullable<GpcIdentityVisit["redditSessionStorageWrites"]>[number],
            {jsonComparison: unknown}>[] = [];
        const encodedMatches = (encodings: NonNullable<ReturnType<typeof readRedditSessionJson>["encodings"]>,
            targets: readonly string[]) => ({
            urlEncoded: targets.some(token => encodings.url.has(token)),
            base64Encoded: targets.some(token => encodings.base64.has(token)),
        });
        const digestMatches = (found: ReadonlySet<string>, sources: ReturnType<typeof redditDigestTokens>[]) =>
            redditDigestAlgorithms.filter(algorithm => sources.some(source => {
                const token = source.get(algorithm);
                return token !== undefined && found.has(token);
            }));
        const writeNames = new Map<string, GpcIdentityVisit["writes"][number]["name"]>(), tokenAliases = new Map<string, string>();
        const storageScope = (n: RuntimeGraphNode) => JSON.stringify([n.documentId, n.storageType, n.name]);
        const storageWrites = new Map<string, Map<string, RuntimeGraphNode>>();
        const cookieScope = (n: RuntimeGraphNode) => JSON.stringify([n.cookie?.name, n.cookie?.domain, n.cookie?.path, n.cookie?.hostOnly, n.cookie?.partitionKey]);
        for (const n of [...graph.nodes].sort((a, b) => a.observedAtMs - b.observedAtMs)) {
            const http = n.operation === "http_set", cookie = n.cookie;
            const res = http ? parent(n.id, "response_cookie_attempt") : undefined;
            const req = res ? parent(res.id, "response_to") : undefined;
            if ((http ? req : n)?.documentId !== check.documentRef || n.observedAtMs > check.ms)
                continue;
            if (!["setItem", "http_set", "js_set", "cookie_store_set"].includes(n.operation ?? ""))
                continue;
            const name = cookie?.name ?? n.name, domain = cookie?.domain ?? check.domain;
            const area = cookie ? "cookie" : n.storageType;
            if (area !== "cookie" && area !== "localStorage" && area !== "sessionStorage")
                continue;
            const scope = cookie ? cookieScope(n) : storageScope(n);
            const script = parent(n.id, cookie ? "script_cookie_attempt" : "script_storage_operation");
            const tokenId = this.redditCookieTokens.get(n.id);
            const json = this.redditSessionJson.get(n.id);
            if (tokenId || json) {
                const evidence = {domain, evidenceId: n.id, msFromVisitStart: n.observedAtMs,
                    writerScriptUrl: writerUrl(script?.url)};
                if (tokenId && cookie?.name === redditUuidCookieName)
                    redditCookieWrites.push({...evidence, name: redditUuidCookieName, tokenId});
                if (json && area === "sessionStorage" && script?.url?.startsWith(redditScriptOrigin + "/")) {
                    const inspectable = json.shape === "object" || json.shape === "array";
                    const encodings = json.encodings;
                    const digests = json.digests;
                    const candidates = json.digestCandidates;
                    redditSessionStorageWrites.push({...evidence, jsonComparison: {shape: json.shape,
                        postMatches: inspectable ? redditPosts.map(post => ({
                            networkEvidenceId: post.networkEvidenceId, matched: json.tokens.has(post.tokenId),
                        })) : [], cookieMatched: null,
                        ...(encodings ? {encodingMatches: {
                            posts: redditPosts.map(post => ({
                                networkEvidenceId: post.networkEvidenceId, ...encodedMatches(encodings, [post.tokenId]),
                            })),
                            cookie: null,
                        }} : {}),
                        ...(digests ? {digestMatches: {
                            posts: redditPosts.flatMap(post => {
                                const proof = this.redditPostDigests.get(post.tokenId);
                                return proof ? [{networkEvidenceId: post.networkEvidenceId, algorithms: digestMatches(digests, [proof.source])}] : [];
                            }),
                            cookie: null,
                        }} : {}),
                        ...(candidates ? {digestVariantMatches: {
                            posts: redditPosts.flatMap(post => {
                                const proof = this.redditPostDigests.get(post.tokenId);
                                return proof ? [{networkEvidenceId: post.networkEvidenceId,
                                    matches: matchRedditDigestVariants(candidates, proof.variants)}] : [];
                            }),
                            cookie: null,
                        }} : {})}});
                }
            }
            if (!writeNames.has(scope) && writes.length < 32) {
                const label = knownKey(name) ? name : `key-${writes.length + 1}`;
                writeNames.set(scope, label);
                writes.push({ name: label, domain, storageArea: area, msFromVisitStart: n.observedAtMs,
                    writerScriptUrl: writerUrl(script?.url), writerDomain: res?.url ? new URL(res.url).hostname : null, evidenceId: n.id,
                    outcome: n.outcome === "blocked" || n.outcome === "native_call_returned" || n.outcome === "native_call_failed" ? n.outcome : "attempted" });
            }
            const label = knownKey(name) ? name : this.wideCoverage ? writeNames.get(scope) : undefined;
            if (!label || name === "_redacted_" || name === "unknown")
                continue;
            if (cookie && (n.outcome === "attempted" || n.outcome === "native_call_returned") && !cookie.identityRedacted && !cookie.partitionOpaque) {
                const snapshot = graph.nodes.find(s => s.operation === "snapshot" && s.cookie && cookieScope(s) === scope && s.valueHash &&
                    (s.valueHash === n.valueHash || this.storage.get(n.id)?.includes(s.valueHash)) && s.observedAtMs >= n.observedAtMs);
                if (snapshot?.valueHash && (n.operation !== "http_set" || parent(snapshot.id, "snapshot_confirms")?.id === n.id)) {
                    const tokens = this.snapshotTokens(snapshot.id);
                    if (tokens.length) sources.push({ tokens, name: label, domain, ref: n.id, cookie: n, at: n.observedAtMs });
                }
            }
            else if (!cookie && n.outcome === "native_call_returned") {
                const previous = storageWrites.get(scope) ?? new Map<string, RuntimeGraphNode>();
                for (const t of this.storage.get(n.id) ?? [])
                    previous.set(t, n);
                storageWrites.set(scope, previous);
            }
        }
        for (const n of graph.nodes)
            if (n.documentId === check.documentRef && n.operation === "snapshot") {
                const label = knownKey(n.name) ? n.name : this.wideCoverage ? writeNames.get(storageScope(n)) : undefined;
                if (!label) continue;
                const tokens = this.snapshotTokens(n.id);
                for (const t of tokens) {
                    const w = storageWrites.get(storageScope(n))?.get(t);
                    if (w && w.observedAtMs <= n.observedAtMs) {
                        sources.push({ tokens: [t], name: label, domain: check.domain, ref: w.id, at: w.observedAtMs });
                    }
                }
            }
        const cookieDigests = redditCookieWrites.flatMap(write => {
            const proof = this.redditCookieDigests.get(write.evidenceId);
            return proof ? [{write, ...proof}] : [];
        });
        const cookieVariants = cookieDigests.flatMap(({variants}) => variants);
        const redditUuidTrace = redditPosts.map(post => {
            const components = redditCookieWrites.filter(write => this.redditCookieComponentTokens.has(write.evidenceId));
            const caller = parent(post.graphId, "initiated_by");
            const asset = caller && isRedditPixelScript(caller.url) ? parent(caller.id, "loaded_resource") : undefined;
            const review = asset?.kind === "request" && asset.documentId === check.documentRef && asset.observedAtMs <= post.at &&
                isRedditPixelScript(asset.url) ? this.redditPixelReviews.get(asset.id) : undefined;
            return {networkEvidenceId: post.networkEvidenceId,
                comparedCookieWriteEvidenceIds: components.map(write => write.evidenceId),
                componentMatched: components.length ? components.some(write => this.redditCookieComponentTokens.get(write.evidenceId) === post.tokenId) : null,
                pixelScriptEvidenceId: review ? asset!.id : null,
                pixelScriptReview: review ?? "unavailable" as const};
        });
        const redditCookiePostHashMatches = redditPosts.flatMap(post => {
            const proof = this.redditPostDigests.get(post.tokenId);
            if (!proof || !cookieDigests.length) return [];
            return [{networkEvidenceId: post.networkEvidenceId, cookieWriteEvidenceIds: cookieDigests.map(({write}) => write.evidenceId),
                algorithms: digestMatches(new Set(proof.digest ? [proof.digest] : []), cookieDigests.map(({source}) => source)),
                variants: matchRedditDigestVariants(proof.candidates, cookieVariants)}];
        });
        for (const write of redditSessionStorageWrites) {
            const json = this.redditSessionJson.get(write.evidenceId);
            if (!json || !redditCookieWrites.length) continue;
            if (json.shape === "object" || json.shape === "array")
                write.jsonComparison.cookieMatched = redditCookieWrites.some(cookie => json.tokens.has(cookie.tokenId));
            if (write.jsonComparison.encodingMatches && json.encodings)
                write.jsonComparison.encodingMatches.cookie = encodedMatches(json.encodings, redditCookieWrites.map(cookie => cookie.tokenId));
            if (write.jsonComparison.digestMatches && json.digests && cookieDigests.length)
                write.jsonComparison.digestMatches.cookie = digestMatches(json.digests, cookieDigests.map(({source}) => source));
            if (write.jsonComparison.digestVariantMatches && json.digestCandidates && cookieDigests.length)
                write.jsonComparison.digestVariantMatches.cookie = matchRedditDigestVariants(json.digestCandidates, cookieVariants);
        }
        this.redditSessionJson.clear();
        this.redditCookieComponentTokens.clear();
        this.redditPixelReviews.clear();
        this.redditCookieDigests.clear();
        this.redditPostDigests.clear();
        const ids = this.prebid?.ids ?? new Map<Source, Set<string>>();
        const issuer: Record<string, string> = { sharedid: "sharedid.org", liveramp: "liveramp.com", id5: "id5-sync.com", uid2: "uidapi.com" };
        for (const [name, set] of this.prebidTokens)
            if (set.size) sources.push({ tokens: [...set], name, domain: issuer[name] ?? null, ref: check.documentRef, at: check.ms });
        const beaconRequests: NonNullable<GpcIdentityVisit["beaconRequests"]> = [];
        let retainedRequestCandidates = 0, verifiedRequestCandidates = 0;
        for (const n of graph.nodes) {
            if (n.kind !== "request" || n.documentId !== check.documentRef || !n.hostname || n.observedAtMs > check.ms)
                continue;
            const beacon = this.beacons.get(n.id);
            if (beacon) {
                const res = response.get(n.id);
                const status = res && !res.fromCache && !res.fromServiceWorker && res.observedAtMs <= check.ms ? res.status : undefined;
                beaconRequests.push({ ...beacon, evidenceId: n.id, msFromVisitStart: n.observedAtMs,
                    httpStatus: status && status >= 100 && status <= 599 ? status : null });
            }
            const matches = this.requests.get(n.id) ?? [];
            if (matches.length) retainedRequestCandidates++;
            if (!this.wire.has(n.id)) continue;
            const res = response.get(n.id);
            if (!res?.status || res.status < 200 || res.status >= 400 || res.fromCache || res.fromServiceWorker)
                continue;
            if (matches.length) verifiedRequestCandidates++;
            const dest = n.hostname;
            if (!matches.length && (!included.has(n.id) || graph.scenario !== "gpc"))
                continue;
            const sync = !!n.url && (this.scopeRef ? flowSyncPath : syncPath).test(new URL(n.url).pathname);
            for (const s of sources) {
                if (flows.length >= 32) break;
                const match = matches.find(m => s.tokens.includes(m.token) &&
                    (!m.sourceCookie || s.cookie?.cookie?.name === m.sourceCookie));
                const sent = s.cookie && (included.get(n.id) ?? []).find(c => c.valueHash && s.tokens.includes(c.valueHash) && cookieScope(c) === cookieScope(s.cookie!));
                const setterResponse = sent && s.cookie ? parent(s.cookie.id, "response_cookie_attempt") : undefined;
                const setterRequest = setterResponse && parent(setterResponse.id, "response_to");
                const owner = setterRequest && setterRequest.id !== n.id && setterRequest.hostname === dest && s.domain === dest ? vendor(dest) : null;
                const returned = Boolean(owner && n.observedAtMs >= s.at && graph.scenario === "gpc");
                if (!match && !returned)
                    continue;
                const token = match?.token ?? sent!.valueHash!;
                const tokenId = this.scopeRef ? "scan-" + token.slice(0, 32) : tokenAliases.get(token) ?? `id-${tokenAliases.size + 1}`;
                if (!this.scopeRef) tokenAliases.set(token, tokenId);
                if (flows.some(f => f.evidenceId === n.id && f.sourceEvidenceId === s.ref && f.tokenId === tokenId && f.sourceKey === s.name))
                    continue;
                flows.push({ tokenId, sourceKey: s.name, sourceOwnerDomain: s.domain, sourceEvidenceId: s.ref, destinationDomain: dest, destinationVendor: owner ?? vendor(dest),
                    ...(match?.sourceCookie === "_fbp" || match?.sourceCookie === "_fbc" ? {metaField: match.sourceCookie === "_fbp" ? "fbp" as const : "fbc" as const} : {}),
                    via: match?.via ?? "header", sourceTiming: n.observedAtMs >= s.at ? "observed_by_request" : "observed_later", msFromVisitStart: n.observedAtMs, evidenceId: n.id, syncEndpoint: sync, returnedToVendor: returned });
            }
        }
        return gpcIdentityVisitSchema.safeParse({ scope: "bounded_main_document_visit", coverage: "partial", documentRef: check.documentRef, graphSha256: graph.sourceHash,
            ...(this.scopeRef ? { tokenScopeRef: this.scopeRef, beaconRequests, redditCookieWrites, redditUuidTrace, redditCookiePostHashMatches, redditSessionStorageWrites } : {}),
            ...(this.wideCoverage ? { matchCoverage: {
                sourceCandidates: new Set(sources.map(s => s.ref + ":" + s.name)).size,
                requestCandidates: this.requests.size, retainedRequestCandidates, verifiedRequestCandidates,
            } } : {}),
            checkpointMs: check.ms, settleCompleted: check.settled, prebidReadbackReason: this.prebid ? this.prebid.reason : "checkpoint_unavailable", prebidStatus: this.prebid?.status ?? "not_available", configured: this.prebid?.configured ?? [],
            idModules: [...ids].map(([source, set]) => ({ source, count: set.size })), writes, flows }).data;
    }
}
