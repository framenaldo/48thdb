#!/bin/sh
# Draws the rooms of scripts/blender/cat-rooms.py, day and night, and gathers their places into bg/catroom/spots-2.json, which the Worker reads.
#   PY=<a python with numpy and Pillow> sh scripts/catroom/rooms.sh <work folder> [thai space library stage bakery green deep arcade fair train castle cabin]
# A changed picture that is already live needs a new number in its name (here, and in pic() of catroom.js).
set -e; cd "$(dirname "$0")/../.."; T=$1; shift; [ $# -gt 0 ] || set -- thai space library stage bakery green deep arcade fair train castle cabin
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; PY=${PY:-python3}; export PYTHONDONTWRITEBYTECODE=1
draw() { "$B" -b --factory-startup --python-exit-code 3 --python scripts/blender/cat-rooms.py -- "$T/$1" pixel 2 96 "$1" > "$T/$1/log.txt" 2>&1; }
# Blender now and then falls over while it readies the graphics card (exit 134), more so with many at once: that room is drawn again; a mistake in the drawing (3) is not
one() { d="$T/$1"; mkdir -p "$d/out"; draw "$1" || { [ $? -ne 3 ] && draw "$1"; } || { echo "$1 failed, see $d/log.txt"; return 1; }
  "$PY" scripts/catroom/pixel.py "$d" "$d/out" > /dev/null && case $1 in fair|library) N=2;; *) N=1;; esac; for w in day night; do cp "$d/out/room-px-$w-1.png" "bg/catroom/room-$1-$w-$N.png"; done; echo "$1 drawn"; }
n=0; for k in "$@"; do one "$k" & n=$((n + 1)); [ $((n % 3)) -ne 0 ] || wait; done; wait
"$PY" - "$T" "$@" <<'P'
import json, os, sys
T, F = sys.argv[1], 'bg/catroom/spots-2.json'; J = json.load(open(F)) if os.path.exists(F) else {}
for k in sys.argv[2:]: J[k] = {a: b for a, b in json.load(open(f'{T}/{k}/out/spots.json')).items() if a not in 'wh'}
open(F, 'w').write('{\n' + ',\n'.join(f'"{k}": ' + json.dumps(v, separators=(',', ':')) for k, v in J.items()) + '\n}\n')
P
