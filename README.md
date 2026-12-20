# Theo Ermino — Portfolio

The approved floating sidebar, integrated into a plain HTML/CSS/JavaScript page. No packages or build step are required.

## Run locally

From this folder:

```bash
python3 -m http.server 5500 --bind 127.0.0.1
```

Open **http://127.0.0.1:5500/**. Stop the server with `Ctrl+C`.

## Files

- `index.html` — sidebar, inline SVG icons, and placeholder content sections.
- `styles.css` — approved light/dark themes, fonts, glass edges, grain, responsive layout, and accessibility preferences.
- `script.js` — section selection, collapse/expand, theme toggle, sample Poke counter, and pending-link explanations.
- `tests/sidebar.test.mjs` — real-browser regression checks without test-library dependencies.

Local design mockups remain in `.superpowers/brainstorm/` and are excluded from Git.

## Current behavior

- Explore links reveal their arrow only when selected. More about me has no arrow.
- In dark mode, Contact and More about me use a soft gray fill with muted labels/icons, subtle borders, and no reflective highlight. The sidebar rim and selected Explore links share the darker gradient; selected links keep brighter labels.
- Contact, More about me, and Poke have hover-only shadows. Footer/minimize icons remain muted until hover, with no icon glow.
- On narrow screens, selecting a section closes the sidebar to reveal the content. Use the expand button to reopen it.
- Collapse/expand works with a keyboard and transfers focus to the visible control. The skip link bypasses navigation.
- Theme selection resets to light on reload; it is not stored.
- **Poke is illustrative:** it starts at 0 and resets on reload. The “Pokes this month” caption is not a real stored monthly total.

## Still to add

Real projects, achievements, education, stack, and biography content have not been supplied. The main area is intentionally placeholder-only.

Contact, Gmail, and LinkedIn explain that their details are pending instead of navigating to made-up URLs. GitHub and Blog currently lead to placeholder sections. Replace those controls with real links once the destinations are supplied.

Approved fonts load from Google Fonts and jsDelivr. If they are unavailable, the page uses system sans-serif and monospace fallbacks. JavaScript is required for the interactive controls.

## Verify

Requires **Node.js 22+** and an installed **Chrome or Chromium**. The script starts its own loopback-only test server and temporary browser profile, then cleans them up.

```bash
node --check script.js
node tests/sidebar.test.mjs
```

If the browser is not detected, set its executable explicitly:

```bash
CHROME_BIN="/path/to/chrome" node tests/sidebar.test.mjs
```

To save browser screenshots:

```bash
SCREENSHOT_DIR=/tmp/portfolio-screenshots node tests/sidebar.test.mjs
```

Checks cover both themes, typography, the dark button color swap, hover/selection behavior, keyboard controls, pending links, Poke reload behavior, mobile/short layouts, reduced motion/transparency, and unavailable remote fonts.

For deployment, publish only `index.html`, `styles.css`, and `script.js`; do not publish the planning, test, or `.superpowers` directories.
