import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const METADATA_DIR = path.resolve(process.cwd(), "../../data/metadata");

/**
 * GET /api/areas
 * Returns list of all saved area metadata from the tile-downloader.
 */
export async function GET() {
  try {
    await fs.mkdir(METADATA_DIR, { recursive: true });
    const files = await fs.readdir(METADATA_DIR);
    const areas = [];

    for (const file of files) {
      if (file.endsWith(".json")) {
        try {
          const content = await fs.readFile(
            path.join(METADATA_DIR, file),
            "utf-8"
          );
          const data = JSON.parse(content);
          // Return only essential info (not full tile list)
          areas.push({
            name: data.name,
            center: data.center,
            polygon: data.polygon,
            zoomLevels: data.zoomLevels,
            totalTiles: data.totalTiles,
            downloadedAt: data.downloadedAt,
            directory: data.directory,
            geojson: data.geojson,
          });
        } catch {
          // skip invalid JSON
        }
      }
    }

    // Sort by date descending
    areas.sort(
      (a, b) => new Date(b.downloadedAt || 0) - new Date(a.downloadedAt || 0)
    );

    return NextResponse.json({ areas });
  } catch (err) {
    return NextResponse.json({ areas: [], error: err.message });
  }
}
