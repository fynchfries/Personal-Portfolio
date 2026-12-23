# Cat Run Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate the approved animated cat runner after Typing test, preserving the two existing tool positions/grouping and all approved styling.

**Architecture:** A small native ES-module engine owns physics/state; a browser module owns drawing/input/animations and subscribes to the existing extras lifecycle. Shared closing gains an optional cancelable request, with existing tools unchanged.

**Tech Stack:** Plain HTML/CSS/JS, browser native modules, Node 22 assert tests and existing Chrome/CDP suite. No packages/backend.

**Spec:** `docs/superpowers/specs/2026-12-20-cat-run-integration-design.md`

## Global Constraints

- Keep current feat/sidebar-extras pending work and localhost:5500 preview. No commit, Git merge/push/deploy or dependency installation.
- Preserve both palettes, sidebar rim/grain/fonts/hover, Portfolio/Explore labels, Ask/Typing behavior and section selection.
- Tools order: Ask anything → Typing test → cat launcher → Pokes; no new header or cat in the earlier gap.
- Canvas 600×150; ground 127; cat x48; start speed 300 px/s, acceleration 5, cap 600; jump velocity 585 and gravity 1850. Score floor(distance/10); HI only in memory.
- Space/Up/tap jump; Down crouches/drops; R restarts; Escape/close returns. Pause on hidden/blur. At least 44px touch controls.
- Bound engine updates to 100ms with at most 1/60s substeps; analytical vertical motion; ignore invalid/nonpositive elapsed time.

## Review Focus

1. Rapid close/reopen/tool switch: no stale callback closes the wrong tool, steals focus or leaves the page hidden/locked.
2. Frame drops and frame rates: fair jump physics, bounded progress, finite numbers and no obstacle tunneling.
3. Existing tool controls: native Escape confirmation and shortcuts still work; the new closing seam is opt-in.
4. Short/mobile viewports: all three launchers and footer remain reachable; jump/crouch controls are usable without stealing normal button activation.
5. Pause/preferences/themes: stop work on blur/close, clear crouch, resume cleanly, preserve palette and skip optional animation for reduced motion.

### Task 1: Deterministic runner engine

**Files:** Create `cat-runner.mjs`, `tests/cat-runner.test.mjs`.

**Interfaces:** Export `SCENE={width:600,height:150,ground:127,catX:48}` and `CatRunner` with `reset()`, `jump()`, `crouch(on)`, `update(seconds)`, `pause()`, `resume()`. Rendering reads `phase`, `distance`, `speed`, `elapsed`, `jumpHeight`, `velocity`, `ducking`, `obstacles`, `best`, `score` (getter). Obstacles use `{type,x,y,w,h}`. No browser APIs/test-only hooks in the engine.

- [x] Run baseline `node tests/sidebar.test.mjs`; expected 31 checks pass.
- [x] Add assert tests before engine exists; expected RED assertion for missing module. Pin jump at 0.1s = 49.25px, distance = 30.025px, speed = 300.5; compare 30/120 FPS over 0.3s; test landing/fast drop, invalid elapsed, cactus collision, duck-safe bird, high-speed crossing collision, pause/restart/best and later obstacle types.
- [x] Implement `CatRunner` and SCENE with one state owner and bounded substeps. `node tests/cat-runner.test.mjs` must pass.
- [x] Run engine and existing browser suite; expected both green. Record completion without committing pending work.

### Task 2: Modal, sidebar placement, graphics and regression proof

**Files:** Create `cat-game.js`; modify `index.html`, `styles.css`, `extras.js`, `tests/sidebar.test.mjs`, `README.md`.

**Interfaces:** Browser script is `<script type="module" src="cat-game.js">`, importing `./cat-runner.mjs`. New dialog `#cat-game.extras-dialog` and disabled-until-ready `#cat-launcher[data-extra-target="cat-game"]` follow Typing test. Controller listens for `extras:open`, `extras:request-close` (cancelable), native `close`/`cancel`. Existing triggers remain in `.v4-tools`; shared open/scroll ownership stays in extras.js. Add #cat-run deep link. Serve JS/module assets with text/javascript in the test server.

- [x] Write browser regressions for order/placement, opening from the cat, game controls/collision/restart, pause, closing/focus/scroll, fast reopen/tool switch, responsive/pref/theme/deep-link behavior. Expected RED for missing Cat Run UI/assets.
- [x] Add the approved cat launcher after Typing test (not in the gap), fullscreen dialog markup/styles and controller. Reuse art/design, not prototype-only controls, fake main content or duplicate global theme/Poke logic. Use the existing root theme control; no storage/network calls.
- [x] Introduce the optional close-request seam for close buttons/backdrop/shortcut toggles; native force-close on switching still cleans up animation/game resources. Preserve Typing’s confirmation-cancel handler. Add animations and generation-safe cleanup with native focus return.
- [x] Update README controls, session best, pause/preferences and deploy assets. Run engine/browser tests plus syntax/HTML-ARIA/whitespace/local HTTP gates; expected all pass.
- [x] Inspect screenshots at desktop/375×812/812×375 and both themes, self-review if no reviewer tool, mark plan complete and keep the live preview on the integrated application. No Git integration/push unless asked.

## Plan self-review

Task 2 consumes the exact engine API from Task 1. All five review-focus conditions have engine or browser proof above. The user approved the preview and explicitly requested integration with corrected placement; execute inline, without another approval round-trip. Preserve the prototype files as design history.
