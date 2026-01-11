#!/bin/bash
set -e

echo "[Entrypoint] Starting Mochi Agent with Marimo sidecar..."

# Ensure directories exist
mkdir -p /home/user/dashboards
mkdir -p /home/user/notebooks
mkdir -p /home/user/workspace

# Start marimo server in background
echo "[Entrypoint] Starting marimo server on port ${MARIMO_PORT:-8080}..."
python3 /app/marimo_server.py &
MARIMO_PID=$!

# Give marimo a moment to start
sleep 2

# Check if marimo started successfully
if ! kill -0 $MARIMO_PID 2>/dev/null; then
    echo "[Entrypoint] ERROR: Marimo server failed to start"
    exit 1
fi
echo "[Entrypoint] Marimo server started (PID: $MARIMO_PID)"

# Start agent runner in background on port 9001
# Note: We explicitly set PORT=9001 to override Fly's PORT=9000
echo "[Entrypoint] Starting agent runner on port 9001..."
PORT=9001 agent-runner &
AGENT_PID=$!

# Give agent a moment to start
sleep 2

# Check if agent started successfully
if ! kill -0 $AGENT_PID 2>/dev/null; then
    echo "[Entrypoint] ERROR: Agent runner failed to start"
    exit 1
fi
echo "[Entrypoint] Agent runner started (PID: $AGENT_PID)"

# Start caddy in foreground (handles health checks on port 9000)
echo "[Entrypoint] Starting Caddy reverse proxy on port 9000..."
exec caddy run --config /app/Caddyfile --adapter caddyfile
