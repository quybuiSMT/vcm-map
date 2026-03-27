/**
 * Azure Maps / Bing Maps Tile System Utilities
 * Based on: https://learn.microsoft.com/en-us/azure/azure-maps/zoom-levels-and-tile-grid
 *
 * Tile system uses Spherical Mercator projection (EPSG:3857)
 * Tile size: 256x256 pixels
 * Zoom levels: 1-19 for satellite imagery
 */

const TILE_SIZE = 256;
const MIN_LAT = -85.05112878;
const MAX_LAT = 85.05112878;
const MIN_LON = -180;
const MAX_LON = 180;

/**
 * Clips a value to the specified range.
 */
function clip(n, minValue, maxValue) {
  return Math.min(Math.max(n, minValue), maxValue);
}

/**
 * Returns the map dimensions (width, height) in pixels at a given zoom level.
 */
export function mapSize(zoom) {
  return TILE_SIZE << zoom; // 256 * 2^zoom
}

/**
 * Converts lat/long to pixel XY at given zoom level.
 */
export function latLongToPixelXY(lat, lon, zoom) {
  const latitude = clip(lat, MIN_LAT, MAX_LAT);
  const longitude = clip(lon, MIN_LON, MAX_LON);

  const x = (longitude + 180) / 360;
  const sinLat = Math.sin((latitude * Math.PI) / 180);
  const y = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);

  const size = mapSize(zoom);
  const pixelX = clip(x * size + 0.5, 0, size - 1) | 0;
  const pixelY = clip(y * size + 0.5, 0, size - 1) | 0;

  return { pixelX, pixelY };
}

/**
 * Converts pixel XY to lat/long at given zoom level.
 */
export function pixelXYToLatLong(pixelX, pixelY, zoom) {
  const size = mapSize(zoom);
  const x = clip(pixelX, 0, size - 1) / size - 0.5;
  const y = 0.5 - clip(pixelY, 0, size - 1) / size;

  const lat = 90 - (360 * Math.atan(Math.exp(-y * 2 * Math.PI))) / Math.PI;
  const lon = 360 * x;

  return { lat, lon };
}

/**
 * Converts lat/long to tile XY at given zoom level.
 */
export function latLongToTileXY(lat, lon, zoom) {
  const { pixelX, pixelY } = latLongToPixelXY(lat, lon, zoom);
  return {
    tileX: (pixelX / TILE_SIZE) | 0,
    tileY: (pixelY / TILE_SIZE) | 0,
  };
}

/**
 * Converts tile XY to QuadKey string.
 */
export function tileXYToQuadKey(tileX, tileY, zoom) {
  let quadKey = "";
  for (let i = zoom; i > 0; i--) {
    let digit = 0;
    const mask = 1 << (i - 1);
    if ((tileX & mask) !== 0) digit += 1;
    if ((tileY & mask) !== 0) digit += 2;
    quadKey += digit.toString();
  }
  return quadKey;
}

/**
 * Returns the lat/long bounding box of a tile.
 */
export function tileBounds(tileX, tileY, zoom) {
  const nw = pixelXYToLatLong(tileX * TILE_SIZE, tileY * TILE_SIZE, zoom);
  const se = pixelXYToLatLong(
    (tileX + 1) * TILE_SIZE - 1,
    (tileY + 1) * TILE_SIZE - 1,
    zoom
  );
  return {
    north: nw.lat,
    west: nw.lon,
    south: se.lat,
    east: se.lon,
  };
}

/**
 * Check if a point is inside a polygon using ray-casting algorithm.
 */
function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0],
      yi = polygon[i][1];
    const xj = polygon[j][0],
      yj = polygon[j][1];

    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Check if two rectangles overlap.
 */
function rectsOverlap(r1, r2) {
  return !(
    r1.east < r2.west ||
    r1.west > r2.east ||
    r1.south > r2.north ||
    r1.north < r2.south
  );
}

/**
 * Get all tiles that intersect with a polygon at a given zoom level.
 * Returns array of { tileX, tileY, quadKey, bounds }
 */
export function getTilesInPolygon(polygonCoords, zoom) {
  // polygonCoords: array of [lon, lat] (GeoJSON order)
  // Find bounding box of polygon
  let minLon = Infinity,
    maxLon = -Infinity;
  let minLat = Infinity,
    maxLat = -Infinity;

  for (const [lon, lat] of polygonCoords) {
    minLon = Math.min(minLon, lon);
    maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }

  // Get tile range
  const topLeft = latLongToTileXY(maxLat, minLon, zoom);
  const bottomRight = latLongToTileXY(minLat, maxLon, zoom);

  const tiles = [];
  const polyBounds = { north: maxLat, south: minLat, east: maxLon, west: minLon };

  for (let x = topLeft.tileX; x <= bottomRight.tileX; x++) {
    for (let y = topLeft.tileY; y <= bottomRight.tileY; y++) {
      const bounds = tileBounds(x, y, zoom);

      // Check if tile intersects polygon (simplified: check bbox overlap + center/corners in polygon)
      if (rectsOverlap(bounds, polyBounds)) {
        // More precise check: tile center or any polygon vertex in tile
        const centerLon = (bounds.west + bounds.east) / 2;
        const centerLat = (bounds.north + bounds.south) / 2;

        const tileInPoly = pointInPolygon(centerLon, centerLat, polygonCoords);
        const polyVertexInTile = polygonCoords.some(
          ([lon, lat]) =>
            lon >= bounds.west &&
            lon <= bounds.east &&
            lat >= bounds.south &&
            lat <= bounds.north
        );

        if (tileInPoly || polyVertexInTile) {
          tiles.push({
            tileX: x,
            tileY: y,
            zoom,
            quadKey: tileXYToQuadKey(x, y, zoom),
            bounds,
          });
        }
      }
    }
  }

  return tiles;
}

/**
 * Calculate area of polygon in square meters using Shoelace formula + earth radius.
 */
export function calculatePolygonArea(coords) {
  // coords: array of [lon, lat]
  const R = 6371000; // Earth radius in meters
  const toRad = (deg) => (deg * Math.PI) / 180;

  let area = 0;
  const n = coords.length;

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const lat1 = toRad(coords[i][1]);
    const lat2 = toRad(coords[j][1]);
    const dLon = toRad(coords[j][0] - coords[i][0]);

    area += dLon * (2 + Math.sin(lat1) + Math.sin(lat2));
  }

  area = Math.abs((area * R * R) / 2);
  return area;
}

/**
 * Format area with appropriate unit.
 */
export function formatArea(areaM2) {
  if (areaM2 >= 1_000_000) {
    return `${(areaM2 / 1_000_000).toFixed(2)} km²`;
  }
  if (areaM2 >= 10_000) {
    return `${(areaM2 / 10_000).toFixed(2)} ha`;
  }
  return `${areaM2.toFixed(0)} m²`;
}

/**
 * Estimate total tiles for a polygon across multiple zoom levels.
 */
export function estimateTileCount(polygonCoords, zoomLevels) {
  let total = 0;
  for (const z of zoomLevels) {
    total += getTilesInPolygon(polygonCoords, z).length;
  }
  return total;
}
