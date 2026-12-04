#!/usr/bin/env bash
# Build and deploy to Cloudflare Workers. Run it in WSL/Linux: OpenNext's build needs symlinks, which fail on Windows.
#   wsl -d Ubuntu -- bash scripts/cf-deploy.sh
# Builds the committed cloudflare-deploy branch in a Linux-side clone (Windows node_modules have the wrong binaries).
set -euo pipefail
SRC="$(cd "$(dirname "$0")/.." && pwd)"
N=~/.local/node22
if [ ! -x "$N/bin/node" ]; then
  mkdir -p "$N" && cd "$N"
  curl -fsSL https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt | grep 'linux-x64.tar.xz$' > sum.txt
  F=$(awk '{print $2}' sum.txt)
  curl -fsSLO "https://nodejs.org/dist/latest-v22.x/$F"
  sha256sum -c sum.txt
  tar -xJf "$F" --strip-components=1
fi
export PATH="$N/bin:$PATH"
W=~/creatorflow-cf
if [ -d "$W/.git" ]; then git -C "$W" fetch -q "$SRC" cloudflare-deploy && git -C "$W" reset -q --hard FETCH_HEAD
else git clone -q -b cloudflare-deploy "$SRC" "$W"; fi
cd "$W"
npm ci --no-audit --no-fund 2>&1 | tail -3
# NEXT_PUBLIC_* values are baked into the browser bundle here, so they must match wrangler.jsonc's vars
export CF_BUILD=1 DEMO_MODE=false NEXT_PUBLIC_DEMO_MODE=false NEXT_TELEMETRY_DISABLED=1 \
  NEXT_PUBLIC_APP_URL=https://creatorflow.gaurav457th.workers.dev
npx opennextjs-cloudflare build 2>&1 | tail -25
npx opennextjs-cloudflare deploy
