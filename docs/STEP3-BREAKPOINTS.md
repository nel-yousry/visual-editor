# Phase 7 Step 3: Editable Responsive Breakpoints

Status: implemented on branch `step3-wip` (Dec 2, 2026). NOT on main/live. Waits for the owner's visual approval of Step 2, then his approval of this step. This file replaces the plan lost with the Nov 30 local work.

## What it does
The tablet and mobile breakpoint widths (the `max-width` values where overrides start applying) can be edited per project instead of being fixed at 1024 px and 640 px.

- New "Breakpoints" button in the viewport bar opens a small editor: tablet max-width, mobile max-width, Apply, Reset defaults.
- Values are saved in the project (`state.bps = {tablet, mobile}`). Old projects have no `bps` key and keep the defaults; saving the defaults stores nothing.
- Changing the values re-maps the current preview immediately: a 768 px preview with the tablet breakpoint at 700 becomes base (desktop) editing; at 1024 it becomes tablet again.
- Export `@media (max-width: Npx)` rules, the code importer, the inspector label and the cascade all read the same `bps()` source, so they stay consistent.
- Undo/redo covers breakpoint changes. After an undo the viewport (size and preset) stays; the editing context follows the restored values.
- The button shows the active values when they differ from the defaults.

## Safety rules (enforced in `cleanBps` and `normalizeState`)
- Range: 200..4000 px (the viewport width range the canvas already supports).
- Order: tablet is always forced strictly above mobile; an inverted pair can never reach the cascade.
- Junk input (non-numbers) is rejected and changes nothing.
- Untrusted project data: `normalizeState` drops `bps` that is not a plain object with finite, ordered, in-range numbers; valid values are rounded.

## Why overrides are safe
Overrides are keyed by name (`node.rs.tablet` / `node.rs.mobile`), never by width. Changing a breakpoint moves *where* an override applies, never *deletes* it. Tested: `tests/editable-breakpoints` case 10.

## Files touched
- `script.js`: `cleanBps`, `R.setBreakpoints`, `R.resetBreakpoints`, tighter `normalizeState` for `bps`, `loadSnap` recomputes the editing context from the kept viewport width, viewport-bar button and panel.
- `styles.css`: `#bp-panel` and the custom-values marker on the button.
- `tests/editable-breakpoints/`: 44 cases.

## Known limits
- Two breakpoints only (tablet, mobile); arbitrary named breakpoints are a bigger design (Step 4 territory).
- If a breakpoint is wider than the design artboard, the Desktop preset edits tablet overrides (CSS-correct: the media query applies). This matches how narrow designs already behaved.
- No real-phone touch test; Chrome only.

## Tests
`tests/editable-breakpoints`: 44/44 at 1300px and 412px windows. Full regression (all 7 suites) green after the change.
