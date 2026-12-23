#!/bin/sh
# Fetch and build only the audited release. Run from the benchmark directory.
set -eu
cd "$(dirname "$0")"
rev=4b0e3ddc6c73af0b459caa40fd64be18fc4fa4dc
if [ ! -e .certifier ]; then
  git init --quiet .certifier
  git -C .certifier remote add origin https://github.com/scales-baby/mcp-connector-certifier.git
  GIT_TERMINAL_PROMPT=0 git -C .certifier fetch --quiet --depth=1 origin "$rev"
  git -C .certifier checkout --quiet --detach FETCH_HEAD
fi
cd .certifier
test "$(git rev-parse HEAD)" = "$rev"
git diff --exit-code --quiet HEAD --
export npm_config_cache="$PWD/.npmcache"
npm ci --ignore-scripts --no-audit --no-fund --no-update-notifier
npm run build
node dist/cli.js --version
