# Image filters

Optional element field `flt = {br, ct, sa, gs, sp, hu}`: brightness, contrast, saturate (0-300 %), grayscale, sepia (0-100 %), hue-rotate (-180..180 deg). Only values that differ from neutral are saved; all neutral means no field.
- Export: one CSS `filter` line, `blur(...)` first (existing blur field, unchanged), then the filters in a fixed order. Works on any non-line element, not only images.
- Old projects: no `flt`, nothing changes.
- Validated on load: non-numbers, NaN, unknown keys dropped, values clamped. Invalid data at render time is ignored.
- Code Studio: those filter functions in the CSS are read back (Chrome reports them as plain ratios; converted to percent).
- UI: Inspector > Appearance > Filters (six number fields, shown for every non-line selection; edits apply to all selected).
Limits: no per-viewport override; other filter functions (drop-shadow, invert, opacity, url()) typed in code are not mapped and are dropped on apply; no live preview thumbnails.
Tests: tests/image-filters (18, 1300 and 412).
