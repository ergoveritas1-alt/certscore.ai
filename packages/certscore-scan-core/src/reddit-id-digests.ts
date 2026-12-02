import {createHash} from "node:crypto";
import {redditDigestAlgorithms, type RedditDigestVariantMatch} from "@certscore/contracts";

type Steps = RedditDigestVariantMatch["normalization"];
type DigestVariant = Omit<RedditDigestVariantMatch, "part"> & {hex: string};
export type RedditDigestCandidates = {hex: Set<string>; base64: Set<string>};

const uuid = /^(\d{10,16}\.)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function redditDigestVariants(value: string): DigestVariant[] {
    const inputs = new Map<string, Steps>();
    const add = (text: string, steps: Steps) => {
        if (text && !inputs.has(text)) inputs.set(text, steps);
    };
    const addCase = (text: string, steps: Steps) => {
        add(text, steps);
        add(text.toLowerCase(), [...steps, "lowercase"]);
        add(text.toUpperCase(), [...steps, "uppercase"]);
    };
    const addInput = (text: string, steps: Steps) => {
        addCase(text, steps);
        const trimmed = text.trim();
        const trimmedSteps: Steps = trimmed === text ? steps : [...steps, "trim"];
        addCase(trimmed, trimmedSteps);
        const parsed = uuid.exec(trimmed);
        if (parsed) addCase((parsed[1] ?? "") + parsed[2]!.replace(/-/g, ""), [...trimmedSteps, "remove_uuid_hyphens"]);
    };
    addInput(value, []);
    if (/%[0-9a-f]{2}/i.test(value)) {
        try { addInput(decodeURIComponent(value), ["url_decode"]); } catch { /* Keep the original for invalid escapes. */ }
    }
    return [...inputs].flatMap(([text, normalization]) => redditDigestAlgorithms.map(algorithm => ({
        algorithm, normalization, hex: createHash(algorithm).update(text, "utf8").digest("hex"),
    })));
}

export function addRedditDigestCandidate(candidates: RedditDigestCandidates, text: string, bytes: Buffer | undefined) {
    if (/^[0-9a-f]{16,128}$/i.test(text)) candidates.hex.add(text.toLowerCase());
    if (bytes && bytes.length >= 8 && bytes.length <= 64) candidates.hex.add(bytes.toString("hex"));
    // A Base64 string can be clipped after encoding and cease to be canonical Base64.
    if (/^[a-z0-9+/_-]{12,86}={0,2}$/i.test(text) && !(/[-_]/.test(text) && /[+/]/.test(text)))
        candidates.base64.add(text.replace(/-/g, "+").replace(/_/g, "/"));
}

export function matchRedditDigestVariants(candidates: RedditDigestCandidates, variants: readonly DigestVariant[]): RedditDigestVariantMatch[] {
    const matches = new Map<string, RedditDigestVariantMatch>();
    for (const {algorithm, normalization, hex} of variants) {
        const add = (part: RedditDigestVariantMatch["part"]) => {
            const id = [algorithm, ...normalization, part].join("/");
            if (matches.size < 32) matches.set(id, {algorithm, normalization, part});
        };
        if (normalization.length && candidates.hex.has(hex)) add("full");
        for (const candidate of candidates.hex) {
            if (candidate.length >= hex.length) continue;
            if (hex.startsWith(candidate)) add("prefix");
            if (hex.endsWith(candidate)) add("suffix");
        }
        if (!candidates.base64.size) continue;
        const full = Buffer.from(hex, "hex").toString("base64");
        const unpadded = full.replace(/=+$/, "");
        for (const candidate of candidates.base64) {
            if (candidate.replace(/=+$/, "").length >= unpadded.length) continue;
            if (unpadded.startsWith(candidate)) add("prefix");
            if (full.endsWith(candidate) || unpadded.endsWith(candidate)) add("suffix");
        }
    }
    return [...matches.values()];
}
