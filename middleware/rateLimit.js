'use strict';

const rateLimit = require('express-rate-limit');

const { clientIp } = require('./clientIp');

// 3 requests per IP per 15 minutes for the waitlist endpoint
const waitlistLimiter = rateLimit({
  windowMs:       15 * 60 * 1000,
  max:            3,
  standardHeaders: true,   // Return RateLimit-* headers (RFC 6585)
  legacyHeaders:  false,   // Disable X-RateLimit-* headers

  // Keying straight off the raw CF-Connecting-IP header let a caller on the
  // loopback interface mint a fresh bucket per request by varying the string.
  // clientIp() only honours the header when it is enabled for the deployment
  // and parses as an IP address; see middleware/clientIp.js.
  keyGenerator: clientIp,

  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'too many requests. try again in 15 minutes.',
    });
  },
});

// Stricter limit for the contact form — 2 sends per IP per hour. Contact
// hits a different code path (Resend + DB insert) and we don't want abuse
// converting into outbound mail volume.
const contactLimiter = rateLimit({
  windowMs:        60 * 60 * 1000,
  max:             2,
  standardHeaders: true,
  legacyHeaders:   false,
  keyGenerator: clientIp,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'too many contact form submissions. try again in an hour, or email inquiries@velocit.ee directly.',
    });
  },
});

module.exports = { waitlistLimiter, contactLimiter };
