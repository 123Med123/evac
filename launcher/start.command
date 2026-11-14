#!/bin/sh
# Evac offline launcher for macOS and Linux. Double-click it, or run: sh start.command
# Uses Node.js if it is installed, otherwise Python 3 (already on most Linux computers and on Macs with the developer tools).
cd "$(dirname "$0")" || exit 1
PORT="${PORT:-5180}"
if command -v node >/dev/null 2>&1; then
  node serve.mjs
elif command -v python3 >/dev/null 2>&1; then
  URL="http://localhost:$PORT/"
  echo "Evac is running (no internet needed). Open $URL in Chrome, Edge or Firefox. Press Ctrl+C to stop."
  (sleep 1; (command -v open >/dev/null 2>&1 && open "$URL") || (command -v xdg-open >/dev/null 2>&1 && xdg-open "$URL")) >/dev/null 2>&1 &
  python3 -m http.server "$PORT" --bind 127.0.0.1 --directory app
else
  echo "Evac needs Node.js (https://nodejs.org) or Python 3 (https://python.org) on this Mac/Linux computer. Install one of them once; after that no internet is needed."
  exit 1
fi
