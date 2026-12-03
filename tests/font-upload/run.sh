#!/bin/bash
VTB="${VTB:-3000000}" exec "$(dirname "$0")/../run-harness.sh" font-upload "$@"
