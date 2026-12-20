# Sidebar Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the approved sidebar runnable from the project root.

**Architecture:** A static document, one stylesheet, and one browser script. Extract the existing sidebar rather than redesigning it. A small placeholder main area leaves room for later content.

**Tech Stack:** HTML, CSS, vanilla JavaScript; Node.js built-in assertions and installed Chrome/Chromium for browser checks; Python's static server for local preview.

**Spec:** `docs/superpowers/specs/2026-12-19-sidebar-integration-design.md`

## Global Constraints

- No framework, build process, backend, analytics, or runtime package dependencies.
- Dark Contact/About: `#363639`; dark rim and selected Explore share the previous CTA gradient after the post-integration adjustments. Light selected Explore: `#dfdfdb`; background grain: `.24`.
- Name: Geist Pixel Square, 16px, weight 700, no text stroke. Navigation/Contact/Poke: Geist Mono, 13px.
- Preserve approved hover, selection, focus, and collapse behavior; Poke resets on reload.
- Real content and external destinations remain explicitly pending. Preserve `.superpowers/` mockups.
- Work directly in this requested folder on a feature branch: the repository has no initial commit, so a normal worktree cannot be based on HEAD. Do not create a commit or push without a user request.

## Review Focus

1. Small and short viewports: footer and collapse controls stay reachable, with no horizontal overflow.
2. Keyboard-only use: visible focus and focus transfer when collapsing/expanding; correct accessible states.
3. Missing destination details: no fabricated email/social URLs or silent fake links.
4. Reloads and repeated clicks: sample count resets, navigation remains exclusive, no duplicate handlers.
5. Reduced-motion/transparency and unavailable fonts: readable fallbacks without breaking the layout.

## Task 1: Extract and wire the approved sidebar

**Files:** Create `index.html`, `styles.css`, `script.js`, `README.md`, and `tests/sidebar.test.mjs`.

**Interfaces:**
- Consumes the approved HTML/CSS at `.superpowers/brainstorm/5946-1797671052/content/sidebar-dark-rim-10-percent.html`.
- Produces a static page served by `python3 -m http.server 5500 --bind 127.0.0.1`, with browser tests run by `node tests/sidebar.test.mjs`.
- Use ordinary DOM listeners, accessible labels/states, and the same selected/current classes as the approved sidebar. No inline event handlers.

- [x] Confirm the spec with the user, then create `feat/sidebar-integration` before application edits.
- [x] Write the failing browser check: assert a complete root document, Theo Ermino's approved typography, all six Explore entries plus More about me, and locally loaded CSS/JS. Run it and confirm the application is missing.
- [x] Extract the sidebar markup, styles, and icons into the three root application files. Remove only preview framing/captions, adapt positioning to a real viewport, and retain the approved colors and texture.
- [x] Wire selection and placeholder destinations, accessible collapse/expand with focus transfer, theme state, and the reset-on-reload Poke counter. Clearly mark destinations whose real URLs are pending.
- [x] Extend/run the browser check in both themes: the dark CTA/selection palette, click-only arrows, selected hover stability, CTA/utility hover, name/label fit, and one exclusive selected destination.
- [x] Check keyboard operation, Poke clicks and reload reset, theme and collapse states, and the pending-link explanation paths.
- [x] Check 1360×900, 375×812, and 812×375 layouts; confirm footer visibility, internal scrolling, and no horizontal overflow. Exercise reduced-motion/transparency and font fallback.
- [x] Document the exact run/test commands and outstanding inputs in `README.md`. Run `node --check script.js` and the browser test; inspect screenshots against the approved mockup and review the working diff.
- [x] Report created files, local preview URL/command, verification results, and remaining placeholders. Leave changes uncommitted.

## Plan self-review

One end-to-end task covers the entire requested component; no unrelated content or framework work. The test steps cover the five review-focus conditions. No project file currently needs migration or preservation beyond the mockups.
