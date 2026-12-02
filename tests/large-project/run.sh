#!/bin/bash
# Step 7 timing suite runner. Unlike the shared runner this uses NO virtual time (performance.now() must measure real
# work). dump-dom would normally fire at the page load event, before the harness finishes, so the harness page loads
# an <img src="/hold"> that this server only answers after the harness fetches /release. The load event fires when
# the image resolves, and the dump carries the finished results.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
SCRIPT="${1:-$ROOT/script.js}"; CHROME="${CHROME:-google-chrome}"; PORT="${PORT:-$((8200 + RANDOM % 500))}"
T="$(mktemp -d)"; cp "$ROOT/index.html" "$ROOT/styles.css" "$T/"; cp "$SCRIPT" "$T/script.js"; mkdir -p "$T/tests/large-project"; cp "$HERE/harness.html" "$T/tests/large-project/"
(cd "$T" && PORT="$PORT" python3 - >/dev/null 2>&1 <<'PY'
import os, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
rel = threading.Event()
class H(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/hold':
            rel.wait(150); self.send_response(204); self.end_headers(); return
        if self.path == '/release':
            rel.set(); self.send_response(204); self.end_headers(); return
        return SimpleHTTPRequestHandler.do_GET(self)
    def log_message(self, *a): pass
ThreadingHTTPServer(("127.0.0.1", int(os.environ["PORT"])), H).serve_forever()
PY
) & SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$T"' EXIT; sleep 1
echo "script: $SCRIPT  sha256: $(sha256sum "$SCRIPT" | cut -d' ' -f1)  window: ${WIDTH:-1300}x${HEIGHT:-900} (real clock)"
timeout 180 "$CHROME" --headless --no-sandbox --disable-gpu --window-size=${WIDTH:-1300},${HEIGHT:-900} --dump-dom \
  "http://localhost:$PORT/tests/large-project/harness.html" 2>/dev/null | grep -o '<pre id="out">.*</pre>' | sed 's/<[^>]*>//g;s/&quot;/"/g;s/&amp;/\&/g;s/&lt;/</g;s/&gt;/>/g' > "$T/res.json"
python3 - "$T/res.json" <<'P'
import json,sys
try: r=json.load(open(sys.argv[1]))
except Exception as e: print("NO RESULT (harness did not finish):",e); sys.exit(2)
bad=[x for x in r if not x['pass']]
for x in r: print(('PASS' if x['pass'] else 'FAIL'), x.get('name',''), '' if x['pass'] else x.get('detail',''))
print(f"{len(r)-len(bad)}/{len(r)} passed"); sys.exit(1 if bad else 0)
P
