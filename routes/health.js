'use strict';

const express = require('express');
const router  = express.Router();
const { pool } = require('../db');

const START = Date.now();

// GET /health
//
// Unauthenticated liveness probe. It reports whether Postgres answers, and
// nothing else: the signup count used to ride along in this payload, which
// published a private business metric to anyone who curled /health. The count
// lives behind basic auth on /admin, where it belongs.
router.get('/', async (_req, res) => {
  const uptime = Math.floor((Date.now() - START) / 1000);
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', uptime });
  } catch {
    res.status(503).json({ status: 'degraded', uptime });
  }
});

module.exports = router;
