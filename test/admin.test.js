'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { escapeHtml, csvEscape } = require('../routes/admin');

test('escapeHtml neutralises every character that can break out of markup', () => {
  assert.equal(
    escapeHtml(`<script>alert("x")</script>`),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
  );
  assert.equal(escapeHtml(`it's`), 'it&#39;s');
  assert.equal(escapeHtml('a & b'), 'a &amp; b');
});

test('escapeHtml escapes the ampersand first so entities are not double-decoded', () => {
  assert.equal(escapeHtml('&lt;'), '&amp;lt;');
});

test('escapeHtml coerces non-strings', () => {
  assert.equal(escapeHtml(42), '42');
  assert.equal(escapeHtml(null), 'null');
});

test('csvEscape quotes fields containing delimiters', () => {
  assert.equal(csvEscape('a,b'), '"a,b"');
  assert.equal(csvEscape('line\nbreak'), '"line\nbreak"');
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
});

test('csvEscape leaves ordinary values untouched', () => {
  assert.equal(csvEscape('ops@example.org'), 'ops@example.org');
  assert.equal(csvEscape('website'), 'website');
});

test('csvEscape neutralises spreadsheet formula payloads', () => {
  // The source column is built from an attacker-controlled Origin/Referer, and
  // is opened in Excel by an admin. Each of these executes on open without the
  // leading-quote guard.
  assert.equal(csvEscape('=HYPERLINK("http://evil","click")'),
    `"\'=HYPERLINK(""http://evil"",""click"")"`);
  assert.equal(csvEscape('+1+1'), `'+1+1`);
  assert.equal(csvEscape('-2+3'), `'-2+3`);
  assert.equal(csvEscape('@SUM(A1)'), `'@SUM(A1)`);
  assert.equal(csvEscape('\tcmd'), `'\tcmd`);
});

test('csvEscape handles null and undefined without throwing', () => {
  assert.equal(csvEscape(null), '');
  assert.equal(csvEscape(undefined), '');
});
