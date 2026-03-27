import { NextResponse } from "next/server";

/**
 * GET /api/config
 * Returns the Azure Maps key to the client (safely from env).
 */
export async function GET() {
  return NextResponse.json({
    azureMapsKey: process.env.AZURE_MAPS_KEY || "",
  });
}
