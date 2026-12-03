# Font upload

Inspector, Typography: "Upload font..." (WOFF2, WOFF, TTF, OTF). The font is stored in the project as `state.fonts = [{family, ext, src}]` (src is a data URI), so old projects simply have no `fonts` key and load unchanged. A project with fonts opened in an older build ignores the key.

## Behaviour
- Limits: 1 MB per font, 4 MB and 12 fonts per project. The file extension and the file's first bytes must agree (so text renamed to .ttf is refused). The family name comes from the file name, made unique.
- The font appears in the Font family dropdown as "<name> (uploaded)". The text's `ff` stays an ordinary CSS font stack (`"Name", sans-serif`), so nothing else changed in the data model.
- Export: the CSS gets an `@font-face` rule per font pointing at `fonts/<name>.<ext>`. The site bundle zip includes `fonts/`. Complete HTML, the WordPress snippet, Code Studio preview and SVG/PNG/JPG export embed the font as a data URI, so they are self-contained. The plain CSS file references `fonts/...` and stays small.
- Code Studio: the `@font-face` rule is shown; importing exported code does not call it unsupported; applying hand-edited code keeps the project's fonts.
- Undo and Redo include font add/remove. Fonts are validated whenever a project is loaded, so a hostile project file cannot inject CSS or script through the font fields.
- `A.removeFont(family)` exists; there is no remove button yet.

## Limits
- No remove button in the UI yet. A font stays in the project (and its exports) until removed through code.
- Fonts are part of the project record, so each saved revision carries a copy, and the crash-recovery slot (browser localStorage, about 5 MB) may not fit a project with very large fonts; normal WOFF2 files of 20 to 100 KB are fine.
- Only one weight per upload: the font is used for any weight the text asks for (the browser may fake bold).
- Chrome only.

## Remove button (added Dec 3)
Inspector > Type shows "Remove this font" when the selected text layer uses an uploaded font. A dialog says how many text layers use it (they fall back to a default sans-serif) and that it can be undone. Removing drops the font from the project and from exports; undo brings it back. Tests: tests/font-upload (42).
