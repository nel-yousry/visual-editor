# Design study: flex / grid layout and margins (no code yet)

## Where the editor is today
- Every element is `position:absolute` with left/top/width/height in px (A.cssProps). Frames and containers (n.kids) only group and clip; they do not lay out children. Coordinates of every node are stored in artboard space.
- Export, the WordPress snippet, Code Studio parse, responsive overrides (rs), and comment-preserving regeneration all assume that model.

## What users need (programmers and WordPress users)
Exports that behave like real pages: rows and columns that wrap, equal-width cards, spacing by gap instead of pixel coordinates, margins, and content that can grow.

## Proposal: opt-in auto-layout on frames
New optional frame fields (absent = today's behaviour, old projects and exports byte-identical):
- `lay`: `{m:'flex'|'grid', dir:'row'|'column', gap:px, ai:'start'|'center'|'end'|'stretch', jc:'start'|'center'|'end'|'between', wrap:bool, cols:n}`
- Children of a layout frame lose absolute left/top in export and use the frame's flex/grid rules. Optional per-child `mg` (margin px, 4 sides) and `fx` (flex-grow).
- Canvas: the editor must place children itself (compute positions from the same rules) so what you see equals what exports. Dragging a child inside a layout frame reorders it instead of moving it freely.

## Why this is the hardest roadmap item
1. Two sources of truth (computed canvas positions vs real CSS) must agree. Fix: render the canvas with the same CSS (a real flex/grid container in the canvas DOM) and read positions back from the DOM, instead of computing them in JS.
2. Responsive overrides (x/y/w/h per viewport) conflict with layout-driven positions. Layout frames would take `dir`/`wrap`/`cols` overrides per viewport and ignore x/y overrides for their children.
3. Code Studio import must recognise display:flex/grid on a frame and the children's lack of absolute positioning, or else it flattens the layout on Apply.
4. Selection handles, snapping, group-shift, and undo of a reorder all assume free coordinates.

## Suggested stages (each shippable behind the new field)
1. Margins only: optional `mg` on any node, exported as CSS margin in layout frames only. (Useless alone.)
2. Frame `lay` flex row/column with gap and alignment, canvas rendered as a real flex container, export as flex, import round trip. Tests: parity between canvas DOM geometry and the exported page at 3 widths.
3. Wrap and grid columns. Per-viewport `dir`/`cols`.
4. Reorder by drag; drop indicators.

## Risks to saved projects
Low if the field is optional and normalizeState drops invalid `lay`. The risk is in Code Studio Apply flattening a layout frame to absolute boxes: stage 2 must not ship until round trip tests cover it.

## Recommendation
Do it after rich text spans, as stage 2 first on a side branch. Estimated effort: larger than all features shipped on Dec 3 together.

## Stage 2 status (shipped)
Frames and containers take an optional `lay` = {m:'flex', dir, gap, ai, jc}. Canvas and export use the same flex CSS; children lose left/top; the canvas reads the browser's real positions back into x/y. Responsive x/y overrides are ignored for layout children. Code Studio import recognises a flex frame whose children are not absolute. Limits: dragging a child inside a layout frame snaps back (reorder by drag is stage 4); no wrap, no grid, no margins yet (stage 3).
