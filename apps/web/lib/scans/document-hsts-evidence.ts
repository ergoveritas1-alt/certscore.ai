import { boundRuntimeDocumentStatus, strictTransportSecurityEvidenceSchema, type CanonicalEvidenceBundle } from "@certscore/contracts";
import { z } from "zod";
import type { ShadowEvidenceRow } from "../../components/scans/report-lab/shadow-report-data";

const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const documentHstsProjectionSchema = z.object({
  version: z.literal("certscore.document-hsts-evidence.v1"),
  scanId: z.string().min(1).max(200),
  sourceSha256: sha256,
  sourceSnapshot: z.enum(["runtimeMetadataSnapshots", "domSnapshots"]),
  header: strictTransportSecurityEvidenceSchema.or(z.object({
    state: z.enum(["failed", "unattempted"]),
  }).strict()),
}).strict();

export function projectDocumentHstsEvidence(bundle: Pick<CanonicalEvidenceBundle, "scanId" | "runtimeMetadataSnapshots" | "domSnapshots">, source: {
  verificationStatus?: string;
  sha256?: string;
} | undefined, documentUrl: string | null) {
  const sourceHash = sha256.safeParse(source?.sha256);
  if (source?.verificationStatus !== "verified" || !sourceHash.success || !documentUrl) return null;
  const sourceSnapshot = bundle.runtimeMetadataSnapshots ? "runtimeMetadataSnapshots" : "domSnapshots";
  const [snapshot, other] = bundle[sourceSnapshot]?.filter(row => row.consentStateAtTime === "pre_consent" &&
    row.runtimeDocumentCapture?.response?.securityHeaders) ?? [];
  const captured = snapshot?.runtimeDocumentCapture?.response?.securityHeaders;
  if (!snapshot || !captured || other || URL.parse(snapshot.url)?.href !== documentUrl || boundRuntimeDocumentStatus(snapshot) === undefined) return null;
  return documentHstsProjectionSchema.parse({
    version: "certscore.document-hsts-evidence.v1", scanId: bundle.scanId, sourceSha256: sourceHash.data, sourceSnapshot,
    header: captured.status === "captured" ? captured.strictTransportSecurity : { state: captured.status },
  });
}

const hstsReadMessages = {
  absent: "The document response had no Strict-Transport-Security header.",
  empty: "The document response contained an empty Strict-Transport-Security header.",
  invalid: "The document response contained an invalid Strict-Transport-Security value.",
  ambiguous: "The retained values could not establish an effective HSTS header.",
  truncated: "The retained HSTS value exceeded capture limits.",
  failed: "The document response headers could not be read.",
  unattempted: "The document response headers were not read for this visit.",
};

export function documentHstsEvidenceRow(value: unknown, scanId: string): ShadowEvidenceRow | undefined {
  const projection = documentHstsProjectionSchema.safeParse(value);
  if (!projection.success || projection.data.scanId !== scanId) return;
  const { header, sourceSnapshot } = projection.data;
  const row = {
    id: "document-hsts", title: "HTTP Strict Transport Security (HSTS)", correctionSteps: [],
    evidenceJson: { strictTransportSecurity: header },
    evidenceRefs: [`CanonicalEvidenceBundle.json#${sourceSnapshot}.runtimeDocumentCapture.response.securityHeaders.strictTransportSecurity`],
  };
  if (header.state !== "parsed") {
    return { ...row, status: header.state === "absent" ? "Not observed" : "Limited", summary: hstsReadMessages[header.state] };
  }
  const { maxAgeSeconds, transport } = header.facts;
  const days = maxAgeSeconds > 0 && maxAgeSeconds % 86400 === 0 ? ` (${(maxAgeSeconds / 86400).toLocaleString("en-US")} days)` : "";
  const duration = `Declared max-age=${maxAgeSeconds} seconds${days}.`;
  if (transport === "http") return { ...row, status: "Context", summary: `HSTS header delivered over HTTP. Browsers ignore it on plaintext responses. ${duration}` };
  if (transport === "ip_literal") return { ...row, status: "Context", summary: `HSTS header delivered for an IP address. HSTS applies to hostnames. ${duration}` };
  if (transport === "https_unverified") return { ...row, status: "Limited", summary: `HSTS header delivered over HTTPS with unverified certificate status. ${duration}` };
  if (maxAgeSeconds === 0) return { ...row, status: "Context", summary: `HSTS removal declared on the trusted HTTPS response. ${duration}` };
  return { ...row, status: "Observed", summary: `HSTS header delivered over trusted HTTPS. ${duration}` };
}
