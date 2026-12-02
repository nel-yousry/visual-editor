# Step 6: import of unsupported CSS forms

Goal: hand-written CSS (Code Studio apply) no longer drops `%` border-radius or px line-height silently.

## What changed (all inside the code import path)

- `%` border-radius imports as px of the element's smaller side (25% on a 200x100 rect = 25px). 50% and above stays a pill (9999), matching the old circle behaviour. Applies both to base styles and to `@media` breakpoint overrides, where the conversion uses the element's effective size at that breakpoint.
- px line-height imports as a ratio of the effective font size (32px over a 16px override = 2). `normal` maps to the 1.2 default.
- Every conversion is collected in `res.notes` and shown on the status line after an apply: "Adjusted on import: ...". Unknown selectors and unknown `@media` widths are still listed separately as "Kept in code, not synced to canvas".

## Still true (unchanged)

- Colors import as hex when the browser hands back computed rgb() values (visually lossless).
- Shadow spread and inset are not modelled and are skipped on import.

## Tests

`tests/import-css-units` (17 checks): base and override % radius, pill case, px line-height against base and overridden font sizes, `normal`, regression of plain px radius and unitless line-height, notes reported, handled values not listed as unsupported, unknown selector still reported.
