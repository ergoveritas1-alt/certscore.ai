import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { parseCanonicalEvidenceArtifact } from "@certscore/contracts/dist/canonical-evidence-artifact.js";
import type { Browser } from "playwright";
import {
  applyGoverningPolicySelection,
  assessPolicyDocumentSubstance,
  classifyPolicyDocumentOwnership,
  extractCandidates,
  privacyDocumentCandidateFromRetainedBody,
  recoverPolicyDocumentsFromRetainedRenderedLinks,
  type RetainedRenderedPolicyLink,
} from "./scanners/policy-surface-scanner.js";
import { redirectedPolicyText } from "./test-fixtures/redirected-policy-recovery.js";

const targetUrl = "https://armorall.com/";
const sourceUrl = "https://armorall.com/intl/";
const noticeUrl = "https://energizergrouplegal.com/Energizer-Privacy-Notice-USA.html";
const title = "Energizer Privacy Notice";
const reason = "reviewed_armor_all_energizer_eea_notice.v1";
const footerLink: RetainedRenderedPolicyLink = {
  pageUrl: sourceUrl, href: noticeUrl, linkText: "PRIVACY POLICY", linkVisibility: "visible",
  accessibleNameSource: "text", domLocation: "footer",
};

async function replayNotice(t: TestContext, text: string, options: {
  link?: RetainedRenderedPolicyLink;
  target?: string;
  redirect?: boolean;
} = {}) {
  const calls: string[] = [];
  const artifacts = new Map<string, string>();
  const body = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const redirectUrl = "https://energizergrouplegal.com/temporary-notice";
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(String(url));
    if (options.redirect && calls.length === 1 && url === noticeUrl) {
      return new Response(null, { status: 302, headers: { location: redirectUrl } });
    }
    if (options.redirect && url === redirectUrl) {
      return new Response(null, { status: 302, headers: { location: noticeUrl } });
    }
    if (url === noticeUrl) {
      return new Response(`<title>${title}</title><main><p>${body}</p></main>`, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
    return new Response("Not found", { status: 404 });
  });
  const start = Date.now();
  const result = await recoverPolicyDocumentsFromRetainedRenderedLinks({
    scannerInput: {
      url: options.target ?? targetUrl, normalizedUrl: options.target ?? targetUrl, scanStartedAtMs: start,
      absoluteDeadlineAtMs: start + 12_000, internalBudgetMs: 12_000, discoveryMode: "fast",
      region: process.env.CERTSCORE_OFFLINE_POLICY_REGION ?? "eu-west-1",
      browser: { newContext: async () => { throw new Error("No browser in retained-only replay"); } } as unknown as Browser,
      artifactWriter: {
        baseDir: ".",
        artifactPath: name => name,
        writeJsonArtifact: async name => name,
        writeTextArtifact: async (name, contents) => {
          artifacts.set(name, contents);
          return name;
        },
      },
    },
    links: [options.link ?? footerLink],
    existingObservations: [],
  });
  return { observations: applyGoverningPolicySelection(result.observations), artifacts, calls };
}

test("Armor All reviewed ownership rejects a different substantive notice at the same URL", async t => {
  const text = `${title} This notice applies to our EEA websites. Energizer Holdings is the data controller. ${redirectedPolicyText.repeat(4)}`;
  const { observations, calls } = await replayNotice(t, text);
  assert.deepEqual(calls, [noticeUrl]);
  assert.equal(observations[0]?.documentEvaluationState, "usable");
  assert.equal(observations[0]?.targetRelationship, "unknown");
  assert.equal(observations[0]?.governingPolicySelection?.state, "ineligible");
});

const retainedDir = process.env.CERTSCORE_ARMOR_ALL_RETAINED_DIR;

test("Armor All retained evidence verifies the exact Energizer notice and rejects changed bindings", {
  skip: !retainedDir,
}, async t => {
  const [noticeBytes, bundleBytes, diagnosticsBytes, sourceBytes] = await Promise.all(
    ["notice.txt", "bundle.json", "policy.json", "page-text.txt"].map(name => readFile(path.join(retainedDir!, name))),
  );
  const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
  assert.equal(sha256(noticeBytes!), "985bd6f632e2395e31fc27eee026d66b5b9a050dc86c9f8358dbbae70b2ba687");
  assert.equal(sha256(diagnosticsBytes!), "f8b89b31de07cc23f7fb5e59d47f378bf4129f0c06ece6438f14e73e22ccfa5b");
  assert.equal(sha256(sourceBytes!), "d81aa8b514fbb80ca45187046de8881f0187e8ac99b84d83ad5faf0aab7172c9");
  assert.match(sourceBytes!.toString(), /ARMOR ALL IS A TRADEMARK OF ENERGIZER AUTO\./);
  const bundle = parseCanonicalEvidenceArtifact(bundleBytes!, { schemaValidation: "caller" });
  assert.equal(bundle.scanId, "ab2f3d79-5531-43e1-9f29-acb249d6a9ef");
  const original = bundle.policySurfaceObservations.find(row => row.finalUrl === noticeUrl);
  assert.ok(original);
  assert.equal(original.governingPolicySelection?.state, "ineligible");
  assert.equal(original.documentTextCoverage?.status, "complete");
  assert.equal(original.targetRelationship, "unknown");
  assert.equal(original.discoveryMethod, "footer_link");
  assert.equal(original.directlyLinkedFromScannedPage, true);
  assert.equal(original.linkSourcePageUrl, sourceUrl);
  assert.equal(original.linkVisibility, "visible");
  const actualLink = {
    ...footerLink,
    linkText: original.linkText!,
    accessibleNameSource: original.accessibleNameSource,
    selector: original.selector,
  };
  const text = noticeBytes!.toString();
  assert.match(text, /This privacy notice explains how our websites/);
  assert.match(text, /Energizer Holdings is the Data Controller of all personal information collected in the EEA/);

  await t.test("complete directly linked notice becomes the governing policy", async t => {
    const { observations, calls, artifacts } = await replayNotice(t, text, { link: actualLink });
    assert.deepEqual(calls, [noticeUrl]);
    assert.ok([...artifacts.values()].includes(text), "replay retained the exact reviewed document body");
    const [verified] = observations;
    assert.equal(verified?.targetRelationship, "first_party_brand");
    assert.equal(verified.documentOwnerEntity, "Energizer Holdings, Inc.");
    assert.ok(verified.ownershipReasonCodes?.includes(reason));
    assert.equal(verified.governingPolicySelection?.state, "primary");
    assert.equal(verified.governingPolicyBodyAssessment?.state, "substantive");
    assert.equal(verified.documentTextCoverage?.status, "complete");
  });

  const editedText = text.replace("Your privacy and trust", "Your privacy and Trust");
  assert.notEqual(editedText, text);
  assert.equal(editedText.length, text.length);
  for (const [name, options, replayText = text] of [
    ["different site route", { link: { ...actualLink, pageUrl: "https://armorall.com/uk/" } }],
    ["different scan target", { link: actualLink, target: "https://example.org/" }],
    ["hidden link", { link: { ...actualLink, linkVisibility: "hidden" as const } }],
    ["redirect back to the exact notice", { link: actualLink, redirect: true }],
    ["edited notice with the same length", { link: actualLink }, editedText],
  ] as const) {
    await t.test(name, async t => {
      const { observations } = await replayNotice(t, replayText, options);
      assert.equal(observations[0]?.finalUrl, noticeUrl);
      assert.equal(observations[0]?.documentEvaluationState, "usable");
      assert.equal(observations[0]?.governingPolicySelection?.state, "ineligible");
      assert.ok(!observations[0]?.ownershipReasonCodes?.includes(reason));
    });
  }
});

const energizerGeometry = process.env.CERTSCORE_ENERGIZER_RETAINED_GEOMETRY;

test("Energizer retained banner evidence requires complete text and a positive EEA scope", {
  skip: !energizerGeometry,
}, async () => {
  const [geometry, bundle] = await Promise.all([
    readFile(energizerGeometry!),
    readFile(path.join(path.dirname(energizerGeometry!), "bundle.json")),
  ]);
  assert.equal(createHash("sha256").update(geometry).digest("hex"),
    "894c17ce1e98602fbb9655f9409aafd7b451d2c1bd81e548238da9625f3289e1");
  const captured = JSON.parse(geometry.toString()) as {
    candidates: Array<{ label: string; layer: string; intersectsViewport: boolean }>;
    containers: Array<{ htmlExcerpt: string }>;
  };
  assert.ok(captured.candidates.some(row =>
    row.label === "Privacy Policy" && row.layer === "footer" && !row.intersectsViewport));
  const page = "https://energizer.com/eu/ireland/";
  const [anchor] = extractCandidates(page,
    captured.containers.find(row => row.htmlExcerpt.includes(noticeUrl))?.htmlExcerpt ?? "", "")
    .filter(row => row.normalizedUrl === noticeUrl && row.linkText === "Cookie Policy");
  assert.ok(anchor);
  const retained = parseCanonicalEvidenceArtifact(bundle, { schemaValidation: "caller" });
  assert.equal(retained.scanId, "20f76ee7-a749-443d-ad26-e60fc4f9071e");
  const row = retained.policySurfaceObservations.find(row => row.finalUrl === noticeUrl);
  assert.ok(row?.textExcerpt);
  assert.equal(row.linkSourcePageUrl, page);
  assert.equal(row.documentEvaluationState, "insufficient");
  assert.equal(assessPolicyDocumentSubstance({
    surfaceType: "privacy_policy", title: row.title, text: row.textExcerpt, finalUrl: row.finalUrl,
  }).matchesExpectedSurface, true);
  const ownership = classifyPolicyDocumentOwnership({
    targetUrl: page, linkSourcePageUrl: page, documentUrl: noticeUrl, documentTitle: row.title,
    text: row.textExcerpt, directlyLinkedFromScannedPage: true,
  });
  const candidate = { ...anchor, linkSourcePageUrl: page, linkVisibility: row.linkVisibility,
    accessibleNameSource: row.accessibleNameSource };
  assert.equal(privacyDocumentCandidateFromRetainedBody({
    candidate, scannedPageUrl: page, title: row.title, text: row.textExcerpt,
    completeTextRetentionAvailable: row.documentTextCoverage?.status === "complete", ...ownership,
  }), undefined);

  // The other scan archived the complete body at the same URL. Use it to
  // exercise a new capture, never as replacement evidence for this scan.
  if (retainedDir) {
    const text = await readFile(path.join(retainedDir, "notice.txt"), "utf8");
    assert.equal(createHash("sha256").update(text).digest("hex"),
      "985bd6f632e2395e31fc27eee026d66b5b9a050dc86c9f8358dbbae70b2ba687");
    const complete = {
      candidate, scannedPageUrl: page, title: row.title, text, completeTextRetentionAvailable: true,
      ...classifyPolicyDocumentOwnership({ directlyLinkedFromScannedPage: true, linkSourcePageUrl: page,
        documentTitle: row.title, documentUrl: noticeUrl, targetUrl: page, text }),
    };
    assert.equal(privacyDocumentCandidateFromRetainedBody(complete)?.deterministicSurfaceType, "privacy_policy");
    assert.equal(privacyDocumentCandidateFromRetainedBody({
      ...complete, text: `This privacy notice excludes website visitors in Ireland. ${text}`,
    }), undefined);
    const controllerWithoutWebsiteScope = text.replace("This privacy notice explains how our websites", "More about our websites");
    assert.equal(privacyDocumentCandidateFromRetainedBody({ ...complete, text: controllerWithoutWebsiteScope }), undefined);
  }
});
