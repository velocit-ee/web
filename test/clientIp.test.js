'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { clientIp } = require('../middleware/clientIp');

function req(headers = {}, ip = '127.0.0.1') {
  return { headers, ip };
}

test.afterEach(() => { delete process.env.TRUST_CF_CONNECTING_IP; });

test('uses CF-Connecting-IP when it is a valid address', () => {
  assert.equal(clientIp(req({ 'cf-connecting-ip': '203.0.113.7' })), '203.0.113.7');
});

test('accepts IPv6 in CF-Connecting-IP', () => {
  assert.equal(clientIp(req({ 'cf-connecting-ip': '2001:db8::1' })), '2001:db8::1');
});

test('trims surrounding whitespace on the header', () => {
  assert.equal(clientIp(req({ 'cf-connecting-ip': '  203.0.113.7  ' })), '203.0.113.7');
});

test('falls back to req.ip when the header is not a valid address', () => {
  // This is the rate-limit bypass the validation closes: without it, every
  // distinct junk string became its own limiter bucket.
  for (const junk of ['not-an-ip', '', '999.999.999.999', '203.0.113.7, 198.51.100.1']) {
    assert.equal(clientIp(req({ 'cf-connecting-ip': junk }, '10.0.0.1')), '10.0.0.1');
  }
});

test('falls back to req.ip when the header is absent', () => {
  assert.equal(clientIp(req({}, '10.0.0.1')), '10.0.0.1');
});

test('ignores a non-string header value', () => {
  assert.equal(clientIp(req({ 'cf-connecting-ip': ['203.0.113.7'] }, '10.0.0.1')), '10.0.0.1');
});

test('TRUST_CF_CONNECTING_IP=0 ignores the header entirely', () => {
  process.env.TRUST_CF_CONNECTING_IP = '0';
  assert.equal(clientIp(req({ 'cf-connecting-ip': '203.0.113.7' }, '10.0.0.1')), '10.0.0.1');
});

test('never returns undefined even with nothing to go on', () => {
  assert.equal(clientIp({ headers: {} }), '0.0.0.0');
});
