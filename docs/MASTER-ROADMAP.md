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
| Canvas: select, move, resize, rotate, zoom, pan, guides | NEEDS TESTING | Only checked by hand by the owner. No automated interaction tests. | Touch gestures untested on a real phone | Scripted pointer tests plus real phone check |
| Multi-select, align, distribute | NEEDS TESTING | Same as above | Low | Scripted tests |
| Layers: rename, reorder, lock, hide, groups | NEEDS TESTING | Groups have no rotation (known limit) | Low | Scripted tests |
| Inspector (position, fill, border, radius, shadow, typography) | PARTIAL | Shadow has no spread or inset | Low | Per-field tests |
| Assets (IndexedDB upload, replace, crop) | NEEDS TESTING | Small buttons on mobile | Medium | Upload/replace/delete-used-asset tests |
| Undo/redo | DONE for design edits (tested, incl. viewport fix) | 600-element timing not re-measured | Medium | `tests/undo-viewport` |
| Save/load, autosave, recovery, multi-tab protection | NEEDS TESTING | Browser-only storage; crash-mid-write not tested | High | Kill-tab tests |
| Code Studio (HTML/CSS, live preview, two-way sync) | PARTIAL | Comments and custom code lost when canvas edits regenerate code; no folding (deferred) | High | Round-trip tests with hand-written CSS |
| Import/export (HTML, CSS, JSON, zips) | PARTIAL | No PNG/JPG/SVG/PDF export | Medium | `tests/export-*` cover sizes only |

## Phase 2: Responsive system
| Step | Status | Notes |
|---|---|---|
| Step 1: viewport presets, export size rule | DONE (live in `7cc1605`) | `tests/viewport-export-size`, `tests/export-*` |
| Step 2: more per-viewport properties | DONE locally, not approved by the owner visually | 14 properties: text color, background, border color/width/style, radius, rotation, line height, text align, image fit, crop X/Y, first shadow, extra shadows. Tests: `tests/responsive-properties`. Orange outline marks controls with an override at the active size. |
| Step 2b: multiple box shadows | DONE locally, same caveat | Up to 7 shadows (first one is the old field). No spread, no inset, no reorder, single element only. `tests/multi-shadow` |
| Step 2c: undo/viewport fix | DONE locally, same caveat | Undo no longer restores an old snapshot's viewport. |
| Step 3: editable breakpoints | DONE on branch `step3-wip`, not on main; waits for Step 2 approval then its own approval | Tablet/mobile max-widths editable per project, safe limits (200..4000, tablet above mobile), reset to defaults, saved in the project, undoable, overrides survive. `tests/editable-breakpoints` (44). Design notes: `docs/STEP3-BREAKPOINTS.md` |
| Step 4: responsive groups | NOT STARTED | Inheritance and nested groups need design first |
| Step 5: preview vs canvas parity | NOT STARTED | Rotation and custom viewport checks |
| Step 6: import/export of unsupported CSS | PARTIAL | Colors become hex on import; `%` radius and px line-height are ignored on import without a warning |
| Step 7: large-project and compatibility tests | NOT STARTED | Needs a real timing run (not measured in this work) |

## Phase 3: Design tools
Gradients (NOT STARTED), image filters (NOT STARTED), text spans/rich text (NOT STARTED), font upload (NOT STARTED), icon library (NOT STARTED), flex/grid layout and margins (NOT STARTED, needs a design study), shadow spread/inset/reorder (NOT STARTED). Text, shapes, buttons, frames, images, border, radius, opacity, rotation, single-element shadow: DONE as controls; need broader tests.

## Phase 4: Layers and assets
Core DONE. Missing: asset folders, missing-asset recovery tests, safe delete of a used asset (partially handled with an undo trash).

## Phase 5: Projects and storage
New/open/save/duplicate/delete, autosave, recovery: PARTIAL (exists, needs crash tests). Version history: NOT STARTED. Cloud storage: out of scope (see Future).

## Phase 6: Code Studio
Highlighting, line numbers, find/replace, format: DONE as features, NEEDS TESTING. Code folding: DEFERRED (owner decision, safety). Preserving comments and custom code on canvas edit: NOT STARTED, needs a design study before touching the sync architecture.

## Phase 7: Import/export
HTML, CSS, JSON, assets zip, site bundle: DONE. PNG, JPG, SVG, PDF: NOT STARTED (needs a rendering approach, likely a library; owner approval needed before adding one).

## Security (Phase 10 detail)
Checked against the 20-item checklist on Dec 2, 2026. Full table and open items: `docs/SECURITY-CHECKLIST.md`.
- DONE and verified: no secrets in files or git history, no `.env` or `.git` exposed live, HTTP redirects to HTTPS with HSTS, no cookies set by the app, upload and HTML/SVG sanitisers exist, previews are sandboxed, meta CSP `object-src 'none'; base-uri 'none'` added and tested.
- Not possible on GitHub Pages: response headers (X-Frame-Options, nosniff, Referrer-Policy, a real CSP). Needs a proxy or another host.
- Not checked: 2FA on NEL's accounts, "Enforce HTTPS" setting, unused JS code, legal cookie consent for AdSense.
- Risk to fix later: the push token has scope `repo` for all repos (narrow it, delete at project end).
- Static analysis and a deeper hostile-input test (fuzzing imports) are NOT STARTED.

## Phase 8 to 13 (summary)
UX polish and accessibility review; device/browser matrix (Chrome desktop and headless only so far, Firefox/Safari/Android not run); security review (XSS sanitiser and URL checks exist from the Nov 29 audit; CSS colour checks extended in Step 2); performance measurement (not measured); final test matrix; release notes and rollback docs.

## Future product ideas (separate from finishing the editor, not started, need their own study)
Accounts, cloud storage, sync, templates and marketplace, selling designs, subscriptions and billing, ads outside the canvas, affiliate, tutorials. Each needs a backend and a security/privacy design. None is started.

## Known risks
- Unpushed work was lost once. Keep work on a pushed branch.
- Step 2 is untested on a real phone and in Firefox/Safari.
- Large pages (600+ elements) may feel slow; not measured here.

## Decisions for the owner
1. Approve Step 2 after trying it (visual approval). 2. Approve Step 3 only after that. 3. Approve any library for PNG/PDF export. 4. Decide when to deploy.
