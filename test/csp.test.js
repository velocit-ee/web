'use strict';

/**
 * The two deployments must agree on the Content-Security-Policy.
 *
 * W-01: both form pages load the Cloudflare Turnstile script and render its
 * challenge in an iframe. site/public/_headers (the Worker deployment) allowed
 * challenges.cloudflare.com; the Express helmet policy did not. On the Express
 * VM the widget therefore never loaded, and once TURNSTILE_SECRET_KEY was set
 * middleware/turnstile.js rejected every submission with 403 — a silent
 * failure, because nothing tested the two policies against each other.
 *
 * These tests read both sources as text rather than booting the app, so they
 * run without a database.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const ROOT = join(__dirname, '..');
const SERVER = readFileSync(join(ROOT, 'server.js'), 'utf8');
const HEADERS = readFileSync(join(ROOT, 'site', 'public', '_headers'), 'utf8');

const TURNSTILE = 'https://challenges.cloudflare.com';

/** The `directives: { ... }` object from server.js, as text. */
function helmetDirectives() {
  const start = SERVER.indexOf('directives: {');
  assert.notEqual(start, -1, 'server.js no longer configures a CSP');
  const end = SERVER.indexOf('},', SERVER.indexOf('frameAncestors', start));
  return SERVER.slice(start, end);
}

/** One directive's value from the _headers CSP line. */
function headerDirective(name) {
  const line = HEADERS.split('\n').find((l) => l.includes('Content-Security-Policy:'));
  assert.ok(line, '_headers no longer carries a CSP');
  const found = line
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `));
  return found || '';
}

test('the Express CSP allows the Turnstile script the form pages load', () => {
  const directives = helmetDirectives();
  const scriptSrc = directives.slice(directives.indexOf('scriptSrc'));
  assert.ok(
    scriptSrc.slice(0, scriptSrc.indexOf('\n')).includes(TURNSTILE),
    'scriptSrc must allow challenges.cloudflare.com or the widget never loads'
  );
});

test('the Express CSP allows the Turnstile challenge frame', () => {
  assert.ok(
    helmetDirectives().includes(`frameSrc:    ['${TURNSTILE}']`) ||
      helmetDirectives().includes(TURNSTILE),
    'frameSrc must allow challenges.cloudflare.com'
  );
  assert.ok(helmetDirectives().includes('frameSrc'), 'frameSrc directive is missing entirely');
});

test('the Worker CSP allows the same origin, so the two deployments agree', () => {
  assert.ok(headerDirective('script-src').includes(TURNSTILE));
  assert.ok(headerDirective('frame-src').includes(TURNSTILE));
});

test('both deployments still forbid framing, foreign form posts and plugins', () => {
  const directives = helmetDirectives();
  for (const required of ['frameAncestors', 'baseUri', 'formAction', 'objectSrc']) {
    assert.ok(directives.includes(required), `Express CSP is missing ${required}`);
  }
  assert.match(headerDirective('frame-ancestors'), /'none'/);
  assert.match(headerDirective('object-src'), /'none'/);
});

test('the form pages really do load Turnstile from that origin', () => {
  // If the pages stop embedding Turnstile, the allowance above should be
  // removed rather than left behind — this test is what notices.
  for (const page of ['site/src/pages/contact.astro', 'site/src/components/WaitlistForm.astro']) {
    const src = readFileSync(join(ROOT, page), 'utf8');
    assert.ok(
      src.includes(`${TURNSTILE}/turnstile`),
      `${page} no longer loads Turnstile — prune the CSP allowance`
    );
  }
});
