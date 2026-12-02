# Pinaxel: visual HTML editor

A browser-based visual design studio. Draw, arrange and style elements on a canvas, edit the generated HTML and CSS in a code view, and export clean standalone HTML. Pure HTML, CSS and vanilla JavaScript. No backend, no build step, no dependencies.

## Run it

- Open `index.html` in a browser (works from `file://`), or
- Host the folder on GitHub Pages / any static host.

## What it does

- **Canvas:** artboard, pan (Space, Hand tool or middle mouse), wheel/pinch zoom toward the pointer (10% to 400%), Fit artboard, Fit to screen, Zoom to selection, grid, snap-to-grid, smart guides (snap to artboard edges and centre and to other elements' edges and centres, with spacing readouts), marquee (Alt = fully inside) and Shift/Ctrl/Cmd multi-select, move, 8-handle resize, rotate (single or multi-selection around a shared centre, Shift = 15 degree steps), align, distribute, z-order. Hold Alt while dragging to turn snapping off. Esc cancels a drag, resize or rotate.
- **Elements:** text, heading, paragraph, image, rectangle, circle, line, shape (triangle, star, hexagon and more), button, frame, container, custom HTML. Double-click text to edit it on the canvas.
- **Layers:** rename, select, drag to reorder or into groups, show/hide, lock, duplicate, delete, group and nested groups. Selection is synced with the canvas.
- **Inspector:** position, size, rotation, aspect lock, fill, opacity, border, radius, shadow (up to 7 stacked), blur, full typography. Changes apply live in both directions. At Tablet or Mobile size, edits to these properties are saved for that size only; controls with an override get an orange outline.
- **Assets:** upload PNG, JPG, SVG, WebP (IndexedDB), add by URL, drag onto the canvas, replace images, crop with fit and position, remove unused assets.
- **Code mode:** HTML, CSS and Live Preview tabs with syntax highlighting, format, copy, download. Edits sync back to the canvas automatically (and via Apply).
- **Export:** self-contained HTML, CSS, project JSON (import it back), assets zip, site bundle zip.
- **Persistence:** autosave to localStorage, restores after refresh. Undo/redo history, reset workspace, light/dark theme, fullscreen.

## Shortcuts

`V` select, `H` hand, `T` text, `I` image, `S` shape, `R` rectangle, `O` circle, `L` line, `B` button, `F` frame, `Space` pan, `Ctrl/Cmd+C/V/D` copy paste duplicate, `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Shift+Z` redo, `Ctrl/Cmd+A` select all, `Del` delete, arrows nudge (Shift = 10px), `Ctrl/Cmd+G` group, `Ctrl/Cmd+Shift+G` ungroup, `Ctrl/Cmd+]` / `[` order, `Shift+1/2/3` fit artboard / zoom to selection / fit to screen, `Esc` cancel a drag, `Ctrl/Cmd+S` save, `Ctrl/Cmd+P` preview, `?` all shortcuts.

## Known limitations

- Groups move, scale, align and reorder as a unit, but have no rotation of their own (rotate the members).
- Containers and frames are styled boxes. They do not auto-layout or clip children.
- The shape tool uses CSS `clip-path`, so borders are not drawn on clipped shapes.
- Custom HTML blocks are rendered but scripts inside them do not run on the canvas.
- Code mode understands the HTML/CSS that the editor generates (absolutely positioned elements inside `.artboard`). Other markup is imported as custom HTML blocks.
- Hosted images by URL are used as is. They cannot be bundled into the assets zip because of browser cross-origin rules.

## Files

`index.html`, `styles.css`, `script.js` (the app), `README.md`.
