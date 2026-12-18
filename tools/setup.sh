#!/usr/bin/env bash
# Rebuild everything this project needs on a fresh Linux machine or cloud container (safe to re-run).
# Run from the project root: bash tools/setup.sh
#  - npm packages (Remotion, three.js, R3F, postprocessing)
#  - Python libs for the sound pipeline, QA and the voice tool
#  - the cartoon-3d-short skill (github.com/mromidev/claude-animated-shorts) in .claude/skills/
#  - Kokoro v1.0 voice + Parakeet word-timing models (sherpa-onnx GitHub releases, ~1 GB) in tools/models/
#  - Remotion's headless browser (downloads from remotion.media)
set -euo pipefail
cd "$(dirname "$0")/.."
export NODE_USE_ENV_PROXY=1   # Node's own downloads follow HTTPS_PROXY when one is set

echo "== npm"
npm ci --no-audit --no-fund || npm install --no-audit --no-fund

echo "== python"
python3 -m pip install -q numpy scipy pillow sherpa-onnx phonemizer-fork espeakng-loader

echo "== skill"
if [ ! -f .claude/skills/cartoon-3d-short/SKILL.md ]; then
  mkdir -p .claude/skills
  git clone -q --depth 1 https://github.com/mromidev/claude-animated-shorts .claude/skills/cartoon-3d-short
  rm -rf .claude/skills/cartoon-3d-short/.git
fi

echo "== voice models"
mkdir -p tools/models
REL=https://github.com/k2-fsa/sherpa-onnx/releases/download
for m in tts-models/kokoro-multi-lang-v1_0 asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8; do
  d=tools/models/$(basename "$m")
  [ -d "$d" ] || curl -fsSL "$REL/$m.tar.bz2" | tar xj -C tools/models
done

echo "== remotion browser"
npx remotion browser ensure

echo "== kenney models"
n=$(ls public/bridge/kenney/*.glb 2>/dev/null | wc -l || true)
echo "$n GLBs in public/bridge/kenney/ (missing ones use the stand-ins in src/videos/bridge/props.ts)"
echo "setup done"
