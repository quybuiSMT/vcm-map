#!/bin/sh
# ============================================================
# setup-all.sh
# Full pipeline: Create GeoTIFFs from downloaded tiles → Publish to GeoServer
#
# Usage (from project root):
#   ./scripts/setup-all.sh [area_name]
# ============================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
COMPOSE_FILE="${PROJECT_ROOT}/docker/geoserver/docker-compose.yml"

GREEN='\033[0;32m'
CYAN='\033[0;36m'
NC='\033[0m'

echo "${CYAN}========================================${NC}"
echo "${CYAN}  Satellite Map Pipeline${NC}"
echo "${CYAN}========================================${NC}"
echo ""

AREA_ARG=""
if [ -n "$1" ]; then
    AREA_ARG="$1"
    echo "${GREEN}[INFO]${NC} Processing area: ${AREA_ARG}"
else
    echo "${GREEN}[INFO]${NC} Processing ALL areas"
fi

echo ""

# Step 1: Create GeoTIFFs using GDAL Docker container
echo "${CYAN}[STEP 1/3]${NC} Creating GeoTIFF files from tiles..."
if [ -n "$AREA_ARG" ]; then
    docker compose -f "$COMPOSE_FILE" run --rm gdal sh /scripts/create-geotiff.sh "$AREA_ARG"
else
    docker compose -f "$COMPOSE_FILE" run --rm gdal sh /scripts/create-geotiff.sh
fi

echo ""

# Step 2: Ensure GeoServer is running
echo "${CYAN}[STEP 2/3]${NC} Starting GeoServer..."
docker compose -f "$COMPOSE_FILE" up -d geoserver

echo ""

# Step 3: Publish to GeoServer
echo "${CYAN}[STEP 3/3]${NC} Publishing to GeoServer..."
if [ -n "$AREA_ARG" ]; then
    sh "$SCRIPT_DIR/publish-to-geoserver.sh" "$AREA_ARG"
else
    sh "$SCRIPT_DIR/publish-to-geoserver.sh"
fi

echo ""
echo "${CYAN}========================================${NC}"
echo "${GREEN}  ✅ Pipeline complete!${NC}"
echo "${CYAN}========================================${NC}"
echo ""
echo "  GeoServer:  http://localhost:8080/geoserver"
echo "  WMS:        http://localhost:8080/geoserver/satellite/wms"
echo "  Map Viewer: http://localhost:3001"
echo ""
