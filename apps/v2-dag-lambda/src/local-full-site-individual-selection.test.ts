import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { claimLocalIndividualSelection } from "./local-full-site-individual-selection";

test("Individual selection claims one independent slot per site scan", async t => {
  const root = await mkdtemp(join(tmpdir(), "certscore-individual-selection-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const scanId = randomUUID();
  const outcomes = await Promise.all(Array.from({ length: 6 }, () => claimLocalIndividualSelection(scanId, root)));
  assert.equal(outcomes.filter(Boolean).length, 1);
  assert.equal(await claimLocalIndividualSelection(scanId, root), false);
  assert.equal(await claimLocalIndividualSelection(randomUUID(), root), true);
});
