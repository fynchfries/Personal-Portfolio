# Cat Run integration — approved preview

## Direction and scope

The user approved the playable Cat Run preview for integration, with one placement correction: retain the existing lower-sidebar Ask anything and Typing test group, and put the pixel-cat launcher directly after Typing test, before Pokes. Do not insert it above the two tools or add an Extras heading. Portfolio/Explore headings, palette, grain, font treatments, existing sections and tool behavior stay unchanged.

Integrate in the current static application on feat/sidebar-extras, preserving pending work and the active localhost:5500 preview. “Integrate” means application integration, not a Git merge/push/deployment. No new packages, backend, external game assets, analytics or persistent scores.

## Approach

Use the approved original cat art and Chrome-Dino-style 600×150 layout, but implement tested game physics separately from canvas/UI ownership. Native browser ES modules allow the same small engine to run in Node tests without a framework. The existing extras controller opens the new native fullscreen dialog; an optional cancelable close-request event lets Cat Run animate out while other tools retain immediate/native closing. A standalone new page or wholesale replacement of navigation would not preserve the approved experience.

## Sidebar and game

Bottom group order: Ask anything → Typing test → pixel cat / click to play → Pokes. Preserve existing tool markup, shortcuts and modal routing. The larger group may use the current navigation scroller in short viewports; do not shrink text or obscure the footer. Disable the new launcher until its controller is ready.

Clicking the cat expands its scene into an opaque full-viewport dialog. The existing sidebar/main/expand control fade out without altering selection or collapse state. Escape, the close button and backdrop requests animate the game back toward its launcher; native focus returns to the opener. Switching directly to another tool cancels game animation/work immediately and must not close or steal focus from the new dialog.

The game has monochrome pixel cat, clouds, ground, cacti and later birds; score and session-only HI; increasing speed; Space/Up/tap jump, Down/hold crouch (fast drop while airborne), R restart, collision/game-over/restart, pause on hidden/blur and explicit resume. Reset clears a run but preserves completed-run best until reload. No storage/network activity is introduced. Touch controls have native keyboard equivalents and at least 44px targets.

## Timing and lifecycle

Use monotonic browser timestamps and a pure engine with bounded substeps/analytical jump integration so frame rate does not change jump height or skip collisions. Bound large elapsed gaps; ignore invalid/negative time. Pause when the tab/window loses visibility/focus; clear held input. Stop RAF and cancel Web Animations on close/switch; generation guards prevent an old animation from closing a newly opened dialog. Native modal ownership keeps one active tool and restores scrolling. Reduced motion skips optional expansion/scenery; gameplay motion remains necessary. Both themes reuse current tokens, including the existing theme toggle as owner.

## Files and proof

Create cat-runner.mjs (engine), cat-game.js (browser controller/art/rendering), and tests/cat-runner.test.mjs. Modify index.html, styles.css, extras.js, tests/sidebar.test.mjs and README.md. Do not change script.js/typing-test.js unless a demonstrated integration regression requires it.

Engine proof: start/idle, literal jump/distance math, frame-rate invariance, invalid time, cactus and bird/crouch collision, no tunneling, speed cap, pause/freeze, restart/best and later bird spawning. Browser proof: corrected sidebar order/near-Pokes placement, expansion/hidden sidebar, real canvas input, game over/score/restart, focus/scroll return, fast close/reopen/switch, existing tool confirmation semantics, both themes/mobile/short layouts, reduced preferences and old/new deep links. Keep all existing checks. Review actual screenshots and record self-review only if no independent reviewer is available.
