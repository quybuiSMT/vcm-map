import fs from "fs/promises";
import path from "path";
import { getTilesInPolygon } from "../../lib/tileUtils";

const GEOTIFF_DIR = path.resolve(process.cwd(), "../../data/geotiff");
const METADATA_DIR = path.resolve(process.cwd(), "../../data/metadata");

/**
 * POST /api/tiles
 * Download satellite tiles for a polygon at given zoom levels.
 *
 * Body: { polygon: [[lon,lat]...], zoomLevels: [16,17,...], name: "area1" }
 * Response: Server-Sent Events stream with progress updates.
 */
export async function POST(request) {
  const azureMapsKey = process.env.AZURE_MAPS_KEY;
  if (!azureMapsKey) {
    return new Response(
      JSON.stringify({ error: "AZURE_MAPS_KEY is not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { polygon, zoomLevels, name } = body;

  if (!polygon || !zoomLevels || zoomLevels.length === 0) {
    return new Response(
      JSON.stringify({ error: "Missing polygon or zoomLevels" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Calculate all tiles
  const allTiles = [];
  for (const zoom of zoomLevels) {
    const tiles = getTilesInPolygon(polygon, zoom);
    allTiles.push(...tiles);
  }

  const totalTiles = allTiles.length;
  if (totalTiles === 0) {
    return new Response(
      JSON.stringify({ error: "No tiles found in polygon area" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Create output directories
  const safeName = (name || "area").replace(/[^a-zA-Z0-9_-]/g, "_");
  const areaDir = path.join(GEOTIFF_DIR, safeName);
  await fs.mkdir(areaDir, { recursive: true });
  await fs.mkdir(METADATA_DIR, { recursive: true });

  // Stream response with SSE
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data) => {
        controller.enqueue(encoder.encode(`data:${JSON.stringify(data)}\n\n`));
      };

      let downloadedCount = 0;
      let failedCount = 0;
      const tileMetadata = [];

      // Download tiles in batches
      const BATCH_SIZE = 5;

      for (let i = 0; i < allTiles.length; i += BATCH_SIZE) {
        const batch = allTiles.slice(i, i + BATCH_SIZE);

        const results = await Promise.allSettled(
          batch.map(async (tile) => {
            const { tileX, tileY, zoom, quadKey, bounds } = tile;

            // Azure Maps satellite tile URL (Render v2)
            const url = `https://atlas.microsoft.com/map/tile?api-version=2022-08-01&tilesetId=microsoft.imagery&zoom=${zoom}&x=${tileX}&y=${tileY}&subscription-key=${azureMapsKey}`;

            try {
              const resp = await fetch(url);
              if (!resp.ok) {
                throw new Error(`HTTP ${resp.status}`);
              }

              const arrayBuffer = await resp.arrayBuffer();
              const buffer = Buffer.from(arrayBuffer);

              // Save tile as PNG
              const zoomDir = path.join(areaDir, `z${zoom}`);
              await fs.mkdir(zoomDir, { recursive: true });
              const tileFilename = `${tileX}_${tileY}.png`;
              await fs.writeFile(path.join(zoomDir, tileFilename), buffer);

              tileMetadata.push({
                zoom,
                tileX,
                tileY,
                quadKey,
                bounds,
                file: `z${zoom}/${tileFilename}`,
                size: buffer.length,
              });

              return true;
            } catch (err) {
              failedCount++;
              return false;
            }
          })
        );

        downloadedCount += batch.length;
        send({
          type: "progress",
          current: downloadedCount,
          total: totalTiles,
          failed: failedCount,
        });
      }

      // Calculate center of polygon
      let centerLon = 0,
        centerLat = 0;
      for (const [lon, lat] of polygon) {
        centerLon += lon;
        centerLat += lat;
      }
      centerLon /= polygon.length;
      centerLat /= polygon.length;

      // Save metadata
      const metadata = {
        name: safeName,
        polygon: polygon,
        center: [centerLon, centerLat],
        zoomLevels: zoomLevels,
        totalTiles: tileMetadata.length,
        failedTiles: failedCount,
        downloadedAt: new Date().toISOString(),
        directory: safeName,
        tiles: tileMetadata,
        // GeoJSON feature for this area
        geojson: {
          type: "Feature",
          properties: {
            name: safeName,
            downloadedAt: new Date().toISOString(),
            zoomLevels: zoomLevels,
            totalTiles: tileMetadata.length,
          },
          geometry: {
            type: "Polygon",
            coordinates: [polygon],
          },
        },
      };

      const metaFilename = `${safeName}_${Date.now()}.json`;
      await fs.writeFile(
        path.join(METADATA_DIR, metaFilename),
        JSON.stringify(metadata, null, 2),
        "utf-8"
      );

      send({
        type: "complete",
        total: totalTiles,
        downloaded: tileMetadata.length,
        failed: failedCount,
        metadata: metadata,
      });

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
