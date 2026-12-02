import { readBoundedProtocolJson } from "@certscore/vendor-resolver";
import type { NetworkEvent } from "@certscore/contracts";

export function isMetaPixel(url: URL) {
    return url.protocol === "https:" && !url.port && !url.username && !url.password &&
        (url.hostname === "www.facebook.com" || url.hostname === "facebook.com") && /^\/tr\/?$/.test(url.pathname);
}

type Fields = NonNullable<NetworkEvent["metaPixel"]>;
/** Inspect only existing wire bytes. Duplicate keys and incomplete envelopes cannot establish absence. */
export function readMetaPixel(url: URL, method: string, body: string | null | undefined, contentType: string) {
    if (!isMetaPixel(url) || !["GET","POST"].includes(method)) return;
    const form = /^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(contentType);
    const coverage: Fields["coverage"] = url.href.length > 8192 || (body?.length ?? 0) > 32768 ? "truncated" :
        method === "POST" && body === undefined ? "unavailable" : body && !form ? "unsupported_body" : "inspected";
    const fields = new URLSearchParams(coverage === "truncated" ? "" : url.search);
    if (coverage === "inspected" && body) for (const [key,value] of new URLSearchParams(body)) fields.append(key,value);
    const complete = coverage === "inspected" && fields.size <= 256;
    const one = (...keys: string[]) => {
        const values = keys.flatMap(key => fields.getAll(key));
        return !complete || values.length > 1 ? null : values[0];
    };
    // A nested user-data envelope is not an inspected flat field list.
    const nested = one("ud");
    let userData: Record<string, unknown> | undefined;
    if (typeof nested === "string" && nested.length <= 4096) {
        try {
            const data = readBoundedProtocolJson(nested, fields.size);
            if (data && typeof data === "object" && !Array.isArray(data)) userData = data;
        } catch { /* Unsupported or duplicate user fields stay unknown. */ }
    }
    const advanced = (key: string) => {
        if (!fields.has("ud")) return one(key);
        if (!userData || fields.has(key)) return null;
        const value = userData[key.slice(3,-1)];
        return typeof value === "string" || value === undefined ? value : null;
    };
    const present = (value: string | null | undefined) => value === undefined ? "absent" : value ? "present" : "unknown";
    const ev = one("ev"), ldu = one("dpo","data_processing_options");
    const fbp = one("fbp"), fbc = one("fbc");
    const safe: Fields = {
        coverage: fields.size > 256 ? "truncated" : coverage,
        event: ev === undefined ? "absent" : !ev ? "unknown" : ev === "PageView" ? "page_view" : ev === "ViewContent" ? "view_content" :
            ev === "Purchase" ? "purchase" : ev === "Lead" ? "lead" : "other",
        ldu: ldu === undefined ? "absent" : ldu === "[]" ? "explicit_empty" : ldu && /^(?:ldu|\["ldu"\])$/i.test(ldu) ? "declared" : "unknown",
        fbp: present(fbp), fbc: present(fbc), emailField: present(advanced("ud[em]")), phoneField: present(advanced("ud[ph]")),
    };
    return {safe, fbp, fbc, via: (key: string) => url.searchParams.has(key) ? "query" as const : "body" as const};
}
