#!/usr/bin/env bash
# Run many codex-img.sh jobs from a TSV file, a few at a time.
set -uo pipefail

usage() {
  cat <<'EOF'
Usage: bash scripts/codex-img-batch.sh JOBS.tsv [--max N]

Each non-empty line of JOBS.tsv (TAB-separated, '#' starts a comment):
  out_path <TAB> prompt_file <TAB> aspect <TAB> transparent(0|1) <TAB> [ref1 ref2 ... space-separated]

Runs codex-img.sh for every line, at most N at once (default 4), and prints one result
line per image as each finishes. Distinct out_path values only: two jobs writing the same
file overwrite each other.

Examples:
  bash scripts/codex-img-batch.sh run/prompts/jobs-hero.tsv
  bash scripts/codex-img-batch.sh run/prompts/jobs-scenes.tsv --max 3

Exit codes: 0 every image written, 1 at least one job failed, 2 bad arguments.
EOF
}

jobs_file="" max=4
while [[ $# -gt 0 ]]; do
  case "$1" in
    --max) max="${2:-}"; shift ;;
    -h|--help) usage; exit 0 ;;
    -*) echo "Error: unknown option '$1'. Run with --help." >&2; exit 2 ;;
    *) jobs_file="$1" ;;
  esac
  shift
done
[[ -f "$jobs_file" ]] || { echo "Error: jobs file not found: '$jobs_file'. Run with --help." >&2; exit 2; }
[[ "$max" =~ ^[1-9][0-9]*$ ]] || { echo "Error: --max must be a positive integer." >&2; exit 2; }

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
pids=()
while IFS=$'\t' read -r out prompt aspect transparent refs || [[ -n "${out:-}" ]]; do
  [[ -z "${out:-}" || "$out" == \#* ]] && continue
  while (( $(jobs -rp | wc -l) >= max )); do sleep 2; done
  args=(--out "$out" --prompt-file "$prompt")
  [[ -n "${aspect:-}" ]] && args+=(--aspect "$aspect")
  [[ "${transparent:-0}" == "1" ]] && args+=(--transparent)
  for r in ${refs:-}; do args+=(--ref "$r"); done
  bash "$here/codex-img.sh" "${args[@]}" &
  pids+=($!)
done <"$jobs_file"

status=0
for p in "${pids[@]+"${pids[@]}"}"; do wait "$p" || status=1; done
exit "$status"
