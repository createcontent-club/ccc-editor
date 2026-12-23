#!/usr/bin/env bash
# CI: the whole client path on a short test video — name → prepare → transcript → choices → build → review → critic → export.
#   bash tests/ci-edit.sh <data folder>
# Fails on any non-zero exit (a failed check is exit 4, an engine crash exit 5).
set -euo pipefail
DATA="$1"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
P="$ROOT/plugins/ccc-editor"
# A client's data folder is inside ~/.claude, which Claude may not write to: with this the editor uses its separate files
# folder (~/.ccc-editor/<project>), like on a client's computer.
export CLAUDE_CONFIG_DIR="$(dirname "$DATA")"
ccc() { CCC_HOME="$DATA" bash "$P/ccc" "$@"; }

WORKDIR="${RUNNER_TEMP:-/tmp}/ccc ci (test) folder"   # spaces + parentheses, like real client paths
mkdir -p "$WORKDIR"
VID="$WORKDIR/CI test video.mp4"
cp "$ROOT/tests/fixtures/ci-speech.mp4" "$VID"

echo "::group::name"
ccc name "$VID"
NAME="$(ccc name "$VID" | head -1)"
echo "::endgroup::"

echo "::group::prepare"
ccc prepare "$VID"
echo "::endgroup::"

echo "::group::transcript"
ccc transcript "$NAME" --words
echo "::endgroup::"

echo "::group::choices"
ccc choices "$NAME" format=basic hook_text='How the editor | works' hook_style=box hook_position=below \
  caption_style=karaoke font=ccc color=yellow pacing=fast camera=zoom
echo "::endgroup::"

# Every format stops for the review of its pages: answer the rubric for all moments, then export.
review_and_export() {
  local R="$DATA/work/$NAME/review" N
  ls -la "$R"
  test -s "$R/page-1.jpg" || { echo "review pages missing"; exit 1; }
  N="$(grep -c '^### ' "$R/critic.md")"
  { printf '['; for i in $(seq 1 "$N"); do [ "$i" -gt 1 ] && printf ','; printf '{"n": %d, "ok": true, "notes": "ci"}' "$i"; done; printf ']'; } \
    > "$DATA/work/$NAME/critic.json"
  ccc critic "$NAME" --save "$DATA/work/$NAME/critic.json"
  ccc export "$NAME"
}

echo "::group::build"
ccc build "$NAME"
review_and_export
echo "::endgroup::"

OUT="$WORKDIR/CI test video-CCC-edit.mp4"
test -s "$OUT" || { echo "export missing: $OUT"; ls -la "$WORKDIR"; exit 1; }
echo "✓ exported $(wc -c < "$OUT") bytes"

echo "::group::rebuild (cached listening, versioned export)"
ccc build "$NAME"
review_and_export
test -s "$WORKDIR/CI test video-CCC-edit-v2.mp4" || { echo "v2 export missing"; exit 1; }
echo "::endgroup::"

# Split Screen with scenes written for this video (0.27): compile, check, render, a broken scene falls back to its template.
echo "::group::split: scenes written for the video"
BASIC="$NAME"
VID2="$WORKDIR/CI split video.mp4"
cp "$VID" "$VID2"
printf 'x' >> "$VID2"   # another file, not the same video again
ccc prepare "$VID2"
ccc name "$VID2" | tr -d '\r' > "$WORKDIR/split-name.txt"
NAME="$(head -1 "$WORKDIR/split-name.txt")"
FILES="$(sed -n 's/^files: //p' "$WORKDIR/split-name.txt")"
echo "files folder: $FILES"
case "$FILES" in *.ccc-editor*) ;; *) echo "wrong files folder"; exit 1 ;; esac
ccc choices "$NAME" format=split-screen hook_text='How the editor works' hook_style=glass caption_style=glass font=ccc \
  color=#0066FF pacing=fast visual_style=interface visual_motion=calm top_style=light web=off
ccc idea "$NAME"
S="$FILES/scenes"
mkdir -p "$S"
cp "$ROOT/tests/fixtures/scenes/"*.tsx "$S/"
PY="$DATA/.venv/bin/python"; [ -x "$PY" ] || PY="$DATA/.venv/Scripts/python.exe"
"$PY" "$ROOT/tests/ci-plan.py" "$DATA/work/$NAME" "$FILES"
ccc visuals "$NAME" --set "$FILES/plan.json"
ccc scenes "$NAME" --check || true   # the broken scene is reported here, the build must still finish
ccc build "$NAME" | tee "$WORKDIR/split-build.txt"
grep -q 'rezerva' "$WORKDIR/split-build.txt" || { echo "the broken scene did not fall back"; exit 1; }
grep -q '1 scena pisanih za ovaj video radi, 1 zamenjeno' "$WORKDIR/split-build.txt" || { echo "the good scene was not used"; exit 1; }
review_and_export
test -s "$WORKDIR/CI split video-CCC-edit.mp4" || { echo "split export missing"; exit 1; }
NAME="$BASIC"
echo "::endgroup::"

# Visual Explainer (0.28): only a voice recording; a drawing written for the video, then a broken one (built-in drawing instead).
echo "::group::visual explainer: voice only"
VOICE="$WORKDIR/CI voice memo.m4a"
cp "$ROOT/tests/fixtures/ci-voice.m4a" "$VOICE"
ccc prepare "$VOICE"
ccc name "$VOICE" | tr -d '\r' > "$WORKDIR/voice-name.txt"
NAME="$(head -1 "$WORKDIR/voice-name.txt")"
FILES="$(sed -n 's/^files: //p' "$WORKDIR/voice-name.txt")"
ccc choices "$NAME" format=visual-explainer explainer_style=simple top_style=dark color=#0066FF pacing=fast ending=follow
ccc explainer "$NAME"
mkdir -p "$FILES/scenes"
cp "$ROOT/tests/fixtures/explainer/good/Video.tsx" "$FILES/scenes/Video.tsx"
ccc explainer "$NAME" --check
ccc build "$NAME" | tee "$WORKDIR/voice-build.txt"
if grep -q 'rezerva\|CCC_SCENE_BROKEN' "$WORKDIR/voice-build.txt"; then echo "the good drawing was not used"; exit 1; fi
review_and_export
test -s "$WORKDIR/CI voice memo-CCC-edit.mp4" || { echo "explainer export missing"; exit 1; }
cp "$ROOT/tests/fixtures/explainer/broken/Video.tsx" "$FILES/scenes/Video.tsx"
ccc build "$NAME" | tee "$WORKDIR/voice-broken-1.txt"
grep -q 'CCC_SCENE_BROKEN' "$WORKDIR/voice-broken-1.txt" || { echo "the broken drawing was not noticed"; exit 1; }
ccc build "$NAME" | tee "$WORKDIR/voice-broken-2.txt"
grep -q 'rezerva' "$WORKDIR/voice-broken-2.txt" || { echo "the broken drawing did not fall back"; exit 1; }
review_and_export
test -s "$WORKDIR/CI voice memo-CCC-edit-v2.mp4" || { echo "explainer v2 export missing"; exit 1; }
NAME="$BASIC"
echo "::endgroup::"

echo "::group::clean + restore"
ccc clean "$NAME"
ccc cut "$NAME"        # restores the cleaned media from the original by itself
echo "::endgroup::"

ccc support-info
