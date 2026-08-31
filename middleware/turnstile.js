'use strict';

const { clientIp } = require('./clientIp');

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Cloudflare Turnstile verification — parity with the Worker deployment.
 *
 * Both form pages already render the widget and post `turnstileToken`, but the
 * Express path never checked it: the token was submitted and silently ignored,
 * so the visible bot protection on the site was decorative on this deployment.
 *
 * Inactive until TURNSTILE_SECRET_KEY is set, matching worker/index.js — an
 * unconfigured secret must not hard-fail every submission on a local dev box.
 */
async function verifyTurnstile(req, res, next) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return next();

  const token = req.body && req.body.turnstileToken;
  if (!token || typeof token !== 'string') {
    return res.status(403).json({
      success: false,
      message: 'verification failed. reload and try again.',
    });
  }

  try {
    const resp = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret,
        response: token,
        remoteip: clientIp(req),
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!data.success) {
      return res.status(403).json({
        success: false,
        message: 'verification failed. reload and try again.',
      });
    }
    return next();
  } catch (err) {
    // Fail closed. A Turnstile outage blocking submissions is a worse day than
    // an outage that quietly disables spam protection without anyone noticing.
    console.error('[turnstile]', err.message);
    return res.status(503).json({
      success: false,
      message: 'verification temporarily unavailable. try again shortly.',
    });
  }
}

module.exports = { verifyTurnstile };
