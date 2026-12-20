# Sidebar integration design

## Goal and source

Integrate the sidebar approved in this conversation into the project root, rather than continuing to serve it only through the brainstorming preview.

Visual source: `.superpowers/brainstorm/5946-1797671052/content/sidebar-dark-rim-10-percent.html`.

The repository currently has no application, dependencies, or commits. Use plain HTML, CSS, and browser JavaScript; this is an implementation choice, not a previously requested framework.

## Deliverable

- `index.html`: complete document with the sidebar and a minimal, clearly labeled placeholder main area.
- `styles.css`: extracted approved styling, without the mockup's surrounding preview frame or explanatory captions.
- `script.js`: sidebar selection, theme toggle, collapse/expand, and illustrative Poke count.
- `README.md`: local run/test instructions and outstanding content/link inputs.
- `tests/sidebar.test.mjs`: dependency-free browser regression check using Node.js and installed Chrome/Chromium.

The page must work from a normal local static server. No framework, build process, backend, analytics, or runtime package dependencies.

## Preserve the approved design

- Theo Ermino: Geist Pixel Square, 16px, weight 700; no added text stroke.
- Navigation, Contact, and Poke: Geist Mono, 13px. Counter caption stays proportional Geist to avoid wrapping.
- Both themes retain their approved palette, glass edges, and background-only grain at `.24` strength.
- Dark Contact and More about me use `#363639`. The sidebar rim and selected Explore links share the previous CTA gradient (92% to 86% of that base tone mixed with black); reduced-transparency mode matches both to the 89% midpoint.
- To keep Contact/About less dominant in dark mode, their labels and icons use `--muted`, their borders use `--border`, and their reflective highlights are removed. Selected Explore labels retain `--ink`.
- Selected light Explore fill remains dirty white, `#dfdfdb`.
- Explore hover remains the original soft fill; selected links do not gain an additional hover fill. Arrows and text shift appear on selection, not hover. More about me never gains an arrow.
- Contact, More about me, and Poke gain shadows only on hover. Utility controls remain muted at rest and gain full-contrast icons and a small button-edge shadow on hover, without icon glow.

## Page behavior

Preserve the seven sidebar destinations and the Contact/footer controls. Section content is not supplied yet: navigation may show clearly labeled placeholder destinations, but must not invent personal information or external URLs. Contact, Gmail, LinkedIn, and GitHub must be explicitly identified as awaiting real details.

Collapse and expand must work with keyboard and pointer, expose their expanded state, and move focus to the newly visible control. Theme controls must expose the current state. Theme persistence is not required. Poke starts at 0 and resets on reload; no claim of a real monthly total.

The floating sidebar must fit desktop and small/short viewports without scaling its text below the approved size. Keep the footer reachable with internal navigation scrolling where needed. Maintain visible keyboard focus, accessible labels, and reduced-motion/reduced-transparency support.

## Out of scope

Portfolio content, real contact/social URLs, a stored monthly Poke counter, framework installation, deployment, and automatic commits or pushes. Preserve all mockup files.
