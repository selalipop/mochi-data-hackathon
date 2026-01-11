FROM oven/bun:1 AS builder

WORKDIR /app

# Install dependencies
COPY package.json bun.lockb* ./
RUN bun install --frozen-lockfile

# Copy source and compile to standalone binary
COPY src ./src
COPY tsconfig.json ./
RUN bun build ./src/runner.ts --compile --outfile agent-runner

# Minimal runtime image
FROM debian:bookworm-slim

# Install ca-certificates for HTTPS, curl for healthchecks, tar/gzip for snapshots,
# Node.js for Claude Code CLI, Python for marimo, and Caddy for reverse proxy
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    tar \
    gzip \
    nodejs \
    npm \
    python3 \
    python3-pip \
    python3-venv \
    debian-keyring \
    debian-archive-keyring \
    apt-transport-https \
    gnupg && \
    # Install Caddy
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg && \
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list && \
    apt-get update && \
    apt-get install -y caddy && \
    rm -rf /var/lib/apt/lists/*

# Install Claude Code CLI globally (required by @anthropic-ai/claude-agent-sdk)
# Verify installation path matches pathToClaudeCodeExecutable in sdk-client.ts
RUN npm install -g @anthropic-ai/claude-code && \
    which claude && \
    claude --version

# Install marimo, uvicorn, FastAPI, and common data science packages
RUN pip3 install --break-system-packages \
    marimo \
    uvicorn \
    fastapi \
    numpy \
    pandas \
    matplotlib \
    plotly

# Create non-root user with home directory
RUN useradd -m -s /bin/bash user

# Create required directories
RUN mkdir -p /home/user/workspace \
    /home/user/notebooks \
    /home/user/dashboards \
    /home/user/data \
    /home/user/.claude && \
    chown -R user:user /home/user

# Copy the compiled binary
COPY --from=builder /app/agent-runner /usr/local/bin/agent-runner

# Copy marimo server script
COPY marimo_server.py /app/marimo_server.py

# Copy Caddyfile
COPY Caddyfile /app/Caddyfile

# Copy entrypoint script
COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

USER user
WORKDIR /home/user

# Default environment variables
# Note: Agent now runs on 9001, Caddy exposes 9000
ENV PORT=9001 \
    WORKSPACE_DIR=/home/user/workspace \
    NOTEBOOKS_DIR=/home/user/notebooks \
    DASHBOARDS_DIR=/home/user/dashboards \
    DATA_DIR=/home/user/data \
    MARIMO_PORT=8080 \
    MARIMO_HOST=0.0.0.0 \
    ALLOWED_TOOLS=Read,Write,Bash,Glob,Grep

EXPOSE 9000

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:9000/health || exit 1

CMD ["/app/entrypoint.sh"]
