import assert from "node:assert/strict";
import test from "node:test";
import fixture from "./test-fixtures/retained-action-label-preflight.json";
import {cookieUseNameConflicts, expectedCookieUseName, genericConsentActionLabelSupported} from "./consent-action-label-eligibility";

test("retained diagnostic labels do not acquire generic action permission",()=>{
  assert.equal(fixture.cases.length,13);
  for(const row of fixture.cases){
    assert.match(row.bundleSha256,/^[a-f0-9]{64}$/);
    assert.equal(genericConsentActionLabelSupported(row.label,row.action as "accept"|"reject"),row.expectedGenericEligible,row.site);
  }
});

test("generic label preflight preserves direct decisions and rejects opposite, ambiguous and contextual labels",()=>{
  for(const action of ["accept","reject"] as const){
    assert.equal(genericConsentActionLabelSupported(action==="accept"?"Accept all":"Reject all",action),true);
    for(const label of ["","Settings","Accept all or reject all","What happens if I reject all?","VERSTANDEN","NO, THANKS","Accept proposed privacy settings",action==="accept"?"Reject all":"Accept all"])
      assert.equal(genericConsentActionLabelSupported(label,action),false,label);
  }
});

test("cookie-use accessible names require the matching short label at live proof", () => {
  for (const [visible, aria] of [["Принять", "Принять использование cookies"], ["Kabul Et", "Çerez kullanımını kabul et"]]) {
    assert.equal(genericConsentActionLabelSupported(visible, "accept"), false);
    assert.equal(expectedCookieUseName(visible), aria.toLowerCase());
    assert.equal(genericConsentActionLabelSupported(aria, "accept"), true);
    assert.equal(genericConsentActionLabelSupported(aria, "reject"), false);
    assert.equal(cookieUseNameConflicts(visible, aria), false);
    for (const other of ["Close", "Settings", "Reject", undefined]) assert.equal(cookieUseNameConflicts(other, aria), true);
  }
  assert.notEqual(expectedCookieUseName("Kabul Et"), "Kapat".toLowerCase());
});
