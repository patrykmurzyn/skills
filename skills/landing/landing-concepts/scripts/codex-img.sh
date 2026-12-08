#!/usr/bin/env bash
# Generate one image with Codex's built-in image generation and copy it to a path you choose.
set -uo pipefail

usage() {
  cat <<'EOF'
Usage: bash scripts/codex-img.sh --out PATH.png --prompt-file FILE [options]

Generates exactly one image with Codex's built-in image tool (no API key needed) and
copies it to --out. Prints one line: "<name> rc=<code> <secs>s <width>x<height> alpha=<yes|no>".

Options:
  --out PATH          Output PNG path (its folder must exist and be writable).
  --prompt-file FILE  Text file with the art direction.
  --aspect TEXT       Aspect in words, e.g. "16:9 landscape", "square", "4:5 portrait".
  --transparent       Ask for a transparent background (alpha kept).
  --ref IMAGE         Style or character reference (repeatable). Never an edit target.
  --log-dir DIR       Where Codex's transcript goes (default: <out dir>/codex-logs).
  -h, --help          Show this help.

Examples:
  bash scripts/codex-img.sh --out run/concepts/hero-01.png --prompt-file run/prompts/hero-01.txt --aspect "16:9 landscape"
  bash scripts/codex-img.sh --out run/assets/fox.png --prompt-file run/prompts/fox.txt --transparent --ref run/concepts/fox-sheet.png

Exit codes: 0 image written, 1 Codex failed or wrote no image, 2 bad arguments, 3 codex not installed.
EOF
}

out="" prompt_file="" aspect="" transparent=0 log_dir="" refs=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --out) out="${2:-}"; shift ;;
    --prompt-file) prompt_file="${2:-}"; shift ;;
    --aspect) aspect="${2:-}"; shift ;;
    --transparent) transparent=1 ;;
    --ref) refs+=("${2:-}"); shift ;;
    --log-dir) log_dir="${2:-}"; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Error: unknown option '$1'. Run with --help." >&2; exit 2 ;;
  esac
  shift
done

[[ -n "$out" && -n "$prompt_file" ]] || { echo "Error: --out and --prompt-file are required." >&2; exit 2; }
[[ -f "$prompt_file" ]] || { echo "Error: prompt file not found: $prompt_file" >&2; exit 2; }
command -v codex >/dev/null || { echo "Error: the codex CLI is not on PATH. Install Codex or generate images with your agent's own image tool." >&2; exit 3; }

out_dir="$(cd "$(dirname "$out")" 2>/dev/null && pwd)" || { echo "Error: output folder does not exist: $(dirname "$out")" >&2; exit 2; }
name="$(basename "$out")"
log_dir="${log_dir:-$out_dir/codex-logs}"
mkdir -p "$log_dir"

img_args=() ref_note=""
for r in "${refs[@]+"${refs[@]}"}"; do
  [[ -f "$r" ]] || { echo "Error: reference image not found: $r" >&2; exit 2; }
  img_args+=(-i "$r")
done
if (( ${#img_args[@]} )); then
  ref_note="The attached images are STYLE AND CHARACTER REFERENCES, not edit targets. Match their style, materials, palette and character design closely, and create a new image as described."
fi
tr_note=""
(( transparent )) && tr_note="Request a genuinely transparent background (alpha channel) and keep the alpha. No backdrop, no ground shadow."
size_note="${aspect:+Aspect ratio: $aspect. Pass it to the image tool if it accepts a size.}"

instructions="Use your built-in image generation tool to generate exactly ONE image. Do not write code or scripts. Pass the art direction below to the tool essentially verbatim; do not soften or rewrite it.
$size_note
$tr_note
$ref_note

=== IMAGE PROMPT ===
$(cat "$prompt_file")
=== END PROMPT ===

After generation, copy the newest PNG this session produced (Codex stores generated images under \$CODEX_HOME/generated_images/<this-session-id>/) to ./$name, overwriting it if it exists. Do nothing else."

start=$(date +%s)
# The prompt goes on stdin: -i takes several files and would swallow a positional prompt.
printf '%s' "$instructions" | codex exec --skip-git-repo-check --ephemeral -s workspace-write \
  -C "$out_dir" "${img_args[@]+"${img_args[@]}"}" >"$log_dir/$name.log" 2>&1
rc=$?
secs=$(( $(date +%s) - start ))

if [[ ! -s "$out" ]]; then
  echo "$name rc=$rc ${secs}s no-image (see $log_dir/$name.log)"
  exit 1
fi
dims=$(python3 - "$out" <<'PY' 2>/dev/null
import struct, sys
with open(sys.argv[1], "rb") as f:
    head = f.read(26)
if head[:8] == b"\x89PNG\r\n\x1a\n":
    w, h = struct.unpack(">II", head[16:24])
    print(f"{w}x{h} alpha={'yes' if head[25] in (4, 6) else 'no'}")
else:
    print("not-a-png")
PY
)
echo "$name rc=$rc ${secs}s ${dims:-unknown-size}"
exit 0
