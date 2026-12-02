/** Display projection only. Never rewrite the retained request used for source
 * hashes, endpoint qualification, consent signals or recipient attribution. */
export const EVIDENCE_REQUEST_URL_POLICY = "evidence_request_url.v1";

export function sanitizeEvidenceRequestPath(pathname: string): string {
  let previousIsIdentity = false;
  return pathname.split("/").map(part => {
    let decoded = part;
    try { for (let n = 0; n < 2; n++) { const next = decodeURIComponent(decoded); if (next === decoded) break; decoded = next; } }
    catch { return "_redacted_"; }
    const identityValue = previousIsIdentity;
    previousIsIdentity = /^(?:uid|uuid|dpuuid|userid|user_id|visitorid|visitor_id|email|token|sessionid|session_id)$/i.test(decoded);
    // Matrix parameters and Adobe-style key=value path segments carry values
    // just as query parameters do. Preserve the parameter names, never values.
    if (decoded.includes("=")) return decoded.replace(/([^/;&=]+)=([^;&]*)/g, (_all, key: string) =>
      `${/^[a-z0-9_.:-]{1,80}$/i.test(key) ? key : "parameter"}=[redacted]`);
    return identityValue || /@|[\u0000-\u001f\u007f]|\d{6,}/.test(decoded) || decoded.length > 80 ||
      /^[a-f0-9-]{24,}$/i.test(decoded) ? "_redacted_" : part;
  }).join("/").slice(0, 1000);
}

export function sanitizeEvidenceRequestUrl(value: unknown, options: {query?: "keys" | "marker" | "omit"} = {}): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol)) return undefined;
    const keys = [...new Set(url.searchParams.keys())].slice(0, 16)
      .map(key => /^[a-z0-9_.:-]{1,80}$/i.test(key) ? encodeURIComponent(key) : "parameter");
    const query = options.query === "omit" || !keys.length ? "" : options.query === "marker" ? "?redacted=1" :
      `?${keys.map(key => `${key}=[redacted]`).join("&")}`;
    return `${url.origin}${sanitizeEvidenceRequestPath(url.pathname)}${query}`.slice(0, 1800);
  } catch { return undefined; }
}

/** A retained sync destination can expose its endpoint shape without its identifier. */
export function retainedIdentityEndpoint(value:string, base?:string): string {
  if (!base && !/\/(?:usersync|setuid|getuid|match|cm)(?:[/?#]|$)/i.test(value)) return value;
  try {
    const u=new URL(value,base);
    if(!["http:", "https:"].includes(u.protocol) || !/^\/(?:usersync|setuid|getuid|match|cm)(?:\/|$)/i.test(u.pathname))return value;
    const parts=u.pathname.split("/");
    const pathId=parts.length===3 && parts[2]!.length>=16;
    if(!pathId && !["uid","id","user_id","partner_uid"].some(key=>u.searchParams.has(key)))return value;
    return u.origin+(pathId ? "/"+parts[1]+"/_redacted_" : u.pathname);
  } catch { return value; }
}

export const flowIdentityFields = ["uid", "user_id", "visitor_id", "partner_uid", "device_id", "sharedid"] as const;
export const additionalFlowIdentityFields = ["anonymous_id", "browser_id", "deviceid", "userid", "visitorid"] as const;
export const redirectQueryIdentityFields = ["cid", "li_adsId", "li_fat_id", "vid", "uuid", "d_uuid", "d_cid"] as const;
export const flowSyncPath = /\/(?:usersync|user[-_]sync|cookie[-_]?sync|setuid|getuid|match|cm)(?=\/|$)/i;
const namedIdentityPath = /\/(?:uid|user_id|visitor_id|partner_uid|device_id|sharedid)\/([^/]+)/gi;
const syncIdentityPath = /\/(?:usersync|user[-_]sync|cookie[-_]?sync|setuid|getuid|match|cm)\/([^/]+)$/i;
const possibleIdentity = (value: string) => value.length >= 16;
const opaqueIdentitySegment = /\/(?:[a-f0-9]{24,128}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})(?=\/|$)/gi;

export function identityFlowPathValues(path: string): string[] {
  const sync = path.match(syncIdentityPath);
  return [...path.matchAll(namedIdentityPath), ...(sync ? [sync] : [])]
    .map(match => match[1]!).filter(possibleIdentity);
}

/** Redact values for the added local flow fields while keeping the existing request classification inputs. */
export function retainExpandedIdentityEndpoint(value: string, base?: string): string {
  if (!base && !/[?]|\/(?:[a-f0-9-]{24,128}(?=\/|$)|(?:uid|user_id|visitor_id|partner_uid|device_id|sharedid|usersync|user[-_]sync|cookie[-_]?sync|setuid|getuid|match|cm)\/)/i.test(value)) return value;
  try {
    const url = new URL(value, base);
    if (!["http:", "https:"].includes(url.protocol)) return value;
    let changed = false;
    const redactPath = (match: string, id: string) => {
      if (!possibleIdentity(id)) return match;
      changed = true;
      return match.slice(0, -id.length) + "_redacted_";
    };
    url.pathname = url.pathname.replace(namedIdentityPath, redactPath).replace(syncIdentityPath, redactPath);
    url.pathname = url.pathname.replace(opaqueIdentitySegment, () => {
      changed = true;
      return "/_redacted_";
    });
    const keys = new Set<string>();
    const reviewed = new Set<string>();
    for (const [key, id] of url.searchParams) {
      const name = key.toLowerCase();
      if (possibleIdentity(id) && (flowIdentityFields.some(field => field === name) || additionalFlowIdentityFields.some(field => field === name) ||
          name === "id" && flowSyncPath.test(url.pathname))) keys.add(key);
      if (possibleIdentity(id) && redirectQueryIdentityFields.some(field => field.toLowerCase() === name)) reviewed.add(key);
    }
    if (!changed && !keys.size && !reviewed.size) return value;
    for (const key of keys) url.searchParams.delete(key);
    for (const key of reviewed) {
      const values = url.searchParams.getAll(key);
      url.searchParams.delete(key);
      // Keep the presence and multiplicity used by exact endpoint qualification.
      for (const id of values) url.searchParams.append(key, possibleIdentity(id) ? "_redacted_" : id);
    }
    return url.origin + url.pathname + url.search;
  } catch { return value; }
}

export function opaqueIdentityPathValues(path: string): string[] {
  return [...path.matchAll(opaqueIdentitySegment)].map(match => match[0].slice(1));
}
