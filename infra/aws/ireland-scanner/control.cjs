'use strict';
// No destination or arbitrary headers are accepted from the caller.
const destination = 'https://certscore.ai/api/internal/full-site/page';
const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const hash = /^[0-9a-f]{64}$/;
exports.handler = async ({body, deadline}, context) => {
  if (typeof body !== 'string' || Buffer.byteLength(body) > 4096 ||
      !Number.isSafeInteger(deadline)) throw Error('Invalid control envelope');
  const data = JSON.parse(body);
  const claim = data.operation === 'claim';
  const allowed = ['operation','contractVersion','pageId','attemptId','token',
    ...(claim ? ['region','verifiedRoute'] : ['sha256','sizeBytes','evidenceSizeBytes'])];
  if (Object.keys(data).some(key => !allowed.includes(key)) ||
      data.contractVersion !== 'certscore.full-site-page-dispatch.v1' ||
      !uuid.test(data.pageId) || !uuid.test(data.attemptId) || !hash.test(data.token) ||
      (claim ? data.region !== 'eu-west-1' : data.operation !== 'finish' ||
        !hash.test(data.sha256) || !Number.isSafeInteger(data.sizeBytes) || !Number.isSafeInteger(data.evidenceSizeBytes))) {
    throw Error('Invalid page operation');
  }
  const remaining = deadline - Date.now();
  const timeout = Math.min(remaining, context.getRemainingTimeInMillis() - 100);
  if (timeout <= 0 || remaining > (claim ? 3000 : 68000)) throw Error('Invalid page deadline');
  const response = await fetch(destination, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout), body,
    headers: { 'content-type':'application/json',
      ...(claim ? {'x-certscore-claim-deadline-ms': String(deadline)} : {}) }
  });
  if (!response.ok) {
    await response.body?.cancel();
    return {status:response.status, body:''};
  }
  const result = await response.text();
  if (Buffer.byteLength(result) > 1024 * 1024) throw Error('Oversized page response');
  return {status:response.status, body:result};
};
