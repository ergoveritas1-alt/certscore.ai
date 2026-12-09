import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { startLocalFormMinimizationFixture } from "../infra/aws/ergoveritas-canary/.well-known/certscore-canary/cross-page-reject-klaro-v1/local-form-minimization-fixture.mjs";

const requireScanner = createRequire(new URL("../packages/certscore-scan-core/package.json", import.meta.url));
const { chromium } = requireScanner("playwright");
const output = process.argv[2];
if (!output) throw new Error("Supply an output path for the local evidence JSON");

const longNote = "x".repeat(160);
const browser = await chromium.launch({ headless: true, args: ["--no-proxy-server"] });

async function observe(fixture, clean) {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(4_000);
  const actionUrl = new URL("lookup", fixture.url).href;
  let submitted = 0;
  await page.route("**/*", route => {
    const request = route.request();
    if (!request.redirectedFrom() && request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      if (request.method() === "GET" && request.url() === fixture.url) return route.continue();
      if (request.method() === "POST" && request.url() === actionUrl) {
        const fields = new URLSearchParams(request.postData() ?? "");
        if (fields.get("reference") === "DEMO-01" && /^(?:demo-alias)?$/.test(fields.get("alias") ?? "") &&
          /^x{0,160}$/.test(fields.get("note") ?? "") &&
          [...fields.keys()].every(name => ["reference", "alias", "note"].includes(name))) {
          submitted++;
          return route.continue();
        }
      }
    }
    return route.abort();
  });
  try {
    assert.equal((await page.goto(fixture.url))?.status(), 200);
    const form = page.getByRole("form", { name: "Dummy availability lookup" });
    const reference = form.getByRole("textbox", { name: "Demo item reference" });
    const alias = form.getByRole("textbox", { name: "Contact alias" });
    const note = form.locator("textarea");
    const submit = form.getByRole("button", { name: "Look up dummy item" });
    assert.equal(await alias.count(), clean ? 0 : 1);
    if (!clean) await reference.fill("DEMO-01");
    const blockedField = clean ? reference : alias;
    await submit.click();
    assert.equal(submitted, 0);
    assert.equal(await blockedField.evaluate(element => element.validity.valueMissing), true);

    const textField = await note.evaluate(element => ({
      maxLength: element.maxLength,
      helpText: element.getAttribute("aria-describedby")
        ? document.getElementById(element.getAttribute("aria-describedby"))?.textContent : null,
    }));
    assert.equal(textField.maxLength, clean ? 120 : -1);
    if (clean) assert.match(textField.helpText, /120 characters.*availability/);
    else assert.equal(textField.helpText, null);
    await note.focus();
    await page.keyboard.insertText(longNote);
    const browserNoteLength = (await note.inputValue()).length;
    assert.equal(browserNoteLength, clean ? 120 : 160);
    await reference.fill("DEMO-01");
    if (!clean) await alias.fill("demo-alias");
    const [response] = await Promise.all([
      page.waitForResponse(row => row.url() === actionUrl && row.request().method() === "POST"),
      submit.click(),
    ]);
    assert.equal(response.status(), 200);
    assert.equal(submitted, 1);
    const browserReceipt = await response.json();
    assert.deepEqual(browserReceipt, {
      result: "fixture-available", noteLength: browserNoteLength,
      receivedFields: clean ? ["note", "reference"] : ["alias", "note", "reference"],
    });

    const direct = async form => {
      const response = await page.request.post(actionUrl, { form, maxRedirects: 0, timeout: 4_000 });
      return { status: response.status(), receipt: await response.json() };
    };
    const missingReference = await direct({ note: "" });
    assert.deepEqual(missingReference, { status: 422, receipt: { status: "unknown_fixture_reference" } });
    const noAlias = await direct({ reference: "DEMO-01", note: "" });
    assert.equal(noAlias.status, 200);
    assert.equal(noAlias.receipt.result, browserReceipt.result);
    const secondReference = await direct({ reference: "DEMO-02", note: "" });
    assert.equal(secondReference.status, 200);
    assert.equal(secondReference.receipt.result, "fixture-unavailable");
    const longNoteResponse = await direct({ reference: "DEMO-01", note: longNote });
    if (clean) assert.deepEqual(longNoteResponse, { status: 422, receipt: { status: "fixture_note_limit" } });
    else assert.equal(longNoteResponse.receipt.noteLength, 160);

    return {
      variant: clean ? "A_clean" : "A_dirty",
      browserMissingField: { field: clean ? "reference" : "alias", requestSent: false },
      textField: { ...textField, attemptedLength: longNote.length, browserNoteLength },
      browserReceipt,
      serverChecks: { missingReference, noAlias, secondReference, longNoteResponse },
    };
  } finally {
    await page.context().close();
  }
}

try {
  const cases = [];
  for (const variant of ["clean", "dirty"]) {
    const fixture = await startLocalFormMinimizationFixture(variant);
    try {
      cases.push(await observe(fixture, variant === "clean"));
    } finally {
      await fixture.close();
    }
  }
  await writeFile(output, JSON.stringify({
    verificationId: "localhost-form-minimization-direct-evidence",
    capturedAt: new Date().toISOString(),
    chromium: browser.version(),
    scope: "Exact loopback fixture only. Synthetic catalog references, dummy alias and repeated-character notes. No external submissions or submitted values retained.",
    cases,
  }, null, 2) + "\n");
} finally {
  await browser.close();
}
