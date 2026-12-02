# Phase 1 gap closed: canvas interaction tests

`tests/canvas-interaction` (22 checks) sends synthetic PointerEvents to the real `#viewport`, the same path mouse and touch use. Guides and snap are switched off so the expected numbers are exact.

## Verified
- Click selects; click on empty space clears; shift+click adds to the selection.
- Drag moves by the pointer delta; one undo reverts the whole drag; redo restores it.
- Holding shift during a drag locks it to the dominant axis.
- East resize handle widens by the drag delta, height unchanged.
- Rotate handle turns an element about 90 degrees when swung a quarter turn.
- A locked element refuses to move.
- Marquee selects what it touches and nothing else.
- Multi-select drag moves every selected element by the same delta.
- Align left; distribute horizontally gives equal gaps.
- Rect tool draws a new element with the dragged size.
- Hand tool pans the view and does not move elements.
- At 200% zoom a drag moves by delta divided by zoom.

## Not covered
Synthetic pointer events are not a real-phone touch test (pinch zoom and multi-touch are untested). Real-phone checking stays with the owner after desktop work is finished. Corner and edge handles other than east, nested-group moves and snapping/guides are not tested here.
