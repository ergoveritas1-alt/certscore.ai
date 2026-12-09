import assert from "node:assert/strict";
import test from "node:test";
import { MAX_PAGE_ALLOWANCE, pageAllowanceChangeSchema } from "./page-allowance";

test("saving zero sets an allowance and only an explicit reset removes it", () => {
  assert.equal(pageAllowanceChangeSchema.parse({ intent: "save", allowance: "0" }), 0);
  assert.equal(pageAllowanceChangeSchema.parse({ intent: "reset", allowance: "0" }), null);
  assert.equal(pageAllowanceChangeSchema.safeParse({ intent: "save", allowance: "" }).success, false);
  assert.equal(pageAllowanceChangeSchema.safeParse({ allowance: "50" }).success, false);
});

test("the allowance accepts whole numbers within the database integer range", () => {
  assert.equal(pageAllowanceChangeSchema.parse({ intent: "save", allowance: String(MAX_PAGE_ALLOWANCE) }), MAX_PAGE_ALLOWANCE);
  for (const allowance of [null, "-1", "2.5", "1e3", String(MAX_PAGE_ALLOWANCE + 1)]) {
    assert.equal(pageAllowanceChangeSchema.safeParse({ intent: "save", allowance }).success, false);
  }
});
