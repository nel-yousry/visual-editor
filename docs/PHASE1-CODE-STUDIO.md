# Phase 1 gap closed: Code Studio round trip with hand-written code

`tests/code-studio` (20 checks) drives the real UI path: the code textareas and the Apply button.

## Verified
- Entering code mode generates HTML and CSS from the canvas, including the tablet media block, and nothing is pending.
- Export to import round trip: rect (shadow, radius, tablet override), text (font size, line height, colour, alignment) and group children survive.
- A hand edit applies to the canvas through the Apply button. The status line reports it.
- Unsupported rules are named on the status line, not dropped silently: an unknown media width and an unknown selector inside a known media block.
- Hand-written code (including comments) is kept exactly while only code edits happen.

## Pinned limits (found by a key-level diff, now documented as tests)
1. A canvas edit regenerates the code and drops hand-written comments. Needs a design study, not a patch.
2. (Fixed on branch `phase1-grpshift-wip`, not yet live; see `docs/DESIGN-GROUP-SHIFT-ROUNDTRIP.md`.) A group's tablet shift comes back from import as shifts on each child, not as a group override. The layout is identical, but the group-level override is gone after a code round trip.
3. A text element's zero-width border colour comes back as its text colour. Invisible, since the width is 0.
4. Shadow colours come back with spaces (`rgba(0, 0, 0, 0.3)`). Cosmetic.
5. FIXED: top-level rules outside any `@media` block, such as a bare `.nope {}`, used to be ignored silently. They are now named on the status line as `<selector> (top-level rule)`. The exporter's own selectors (`*`, `body`, `.artboard`, `.el`, `.el[hidden]`, `.e-<id>`, `.e-<id>:hover`, `::before`, `::after`) are not reported, so the app's own generated code gives no false alarm. Every odd selector in a comma list is reported separately.

Limit 2 is a candidate for a later fix (see `docs/DESIGN-GROUP-SHIFT-ROUNDTRIP.md`).

Still noisy, unchanged: the status line lists `.artboard` as unsupported when a breakpoint media block contains the exporter's own artboard size rule.
