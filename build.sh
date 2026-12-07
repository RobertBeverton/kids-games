#!/bin/bash
# build.sh — Builds all games into docs/ for GitHub Pages deployment.
#
# Usage: bash build.sh
# Output: docs/index.html (hub), docs/type-trainer.html, docs/opposites.html, docs/sentence-blocks.html, docs/money.html, docs/estimation.html

set -euo pipefail

GAME_DIR="games/type-trainer"
DOCS_DIR="docs"

# JS files in dependency order (relative to GAME_DIR)
JS_FILES=(
  "js/utils.js"
  "js/audio.js"
  "js/storage.js"
  "js/stages.js"
  "js/adaptive.js"
  "js/keyboard.js"
  "js/play.js"
  "js/main.js"
)

echo "=== Kids Games Build ==="
echo ""

# Build version: short git hash + date/time
BUILD_VERSION="$(git rev-parse --short HEAD 2>/dev/null || echo 'dev') $(date +'%d %b %H:%M')"
echo "Build version: $BUILD_VERSION"
echo ""

# --- Preflight checks ---
if [ ! -f "hub.html" ]; then
  echo "Error: hub.html not found. Run this script from the project root." >&2
  exit 1
fi

if [ ! -f "$GAME_DIR/index.html" ]; then
  echo "Error: $GAME_DIR/index.html not found." >&2
  exit 1
fi

if [ ! -f "$GAME_DIR/css/style.css" ]; then
  echo "Error: $GAME_DIR/css/style.css not found." >&2
  exit 1
fi

for f in "${JS_FILES[@]}"; do
  if [ ! -f "$GAME_DIR/$f" ]; then
    echo "Error: $GAME_DIR/$f not found." >&2
    exit 1
  fi
done

for game in opposites maths memory-match sentence-blocks money estimation; do
  if [ ! -f "games/$game/index.html" ]; then
    echo "Error: games/$game/index.html not found." >&2
    exit 1
  fi
done

for f in "shared/tokens.css" "shared/shell.html" "shared/shell.css" "shared/shell.js" "shared/storage.js"; do
  if [ ! -f "$f" ]; then
    echo "Error: $f not found." >&2
    exit 1
  fi
done

for f in "shared/fonts/andika-Regular.woff2" "shared/fonts/andika-Bold.woff2"; do
  if [ ! -f "$f" ]; then
    echo "Error: $f not found." >&2
    exit 1
  fi
done

echo "All source files found."
echo ""

# --- Opposites word list: validate it, and make sure the game carries the current copy ---
# (the list lives in tools/opposites-words.txt; after editing it run: node tools/build_opposites_data.mjs)
if command -v node >/dev/null 2>&1; then
  node tools/build_opposites_data.mjs --check || { echo "Error: Opposites word list failed validation or is not embedded in the game." >&2; exit 1; }
else
  echo "  [WARN] node not found: skipped the Opposites word-list check"
fi
echo ""

# --- Maths: unit tests (questions, answer choices, display format, sessions, saved-data migration) ---
if command -v node >/dev/null 2>&1; then
  (cd games/maths/tests && node --test ./*.test.js) || { echo "Error: Maths tests failed." >&2; exit 1; }
else
  echo "  [WARN] node not found: skipped the Maths tests"
fi
echo ""

# --- Sentence Blocks: unit tests (grammar, rounds, stages, saved data) and word/scene/picture checks ---
if command -v node >/dev/null 2>&1; then
  (cd games/sentence-blocks/tests && node --test ./*.test.js) || { echo "Error: Sentence Blocks tests failed." >&2; exit 1; }
else
  echo "  [WARN] node not found: skipped the Sentence Blocks tests"
fi
echo ""

# --- Money: unit tests (items, rules of each activity, saved data) ---
if command -v node >/dev/null 2>&1; then
  (cd games/money/tests && node --test ./*.test.js) || { echo "Error: Money tests failed." >&2; exit 1; }
else
  echo "  [WARN] node not found: skipped the Money tests"
fi
echo ""

# --- Estimation: unit tests (questions, ladder, saved data) ---
if command -v node >/dev/null 2>&1; then
  (cd games/estimation/tests && node --test ./*.test.js) || { echo "Error: Estimation tests failed." >&2; exit 1; }
else
  echo "  [WARN] node not found: skipped the Estimation tests"
fi
echo ""

# --- Create docs directory ---
mkdir -p "$DOCS_DIR"

# --- Tokens with self-hosted fonts inlined (no third-party font requests; each game stays one file) ---
b64() { base64 < "$1" | tr -d '\n\r'; }
TOKENS_BUILT=$(mktemp)
sed -e "s|url(fonts/andika-Regular.woff2)|url(data:font/woff2;base64,$(b64 shared/fonts/andika-Regular.woff2))|" \
    -e "s|url(fonts/andika-Bold.woff2)|url(data:font/woff2;base64,$(b64 shared/fonts/andika-Bold.woff2))|" \
    shared/tokens.css > "$TOKENS_BUILT"

# ==========================================================================
# BUILD 1: Type Trainer (inline CSS + JS into single HTML)
# ==========================================================================
echo "--- Building Type Trainer ---"

JS_TEMP=$(mktemp)
CSS_TEMP=$(mktemp)
SHELL_JS_TEMP=$(mktemp)
JS_COMBINED=$(mktemp)
_cleanup() {
  rm -f "${TOKENS_BUILT:-}" "$JS_TEMP" "$CSS_TEMP" "$SHELL_JS_TEMP" "$JS_COMBINED" \
        "${MATHS_JS_TEMP:-}" "${MATHS_CSS_TEMP:-}" "${MATHS_JS_COMBINED:-}" \
        "${SB_JS_TEMP:-}" "${SB_CSS_TEMP:-}" "${SB_JS_COMBINED:-}" \
        "${MO_JS_TEMP:-}" "${MO_CSS_TEMP:-}" "${MO_JS_COMBINED:-}" \
        "${ES_JS_TEMP:-}" "${ES_CSS_TEMP:-}" "${ES_JS_COMBINED:-}"
}
trap _cleanup EXIT

for f in "${JS_FILES[@]}"; do
  echo "  Inlining $GAME_DIR/$f"
  echo "// --- $(basename "$f") ---" >> "$JS_TEMP"

  # Strip import/export statements using awk for multi-line import support.
  awk '
    /^import / || /^import\{/ {
      if ($0 ~ /;/) { next }
      while ((getline line) > 0) {
        if (line ~ /;/) break
      }
      next
    }
    /^export\s*\{\s*\}\s*;?\s*$/ { next }
    /^export default / {
      sub(/^export default /, "")
      print
      next
    }
    /^export / {
      sub(/^export /, "")
      print
      next
    }
    { print }
  ' "$GAME_DIR/$f" >> "$JS_TEMP"

  echo "" >> "$JS_TEMP"
done

echo ""
echo "Fixing import aliases..."

# startPlayGame -> startGame (play.js exports startGame)
sed -i.bak \
  -e 's/startPlayGame(/startGame(/g' \
  "$JS_TEMP" && rm -f "$JS_TEMP.bak"

if grep -v '^\s*//' "$JS_TEMP" | grep -q 'startPlayGame('; then
  echo "  [WARN] 'startPlayGame(' call site still present after replacement"
else
  echo "  [ok] startPlayGame -> startGame"
fi

# --- Concatenate shared tokens + shell CSS + game CSS ---
cat "$TOKENS_BUILT" shared/shell.css "$GAME_DIR/css/style.css" > "$CSS_TEMP"

# --- Build combined shell JS (storage + shell wrapped in IIFE) ---
echo "(function() { 'use strict';" > "$SHELL_JS_TEMP"
cat shared/storage.js >> "$SHELL_JS_TEMP"
# Strip IIFE open/close from shell.js (we wrap them together)
sed -e 's/^(function() {$//' -e "s/^  'use strict';$//" -e 's/^})();$//' shared/shell.js >> "$SHELL_JS_TEMP"
echo "})();" >> "$SHELL_JS_TEMP"

# Prepend shell to game JS
cat "$SHELL_JS_TEMP" "$JS_TEMP" > "$JS_COMBINED"

echo ""
echo "Assembling type-trainer HTML..."

awk -v css_file="$CSS_TEMP" -v js_file="$JS_COMBINED" -v shell_file="shared/shell.html" '
  /<link[^>]*shared\/tokens\.css[^>]*>/ { next }
  /<link[^>]*shared\/shell\.css[^>]*>/ { next }
  /<link[^>]*style\.css[^>]*>/ {
    print "  <style>"
    while ((getline line < css_file) > 0) { print line }
    close(css_file)
    print "  </style>"
    next
  }
  /<body/ {
    print
    while ((getline line < shell_file) > 0) { print line }
    close(shell_file)
    next
  }
  /<script[^>]*type="module"[^>]*src=.*main\.js/ || /<script[^>]*src=.*main\.js[^>]*type="module"/ {
    print "  <script>"
    while ((getline line < js_file) > 0) { print line }
    close(js_file)
    print "  </script>"
    next
  }
  { print }
' "$GAME_DIR/index.html" > "$DOCS_DIR/type-trainer.html"

# --- Sanity checks ---
TT_OUTPUT="$DOCS_DIR/type-trainer.html"
echo ""

if [ ! -f "$TT_OUTPUT" ]; then
  echo "Error: Type Trainer build failed — output file not created." >&2
  exit 1
fi

TT_SIZE=$(wc -c < "$TT_OUTPUT" | tr -d ' ')
echo "Type Trainer built: $TT_OUTPUT ($TT_SIZE bytes)"

CHECKS_PASSED=0
CHECKS_TOTAL=5

if grep -q '<style>' "$TT_OUTPUT"; then
  echo "  [ok] CSS inlined"
  CHECKS_PASSED=$((CHECKS_PASSED + 1))
else
  echo "  [FAIL] CSS not inlined"
fi

if grep -q '// --- audio.js ---' "$TT_OUTPUT"; then
  echo "  [ok] JS inlined"
  CHECKS_PASSED=$((CHECKS_PASSED + 1))
else
  echo "  [FAIL] JS not inlined"
fi

IMPORT_COUNT=$(grep -c '^import ' "$TT_OUTPUT" 2>/dev/null || true)
if [ "$IMPORT_COUNT" = "0" ] || [ -z "$IMPORT_COUNT" ]; then
  echo "  [ok] No residual import statements"
  CHECKS_PASSED=$((CHECKS_PASSED + 1))
else
  echo "  [WARN] Found $IMPORT_COUNT residual 'import' statement(s)"
  grep -n '^import ' "$TT_OUTPUT" | head -5
fi

EXPORT_COUNT=$(grep -c '^export ' "$TT_OUTPUT" 2>/dev/null || true)
if [ "$EXPORT_COUNT" = "0" ] || [ -z "$EXPORT_COUNT" ]; then
  echo "  [ok] No residual export statements"
  CHECKS_PASSED=$((CHECKS_PASSED + 1))
else
  echo "  [WARN] Found $EXPORT_COUNT residual 'export' statement(s)"
  grep -n '^export ' "$TT_OUTPUT" | head -5
fi

if grep -q 'kg-shell' "$TT_OUTPUT"; then
  echo "  [ok] Shell bar injected"
  CHECKS_PASSED=$((CHECKS_PASSED + 1))
else
  echo "  [FAIL] Shell bar not found"
fi

echo "Sanity checks: $CHECKS_PASSED/$CHECKS_TOTAL passed"

if grep -q 'href="css/style.css"' "$TT_OUTPUT"; then
  echo "  [WARN] Original <link> to style.css still present"
fi
if grep -q 'type="module"' "$TT_OUTPUT"; then
  echo "  [WARN] Original <script type=\"module\"> still present"
fi

# NOTE: Opposites and hub source HTML must have exactly one <style> tag.
# Shared tokens are injected immediately after the opening <style> tag.

# ==========================================================================
# BUILD 2: Opposites Game (inline shared tokens)
# ==========================================================================
echo ""
echo "--- Building Opposites Game ---"
awk -v tokens_file="$TOKENS_BUILT" -v shell_css="shared/shell.css" \
    -v shell_html="shared/shell.html" -v shell_js="$SHELL_JS_TEMP" '
  /<link[^>]*shared\/tokens\.css[^>]*>/ { next }
  /<link[^>]*shared\/shell\.css[^>]*>/ { next }
  /<style>/ {
    print
    while ((getline line < tokens_file) > 0) { print line }
    close(tokens_file)
    while ((getline line < shell_css) > 0) { print line }
    close(shell_css)
    next
  }
  /<body/ {
    print
    while ((getline line < shell_html) > 0) { print line }
    close(shell_html)
    next
  }
  /^<script>$/ {
    print "  <script>"
    while ((getline line < shell_js) > 0) { print line }
    close(shell_js)
    print "  </script>"
    print
    next
  }
  { print }
' games/opposites/index.html > "$DOCS_DIR/opposites.html"
OPP_SIZE=$(wc -c < "$DOCS_DIR/opposites.html" | tr -d ' ')
echo "Opposites built: $DOCS_DIR/opposites.html ($OPP_SIZE bytes)"

if grep -q 'kg-shell' "$DOCS_DIR/opposites.html"; then
  echo "  [ok] Shell bar injected in opposites"
else
  echo "  [WARN] Shell bar missing from opposites"
fi

# ==========================================================================
# BUILD simple games (inline shared tokens + shell)
# ==========================================================================
build_simple_game() {
  local src="$1"
  local out="$2"
  local name="$3"
  echo ""
  echo "--- Building $name ---"
  awk -v tokens_file="$TOKENS_BUILT" -v shell_css="shared/shell.css" \
      -v shell_html="shared/shell.html" -v shell_js="$SHELL_JS_TEMP" '
    /<link[^>]*shared\/tokens\.css[^>]*>/ { next }
    /<link[^>]*shared\/shell\.css[^>]*>/ { next }
    /<style>/ {
      print
      while ((getline line < tokens_file) > 0) { print line }
      close(tokens_file)
      while ((getline line < shell_css) > 0) { print line }
      close(shell_css)
      next
    }
    /<body/ {
      print
      while ((getline line < shell_html) > 0) { print line }
      close(shell_html)
      next
    }
    /^<script>$/ {
      print "  <script>"
      while ((getline line < shell_js) > 0) { print line }
      close(shell_js)
      print "  </script>"
      print
      next
    }
    { print }
  ' "$src" > "$out"
  local size
  size=$(wc -c < "$out" | tr -d ' ')
  echo "$name built: $out ($size bytes)"
  if grep -q 'kg-shell' "$out"; then
    echo "  [ok] Shell bar injected"
  else
    echo "  [WARN] Shell bar missing"
  fi
}

# ==========================================================================
# BUILD 4: Maths (inline CSS + JS into single HTML). Number Bonds is a style inside Maths now;
# docs/number-bonds.html is only a redirect so old links and bookmarks keep working.
# ==========================================================================
MATHS_GAME_DIR="games/maths"
MATHS_JS_FILES=(
  "js/questions.js"
  "js/game.js"
  "js/main.js"
)

MATHS_JS_TEMP=$(mktemp)
MATHS_CSS_TEMP=$(mktemp)
MATHS_JS_COMBINED=$(mktemp)

echo ""
echo "--- Building Maths ---"

for f in "${MATHS_JS_FILES[@]}"; do
  echo "  Inlining $MATHS_GAME_DIR/$f"
  echo "// --- $(basename "$f") ---" >> "$MATHS_JS_TEMP"
  awk '
    /^import / || /^import\{/ {
      if ($0 ~ /;/) { next }
      while ((getline line) > 0) { if (line ~ /;/) break }
      next
    }
    /^export\s*\{\s*\}\s*;?\s*$/ { next }
    /^export default / { sub(/^export default /, ""); print; next }
    /^export / { sub(/^export /, ""); print; next }
    { print }
  ' "$MATHS_GAME_DIR/$f" >> "$MATHS_JS_TEMP"
  echo "" >> "$MATHS_JS_TEMP"
done

cat "$TOKENS_BUILT" shared/shell.css "$MATHS_GAME_DIR/css/style.css" > "$MATHS_CSS_TEMP"
cat "$SHELL_JS_TEMP" "$MATHS_JS_TEMP" > "$MATHS_JS_COMBINED"

echo "Assembling maths HTML..."

awk -v css_file="$MATHS_CSS_TEMP" -v js_file="$MATHS_JS_COMBINED" -v shell_file="shared/shell.html" '
  /<link[^>]*shared\/tokens\.css[^>]*>/ { next }
  /<link[^>]*shared\/shell\.css[^>]*>/ { next }
  /<link[^>]*css\/style\.css[^>]*>/ {
    print "  <style>"
    while ((getline line < css_file) > 0) { print line }
    close(css_file)
    print "  </style>"
    next
  }
  /<body/ {
    print
    while ((getline line < shell_file) > 0) { print line }
    close(shell_file)
    next
  }
  /<script[^>]*type="module"[^>]*src=.*main\.js/ || /<script[^>]*src=.*main\.js[^>]*type="module"/ {
    print "  <script>"
    while ((getline line < js_file) > 0) { print line }
    close(js_file)
    print "  </script>"
    next
  }
  { print }
' "$MATHS_GAME_DIR/index.html" > "$DOCS_DIR/maths.html"

MATHS_SIZE=$(wc -c < "$DOCS_DIR/maths.html" | tr -d ' ')
echo "Maths built: $DOCS_DIR/maths.html ($MATHS_SIZE bytes)"

if grep -q 'kg-shell' "$DOCS_DIR/maths.html"; then
  echo "  [ok] Shell bar injected"
else
  echo "  [WARN] Shell bar missing"
fi

if grep -q 'GameSession' "$DOCS_DIR/maths.html"; then
  echo "  [ok] JS inlined"
else
  echo "  [WARN] JS not found in output"
fi
# Old Number Bonds address: a tiny page that sends the child to Maths in the "missing number" style.
cp games/maths/number-bonds-redirect.html "$DOCS_DIR/number-bonds.html"
echo "Number Bonds redirect: $DOCS_DIR/number-bonds.html"
build_simple_game "games/memory-match/index.html"   "$DOCS_DIR/memory-match.html"   "Memory Match"

# ==========================================================================
# BUILD 5: Sentence Blocks (inline CSS + JS into single HTML), built like Maths.
# JS order matters: dependencies first, main.js last. The unit tests in games/sentence-blocks/tests run earlier in this script.
# ==========================================================================
SB_GAME_DIR="games/sentence-blocks"
SB_JS_FILES=(
  "js/engine.js"
  "js/words.js"
  "js/scenes.js"
  "js/pictures.js"
  "js/main.js"
)

SB_JS_TEMP=$(mktemp)
SB_CSS_TEMP=$(mktemp)
SB_JS_COMBINED=$(mktemp)

echo ""
echo "--- Building Sentence Blocks ---"

for f in "${SB_JS_FILES[@]}"; do
  echo "  Inlining $SB_GAME_DIR/$f"
  echo "// --- $(basename "$f") ---" >> "$SB_JS_TEMP"
  awk '
    /^import / || /^import\{/ {
      if ($0 ~ /;/) { next }
      while ((getline line) > 0) { if (line ~ /;/) break }
      next
    }
    /^export\s*\{\s*\}\s*;?\s*$/ { next }
    /^export default / { sub(/^export default /, ""); print; next }
    /^export / { sub(/^export /, ""); print; next }
    { print }
  ' "$SB_GAME_DIR/$f" >> "$SB_JS_TEMP"
  echo "" >> "$SB_JS_TEMP"
done

cat "$TOKENS_BUILT" shared/shell.css "$SB_GAME_DIR/css/style.css" > "$SB_CSS_TEMP"
cat "$SHELL_JS_TEMP" "$SB_JS_TEMP" > "$SB_JS_COMBINED"

echo "Assembling sentence-blocks HTML..."

awk -v css_file="$SB_CSS_TEMP" -v js_file="$SB_JS_COMBINED" -v shell_file="shared/shell.html" '
  /<link[^>]*shared\/tokens\.css[^>]*>/ { next }
  /<link[^>]*shared\/shell\.css[^>]*>/ { next }
  /<link[^>]*css\/style\.css[^>]*>/ {
    print "  <style>"
    while ((getline line < css_file) > 0) { print line }
    close(css_file)
    print "  </style>"
    next
  }
  /<body/ {
    print
    while ((getline line < shell_file) > 0) { print line }
    close(shell_file)
    next
  }
  /<script[^>]*type="module"[^>]*src=.*main\.js/ || /<script[^>]*src=.*main\.js[^>]*type="module"/ {
    print "  <script>"
    while ((getline line < js_file) > 0) { print line }
    close(js_file)
    print "  </script>"
    next
  }
  { print }
' "$SB_GAME_DIR/index.html" > "$DOCS_DIR/sentence-blocks.html"

SB_SIZE=$(wc -c < "$DOCS_DIR/sentence-blocks.html" | tr -d ' ')
echo "Sentence Blocks built: $DOCS_DIR/sentence-blocks.html ($SB_SIZE bytes)"

if grep -q 'kg-shell' "$DOCS_DIR/sentence-blocks.html"; then
  echo "  [ok] Shell bar injected"
else
  echo "  [WARN] Shell bar missing"
fi

if grep -q 'buildSceneRound' "$DOCS_DIR/sentence-blocks.html"; then
  echo "  [ok] JS inlined"
else
  echo "  [WARN] JS not found in output"
fi

if [ "$(grep -c '^import ' "$DOCS_DIR/sentence-blocks.html" || true)" = "0" ] && [ "$(grep -c '^export ' "$DOCS_DIR/sentence-blocks.html" || true)" = "0" ]; then
  echo "  [ok] No residual import/export statements"
else
  echo "  [WARN] Residual import/export statements in sentence-blocks.html"
fi

# ==========================================================================
# BUILD 6: Money (inline CSS + JS into single HTML), built like Sentence Blocks.
# Later tasks add items.js, engine.js and pictures.js to the list, in the order items.js, engine.js, pictures.js, main.js.
# JS order matters: dependencies first, main.js last. The unit tests in games/money/tests run earlier in this script.
# ==========================================================================
MO_GAME_DIR="games/money"
MO_JS_FILES=(
  "js/items.js"
  "js/engine.js"
  "js/pictures.js"
  "js/main.js"
)

MO_JS_TEMP=$(mktemp)
MO_CSS_TEMP=$(mktemp)
MO_JS_COMBINED=$(mktemp)

echo ""
echo "--- Building Money ---"

for f in "${MO_JS_FILES[@]}"; do
  echo "  Inlining $MO_GAME_DIR/$f"
  echo "// --- $(basename "$f") ---" >> "$MO_JS_TEMP"
  awk '
    /^import / || /^import\{/ {
      if ($0 ~ /;/) { next }
      while ((getline line) > 0) { if (line ~ /;/) break }
      next
    }
    /^export\s*\{\s*\}\s*;?\s*$/ { next }
    /^export default / { sub(/^export default /, ""); print; next }
    /^export / { sub(/^export /, ""); print; next }
    { print }
  ' "$MO_GAME_DIR/$f" >> "$MO_JS_TEMP"
  echo "" >> "$MO_JS_TEMP"
done

cat "$TOKENS_BUILT" shared/shell.css "$MO_GAME_DIR/css/style.css" > "$MO_CSS_TEMP"
cat "$SHELL_JS_TEMP" "$MO_JS_TEMP" > "$MO_JS_COMBINED"

echo "Assembling money HTML..."

awk -v css_file="$MO_CSS_TEMP" -v js_file="$MO_JS_COMBINED" -v shell_file="shared/shell.html" '
  /<link[^>]*shared\/tokens\.css[^>]*>/ { next }
  /<link[^>]*shared\/shell\.css[^>]*>/ { next }
  /<link[^>]*css\/style\.css[^>]*>/ {
    print "  <style>"
    while ((getline line < css_file) > 0) { print line }
    close(css_file)
    print "  </style>"
    next
  }
  /<body/ {
    print
    while ((getline line < shell_file) > 0) { print line }
    close(shell_file)
    next
  }
  /<script[^>]*type="module"[^>]*src=.*main\.js/ || /<script[^>]*src=.*main\.js[^>]*type="module"/ {
    print "  <script>"
    while ((getline line < js_file) > 0) { print line }
    close(js_file)
    print "  </script>"
    next
  }
  { print }
' "$MO_GAME_DIR/index.html" > "$DOCS_DIR/money.html"

MO_SIZE=$(wc -c < "$DOCS_DIR/money.html" | tr -d ' ')
echo "Money built: $DOCS_DIR/money.html ($MO_SIZE bytes)"

if grep -q 'kg-shell' "$DOCS_DIR/money.html"; then
  echo "  [ok] Shell bar injected"
else
  echo "  [WARN] Shell bar missing"
fi

# main.js marker for now (no engine yet); switch to a function from items.js/engine.js once Task 3 lands.
if grep -q "buildGuessSession" "$DOCS_DIR/money.html"; then
  echo "  [ok] JS inlined"
else
  echo "  [WARN] JS not found in output"
fi

if [ "$(grep -c '^import ' "$DOCS_DIR/money.html" || true)" = "0" ] && [ "$(grep -c '^export ' "$DOCS_DIR/money.html" || true)" = "0" ]; then
  echo "  [ok] No residual import/export statements"
else
  echo "  [WARN] Residual import/export statements in money.html"
fi

# ==========================================================================
# BUILD 7: Estimation (inline CSS + JS into single HTML), built like Money.
# JS order matters: dependencies first, main.js last (engine.js, pictures.js, main.js).
# ==========================================================================
ES_GAME_DIR="games/estimation"
ES_JS_FILES=(
  "js/engine.js"
  "js/pictures.js"
  "js/main.js"
)

ES_JS_TEMP=$(mktemp)
ES_CSS_TEMP=$(mktemp)
ES_JS_COMBINED=$(mktemp)

echo ""
echo "--- Building Estimation ---"

for f in "${ES_JS_FILES[@]}"; do
  echo "  Inlining $ES_GAME_DIR/$f"
  echo "// --- $(basename "$f") ---" >> "$ES_JS_TEMP"
  awk '
    /^import / || /^import\{/ {
      if ($0 ~ /;/) { next }
      while ((getline line) > 0) { if (line ~ /;/) break }
      next
    }
    /^export\s*\{\s*\}\s*;?\s*$/ { next }
    /^export default / { sub(/^export default /, ""); print; next }
    /^export / { sub(/^export /, ""); print; next }
    { print }
  ' "$ES_GAME_DIR/$f" >> "$ES_JS_TEMP"
  echo "" >> "$ES_JS_TEMP"
done

cat "$TOKENS_BUILT" shared/shell.css "$ES_GAME_DIR/css/style.css" > "$ES_CSS_TEMP"
cat "$SHELL_JS_TEMP" "$ES_JS_TEMP" > "$ES_JS_COMBINED"

echo "Assembling estimation HTML..."

awk -v css_file="$ES_CSS_TEMP" -v js_file="$ES_JS_COMBINED" -v shell_file="shared/shell.html" '
  /<link[^>]*shared\/tokens\.css[^>]*>/ { next }
  /<link[^>]*shared\/shell\.css[^>]*>/ { next }
  /<link[^>]*css\/style\.css[^>]*>/ {
    print "  <style>"
    while ((getline line < css_file) > 0) { print line }
    close(css_file)
    print "  </style>"
    next
  }
  /<body/ {
    print
    while ((getline line < shell_file) > 0) { print line }
    close(shell_file)
    next
  }
  /<script[^>]*type="module"[^>]*src=.*main\.js/ || /<script[^>]*src=.*main\.js[^>]*type="module"/ {
    print "  <script>"
    while ((getline line < js_file) > 0) { print line }
    close(js_file)
    print "  </script>"
    next
  }
  { print }
' "$ES_GAME_DIR/index.html" > "$DOCS_DIR/estimation.html"

ES_SIZE=$(wc -c < "$DOCS_DIR/estimation.html" | tr -d ' ')
echo "Estimation built: $DOCS_DIR/estimation.html ($ES_SIZE bytes)"

if grep -q 'kg-shell' "$DOCS_DIR/estimation.html"; then
  echo "  [ok] Shell bar injected"
else
  echo "  [WARN] Shell bar missing"
fi

if grep -q "buildRound" "$DOCS_DIR/estimation.html"; then
  echo "  [ok] JS inlined"
else
  echo "  [WARN] JS not found in output"
fi

if [ "$(grep -c '^import ' "$DOCS_DIR/estimation.html" || true)" = "0" ] && [ "$(grep -c '^export ' "$DOCS_DIR/estimation.html" || true)" = "0" ]; then
  echo "  [ok] No residual import/export statements"
else
  echo "  [WARN] Residual import/export statements in estimation.html"
fi

# ==========================================================================
# BUILD 3: Landing Page (inline shared tokens)
# ==========================================================================
echo ""
echo "--- Building Landing Page ---"
awk -v tokens_file="$TOKENS_BUILT" -v shell_css="shared/shell.css" \
    -v shell_html="shared/shell.html" -v shell_js="$SHELL_JS_TEMP" '
  /<link[^>]*shared\/tokens\.css[^>]*>/ { next }
  /<link[^>]*shared\/shell\.css[^>]*>/ { next }
  /<style>/ {
    print
    while ((getline line < tokens_file) > 0) { print line }
    close(tokens_file)
    while ((getline line < shell_css) > 0) { print line }
    close(shell_css)
    next
  }
  /<body/ {
    print
    while ((getline line < shell_html) > 0) { print line }
    close(shell_html)
    next
  }
  /<\/body>/ {
    print "  <script>"
    while ((getline line < shell_js) > 0) { print line }
    close(shell_js)
    print "  </script>"
    print
    next
  }
  { print }
' hub.html > "$DOCS_DIR/index.html"
HUB_SIZE=$(wc -c < "$DOCS_DIR/index.html" | tr -d ' ')
echo "Landing page built: $DOCS_DIR/index.html ($HUB_SIZE bytes)"

if grep -q 'kg-shell' "$DOCS_DIR/index.html"; then
  echo "  [ok] Shell bar injected in hub"
else
  echo "  [WARN] Shell bar missing from hub"
fi

# ==========================================================================
# Stamp build version into all output files
# ==========================================================================
for f in "$DOCS_DIR"/*.html; do
  sed -i "s/{{BUILD_VERSION}}/$BUILD_VERSION/g" "$f"
done
echo "Build version stamped: $BUILD_VERSION"
echo ""

# --- Every built page must compile (catches a file listed twice in a game's JS list, which the unit tests cannot see) ---
if command -v node >/dev/null 2>&1; then
  echo "Checking that every built page compiles..."
  node tools/check-built-pages.mjs "$DOCS_DIR" || { echo "Error: a built page does not compile." >&2; exit 1; }
else
  echo "  [WARN] node not found: skipped the built-page compile check"
fi

# ==========================================================================
# Summary
# ==========================================================================
echo ""
echo "=== Build Complete ==="
echo "  $DOCS_DIR/index.html          — Landing page"
echo "  $DOCS_DIR/type-trainer.html   — Type Trainer"
echo "  $DOCS_DIR/opposites.html      — Opposites Game"
echo "  $DOCS_DIR/number-bonds.html   — (redirect to Maths)"
echo "  $DOCS_DIR/maths.html          — Maths"
echo "  $DOCS_DIR/memory-match.html   — Memory Match"
echo "  $DOCS_DIR/sentence-blocks.html — Sentence Blocks"
echo "  $DOCS_DIR/money.html          — Money"
echo "  $DOCS_DIR/estimation.html     — Estimation"
echo ""
echo "Test by opening docs/index.html in a browser."

# --- Optional: create release zip ---
if [ "${1:-}" = "--release" ]; then
  RELEASE_DIR="release"
  mkdir -p "$RELEASE_DIR"
  ZIP_NAME="kids-games-$(date +%Y%m%d).zip"
  ZIP_PATH="$RELEASE_DIR/$ZIP_NAME"

  # Gather files to package
  FILES=(
    "$DOCS_DIR/index.html"
    "$DOCS_DIR/type-trainer.html"
    "$DOCS_DIR/opposites.html"
    "$DOCS_DIR/number-bonds.html"
    "$DOCS_DIR/maths.html"
    "$DOCS_DIR/memory-match.html"
    "$DOCS_DIR/sentence-blocks.html"
    "$DOCS_DIR/money.html"
    "$DOCS_DIR/estimation.html"
  )

  if command -v zip >/dev/null 2>&1; then
    # Create a README for the zip
    echo "Open index.html in your web browser to play." > "$RELEASE_DIR/README.txt"
    (cd "$DOCS_DIR" && zip -r "../$ZIP_PATH" index.html type-trainer.html opposites.html number-bonds.html maths.html memory-match.html sentence-blocks.html money.html estimation.html)
    (cd "$RELEASE_DIR" && zip "$ZIP_NAME" README.txt && rm README.txt)
  elif command -v powershell >/dev/null 2>&1; then
    # Fallback: use PowerShell Compress-Archive (Windows)
    WIN_FILES=$(printf '"%s",' "${FILES[@]}" | sed 's/,$//')
    WIN_DEST=$(echo "$ZIP_PATH" | sed 's|/|\\|g')
    powershell -NoProfile -Command "\$files = @($WIN_FILES); Compress-Archive -Path \$files -DestinationPath '$WIN_DEST' -Force" >/dev/null
  else
    echo "Warning: neither 'zip' nor 'powershell' found — skipping zip creation."
    echo "Manually zip the contents of $DOCS_DIR/ to create a release."
    exit 0
  fi

  echo ""
  echo "Release package: $ZIP_PATH"
fi
