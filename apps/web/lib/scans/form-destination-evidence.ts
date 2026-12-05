import { resolveCanonicalEntityOwner } from "@certscore/vendor-resolver";
import type { CollectionSurfaceTableRow, FormDestinationEvidence } from "./collection-surface-table-row";

/** Attribute the captured form action hostname using entity ownership alone. */
export function withFormDestinationEvidence(row: CollectionSurfaceTableRow): CollectionSurfaceTableRow {
  const { form } = row;
  if (form.structure !== "native_form" || form.directVsInferred !== "direct") return row;
  const source = form.evidenceRefs?.find(ref => ref.eventType === "main_document_dom_form" || ref.eventType === "after_accept_form");
  if (!source) return row;

  const hostname = form.method === "dialog" ? null : form.actionHostname ?? null;
  const owner = hostname && form.actionRelationship === "third_party" ? resolveCanonicalEntityOwner(hostname) : null;
  const destinationEvidence: FormDestinationEvidence = {
    method: form.method,
    hostname,
    relationship: form.method === "dialog" ? "none" : form.actionRelationship,
    source: { kind: "html_form_action", documentUrl: form.pageUrl, evidenceRef: source.refId },
    provider: owner ? { name: owner.vendor, basis: "canonical_destination_hostname", registryReference: owner.basis } : null,
    submission: "not_established_by_inventory",
  };
  return { ...row, destinationEvidence };
}
