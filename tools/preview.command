#!/bin/bash
# Quartermaster Preview
#
# Try an update before it goes live. Double-click this file on a Mac (or run
# it in Terminal). It lists the open pull requests, downloads the one you pick
# straight from GitHub, and opens it in your browser. It also prints a link
# for your phone, which works while the phone is on the same Wi-Fi.
#
# The preview runs at its own address (http://localhost:8123), so it has its
# own saved data: nothing you do in it touches the live app or the data on
# your phone's installed copy. Import a backup in the preview if you want to
# try an update with your real list. That data stays in the preview for next
# time.
#
# Needs only what macOS has: curl, unzip, and python3 (if python3 is missing,
# macOS offers to install it the first time; say yes and run this again).
#
# Close the Terminal window, or press Control-C, to stop the preview.

set -euo pipefail

REPO="Dpolk98/Quartermaster"
PORT="${QM_PREVIEW_PORT:-8123}"
CACHE_DIR="${HOME}/Library/Caches/quartermaster-preview"
[ "$(uname)" = "Darwin" ] || CACHE_DIR="${HOME}/.cache/quartermaster-preview"

if ! command -v python3 >/dev/null 2>&1 || ! python3 -c 'import sys' >/dev/null 2>&1; then
  echo "This needs python3. On a Mac, run:  xcode-select --install"
  echo "then open this file again."
  read -r -p "Press Return to close." _ || true
  exit 1
fi

mkdir -p "$CACHE_DIR"

# ---------- Pick what to preview ----------
# Shows the open pull requests. Enter picks the newest; a number picks that
# pull request (closed ones too); "main" is the version that is live now.

PICK_JSON="$CACHE_DIR/pick.json"
python3 - "$REPO" "${1:-}" > "$PICK_JSON" <<'PY'
import json, sys, urllib.request

repo, arg = sys.argv[1], sys.argv[2].strip().lstrip('#')

def get(path):
    req = urllib.request.Request('https://api.github.com/repos/' + repo + path,
                                 headers={'Accept': 'application/vnd.github+json',
                                          'User-Agent': 'quartermaster-preview'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)

def say(*a):
    print(*a, file=sys.stderr)

try:
    open_prs = get('/pulls?state=open&sort=created&direction=desc&per_page=30')
except Exception as e:
    say('Could not reach GitHub:', e)
    sys.exit(1)

choice = arg
if not choice:
    say('')
    say('Quartermaster Preview')
    say('---------------------')
    if open_prs:
        say('Updates waiting to go live:')
        for p in open_prs:
            say('  #%-4s %s' % (p['number'], p['title']))
        say('')
        say('Type a number and press Return (just Return = #%s, "main" = live version).' % open_prs[0]['number'])
    else:
        say('No updates are waiting right now.')
        say('Type an older update\'s number, or just press Return for the live version.')
    sys.stderr.write('> ')
    sys.stderr.flush()
    try:
        with open('/dev/tty') as tty:  # stdin is this script itself
            choice = tty.readline()
    except OSError:
        choice = ''
    choice = choice.strip().lstrip('#')
    if not choice:
        choice = str(open_prs[0]['number']) if open_prs else 'main'

if choice.lower() == 'main':
    c = get('/commits/main')
    out = {'sha': c['sha'], 'label': 'Live version (main)', 'short': 'Live version'}
elif choice.isdigit():
    try:
        p = get('/pulls/' + choice)
    except Exception:
        say('There is no update #%s.' % choice)
        sys.exit(1)
    out = {'sha': p['head']['sha'],
           'label': 'Update #%s: %s' % (p['number'], p['title']),
           'short': 'Update #%s' % p['number']}
else:
    say('Type a number, or "main".')
    sys.exit(1)

print(json.dumps(out))
PY

SHA="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["sha"])' "$PICK_JSON")"
LABEL="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["label"])' "$PICK_JSON")"
SHORT="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["short"])' "$PICK_JSON")"

# ---------- Download that version ----------

SITE="$CACHE_DIR/$SHA"
if [ ! -f "$SITE/index.html" ]; then
  echo "Downloading $LABEL ..."
  TMP="$(mktemp -d "$CACHE_DIR/dl.XXXXXX")"
  curl -fsSL "https://codeload.github.com/$REPO/zip/$SHA" -o "$TMP/site.zip"
  unzip -q "$TMP/site.zip" -d "$TMP"
  rm -rf "$SITE"
  mv "$TMP"/*-"$SHA" "$SITE"
  rm -rf "$TMP"
fi

touch "$SITE"

# Keep only the five most recent downloads.
ls -1dt "$CACHE_DIR"/*/ 2>/dev/null | tail -n +6 | xargs -I{} rm -rf {} || true

# ---------- Serve it ----------

LAN_IP="$( (ipconfig getifaddr en0 || ipconfig getifaddr en1 || hostname -I 2>/dev/null | awk '{print $1}') 2>/dev/null | head -1 || true)"

exec python3 - "$SITE" "$PORT" "$SHORT" "$LABEL" "$LAN_IP" <<'PY'
# A plain file server with three changes for previewing:
# - files are never cached, so a reload always shows this version;
# - sw.js is withheld, so the offline copy never keeps an old version around;
# - index.html gets a strip at the top saying which version this is.
import html, http.server, os, shutil, subprocess, sys

root, port, label, long_label, lan_ip = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5]

BANNER = ('<div id="qm-preview-banner" style="position:sticky;top:0;z-index:2147483647;'
          'background:#f0b043;color:#111315;font:600 13px/1.3 -apple-system,system-ui,sans-serif;'
          'padding:6px 12px;text-align:center">PREVIEW &middot; ' + html.escape(label) +
          ' &middot; not the live app</div>')

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=root, **kw)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass

    def do_GET(self):
        path = self.path.split('?', 1)[0].split('#', 1)[0]
        if path.endswith('/sw.js'):
            self.send_error(404)
            return
        if path in ('/', '/index.html'):
            with open(os.path.join(root, 'index.html'), 'rb') as f:
                body = f.read().decode('utf-8')
            body = body.replace('<body>', '<body>' + BANNER, 1)
            data = body.encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

http.server.ThreadingHTTPServer.allow_reuse_address = True
try:
    server = http.server.ThreadingHTTPServer(('0.0.0.0', port), Handler)
except OSError:
    print('Port %d is busy: a preview may already be open in another window.' % port)
    print('Close that window first, then run this again.')
    sys.exit(1)

print('')
print('Previewing: ' + long_label)
print('  On this computer:  http://localhost:%d' % port)
if lan_ip:
    print('  On your phone:     http://%s:%d   (same Wi-Fi)' % (lan_ip, port))
print('')
print('Close this window or press Control-C to stop.', flush=True)
if not os.environ.get('QM_PREVIEW_NO_OPEN') and shutil.which('open'):
    subprocess.Popen(['open', 'http://localhost:%d' % port])

try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
PY
