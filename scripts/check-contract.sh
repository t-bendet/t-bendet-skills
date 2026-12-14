#!/usr/bin/env bash
set -eu

if (( $# == 0 )); then
  echo "usage: check-contract.sh <repo> [skill...]" >&2
  exit 2
fi
repo=$1
shift
[[ -d "$repo" ]] || { echo "no such repo: $repo" >&2; exit 2; }

entry=AGENTS.md
if [[ ! -f "$repo/$entry" && -f "$repo/CLAUDE.md" ]]; then
  entry=CLAUDE.md
fi
scripts=$(dirname "$0")
exec awk -f "$scripts/guides.awk" -f "$scripts/check-contract.awk" -- "$repo" "$entry" "$@"
