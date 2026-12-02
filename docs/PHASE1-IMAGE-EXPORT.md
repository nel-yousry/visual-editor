# Image export: PNG, JPG and SVG (no new library)

Export menu gains three entries: PNG image (2x), JPG image (2x) and SVG image.

## How it works
`A.exportSVGText(scale)` wraps the self-contained document (assets embedded, stylesheet included, responsive media blocks included) in an SVG `<foreignObject>`. `A.rasterBlob(type, scale)` loads that SVG as an image, draws it on a canvas at the artboard size times the scale, and calls `toBlob`. JPG gets a white background, since JPG has no transparency. A `</style>` inside the CSS is escaped so the export cannot break out of its own style tag. Empty canvases are blocked with a toast, and a render failure shows an error toast and downloads nothing.

## Tests: `tests/image-export` (17 checks)
SVG root, artboard size, foreignObject, element markup, stylesheet, scale doubling width and height while keeping the viewBox, responsive media block carried when an override exists, style-tag escaping. PNG: type, signature, real size, artboard dimensions, and a pixel probe proving the red rectangle is in the bitmap and the background is white. JPG: type and signature. 2x export gives 800x600 from a 400x300 artboard.

## Menu test: `tests/export-menu` (9 checks)
Clicks the real Export button, reads the real menu, checks the PNG/JPG/SVG entries and the older entries are listed with icons, clicks each image entry and captures what the download helper receives (name, MIME type, a Blob of plausible size), checks the menu closes, and that an empty canvas downloads nothing. The actual browser file save is stubbed (a headless run cannot show a save dialog).

## Known limits (stated, not hidden)
- The raster is the DESKTOP layout. Breakpoint views are not exported as separate images.
- Web fonts are not embedded (confirmed by the code: nothing fetches or inlines font files). Text therefore uses whatever font the browser resolves. NOT TESTED: how a missing font looks in the raster.
- Remote images (a URL, not an uploaded asset) are not embedded by `embedAssets`. Browsers normally refuse to load external resources inside an SVG drawn to a canvas, so they are expected to drop out. NOT TESTED here. Uploaded assets are embedded; the pixel probe covers shapes, not images.
- The SVG file is a foreignObject SVG: it displays correctly in browsers, but editors such as Illustrator or Inkscape may not render it. It is not a vector re-drawing of the shapes.
- Only Chrome was available to test. The pixel probe was verified there; Firefox and Safari are untested.
- PDF is not done. See the roadmap.
