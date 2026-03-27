import { NextResponse } from "next/server";

/**
 * GET /api/geoserver-status
 * Server-side proxy to check GeoServer health (avoids CORS issues in browser).
 */
export async function GET() {
  try {
    const resp = await fetch("http://localhost:8080/geoserver/web/", {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    // GeoServer returns 302 redirect on /web/ — that still means it's running
    const online = resp.status >= 200 && resp.status < 400;
    return NextResponse.json({ online });
  } catch {
    return NextResponse.json({ online: false });
  }
}
