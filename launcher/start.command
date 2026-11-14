#!/bin/sh
# Evac offline launcher for macOS and Linux. Double-click it, or run: sh start.command
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is needed to run Evac offline. Install it from https://nodejs.org (one time, then no internet is needed)."
  exit 1
fi
node serve.mjs
