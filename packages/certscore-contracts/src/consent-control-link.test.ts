import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyConsentControlLabel,
  classifyConsentControlLinkDestination,
  consentControlLinkDestinationSchema,
  consentUiObservationSchema,
} from "./index.js";

test("classifies same-document fragments while preserving query identity", () => {
  const documentUrl = "https://example.test/page?locale=en";
  assert.equal(
    classifyConsentControlLinkDestination("#preferences", documentUrl),
    "same_document",
  );
  assert.equal(
    classifyConsentControlLinkDestination("#", documentUrl),
    "same_document",
  );
  assert.equal(
    classifyConsentControlLinkDestination("#", `${documentUrl}#current`),
    "same_document",
  );
  assert.equal(
    classifyConsentControlLinkDestination("/page?locale=en#preferences", documentUrl),
    "same_document",
  );
  assert.equal(
    classifyConsentControlLinkDestination("/page?locale=fr#preferences", documentUrl),
    "other_document",
  );
  assert.equal(
    classifyConsentControlLinkDestination("/privacy-center", documentUrl),
    "other_document",
  );
  assert.equal(
    classifyConsentControlLinkDestination(documentUrl, documentUrl),
    "other_document",
  );
});

test("rejects unsafe or missing link metadata as unverified", () => {
  for (const href of [undefined, "", "javascript:void(0)", "mailto:privacy@example.test", "http://["]) {
    assert.equal(classifyConsentControlLinkDestination(href, "https://example.test/"), "unverified", href);
  }
  assert.equal(
    classifyConsentControlLinkDestination("#preferences", "chrome-error://chromewebdata/"),
    "unverified",
  );
  assert.equal(consentControlLinkDestinationSchema.parse("same_document"), "same_document");
  assert.equal(
    consentUiObservationSchema.parse({
      observationId: "obs-1",
      observedAtMs: 1,
      likelyPresent: true,
      confidence: 0.5,
      basis: [],
      controls: [{
        label: "Privacy Center",
        actionType: "manage_preferences",
        confidence: 0.5,
        linkDestination: "other_document",
      }],
    }).controls[0]?.linkDestination,
    "other_document",
  );
});

test("downgrades explicitly navigational or unverified Options links", () => {
  const contextText = "This site uses cookies and lets you manage your privacy preferences.";
  assert.equal(
    classifyConsentControlLabel({ label: "Cookie settings", contextText }).intent,
    "options",
  );
  assert.equal(
    classifyConsentControlLabel({ label: "Cookie settings", contextText, linkDestination: "same_document" }).intent,
    "options",
  );
  const external = classifyConsentControlLabel({
    label: "Cookie settings",
    contextText,
    linkDestination: "other_document",
  });
  assert.equal(external.intent, "unknown");
  assert.deepEqual(external.reasonCodes, ["unverified_preferences_navigation"]);
  assert.equal(external.linkDestination, "other_document");
  assert.equal(
    classifyConsentControlLabel({ label: "Cookie settings", contextText, linkDestination: "unverified" }).intent,
    "unknown",
  );
});

test("recognizes dedicated same-origin cookie preference destinations for observation", () => {
  const contextText = "Select your cookie preferences. We use cookies for advertising.";
  for (const [label, target, source] of [
    ["Customise", "https://www.abebooks.co.uk/cookie-preferences/", "https://www.abebooks.co.uk/"],
    ["Cookie settings", "/en-gb/privacy/cookies/settings", "https://example.test/catalogue/"],
    ["Manage preferences", "cookie_settings", "https://other.test/legal/"],
  ]) {
    const linkDestination = classifyConsentControlLinkDestination(target, source);
    assert.equal(linkDestination, "same_origin_cookie_preferences");
    assert.equal(consentControlLinkDestinationSchema.parse(linkDestination), linkDestination);
    const input = { label, contextText, linkDestination };
    const observation = classifyConsentControlLabel(input);
    assert.equal(observation.intent, "options", label);
    assert.ok(observation.reasonCodes.includes("same_origin_cookie_preferences_navigation"));
    assert.equal(classifyConsentControlLabel({ ...input, usage: "action" }).intent, "unknown", label);
    assert.equal(classifyConsentControlLabel({ ...input, contextText: "Find books in our catalogue." }).intent, "unknown", label);
    assert.equal(classifyConsentControlLabel({ ...input, label: "Learn about cookie settings" }).intent, "unknown");
  }
});

test("does not promote policy, help, or untrusted cookie settings destinations", () => {
  const documentUrl = "https://example.test/";
  for (const [target, source] of [
    ["/cookie-preferences/?next=elsewhere", documentUrl],
    ["/cookie-preferences/#details", documentUrl],
    ["/cookie-preferences/?", documentUrl],
    ["/privacy/", documentUrl],
    ["/cookie-policy/", documentUrl],
    ["/help/cookie-settings/", documentUrl],
    ["/blog/cookies/settings", documentUrl],
    ["https://other.test/cookie-preferences/", documentUrl],
    ["http://example.test/cookie-preferences/", documentUrl],
    ["https://example.test:444/cookie-preferences/", documentUrl],
    ["https://user@example.test/cookie-preferences/", documentUrl],
    ["/cookie-preferences/", "https://example.test/cookie-preferences/"],
  ]) {
    const destination = classifyConsentControlLinkDestination(target, source);
    assert.equal(destination, "other_document", `${source} → ${target}`);
    assert.equal(classifyConsentControlLabel({
      label: "Customise",
      contextText: "Select your cookie preferences. We use cookies for advertising.",
      linkDestination: destination,
    }).intent, "unknown");
  }
});
