# export-responsive-artboard tests

Tests the responsive-canvas export: when a project uses breakpoint overrides, the exported
`.artboard` takes the editor's preset size at each breakpoint (tablet 768x1024 at max-width 1024px,
mobile 390x844 at max-width 640px); desktop keeps the base size; projects without overrides are
exported exactly as before (no `@media` at all).

Run: `tests/export-responsive-artboard/run.sh` (needs google-chrome and python3; serves a temp copy
on localhost, never touches the repo or the network beyond that).

Cases (17):
- `R1-full-responsive` (11 viewports 1440..360): canvas size per breakpoint; image geometry and
  `object-fit: cover` per breakpoint; text font-size/color/content per breakpoint; rect color and
  corner position per breakpoint; flush-left when the canvas is wider than the viewport and centered
  when it fits (the export-overflow fix); bottom-right corner reachable by scrolling; h/v scroll.
- `T1-tablet-only` (4 viewports): tablet-only overrides still emit BOTH canvas rules, so mobile gets
  the 390x844 canvas. Elements without a mobile override INHERIT their tablet values on mobile (the
  max-width:1024px query matches small screens too, same cascade as the editor), and an element whose
  inherited position falls outside the smaller mobile canvas is clipped by the canvas edge - this is
  the documented reason to set Mobile overrides for phone layouts.
- `P0-no-overrides` (2 viewports + CSS string check): no `@media` in the export at all, canvas stays
  the base size at phone width, left edge at zero, corner reachable by scrolling.

Companion suite: `tests/export-overflow` (24 cases) covers override-free designs and must keep
passing unchanged. Results of runs are stored in `results/`.
