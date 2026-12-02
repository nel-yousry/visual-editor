# Phase 7 Step 4: Responsive Groups - design first, then implementation

Status: live on main since Dec 2, 2026. Built on branch `step4-wip`, 43 new tests plus full regression green at 1300px and 412px before deploy.

## Problem
Groups are structural only: `{id, type:'group', name, visible, locked, children}` with no geometry; children carry absolute artboard coordinates. The responsive engine (`node.rs`) works on leaves only. Today, moving a whole group at tablet/mobile writes one override PER LEAF, and there is no way to hide a whole group at one size. NEL's roadmap row: "responsive groups - inheritance and nested groups need design first".

## Model (what a group override means)
A group node may carry `rs = {tablet:{dx, dy, hid}, mobile:{...}}` with the same desktop-first cascade as leaves (mobile inherits tablet unless it overrides):

- `dx`, `dy`: a shift applied to every descendant leaf. Unit: artboard pixels, relative to the inherited layout. Nested groups accumulate: a leaf inside two shifted groups moves by both shifts.
- `hid`: hides the whole subtree at that size. A leaf cannot un-hide under a hidden group (CSS cannot do that either).

Final position of a leaf at a size = its own effective value (its own override chain, base by default) + the sum of ancestor group shifts at that size. A leaf's own override positions it inside the group's shifted frame; the two never overwrite each other.

## What changes where
- `cleanRs`/`normalizeState`: group `rs` accepts only `dx`, `dy` (finite, clamped to ±20000) and `hid` (boolean). Anything else is dropped (untrusted project data).
- Projection (live editing): a leaf's projected values include accumulated ancestor shifts and hides. When the user moves a single leaf inside a shifted group, the stored leaf override excludes the group shift (so the shift is never baked into leaf data).
- The responsive strip shows for a selected group too: the existing Hide row (base/tablet/mobile) plus "Shift on this size" X/Y fields and reset chips for the group's own overrides.
- Export: per-leaf CSS as today; group shifts are baked into each leaf's emitted `left/top`, group hides become `display:none` on each descendant leaf. The @media diff logic is unchanged in shape; the responsive-artboard export sizing triggers on group overrides too.
- Import from code: group STRUCTURE round-trips via `data-groups`; group-level shifts/hides cannot be expressed in per-leaf CSS, so code-import produces equivalent per-leaf overrides (visually identical). JSON export/import keeps group overrides exactly.
- Undo/redo: snapshot-based, no new code paths.

## Deliberately out of v1
- Dragging a group at tablet/mobile still writes per-leaf overrides (today's behavior). Coalescing a uniform drag into one group shift is a follow-up; the data model already supports it.
- Group scaling or per-breakpoint reflow (absolute canvas; would distort).
- Group opacity per size (multiply semantics get ambiguous with leaf opacity).
- Frames/containers (`kids`) already have their own geometry and are leaves for this purpose; nothing changes for them.

## Risks and how they are covered
- Projection core is shared by every responsive feature: covered by running ALL existing suites plus a new `tests/responsive-groups` (accumulation, nesting, inheritance, hide, export values, settle without baking, strip UI, untrusted data).
- Old projects: no group `rs` keys exist; validation keeps it that way until the feature is used. Export of projects without group overrides is byte-identical to before.
