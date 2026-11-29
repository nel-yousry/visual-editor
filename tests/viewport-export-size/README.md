# viewport-export-size tests (Phase 7, step 1)

Guards the rule: choosing a viewport in the editor (Desktop, Laptop, Custom, Tablet, Mobile) must never change the
design artboard size that is exported. Before the fix, Laptop and a Custom size above the tablet breakpoint changed the real
artboard (1280x800 became 1366x768 etc.) and the export, JSON and CSS used that size.

Run: `tests/viewport-export-size/run.sh [path/to/script.js]` (needs google-chrome and python3; localhost only; `PORT=` to change the port).

Cases (97): 8 viewport selections (desktop, laptop, custom 2000x900, 1500x1000, 900x700, 500x900, tablet, mobile) x
plain and responsive-override projects. Per case: exported CSS and JSON keep the design size, no @media for plain projects,
exporting does not mutate the live editor state, the export renders at the exact size at widths 1440/1100/412/360 with the
top-left reachable, corner reachable by scroll, and returning to Desktop restores 1280x800. Plus an old saved laptop project.

Results: results/old-f83f5b5.txt (before the fix: 72/97, 25 FAIL) and results/fixed.txt (after the fix: 97/97).
