import assert from "node:assert/strict";
import test from "node:test";
import type { S3Client } from "@aws-sdk/client-s3";
import {
  ERGOVERITAS_HOMEPAGE,
  ERGOVERITAS_HOMEPAGE_REJECT_PAGE,
  ergoVeritasProductionGrantKey,
  ergoVeritasProductionLaterReturns,
  ergoVeritasProductionPages,
  ergoVeritasProductionRejectTarget,
  readErgoVeritasProductionGrant,
  type ErgoVeritasProductionGrant,
} from "@certscore/contracts";
import { claimProductionLaterReturn } from "./ergoveritas-production-journeys";

const grant = {
  version: "certscore.ergoveritas-production-journeys.v1",
  scanId: "e6201206-9363-4aa0-a3da-c350e9fc5525",
  organizationId: "dc504cfc-561d-4cf5-ae6b-e36a4b732446",
  userId: "test-owner",
  region: "us-west-1",
  issuedAtMs: Date.now() - 1_000,
  expiresAtMs: Date.now() + 60_000,
} satisfies ErgoVeritasProductionGrant;

test("the production crawl has six exact targets and each Reject page is distinct", () => {
  assert.equal(new Set(ergoVeritasProductionPages).size, 6);
  assert.equal(ergoVeritasProductionPages[0], ERGOVERITAS_HOMEPAGE);
  assert.equal(ergoVeritasProductionRejectTarget(ERGOVERITAS_HOMEPAGE), ERGOVERITAS_HOMEPAGE_REJECT_PAGE);
  for (const url of ergoVeritasProductionPages) {
    const choicePage = ergoVeritasProductionRejectTarget(url);
    assert.ok(choicePage);
    assert.notEqual(choicePage, url);
    assert.equal(new URL(choicePage).origin, new URL(url).origin);
    assert.equal(ergoVeritasProductionRejectTarget(url + "?other=1"), undefined);
  }
  assert.equal(ergoVeritasProductionRejectTarget("https://ergoveritas.com/"), undefined);
});

test("a production grant is bound to one scan and one region and has a bounded life", () => {
  assert.deepEqual(readErgoVeritasProductionGrant(grant, grant.scanId, grant.region), grant);
  assert.equal(readErgoVeritasProductionGrant(grant, grant.organizationId, grant.region), undefined);
  assert.equal(readErgoVeritasProductionGrant(grant, grant.scanId, "eu-west-1"), undefined);
  assert.equal(readErgoVeritasProductionGrant(grant, grant.scanId, grant.region, grant.expiresAtMs), undefined);
  assert.equal(readErgoVeritasProductionGrant({ ...grant, expiresAtMs: grant.issuedAtMs + 3_600_001 }, grant.scanId, grant.region), undefined);
});

test("duplicate attempts get one claim per later-return path, independently", async () => {
  const retained = new Map<string, string>();
  const store = {
    async send(command: { input: { Key: string; Body: string; IfNoneMatch: string } }) {
      const { Key, Body, IfNoneMatch } = command.input;
      assert.equal(IfNoneMatch, "*");
      if (retained.has(Key)) throw Object.assign(new Error(), { name: "PreconditionFailed" });
      retained.set(Key, Body);
    },
  } as unknown as Pick<S3Client, "send">;
  const shared = { grant, store, bucket: "test-artifacts", prefix: "test/", signal: new AbortController().signal };
  for (const path of ["reject", "withdrawal"] as const) {
    const url = ergoVeritasProductionLaterReturns[path];
    const outcomes = await Promise.all(["attempt-1", "attempt-2"].map(attemptId =>
      claimProductionLaterReturn({ ...shared, path, url, attemptId })));
    assert.equal(outcomes.filter(Boolean).length, 1);
    const key = ergoVeritasProductionGrantKey(shared.prefix, grant.scanId);
    assert.equal(retained.get(key.replace("ergoveritas-production-grant.json", `later-return-claims/${path}`)), "attempt-1");
    assert.equal(await claimProductionLaterReturn({ ...shared, path, url: ERGOVERITAS_HOMEPAGE, attemptId: "other-page" }), false);
  }
});
