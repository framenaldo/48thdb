#!/bin/sh
# Waits for a push to reach 48thdb.com: asks for the page with curl (which runs nothing, so Cloudflare Web Analytics
# counts no visit) every 15 s until it holds the given text, then prints the build stamp.
#   sh .claude/tools/wait-live.sh "<text only the new version has>" [path, default /] [minutes, default 10]
# Run it in the background and carry on; it exits 0 once live, 1 when it gave up (then: gh run list -L 5).
text="$1"; path="${2:-/}"; mins="${3:-10}"
[ -n "$text" ] || { echo 'usage: wait-live.sh "<text>" [path] [minutes]'; exit 2; }
sep='?'; case "$path" in *\?*) sep='&';; esac
end=$(( $(date +%s) + mins * 60 ))
while [ "$(date +%s)" -lt "$end" ]; do
  if curl -fsS -H 'cache-control: no-cache' "https://48thdb.com${path}${sep}nc=$(date +%s)" 2>/dev/null | grep -qF -- "$text"; then
    echo "live: build $(curl -fsS "https://48thdb.com/version.txt?nc=$(date +%s)" 2>/dev/null | head -c 40) — ${path} has: $text"
    exit 0
  fi
  sleep 15
done
echo "not live after ${mins} min — look at the deploy: gh run list -L 5"
exit 1
