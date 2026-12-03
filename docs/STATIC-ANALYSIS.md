# Static scan of script.js (Dec 3, 2026)

Method: count and read every innerHTML / insertAdjacentHTML use; list each `${...}` that is not wrapped in A.esc, A.escAttr, ic() or a number; count empty catch blocks; then probe the real editor with hostile data.
- innerHTML uses: 83. eval / new Function: 0.
- Unwrapped template values (39 listed): almost all are numbers, booleans or fixed strings from the code. The exceptions were asset fields (w, h, type, bytes) in the asset panel.
- FINDING (fixed): a project JSON imported with hostile asset fields (HTML in w, h, type, name) ran script in the editor page. Cause: importProjectData and the IndexedDB loader trusted asset records. Fix: A.cleanAsset (whitelist of fields, types, id pattern, safe URLs) applied on import and on load. Tests: tests/hostile-assets (6).
- Empty catch blocks: 49. Most wrap localStorage / IndexedDB calls where failure is expected (storage blocked). Not changed. No catch was found that hides a data-loss path; this was a skim, not a proof.
- Not covered: third-party code (none is loaded), service workers (none), CSP (GitHub Pages cannot set headers; a meta CSP was not tried).
