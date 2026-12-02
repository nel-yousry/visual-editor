# Phase 1 gap closed: layers

`tests/layers` (24 checks): rename, reorder, lock and hide with inheritance, group and ungroup, nested groups, and moving layers between parents.

## Verified
- Rename updates the tree and the layers panel row.
- Order modes: front, back, forward (`fwd`), backward (`bwd`) each move the element one or all the way, and undo restores the previous order.
- Group takes the selected layers out of the root into one group and becomes the selection; ungroup puts them back and selects them.
- Nested groups: grouping a group with another layer produces a group inside a group.
- Lock and hide inherit down: locking or hiding an outer group makes its deep children effectively locked or hidden, and unlocking or showing releases them. An individually hidden child stays hidden while the group is visible.
- Moving between parents: `inside` puts a layer into a group, `above` lifts it back out, and a group cannot be dropped into its own descendant.
- `outerGroup` resolves a deep child to the outermost group.

## Notes for future work
- The order API takes the short mode names `fwd` / `bwd`. Passing `forward` / `backward` is silently a no-op. The UI buttons pass the short names, so this is only a trap for anyone calling the API directly.
- The live canvas element carries no `data-name` attribute; `data-name` appears only in the exported document. Names are visible in the layers panel.

## Not covered
Drag-to-reorder in the layers panel, multi-select reorder across different parents, and layer search.
