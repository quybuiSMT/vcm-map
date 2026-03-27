import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const METADATA_DIR = path.resolve(process.cwd(), "../../data/metadata");

/**
 * GET /api/metadata
 * Returns list of all saved area metadata.
 */
export async function GET() {
  try {
    await fs.mkdir(METADATA_DIR, { recursive: true });
    const files = await fs.readdir(METADATA_DIR);
    const areas = [];

    for (const file of files) {
      if (file.endsWith(".json")) {
        const content = await fs.readFile(path.join(METADATA_DIR, file), "utf-8");
        try {
          areas.push(JSON.parse(content));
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

/**
 * POST /api/metadata
 * Save area metadata.
 */
export async function POST(request) {
  try {
    const metadata = await request.json();
    await fs.mkdir(METADATA_DIR, { recursive: true });

    const filename = `${metadata.name || "area"}_${Date.now()}.json`;
    await fs.writeFile(
      path.join(METADATA_DIR, filename),
      JSON.stringify(metadata, null, 2),
      "utf-8"
    );

    return NextResponse.json({ success: true, filename });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
