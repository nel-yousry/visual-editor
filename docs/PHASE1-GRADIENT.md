# Gradient fill

Optional element field `grad = {k:'linear'|'radial', a:0-360, c1, c2}` (two colour stops).
- Exported as CSS `background: linear-gradient(<a>deg, c1, c2)` or `radial-gradient(circle, c1, c2)`. It replaces the plain fill on that element. The plain `fill` stays saved, so removing the gradient brings it back.
- Old projects have no `grad`: nothing changes in saves or exports.
- Validated on load (normalizeState): wrong type, bad colour text, missing stop, NaN: dropped. Angle clamped 0-360. Colours must be hex, rgb(a) or transparent. Invalid data at render time falls back to the plain fill.
- UI: Inspector > Appearance > Gradient (None / Linear / Radial, angle, two colour pickers). Hidden for groups and lines.
Limits: two stops only; no per-viewport gradient override; text colour and borders are not gradients. Code Studio: a two-stop linear or radial gradient in the CSS is read back into the field; other gradient forms (3+ stops, positions, keywords) are not mapped and are dropped on apply.
Tests: tests/gradients (20 checks, 1300 and 412).
