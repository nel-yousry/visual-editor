#!/bin/bash
# Usage: tests/export-overflow/run.sh [path/to/script.js]   (default: ./script.js of this repo)
# Needs: google-chrome (or set CHROME=...), python3. Local only: serves a temp copy on localhost.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
SCRIPT="${1:-$ROOT/script.js}"; CHROME="${CHROME:-google-chrome}"; PORT="${PORT:-8123}"
T="$(mktemp -d)"; cp "$ROOT/index.html" "$ROOT/styles.css" "$T/"; cp "$SCRIPT" "$T/script.js"; mkdir -p "$T/tests/export-overflow"
cp "$HERE/harness.html" "$T/tests/export-overflow/"
(cd "$T" && python3 -m http.server "$PORT" >/dev/null 2>&1) & SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$T"' EXIT; sleep 1
echo "script: $SCRIPT  sha256: $(sha256sum "$SCRIPT" | cut -d' ' -f1)"
"$CHROME" --headless --no-sandbox --disable-gpu --window-size=1300,900 --virtual-time-budget=30000 --dump-dom \
  "http://localhost:$PORT/tests/export-overflow/harness.html" 2>/dev/null | grep -o '<pre id="out">.*</pre>' | sed 's/<[^>]*>//g;s/&quot;/"/g;s/&amp;/\&/g' > "$T/res.json"
python3 - "$T/res.json" <<'P'
import json,sys
r=json.load(open(sys.argv[1])); bad=[x for x in r if not x['pass']]
for x in r: print(('PASS' if x['pass'] else 'FAIL'), x['design'], f"{x.get('w')}x{x.get('h')}", 'viewport', x.get('vw'), '' if x['pass'] else ('left=%s failed=%s'%(x.get('left'),[k for k,v in x.get('checks',{}).items() if not v] or x.get('err'))))
print(f"{len(r)-len(bad)}/{len(r)} passed"); sys.exit(1 if bad or len(r)!=24 else 0)
P
