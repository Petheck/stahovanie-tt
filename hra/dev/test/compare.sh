#!/usr/bin/env bash
# Server musí obsluhovať priečinok hra/ vrátane súborov *.html.
set -euo pipefail
cd "$(dirname "$0")/.."
export GAME_URL="${GAME_URL:-http://127.0.0.1:3001/}"
export VW=1920 VH=1080 FRAMES=6000 SPEED=45 RENDER_EVERY=0 FIXED_PARKING=1
unset TRACE PROFILE_DIR SAMPLES PROBE_ENTRY BASELINE BREAKDOWN
root="${GAME_URL%/}/"
before=$(mktemp ../comparison-XXXXXXXX.html)
trap 'rm -f "$before"' EXIT
git show "${1:-e4c29bd}:hra/index.html" >"$before"
runs=${2:-3}
mkdir -p out
out=$(mktemp -d out/compare-XXXXXXXX)
echo "Výsledky v $out"
for ((i=1;i<=runs;i++)); do
  for version in original release; do
    dest=$out/$version
    if ((i>1));then dest=$dest$i;fi
    mkdir -p "$dest"
    export GAME_URL="$root"
    if [[ $version == original ]];then GAME_URL=$root$(basename "$before");fi
    echo "$dest"
    OUTJSON=$dest/route.json node test/prof.js >"$dest/route.log" 2>&1
    OUTJSON=$dest/entry.json SHOTS=$dest CHECK_ASSETS=1 node test/city-cost.js >"$dest/entry.log" 2>&1
  done
  for scene in walkShot driveShot;do
    suffix=''
    if ((i>1));then suffix=$i;fi
    cmp "$out/original$suffix/$scene.png" "$out/release$suffix/$scene.png" || echo "Skontroluj snímku $scene"
  done
done
node test/compare-series.js "$out/original" "$out/release" "$runs" | tee "$out/comparison.json"
