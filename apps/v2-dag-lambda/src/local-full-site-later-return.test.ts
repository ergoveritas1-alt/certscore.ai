import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { claimLocalIndividualSelection, claimLocalLaterReturn, isSelectedLocalLaterReturn } from "./local-full-site-later-return";

test("each opt-in binds one exact page for its path and scan", () => {
  const scanId = randomUUID();
  const a = "http://127.0.0.1:3450/a";
  const b = "http://127.0.0.1:3450/b";
  const env = {
    CERTSCORE_LOCAL_REJECT_RETURN_SCAN_ID: scanId,
    CERTSCORE_LOCAL_REJECT_RETURN_PAGE_URL: a,
    CERTSCORE_LOCAL_WITHDRAWAL_RETURN_SCAN_ID: scanId,
    CERTSCORE_LOCAL_WITHDRAWAL_RETURN_PAGE_URL: b,
  };
  assert(isSelectedLocalLaterReturn(scanId, a, "reject", env));
  assert(isSelectedLocalLaterReturn(scanId, b, "withdrawal", env));
  assert(!isSelectedLocalLaterReturn(scanId, b, "reject", env));
  assert(!isSelectedLocalLaterReturn(scanId, a, "withdrawal", env));
  assert(!isSelectedLocalLaterReturn(randomUUID(), a, "reject", env));
  assert(!isSelectedLocalLaterReturn(scanId, a, "reject", {}));
});

test("concurrent page attempts and retries share one slot per path", async t => {
  const root = await mkdtemp(join(tmpdir(), "certscore-later-return-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const scanId = randomUUID();
  const outcomes = await Promise.all(Array.from({ length: 8 }, () => claimLocalLaterReturn(scanId, "reject", root)));
  assert.equal(outcomes.filter(Boolean).length, 1);
  assert.equal(await claimLocalLaterReturn(scanId, "reject", root), false);
  assert.equal(await claimLocalLaterReturn(scanId, "withdrawal", root), true);
  assert.equal(await claimLocalLaterReturn(scanId, "withdrawal", root), false);
  assert.equal(await claimLocalLaterReturn(randomUUID(), "reject", root), true);
});

test("Individual selection claims one independent slot per site scan", async t => {
  const root = await mkdtemp(join(tmpdir(), "certscore-individual-selection-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const scanId = randomUUID();
  const outcomes = await Promise.all(Array.from({ length: 6 }, () => claimLocalIndividualSelection(scanId, root)));
  assert.equal(outcomes.filter(Boolean).length, 1);
  assert.equal(await claimLocalIndividualSelection(scanId, root), false);
  assert.equal(await claimLocalIndividualSelection(randomUUID(), root), true);
  assert.equal(await claimLocalLaterReturn(scanId, "reject", root), true);
});
