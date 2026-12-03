import type { CollectionSurfaceAssessment } from "@certscore/contracts";

type Form = CollectionSurfaceAssessment["forms"][number];
type Field = Form["fields"][number];
type Excerpt = NonNullable<Form["privacyDisclosure"]>["excerpts"][number];

export function formRequiredInstruction(form: Form) {
  if (form.requiredLegend) return `Required-field instruction for this form: “${form.requiredLegend.text}”`;
  if (form.fields.some(field => field.requiredIndicator?.visibleLabelMarker)) return "An explanation of the label marker could not be established.";
  return null;
}

export function formNoticePlacement(excerpt: Excerpt) {
  if (!excerpt.submitDomPosition) return "Placement relative to a submit button could not be established.";
  const position = excerpt.submitDomPosition === "immediately_before" ? "before" : "after";
  return `Immediately ${position} the form’s single submit control in document order. Visual spacing may differ.`;
}

export function formRequiredIndicator(field: Field) {
  const indicator = field.requiredIndicator;
  if (!indicator) return null;
  const observations = [
    indicator.visibleLabelMarker ? `Visible label marker “${indicator.visibleLabelMarker}”` : null,
    indicator.nativeRequired ? "Native required attribute" : null,
    indicator.ariaRequired ? `aria-required=${indicator.ariaRequired}` : null,
  ].filter(Boolean);
  return observations.join(" · ");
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
