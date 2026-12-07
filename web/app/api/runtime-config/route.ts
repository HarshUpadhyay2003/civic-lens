import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const fastapiUrl = (process.env.FASTAPI_URL?.trim() || "http://localhost:8000").replace(/\/+$/, "");
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY?.trim() || "";
  const rawMaxGeocode = Number(process.env.MAX_DAILY_GEOCODE_CALLS);
  const maxDailyGeocodeCalls =
    Number.isFinite(rawMaxGeocode) && rawMaxGeocode > 0 ? Math.floor(rawMaxGeocode) : 1500;
  const enableGoogleAuth =
    (process.env.ENABLE_GOOGLE_AUTH?.trim().toLowerCase() || "false") === "true";

  return NextResponse.json(
    {
      fastapiUrl,
      googleMapsApiKey,
      maxDailyGeocodeCalls,
      enableGoogleAuth,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
