import type { FormDestinationEvidence } from "./collection-surface-table-row";

export function formDestinationCopy(evidence: FormDestinationEvidence) {
  const { method, hostname, relationship, source, provider } = evidence;
  const party = relationship === "third_party" ? " (third party)"
    : relationship === "same_site" || relationship === "self" ? " (same site)" : "";
  const destination = hostname ? `${hostname}${party}` : method === "dialog" ? "No network destination for dialog method" : "Unknown";
  return [
    `Configured destination host: ${destination}.`,
    `Configured method: ${method === "unknown" ? "Unknown" : method === "other" ? "Other" : method.toUpperCase()}.`,
    `Source: HTML form action in ${source.documentUrl}.${hostname ? " Only the hostname was retained." : ""}`,
    provider ? `Destination provider: ${provider.name} (identified by the destination hostname).`
      : relationship === "same_site" || relationship === "self" ? "Downstream provider: Unknown from this capture."
      : "Destination provider: Unknown.",
    "No submission evidence in this form inventory.",
  ];
}
