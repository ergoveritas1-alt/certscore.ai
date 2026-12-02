import {createHash} from "node:crypto";

export const redditPixelScript = "https://www.redditstatic.com/ads/pixel.js";
export const redditPixelScriptByteLimit = 131_072;

// Reviewed public build. Its cookie initializer writes timestamp.UUID and copies
// the component after the dot into the field used by the collection request.
const reviewedPixelSha256 = "9ad0b3f97c93681c269f8b1a92a7cd99aea0d1c91cb3122b4d2b728adca00b0f";

export function isRedditPixelScript(input: string | undefined): boolean {
    if (!input || !URL.canParse(input)) return false;
    const url = new URL(input);
    return !url.username && !url.password && url.origin + url.pathname === redditPixelScript;
}

export function reviewRedditPixelScript(body: Buffer): "reviewed" | "different_build" | undefined {
    if (!body.length || body.length > redditPixelScriptByteLimit) return;
    return createHash("sha256").update(body).digest("hex") === reviewedPixelSha256 ? "reviewed" : "different_build";
}

export function redditCookieUuidComponent(input: string): string | undefined {
    return /^\d{10,16}\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(input)?.[1];
}
