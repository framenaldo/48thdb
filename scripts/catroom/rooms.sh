#!/bin/sh
# Draws the rooms of scripts/blender/cat-rooms.py, day and night, and gathers their places into bg/catroom/spots-2.json, which the Worker reads.
#   PY=<a python with numpy and Pillow> sh scripts/catroom/rooms.sh <work folder> [thai space library stage]
# A changed picture that is already live needs a new number in its name (here, and in pic() of catroom.js).
set -e; cd "$(dirname "$0")/../.."; T=$1; shift; [ $# -gt 0 ] || set -- thai space library stage
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; PY=${PY:-python3}; export PYTHONDONTWRITEBYTECODE=1
one() { d="$T/$1"; mkdir -p "$d/out"; "$B" -b --factory-startup --python-exit-code 3 --python scripts/blender/cat-rooms.py -- "$d" pixel 2 96 "$1" > "$d/log.txt" 2>&1 || { echo "$1 failed, see $d/log.txt"; return 1; }
  "$PY" scripts/catroom/pixel.py "$d" "$d/out" > /dev/null && for w in day night; do cp "$d/out/room-px-$w-1.png" "bg/catroom/room-$1-$w-1.png"; done; echo "$1 drawn"; }
for k in "$@"; do one "$k" & done; wait
"$PY" - "$T" "$@" <<'P'
import json, os, sys
T, F = sys.argv[1], 'bg/catroom/spots-2.json'; J = json.load(open(F)) if os.path.exists(F) else {}
for k in sys.argv[2:]: J[k] = {a: b for a, b in json.load(open(f'{T}/{k}/out/spots.json')).items() if a not in 'wh'}
open(F, 'w').write('{\n' + ',\n'.join(f'"{k}": ' + json.dumps(v, separators=(',', ':')) for k, v in J.items()) + '\n}\n')
P
