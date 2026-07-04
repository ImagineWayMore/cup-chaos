#!/bin/sh
# Keeps the Cloudflare quick tunnel alive.
# --protocol http2: TCP transport — far more stable than QUIC on home
# networks whose routers drop long-lived UDP (which kills the tunnel).
# If the process still dies, restart it; note the public URL changes.
cd "$(dirname "$0")/.."
while true; do
  ./bin/cloudflared tunnel --no-autoupdate --protocol http2 --url "http://localhost:${PORT:-3004}"
  echo ""
  echo "⚠️  Tunnel exited — restarting in 3s. The public URL WILL change; watch the banner above."
  sleep 3
done
