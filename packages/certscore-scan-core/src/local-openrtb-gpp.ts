import type { NetworkEvent } from "@certscore/contracts";
import { decodeGppRequest, isIndexExchangeCollection, isRubiconExchangeCollection, ProtocolLimitError, readBoundedProtocolJson } from "@certscore/vendor-resolver";

/** Reuse the captured POST bytes. Only two reviewed OpenRTB routes and typed results leave this reader. */
export function localOpenRtbGpp(url: URL, body: string | null | undefined): NetworkEvent["localBodyGpp"] {
    if (url.username || url.password || !(isIndexExchangeCollection(url) || isRubiconExchangeCollection(url))) return;
    if (!body) return { coverage: "body_unavailable" };
    if (url.href.length > 8192 || body.length > 32768 || Buffer.byteLength(body) > 32768) return { coverage: "limited" };
    try {
        const root = readBoundedProtocolJson(body, url.searchParams.size);
        if (!root || typeof root !== "object" || Array.isArray(root)) return { coverage: "unsupported" };
        const regs = root.regs;
        if (regs !== undefined && (!regs || typeof regs !== "object" || Array.isArray(regs))) return { coverage: "unsupported" };
        const fields = new URLSearchParams();
        for (const key of ["gpp", "gpp_sid"]) {
            if (!regs || !Object.hasOwn(regs, key)) continue;
            const value = regs[key];
            fields.set(key, key === "gpp_sid" && Array.isArray(value) && value.every(n => typeof n === "number" && Number.isSafeInteger(n)) ?
                value.join(",") : typeof value === "string" && key === "gpp" ? value : "[invalid]");
        }
        const decoded = decodeGppRequest(fields);
        const query = url.searchParams;
        const conflict = fields.size > 0 && ["gpp", "gpp_sid"].some(k => query.has(k) &&
            (query.getAll(k).length !== 1 || query.get(k) !== fields.get(k)));
        return { coverage: conflict ? "query_body_disagreement" : "inspected", decoded };
    } catch (error) { return { coverage: error instanceof ProtocolLimitError ? "limited" : "unsupported" }; }
}
