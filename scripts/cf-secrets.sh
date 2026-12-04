#!/usr/bin/env bash
# Copy the app's secrets from .env.local to the Cloudflare Worker without printing them.
#   wsl -d Ubuntu -- bash scripts/cf-secrets.sh
# Empty keys are skipped, so fill MONGODB_URI / GEMINI_API_KEY in .env.local later and run this again.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="$HOME/.local/node22/bin:$PATH"
cd ~/creatorflow-cf
node -e '
  const fs = require("fs")
  const env = Object.fromEntries(fs.readFileSync(process.argv[1], "utf8").split(/\r?\n/)
    .map(l => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2].trim().replace(/^"(.*)"$/, "$1")]))
  // Auth.js v5 reads AUTH_SECRET; .env.local calls it NEXTAUTH_SECRET
  const out = { AUTH_SECRET: env.NEXTAUTH_SECRET }
  for (const k of ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "MONGODB_URI", "GEMINI_API_KEY", "YOUTUBE_API_KEY"]) out[k] = env[k]
  for (const k of Object.keys(out)) if (!out[k]) delete out[k]
  if (!out.AUTH_SECRET || !out.GOOGLE_CLIENT_ID || !out.GOOGLE_CLIENT_SECRET) { console.error("NEXTAUTH_SECRET and GOOGLE_CLIENT_ID/SECRET must be set in .env.local"); process.exit(1) }
  console.error("Uploading: " + Object.keys(out).join(", "))
  process.stdout.write(JSON.stringify(out))
' "$ROOT/.env.local" | npx wrangler secret bulk 2>&1 | tail -4
