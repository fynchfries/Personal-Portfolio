# Reference Extras Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the rejected simplified Extras with reference-style overlays, retaining Theo’s palette and including the approved IP reveal.

**Architecture:** Native fullscreen dialogs share a small lifecycle/shortcut controller in `extras.js`; it also owns the Ask sequence. A rewritten `typing-test.js` owns the 26-word game. Existing sidebar navigation ignores modal buttons.

**Tech Stack:** Existing HTML/CSS/vanilla JS and dependency-free Chrome/CDP regression suite. No runtime packages or backend.

**Spec:** `docs/superpowers/specs/2026-12-20-reference-extras-design.md`

## Global Constraints

- Work inline on existing `feat/sidebar-extras` with pending local changes; preserve them and the running preview. No commits, push, deployment, or new dependencies.
- Keep the approved light/dark palette, sidebar, typography/grain and unrelated controls unchanged.
- Public IP lookup only after Ask submission; `https://ipapi.co/json/` with IP-only fallback `https://api.ipify.org/?format=json`, timeout 5 seconds per provider, no credentials/referrer/cache. Never store/log IPs or send question text to either service.
- Ask questions max 280 chars, text-only rendering, encoded Google handoff; close/reopen cancels pending work.
- Typing: 26 random English words, elapsed time rather than countdown, eight extra chars/word maximum; net/correct and raw keystroke scores as specified. Neutral 140 WPM target, not a claimed personal best.

## Review Focus

1. Late/aborted/failed IP responses: no stale reveal, fake IP, crash, or post-close navigation.
2. External text and privacy: no HTML execution; no question/referrer/credentials leak or lookup before submit.
3. Overlay lifecycle: preserve selected section/sidebar/focus and avoid stuck scrolling or cross-overlay key handling.
4. Editing/scoring boundaries: spaces, overflow, backspace across words, repeated corrections, zero elapsed time, and last-word finish remain finite/correct.
5. Small screens/accessibility: complete keyboard/close/restart access, mobile capture input, no clipped keyboard or lost controls, preference/fallback compatibility.

### Task 1: Shared overlays and Ask anything

**Files:** Modify `index.html`, `script.js`, `styles.css`, `tests/sidebar.test.mjs`; create `extras.js`.

**Interfaces:** Sidebar buttons carry `data-extra-target="ask-dialog"` / `data-extra-key="k"` (later typing uses `typing-dialog` / `j`). Common opener calls showModal and dispatches `extras:open` on the dialog. Native `close` cancels feature state. Global navigation selects only `a.v4-link`.

- [x] Baseline: run `node tests/sidebar.test.mjs`; expected 24 checks pass.
- [x] Replace FAQ tests with modal/background preservation/focus checks and CDP external-response cases. Assert no network before nonempty submit; fixture `203.0.113.42` appears as text, malformed/429/timeout responses show unavailable without fake data, encoded Google fallback works, closing aborts work. Run and observe RED for missing modal behavior.
- [x] Implement native lifecycle, palette-based blur, pixel Ask layout, cancellation-safe reveal, privacy note, safe fetch/render/search, and platform shortcuts. Keep old typing section working until Task 2.
- [x] Run full suite and syntax checks; expected all current checks pass. Inspect both Ask themes.

### Task 2: Reference typing experience and final proof

**Files:** Modify `index.html`, `styles.css`, `typing-test.js`, `tests/sidebar.test.mjs`, `README.md`.

**Interfaces:** Typing dialog listens for `extras:open` to reset and native `close` to stop. IDs: `typing-dialog`, `typing-input`, `typing-words`, `typing-source`, `typing-keyboard`, `typing-wpm`, `typing-accuracy`, `typing-time`, `typing-results`, `typing-status`. Keep feature state private; use real native input events in tests.

- [x] Replace countdown tests with overlay/26-word/keyboard tests and pin independent scoring fixtures (seed normal Math.random in the test, first word `the`; one correct letter at ~6 seconds gives 2 WPM; wrong/corrected second letter gives 67% accuracy and 4 WPM). Add completion, extras/word backspace, confirmation, close/reopen, shortcuts, paste/drop, and mobile capture coverage. Run and observe RED.
- [x] Implement pixel word/caret/keyboard UI, monotonic current-text/keystroke scoring, result animation, neutral benchmark, local optional key sound, restart confirmation and lifecycle cleanup. Retire obsolete FAQ/countdown markup/styles; preserve live-preview deep links.
- [x] Update README assets, privacy/provider dependence, scoring, shortcuts and no-persistence behavior.
- [x] Run `node --check script.js`, `node --check extras.js`, `node --check typing-test.js`, `node --check tests/sidebar.test.mjs`, `git diff --check`, HTML/ARIA reference proof, and full browser suite with screenshots; expected all pass. Check both palettes at desktop, 375×812 and 812×375, preference modes, unavailable fonts and IP-service failure.
- [x] Inspect screenshots/diff, record self-review only if no reviewer tool exists, keep preview available and report third-party IP dependence/unpushed state.

## Self-review of this plan

Task 2 consumes only Task 1’s modal-button attributes and `extras:open` lifecycle. Both are exact above. All five review-focus risks have owning browser checks. The user approved the matching-overlay direction and IP reveal, so continue inline without another design/plan round-trip.
