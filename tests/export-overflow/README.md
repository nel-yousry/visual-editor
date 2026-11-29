# Export overflow tests (24 cases)

Guards against the bug where a Complete HTML export wider than the screen was pushed off the left edge
(body `display:flex; justify-content:center` + fixed-width artboard = negative left offset that cannot be scrolled to).

## Run
    bash tests/export-overflow/run.sh                      # tests ./script.js
    bash tests/export-overflow/run.sh /path/to/script.js   # tests another build (e.g. the old one)
Needs `google-chrome` (or `CHROME=/path/to/chrome`) and `python3`. Optional `PORT=8123`. Everything stays on localhost.
Exit code 0 = all 24 pass. About 10 seconds.

## What it does
8 designs (wide, very wide, tall, landscape, portrait, fits-screen, narrower-than-screen, edge-content) x 3 viewport widths
(360, 412, 1024; height 700) = 24 cases. Each design has text at the top-left corner and an image at the bottom-right corner.
The real editor builds the real `A.standaloneHTML()` export, which is rendered in a real Chrome iframe. Per case it checks:
- top_left_visible: artboard and the top-left text start at left >= 0 and top >= 0 (left and top edges reachable)
- size_exact: artboard keeps its exact width and height (no auto-scale)
- bottom_right_reachable: after scrolling to the end, the bottom-right image is fully inside the viewport (right and bottom edges)
- hscroll_ok / vscroll_ok: horizontal and vertical scrolling reach the far end when the design is bigger than the viewport
- centered_when_fits: designs narrower than the viewport stay centered

Note on vscroll_ok: when the design is shorter than the viewport, up to 16px of vertical overshoot is tolerated.
That is the existing `min-height:100vh` plus the horizontal scrollbar height in desktop Chrome. It exists in the old build too and is out of scope.
The strict first run (tolerance 0) gave 21/24 on the fixed build, only the 3 landscape cases failing on this overshoot:
see results/fixed-5c392f8e.strict.txt.

## Recorded results (results/), STRICT results are kept next to the tolerance ones
STRICT = tolerance 0 on vscroll_ok (first run, before the 16px tolerance existed). TOLERANCE16 = the final harness.html.
- old-d1e13d16.strict.txt: live build before the fix (script.js sha256 d1e13d167177bacb055ed5de1bfffb0b7cfc695f8122599773612700ea9065ff): 9/24 pass, 15 FAIL.
- old-d1e13d16.tolerance16.txt: same build, with the 16px tolerance: 9/24 pass, 15 FAIL (identical).
- fixed-5c392f8e.strict.txt: with the fix (sha256 5c392f8ecf3c8ec0c88d258db19b9186cd2529ea76d3b2257f6b48dfc9d615cc): 21/24 pass. The 3 failures are the landscape cases, vscroll_ok only (see the note above).
- fixed-5c392f8e.tolerance16.txt: with the fix, with the 16px tolerance: 24/24 pass.
The tolerance is applied identically to both builds. It only affects designs shorter than the viewport.
Count note: the first ad hoc version of these cases (a 6-check script run before this file existed) reported 18 of 24 failing on the old build.
This saved version, with the final criteria above, reports 15 of 24. I did not diff the two scorings case by case, so the reason for the difference is not established. Use the 15 here as the reproducible number.
These tests were NOT edited to suit the fix, apart from the documented 16px tolerance, which applies equally to both builds.
They are not the original 713 tests.
