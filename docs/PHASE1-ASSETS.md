# Phase 1 gap closed: assets

`tests/assets` (24 checks) pushes real File objects through `A.importFiles` and reads IndexedDB directly.

## Verified
- A valid PNG imports with size, type and a data source, gets a safe export filename and is stored in IndexedDB.
- An identical image under another name is deduplicated by content hash, not added twice.
- A different image with a taken name gets a unique name and a unique export filename.
- Wrong type, empty file and corrupt image are rejected; a file over the 10 MB cap is rejected.
- SVG is sanitised: script tags and event handler attributes are stripped, the drawing stays.
- Insert creates an image element that points at the asset; usage counts follow placements.
- Deleting a USED asset hides it and keeps it (still in IndexedDB); deleting an UNUSED asset removes it, parks it in the undo trash and removes it from IndexedDB.
- Re-importing a hidden asset un-hides and reuses it; garbage collection keeps a hidden asset that is still used.

## Known harness flake
The SVG import step stalled once in about five headless runs at the 412px window (image decode of the SVG never returned); the next three runs were clean. The harness has a watchdog that reports "stalled" instead of hanging, so it cannot pass by accident. A re-run is the check. The cause was not investigated further.

## Not covered
Replace and crop UI flows, folders, tags, favourites and the thumbnail queue.
