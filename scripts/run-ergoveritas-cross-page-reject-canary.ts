import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CROSS_PAGE_REJECT_PILOT_VERSION,
  ERGOVERITAS_CROSS_PAGE_REJECT_ROOT,
  crossPageRejectEvidenceSchema,
} from "@certscore/contracts";
import { handler } from "../apps/v2-dag-lambda/src/handler.js";

async function main() {
  const [variant, ...extra] = process.argv.slice(2);
  if ((variant !== "dirty" && variant !== "clean") || extra.length) {
    throw new Error("Specify exactly one ErgoVeritas variant: dirty or clean.");
  }
  if (process.env.CERTSCORE_ERGOVERITAS_CROSS_PAGE_REJECT_CANARY !== "1") {
    throw new Error("The exact-route ErgoVeritas canary gate is disabled.");
  }
  const dir = path.resolve("artifacts/cross-page-reject-localhost");
  const selection = JSON.parse(await readFile(path.join(dir, "ergoveritas-selection.json"), "utf8")) as {
    selected?: Array<{ url?: string }>;
  };
  const auditedUrl = ERGOVERITAS_CROSS_PAGE_REJECT_ROOT + variant + ".html";
  if (!Array.isArray(selection.selected) || selection.selected.length !== 2 ||
      !selection.selected.some(target => target.url === auditedUrl)) {
    throw new Error("The exact variant is missing from the approved two-target calibration selection.");
  }
  const scanId = "ergoveritas-return-" + variant + "-" + randomUUID();
  const receipt = crossPageRejectEvidenceSchema.parse(await handler({
    contractVersion: CROSS_PAGE_REJECT_PILOT_VERSION,
    scanId,
    auditedUrl,
    rejectUrl: ERGOVERITAS_CROSS_PAGE_REJECT_ROOT + "reject.html",
  }));

  const file = path.join(dir, receipt.scanId + ".json");
  await mkdir(dir, { recursive: true });
  await writeFile(file, JSON.stringify(receipt, null, 2) + "\n", { flag: "wx" });
  console.log(file);

  const { before, returned } = receipt;
  assert.equal(receipt.outcome, "completed");
  assert.ok(before && returned);
  assert.equal(before.networkCapture, "complete");
  assert.equal(returned.networkCapture, "complete");
  assert.equal(returned.decisionCookie, "sent");
  assert.equal(returned.decisionReadback, "denied");
  assert.deepEqual(returned.prompt, { start: "hidden", end: "hidden" });
  const analytics = (sample: typeof before) => sample.requests.filter(row => row.path.endsWith("/analytics.json"));
  assert.equal(analytics(before).length, 1);
  assert.equal(analytics(before)[0]!.status, 200);
  assert.equal(before.fixtureAnalyticsStorage, "present");
  assert.equal(analytics(returned).length, variant === "dirty" ? 1 : 0);
  assert.equal(returned.fixtureAnalyticsStorage, variant === "dirty" ? "present" : "absent");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
