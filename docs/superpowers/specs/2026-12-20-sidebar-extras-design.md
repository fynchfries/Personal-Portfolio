# Sidebar Extras design

The user selected Ask Theo and Typing test from the proposed Extras group and asked to build them now. Implement directly in the current project on `feat/sidebar-extras`; do not commit or push unless requested.

## Scope

Reuse the existing sidebar links, hash navigation, current-state styling, and main content sections. Add an Extras group below Portfolio containing Ask Theo (`#ask-theo`) and Typing test (`#typing-test`). These use the ordinary navigation-row treatment, including click-only arrows. More about me remains unchanged. Preserve both approved palettes, grain, utility/CTA hover effects, accessibility preferences, and scrolling footer layout.

## Ask Theo

Use native details/summary Q&A in the main area, not an AI/chat service. Four answers cover only known facts: building this portfolio, its HTML/CSS/JavaScript stack, the Projects section awaiting details, and contact/social details not supplied yet. Do not invent employment, education, skills, project history, or availability. Inline project links reuse the existing hash navigation. Visitors can expand/collapse answers with keyboard and pointer.

## Typing test

A browser-only, fixed 30-second English passage challenge. Show remaining time, WPM, accuracy, the target passage with current/correct/error character feedback, a labeled textarea, a status message, and Restart. The timer starts with the first input, not when the section is opened. Use monotonic elapsed time, not interval ticks, so delays cannot lengthen the test.

Score the current accepted input: positional matching characters (including spaces), five correct characters per word, WPM rounded to a whole number based on elapsed minutes. Accuracy is correct/current typed characters, rounded to a whole percent; empty input shows 100% and zero WPM. Corrections/backspaces update the current-input score. At 30 seconds, stop accepting edits and freeze final results. Completing the whole passage correctly ends early using actual elapsed time. Restart clears input, time and score; changing sections resets the test without focusing a hidden field. Paste/drop is blocked for this casual challenge; no leaderboard or anti-cheat service.

Timer updates must not continuously interrupt screen readers: announce start/finish/reset status, not every tick. Retain visible keyboard focus, readable mobile text, both themes, and reduced-motion/transparency support. No input/results storage or transmission.

## Files and proof

Modify `index.html`, `styles.css`, `README.md`, and `tests/sidebar.test.mjs`. Add a dedicated `typing-test.js` controller loaded after the existing navigation script. The existing `script.js` navigation should work without feature-specific changes.

Extend the real-browser suite for Extras navigation, FAQ interaction, timing and scoring with Chrome virtual time, correction, finish/restart/route-reset, blocked paste, mobile reachability, and preserved sidebar/theme behavior. Use known sample strings and hand-derived WPM/accuracy expectations; never expose test-only hooks in production.

No new runtime dependencies, backend, AI API, fabricated personal content, saved scores, guestbook, or other gap-filling features.
