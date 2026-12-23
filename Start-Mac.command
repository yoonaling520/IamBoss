#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then
  echo "Node.js 20+ is required. Run from Terminal if using a shell-managed Node."
  read -r -p "Press Enter to close..."
  exit 1
fi
node src/server.mjs
