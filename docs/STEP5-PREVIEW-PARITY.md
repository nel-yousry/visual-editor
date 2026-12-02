# Step 5: preview vs canvas parity

Goal: prove the exported standalone document (what Preview and the Complete HTML export render) matches what the canvas shows at every breakpoint, including rotation and custom viewport widths.

## Approach

No editor code changed. A new test suite, `tests/preview-parity`, renders the real exported document (from `A.standaloneHTML()`) inside nested sandboxed iframes at real widths and compares computed styles against the canvas-effective values at the matching breakpoint.

## What is checked

- Base layout at 1280px: position, size, fill, no rotation, unshifted group child, 1280px artboard.
- Tablet at 768px: moved x, overridden fill, 45-degree rotation rendered as a CSS matrix, font-size override, group dx/dy shift, 768px artboard.
- Mobile at 390px: mobile position/size, inherited tablet fill and rotation via the cascade, hidden element (display:none), inherited group shift, 390px artboard.
- Custom widths decided by the media queries, not the editor: 1025px base, 1024px tablet, 500px mobile, 641px tablet again, 640px mobile.
- The exact preview-button widths (820px and 390px) land in the right media block.

26 checks. Result: 26/26 at 1300px and 412px window sizes. Preview and canvas match; no parity bug was found.
