import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validateEmail,
  validateContact,
  csvEscape,
  timingSafeEqual,
} from '../worker/index.js';

// The Worker reimplements validation without the `validator` package, so these
// tests exist to keep it from drifting away from middleware/validate.js. Where
// a case appears in both suites, the expected outcome must match.

test('worker validateEmail normalises and accepts a good address', () => {
  const r = validateEmail('  Ops@Example.ORG ');
  assert.equal(r.ok, true);
  assert.equal(r.value, 'ops@example.org');
});

test('worker validateEmail rejects the same shapes Express rejects', () => {
  for (const bad of ['plainstring', 'no@tld', '@example.org', 'a b@example.org', '', null]) {
    assert.equal(validateEmail(bad).ok, false, `expected rejection for ${JSON.stringify(bad)}`);
  }
});

test('worker validateEmail enforces the 320-char cap', () => {
  const r = validateEmail('a'.repeat(310) + '@example.org');
  assert.equal(r.ok, false);
  assert.match(r.message, /too long/);
});

test('worker validateContact accepts and trims a good submission', () => {
  const r = validateContact({
    name: '  Ada Lovelace  ',
    email: ' ADA@example.org ',
    organization: '  Analytical Engines ',
    message: '  we would like to talk about provisioning. ',
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, {
    name: 'Ada Lovelace',
    email: 'ada@example.org',
    organization: 'Analytical Engines',
    message: 'we would like to talk about provisioning.',
  });
});

test('worker validateContact flags the honeypot distinctly from a validation error', () => {
  const r = validateContact({ website: 'http://spam.example', name: 'Bot' });
  assert.equal(r.ok, false);
  assert.equal(r.honeypot, true);
});

test('worker validateContact enforces the same bounds as Express', () => {
  assert.equal(validateContact({ name: 'A', email: 'a@example.org', message: 'long enough message' }).ok, false);
  assert.equal(validateContact({ name: 'Ada', email: 'nope', message: 'long enough message' }).ok, false);
  assert.equal(validateContact({ name: 'Ada', email: 'a@example.org', message: 'short' }).ok, false);
  assert.equal(validateContact({ name: 'Ada', email: 'a@example.org', organization: 'o'.repeat(201), message: 'long enough message' }).ok, false);
  assert.equal(validateContact({ name: 'Ada', email: 'a@example.org', message: 'm'.repeat(4001) }).ok, false);
});

test('worker csvEscape neutralises spreadsheet formula payloads', () => {
  assert.equal(csvEscape('=HYPERLINK("http://evil","click")'),
    `"'=HYPERLINK(""http://evil"",""click"")"`);
  assert.equal(csvEscape('+1+1'), `'+1+1`);
  assert.equal(csvEscape('-2+3'), `'-2+3`);
  assert.equal(csvEscape('@SUM(A1)'), `'@SUM(A1)`);
});

test('worker csvEscape matches the Express encoder on ordinary values', () => {
  assert.equal(csvEscape('ops@example.org'), 'ops@example.org');
  assert.equal(csvEscape('a,b'), '"a,b"');
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(csvEscape(null), '');
});

test('timingSafeEqual compares content, not identity', async () => {
  assert.equal(await timingSafeEqual('hunter2', 'hunter2'), true);
  assert.equal(await timingSafeEqual('hunter2', 'hunter3'), false);
  assert.equal(await timingSafeEqual('', ''), true);
  assert.equal(await timingSafeEqual('short', 'a much longer value'), false);
});
