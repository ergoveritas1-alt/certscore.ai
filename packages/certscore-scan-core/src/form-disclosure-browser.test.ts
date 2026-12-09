import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createArtifactWriter } from "./artifact-writer.js";
import { preConsentRuntimeScanner } from "./scanners/pre-consent-runtime-scanner.js";

for (const slowLayout of [false, true]) {
test(`form notices retain local text and policy links without values or cross-form attribution (${slowLayout ? "slow layout" : "normal layout"})`, { timeout: 60_000 }, async () => {
  const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(`<!doctype html><title>Contact fixture</title><h1>Contact our support team</h1>
      ${slowLayout ? `<script>
        const original = Element.prototype.getBoundingClientRect;
        const inspected = new WeakSet();
        Element.prototype.getBoundingClientRect = function () {
          if (this.matches('input, textarea') && !inspected.has(this)) {
            inspected.add(this);
            const until = performance.now() + 12;
            while (performance.now() < until) {}
          }
          return original.call(this);
        };
      </script>` : ''}
      <section><form aria-label="Contact">
      <p>* indicates required fields.</p>
      <label for="contact-email">Work email <span aria-hidden="true">*</span></label>
      <input id="contact-email" name="email" type="email" required aria-required="true" value="private-value@example.test">
      <label>Attachment <input type="file" accept=".pdf,image/png" aria-describedby="upload-instruction"></label>
      <small id="upload-instruction">Upload a PDF or PNG file up to 5 MB.</small>
      <label><input type="checkbox">I agree to personal data processing for handling my request. <a href="/privacy?secret=private">Privacy policy</a></label>
      <button type="submit">Send</button><textarea>private-message-value</textarea></form></section>
      <section><form aria-label="Other">
      <p>† indicates required fields.</p>
      <label>Name † <input name="name" aria-required="true"></label>
      <label>File (optional) <input type="file" aria-describedby="upload-instruction"></label>
      <button>Save</button><button>Send</button></form><p>Personal data is used for support.</p></section>
      <form aria-label="Unrelated"><input name="search"></form>
      <footer><p>Privacy footer should not be attributed</p></footer>`);
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/`;
  const root = await mkdtemp(path.join(tmpdir(), "form-disclosure-"));
  try {
    const result = await preConsentRuntimeScanner({ url, normalizedUrl: url, scanStartedAtMs: Date.now(), internalBudgetMs: 10_000,
      artifactWriter: await createArtifactWriter(root), captureScope: "runtime_evidence", screenshotMode: "never", waitMode: "fast" });
    const forms = result.collectionSurfaceInventory?.forms;
    assert.ok(forms, JSON.stringify(result.moduleRun));
    const contact = forms.find(form => form.title === "Contact")?.privacyDisclosure;
    assert.match(contact?.excerpts[0]?.text ?? "", /handling my request/);
    assert.equal(contact?.excerpts[0]?.links[0]?.url, `${url}privacy`);
    assert.equal(forms.find(form => form.title === "Other")?.privacyDisclosure?.excerpts[0]?.association, "adjacent_notice");
    assert.deepEqual(forms.find(form => form.title === "Unrelated")?.privacyDisclosure,
      { version: 2, excerpts: [], truncated: false },
      "A completed empty inspection must not inherit another form's notice or become unavailable capture");
    assert.doesNotMatch(JSON.stringify(forms), /private-value|private-message|footer|secret/);
    const contactForm = forms.find(form => form.title === "Contact")!;
    const otherForm = forms.find(form => form.title === "Other")!;
    assert.equal(contactForm.requiredLegend?.marker, "*"); // FORM-006
    assert.equal(otherForm.requiredLegend?.marker, "†");
    assert.equal(contact?.excerpts[0]?.submitDomPosition, "immediately_before"); // FORM-010
    assert.equal(otherForm.privacyDisclosure?.excerpts[0]?.submitDomPosition, undefined);
    assert.deepEqual(contactForm.fields.find(field => field.inputType === "file")?.uploadDeclaration, {
      enforcement: "not_tested", accept: [".pdf", "image/png"], describedByText: "Upload a PDF or PNG file up to 5 MB.",
    }); // FORM-030
    assert.equal(otherForm.fields.find(field => field.inputType === "file")?.uploadDeclaration, undefined);
    assert.deepEqual(contactForm.fields.find(field => field.inputType === "email")?.requiredIndicator, {
      nativeRequired: true, ariaRequired: "true", visibleLabelMarker: "*",
    }); // FORM-035
    assert.equal(otherForm.fields.find(field => field.label?.startsWith("Name"))?.requiredIndicator?.nativeRequired, false);
    assert.equal(contactForm.fields.find(field => field.controlKind === "checkbox")?.checkedState, "unchecked");
    assert.equal(contactForm.fields.find(field => field.controlKind === "checkbox")?.labelVerifiedVisible, true);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await rm(root, { recursive: true, force: true });
  }
});

}
