import assert from "node:assert/strict";
import test from "node:test";
import { decodeKlaroServiceDecision } from "./klaro-consent-state.js";

const configuration = {
  services: [
    { name: "required-service", required: true },
    { name: "analytics", required: false },
    { name: "optional-feedback", required: false },
  ],
  timeOrigin: 123,
};
const decode = (receipt: string) => decodeKlaroServiceDecision(encodeURIComponent(receipt), configuration);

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
