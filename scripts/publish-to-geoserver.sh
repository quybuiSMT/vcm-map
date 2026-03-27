#!/bin/sh
# ============================================================
# publish-to-geoserver.sh
# Publishes GeoTIFF files to GeoServer via REST API.
#
# Usage:
#   ./scripts/publish-to-geoserver.sh [area_name]
#
# If area_name is omitted, publishes ALL areas.
# GeoServer must be running at localhost:8080
# ============================================================

set -e

GEOSERVER_URL="${GEOSERVER_URL:-http://localhost:8080/geoserver}"
GEOSERVER_USER="${GEOSERVER_USER:-admin}"
GEOSERVER_PASS="${GEOSERVER_PASS:-geoserver}"
WORKSPACE="satellite"

# Path to GeoTIFF data inside GeoServer container
GEOSERVER_DATA_PATH="file:geotiff_data"

# Local data path (for scanning available areas)
LOCAL_GEOTIFF_DIR="$(cd "$(dirname "$0")/.." && pwd)/data/geotiff"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

log_info()  { echo "${GREEN}[INFO]${NC} $1"; }
log_warn()  { echo "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo "${RED}[ERROR]${NC} $1"; }
log_step()  { echo "${CYAN}[STEP]${NC} $1"; }

# Wait for GeoServer to be ready
wait_for_geoserver() {
    log_info "Waiting for GeoServer to be ready..."
    local max_attempts=30
    local attempt=0
    while [ $attempt -lt $max_attempts ]; do
        if curl -sf "${GEOSERVER_URL}/web/" > /dev/null 2>&1; then
            log_info "GeoServer is ready!"
            return 0
        fi
        attempt=$((attempt + 1))
        echo -n "."
        sleep 2
    done
    echo ""
    log_error "GeoServer not ready after ${max_attempts} attempts."
    return 1
}

# Create workspace if not exists
create_workspace() {
    log_step "Creating workspace '${WORKSPACE}'..."
    
    local status=$(curl -s -o /dev/null -w "%{http_code}" \
        -u "${GEOSERVER_USER}:${GEOSERVER_PASS}" \
        "${GEOSERVER_URL}/rest/workspaces/${WORKSPACE}.json")
    
    if [ "$status" = "200" ]; then
        log_info "Workspace '${WORKSPACE}' already exists."
        return 0
    fi

    curl -sf \
        -u "${GEOSERVER_USER}:${GEOSERVER_PASS}" \
        -H "Content-Type: application/json" \
        -d "{\"workspace\":{\"name\":\"${WORKSPACE}\"}}" \
        "${GEOSERVER_URL}/rest/workspaces" > /dev/null

    log_info "✅ Workspace '${WORKSPACE}' created."
}

# Publish a single GeoTIFF file
publish_geotiff() {
    local area_name="$1"
    local zoom_level="$2"
    local tif_filename="merged_z${zoom_level}.tif"
    local store_name="${area_name}_z${zoom_level}"
    local layer_name="${store_name}"

    # Path inside GeoServer container
    local geoserver_file_path="${GEOSERVER_DATA_PATH}/${area_name}/${tif_filename}"

    log_step "Publishing: ${area_name} zoom ${zoom_level}"
    log_info "  Store: ${store_name}"
    log_info "  File: ${geoserver_file_path}"

    # Check if store already exists
    local status=$(curl -s -o /dev/null -w "%{http_code}" \
        -u "${GEOSERVER_USER}:${GEOSERVER_PASS}" \
        "${GEOSERVER_URL}/rest/workspaces/${WORKSPACE}/coveragestores/${store_name}.json")

    if [ "$status" = "200" ]; then
        log_warn "  Store '${store_name}' already exists. Updating..."
        # Delete existing store and recreate
        curl -sf \
            -u "${GEOSERVER_USER}:${GEOSERVER_PASS}" \
            -X DELETE \
            "${GEOSERVER_URL}/rest/workspaces/${WORKSPACE}/coveragestores/${store_name}?recurse=true" > /dev/null 2>&1 || true
    fi

    # Create coverage store
    curl -sf \
        -u "${GEOSERVER_USER}:${GEOSERVER_PASS}" \
        -H "Content-Type: application/json" \
        -d "{
            \"coverageStore\": {
                \"name\": \"${store_name}\",
                \"workspace\": \"${WORKSPACE}\",
                \"type\": \"GeoTIFF\",
                \"enabled\": true,
                \"url\": \"${geoserver_file_path}\"
            }
        }" \
        "${GEOSERVER_URL}/rest/workspaces/${WORKSPACE}/coveragestores" > /dev/null

    # Create coverage (layer)
    curl -sf \
        -u "${GEOSERVER_USER}:${GEOSERVER_PASS}" \
        -H "Content-Type: application/json" \
        -d "{
            \"coverage\": {
                \"name\": \"${layer_name}\",
                \"title\": \"${area_name} Satellite Z${zoom_level}\",
                \"nativeCRS\": \"EPSG:4326\",
                \"srs\": \"EPSG:4326\",
                \"enabled\": true
            }
        }" \
        "${GEOSERVER_URL}/rest/workspaces/${WORKSPACE}/coveragestores/${store_name}/coverages" > /dev/null

    log_info "  ✅ Published layer: ${WORKSPACE}:${layer_name}"
}

# Publish all GeoTIFFs for an area
publish_area() {
    local area_name="$1"
    local area_dir="${LOCAL_GEOTIFF_DIR}/${area_name}"

    if [ ! -d "$area_dir" ]; then
        log_error "Area directory not found: ${area_dir}"
        return 1
    fi

    log_info "Publishing area: ${area_name}"

    local published=0
    for tif_file in "${area_dir}"/merged_z*.tif; do
        if [ ! -f "$tif_file" ]; then
            continue
        fi

        local zoom_level=$(basename "$tif_file" .tif | sed 's/merged_z//')
        publish_geotiff "$area_name" "$zoom_level"
        published=$((published + 1))
    done

    if [ $published -eq 0 ]; then
        log_warn "No GeoTIFF files found for area '${area_name}'. Run create-geotiff.sh first."
        return 1
    fi

    log_info "✅ Area '${area_name}': ${published} layers published."
}

# ============================================================
# Main
# ============================================================

wait_for_geoserver

create_workspace

if [ -n "$1" ]; then
    publish_area "$1"
else
    log_info "Publishing all areas..."
    for area_path in "${LOCAL_GEOTIFF_DIR}"/*/; do
        if [ -d "$area_path" ]; then
            area_name=$(basename "$area_path")
            publish_area "$area_name" || true
        fi
    done
fi

echo ""
log_info "🎉 Publishing complete!"
log_info "WMS endpoint: ${GEOSERVER_URL}/${WORKSPACE}/wms"
log_info "Test: ${GEOSERVER_URL}/${WORKSPACE}/wms?service=WMS&request=GetCapabilities"
