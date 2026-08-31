'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

// hashIP() refuses to run without a salt, and db/index.js reads it at call
// time, so set it before requiring anything downstream.
process.env.IP_HASH_SALT = 'test-salt-not-a-real-secret';

const db = require('../db');
const { basicAuth, LOCKOUT } = require('../middleware/auth');

// Stand in for Postgres. Records every statement so the tests can assert on
// what the lockout actually wrote, and lets each test dictate the count the
// lockout query sees.
function stubPool({ failureCount = 0 } = {}) {
  const statements = [];
  db.pool.query = async (text, params) => {
    statements.push({ text: text.replace(/\s+/g, ' ').trim(), params });
    if (/SELECT COUNT/i.test(text)) return { rows: [{ n: failureCount }] };
    return { rows: [] };
  };
  return statements;
}

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    set(k, v) { this.headers[k] = v; return this; },
    status(code) { this.statusCode = code; return this; },
    send(payload) { this.body = payload; return this; },
  };
}

function basicHeader(user, pass) {
  return 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');
}

// bcrypt hash of 'correct-horse' at cost 4 — low cost keeps the suite fast.
const HASH = require('bcryptjs').hashSync('correct-horse', 4);

async function callAuth(headers) {
  const req = { headers, ip: '203.0.113.5' };
  const res = makeRes();
  let nextCalled = false;
  await new Promise((resolve) => {
    const done = () => { nextCalled = true; resolve(); };
    // The middleware ends the request by writing to res, so resolve on either
    // path: next() or a terminal send().
    const origSend = res.send.bind(res);
    res.send = (payload) => { origSend(payload); resolve(); return res; };
    basicAuth(req, res, done);
  });
  return { res, nextCalled };
}

const realQuery = db.pool.query;
test.beforeEach(() => {
  process.env.ADMIN_USER = 'admin';
  process.env.ADMIN_PASS = HASH;
});
test.afterEach(() => {
  db.pool.query = realQuery;
  delete process.env.ADMIN_USER;
  delete process.env.ADMIN_PASS;
});

test('accepts the correct credentials', async () => {
  stubPool();
  const { nextCalled } = await callAuth({ authorization: basicHeader('admin', 'correct-horse') });
  assert.equal(nextCalled, true);
});

test('challenges when the Authorization header is absent', async () => {
  stubPool();
  const { res, nextCalled } = await callAuth({});
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.match(res.headers['WWW-Authenticate'], /Basic realm/);
});

test('challenges on a wrong password and records the failure', async () => {
  const statements = stubPool();
  const { res, nextCalled } = await callAuth({ authorization: basicHeader('admin', 'wrong') });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  const insert = statements.find((s) => /INSERT INTO rate_events/i.test(s.text));
  assert.ok(insert, 'expected the failure to be recorded');
  assert.equal(insert.params[1] > 0, true, 'expected a unix timestamp');
});

test('challenges on a wrong username', async () => {
  stubPool();
  const { res, nextCalled } = await callAuth({ authorization: basicHeader('root', 'correct-horse') });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test('challenges on a malformed header with no colon', async () => {
  stubPool();
  const header = 'Basic ' + Buffer.from('nocolonhere').toString('base64');
  const { res, nextCalled } = await callAuth({ authorization: header });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test('locks out once the failure threshold is reached, before checking the password', async () => {
  // The whole point of the lockout: correct credentials are refused too, so an
  // attacker cannot distinguish "locked out" from "still guessing".
  stubPool({ failureCount: LOCKOUT.max });
  const { res, nextCalled } = await callAuth({ authorization: basicHeader('admin', 'correct-horse') });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 429);
});

test('does not lock out one attempt below the threshold', async () => {
  stubPool({ failureCount: LOCKOUT.max - 1 });
  const { nextCalled } = await callAuth({ authorization: basicHeader('admin', 'correct-horse') });
  assert.equal(nextCalled, true);
});

test('refuses to authenticate when the env vars are unset', async () => {
  delete process.env.ADMIN_USER;
  delete process.env.ADMIN_PASS;
  stubPool();
  const { res, nextCalled } = await callAuth({ authorization: basicHeader('admin', 'correct-horse') });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 500);
});

test('a successful login writes no rate_events row', async () => {
  const statements = stubPool();
  await callAuth({ authorization: basicHeader('admin', 'correct-horse') });
  assert.equal(statements.some((s) => /INSERT INTO rate_events/i.test(s.text)), false);
});
