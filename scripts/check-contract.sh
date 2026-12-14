#!/usr/bin/env bash
set -eu

if (( $# == 0 )); then
  echo "usage: check-contract.sh <repo> [skill...]" >&2
  exit 2
fi
repo=$1
shift
[[ -d "$repo" ]] || { echo "no such repo: $repo" >&2; exit 2; }

if (( $# == 0 )); then
  set -- batch-tickets roadmap-batch prototype-harness
fi
for skill in "$@"; do
  case "$skill" in
    batch-tickets|roadmap-batch|prototype-harness) ;;
    *) echo "unknown skill: $skill" >&2; exit 2 ;;
  esac
done

entry=AGENTS.md
if [[ ! -f "$repo/$entry" && -f "$repo/CLAUDE.md" ]]; then
  entry=CLAUDE.md
fi
exec awk -f "$(dirname "$0")/check-contract.awk" -- "$repo" "$entry" "$@"
