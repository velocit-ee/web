'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { validateEmail, validateContact } = require('../middleware/validate');

// Minimal Express doubles. The middleware only ever touches req.body,
// res.status(), res.json() and next(), so that is all these model.
function makeRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
  return res;
}

function run(middleware, body) {
  const req = { body };
  const res = makeRes();
  let nextCalled = false;
  middleware(req, res, () => { nextCalled = true; });
  return { req, res, nextCalled };
}

test('validateEmail accepts a normal address and normalises it', () => {
  const { req, nextCalled } = run(validateEmail, { email: '  Ops@Example.ORG ' });
  assert.equal(nextCalled, true);
  assert.equal(req.body.email, 'ops@example.org');
});

test('validateEmail rejects a missing address', () => {
  const { res, nextCalled } = run(validateEmail, {});
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test('validateEmail rejects a non-string address', () => {
  const { res, nextCalled } = run(validateEmail, { email: { toString: () => 'a@b.co' } });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
});

test('validateEmail rejects malformed addresses', () => {
  for (const bad of ['plainstring', 'no@tld', '@example.org', 'a b@example.org', 'a@@example.org']) {
    const { res, nextCalled } = run(validateEmail, { email: bad });
    assert.equal(nextCalled, false, `expected rejection for ${bad}`);
    assert.equal(res.statusCode, 400);
  }
});

test('validateEmail enforces the 320-char cap before parsing', () => {
  const long = 'a'.repeat(310) + '@example.org';
  const { res, nextCalled } = run(validateEmail, { email: long });
  assert.equal(nextCalled, false);
  assert.match(res.body.message, /too long/);
});

test('validateContact accepts a well-formed submission and trims each field', () => {
  const { req, nextCalled } = run(validateContact, {
    name: '  Ada Lovelace  ',
    email: '  ADA@example.org ',
    organization: '  Analytical Engines  ',
    message: '  we would like to talk about provisioning.  ',
  });
  assert.equal(nextCalled, true);
  assert.equal(req.body.name, 'Ada Lovelace');
  assert.equal(req.body.email, 'ada@example.org');
  assert.equal(req.body.organization, 'Analytical Engines');
  assert.equal(req.body.message, 'we would like to talk about provisioning.');
});

test('validateContact swallows honeypot submissions without an error status', () => {
  // Bots fill the hidden field. The response must look exactly like success so
  // the bot gets no signal that it was detected.
  const { res, nextCalled } = run(validateContact, {
    website: 'http://spam.example',
    name: 'Bot', email: 'bot@example.org', message: 'buy things now please',
  });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
});

test('validateContact rejects a too-short name and a too-short message', () => {
  const short = run(validateContact, {
    name: 'A', email: 'a@example.org', message: 'a valid length message here',
  });
  assert.equal(short.nextCalled, false);
  assert.match(short.res.body.message, /name/);

  const brief = run(validateContact, {
    name: 'Ada', email: 'a@example.org', message: 'too short',
  });
  assert.equal(brief.nextCalled, false);
  assert.match(brief.res.body.message, /message/);
});

test('validateContact enforces the upper length bounds', () => {
  const longOrg = run(validateContact, {
    name: 'Ada', email: 'a@example.org',
    organization: 'o'.repeat(201), message: 'a message of acceptable length',
  });
  assert.equal(longOrg.nextCalled, false);
  assert.match(longOrg.res.body.message, /organisation/);

  const longMsg = run(validateContact, {
    name: 'Ada', email: 'a@example.org', message: 'm'.repeat(4001),
  });
  assert.equal(longMsg.nextCalled, false);
  assert.match(longMsg.res.body.message, /message/);
});

test('validateContact tolerates a missing body entirely', () => {
  const req = {};
  const res = makeRes();
  let nextCalled = false;
  validateContact(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
});
