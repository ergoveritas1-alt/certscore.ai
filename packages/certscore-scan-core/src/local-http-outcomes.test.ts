import test from "node:test";
import assert from "node:assert/strict";
import type {NetworkEvent} from "@certscore/contracts";
import {localHttpOutcomes} from "./local-http-outcomes";

test("status and failure stay bound to the native hop across redirects and either event order",()=>{
    const capture=localHttpOutcomes(), first={} as NetworkEvent, second={} as NetworkEvent;
    const url="https://fixture.test/a", dest="https://fixture.test/b", id="fixture";
    capture.start({requestId:id,request:{method:"GET",url}});
    capture.start({requestId:id,request:{method:"GET",url:dest},redirectResponse:{url,status:302}});
    capture.bind(first,id,0,"GET",url);
    capture.bind(second,id,1,"GET",dest);
    capture.response(id,{url,status:204});
    assert.equal(second.localHttpOutcome,undefined);
    capture.failed(id,true,false);
    assert.equal(first.localHttpOutcome?.status,302);
    assert.equal(second.localHttpOutcome?.failure,"blocked");
    assert.equal(second.localHttpOutcome?.status,undefined);
    capture.bind({} as NetworkEvent,id,0,"GET",url);
    assert.equal(first.localHttpOutcome,undefined);
});
