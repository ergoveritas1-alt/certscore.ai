import { ACTIVE_CONTENT_CSP_FALLBACKS, DOCUMENT_REFERRER_POLICIES, DOCUMENT_SECURITY_HEADER_LIMITS as limits,
  type DocumentSecurityHeaders } from "@certscore/contracts";
import { isIP } from "node:net";

type Captured = Extract<DocumentSecurityHeaders, { status: "captured" }>;
type CspFacts = Extract<Captured["contentSecurityPolicy"], { state: "parsed" }>["facts"];
type CspPolicy = CspFacts["policies"][number];
type HeaderState = "absent" | "empty" | "invalid" | "ambiguous" | "truncated";
type HeaderFacts<T> = { state: HeaderState } | { state: "parsed"; fieldCount: number; facts: T };

const headers = {
  contentSecurityPolicy: "content-security-policy",
  contentSecurityPolicyReportOnly: "content-security-policy-report-only",
  strictTransportSecurity: "strict-transport-security",
  referrerPolicy: "referrer-policy",
  xContentTypeOptions: "x-content-type-options",
  xFrameOptions: "x-frame-options",
  server: "server",
  xPoweredBy: "x-powered-by",
} as const;
const names: ReadonlySet<string> = new Set(Object.values(headers));
const scope = { version: "document_security_headers.v1" } as const;

/** Chromium's document response map preserves ordered duplicate field lines with LF separators. */
export function captureDocumentSecurityHeaders(source: unknown, response: { url: string; eligible: boolean; securityState?: string }): DocumentSecurityHeaders {
  if (!response.eligible) return { ...scope, status: "unattempted" };
  if (!source || typeof source !== "object" || Array.isArray(source)) return { ...scope, status: "failed" };
  const url = URL.parse(response.url);
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) return { ...scope, status: "failed" };
  const transport = url.protocol === "http:" ? "http" : isIP(url.hostname.replace(/^\[|\]$/g, "")) ? "ip_literal" :
    response.securityState === "secure" ? "https_secure" : "https_unverified";
  const selected = new Map<string, unknown>();
  for (const key of Object.keys(source)) {
    const name = key.toLowerCase();
    if (names.has(name)) selected.set(name, selected.has(name) ? null : (source as Record<string, unknown>)[key]);
  }
  return {
    ...scope, status: "captured",
    contentSecurityPolicy: parseHeader(selected, headers.contentSecurityPolicy, parseCsp),
    contentSecurityPolicyReportOnly: parseHeader(selected, headers.contentSecurityPolicyReportOnly, parseCsp),
    strictTransportSecurity: parseHeader(selected, headers.strictTransportSecurity, fields => {
      const facts = parseHsts(fields);
      return typeof facts === "string" ? facts : { ...facts, transport };
    }),
    referrerPolicy: parseHeader(selected, headers.referrerPolicy, parseReferrerPolicy),
    xContentTypeOptions: parseHeader(selected, headers.xContentTypeOptions, fields =>
      commaTokens(fields)[0]?.toLowerCase() === "nosniff" ? { effectiveValue: "nosniff" as const } : "invalid"),
    xFrameOptions: parseHeader(selected, headers.xFrameOptions, parseFrameOptions),
    server: parseHeader(selected, headers.server, parseVersionTokens),
    xPoweredBy: parseHeader(selected, headers.xPoweredBy, parseVersionTokens),
  };
}

function parseHeader<T extends object>(selected: ReadonlyMap<string, unknown>, name: string, parse: (fields: string[]) => T | HeaderState): HeaderFacts<T> {
  if (!selected.has(name)) return { state: "absent" };
  const value = selected.get(name);
  if (typeof value !== "string") return { state: "ambiguous" };
  if (value.length > limits.headerChars) return { state: "truncated" };
  if (/[\x00-\x08\x0b-\x1f\x7f]/.test(value)) return { state: "invalid" };
  const fields = value.split("\n").map(trimOws);
  if (fields.length > limits.fields) return { state: "truncated" };
  if (fields.every(field => !field)) return { state: "empty" };
  const facts = parse(fields);
  if (typeof facts === "string") return { state: facts };
  return { state: "parsed", fieldCount: fields.length, facts };
}

const trimOws = (value: string) => value.replace(/^[\t ]+|[\t ]+$/g, "");
const commaTokens = (fields: string[]) => fields.flatMap(field => field.split(",").map(trimOws));

const recognizedCspDirectives = new Set([
  ...Object.values(ACTIVE_CONTENT_CSP_FALLBACKS).flat(),
  "script-src-attr", "style-src-attr", "connect-src", "font-src", "img-src", "manifest-src", "media-src",
  "base-uri", "form-action", "frame-ancestors", "sandbox", "report-uri", "report-to", "fenced-frame-src",
  "upgrade-insecure-requests", "block-all-mixed-content", "trusted-types", "require-trusted-types-for",
]);
const ancestorSource = /^(?:'none'|'self'|[a-z][a-z0-9+.-]*:|(?:[a-z][a-z0-9+.-]*:\/\/)?(?:\*|(?:\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*)(?::(?:\*|[0-9]+))?)$/;

function parseCsp(fields: string[]): CspFacts | HeaderState {
  const entries = commaTokens(fields);
  if (entries.length > limits.policies) return "truncated";
  const policies: CspPolicy[] = [];
  for (const entry of entries) {
    const directives = new Map<string, string[]>();
    const pieces = entry.split(";");
    if (pieces.length > limits.directives) return "truncated";
    for (const part of pieces) {
      if (/[^\x00-\x7f]/.test(part)) continue;
      const [rawName = "", ...sources] = trimOws(part).split(/[\t ]+/);
      const name = rawName.toLowerCase();
      // Within a policy only the first occurrence of a directive is used.
      if (!recognizedCspDirectives.has(name) || directives.has(name)) continue;
      if (sources.length > limits.sources) return "truncated";
      directives.set(name, sources.map(source => source.toLowerCase()));
    }
    if (!directives.size) continue;
    const ancestors = directives.get("frame-ancestors");
    const allowedAncestors = ancestors?.filter(source => source.length <= limits.ancestorSourceChars && ancestorSource.test(source));
    policies.push({
      activeContent: {
        script: activeScope(directives, "script"), worker: activeScope(directives, "worker"),
        object: activeScope(directives, "object"), frame: activeScope(directives, "frame"), style: activeScope(directives, "style"),
      },
      sandboxBlocksScripts: directives.has("sandbox") && !directives.get("sandbox")!.includes("allow-scripts"),
      ...(ancestors && allowedAncestors ? { frameAncestors: {
        sources: [...new Set(allowedAncestors)], unrepresentedSources: ancestors.length !== allowedAncestors.length,
      } } : {}),
    });
  }
  return policies.length ? {
    policies,
    ignoredPolicies: entries.length - policies.length,
    effectiveActiveContentHostScope: {
      script: intersectHostScopes(policies, "script"), worker: intersectHostScopes(policies, "worker"),
      object: intersectHostScopes(policies, "object"), frame: intersectHostScopes(policies, "frame"), style: intersectHostScopes(policies, "style"),
    },
  } : "invalid";
}

function activeScope(directives: Map<string, string[]>, kind: keyof typeof ACTIVE_CONTENT_CSP_FALLBACKS): CspPolicy["activeContent"][typeof kind] {
  const directive = ACTIVE_CONTENT_CSP_FALLBACKS[kind].find(name => directives.has(name));
  if (!directive) return { hostScope: "http_and_https", wildcard: false };
  const sources = directives.get(directive)!;
  const wildcard = sources.some(source => /^\*$|^(?:https?:\/\/)?\*(?::(?:\*|[0-9]+))?(?:\/[^?#]*)?$/.test(source));
  const scriptLike = kind === "script" || kind === "worker";
  if (scriptLike && sources.includes("'strict-dynamic'")) {
    return { directive, hostScope: "delegated", wildcard };
  }
  if (sources.some(source => source === "*" || source === "http:" || /^http:\/\/\*:\*\/?$/.test(source))) {
    return { directive, hostScope: "http_and_https", wildcard };
  }
  if (sources.some(source => source === "https:" || /^https:\/\/\*:\*\/?$/.test(source))) {
    // An additional all-host source for HTTP's default port could widen this scope.
    if (sources.some(source => /^http:\/\/\*(?::[0-9]+)?(?:\/|$)/.test(source)))
      return { directive, hostScope: "port_or_path_limited", wildcard };
    return { directive, hostScope: "https", wildcard };
  }
  if (sources.some(source => /^http:\/\/\*\/?$/.test(source))) {
    return { directive, hostScope: "http_and_https_default_ports", wildcard };
  }
  if (sources.some(source => /^https:\/\/\*(?::443)?\/?$/.test(source)) &&
      !sources.some(source => /^http:\/\/\*(?::[0-9]+)?(?:\/|$)/.test(source))) {
    return { directive, hostScope: "https_default_port", wildcard };
  }
  if (scriptLike && sources.some(source => /^'(?:nonce-|sha(?:256|384|512)-)[a-z0-9+/_=-]+'$/.test(source))) {
    return { directive, hostScope: "delegated", wildcard };
  }
  return { directive, hostScope: wildcard ? "port_or_path_limited" : "restricted", wildcard };
}

function intersectHostScopes(policies: CspPolicy[], kind: keyof CspPolicy["activeContent"]): CspFacts["effectiveActiveContentHostScope"][typeof kind] {
  const scopes = new Set(policies.map(policy => policy.activeContent[kind].hostScope));
  if (scopes.has("restricted")) return "restricted";
  if (scopes.has("delegated") || scopes.has("port_or_path_limited")) return "unresolved";
  if (scopes.has("https_default_port") || (scopes.has("https") && scopes.has("http_and_https_default_ports"))) return "https_default_port";
  if (scopes.has("https")) return "https";
  if (scopes.has("http_and_https_default_ports")) return "http_and_https_default_ports";
  return "http_and_https";
}

const hstsDirective = /^([!#$%&'*+.^_`|~0-9a-z-]+)(?:[\t ]*=[\t ]*([!#$%&'*+.^_`|~0-9a-z-]+|"[\t !#-\x5b\x5d-~]*"))?$/i;

function parseHsts(fields: string[]): { maxAgeSeconds: number } | HeaderState {
  // RFC 6797 uses the first field line. A comma-coalesced value cannot supply its order.
  const first = fields[0]!;
  const unquoted = first.replace(/"[^"]*"/g, "");
  if (unquoted.includes('"')) return "invalid";
  if (unquoted.includes(",")) return "ambiguous";
  const pieces = first.match(/(?:"[^"]*"|[^";])+/g) ?? [];
  const seen = new Set<string>();
  let maxAgeSeconds: number | undefined;
  for (const piece of pieces) {
    if (!trimOws(piece)) continue;
    const match = hstsDirective.exec(trimOws(piece));
    if (!match) return "invalid";
    const name = match[1]!.toLowerCase();
    const value = match[2];
    if (seen.has(name)) return "invalid";
    seen.add(name);
    if (name === "includesubdomains" && value !== undefined) return "invalid";
    if (name !== "max-age") continue;
    if (!value || !/^(?:[0-9]+|"[0-9]+")$/.test(value)) return "invalid";
    maxAgeSeconds = Number(value.replaceAll('"', ""));
    if (!Number.isSafeInteger(maxAgeSeconds)) return "truncated";
  }
  return maxAgeSeconds === undefined ? "invalid" : { maxAgeSeconds };
}

function parseReferrerPolicy(fields: string[]) {
  const policies: readonly string[] = DOCUMENT_REFERRER_POLICIES;
  const effective = commaTokens(fields).reverse().map(token => token.toLowerCase()).find(token => policies.includes(token));
  return effective ? { effectivePolicy: effective as (typeof DOCUMENT_REFERRER_POLICIES)[number] } : "invalid" as const;
}

function parseFrameOptions(fields: string[]) {
  const values = new Set(commaTokens(fields).map(value => value.toLowerCase()));
  const deny = values.has("deny");
  const sameOrigin = values.has("sameorigin");
  if (deny && sameOrigin) return { effectiveValue: "conflict_blocks_framing" as const };
  if (!deny && !sameOrigin) return "invalid" as const;
  if (values.size > 1) return "ambiguous" as const;
  return { effectiveValue: deny ? "deny" as const : "sameorigin" as const };
}

function parseVersionTokens(fields: string[]) {
  const plainProduct = /^[a-z][a-z0-9!#$%&'*+.^_`|~-]*$/i;
  const productVersion = /(?:^|[\t (,])([a-z][a-z0-9!#$%&'*+.^_`|~-]*)\/v?([0-9]+(?:[._][0-9]+)*(?:[-+][a-z0-9._-]+)?)(?=$|[\t ),;])/gi;
  let major = false;
  let unresolved = false;
  for (const field of fields) {
    const versions = [...field.matchAll(productVersion)];
    if (versions.some(match => /[._+-]/.test(match[2]!))) return { versionDeclaration: "specific" as const };
    major ||= versions.length > 0;
    const remainder = field.replace(productVersion, " ").split(/[\t ,]+/).filter(Boolean);
    unresolved ||= remainder.some(token => !plainProduct.test(token) || /[0-9][._][0-9]|(?:^|[-_])v?[0-9]+$/i.test(token));
  }
  return { versionDeclaration: unresolved ? "unresolved_format" as const : major ? "major_only" as const : "no_version_token" as const };
}
