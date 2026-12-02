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

## Harness note
An early version of this harness had a 60-second stall watchdog. It was removed: Chrome's virtual time fires that timer almost immediately while real async work (image decode, IndexedDB) is still pending, so the watchdog fired mid-run and reported a false stall. The shared runner already prints "NO RESULT (harness did not finish)" on a real hang, which is the correct signal. Nine consecutive clean runs (six at 1300px, three at 412px) after the removal.

## Not covered
Replace and crop UI flows, folders, tags, favourites and the thumbnail queue.
