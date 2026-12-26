#!/bin/sh
# sh scripts/blender/build.sh <script> <out.bin> [key]   (SHADE=8 for a rough try)
cd "$(dirname "$0")/../.." && PYTHONDONTWRITEBYTECODE=1 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python "scripts/blender/$1" -- $3 "$2" 2>&1 | grep -vE "^(Info|Blender|Warning: Call|Read|Saved)|^$"
