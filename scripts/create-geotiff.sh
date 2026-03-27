#!/bin/sh
# ============================================================
# create-geotiff.sh
# Merges downloaded PNG satellite tiles into georeferenced GeoTIFF files.
# Designed to run inside the GDAL Docker container.
#
# Usage (from project root):
#   docker compose -f docker/geoserver/docker-compose.yml run --rm gdal sh /scripts/create-geotiff.sh [area_name]
#
# If area_name is omitted, processes ALL areas in /data/geotiff/
# ============================================================

set -e

DATA_DIR="/data"
GEOTIFF_DIR="${DATA_DIR}/geotiff"
METADATA_DIR="${DATA_DIR}/metadata"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log_info()  { echo "${GREEN}[INFO]${NC} $1"; }
log_warn()  { echo "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo "${RED}[ERROR]${NC} $1"; }

# Process a single area directory
process_area() {
    local area_name="$1"
    local area_dir="${GEOTIFF_DIR}/${area_name}"

    if [ ! -d "$area_dir" ]; then
        log_error "Area directory not found: ${area_dir}"
        return 1
    fi

    # Find the metadata file for this area
    local meta_file=""
    for f in "${METADATA_DIR}"/${area_name}*.json; do
        if [ -f "$f" ]; then
            meta_file="$f"
            break
        fi
    done

    if [ -z "$meta_file" ]; then
        log_error "No metadata file found for area: ${area_name}"
        return 1
    fi

    log_info "Processing area: ${area_name}"
    log_info "Metadata: ${meta_file}"

    # Process each zoom level directory
    for zoom_dir in "${area_dir}"/z*; do
        if [ ! -d "$zoom_dir" ]; then
            continue
        fi

        local zoom_level=$(basename "$zoom_dir" | sed 's/z//')
        local output_tif="${area_dir}/merged_z${zoom_level}.tif"

        log_info "  Processing zoom level ${zoom_level}..."

        # Count PNG files
        local png_count=$(ls -1 "${zoom_dir}"/*.png 2>/dev/null | wc -l)
        if [ "$png_count" -eq 0 ]; then
            log_warn "  No PNG files found in ${zoom_dir}, skipping."
            continue
        fi

        log_info "  Found ${png_count} tiles"

        # Create VRT (Virtual Raster) from tiles with georeferencing
        # We need to georeference each tile individually first
        local tmp_dir="${zoom_dir}/_tmp_georef"
        mkdir -p "$tmp_dir"

        # Parse tile bounds from metadata and georeference each tile
        # Use a simple approach: extract tile info from metadata JSON
        for png_file in "${zoom_dir}"/*.png; do
            local basename=$(basename "$png_file" .png)
            local tile_x=$(echo "$basename" | cut -d'_' -f1)
            local tile_y=$(echo "$basename" | cut -d'_' -f2)

            # Calculate tile bounds using tile math (Web Mercator)
            # n = 2^zoom
            local n=$(echo "2^${zoom_level}" | bc 2>/dev/null || python3 -c "print(2**${zoom_level})")
            
            # lon = tileX / n * 360 - 180
            # lat = atan(sinh(pi * (1 - 2 * tileY / n))) * 180 / pi
            local geo_info=$(python3 -c "
import math
n = $n
tx, ty = $tile_x, $tile_y

# NW corner
lon_min = tx / n * 360.0 - 180.0
lat_max = math.atan(math.sinh(math.pi * (1 - 2 * ty / n))) * 180.0 / math.pi

# SE corner
lon_max = (tx + 1) / n * 360.0 - 180.0
lat_min = math.atan(math.sinh(math.pi * (1 - 2 * (ty + 1) / n))) * 180.0 / math.pi

# pixel size
xres = (lon_max - lon_min) / 256.0
yres = (lat_max - lat_min) / 256.0

print(f'{lon_min} {xres} {lat_max} {yres}')
" 2>/dev/null)

            if [ -z "$geo_info" ]; then
                log_warn "  Could not compute bounds for tile ${basename}, skipping"
                continue
            fi

            local lon_min=$(echo "$geo_info" | awk '{print $1}')
            local xres=$(echo "$geo_info" | awk '{print $2}')
            local lat_max=$(echo "$geo_info" | awk '{print $3}')
            local yres=$(echo "$geo_info" | awk '{print $4}')

            # Georeference the PNG tile using gdal_translate
            gdal_translate -q \
                -of GTiff \
                -a_srs EPSG:4326 \
                -a_ullr "$lon_min" "$lat_max" "$(echo "$lon_min + 256 * $xres" | bc -l 2>/dev/null || python3 -c "print($lon_min + 256 * $xres)")" "$(echo "$lat_max - 256 * $yres" | bc -l 2>/dev/null || python3 -c "print($lat_max - 256 * $yres)")" \
                "$png_file" \
                "${tmp_dir}/${basename}.tif" 2>/dev/null
        done

        # Count georeferenced TIFFs
        local tif_count=$(ls -1 "${tmp_dir}"/*.tif 2>/dev/null | wc -l)
        if [ "$tif_count" -eq 0 ]; then
            log_warn "  No tiles were georeferenced, skipping merge."
            rm -rf "$tmp_dir"
            continue
        fi

        # Merge all georeferenced TIFFs into a single GeoTIFF
        log_info "  Merging ${tif_count} georeferenced tiles..."
        gdal_merge.py -q \
            -o "$output_tif" \
            -of GTiff \
            -co COMPRESS=JPEG \
            -co QUALITY=85 \
            -co TILED=YES \
            "${tmp_dir}"/*.tif

        # Add overviews for faster rendering
        gdaladdo -q "$output_tif" 2 4 8 2>/dev/null || true

        # Clean up temp files
        rm -rf "$tmp_dir"

        log_info "  ✅ Created: ${output_tif} ($(du -h "$output_tif" | awk '{print $1}'))"
    done

    log_info "✅ Area '${area_name}' processing complete!"
}

# ============================================================
# Main
# ============================================================
if [ -n "$1" ]; then
    # Process specific area
    process_area "$1"
else
    # Process all areas
    log_info "Processing all areas in ${GEOTIFF_DIR}..."
    for area_path in "${GEOTIFF_DIR}"/*/; do
        if [ -d "$area_path" ]; then
            area_name=$(basename "$area_path")
            process_area "$area_name"
        fi
    done
fi

log_info "🎉 All GeoTIFF creation complete!"
