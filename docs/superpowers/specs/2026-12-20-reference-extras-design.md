# Reference-matched Extras

## Approved direction

The user rejected the FAQ / 30-second textarea interpretation and asked to copy the style and functionality of Bryl Lim’s two Extras. After learning that Ask anything is a privacy-awareness prank, the user explicitly approved including the IP reveal and keeping the existing palette. This replaces the earlier sidebar-extras design.

Use the existing static application and current `feat/sidebar-extras` checkout so the local preview reflects the revision. Preserve Theo Ermino, the floating sidebar, fonts, grain, palettes, CTA/utility behavior, and all unrelated sections. Leave changes uncommitted/unpushed unless requested.

## Approach

Recreate the observed public HTML/CSS/interaction design with native fullscreen dialogs and local JavaScript; do not copy Bryl’s personal biography, name, record, analytics, presence system, or server dependencies. Alternatives (the current main-area FAQ/timed textarea, or a real AI chatbot) do not match the user’s reference and are rejected. Native dialogs also supply focus containment and Escape behavior that the reference’s custom overlays lack.

The reference was inspected from its publicly accessible page source. Automated live-browser viewing hit its browser-check page, so no bypass was attempted and no direct live visual verification is claimed.

## Shared overlay behavior

Extras stays below More about me. Replace the two section anchors with matching sidebar buttons for Ask anything and Typing test, with platform-aware Command/Alt + K/J hints. Buttons open overlays without changing the selected portfolio section or collapsing the underlying sidebar. Blur/dim the page with the approved light/dark colors. Use the already-loaded Geist Pixel Square for display headings and typing words, Geist Mono for inputs, metrics, and keycaps.

Support click, keyboard shortcuts, backdrop/explicit close controls, native Escape, focus return, one overlay at a time, scroll locking, small/short screens, font fallbacks, reduced motion and reduced transparency. Keep old `#ask-theo` and `#typing-test` preview deep links opening their corresponding overlays.

## Ask anything

Left-aligned pixel heading (“what do you want to ask?”), free-text field/caret, submitted-question bubble, animated thinking/analyzing states, sequential privacy reveal, and a Google-search handoff at the end. Empty/whitespace questions do not start anything; limit input to 280 characters. The search query is encoded, and a visible search link remains available if a delayed popup is blocked.

Show a concise privacy note before submission. Fetch public IP and approximate IP-based location only after submission, not on page load/open/typing. Use `https://ipapi.co/json/` with `https://api.ipify.org/?format=json` as an IP-only fallback, omitted credentials, no referrer, no cache, and a 5-second timeout per request. A live-browser smoke exposed a missing-CORS-header failure for the location service while the IP-only service succeeded; preserve the IP reveal without fabricating unavailable location details. The reference’s ipwho.is endpoint returned HTTP 429 during inspection; ipapi.co returned 200 with CORS for the local origin. Validate response types and fail gracefully without fabricated IP/location data. Browser/device, language, screen and timezone are local observations, not privileged device/file access. Use textContent for question/API data; never interpolate them as HTML. Do not log, store, persist, or send question text to the IP service. Closing/reopening aborts lookup and cancels pending sequence steps/search opening.

## Typing test

Replace the fixed timer/textarea experience with a 26-random-common-English-word challenge. Center unboxed pixel words, moving caret, live WPM/accuracy/elapsed time, and a responsive animated QWERTY keyboard that highlights the next key and pressed keys. Use an unobtrusive native capture field so mobile software keyboards work when the words are tapped.

First accepted letter starts elapsed timing; spaces advance between words, Backspace corrects or returns to the previous word, extra letters are shown/capped at eight per word. Finish at the end of the last word, showing WPM, accuracy, raw WPM, elapsed seconds, and Try again. A neutral 140 WPM challenge can match the reference’s comparison without claiming it is Theo’s personal best.

Net WPM counts currently matching letters / 5 / elapsed minutes. Accuracy counts correct keystrokes / accepted letter keystrokes; corrected mistakes still affect accuracy. Raw WPM counts all accepted letter keystrokes. Empty accuracy is 100%; elapsed time is monotonic; zero-time divisions stay finite. Do not reproduce the reference’s potential repeated-backspace score inflation.

Tab/restart asks for confirmation during a run, Enter confirms, Escape cancels confirmation before closing, and Try again generates a fresh challenge. Provide visible equivalent controls and a route to keyboard-focus them. Add subtle local key sound with a mute control; no audio downloads or autoplay on open. No backend, leaderboard, saved scores, or new packages.

## Verification

Keep the established real-browser sidebar checks. Replace obsolete FAQ/countdown assertions with modal focus/navigation, IP privacy/failure/cancellation and safe text, keyboard/caret/word scoring, completion/restart/confirmation, and responsive overlay checks. Test external responses through CDP network interception with documentation-only fixture IPs, never actual visitor IPs. Verify syntax, HTML/ARIA references, local serving and screenshots. If no reviewer tool exists, explicitly record self-review only.
