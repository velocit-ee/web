'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { verifyTurnstile } = require('../middleware/turnstile');

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

async function run(body, { headers = {}, ip = '203.0.113.9' } = {}) {
  const req = { body, headers, ip };
  const res = makeRes();
  let nextCalled = false;
  await verifyTurnstile(req, res, () => { nextCalled = true; });
  return { res, nextCalled };
}

const realFetch = globalThis.fetch;
test.afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.TURNSTILE_SECRET_KEY;
});

test('passes through when no secret is configured', async () => {
  // Parity with the Worker: an unconfigured secret must not hard-fail every
  // submission on a dev box.
  const { nextCalled } = await run({});
  assert.equal(nextCalled, true);
});

test('rejects a submission with no token once the secret is set', async () => {
  process.env.TURNSTILE_SECRET_KEY = 'secret';
  const { res, nextCalled } = await run({});
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('rejects a non-string token', async () => {
  process.env.TURNSTILE_SECRET_KEY = 'secret';
  const { res, nextCalled } = await run({ turnstileToken: 12345 });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('calls siteverify with the secret, token and client IP', async () => {
  process.env.TURNSTILE_SECRET_KEY = 'shhh';
  let seen = null;
  globalThis.fetch = async (url, opts) => {
    seen = { url, payload: JSON.parse(opts.body) };
    return { json: async () => ({ success: true }) };
  };
  const { nextCalled } = await run(
    { turnstileToken: 'tok-abc' },
    { headers: { 'cf-connecting-ip': '198.51.100.4' } }
  );
  assert.equal(nextCalled, true);
  assert.match(seen.url, /challenges\.cloudflare\.com/);
  assert.equal(seen.payload.secret, 'shhh');
  assert.equal(seen.payload.response, 'tok-abc');
  assert.equal(seen.payload.remoteip, '198.51.100.4');
});

test('rejects when siteverify says the token is bad', async () => {
  process.env.TURNSTILE_SECRET_KEY = 'shhh';
  globalThis.fetch = async () => ({ json: async () => ({ success: false }) });
  const { res, nextCalled } = await run({ turnstileToken: 'tok-bad' });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('rejects when siteverify returns an unparseable body', async () => {
  process.env.TURNSTILE_SECRET_KEY = 'shhh';
  globalThis.fetch = async () => ({ json: async () => { throw new Error('bad json'); } });
  const { res, nextCalled } = await run({ turnstileToken: 'tok' });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('fails closed with 503 when siteverify is unreachable', async () => {
  // A Turnstile outage that blocks submissions is a better failure than one
  // that silently disables spam protection.
  process.env.TURNSTILE_SECRET_KEY = 'shhh';
  globalThis.fetch = async () => { throw new Error('network down'); };
  const { res, nextCalled } = await run({ turnstileToken: 'tok' });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 503);
});
