# Group responsive shift through a code round trip (BRANCH ONLY: needs the owner's OK before it goes live)

Status: implemented and tested on branch `phase1-grpshift-wip`. NOT merged to main, NOT live, because it adds one attribute to the exported HTML.

## Problem (was pinned by `tests/code-studio`)
A group's tablet/mobile shift (dx, dy, hide) was exported only as per-leaf CSS with the shift already added. After a code round trip the group lost its override and every child carried a baked-in x/y override, so moving the group at that breakpoint no longer moved the children together. The layout stayed identical; only the group-level edit was lost.

## What changed
- Export: each leaf under a shifted group gets `data-grs="gid~tablet.dx=30;tablet.dy=10;mobile.hid=1|gid2~..."`, one entry per ancestor group that has an override. Unshifted projects export exactly as before (no attribute).
- Import: the entries restore each group's `rs` (validated: only tablet/mobile, dx/dy finite numbers, hid 0/1; anything else is ignored). The group's accumulated shift at that breakpoint (using the engine's own `groupAcc`, so nested groups add up the same way) is then subtracted from the child's imported x/y; a remainder equal to what the child inherits is dropped, and a child hide that the group already provides is dropped.
- Old files without `data-grs` import exactly as before.

## Tests: `tests/group-shift-roundtrip` (22 checks)
Simple shift; nested groups accumulating; a child's own override on top of a group shift; mobile next to tablet overrides; a group hidden at mobile; old HTML without the attribute; hostile or broken attribute values (no throw, no override, no unknown keys); and a real Apply through Code Studio. Each case also checks rendering parity: the CSS and HTML re-exported from the re-imported model equal the original export. Run against the unmodified main script, 13 of these 22 fail (9 pass), so the suite does detect the old behaviour. `tests/code-studio` has one check changed from "pinned limit" to "fixed".

Full regression on the branch: 18 suites green at 1300px and 412px.

## Known limits
- If a child is individually hidden at a breakpoint where its group is also hidden, the individual hide is dropped on import (the two cannot be told apart in CSS). Visible result is identical.
- Hand-edited CSS wins for leaf values; `data-grs` is only used to separate the group part. If hand edits and `data-grs` disagree, children can end up with a small override that reflects the disagreement.
- Only Chrome tested.

## Decision needed from the owner
This adds `data-grs` to exported HTML. Files exported by the new version carry it; older versions of the editor ignore it harmlessly. Merge to main only after the owner agrees.
