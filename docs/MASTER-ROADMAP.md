# Pinaxel Visual Editor: Master Roadmap (DRAFT)

Status: draft written Dec 2, 2026 from the real code at `7cc1605` plus the Step 2 rebuild in this branch. The owner decides scope, phase approval and deployment.

## Ground truth (read this first)
- Live site and GitHub `main` were at `7cc1605` when this draft was written.
- The earlier local Step 2 work (9 commits, HEAD `774c4be`: 13 per-viewport properties, multiple shadows, undo/viewport fix, 347 tests) was lost. It was never pushed and no copy exists. Step 2 was rebuilt from `7cc1605` in this work. The old 347-test count does not apply to the rebuild.
- App files: `index.html`, `styles.css`, `script.js` (about 3,400 lines), `README.md`, `tests/`. Vanilla JS, no build step, no dependencies.
- Rollback points: tag `rollback-7cc1605` (live before this work). Older point: `f83f5b5`.
- Only features that really work are marked DONE. "Tested" means a test in `tests/` runs it in headless Chrome. No real phone touch test and no Firefox/Safari run has happened for anything.

Status words: DONE, PARTIAL, NEEDS TESTING, NOT STARTED, DEFERRED, BLOCKED. No dates are promised.

## Phase 1: Stabilise what exists
| Feature | Status | Missing | Risk | Acceptance test |
|---|---|---|---|---|
| Canvas: select, move, resize, rotate, zoom, pan, guides | TESTED (desktop, synthetic pointers) | `tests/canvas-interaction` (22). Not tested: pinch/multi-touch, other handles, snapping/guides, nested-group moves. Real-phone check left to the owner. | Low | Real phone check |
| Multi-select, align, distribute | TESTED | Marquee, shift+click, multi move, align left, distribute horizontally in `tests/canvas-interaction`. Other align modes and vertical distribute untested | Low | Extend the suite |
| Layers: rename, reorder, lock, hide, groups | TESTED | `tests/layers` (24): rename, front/back/fwd/bwd, lock and hide inheritance, group/ungroup, nested groups, moves between parents. Not covered: drag-to-reorder in the panel. Group rotation is still a known limit | Low | Extend the suite |
| Inspector (position, fill, border, radius, shadow, typography) | TESTED | `tests/inspector` (22): position, size, rotation, fill, opacity, border colour/width/style, radius, blur, all four shadow fields, text font size, undo. Shadow still has no spread or inset (by design) | Low | Add spread/inset if wanted |
| Assets (IndexedDB upload, replace, crop) | TESTED (upload, dedupe, delete rules, SVG sanitising) | `tests/assets` (24). Replace, crop, folders, tags and thumbnails not covered. Small buttons on mobile. One intermittent SVG-decode stall seen at 412px, see `docs/PHASE1-ASSETS.md` | Low | Extend the suite |
| Undo/redo | DONE for design edits (tested, incl. viewport fix) | 600-element timing not re-measured | Medium | `tests/undo-viewport` |
| Save/load, autosave, recovery, multi-tab protection | DONE (tested Dec 2, 2026) | OS crash mid-write cannot be simulated; the failed-save path is tested instead | Low | `tests/save-load` (25), incl. a real two-tab conflict run |
| Code Studio (HTML/CSS, live preview, two-way sync) | TESTED, limits pinned | `tests/code-studio` (20). Former limits all fixed and live: canvas edits keep hand comments (`tests/comment-preserve`), group-level responsive shift survives a code round trip (`tests/group-shift-roundtrip`), bare top-level rules are reported on the status line. No folding (deferred). Details: `docs/PHASE1-CODE-STUDIO.md` | Medium | Design study for comment-preserving regeneration |
| Import/export (HTML, CSS, JSON, zips, PNG, JPG, SVG) | PARTIAL | PNG/JPG/SVG now live (`tests/image-export`, 17; `docs/PHASE1-IMAGE-EXPORT.md`): desktop layout only, no web-font embedding, remote images can drop out, SVG is foreignObject based. PDF not done | Medium | PDF decision |

### Phase 1 audit findings (Dec 2, 2026, branch `step3-wip`; read-only code review, no new tests, no code changes)
- Canvas (select/move/resize/rotate/zoom/pan/guides): all present in code. Unified pointer events (mouse + touch share one path), pinch zoom, pan via hand tool / space / middle-click, marquee select, smart guides and snapping, Esc cancels a gesture, window blur ends one. Still zero automated interaction tests and no real-phone touch check. Confirmed limit: frames that contain layers cannot be rotated (blocked with a toast, not a silent failure).
- Multi-select/align/distribute: marquee + shift/ctrl click, 6 align modes, distribute h/v with a three-layer minimum (toast otherwise). No automated tests.
- Layers: rename, reorder, lock, hide, groups all present. Group rotation limit is the one above.
- Inspector: shadow has no spread and no inset (confirmed in `A.parseShadows`: skipped by design).
- Assets: IndexedDB store, delete of a used asset hides it instead (unused goes to an undo trash), upload dedupe, folders/tags/favorites, thumbnail queue. No automated tests.
- Undo/redo: DONE and tested (`tests/undo-viewport`). Note: history is capped at 120 snapshots, then the oldest are dropped.
- Save/load/autosave/recovery/multi-tab: the strongest area. Verified in code: project meta + content written in ONE transaction (both land or neither); optimistic concurrency with the revision checked inside the write transaction, so a second tab can never silently overwrite; conflict state blocks saving and explains options; autosave is debounced (600 ms) and chained; a failed save sets an error state, writes a localStorage recovery slot and retries every 8 s; revisions every 10 min (max 40); quota warning at 80%. Gaps: the recovery slot is localStorage (~5 MB), so a very large project's recovery write can fail silently (it is caught, only the toast covers it); crash-mid-write and two-real-tabs conflict are untested.
- Code Studio: two-way sync parses code back in a sandboxed iframe; unsupported rules (@media of unknown width, unknown selectors) are collected and shown in the status line ("Kept in code, not synced to canvas"). Still true: canvas edits regenerate code and drop comments/hand-written code (needs a design study, not a patch); `%` radius imports as 0 and px line-height as a ratio, both silently.
- Import/export: HTML/CSS/JSON/zips present with the Nov 29 sanitisers plus Step 2 validation; @media import matches the project's own breakpoints (`bps()`), so Step 3 custom breakpoints import correctly. PNG/JPG/SVG/PDF export still missing.
- Cross-cutting: no Firefox/Safari run, no real phone, no performance measurement for any of the above.

## Phase 2: Responsive system
| Step | Status | Notes |
|---|---|---|
| Step 1: viewport presets, export size rule | DONE (live in `7cc1605`) | `tests/viewport-export-size`, `tests/export-*` |
| Step 2: more per-viewport properties | DONE (live Dec 2, approved by the owner on his phone) | 14 properties: text color, background, border color/width/style, radius, rotation, line height, text align, image fit, crop X/Y, first shadow, extra shadows. Tests: `tests/responsive-properties`. Orange outline marks controls with an override at the active size. |
| Step 2b: multiple box shadows | DONE (live Dec 2, same approval) | Up to 7 shadows (first one is the old field). No spread, no inset, no reorder, single element only. `tests/multi-shadow` |
| Step 2c: undo/viewport fix | DONE (live Dec 2, same approval) | Undo no longer restores an old snapshot's viewport. |
| Step 3: editable breakpoints | DONE (live Dec 2, 2026) | Tablet/mobile max-widths editable per project, safe limits (200..4000, tablet above mobile), reset to defaults, saved in the project, undoable, overrides survive. `tests/editable-breakpoints` (44). Design notes: `docs/STEP3-BREAKPOINTS.md` |
| Step 4: responsive groups | DONE (live Dec 2, 2026) | Group shift (dx/dy) and hide per breakpoint; nested groups accumulate; mobile inherits tablet; overrides never bake shifts into leaf data. `tests/responsive-groups` (43). Design: `docs/STEP4-RESPONSIVE-GROUPS.md`. Drag-coalescing into a group shift is a follow-up |
| Step 5: preview vs canvas parity | DONE live | 26-check suite: rotation, group shifts, hides, custom widths; preview matches canvas |
| Step 6: import/export of unsupported CSS | DONE live | `%` radius imports as px of the min side (50%+ = pill), px line-height as a ratio of the effective font size, `normal` as 1.2; every conversion is named on the status line. Colors still import as hex (lossless). `tests/import-css-units` (17). Design: `docs/STEP6-IMPORT-CSS-UNITS.md` |
| Step 7: large-project and compatibility tests | TIMING DONE live | 600-element project measured on a real clock: render 67ms, commit 25ms, export 13ms, breakpoint switch up to 246ms, import 241ms - all well under limits. `tests/large-project` (16). Firefox/Safari and real-phone checks remain open |

## Phase 3: Design tools
Gradients (DONE, `tests/gradients`, 20; `docs/PHASE1-GRADIENT.md`), image filters (DONE, `tests/image-filters`, 18; `docs/PHASE1-IMAGE-FILTERS.md`), text spans/rich text (NOT STARTED), font upload (DONE and live, `tests/font-upload`, 35; `docs/PHASE1-FONT-UPLOAD.md`), icon library (DONE, `tests/icon-library`, 11; `docs/PHASE1-ICON-LIBRARY.md`), flex/grid layout and margins (design study DONE: `docs/DESIGN-FLEX-GRID.md`, build NOT STARTED), shadow spread/inset (DONE, `tests/shadow-spread`, 22; `docs/PHASE1-SHADOW-SPREAD.md`), shadow reorder (DONE, `tests/shadow-reorder`, 10). Text, shapes, buttons, frames, images, border, radius, opacity, rotation, single-element shadow: DONE as controls; need broader tests.

## Phase 4: Layers and assets
Core DONE. Missing: asset folders, missing-asset recovery tests, safe delete of a used asset (partially handled with an undo trash).

## Phase 5: Projects and storage
New/open/save/duplicate/delete, autosave: DONE (`tests/save-load`, 25). Crash recovery: DONE and tested end to end (`tests/crash-recovery`, 22: dead-session draft offered, Recover, Discard, live tab's draft not offered, corrupt/identical/orphan slots, hostile draft). Version history: DONE and tested (`tests/version-history`, 18: checkpoints, de-duplication, restore with safety checkpoint and Undo, cancel, refusal of damaged/foreign/missing revisions, hostile labels, bulk-delete safety checkpoint, 40-revision cap keeps manual ones). Cloud storage: out of scope (see Future).

## Phase 6: Code Studio
Highlighting, line numbers, find/replace, format: DONE as features, NEEDS TESTING. Code folding: DEFERRED (owner decision, safety). Preserving comments on canvas edit: DONE and live (`tests/comment-preserve`, 20).

## Phase 7: Import/export
HTML, CSS, JSON, assets zip, site bundle: DONE. HTML snippet for WordPress / page builders: DONE (`tests/wp-snippet`, 20; Export menu entry copies one scoped block). PNG, JPG, SVG: DONE (no library). PDF: dropped by the owner (Dec 2).

## Security (Phase 10 detail)
Checked against the 20-item checklist on Dec 2, 2026. Full table and open items: `docs/SECURITY-CHECKLIST.md`.
- DONE and verified: no secrets in files or git history, no `.env` or `.git` exposed live, HTTP redirects to HTTPS with HSTS, no cookies set by the app, upload and HTML/SVG sanitisers exist, previews are sandboxed, meta CSP `object-src 'none'; base-uri 'none'` added and tested.
- Not possible on GitHub Pages: response headers (X-Frame-Options, nosniff, Referrer-Policy, a real CSP). Needs a proxy or another host.
- Not checked: 2FA on NEL's accounts, "Enforce HTTPS" setting, unused JS code, legal cookie consent for AdSense.
- Risk to fix later: the push token has scope `repo` for all repos (narrow it, delete at project end).
- Hostile-input test DONE: `tests/hostile-import` (29 checks): 150 seeded corruptions of generated code, 13 hostile project JSON shapes (NaN/huge numbers, __proto__ keys, 400-deep nesting, 3000 elements, script/handler/javascript: payloads). No hang, no script run, no prototype pollution, editor usable afterwards. Known by design: a Custom HTML block exports exactly the HTML it holds, so a project from someone else with a script in such a block exports that script (the canvas and previews are sandboxed and do not run it). Static analysis of the code is NOT STARTED.

## Phase 8 to 13 (summary)
UX polish and accessibility review; device/browser matrix (Chrome desktop and headless only so far, Firefox/Safari/Android not run); security review (XSS sanitiser and URL checks exist from the Nov 29 audit; CSS colour checks extended in Step 2); performance measurement (not measured); final test matrix; release notes and rollback docs.

## Future product ideas (separate from finishing the editor, not started, need their own study)
Accounts, cloud storage, sync, templates and marketplace, selling designs, subscriptions and billing, ads outside the canvas, affiliate, tutorials. Each needs a backend and a security/privacy design. None is started.

## Known risks
- Unpushed work was lost once. Keep work on a pushed branch.
- Step 2 is untested on a real phone and in Firefox/Safari.
- Large pages (600+ elements) may feel slow; not measured here.

## Decisions for the owner
1. Step 2 approved on his phone (Dec 2). 2. Step 3 approved for deploy (Dec 2). 3. Approve any library for PNG/PDF export. 4. Next steps now follow his standing rule: tested and sure goes live, unsure stays on a side branch.
