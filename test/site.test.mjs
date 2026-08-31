/**
 * Tests against the built Astro site in site/dist.
 *
 * These guard the two classes of property that a person reading the page
 * cannot be relied on to re-check every time the copy changes:
 *
 *   1. Legal reachability. A site operated from Germany must carry an imprint
 *      and a privacy notice reachable from every page. Both pages already
 *      existed before this suite and *nothing linked to them* — the failure
 *      mode is silent, so it gets a test.
 *
 *   2. Honesty. The site previously described two alpha engines as stable,
 *      demonstrated a command that does not exist, and priced tiers that had
 *      never been built. Those claims are cheap to reintroduce by accident.
 *
 * Run `npm run build` first; the suite skips itself with a clear message
 * rather than failing when there is nothing built to check.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "site", "dist");
const BUILT = existsSync(DIST);

function pages() {
  const out = [];
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.name.endsWith(".html")) out.push(p);
    }
  })(DIST);
  return out;
}

const skip = BUILT ? false : "site/dist not found — run `npm run build` first";

// ── Legal reachability ──────────────────────────────────────────────────────

test("every page links to the imprint", { skip }, () => {
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    assert.ok(
      html.includes('href="/legal/imprint"'),
      `${relative(DIST, file)} has no imprint link. § 5 DDG requires one on every page.`
    );
  }
});

test("every page links to the privacy notice", { skip }, () => {
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    assert.ok(
      html.includes('href="/legal/privacy"'),
      `${relative(DIST, file)} has no privacy link.`
    );
  }
});

test("every page links to the terms", { skip }, () => {
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    assert.ok(html.includes('href="/legal/terms"'), `${relative(DIST, file)} has no terms link.`);
  }
});

test("the three legal pages are actually built", { skip }, () => {
  for (const page of ["legal/imprint", "legal/privacy", "legal/terms"]) {
    assert.ok(
      existsSync(join(DIST, page, "index.html")),
      `${page} is linked from every page but was not built`
    );
  }
});

test("the privacy notice covers the mandatory Art. 13 elements", { skip }, () => {
  const html = readFileSync(join(DIST, "legal", "privacy", "index.html"), "utf8");
  for (const required of [
    "Art. 6(1)(a)",           // legal basis: consent
    "Art. 6(1)(f)",           // legal basis: legitimate interests
    "Art. 77",                // right to complain to a supervisory authority
    "Art. 7(3)",              // right to withdraw consent
    "Art. 15",                // right of access
    "Art. 17",                // right to erasure
    "Art. 28",                // processors
    "Standard Contractual Clauses", // third-country transfer basis
    "Retention",
  ]) {
    assert.ok(html.includes(required), `privacy notice is missing ${required}`);
  }
});

test("the terms preserve the liability German law will not let us exclude", { skip }, () => {
  const html = readFileSync(join(DIST, "legal", "terms", "index.html"), "utf8");
  for (const required of [
    "life, body or health",
    "gross negligence",
    "Produkthaftungsgesetz",
    "cardinal obligation",
    "German law applies",
  ]) {
    assert.ok(
      html.includes(required),
      `terms are missing "${required}" — a blanket exclusion is void under § 309 No. 7 BGB`
    );
  }
});

test("security.txt is published at the well-known path", { skip }, () => {
  const path = join(DIST, ".well-known", "security.txt");
  assert.ok(existsSync(path), "RFC 9116 security.txt is missing");
  const txt = readFileSync(path, "utf8");
  assert.match(txt, /^Contact:/m);
  assert.match(txt, /^Expires:/m);
  const expires = new Date(txt.match(/^Expires:\s*(.+)$/m)[1]);
  assert.ok(expires > new Date(), "security.txt Expires is in the past — scanners treat it as stale");
});

// ── Honesty ─────────────────────────────────────────────────────────────────

test("no page claims an engine is stable", { skip }, () => {
  // engines.json has both implemented engines at Alpha. If one is promoted,
  // this test should be updated in the same change — deliberately, not by
  // copy drifting ahead of the code.
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    const text = html.replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(
      text,
      /\b(VME|VNE)\b[^.]{0,60}\bstable\b/i,
      `${relative(DIST, file)} describes an engine as stable`
    );
  }
});

test("the site does not demonstrate commands that do not exist", { skip }, () => {
  // The console scripts are vme, vne and velocitee-discover. The old landing
  // page animated a `velocitee deploy --config velocitee.yml` walkthrough for
  // a command that has never existed.
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    const text = html.replace(/<[^>]+>/g, "");
    assert.doesNotMatch(
      text,
      /velocitee (deploy|setup|preflight|status|init)\b/,
      `${relative(DIST, file)} shows a "velocitee <verb>" command; the scripts are vme, vne and velocitee-discover`
    );
  }
});

test("no page offers a price", { skip }, () => {
  // There is no hosted service and nothing to buy. Advertising a price for
  // software that does not exist is the sharpest legal exposure the site had.
  for (const file of pages()) {
    const text = readFileSync(file, "utf8").replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(
      text,
      /[€$£]\s?\d+\s*(\/|per\s)?\s*(month|mo\b|year|yr\b|seat|user)/i,
      `${relative(DIST, file)} advertises a price`
    );
  }
});

test("the pricing page is gone", { skip }, () => {
  assert.ok(!existsSync(join(DIST, "pricing")), "the pricing page is back");
});

test("the maturity of both implemented engines is stated on the home page", { skip }, () => {
  const html = readFileSync(join(DIST, "index.html"), "utf8");
  assert.match(html, /Alpha/, "the home page must state the project's maturity");
  assert.match(html, /0\.1\.0/, "the home page must state the version");
});

test("every page carries the maturity notice", { skip }, () => {
  for (const file of pages()) {
    const text = readFileSync(file, "utf8").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    assert.match(
      text,
      /Two of the four engines exist/,
      `${relative(DIST, file)} is missing the site-wide maturity notice`
    );
  }
});

test("the reserved provisioner backends are disclosed as unimplemented", { skip }, () => {
  const text = readFileSync(join(DIST, "index.html"), "utf8").replace(/<[^>]+>/g, " ");
  assert.match(text, /reserved slots, not options/i);
  assert.match(text, /refuse to run/i);
});

test("the site does not ship an invented logo", { skip }, () => {
  // A placeholder mark is worse than no mark: it looks decided, so it becomes
  // the logo by default and every surface that adopted it has to be revisited
  // when the real one lands. The identity is the wordmark until then.
  for (const asset of ["favicon.svg", "favicon-32.png", "favicon-192.png",
                       "favicon-512.png", "apple-touch-icon.png", "site.webmanifest"]) {
    assert.ok(
      !existsSync(join(DIST, asset)),
      `${asset} is back — see the brand-mark section of BRAND.md before adding one`
    );
  }
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    assert.doesNotMatch(
      html,
      /<link[^>]+rel="(icon|apple-touch-icon|manifest)"/,
      `${relative(DIST, file)} links an icon asset that is not shipped`
    );
  }
});

test("the product is named consistently", { skip }, () => {
  // The stack is Velocitee Vector. "Velocitee Core" was an earlier name and
  // `velocit-ee/core` is the repository, which is a different thing.
  for (const file of pages()) {
    const text = readFileSync(file, "utf8").replace(/<[^>]+>/g, " ");
    assert.doesNotMatch(
      text,
      /Velocitee Core/i,
      `${relative(DIST, file)} still uses the old product name`
    );
  }
});

// ── Hygiene ─────────────────────────────────────────────────────────────────

test("no page has a broken internal link", { skip }, () => {
  const built = new Set(
    pages().map((p) => {
      const rel = relative(DIST, p).replace(/\\/g, "/");
      if (rel === "index.html") return "/";
      if (rel === "404.html") return "/404.html";
      return "/" + rel.replace(/\/index\.html$/, "");
    })
  );
  // Files served verbatim rather than as routes.
  built.add("/.well-known/security.txt");

  const broken = [];
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
      const href = m[1].replace(/\/$/, "") || "/";
      if (href.includes(".")) continue; // assets: favicons, og image, manifest
      if (!built.has(href)) broken.push(`${relative(DIST, file)} → ${href}`);
    }
  }
  assert.deepEqual(broken, [], "internal links pointing at pages that were not built");
});

test("no page still references a retired design token", { skip }, () => {
  // The rebuild replaced the token set. A stale class silently renders as
  // nothing, so it is worth catching in CI rather than in a screenshot.
  const retired = ["text-cream", "bg-surface2", "border-border", "text-green-hi", "tracking-tightest"];
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    for (const cls of retired) {
      assert.ok(
        !html.includes(`"${cls}`) && !html.includes(` ${cls} `) && !html.includes(` ${cls}"`),
        `${relative(DIST, file)} still uses the retired class "${cls}"`
      );
    }
  }
});
