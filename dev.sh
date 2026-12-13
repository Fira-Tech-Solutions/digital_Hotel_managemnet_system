#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PIDS=()

cleanup() {
  echo ""
  echo "Stopping all services..."
  for pid in "${PIDS[@]:-}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null || true
}

trap cleanup EXIT INT TERM

# 1. Ensure PostgreSQL container is running
if command -v docker >/dev/null 2>&1; then
  echo "Checking PostgreSQL container (adama_hotel_db)..."
  docker compose -f "$ROOT_DIR/db/docker-compose.yml" up -d
fi

# Detect LAN IP for local-network testing
LAN_IP=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") {print $(i+1); exit}}' || true)

echo "============================================================"
echo "  Adama Hotel Digital Platform — Dev Stack"
echo "============================================================"
echo "  API:        http://localhost:4000  (LAN: http://${LAN_IP:-localhost}:4000)"
echo "  Admin:      http://localhost:3000  (LAN: http://${LAN_IP:-localhost}:3000)"
echo "  Guest Menu: http://localhost:3001  (LAN: http://${LAN_IP:-localhost}:3001)"
echo "  Portfolio:  http://localhost:3002  (LAN: http://${LAN_IP:-localhost}:3002)"
echo "============================================================"
echo "  Press Ctrl+C to stop all services."
echo ""

npm --prefix "$ROOT_DIR/api" run dev &
PIDS+=($!)

npm --prefix "$ROOT_DIR/admin" run dev &
PIDS+=($!)

npm --prefix "$ROOT_DIR/menu" run dev &
PIDS+=($!)

npm --prefix "$ROOT_DIR/portifolio" run dev &
PIDS+=($!)

wait
