import type { GpcIdentityVisit } from "@certscore/contracts";

type Beacon = NonNullable<GpcIdentityVisit["beaconRequests"]>[number];
const audiencePath = /^\/pagead\/1p-user-list\/\d+\/?$/;
const googleHost = /(?:^|\.)(?:google\.com|google-analytics\.com|doubleclick\.net|googlesyndication\.com)$/;

export function beaconEndpoint(url: URL, sanitized = false) {
    if (url.protocol !== "https:" || url.port || url.username || url.password) return;
    if (url.hostname === "bat.bing.com" && url.pathname === "/action/0") return "microsoft_uet";
    if ((audiencePath.test(url.pathname) || sanitized && /^\/pagead\/1p-user-list\/_redacted_\/?$/.test(url.pathname)) && googleHost.test(url.hostname)) return "google_remarketing";
}

/** Read only the query on these two browser endpoints. Never return wire values. */
export function readBeaconFields(raw: string): Beacon["fields"] | undefined {
    if (!raw.includes("/action/0") && !raw.includes("/pagead/1p-user-list/")) return;
    const bounded = raw.length <= 8192;
    // An oversized query can still identify its endpoint, but cannot establish an absent field.
    const head = bounded ? raw : raw.slice(0, 8192);
    if (!bounded && !/[?#]/.test(head)) return;
    if (!URL.canParse(head)) return;
    const url = new URL(head);
    const endpoint = beaconEndpoint(url);
    if (!endpoint) return;
    if (!bounded || url.searchParams.size > 256) return { endpoint, query: null };
    function one(key: string) {
        const values = url.searchParams.getAll(key);
        return values.length > 1 ? null : values[0];
    }
    if (endpoint === "microsoft_uet") {
        const asc = one("asc"), evt = one("evt"), click = one("msclkid");
        return { endpoint, query: {
            adStorage: asc === undefined ? "absent" : asc === "G" ? "granted" : asc === "D" ? "denied" : "unrecognized",
            eventType: evt === undefined ? "absent" : evt === "pageLoad" ? "page_load" : evt === "custom" ? "custom" : "unrecognized",
            clickId: click === undefined || click === "N" ? "absent" :
                click && /^[a-f\d]{32}(?:-[01])?$/i.test(click) ? "present" : "unrecognized",
        } };
    }
    function flag(key: string) {
        const value = one(key);
        return value === undefined ? "absent" : value === "1" ? "on" : value === "0" ? "off" : "unrecognized";
    }
    return { endpoint, query: { rdp: flag("rdp"), npa: flag("npa"), ltd: flag("ltd") } };
}
