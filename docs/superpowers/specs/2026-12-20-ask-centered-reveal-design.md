# Ask: centered, quieter, slower

Approved direction: center the whole Ask flow; remove the long visible privacy paragraph; show messages one at a time with a three-second reading pause and Bryl-style transitions. The user's final correction is **do not add an info icon**. Add no replacement control or disclaimer.

## Approach

Refine the existing native dialog, CSS and abortable sequence rather than add a page, library or new service. Public reference inspection found an opening fade/rise, 250ms title fade-out, 6px title offset and 300ms fade/rise-in, and a 550ms question/loading blur-out before details. Keep the existing palette and pixel typography. Native CSS transitions are enough; no animation framework or timer controller is needed.

## Behavior

- Center heading, caret/input, question bubble and reveal text horizontally and vertically. Wrap long text and retain scrolling/44px controls. Use symmetric top/bottom clearance so the fixed close button never covers short-screen content.
- Delete the paragraph and its two ARIA descriptions; retain the input's real accessible label. No icon, extra button, link or hidden replacement paragraph.
- Opening fades/rises over 550ms with 100ms delay. Question bubble enters over 350ms. Each title fades out for 250ms, then fades/rises in for 300ms and remains readable for 3000ms. Blur the question/loading group out over 550ms (600ms wait) before hiding the bubble and starting the details.
- Reduced motion skips animation and animation delays, but retains the 3000ms reading pauses. Close/reopen must abort pending waits and clear all transition classes; no old text/search may affect a new open.
- Preserve lookup-on-nonempty-submit only, providers, privacy-safe request options, safe text, cancellation, fallback, final Google/search link and no persistence. Removing the paragraph changes presentation, not those approved network behaviors. Document this in README rather than introduce an unrequested control.

## Scope and proof

Only index.html, styles.css, extras.js, README.md and tests/sidebar.test.mjs change. Sidebar/cat/typing implementation and all other existing files stay unchanged. Retain feat/sidebar-extras, no automatic commit/push/deploy.

Browser proof: centered bounds and no paragraph/icon in both themes and phone/landscape; real-frame fade/rise and bubble blur; reduced-motion three-second cadence between thinking/analyzing and successive facts; cancellation mid-transition/rapid reopen; existing IP, timeout, safe rendering and search tests. Run all browser and engine checks, syntax, HTML/ARIA and whitespace gates. Self-review if no independent reviewer tool is available.
