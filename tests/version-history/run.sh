#!/bin/bash
# needs a big virtual-time budget: the suite waits on IndexedDB, which uses real time
VTB="${VTB:-3000000}" exec "$(dirname "$0")/../run-harness.sh" version-history "$@"
