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

# Install ca-certificates for HTTPS, curl for healthchecks, and tar/gzip for snapshots
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    tar \
    gzip && \
    rm -rf /var/lib/apt/lists/*

# Create non-root user with home directory
RUN useradd -m -s /bin/bash user

# Create required directories
RUN mkdir -p /home/user/workspace \
    /home/user/notebooks \
    /home/user/data \
    /home/user/.claude && \
    chown -R user:user /home/user

USER user
WORKDIR /home/user

# Copy the compiled binary
COPY --from=builder /app/agent-runner /usr/local/bin/agent-runner

# Default environment variables
ENV PORT=9000 \
    WORKSPACE_DIR=/home/user/workspace \
    NOTEBOOKS_DIR=/home/user/notebooks \
    DATA_DIR=/home/user/data \
    ALLOWED_TOOLS=Read,Write,Bash,Glob,Grep

EXPOSE 9000

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:9000/health || exit 1

CMD ["agent-runner"]
