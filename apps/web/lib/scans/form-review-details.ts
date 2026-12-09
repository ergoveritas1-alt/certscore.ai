import type { CollectionSurfaceAssessment } from "@certscore/contracts";

type Form = CollectionSurfaceAssessment["forms"][number];
type Field = Form["fields"][number];
type Excerpt = NonNullable<Form["privacyDisclosure"]>["excerpts"][number];

export type FormFieldRequirement = {
  status: "required" | "optional" | "unknown" | "conflicting";
  evidence: {
    nativeRequired?: true;
    ariaRequired?: "true" | "false";
    legacyRequiredSignal?: true;
    visibleLabelMarker?: string;
    markerInLabel?: string;
    explainedByFormLegend?: true;
    explicitOptionalLabel?: true;
  };
};

const labelMarker = /([*†‡])\s*$/u;
const optionalLabel = /(?:^optional$|\(optional\)\s*$|\s[-–—:]\s*optional\s*$)/iu;

function retainedLabelMarker(field: Field) {
  return field.label?.match(labelMarker)?.[1];
}

export function formRequiredInstruction(form: Form) {
  if (form.requiredLegend) return `Required-field instruction for this form: “${form.requiredLegend.text}”`;
  if (form.fields.some(field => field.requiredIndicator?.visibleLabelMarker || retainedLabelMarker(field))) return "An explanation of the label marker could not be established.";
  return null;
}

export function formNoticePlacement(excerpt: Excerpt) {
  if (!excerpt.submitDomPosition) return "Placement relative to a submit button could not be established.";
  const position = excerpt.submitDomPosition === "immediately_before" ? "before" : "after";
  return `Immediately ${position} the form’s single submit control in document order. Visual spacing may differ.`;
}

export function formNoticeAssociation(excerpt: Excerpt) {
  return excerpt.association === "inside_form" ? "Within this form"
    : excerpt.association === "described_by" ? "Explicitly linked to this form" : "Beside this form";
}

export function formFieldRequirement(field: Field, legend?: Form["requiredLegend"]): FormFieldRequirement {
  const indicator = field.requiredIndicator;
  const markerInLabel = retainedLabelMarker(field);
  const marker = indicator?.visibleLabelMarker ?? markerInLabel;
  const explained = marker !== undefined && marker === legend?.marker;
  const optional = optionalLabel.test(field.label?.replace(labelMarker, "").trim() ?? "");
  const legacyRequiredSignal = field.required && !indicator;
  const markedRequired = legacyRequiredSignal || indicator?.nativeRequired || indicator?.ariaRequired === "true" || explained;
  const status = markedRequired
    ? optional || indicator?.ariaRequired === "false" ? "conflicting" : "required"
    : optional ? "optional" : "unknown";
  return { status, evidence: {
    ...(indicator?.nativeRequired ? { nativeRequired: true } : {}),
    ...(indicator?.ariaRequired ? { ariaRequired: indicator.ariaRequired } : {}),
    ...(legacyRequiredSignal ? { legacyRequiredSignal: true } : {}),
    ...(indicator?.visibleLabelMarker ? { visibleLabelMarker: indicator.visibleLabelMarker } : markerInLabel ? { markerInLabel } : {}),
    ...(explained ? { explainedByFormLegend: true } : {}),
    ...(optional ? { explicitOptionalLabel: true } : {}),
  } };
}

export const FORM_REQUIREMENT_LABELS = { required: "Marked required", optional: "Marked optional", unknown: "Unknown", conflicting: "Conflicting signals" };

export function formRequirementDetails({ evidence }: FormFieldRequirement) {
  return [
    evidence.nativeRequired ? "Native HTML required attribute" : null,
    evidence.ariaRequired ? `aria-required=${evidence.ariaRequired}` : null,
    evidence.legacyRequiredSignal ? "Required signal retained without native HTML or ARIA detail" : null,
    evidence.visibleLabelMarker ? `Visible label marker “${evidence.visibleLabelMarker}”` : null,
    evidence.markerInLabel ? `Marker “${evidence.markerInLabel}” in retained label` : null,
    evidence.explainedByFormLegend ? "Marker explained by the form’s required-field instruction" : null,
    evidence.explicitOptionalLabel ? "Optional wording in the retained label" : null,
  ].filter(Boolean).join(" · ");
}

export function formUploadDetails(field: Field) {
  const upload = field.uploadDeclaration;
  if (!upload) return field.inputType === "file" ? ["Upload restrictions unavailable in this capture."] : [];
  return [
    ...(upload.accept ? [`Accepted types declared in HTML: ${upload.accept.join(", ")}`] : []),
    ...(upload.describedByText ? [`Visible upload instruction linked to this field: “${upload.describedByText}”`] : []),
    "Upload enforcement was not tested.",
  ];
}
