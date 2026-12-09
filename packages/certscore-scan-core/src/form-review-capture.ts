import type { CollectionSurfaceCaptureRow } from "./collection-surface-inventory.js";

// Run inside each existing DOM evaluation. The caller supplies its current
// deadline and exclusions, so this requires no extra page read or wait.
function createFormReviewCapture(excluded: (element: Element) => boolean) {
  type Marker = NonNullable<CollectionSurfaceCaptureRow["requiredLegend"]>["marker"];
  type Placement = NonNullable<CollectionSurfaceCaptureRow["privacyDisclosure"]>["excerpts"][number]["submitDomPosition"];
  const legends = new WeakMap<Element, CollectionSurfaceCaptureRow["requiredLegend"]>();
  const submits = new WeakMap<Element, Element | null>();
  let fieldSamples = 0;
  let imageSubmits: NodeListOf<HTMLInputElement> | undefined;

  function visible(element: Element, deadline: number) {
    if (!element.getClientRects().length || element.closest("[hidden], [inert], [contenteditable], textarea, select, script, style")) return false;
    let node: Element | null = element;
    for (let depth = 0; node && depth < 24 && performance.now() < deadline; depth++, node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility !== "visible" || style.display === "none" || Number(style.opacity) === 0) return false;
    }
    return node === null;
  }

  function visibleText(element: Element, limit: number, deadline: number) {
    if (excluded(element) || !visible(element, deadline)) return undefined;
    // Bound both text and traversal, without ever reading a control value.
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let value = "";
    let visited = 0;
    while (walker.nextNode()) {
      if (++visited > 24 || performance.now() >= deadline) return undefined;
      const node = walker.currentNode;
      if (node.nodeType !== Node.TEXT_NODE || !node.parentElement || !visible(node.parentElement, deadline)) continue;
      const content = node.nodeValue ?? "";
      if (value.length + content.length > limit) return undefined;
      value += content;
    }
    return value.replace(/\s+/g, " ").trim() || undefined;
  }

  function legend(form: Element, deadline: number) {
    if (legends.has(form)) return legends.get(form);
    legends.set(form, undefined);
    // A complete, small direct-child sample avoids assigning a fieldset's
    // instruction to an entire form or choosing between competing legends.
    if (form.children.length > 16) return undefined;
    let result: CollectionSurfaceCaptureRow["requiredLegend"];
    for (const node of form.children) {
      if (performance.now() >= deadline) return undefined;
      if (!node.matches('p, small, [role="note"]') || node.closest('[aria-hidden="true"]')) continue;
      const text = visibleText(node, 100, deadline);
      if (!text) continue;
      const marker = (/^([*†‡])\s*(?:indicates?|denotes?|means?|marks?)\s+(?:a\s+)?(?:required|mandatory)\s+fields?\.?$/i.exec(text) ??
        /^fields?\s+marked\s+(?:with\s+)?([*†‡])\s+(?:are|is)\s+(?:required|mandatory)\.?$/i.exec(text))?.[1] as Marker | undefined;
      if (!marker) continue;
      if (result) return undefined;
      result = { marker, text, source: "direct_form_instruction" };
    }
    legends.set(form, result);
    return result;
  }

  function field(element: Element, group: Element | null, deadline: number) {
    const rows: Pick<CollectionSurfaceCaptureRow, "requiredLegend" | "requiredIndicator" | "uploadDeclaration" | "visibleChoiceLabel"> = {};
    if (!group || performance.now() >= deadline) return rows;
    // Outside controls and descriptions in another form remain unresolved.
    if (element.closest('form, [role="form"]') !== group) return rows;
    rows.requiredLegend = legend(group, deadline);
    if (performance.now() >= deadline || fieldSamples >= 12) return rows;
    fieldSamples++;
    const control = element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    const nativeRequired = control.required === true;
    const aria = element.getAttribute("aria-required");
    const ariaRequired = aria === "true" || aria === "false" ? aria : undefined;
    const label = control.labels?.length === 1 ? control.labels[0] : undefined;
    // Only an actual native label can corroborate the separate visual source.
    const labelText = label && label.closest('form, [role="form"]') === group ? visibleText(label, 120, deadline) : undefined;
    if (labelText && element instanceof HTMLInputElement && element.type === "checkbox") {
      rows.visibleChoiceLabel = labelText.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[email redacted]").slice(0, 120);
    }
    const visibleLabelMarker = labelText?.match(/[^*†‡]\s*([*†‡])$/)?.[1] as Marker | undefined;
    if (nativeRequired || ariaRequired || visibleLabelMarker) rows.requiredIndicator = { nativeRequired, ariaRequired, visibleLabelMarker };

    if (element instanceof HTMLInputElement && element.type === "file" && performance.now() < deadline) {
      const rawAccept = element.getAttribute("accept");
      const tokens = rawAccept && rawAccept.length <= 240 ? rawAccept.split(",").map(token => token.trim()) : [];
      const accept = tokens.length && tokens.length <= 8 && tokens.every(token =>
        token.length <= 48 && /^(?:\.[a-z0-9][a-z0-9.+_-]*|[a-z0-9][a-z0-9.+_-]*\/(?:[a-z0-9][a-z0-9.+_-]*|\*))$/i.test(token))
        ? [...new Set(tokens)] : undefined;
      const describedBy = element.getAttribute("aria-describedby")?.trim();
      const source = describedBy && !/\s/.test(describedBy) ? document.getElementById(describedBy) : null;
      const description = source?.matches('p, small, span, [role="note"]') &&
        source.closest('form, [role="form"]') === group && !source.closest('[aria-hidden="true"]')
        ? visibleText(source, 160, deadline) : undefined;
      // Retain narrowly recognizable file-format/size instructions from the
      // field's explicit description. Other description prose is outside scope.
      const format = String.raw`\.?(?:pdf|jpe?g|png|gif|webp|docx?|csv|zip|txt|xlsx?)`;
      const formats = `${format}(?:(?:, | or | and )${format}){0,5}`;
      const size = String.raw`\d{1,5}(?:\.\d{1,2})?\s*(?:bytes?|[kmg]i?b)`;
      const instruction = new RegExp(
        `^(?:upload (?:an? )?${formats} files?(?: up to ${size})?|(?:accepted (?:file )?(?:types|formats)|(?:allowed|supported) formats):? ${formats}|(?:max(?:imum)? (?:file )?size:?|files? up to) ${size})[.!]?$`, "i");
      const describedByText = description && instruction.test(description) ? description : undefined;
      if (accept || describedByText) rows.uploadDeclaration = { enforcement: "not_tested", accept, describedByText };
    }
    return rows;
  }

  function noticePosition(group: Element, notice: Element, deadline: number): Placement {
    if (!(group instanceof HTMLFormElement) || !group.contains(notice) || performance.now() >= deadline) return undefined;
    if (!submits.has(group)) {
      submits.set(group, null);
      // Native form.elements includes out-of-tree controls but excludes image
      // submits. A bounded document sample rules those out for this owner.
      const getElements = Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, "elements")?.get;
      const elements: HTMLFormControlsCollection | undefined = getElements?.call(group);
      if (!elements || elements.length > 40) return undefined;
      imageSubmits ??= document.querySelectorAll('input[type="image" i]');
      if (imageSubmits.length > 8 || Array.from(imageSubmits).some(input => input.form === group)) return undefined;
      let submit: Element | null = null;
      for (let i = 0; i < elements.length; i++) {
        if (performance.now() >= deadline) return undefined;
        const element = elements[i];
        if (!(element instanceof HTMLButtonElement || element instanceof HTMLInputElement) || element.type !== "submit") continue;
        if (submit) return undefined;
        submit = element;
      }
      if (submit && group.contains(submit) && !excluded(submit) && visible(submit, deadline)) submits.set(group, submit);
    }
    const submit = submits.get(group);
    if (!submit) return undefined;
    const position = notice.nextSibling === submit ? "immediately_before" : notice.previousSibling === submit ? "immediately_after" : undefined;
    if (position) return position;
    // Skip formatting whitespace or comments only, with bounded traversal.
    for (const [direction, relation] of [["nextSibling", "immediately_before"], ["previousSibling", "immediately_after"]] as const) {
      let sibling = notice[direction];
      for (let i = 0; sibling && i < 4 && performance.now() < deadline; i++, sibling = sibling[direction]) {
        if (sibling === submit) return relation;
        if (sibling.nodeType !== Node.COMMENT_NODE && !(sibling.nodeType === Node.TEXT_NODE && /^\s*$/.test(sibling.nodeValue ?? ""))) break;
      }
    }
    return undefined;
  }
  return { field, noticePosition };
}

export function withFormReviewCapture<Input, Output>(capture: (input: Input, createReview: typeof createFormReviewCapture) => Output) {
  // Playwright serializes this callback, and its closure must be self-contained.
  return new Function("input", `const __name = fn => fn; return (${capture.toString()})(input, ${createFormReviewCapture.toString()});`) as (input: Input) => Output;
}
