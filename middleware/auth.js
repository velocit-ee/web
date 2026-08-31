'use strict';

const bcrypt = require('bcryptjs');

const { pool, hashIP } = require('../db');
const { clientIp }     = require('./clientIp');

// Failed-attempt lockout for /admin, matching worker/index.js LIMITS.adminAuth.
// Only failures are counted, so an admin refreshing the dashboard costs nothing.
const LOCKOUT = { max: 10, windowSeconds: 15 * 60 };

/**
 * HTTP Basic Auth middleware.
 *
 * Credentials are read from env vars:
 *   ADMIN_USER  — plain username string
 *   ADMIN_PASS  — bcrypt hash of the password
 *
 * Generate the hash once with:
 *   node -e "require('bcryptjs').hash('yourpassword', 12).then(console.log)"
 * Then paste the output into .env as ADMIN_PASS=...
 *
 * Basic auth alone gives an attacker unlimited offline-speed guesses against a
 * single password. bcrypt makes each guess expensive for us as well as them, so
 * the lockout below is what actually bounds the attack: ten failures from one
 * hashed IP buys a fifteen-minute timeout. The counter lives in Postgres, so it
 * survives a restart — an in-memory counter is reset by the very crash-looping
 * an attacker can cause.
 */
function basicAuth(req, res, next) {
  Promise.resolve()
    .then(() => authenticate(req, res, next))
    .catch((err) => {
      console.error('[auth]', err.message);
      res.status(500).send('auth error');
    });
}

async function authenticate(req, res, next) {
  const expectedUser = process.env.ADMIN_USER;
  const expectedHash = process.env.ADMIN_PASS;

  if (!expectedUser || !expectedHash) {
    console.error('[auth] ADMIN_USER or ADMIN_PASS env vars not configured');
    return res.status(500).send('auth not configured');
  }

  const ipHash = hashIP(clientIp(req));

  if (await lockedOut(ipHash)) {
    return res
      .status(429)
      .send('too many failed login attempts. try again in 15 minutes.');
  }

  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Basic ')) return challenge(res);

  let decoded;
  try {
    decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
  } catch {
    return challenge(res);
  }

  const colon = decoded.indexOf(':');
  if (colon === -1) return challenge(res);

  const username = decoded.slice(0, colon);
  const password = decoded.slice(colon + 1);

  // Constant-time username comparison to prevent timing attacks
  const userMatch = timingSafeStringEqual(username, expectedUser);

  let passMatch = false;
  try {
    passMatch = await bcrypt.compare(password, expectedHash);
  } catch {
    passMatch = false;
  }

  if (userMatch && passMatch) return next();

  await recordFailure(ipHash);
  return challenge(res);
}

async function lockedOut(ipHash) {
  const cutoff = Math.floor(Date.now() / 1000) - LOCKOUT.windowSeconds;
  const { rows: [{ n }] } = await pool.query(
    `SELECT COUNT(*)::int AS n FROM rate_events
      WHERE scope = 'admin_auth' AND ip_hash = $1 AND ts > $2`,
    [ipHash, cutoff]
  );
  return n >= LOCKOUT.max;
}

async function recordFailure(ipHash) {
  const now = Math.floor(Date.now() / 1000);
  await pool.query(
    `INSERT INTO rate_events (scope, ip_hash, ts) VALUES ('admin_auth', $1, $2)`,
    [ipHash, now]
  );
  // Opportunistic pruning keeps the table at O(recent traffic).
  await pool.query('DELETE FROM rate_events WHERE ts < $1', [now - 24 * 3600]);
}

function challenge(res) {
  res.set('WWW-Authenticate', 'Basic realm="velocit.ee admin", charset="UTF-8"');
  return res.status(401).send('Unauthorized');
}

function timingSafeStringEqual(a, b) {
  // Pad to same length before XOR to avoid length-based timing leak
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

module.exports = { basicAuth, LOCKOUT };
