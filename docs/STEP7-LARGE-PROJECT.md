# Step 7: large-project timing

Goal: the roadmap carried "600+ elements may feel slow; not measured". Now it is measured, every run, against thresholds.

## Suite

`tests/large-project` builds a 600-element project (300 flat rects, 200 rects in 20 groups, 100 texts; 150 elements carry tablet/mobile overrides) and times the operations a user feels. It runs on a REAL clock: the shared harness runner uses Chrome virtual time, which freezes `performance.now()`, so this suite has its own runner (`tests/large-project/run.sh`) that holds the page load event until the harness signals completion.

Measured on this machine (desktop window / 412px window):

| Operation | Time | Limit |
|---|---|---|
| Full render of 600 elements | 67ms | 3000ms |
| Undo snapshot (commit) | 25ms | 1000ms |
| State serialize (JSON snapshot) | 1ms | 1000ms |
| Snapshot size | ~0.6 MB | 8 MB |
| Undo / redo | 0ms (render measured separately) | 1500ms |
| Export HTML+CSS | 13ms | 2000ms |
| Standalone HTML | 10ms | 3000ms |
| Breakpoint switch desktop/tablet/mobile/back | 39 / 173 / 246ms | 1500ms |
| Code import (parse the exported 600-element doc) | 241ms | 15000ms |

Verdict: a 600-element project is comfortably fast in every measured path. Thresholds are generous on purpose: the suite catches pathological regressions, not millisecond noise.

## Compatibility half of this step

Open. Only Chrome runs in this environment; Firefox and Safari checks remain untested (audit note stands). Real-phone check stays with the owner, after desktop work is finished.
