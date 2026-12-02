#!/bin/bash
# Shared runner. Usage: tests/run-harness.sh <test-folder-name> [path/to/script.js]
# Serves a temp copy of the app on localhost, runs the folder's harness.html in headless Chrome (real browser, real editor code), prints PASS/FAIL per case.
# Needs: google-chrome (or set CHROME=...), python3. WIDTH/HEIGHT set the browser window (default 1300x900; use 412x900 for a phone-sized window).
set -e
NAME="$1"; HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/.." && pwd)"
SCRIPT="${2:-$ROOT/script.js}"; CHROME="${CHROME:-google-chrome}"; PORT="${PORT:-$((8200 + RANDOM % 500))}"
T="$(mktemp -d)"; cp "$ROOT/index.html" "$ROOT/styles.css" "$T/"; cp "$SCRIPT" "$T/script.js"; mkdir -p "$T/tests/$NAME"; cp "$HERE/$NAME/harness.html" "$T/tests/$NAME/"
(cd "$T" && python3 -m http.server "$PORT" >/dev/null 2>&1) & SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$T"' EXIT; sleep 1
echo "script: $SCRIPT  sha256: $(sha256sum "$SCRIPT" | cut -d' ' -f1)  window: ${WIDTH:-1300}x${HEIGHT:-900}"
VTBARG="--virtual-time-budget=${VTB:-120000}"; if [ "${VTB:-120000}" = "0" ]; then VTBARG=""; fi
"$CHROME" --headless --no-sandbox --disable-gpu --window-size=${WIDTH:-1300},${HEIGHT:-900} $VTBARG --dump-dom \
  "http://localhost:$PORT/tests/$NAME/harness.html" 2>/dev/null | grep -o '<pre id="out">.*</pre>' | sed 's/<[^>]*>//g;s/&quot;/"/g;s/&amp;/\&/g;s/&lt;/</g;s/&gt;/>/g' > "$T/res.json"
python3 - "$T/res.json" <<'P'
import json,sys
try: r=json.load(open(sys.argv[1]))
except Exception as e: print("NO RESULT (harness did not finish):",e); sys.exit(2)
bad=[x for x in r if not x['pass']]
for x in r:
    label=x.get('name') or ' '.join(f'{k}={v}' for k,v in x.items() if k not in ('pass','detail','checks'))
    print(('PASS' if x['pass'] else 'FAIL'), label, '' if x['pass'] else x.get('detail',''))
print(f"{len(r)-len(bad)}/{len(r)} passed"); sys.exit(1 if bad else 0)
P
