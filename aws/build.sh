#!/usr/bin/env bash
# Builds the Lambda folders (installs production dependencies for Linux x64, the Lambda platform).
# Run from the repo root:  bash aws/build.sh      Output: aws/*-build (git-ignored).
set -euo pipefail
cd "$(dirname "$0")"
export npm_config_platform=linux npm_config_arch=x64 npm_config_libc=glibc   # ffmpeg-static downloads the matching binary
for fn in screenshot transcode ads; do
  rm -rf "$fn-build"; mkdir "$fn-build"
  cp "$fn/package.json" "$fn"/*.js "$fn-build/"
  [ -f "$fn/package-lock.json" ] && cp "$fn/package-lock.json" "$fn-build/"
  (cd "$fn-build" && if [ -f package-lock.json ]; then npm ci --omit=dev --no-audit --no-fund; else npm install --omit=dev --no-audit --no-fund; fi)
  du -sh "$fn-build"
done

# ---- mcp (MCP tool groups on AWS): the Supabase edge function code, unchanged, plus the Deno program that runs it.
# Which groups ship is the GROUPS list below. Adding one here only uploads its code; nothing sends it traffic until the
# `mcp` router is given its address (MCP_GROUP_URLS), so a group can be built and deployed while it stays switched off.
DENO_VERSION=2.1.4   # the version Supabase's edge runtime reports, so behaviour matches
GROUPS_TO_SHIP="mcp-ads mcp-plan mcp-social mcp-studio mcp-code mcp-money mcp-housing mcp-multi mcp ai-chat handle-whatsapp-reply launch-wa"   # "mcp" is the router every AI app talks to; the last three are the chat/approve-plan brain and the WhatsApp functions
rm -rf mcp-build; mkdir -p mcp-build/app
cp mcp/bootstrap mcp/runtime.ts mcp-build/
cp mcp/deno.json mcp/edge-runtime-stub.ts mcp-build/app/
if [ ! -x ".deno-cache/deno" ]; then
  mkdir -p .deno-cache
  curl -fsSL "https://github.com/denoland/deno/releases/download/v${DENO_VERSION}/deno-x86_64-unknown-linux-gnu.zip" -o .deno-cache/deno.zip
  (cd .deno-cache && unzip -oq deno.zip && rm deno.zip)
fi
cp .deno-cache/deno mcp-build/deno
cp -r ../supabase/functions/_shared mcp-build/app/_shared
for g in $GROUPS_TO_SHIP; do cp -r "../supabase/functions/$g" "mcp-build/app/$g"; done
# download every import once now, so the Lambda never needs the internet to start
for g in $GROUPS_TO_SHIP; do DENO_DIR="$PWD/mcp-build/deno-dir" .deno-cache/deno cache --no-lock --config mcp-build/app/deno.json "mcp-build/app/$g/index.ts"; done
cp mcp/warm-cache.ts mcp-build/warm-cache.ts
DENO_DIR="$PWD/mcp-build/deno-dir" .deno-cache/deno cache --no-lock --config mcp-build/app/deno.json mcp-build/warm-cache.ts   # downloads the AWS secrets client the runtime loads at start (a dynamic import is not cached by itself)
chmod +x mcp-build/deno mcp-build/bootstrap
du -sh mcp-build
