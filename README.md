# velocit-ee/web

The Velocitee website and its waitlist/contact backend.

```
status:    live at velocit.ee (Cloudflare Worker + D1)
frontend:  Astro 7 + Tailwind 3 (./site)
backend:   Cloudflare Worker + D1 (./worker)
alt:       Express + Postgres (./server.js) — self-hostable, kept at parity
license:   MIT
staging:   https://velocitee-web.finley-karras.workers.dev
```

---

## What it is

A two-layer monorepo:

```
web/
  site/              ← Astro project (multi-page site, builds to site/dist)
  worker/            ← Cloudflare Worker: the production API + admin surface
  routes/            ← Express API routes  ┐
  middleware/        ← validation, rate-limit, auth, Turnstile, client IP
  db/                ← Postgres pool + schema                              ├ the Express deployment
  server.js          ← serves site/dist statically + handles /api/*        ┘
  test/              ← node:test suites for both backends and the built site
  setup.sh           ← idempotent VM provisioning script
  ecosystem.config.js← PM2 config
```

**Why two backends?** The Worker is production. The Express implementation is a
self-hostable alternative for anyone who would rather run this on their own VM
than on Cloudflare — which, given what the project is about, is a reasonable
thing to want.

They are kept at **behavioural parity**, and that parity is tested: the suite in
`test/worker.test.mjs` asserts the Worker's validation and CSV encoding match
`middleware/validate.js` and `routes/admin.js` case for case. Both enforce the
same rate limits, the same admin lockout, the same Turnstile verification, and
the same hashing of client IPs.

---

## Running it

```bash
npm install
npm run build          # installs + builds the Astro site into site/dist
npm test               # unit tests + assertions against the built site

npm start              # Express on 127.0.0.1:3000
npx wrangler dev       # the Worker, locally
npx wrangler deploy    # deploy the Worker
```

`npm test` needs `site/dist` for the site assertions; it skips them with a clear
message if you have not built yet.

---

## Pages (in `site/src/pages/`)

| Route | Purpose |
|---|---|
| `/` | What Velocitee is, the pipeline, and what actually works today |
| `/engines` | All four engines with their real status |
| `/engines/vme` | VME — metal · alpha |
| `/engines/vne` | VNE — network · alpha |
| `/engines/vse` | VSE — services · planned, unimplemented |
| `/engines/vle` | VLE — lifecycle · planned, unimplemented |
| `/about` | Mission, maintainer, the maturity ladder, roadmap, funding |
| `/blog` | Blog index (content collection in `site/src/content/blog/`) |
| `/blog/<slug>` | Individual posts |
| `/contact` | Contact form (POSTs `/api/contact`) |
| `/legal/imprint` | Imprint — § 5 DDG. **Has placeholder fields; see below.** |
| `/legal/privacy` | Privacy notice — Art. 13 GDPR |
| `/legal/terms` | Terms of use |
| `/404` | Custom 404 |

There is deliberately **no pricing page**. Nothing is for sale.

---

## Before this goes live again

- [ ] **Fill in the imprint.** `site/src/pages/legal/imprint.astro` has
      `FILL_ME` placeholders for the postal address and phone number. The page
      renders a warning banner and sets `noindex` while any field is
      unfilled — but it must not be published to a public audience incomplete.
      An Impressum is legally required for a site operated from Germany, and a
      missing or incomplete one is directly actionable.
- [ ] **Verify the D1 region.** `site/src/pages/legal/privacy.astro` states the
      database's primary region. `wrangler.toml` sets no `location_hint`, so
      that cannot be read from the repo — confirm it in the Cloudflare dashboard
      and correct the string if it is not in the EU.
- [ ] **Have a lawyer read the three legal pages.** They are careful drafts, not
      legal advice.

---

## Design

Tokens live in `site/src/styles/global.css` and are mirrored into Tailwind in
`site/tailwind.config.mjs`. The brand rules — palette, type, voice, the
maturity ladder, and the honesty rules the site is held to — are in
[`velocit-ee/.github/profile/BRAND.md`](https://github.com/velocit-ee/.github/blob/main/profile/BRAND.md).
Keep them in sync.

Engine status on the site is mirrored from `engines.json` in `velocit-ee/core`
into `site/src/data/engines.ts`. **`engines.json` is the source of truth** —
change it there and mirror, never the other way round.

There is **no logo and no favicon** yet, deliberately — see the brand guide's
brand-mark section for what to do when there is one. The identity is the
wordmark in `site/src/components/Wordmark.astro`, and every surface renders it
through that component.

---

## Tests

```bash
npm test
```

| Suite | Covers |
|---|---|
| `test/validate.test.js` | Express request validation, the honeypot |
| `test/clientIp.test.js` | CF-Connecting-IP trust and the rate-limit key |
| `test/auth.test.js` | Admin basic auth and the failed-attempt lockout |
| `test/turnstile.test.js` | Turnstile verification, including failing closed |
| `test/admin.test.js` | HTML escaping and CSV formula neutralisation |
| `test/worker.test.mjs` | Worker validation/encoding parity with Express |
| `test/site.test.mjs` | Legal-link reachability, and the honesty claims |

The site suite is the interesting one: it fails the build if any page loses its
imprint or privacy link, if a price reappears, if an engine is described as
stable, or if the site demonstrates a command that does not exist. Those are all
mistakes this repository has actually made.
