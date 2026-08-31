'use strict';

const validator = require('validator');

/**
 * Resolve the real client IP for rate-limiting and hashing.
 *
 * The topology is Cloudflare edge → cloudflared tunnel → this process on
 * 127.0.0.1. The edge overwrites CF-Connecting-IP on every inbound request, so
 * a browser cannot forge it *through Cloudflare* — but the header is only
 * trustworthy for traffic that actually arrived that way. Anything else with
 * access to the loopback interface can set it freely and mint itself an
 * unlimited number of rate-limit buckets.
 *
 * So the trust is now explicit and revocable rather than assumed:
 *
 *   - TRUST_CF_CONNECTING_IP=0 ignores the header entirely, for any deployment
 *     that is not behind Cloudflare. (Default is 1 — the production topology.)
 *   - The value must parse as an IP address. A junk header no longer becomes a
 *     rate-limit key of its own, which is what let an attacker rotate buckets
 *     just by varying the string.
 *
 * Falls back to Express's req.ip, which honours the `trust proxy` setting.
 */
function clientIp(req) {
  const trustHeader = process.env.TRUST_CF_CONNECTING_IP !== '0';
  if (trustHeader) {
    const cf = req.headers['cf-connecting-ip'];
    if (typeof cf === 'string' && validator.isIP(cf.trim())) {
      return cf.trim();
    }
  }
  return req.ip || '0.0.0.0';
}

module.exports = { clientIp };
