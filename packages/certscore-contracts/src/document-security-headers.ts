import { z } from "zod";

export const DOCUMENT_SECURITY_HEADER_LIMITS = {
  headerChars: 8192,
  fields: 12,
  policies: 8,
  directives: 64,
  sources: 32,
  ancestorSourceChars: 160,
} as const;

const unresolvedHeader = z.object({
  state: z.enum(["absent", "empty", "invalid", "ambiguous", "truncated"]),
}).strict();

function header<T extends z.ZodTypeAny>(facts: T) {
  return z.union([unresolvedHeader, z.object({
    state: z.literal("parsed"),
    fieldCount: z.number().int().min(1).max(DOCUMENT_SECURITY_HEADER_LIMITS.fields),
    facts,
  }).strict()]);
}

export const ACTIVE_CONTENT_CSP_FALLBACKS = {
  script: ["script-src-elem", "script-src", "default-src"],
  worker: ["worker-src", "child-src", "script-src", "default-src"],
  object: ["object-src", "default-src"],
  frame: ["frame-src", "child-src", "default-src"],
  style: ["style-src-elem", "style-src", "default-src"],
} as const;

const hostScope = z.enum(["http_and_https", "https", "http_and_https_default_ports", "https_default_port",
  "restricted", "delegated", "port_or_path_limited"]);
const cspSourceScope = z.object({
  directive: z.enum(["script-src-elem", "script-src", "worker-src", "child-src", "object-src", "frame-src",
    "style-src-elem", "style-src", "default-src"]).optional(),
  hostScope,
  wildcard: z.boolean(),
}).strict();

const activeContentPolicy = z.object({
  script: cspSourceScope, worker: cspSourceScope, object: cspSourceScope, frame: cspSourceScope, style: cspSourceScope,
}).strict();

const effectiveHostScope = z.enum(["http_and_https", "https", "http_and_https_default_ports", "https_default_port",
  "restricted", "unresolved"]);

const cspPolicy = z.object({
  activeContent: activeContentPolicy,
  sandboxBlocksScripts: z.boolean(),
  frameAncestors: z.object({
    sources: z.array(z.string().min(1).max(DOCUMENT_SECURITY_HEADER_LIMITS.ancestorSourceChars))
      .max(DOCUMENT_SECURITY_HEADER_LIMITS.sources),
    unrepresentedSources: z.boolean(),
  }).strict().optional(),
}).strict();

const csp = header(z.object({
  policies: z.array(cspPolicy).min(1).max(DOCUMENT_SECURITY_HEADER_LIMITS.policies),
  ignoredPolicies: z.number().int().nonnegative().max(DOCUMENT_SECURITY_HEADER_LIMITS.policies - 1),
  effectiveActiveContentHostScope: z.object({
    script: effectiveHostScope, worker: effectiveHostScope, object: effectiveHostScope, frame: effectiveHostScope, style: effectiveHostScope,
  }).strict(),
}).strict());

export const DOCUMENT_REFERRER_POLICIES = ["no-referrer", "no-referrer-when-downgrade", "same-origin", "origin",
  "strict-origin", "origin-when-cross-origin", "strict-origin-when-cross-origin", "unsafe-url"] as const;

const versionTokens = header(z.object({
  versionDeclaration: z.enum(["specific", "major_only", "no_version_token", "unresolved_format"]),
}).strict());

export const strictTransportSecurityEvidenceSchema = header(z.object({
  maxAgeSeconds: z.number().int().safe().nonnegative(),
  transport: z.enum(["http", "ip_literal", "https_secure", "https_unverified"]),
}).strict());

export const documentSecurityHeadersSchema = z.discriminatedUnion("status", [
  z.object({
    version: z.literal("document_security_headers.v1"),
    status: z.literal("captured"),
    contentSecurityPolicy: csp,
    contentSecurityPolicyReportOnly: csp,
    strictTransportSecurity: strictTransportSecurityEvidenceSchema,
    referrerPolicy: header(z.object({ effectivePolicy: z.enum(DOCUMENT_REFERRER_POLICIES) }).strict()),
    xContentTypeOptions: header(z.object({ effectiveValue: z.literal("nosniff") }).strict()),
    xFrameOptions: header(z.object({ effectiveValue: z.enum(["deny", "sameorigin", "conflict_blocks_framing"]) }).strict()),
    server: versionTokens,
    xPoweredBy: versionTokens,
  }).strict(),
  z.object({ version: z.literal("document_security_headers.v1"), status: z.literal("failed") }).strict(),
  z.object({ version: z.literal("document_security_headers.v1"), status: z.literal("unattempted") }).strict(),
]);

export type DocumentSecurityHeaders = z.infer<typeof documentSecurityHeadersSchema>;
