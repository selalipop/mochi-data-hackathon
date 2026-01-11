#!/usr/bin/env python3
"""
Marimo ASGI server with dynamic directory support.

Serves marimo notebooks from a directory that auto-updates
when new notebooks are added. Includes health endpoint.
"""

import marimo
import uvicorn
import os
from fastapi import FastAPI
from fastapi.responses import JSONResponse, RedirectResponse

# Configuration from environment with full path defaults
DASHBOARDS_DIR = os.environ.get("DASHBOARDS_DIR", "/home/user/dashboards")
MARIMO_PORT = int(os.environ.get("MARIMO_PORT", "8080"))
MARIMO_HOST = os.environ.get("MARIMO_HOST", "0.0.0.0")

# Ensure dashboards directory exists
os.makedirs(DASHBOARDS_DIR, exist_ok=True)

# Create a marimo asgi app builder
server = (
    marimo.create_asgi_app()
    .with_dynamic_directory(path="/dashboard", directory=DASHBOARDS_DIR)
)

# Create a FastAPI app
app = FastAPI()

@app.get("/health")
async def health():
    return JSONResponse({"status": "ok", "service": "marimo"})

@app.get("/")
async def root():
    return RedirectResponse(url="/dashboard/")

# Mount marimo at root (after our routes)
app.mount("/", server.build())

if __name__ == "__main__":
    print(f"[Marimo] Starting server on {MARIMO_HOST}:{MARIMO_PORT}")
    print(f"[Marimo] Dashboards directory: {DASHBOARDS_DIR}")
    print(f"[Marimo] Health endpoint: /health")
    uvicorn.run(
        app,
        host=MARIMO_HOST,
        port=MARIMO_PORT,
        log_level="info"
    )
