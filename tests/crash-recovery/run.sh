#!/bin/bash
VTB="${VTB:-240000}" exec "$(dirname "$0")/../run-harness.sh" crash-recovery "$@"
