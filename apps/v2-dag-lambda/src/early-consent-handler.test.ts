import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import dns from "node:dns/promises";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import {
  buildPostActionObservationDispatchConfigs, postAcceptEvidencePacketSchema, postRefusalEvidencePacketSchema,
} from "@certscore/contracts";
import { ACCEPT_FIRST_LAYER_GATE_MS, type AcceptFirstLayerProof } from "@certscore/scan-core/accept-first-layer-gate";
import type { RejectFirstLayerProof } from "@certscore/scan-core/reject-gate-shadow-receipt";
import {
  awaitPostRefusalWorkerWithinTailBudget, dedicatedConsentLanes, handler, notifyObservedActionLanes, parseLocalV2DagLambdaDispatchPayload,
  LOCAL_V2_DAG_LAMBDA_AWS_REGIONS, LOCAL_V2_DAG_LAMBDA_DISPATCH_CONTRACT_VERSION,
  LOCAL_V2_DAG_SCAN_PROCESSOR, LOCAL_V2_DAG_SCANNER_RUNTIME, POST_ACCEPT_WORKER_FEATURE_FLAG,
  POST_ACCEPT_WORKER_MAX_TAIL_WAIT_MS, POST_REFUSAL_REJECT_WORKER_FEATURE_FLAG,
  POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS, postRefusalParentDispatchSha256,
} from "./handler";
import { CONSENT_CLICK_CHECKPOINT_FILES, verifyConsentClickCheckpoint } from "./reject-click-checkpoint";

const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const url = "https://93.184.215.14/";
const actions = ["accept", "reject"] as const;
const osanoScript = "https://cmp.osano.com/offline/cmp-fixture/osano.js";

test("Action workers use the real prepared dispatch, release store and retained receipt path", { timeout: 200_000 }, async t => {
  for (const [name, value] of Object.entries({
    [POST_ACCEPT_WORKER_FEATURE_FLAG]: "1",
    [POST_REFUSAL_REJECT_WORKER_FEATURE_FLAG]: "1",
    CERTSCORE_ACCEPT_GATE_PRODUCTION_ENFORCE: "1",
    CERTSCORE_REJECT_GATE_PRODUCTION_ENFORCE: "1",
    CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true",
    CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET: "fixture-artifacts",
    CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_PREFIX: "fixtures",
    CERTSCORE_EARLY_CONSENT_NAVIGATION_ENABLED: undefined,
    // Recreate the legacy setting to prove it cannot bypass the shared gate.
    CERTSCORE_CA_WORKER_CONSENT_DISCOVERY_ENABLED: "1",
  })) {
    const prior = process.env[name];
    if (value === undefined) delete process.env[name]; else process.env[name] = value;
    t.after(() => { if (prior === undefined) delete process.env[name]; else process.env[name] = prior; });
  }
  t.mock.method(dns, "lookup", async (hostname: string) => {
    assert.ok(["track.hubspot.com", "cmp.osano.com"].includes(hostname), "Only intercepted fixture URLs need DNS");
    return [{address: "93.184.215.14", family: 4}];
  });
  const workspaceRoot = await mkdtemp(path.join(tmpdir(), "certscore-early-handler-"));
  t.after(() => rm(workspaceRoot, { recursive: true, force: true }));

  const cases = [
    { mode: "flag_off", region: "us-west-1" },
    { mode: "flag_on", region: "us-west-1" },
    { mode: "registered_flag_off", region: "us-west-1" },
    { mode: "registered_flag_on", region: "us-west-1" },
    ...LOCAL_V2_DAG_LAMBDA_AWS_REGIONS.flatMap(region => [
      { mode: "blocked", region }, { mode: "delayed_borlabs_redirect", region }, { mode: "delayed_osano", region }, { mode: "delayed_osano_short", region },
    ] as const),
  ] as const;
  for (const {mode, region} of cases) await t.test(`${region} ${mode}`, async sub => {
    const delayedRedirect = mode === "delayed_borlabs_redirect";
    const shortOsano = mode === "delayed_osano_short";
    const osano = mode === "delayed_osano" || shortOsano;
    const frankfurtOsano = osano && region === "eu-central-1";
    const registered = mode === "registered_flag_off" || mode === "registered_flag_on" || delayedRedirect || osano;
    const expectedEarly = mode !== "flag_off" && mode !== "registered_flag_off";
    if (!expectedEarly) delete process.env.CERTSCORE_EARLY_CONSENT_NAVIGATION_ENABLED;
    else process.env.CERTSCORE_EARLY_CONSENT_NAVIGATION_ENABLED = "1";
    const scanId = randomUUID();
    const target = frankfurtOsano ? new URL("de/", url).href : delayedRedirect ? new URL("en/", url).href : url;
    const auth = { kind: "scan_target_resolution", authorizationId: "sharded_scan_resolved_exact_target.v2",
      scanId, requestedUrl: url, maxRedirects: 1, resolutionTimeoutMs: frankfurtOsano ? 5_000 : 750 };
    const config = { enabled: true, rolloutMode: "all_eligible", interactionAuthorization: auth,
      actionSearchTimeoutMs: 5_000, confirmationTimeoutMs: 500, observationWindowMs: 100 };
    const {postAcceptObservation: productionAccept, postRefusalObservation: productionReject} = buildPostActionObservationDispatchConfigs({
      scanId, targetUrl: url, intent: {
        postAcceptWorkerEnabled: true, postAcceptWorkerRolloutMode: "all_eligible",
        orchestrationMode: "sharded", postRefusalRejectWorkerEnabled: true, postRefusalRejectWorkerRolloutMode: "all_eligible",
      },
    });
    assert.ok(productionAccept && productionReject);
    const payload = parseLocalV2DagLambdaDispatchPayload({
      artifactOnly: true, awsRegion: region, callbackCorrelationId: scanId, scanId, targetEnvironment: "production",
      contractVersion: LOCAL_V2_DAG_LAMBDA_DISPATCH_CONTRACT_VERSION, functionName: "offline-fixture",
      hostname: new URL(url).hostname, targetUrl: url, localCallbackUrl: null, orchestrationMode: "sharded",
      processor: LOCAL_V2_DAG_SCAN_PROCESSOR, productionFindingIntegration: false, profile: "tiny",
      resultHandoff: "sqs", resultPurpose: "persisted_scan", scannerRuntime: LOCAL_V2_DAG_SCANNER_RUNTIME,
      resultQueueUrl: `https://sqs.${region}.amazonaws.com/123/fixture`, vpcMode: "none",
      postAcceptObservation: delayedRedirect ? productionAccept :
        { ...config, resolver: { kind: "canonical_cmp_registry", recipeSetId: "canonical-consent-control-accept-v6" } },
      postRefusalObservation: registered ? productionReject :
        { ...config, resolver: { kind: "canonical_cmp_registry", recipeSetId: "canonical-consent-control-reject-v23" } },
    });
    const parentDispatchSha256 = postRefusalParentDispatchSha256(payload);
    const acceptLabel = frankfurtOsano ? "Alle akzeptieren" : "Accept all";
    const rejectLabel = frankfurtOsano ? "Nicht wesentliche Cookies ablehnen" :
      osano ? "Reject Non-Essential" : registered ? "Accept essential cookies" : "Reject all";
    const osanoRejectClass = shortOsano ? "osano-cm-deny" : region === "eu-west-1" ? "osano-cm-deny-all" : "osano-cm-denyAll";
    const osanoAcceptClass = shortOsano ? "osano-cm-accept" : "osano-cm-accept-all";
    const acceptSelector = osano ? `button.${osanoAcceptClass}` : "#accept";
    const rejectSelector = osano ? `button.${osanoRejectClass}` : "#reject";
    const borlabsState = registered && !osano ? `
      let grants = { essential: false, analytics: false };
      window.borlabsCookieConfig = { settings: { dialogShowDialog: true }, services: {
        essential: { id: "essential", serviceGroupId: "essential" }, analytics: { id: "analytics", serviceGroupId: "statistics" },
      } };
      window.BorlabsCookie = { Consents: { hasConsent: id => grants[id] } };
      document.querySelector("section").addEventListener("click", event => {
        if (!event.isTrusted) return;
        grants = { essential: true, analytics: event.target.id === "accept" };
        dispatchEvent(new Event("borlabs-cookie-consent-saved"));
        document.querySelector("section").hidden = true;
        if (${delayedRedirect} && event.target.id === "reject") {
          setTimeout(() => fetch("https://track.hubspot.com/__ptq.gif?k=1"), 650);
        }
      });
      document.querySelector("section").hidden = false;` : "";
    const osanoState = `
      let state = {ESSENTIAL:"ACCEPT",STORAGE:"DENY",ANALYTICS:"DENY",MARKETING:"DENY",PERSONALIZATION:"DENY",OPT_OUT:"DENY"};
      const listeners = [];
      window.Osano = {cm:{getConsent:()=>({...state}),addEventListener:(name,fn)=>{if(name==="osano-cm-consent-saved")listeners.push(fn);}}};
      const banner = document.querySelector("section");
      banner.addEventListener("click", event => {
        if (!event.isTrusted) return;
        const accepting = event.target.id === "accept";
        const saved = {...state,OPT_OUT:accepting?"DENY":"ACCEPT"};
        if (accepting) for(const key of ["ANALYTICS","MARKETING","PERSONALIZATION"]) saved[key]="ACCEPT";
        const receipt = JSON.stringify({consent:{...saved,iab:{v2:{p:{c:{},li:{}},v:{c:{},li:{}}}},extUsrData:""},consentTimestamp:Date.now()});
        localStorage.setItem("osano_consentmanager",receipt);
        document.cookie = "osano_consentmanager="+receipt+";Path=/;Secure";
        // The exposed API does not see the Reject write, as in a duplicate store.
        if (accepting) {state=saved;listeners.forEach(fn=>fn(state));}
        banner.hidden = true;
        fetch("/clicked/" + event.target.id + (event.target.dataset.replacement ? "?replacement=1" : ""));
      });
      banner.hidden = false;`;
    const fixtureHtml = osano ? `<!doctype html>
      <section hidden class="osano-cm-window" role="dialog" aria-label="Cookie consent">
        <p>Choose whether to allow optional cookies.</p>
        <button id="accept" class="${osanoAcceptClass}">${acceptLabel}</button>
        <button id="reject" class="${osanoRejectClass}">${rejectLabel}</button>
      </section><script async src="${osanoScript}"></script>` : `<!doctype html>
      <section ${delayedRedirect ? "hidden" : ""} ${registered ? 'id="BorlabsCookieBox" class="brlbs-cmpnt-dialog brlbs-cmpnt-dialog-box-entrance"' : 'class="cookie-banner"'}
        role="dialog" aria-label="Cookie consent"><p>Choose whether to allow optional cookies.</p>
        <button id="accept" class="brlbs-btn-accept-all">Accept all</button>
        <button id="reject" class="brlbs-btn-accept-only-essential">${rejectLabel}</button>
      </section>
      <script>
        document.querySelector("section").addEventListener("click", event => {
          if (event.isTrusted) fetch("/clicked/" + event.target.id);
        });
        ${delayedRedirect ? "" : borlabsState}
      </script>${delayedRedirect ? '<script async src="/borlabs-cookie.js"></script>' : ""}`;
    const visits: number[] = [];
    const clicks: string[] = [];
    const replacementClicks: string[] = [];
    let browserCount = 0;
    const launch = chromium.launch.bind(chromium);
    sub.mock.method(chromium, "launch", async () => {
      browserCount++;
      const browser = await launch({
        args: ["--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND"],
        proxy: {server: "http://127.0.0.1:1"},
      });
      sub.after(() => browser.close());
      const openContext = browser.newContext.bind(browser);
      sub.mock.method(browser, "newContext", async (...args: Parameters<typeof openContext>) => {
        const context = await openContext({ ...args[0], serviceWorkers: "block" });
        if (shortOsano) {
          const newPage = context.newPage.bind(context);
          sub.mock.method(context, "newPage", async () => {
            const page = await newPage();
            const evaluate = page.evaluate.bind(page);
            let replaced = false;
            page.evaluate = (async (pageFunction: unknown, argument?: unknown) => {
              if (!replaced && (argument as {provider?: string} | undefined)?.provider === "osano") {
                replaced = await evaluate(() => {
                  const banner = document.querySelector<HTMLElement>(".osano-cm-window");
                  if (!banner || banner.hidden) return false;
                  for (const button of banner.querySelectorAll("button")) {
                    const replacement = button.cloneNode(true) as HTMLButtonElement;
                    replacement.dataset.replacement = "true";
                    button.replaceWith(replacement);
                  }
                  return true;
                });
              }
              return evaluate(pageFunction as never, argument as never);
            }) as typeof page.evaluate;
            return page;
          });
        }
        await context.route("**/*", async route => {
          const request = route.request().url();
          if (frankfurtOsano && request === url) {
            visits.push(performance.now());
            // Frankfurt's early browser briefly sees the requested route before
            // the locale redirect commits to the proof-bound German page.
            return route.fulfill({contentType: "text/html",
              body: `<script>setTimeout(() => location.replace(${JSON.stringify(target)}), 7500)</script>`});
          }
          if (delayedRedirect && request === url) {
            return route.fulfill({contentType: "text/html", body: `<script>location.replace(${JSON.stringify(target)})</script>`});
          }
          if (request === target) {
            if (!frankfurtOsano) visits.push(performance.now());
            return route.fulfill({ contentType: "text/html", body: fixtureHtml });
          }
          if (osano && request === osanoScript) {
            // A normal six-second proof-first worker cannot wait for this banner.
            await delay(frankfurtOsano ? 100 : 6_750);
            return route.fulfill({contentType: "text/javascript", body: osanoState});
          }
          if (delayedRedirect && request === new URL("/borlabs-cookie.js", url).href) {
            // A worker that navigates at release cannot see the banner while proof is fresh.
            await delay(6_750);
            return route.fulfill({contentType: "text/javascript", body: borlabsState});
          }
          if (delayedRedirect && request === "https://track.hubspot.com/__ptq.gif?k=1") {
            return route.fulfill({status: 200, headers: {"access-control-allow-origin": "*"}, body: ""});
          }
          const clickUrl = new URL(request);
          if (clickUrl.origin === new URL(url).origin &&
              ["/clicked/accept", "/clicked/reject"].includes(clickUrl.pathname)) {
            const action = clickUrl.pathname.split("/").at(-1)!;
            clicks.push(action);
            if (clickUrl.searchParams.get("replacement") === "1") replacementClicks.push(action);
            return route.fulfill({ status: 204 });
          }
          return route.abort();
        });
        return context;
      });
      return browser;
    });

    type WorkerOptions = NonNullable<Parameters<typeof handler>[1]>;
    const objects = new Map<string, { bytes: Buffer; etag: string; sha256?: string }>();
    const s3Client: NonNullable<WorkerOptions["s3Client"]> = { async send({ input }, options) {
      options?.abortSignal?.throwIfAborted();
      const key = input.Key!;
      const current = objects.get(key);
      if ((input.IfNoneMatch === "*" && current) || (input.IfMatch && input.IfMatch !== current?.etag)) {
        throw Object.assign(new Error("Conditional fixture write failed"), { name: "PreconditionFailed" });
      }
      assert.ok(Buffer.isBuffer(input.Body) || typeof input.Body === "string");
      const bytes = Buffer.from(input.Body);
      const etag = `"${sha(bytes)}"`;
      objects.set(key, { bytes, etag, sha256: input.Metadata?.sha256 });
      return { ETag: etag, $metadata: {} };
    } };
    const s3GetClient: NonNullable<WorkerOptions["s3GetClient"]> = { async send({ input }, options) {
      options?.abortSignal?.throwIfAborted();
      const row = objects.get(input.Key!);
      assert.ok(row);
      return { ETag: row.etag, ContentLength: row.bytes.length, ContentRange: `bytes 0-${row.bytes.length - 1}/${row.bytes.length}`,
        Metadata: row.sha256 ? { sha256: row.sha256 } : {},
        Body: { transformToByteArray: async () => row.bytes } as never, $metadata: {} };
    } };
    const invocations: string[] = [];
    const rejectNotices: Parameters<NonNullable<WorkerOptions["onRejectPacketReady"]>>[0][] = [];
    // The delayed Osano page takes 6.75 seconds before it can accept input.
    // Leave room for the full Reject observation and packet upload in this harness.
    const preparations = dedicatedConsentLanes({
      payload, signalFor: () => AbortSignal.timeout(osano ? 22_000 : 16_000),
      deadlineAtMs: Date.now() + (osano ? 22_000 : 15_000), s3Client, s3GetClient,
      lambdaClient: { async send(command, options) {
        const dispatch = JSON.parse(Buffer.from(command.input.Payload!).toString("utf8"));
        invocations.push(dispatch.workerLane);
        assert.ok(dispatch.actionPreparation);
        assert.equal(dispatch.acceptFirstLayerProof ?? dispatch.rejectFirstLayerProof, undefined);
        const result = await handler(dispatch, { s3Client, s3GetClient, workspaceRoot, callerSignal: options?.abortSignal,
          onRejectPacketReady: notice => { rejectNotices.push(notice); },
        });
        return { StatusCode: 200, Payload: Buffer.from(JSON.stringify(result)) };
      } },
    });
    const hint = { layerInspected: "first_layer", captureStatus: "observed",
      controls: actions.map(action => ({ actionType: `${action}_all`, visible: true })) } as Parameters<typeof notifyObservedActionLanes>[2];
    const consentWorker = { ...payload, workerLane: "consent_proof" as const };
    notifyObservedActionLanes({ onObservedAction: preparations.observe }, consentWorker, hint);
    notifyObservedActionLanes({ onObservedAction: preparations.observe }, consentWorker, hint);

    await testWait(() => [...objects].filter(([key, row]) => key.includes("/preparation/") &&
      JSON.parse(row.bytes.toString()).state === "ready").length === 2);
    if (expectedEarly) await testWait(() => visits.length === 2);
    assert.equal(visits.length, expectedEarly ? 2 : 0);
    assert.deepEqual(clicks, []);
    const lanes = actions.map(action => preparations.decide(action)!);

    if (mode === "blocked") {
      await Promise.all(lanes.map(lane => lane.decline()));
      await Promise.all(lanes.map(lane => assert.rejects(lane.result, /action_release_unavailable/)));
      assert.deepEqual(clicks, []);
      assert.equal([...objects.keys()].some(key => key.endsWith("ClickCheckpoint.json")), false);
    } else {
      if (delayedRedirect || osano) {
        await delay(Math.max(0, Math.max(...visits) + 5_750 - performance.now()));
        assert.deepEqual(clicks, [], "No input while the page waits for proof");
      }
      const releaseStartedAt = performance.now();
      const issuedAtMs = Date.now();
      const scope = { scanId, issuedAtMs, expiresAtMs: issuedAtMs + ACCEPT_FIRST_LAYER_GATE_MS };
      const hashes = { parentDispatchSha256, sourceSha256: sha("source"), geometrySha256: sha("geometry"),
        requestedTargetSha256: sha(url), documentSha256: sha(target) };
      const accept: AcceptFirstLayerProof = { ...scope, ...hashes, version: "certscore.accept-first-layer-proof.v1",
        selectorSha256: sha(acceptSelector), labelSha256: sha(acceptLabel), exactSelector: acceptSelector };
      const reject: RejectFirstLayerProof = { ...scope, exactSelector: rejectSelector, outcome: "qualified",
        binding: { ...hashes, documentTokenSha256: sha("loader"), selectorSha256: sha(rejectSelector),
          labelSha256: sha(rejectLabel), selectorEvidence: "verified_geometry", labelMatch: "exact" } };
      let releasedAccept = accept;
      let releasedReject = reject;
      assert.deepEqual(await Promise.all([
        lanes[0]!.release(accept, () => scope.expiresAtMs, proof => { releasedAccept = proof; }),
        lanes[1]!.release(reject, () => scope.expiresAtMs, proof => { releasedReject = proof; }),
      ]), [true, true]);
      if (delayedRedirect) {
        const joins = await Promise.all(lanes.map((lane, index) => {
          const action = actions[index];
          const packetField = action === "accept" ? "postAcceptPacketUri" : "postRefusalPacketUri";
          const workerPromise = lane.result.then(result => {
            assert.equal(result.scanId, scanId);
            assert.equal(result.workerLane, `${action}_observation`);
            const uri = result.artifactPointers?.[packetField];
            assert.ok(uri);
            const object = objects.get(new URL(uri).pathname.slice(1));
            assert.ok(object);
            assert.deepEqual(result.artifactMetadata?.[packetField], {
              sha256: sha(object.bytes), sizeBytes: object.bytes.length,
            });
            const schema = action === "accept" ? postAcceptEvidencePacketSchema : postRefusalEvidencePacketSchema;
            const packet = schema.parse(JSON.parse(object.bytes.toString()));
            assert.equal(packet.parentScanId, scanId);
            assert.equal(packet.exactTargetSha256, sha(target));
            assert.equal(packet.interactionDiagnostics?.click.outcome, "completed");
            sub.diagnostic(JSON.stringify({action, verifiedPacketMs: Date.now() - issuedAtMs}));
          });
          return awaitPostRefusalWorkerWithinTailBudget({
            abortController: new AbortController(),
            passiveLaneBarrierCompletedAtMs: issuedAtMs,
            maxTailWaitMs: action === "accept" ? POST_ACCEPT_WORKER_MAX_TAIL_WAIT_MS : POST_REFUSAL_REJECT_WORKER_MAX_TAIL_WAIT_MS,
            workerPromise,
          });
        }));
        assert.deepEqual(joins, [true, true]);
      }
      for (const binding of [{ action: "accept", proof: releasedAccept }, { action: "reject", proof: releasedReject }] as const) {
        const key = `fixtures/${scanId}/lanes/${binding.action}_observation/${CONSENT_CLICK_CHECKPOINT_FILES[binding.action]}`;
        await testWait(() => objects.has(key));
        const receipt = objects.get(key);
        assert.ok(receipt, `Missing ${binding.action} receipt`);
        const verified = verifyConsentClickCheckpoint({ body: receipt.bytes, metadataSha256: receipt.sha256, binding,
          coordinatorDispatchAtMs: binding.proof.issuedAtMs, verifiedAtMs: Date.now(), deadlineAtMs: binding.proof.expiresAtMs });
        assert.ok(verified);
        const reserveMs = binding.proof.expiresAtMs - verified.completedAtMs;
        assert.ok(reserveMs >= 200);
        sub.diagnostic(JSON.stringify({ mode, action: binding.action, reserveMs }));
      }
      assert.deepEqual((await Promise.all(lanes.map(lane => lane.result))).map(result => result.status), ["completed", "completed"]);
      assert.deepEqual([...clicks].sort(), actions);
      if (shortOsano) assert.deepEqual([...replacementClicks].sort(), actions);
      if (registered) {
        const key = `fixtures/${scanId}/lanes/reject_observation/PostRefusalEvidencePacket.json`;
        const retained = objects.get(key);
        assert.ok(retained);
        const packet = postRefusalEvidencePacketSchema.parse(JSON.parse(retained.bytes.toString()));
        assert.equal(packet.refusalRegistration.status, "confirmed", JSON.stringify(packet.confirmationDiagnostics));
        if (osano) {
          assert.match(packet.resolver.recipeId ?? "", /^canonical-cmp:Osano:reject:/);
          assert.equal(packet.decisionEvidence?.osanoReceiptEvidence?.policyVersion, "osano_host_only_json_receipt.v1");
          assert.equal(packet.decisionEvidence?.decision, "denied");
          assert.equal(packet.actionControlProof?.accessibleLabel, rejectLabel);
          assert.equal(packet.actionControlProof?.selectorHint, rejectSelector);
          assert.ok(packet.interactionDiagnostics?.resolver.snapshots.every(snapshot => snapshot.source !== "canonical_geometry"));
          const acceptKey = `fixtures/${scanId}/lanes/accept_observation/PostAcceptEvidencePacket.json`;
          const retainedAccept = objects.get(acceptKey);
          assert.ok(retainedAccept);
          const accepted = postAcceptEvidencePacketSchema.parse(JSON.parse(retainedAccept.bytes.toString()));
          assert.equal(accepted.acceptanceRegistration.status, "confirmed");
          assert.equal(accepted.actionControlProof?.selectorHint, acceptSelector);
          assert.equal(accepted.actionControlProof?.accessibleLabel, acceptLabel);
          assert.equal(accepted.targetUrl, target);
          assert.equal(packet.targetUrl, target);
          assert.ok(accepted.interactionDiagnostics?.resolver?.snapshots.every(snapshot => snapshot.source !== "canonical_geometry"));
        }
        if (delayedRedirect) {
          assert.equal(packet.timing.observationExitReason, "non_essential_request_observed");
          const acceptPacket = [...objects].find(([key]) => key.endsWith("/PostAcceptEvidencePacket.json"))?.[1];
          assert.ok(acceptPacket);
          const accepted = postAcceptEvidencePacketSchema.parse(JSON.parse(acceptPacket.bytes.toString()));
          assert.equal(accepted.acceptanceRegistration.status, "confirmed");
          assert.equal(accepted.targetUrl, target);
          assert.equal(packet.targetUrl, target);
          assert.ok(accepted.timing.observationMs >= productionAccept.observationWindowMs);
          assert.deepEqual(rejectNotices, []);
        } else {
          assert.equal(packet.timing.observationExitReason, "window_elapsed");
          assert.ok(packet.timing.observationMs >= productionReject.observationWindowMs);
          assert.deepEqual(rejectNotices, [{ scanId, parentDispatchSha256, packet: {
            uri: `s3://fixture-artifacts/${key}`, sha256: sha(retained.bytes), sizeBytes: retained.bytes.length,
          } }]);
        }
        sub.diagnostic(JSON.stringify({ mode, rejectRegistration: packet.refusalRegistration.status,
          observationMs: packet.timing.observationMs, matchingPacketNotices: rejectNotices.length }));
      } else {
        assert.deepEqual(rejectNotices, []);
      }
      for (const visit of visits) assert.equal(visit < releaseStartedAt, expectedEarly);
    }
    assert.equal(browserCount, 2);
    assert.deepEqual(invocations.sort(), ["accept_observation", "reject_observation"]);
  });
});

async function testWait(ready: () => boolean) {
  const deadline = Date.now() + 5_000;
  while (!ready() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 15));
  assert.ok(ready(), "Timed out waiting for fixture workers");
}
