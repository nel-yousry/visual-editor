# Phase 1 gap closed: inspector per-field tests

`tests/inspector` (22 checks) drives the real inspector inputs, found by their aria-labels, and reads the model back.

## Verified
- Position (X, Y), size (W, H) and rotation write to the model.
- Fill colour, opacity (the 100 scale maps to the 0..1 model value), border colour, border width, stroke style, border radius and blur all write.
- All four shadow fields (X, Y, blur, colour) write.
- Text layers expose a font-size field and it writes.
- Undo reverts an inspector edit; with nothing selected the "Nothing selected" state shows.

## Documented limits pinned as tests
- The shadow model carries exactly `x, y, b, c`. There is no spread and no inset, by design.

## Note for future work
Colour fields label their text input `<name> value` and the swatch `<name> picker`, so a test (or any automation) has to match the suffixed label, not the bare field name.

## Not covered
The colour picker popover, the align/distribute buttons inside the inspector (covered in `tests/canvas-interaction`), multi-selection inspector behaviour, and per-breakpoint override markers (covered in `tests/responsive-properties`).
