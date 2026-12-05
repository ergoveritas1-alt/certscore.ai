import type { CollectionSurfaceAssessment } from "@certscore/contracts";
import type { FormFieldRequirement } from "./form-review-details";
import type { historicalFormNoticeDisclosure } from "./historical-privacy-notice-rows";

type Form = CollectionSurfaceAssessment["forms"][number];

export type FormDestinationEvidence = {
  method: Form["method"];
  hostname: string | null;
  relationship: Form["actionRelationship"];
  source: { kind: "html_form_action"; documentUrl: string; evidenceRef: string };
  provider: { name: string; basis: "canonical_destination_hostname"; registryReference: string } | null;
  submission: "not_established_by_inventory";
};

export type CollectionSurfaceTableRow = {
  id: string;
  form: CollectionSurfaceAssessment["forms"][number];
  capturedAt: string;
  capturePhase?: "after_accept_click" | "after_accept";
  captureLimited?: boolean;
  fieldRequirements?: Record<string, FormFieldRequirement>;
  noticeDisclosure?: NonNullable<ReturnType<typeof historicalFormNoticeDisclosure>>;
  captureProvenance?: {
    packetSha256: string; sessionId: string; frameRef: string; documentToken: string;
    exactTargetSha256: string; actionDispatchedAtMs: number; capturedAtMs: number;
  };
  snapshot: { status: "available"; url: string } | { status: "unavailable" | "withheld" | "pending"; reason?: string };
  destinationEvidence?: FormDestinationEvidence;
};

export function isAfterAcceptForm(row: CollectionSurfaceTableRow): boolean {
  return row.capturePhase === "after_accept" || row.capturePhase === "after_accept_click";
}

export function reportFormPhaseLabel(row: CollectionSurfaceTableRow, site = false) {
  return row.capturePhase === "after_accept_click" ? "After Accept click" : row.capturePhase === "after_accept" ? "After Accept" : site ? "Page inventory" : "Initial page";
}
