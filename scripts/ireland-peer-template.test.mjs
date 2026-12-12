import test from 'node:test';
import assert from 'node:assert/strict';
import {template} from './ireland-peer-template.mjs';
import {handler} from '../infra/aws/ireland-scanner/control.cjs';

test('parallel scanners use separate queues, per-proxy egress and only private AWS services',()=>{
  const hub=template('peer-hub'), fleet=template('peer-fleet');
  assert.doesNotMatch(JSON.stringify(hub),/InternetGateway|NatGateway|LoadBalancer|0\.0\.0\.0\/0/);
  assert.equal(hub.Resources.Control.Properties.VpcConfig,undefined);
  assert.equal(fleet.Parameters.Origin.AllowedValues.length,6);
  const policy=fleet.Resources.ScannerQueuePolicy.Properties.PolicyDocument.Statement;
  assert.equal(policy.length,1);
  assert.ok(policy[0].Action.includes('sqs:ReceiveMessage'));
  assert.equal(fleet.Resources.ScannerGroup.Properties.SecurityGroupEgress.length,3);
  assert.match(JSON.stringify(fleet.Resources.DispatchQueue),/lambda-peer-/);
  for (const key of ['HomeFunction','InventoryFunction']){
    const fn=fleet.Resources[key].Properties;
    assert.equal(fn.Environment.Variables.CERTSCORE_FIXED_FULL_SITE_CONTROL_ENDPOINT,'lambda-control-v1');
    assert.match(JSON.stringify(fn.FunctionName),/lambda-peer-/);
  }
  for(const name of ['peer-hub','peer-fleet','peer-probe','peer-return','peer-maintenance']){
    const t=template(name);
    for(const [,ref] of JSON.stringify(t).matchAll(/"Ref":"([^"]+)"/g)){
      assert.ok(ref.startsWith('AWS::')||t.Parameters?.[ref]||t.Resources[ref],ref);
    }
  }
});

test('bounded control accepts only claim and finish, without redirects or alternate destinations',async t=>{
  const context={getRemainingTimeInMillis:()=>60000};
  const request={operation:'claim',region:'eu-west-1',token:'a'.repeat(64),contractVersion:'certscore.full-site-page-dispatch.v1',
    pageId:crypto.randomUUID(),attemptId:crypto.randomUUID()};
  const send=(body,ms=2400)=>handler({body:JSON.stringify(body),deadline:Date.now()+ms},context);
  const mock=t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.equal(url,'https://certscore.ai/api/internal/full-site/page');
    assert.equal(init.redirect,'error');
    assert.equal(init.method,'POST');
    if(JSON.parse(init.body).operation==='claim') assert.ok(init.headers['x-certscore-claim-deadline-ms']);
    return Response.json({accepted:true});
  });
  for(const patch of [{url:'https://example.com'},{operation:'open'},{token:'wrong'},{region:'us-west-1'},{verifiedRoute:'x'.repeat(4097)}])
    await assert.rejects(send({...request,...patch}));
  await assert.rejects(send(request,-1));
  await assert.rejects(send(request,60000));
  assert.equal(mock.mock.callCount(),0);
  assert.equal((await send(request)).status,200);
  const {region,...finish}=request;
  assert.equal((await send({...finish,operation:'finish',sha256:'a'.repeat(64),sizeBytes:10,evidenceSizeBytes:12})).status,200);
  mock.mock.mockImplementation(async()=>new Response('redact',{status:503}));
  assert.deepEqual(await send(request),{status:503,body:''});
});
