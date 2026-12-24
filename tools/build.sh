#!/bin/sh
# Arma todo: motor 3D → docs/index.html. La primera vez: (cd src3d && npm install)
set -e; cd "$(dirname "$0")/.."
(cd src3d && npx esbuild src/main.js --bundle --minify --charset=utf8 --outfile=../assets/built/game3d.js --log-level=warning)
python3 -I tools/build.py
