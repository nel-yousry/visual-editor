# Shadow spread and inset

Each shadow entry (`sh` for the first, `shx[]` for extras) may now carry `s` (spread, px, -500..500, 0 is not saved) and `i: true` (inset).
- CSS: `inset X Y B S color`. Without s/i the text is identical to older exports (tested).
- Validation on load: non-number or non-finite s dropped, clamped to +-500; i must be exactly true. The first shadow `sh` is now also cleaned on load (before, only `shx` and per-viewport shadows were); an invalid `sh` becomes the empty default.
- Code Studio: spread and inset are read from the CSS. Behaviour change: inset shadows were skipped on import before, now kept (marked `i`).
- UI: first shadow has a Spread field and an Inset box; each extra shadow has an S field and an Inset box.
Reorder: each extra shadow has up and down buttons; the first extra can swap with the main shadow (tests/shadow-reorder, 10).
Limits: per-viewport overrides copy the whole shadow object so s/i follow, but the override panel has no dedicated spread label beyond the shared Shadow group.
Tests: tests/shadow-spread (22, 1300 and 412). tests/multi-shadow updated for the inset import change.
