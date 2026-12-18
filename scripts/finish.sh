#!/usr/bin/env bash
# Final steps of a cartoon short in one command (skill steps 10-11):
#   2K render -> mux the mix (dropping Remotion's silent track) -> shots.json -> frame-by-frame QA -> cover frame.
# usage: scripts/finish.sh <CompositionId> <name> <mix.wav> [cover-frame]
#   e.g. scripts/finish.sh BridgeShort bridge bridge-short/audio/mix.wav 1240
# Writes out/<name>/video.mp4 (silent picture), out/<name>/final.mp4, out/<name>/qa/, out/<name>/cover.png.
# FRAMES=0-59 SCALE=0.5 makes a quick test clip. Linux without a GPU renders with SwiftShader (REMOTION_GL=swangle, slow); set REMOTION_GL=angle on a GPU machine.
set -euo pipefail
cd "$(dirname "$0")/.."
COMP=${1:?composition id}; NAME=${2:?name}; MIX=${3:?mix.wav}; COVER=${4:-}
OUT=out/$NAME; mkdir -p "$OUT"
GL=${REMOTION_GL:-swangle}
SCALE=${SCALE:-1.3333}
if [ -n "${REMOTION_TMP:-}" ]; then mkdir -p "$REMOTION_TMP"; export TEMP=$REMOTION_TMP TMP=$REMOTION_TMP TMPDIR=$REMOTION_TMP; fi

echo "== render $COMP at scale $SCALE ($GL)"
npx remotion render src/index.ts "$COMP" "$OUT/video.mp4" --codec h264 --crf 16 --scale "$SCALE" --gl "$GL" ${FRAMES:+--frames=$FRAMES}

echo "== mux $MIX"
ffmpeg -v error -y -i "$OUT/video.mp4" -i "$MIX" -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 320k -shortest "$OUT/final.mp4"

STORY=src/videos/$NAME/story.ts
if [ -f "$STORY" ]; then
  echo "== shots.json from $STORY"
  mkdir -p out/bridge
  [ -f out/bridge/shots.json ] && [ "$NAME" != bridge ] && cp out/bridge/shots.json out/bridge/shots.json.keep
  python3 scripts/bridge_shots.py "$STORY"
  [ "$NAME" != bridge ] && mv out/bridge/shots.json "$OUT/shots.json" && { [ -f out/bridge/shots.json.keep ] && mv out/bridge/shots.json.keep out/bridge/shots.json || true; }
fi

echo "== QA"
python3 scripts/short_qa.py "$OUT/final.mp4" "$OUT/qa" "$OUT/shots.json"

if [ -n "$COVER" ]; then
  echo "== cover frame $COVER"
  npx remotion still src/index.ts "$COMP" "$OUT/cover.png" --frame "$COVER" --scale "$SCALE" --gl "$GL"
fi
echo "done: $OUT/final.mp4"
