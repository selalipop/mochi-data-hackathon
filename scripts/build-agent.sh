#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
AGENT_DIR="$ROOT_DIR/agent"
FLY_IMAGE_JSON="$ROOT_DIR/app/src/fly-image.json"

APP_NAME="mochi-machines-agent"
REGISTRY="registry.fly.io"

# Generate tag from git SHA or timestamp
if git rev-parse --short HEAD &> /dev/null; then
  TAG=$(git rev-parse --short HEAD)
else
  TAG=$(date +%Y%m%d-%H%M%S)
fi

IMAGE="$REGISTRY/$APP_NAME:$TAG"

echo "🔧 Building agent image: $IMAGE"

# Authenticate with Fly's Docker registry
echo "🔐 Authenticating with Fly registry..."
fly auth docker

# Build the image
echo "🏗️  Building Docker image..."
docker build -t "$IMAGE" "$AGENT_DIR"

# Push to Fly registry
echo "📤 Pushing to Fly registry..."
docker push "$IMAGE"

# Also tag and push as :latest
LATEST_IMAGE="$REGISTRY/$APP_NAME:latest"
echo "📤 Pushing :latest tag..."
docker tag "$IMAGE" "$LATEST_IMAGE"
docker push "$LATEST_IMAGE"

# Write to fly-image.json
echo "📝 Writing image reference to $FLY_IMAGE_JSON"
mkdir -p "$(dirname "$FLY_IMAGE_JSON")"
cat > "$FLY_IMAGE_JSON" << EOF
{
  "image": "$IMAGE"
}
EOF

echo ""
echo "✅ Done!"
echo "   Image: $IMAGE"
echo "   Latest: $LATEST_IMAGE"
echo "   Updated: $FLY_IMAGE_JSON"
echo ""
echo "   New machines will pull :latest automatically."
echo "   Commit fly-image.json for explicit version pinning."