/** @type {import('tailwindcss').Config} */
//
// Velocitee design tokens.
//
// The previous system was a dark "terminal" aesthetic: near-black charcoal,
// three simultaneous neon accents, LED pulse animations and a canvas hero.
// It read as a product launch page rather than as an infrastructure project,
// which is the opposite of the signal a pre-1.0 open-source tool wants to
// send.
//
// This one is modelled on how established infrastructure projects present
// themselves — light page, dark chrome, one accent, dense information. Colour
// carries meaning here: the accent marks actions, and the status colours mean
// exactly what they say. Nothing is tinted for decoration.
//
// Every token has a dark-mode counterpart defined in global.css; the values
// below are the light-mode source of truth mirrored as CSS custom properties.
export default {
  content: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  theme: {
    extend: {
      colors: {
        // Surfaces. `page` is the default, `raised` bands alternating
        // sections, `sunken` is for code and terminal output.
        page:      "var(--v-page)",
        raised:    "var(--v-raised)",
        sunken:    "var(--v-sunken)",
        ink:       "var(--v-ink)",       // header/footer chrome
        "ink-2":   "var(--v-ink-2)",

        line:      "var(--v-line)",
        "line-hi": "var(--v-line-hi)",

        heading:   "var(--v-heading)",
        body:      "var(--v-body)",
        muted:     "var(--v-muted)",
        faint:     "var(--v-faint)",

        // One accent. Deep teal reads as infrastructure rather than SaaS, and
        // is far enough from the default framework blue to not look templated.
        accent:    "var(--v-accent)",
        "accent-hi": "var(--v-accent-hi)",
        "accent-lo": "var(--v-accent-lo)",
        "accent-wash": "var(--v-accent-wash)",

        // Status. Used for engine maturity and check results, nothing else.
        alpha:     "var(--v-alpha)",
        "alpha-wash": "var(--v-alpha-wash)",
        ok:        "var(--v-ok)",
        "ok-wash": "var(--v-ok-wash)",
        crit:      "var(--v-crit)",
        planned:   "var(--v-planned)",
      },
      fontFamily: {
        // IBM Plex: a workhorse pair with a real mono sibling. The previous
        // Space Grotesk is a display face — good for a brand, wrong for a page
        // that is mostly tables, config keys and command lines.
        sans: ['"IBM Plex Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      maxWidth: {
        wrap:  "1160px",
        prose: "72ch",
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1.45" }],
      },
      borderRadius: {
        DEFAULT: "3px",
      },
    },
  },
  plugins: [],
};
