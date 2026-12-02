# Design note (not implemented): keep a group's responsive shift through a code round trip

## Problem (pinned by `tests/code-studio`)
A group's tablet/mobile shift (dx, dy, hid) is exported only as the resulting per-leaf CSS (`left`/`top` already shifted). The only group information in the HTML is `data-groups="id:name|..."`. On import, the children come back with per-child overrides (x 530, x 600) and the group's own override is gone. Layout is identical; the group-level edit is lost, so later moving the group at that breakpoint no longer moves the children together.

## Proposed approach
1. Export: add one extra attribute on each leaf, `data-grs`, listing each ancestor group's overrides, for example `gid:tablet=dx30,dy0;mobile=hid1`. Old files without it import exactly as today.
2. Import: when `data-grs` is present, rebuild each group's `rs`, then subtract the accumulated group shift from each leaf's imported x/y at that breakpoint. If the remainder equals the leaf's inherited value, drop the override.
3. Tests: round trip with nested groups (shifts accumulate), a leaf with its own override on top of a group shift, a hidden group, mobile inheriting tablet, and old HTML without `data-grs`.

## Risks to settle before building
- Nested accumulation must match `gAcc` exactly, or leaves drift by the wrong amount.
- Hand-edited CSS can disagree with `data-grs`; the CSS must win for leaf values, so the subtraction needs a clear rule for conflicts.
- It changes the export format (an extra attribute), so it needs the owner's OK.

Not started in code. Nothing here is deployed.
