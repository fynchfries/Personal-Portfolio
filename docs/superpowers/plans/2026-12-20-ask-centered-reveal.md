# Ask Centered Reveal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Center Ask and slow its animated reveal, without the paragraph or an info icon.
**Architecture:** Refine the existing native overlay and abortable step/wait sequence; CSS owns transitions and reduced motion.
**Tech Stack:** Existing plain HTML/CSS/JS and Chrome/CDP tests; no dependencies.
**Spec:** `docs/superpowers/specs/2026-12-20-ask-centered-reveal-design.md`

## Global Constraints

- Final correction: no info icon, replacement control or disclaimer. Retain accessible input naming; remove dangling ARIA references.
- Preserve palette, typography, sidebar, Typing and Cat Run. Work on feat/sidebar-extras; no commit/push/deploy.
- Reading pause 3000ms after entry; title exit 250ms / entry 300ms / offset 6px. Opening 550ms + 100ms delay; question entry 350ms; pre-detail blur 550ms with 600ms wait.
- Reduced motion skips transitions/delays, not reading pauses. Reuse cancellation and safe lookup/search behavior.

## Review Focus

1. Closing/reopening during fade or blur must not mutate the new session or navigate later.
2. Reduced motion must never flash an invisible title or preserve animation-only dead time.
3. Centered long input/facts must wrap and remain scrollable below the fixed close button in short viewports.
4. Removing the paragraph must leave no dangling descriptions or replacement icon/control.
5. Longer pacing must preserve safe lookup, fallback and cancellation; final search tests must wait long enough to catch a stale sequence.

### Task 1: Refine the existing Ask flow

**Files:** Modify `index.html`, `styles.css`, `extras.js`, `README.md`, `tests/sidebar.test.mjs`.
**Interfaces:** Keep #ask-dialog, #ask-input, #ask-title, .ask-heading, #ask-bubble and #ask-search plus existing extras:open/native close. Reuse wait(milliseconds, signal); private step(message, loading=false) controls fades and a 3000ms reading pause. CSS transition classes reset on every open/close; no new public API or runtime test hook.

- [x] Add both-theme center/empty-footer assertions and responsive centered bounds; run `node tests/sidebar.test.mjs`, expected RED because Ask is left aligned and still has its paragraph.
- [x] Implement only markup/centering first. Add real-frame transition/cancellation and virtual-time three-second cadence proof; run suite, expected RED on the missing motion or old 1900/1500/2400ms cadence.
- [x] Implement abort-safe title exit/entry, question entrance/blur, reset and reduced motion. Retain provider behavior and update README. Extend cancellation horizon past the now-longer full sequence. All 5 review-focus items have assertions in the browser tests.
- [x] Run `node tests/cat-runner.test.mjs && node tests/sidebar.test.mjs` plus JS syntax, HTML/ARIA, unchanged-file and whitespace gates; expected all pass. Inspect both themes/mobile screenshots, self-review and mark complete. Keep changes local.

## Plan self-review

One existing subsystem, one task, no inter-task interface. The approved request and final no-icon correction are fully covered; do not ask again or expand scope. Existing source and the public reference were inspected. Reuse the current workspace and inline execution; a separate worktree would lose the live localhost iteration.
