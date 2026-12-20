# Theo Ermino — Portfolio

The approved floating sidebar, integrated into a plain HTML/CSS/JavaScript page. No packages or build step are required.

## Run locally

From this folder:

```bash
python3 -m http.server 5500 --bind 127.0.0.1
```

Open **http://127.0.0.1:5500/**. Stop the server with `Ctrl+C`.

## Files

- `index.html` — sidebar, inline SVG icons, portfolio placeholders, and fullscreen Ask/Typing/Cat Run dialogs.
- `styles.css` — approved light/dark themes, fonts, glass edges, grain, responsive layout, and accessibility preferences.
- `script.js` — section selection, collapse/expand, theme toggle, sample Poke counter, and pending-link explanations.
- `extras.js` — modal lifecycle, keyboard shortcuts, and the Ask privacy-reveal/search sequence.
- `typing-test.js` — 26-word typing challenge, keyboard/caret feedback, scoring/results, restart confirmation, and optional local key sounds.
- `cat-game.js` — pixel-cat rendering, keyboard/touch input, fullscreen expansion/return and pause/cleanup.
- `cat-runner.mjs` — native-module game physics, collision, obstacles and session-only scoring.
- `tests/cat-runner.test.mjs` — deterministic physics/collision checks using Node assertions.
- `tests/sidebar.test.mjs` — real-browser regression checks without test-library dependencies.

Local design mockups remain in `.superpowers/brainstorm/` and are excluded from Git.

## Current behavior

- Portfolio contains Projects–Blog; Explore contains More about me. Portfolio links reveal their arrow only when selected; More about me has no arrow. The lower sidebar keeps Ask anything and Typing test together, then the pixel-cat launcher, then Pokes, without an extra heading. The tools open overlays without changing the selected section or collapse state.
- **Ask anything** is centered in the viewport and recreates the reference’s playful privacy reveal, not an AI chatbot: free-text question, thinking/analyzing states, public IP/approximate location and browser facts, then an encoded Google search. Each message fades/slides in, then has a three-second reading pause. The question/loading group blurs away before the details. Reduced motion skips animation and transition delays, not the reading pauses. Command/Alt + K opens/closes it.
- **Typing test** is a 26-random-word challenge, not a countdown. The first letter starts elapsed time. Space advances, Backspace corrects, and the final word opens a results screen with net WPM, raw WPM, accuracy and elapsed seconds. It includes the moving pixel caret, reactive QWERTY keyboard and muteable local key sounds. Command/Alt + J opens/closes it.
- **Cat Run** opens from the cat directly below Typing test. The scene expands fullscreen and the sidebar fades out; Escape, Close or a backdrop click shrinks it back. Space/Up/tap jumps; Down crouches or drops faster in the air; R resets the run. Touch screens have Jump and hold-to-crouch buttons. Cacti, later birds, increasing speed, collision/restart and score/HI follow Chrome-Dino-style play with original pixel cat art. Best is kept only until reload; no storage, network, leaderboard or backend. Leaving the tab/window pauses play; Space/Resume continues. Reduced motion skips expansion, running-leg animation and moving scenery, not essential obstacle/jump motion. The in-game theme control uses the existing site theme toggle.
- Net WPM counts currently matching letters, five letters per word; raw WPM counts all accepted letter keystrokes. Accuracy counts correct/all letter keystrokes, so corrections do not erase earlier mistakes. A 140 WPM challenge is a neutral target, not Theo’s claimed personal record. Nothing is ranked or saved.
- Tab or the restart control asks for confirmation during a run; Enter confirms and Escape cancels. Escape otherwise closes the overlay. Shift+Tab reaches controls; tapping the words opens the mobile keyboard. Paste/drop is disabled. Close/reopen generates a fresh test.
- In dark mode, Contact and More about me use a soft gray fill with muted labels/icons, subtle borders, and no reflective highlight. The sidebar rim and selected Explore links share the darker gradient; selected links keep brighter labels.
- Contact, More about me, and Poke have hover-only shadows. Footer/minimize icons remain muted until hover, with no icon glow.
- On narrow screens, selecting a section closes the sidebar to reveal the content. Use the expand button to reopen it.
- Collapse/expand works with a keyboard and transfers focus to the visible control. The skip link bypasses navigation.
- Theme selection resets to light on reload; it is not stored.
- **Poke is illustrative:** it starts at 0 and resets on reload. The “Pokes this month” caption is not a real stored monthly total.

## Still to add

Real projects, achievements, education, stack, and biography content have not been supplied, so those sections remain placeholders.

Contact, Gmail, and LinkedIn explain that their details are pending instead of navigating to made-up URLs. GitHub and Blog currently lead to placeholder sections. Replace those controls with real links once the destinations are supplied.

Approved fonts load from Google Fonts and jsDelivr. If they are unavailable, the page uses system sans-serif and monospace fallbacks. JavaScript is required for the interactive controls.

## Ask privacy and service dependency

The long overlay note was removed at the owner's request; no replacement info icon is displayed. The lookup/search behavior is unchanged: only a nonempty submitted question contacts `https://ipapi.co/json/`, falling back to `https://api.ipify.org/?format=json` for the IP alone if geolocation fails; opening the page/overlay or typing does not. Requests omit credentials/referrer, bypass cache and time out after 5 seconds per provider. Questions are never sent to the IP service. This site does not store/log IPs, questions, typing input or scores; external providers can process their own requests under their policies.

IP-derived locations are approximate, not GPS or an exact address. No private files or privileged device access are used. Unavailable/rate-limited/malformed responses show an honest unavailable message and continue with local browser facts. At the finale Google receives the encoded question if the popup opens or the visitor uses the fallback search link. Closing the overlay aborts lookup and cancels pending reveal/search work. No API key or backend is required; a network connection and an available third-party provider are. Location/network details are omitted when only the IP fallback succeeds.

## Verify

Requires **Node.js 22+** and an installed **Chrome or Chromium**. The script starts its own loopback-only test server and temporary browser profile, then cleans them up.

```bash
node --check script.js
node --check extras.js
node --check typing-test.js
node --check cat-game.js
node --check cat-runner.mjs
node tests/cat-runner.test.mjs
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

Checks cover both themes, typography, the approved dark rim/button palette, hover/selection behavior, keyboard controls, pending links, Poke reload behavior, responsive overlays, reduced motion/transparency, font fallbacks and preview deep links. Real/virtual browser time verifies result animation, word/keystroke scores, correction/extra-letter/backspace behavior, finish/restart/confirmation, blocked paste/drop, and modal cleanup. CDP network interception tests the IP reveal with documentation-only fixture IPs, no pre-submit request, safe text, encoded Google fallback, cancellation, rate limits, malformed data and timeout; automated tests do not use actual IP addresses.

Game checks cover frame-rate-independent jumping, collision/crouch, bounded frame gaps, speed, pause, session best, canvas input, theme/viewport fit, rapid close/reopen/tool switches, and reduced motion. Browser checks use real frames for the game before the virtual-time typing/Ask fixtures.

For deployment, publish only `index.html`, `styles.css`, `script.js`, `extras.js`, `typing-test.js`, `cat-game.js`, and `cat-runner.mjs`; serve both JavaScript extensions with a JavaScript MIME type. Do not publish the planning, test, or `.superpowers` directories.
