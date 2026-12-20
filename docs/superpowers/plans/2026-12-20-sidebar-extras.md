# Sidebar Extras Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the two user-selected Extras, with useful content in the main area.

**Architecture:** Reuse current hash navigation and sidebar styles. FAQ uses native details/summary; a separate browser script owns typing state and timers. No framework or backend.

**Tech Stack:** HTML/CSS/vanilla JS, existing dependency-free Chrome/CDP browser checks.

**Spec:** `docs/superpowers/specs/2026-12-20-sidebar-extras-design.md`

## Global Constraints

- User asked to implement now; execute inline on `feat/sidebar-extras` in this project, leaving work uncommitted/unpushed.
- Preserve both themes, existing sidebar geometry, click-only arrow behavior, More about me, and reachable footer.
- No AI service, runtime dependency, invented biography, stored/transmitted typing input, leaderboard, or unrelated features.
- Typing duration: 30 seconds; positional correct-character scoring, five characters per word, rounded WPM/accuracy, empty accuracy 100%.

## Review Focus

1. Timer delays/background throttling: elapsed monotonic time must end the test at the deadline, not extend it.
2. Corrections/empty input: accurate WPM and accuracy without divide-by-zero or counting rejected input.
3. Restart and section changes: clear the previous timer and do not steal focus into a hidden field.
4. Keyboard/mobile users: native FAQ controls, labeled input/status, reachable Extras/footer, no horizontal overflow.
5. Missing personal facts and free-form input: honest preset answers, no AI/network calls, safe text rendering, no saved user input.

## Task 1: Extras navigation and Ask Theo

**Files:** `index.html`, `styles.css`, `tests/sidebar.test.mjs`.

**Interfaces:** Add `a[href="#ask-theo"]` in an Extras group and `.content-section#ask-theo`; reuse existing navigation classes and listener. FAQ items use `.faq-item` and native summary.

- [x] Run the existing browser suite as baseline.
- [x] Extend expected navigation to include Ask Theo; add browser proof for opening the FAQ, keyboard expansion, and its Projects link. Run and confirm failure before implementation.
- [x] Add the Extras group, Ask Theo section with four factual Q&A entries, and responsive theme-token-based FAQ styles.
- [x] Run the browser suite and inspect Ask Theo in both themes.

## Task 2: Typing challenge and completion

**Files:** Create `typing-test.js`; modify `index.html`, `styles.css`, `tests/sidebar.test.mjs`, `README.md`.

**Interfaces:** Add `a[href="#typing-test"]` and `.content-section#typing-test`. UI IDs: `typing-passage` (source text), `typing-prompt` (decorative highlights), `typing-input`, `typing-time`, `typing-wpm`, `typing-accuracy`, `typing-status`, `typing-reset`. Load `typing-test.js` as an ordinary deferred script after `script.js`.

- [x] Write browser tests for the missing Typing test entry and UI, then verify RED.
- [x] Add the passage, metrics, textarea/status/restart UI and theme-compatible styles.
- [x] Implement start-on-input timing using performance.now(), current-input scoring/highlights, end/read-only, early completion, restart and route reset; block paste/drop. Use textContent and DOM nodes, not user-supplied HTML.
- [x] Extend CDP tests with virtual browser time: 10 correct characters over 15 seconds produce 8 WPM; 30 seconds produce 4 WPM; a single wrong character produces 90% accuracy, corrected input restores 100%. Check final input rejection, restart, passage completion, paste/drop, and navigating away.
- [x] Check Extras and new content at desktop, 375×812, and 812×375 in both themes; preserve preference/fallback checks. Announce lifecycle status, not timer ticks.
- [x] Update README usage/deploy list. Run `node tests/sidebar.test.mjs`, `node --check script.js`, and `node --check typing-test.js`; inspect screenshots and review diff.
- [x] Record self-review if no reviewer tool is available. Keep the local preview running; report remaining FAQ customization and that changes are not pushed.

## Self-review

Tasks share only the existing navigation/section convention. Task 2 appends one more Extras link; it does not change Task 1's FAQ behavior. Tests cover all five review-focus conditions; no new services or dependencies are required.
