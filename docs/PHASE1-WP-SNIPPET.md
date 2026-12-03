# HTML snippet for WordPress and page builders

Export menu, "HTML snippet (WordPress / page builder)". Copies one block (a `<style>` and a wrapper `<div>`) to paste into a WordPress Custom HTML block or similar. If the clipboard is blocked the snippet is downloaded as `<name>-snippet.html` instead. The other exports are unchanged.

## What it does
- Every CSS selector is prefixed with the wrapper class `pnx-<project-name>`, so nothing leaks into the theme. The exporter's `body` and `html` rules are left out. The tablet and mobile media blocks and the button hover rules are kept and scoped.
- The wrapper has `all: initial` so theme font, colour and line height do not flow into the design, and `.el { padding: 0 }` so theme rules like `div { padding }` do not change elements. Per-element rules still win.
- The wrapper scrolls sideways (`overflow-x: auto`) when the page column is narrower than the artboard.
- `id="artboard"` is removed to avoid duplicate ids on a page. Google Fonts are kept as a `<link>`. Uploaded images are embedded as data URIs.
- The project name goes into an HTML comment, escaped.

## Verified (`tests/wp-snippet`)
Rendered in a deliberately hostile host page (body margin and background, `p`, `*`, `div` and `article` rules), at 1300px and 900px wide: all 5 sample elements match the standalone export in geometry and 20 computed style properties, the artboard has the same size, the tablet override applies, and the host page's own paragraphs and body are unchanged. The first version failed this (theme font, colour and padding leaked in); the wrapper reset fixed it.

## Limits
- Media queries follow the browser window, not the page column. A narrow column on a wide screen shows the desktop layout, scrolled sideways.
- Chrome only. Not tried inside a real WordPress install. A theme with `!important` rules on `div` or `p` can still win.
- WordPress may strip `<style>` for users without the unfiltered-HTML capability (for example on multisite). Then use a block or theme that allows custom code.
