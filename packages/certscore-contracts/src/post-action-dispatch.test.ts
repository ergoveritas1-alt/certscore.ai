import assert from "node:assert/strict";
import test from "node:test";
import { buildPostActionObservationDispatchConfigs } from "./post-action-dispatch.js";

test("post-action dispatch remains default off", () => {
  assert.deepEqual(buildPostActionObservationDispatchConfigs({
    intent: { orchestrationMode: "sharded" },
    scanId: "scan-1",
    targetUrl: "https://example.com/",
  }), {});
});

test("ordinary public Accept dispatch requires all-eligible exact HTTPS authorization", () => {
  const ownedOnly = buildPostActionObservationDispatchConfigs({
    intent: {
      orchestrationMode: "sharded",
      postAcceptWorkerEnabled: true,
      postAcceptWorkerRolloutMode: "owned_canary",
    },
    scanId: "scan-public",
    targetUrl: "https://example.com/",
  });
  const allEligible = buildPostActionObservationDispatchConfigs({
    intent: {
      orchestrationMode: "sharded",
      postAcceptWorkerEnabled: true,
      postAcceptWorkerRolloutMode: "all_eligible",
    },
    scanId: "scan-public",
    targetUrl: "https://example.com/",
  });

  assert.equal(ownedOnly.postAcceptObservation, undefined);
  assert.equal(allEligible.postAcceptObservation?.interactionAuthorization.kind, "scan_target_resolution");
  assert.equal(allEligible.postAcceptObservation?.actionSearchTimeoutMs, 14_000);
  assert.deepEqual(allEligible.postAcceptObservation?.resolver, {
    kind: "canonical_cmp_registry",
    recipeSetId: "canonical-consent-control-accept-v3",
  });
  assert.equal(
    allEligible.postAcceptObservation?.interactionAuthorization.kind === "scan_target_resolution"
      ? allEligible.postAcceptObservation.interactionAuthorization.scanId
      : null,
    "scan-public",
  );
});

test("former owned canary pages use ordinary public dispatch rules for both actions", () => {
  const intent = {
    orchestrationMode: "sharded",
    postAcceptWorkerEnabled: true,
    postRefusalRejectWorkerEnabled: true,
  };
  for (const targetUrl of [
    "https://ergoveritas.com/testar1.html",
    "https://www.ergoveritas.com/.well-known/certscore-canary/post-refusal/reject-honored.html",
    "https://example.com/preferences",
  ]) {
    assert.deepEqual(buildPostActionObservationDispatchConfigs({ intent, scanId: "scan-off", targetUrl }), {});
    const active = buildPostActionObservationDispatchConfigs({
      intent: { ...intent, postAcceptWorkerRolloutMode: "all_eligible", postRefusalRejectWorkerRolloutMode: "all_eligible" },
      scanId: "scan-eligible",
      targetUrl,
    });
    for (const observation of [active.postAcceptObservation, active.postRefusalObservation]) {
      assert.equal(observation?.interactionAuthorization.kind, "scan_target_resolution");
      if (observation?.interactionAuthorization.kind === "scan_target_resolution") {
        assert.equal(observation.interactionAuthorization.requestedUrl, targetUrl);
      }
    }
    assert.equal(active.postAcceptObservation?.dispatchDelayMs, 1_000);
    assert.equal(active.postRefusalObservation?.dispatchDelayMs, 500);
  }
});
