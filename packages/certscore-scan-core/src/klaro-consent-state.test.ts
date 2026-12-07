import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import test from "node:test";
import type { Page } from "playwright";
import { captureKlaroConfiguration, decodeKlaroServiceDecision } from "./klaro-consent-state.js";

const configuration = {
  services: [
    { name: "required-service", required: true },
    { name: "analytics", required: false },
    { name: "optional-feedback", required: false },
  ],
  timeOrigin: 123,
};
const decode = (receipt: string) => decodeKlaroServiceDecision(encodeURIComponent(receipt), configuration);

test("the serialized Klaro reader works in a browser realm without the tsx helper", async () => {
  const window: Record<string, unknown> = { klaro: {}, klaroConfig: { services: configuration.services } };
  window.top = window;
  const page = { evaluate: async (script: string) =>
    runInNewContext(script, { window, performance: { timeOrigin: configuration.timeOrigin } }),
  } as unknown as Page;
  assert.deepEqual(JSON.parse(JSON.stringify(await captureKlaroConfiguration(page))), configuration);
  assert.equal(Object.hasOwn(window, "__name"), false);
});

test("Klaro decodes only a complete decision over the configured optional services", () => {
  assert.equal(decode('{"required-service":true,"analytics":false,"optional-feedback":false}'), "denied");
  assert.equal(decode('{"required-service":true,"analytics":true,"optional-feedback":true}'), "granted");
  assert.equal(decode('{"required-service":true,"analytics":false,"optional-feedback":true}'), "mixed");
  for (const receipt of [
    '{"analytics":false,"optional-feedback":false}',
    '{"required-service":true,"analytics":false,"optional-feedback":false,"unknown":false}',
    '{"required-service":false,"analytics":false,"optional-feedback":false}',
    '{"required-service":true,"analytics":true,"analytics":false,"optional-feedback":false}',
    '{"required-service":true,"analytics":"false","optional-feedback":false}',
    '"denied"',
  ]) assert.equal(decode(receipt), undefined, receipt);
});
