# Phase 1 gap closed: save/load, autosave, recovery, multi-tab conflict

The storage layer was verified by code review before; now it has real tests against the real IndexedDB + localStorage layer.

## Suite: tests/save-load (25 checks)

- Create, first save, status transitions, revision bumps by one per save.
- Raw record read straight from IndexedDB: both elements present, revision matches the tab, schema/app tags present.
- dirty() marks unsaved; the debounced autosave fires and saves (rev +1).
- Recovery slot lifecycle: writeRecovery writes the slot for this session, readRecovery finds it, the slot carries the unsaved state, clearRecovery removes it.
- Failed save (simulated quota error): save returns false, status is "error", the user-facing message names storage full, the emergency recovery slot is written, the previously stored data is NOT corrupted, and the next save recovers cleanly.
- Two real tabs (a second full copy of the app in another iframe, same origin, shared storage): tab B opens the same project and saves; tab A's save is then REFUSED with the conflict state, the stored data remains tab B's version (tab B's element in, tab A's unsaved element out), and the stored revision does not regress.

## What this closes

The audit's "save/load/autosave/recovery/multi-tab: verified in code, untested" now has executable proof, including the optimistic-concurrency conflict path. Still open (documented): a real OS-level crash mid-write cannot be simulated in a harness; the failed-save path above is the closest executable equivalent.
