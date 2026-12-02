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
2. A group's tablet shift comes back from import as shifts on each child, not as a group override. The layout is identical, but the group-level override is gone after a code round trip.
3. A text element's zero-width border colour comes back as its text colour. Invisible, since the width is 0.
4. Shadow colours come back with spaces (`rgba(0, 0, 0, 0.3)`). Cosmetic.
5. Top-level rules outside any `@media` block, such as a bare `.nope {}` selector, are not reported as unsupported. Only rules inside `@media` are scanned.

Limits 2 and 5 are candidates for later fixes. Neither was changed here.
