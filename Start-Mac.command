#!/bin/bash
cd "$(dirname "$0")" || exit 1
if [[ -d runtime ]]; then
  if [[ ! -x ./runtime/node || ! -x ./runtime/ccusage ]]; then
    echo "Incomplete portable app. Extract all files from the IamBoss ZIP and try again."
    read -r -p "Press Enter to close..."
    exit 1
  fi
  exec ./runtime/node src/server.mjs "$@"
fi
if ! command -v node >/dev/null; then
  echo "Install Node.js 20+ or download the portable macOS ZIP from Releases."
  read -r -p "Press Enter to close..."
  exit 1
fi
exec node src/server.mjs "$@"
