import { pool, initDatabase } from "../lib/db/index";
import { createOrUpdateReportInDb } from "../lib/db/reports";
import { Report } from "../types/report";

/**
 * Helper to generate lightweight, self-contained SVG thumbnail images as data URLs.
 */
function createSvgDataUrl(title: string, subtitle: string, bgColor: string, iconSymbol: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgColor}" />
        <stop offset="100%" stop-color="#022017" />
      </linearGradient>
    </defs>
    <rect width="320" height="240" fill="url(#g)" rx="16" />
    <circle cx="160" cy="95" r="44" fill="#ffffff" opacity="0.15" />
    <text x="160" y="108" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="40" fill="#ffffff" text-anchor="middle">${iconSymbol}</text>
    <text x="160" y="165" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="16" font-weight="bold" fill="#ffffff" text-anchor="middle">${title}</text>
    <text x="160" y="190" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="12" fill="#d7f8e9" opacity="0.85" text-anchor="middle">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const DEMO_REPORTS: Report[] = [
  {
    id: "DEMO-GN-001",
    category: "overflowing-bin",
    categoryLabel: "Overflowing Bin",
    status: "REPORTED",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 23.197312,
    longitude: 72.628945,
    gpsAccuracyMeters: 3.4,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    capturedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    submittedAt: new Date(Date.now() - 3600000 * 2 + 5000).toISOString(),
    image: createSvgDataUrl("Infocity Commercial Area", "Overflowing Municipal Bin #12", "#176b4d", "🗑️"),
  },
  {
    id: "DEMO-GN-002",
    category: "scattered-waste",
    categoryLabel: "Scattered Waste",
    status: "NEW",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 23.223841,
    longitude: 72.651230,
    gpsAccuracyMeters: 4.1,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    capturedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    submittedAt: new Date(Date.now() - 3600000 * 4 + 4200).toISOString(),
    image: createSvgDataUrl("Sector 11 Swarnim Park", "Plastic litter along footpath", "#186c3d", "🍂"),
  },
  {
    id: "DEMO-GN-003",
    category: "garbage-accumulation",
    categoryLabel: "Garbage Accumulation",
    status: "VALIDATED",
    userConfirmed: true,
    groupedCount: 2,
    latitude: 23.218520,
    longitude: 72.639415,
    gpsAccuracyMeters: 2.8,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: new Date(Date.now() - 3600000 * 6).toISOString(),
    capturedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    submittedAt: new Date(Date.now() - 3600000 * 6 + 6100).toISOString(),
    image: createSvgDataUrl("Mahatma Mandir West", "Commercial waste pile near gate 3", "#176b4d", "📦"),
  },
  {
    id: "DEMO-AHM-004",
    category: "dirty-public-area",
    categoryLabel: "Dirty Public Area",
    status: "REPORTED",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 23.042510,
    longitude: 72.571420,
    gpsAccuracyMeters: 5.0,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: new Date(Date.now() - 3600000 * 8).toISOString(),
    capturedAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    submittedAt: new Date(Date.now() - 3600000 * 8 + 3800).toISOString(),
    image: createSvgDataUrl("Sabarmati Riverfront", "Food stall debris on promenade", "#2d5a43", "🧹"),
  },
  {
    id: "DEMO-GN-005",
    category: "open-dumping",
    categoryLabel: "Open Dumping",
    status: "REPORTED",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 23.238450,
    longitude: 72.645510,
    gpsAccuracyMeters: 3.2,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
    capturedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    submittedAt: new Date(Date.now() - 3600000 * 12 + 5400).toISOString(),
    image: createSvgDataUrl("Sector 21 Market Lane", "Construction & garden debris", "#18352b", "⚠️"),
  },
  {
    id: "DEMO-GN-006",
    category: "missed-collection",
    categoryLabel: "Missed Collection",
    status: "NEW",
    userConfirmed: true,
    groupedCount: 1,
    latitude: null, // Demonstration unmapped report
    longitude: null,
    gpsAccuracyMeters: null,
    locationSource: "manual_pin",
    locationStatus: "UNAVAILABLE",
    positionTimestamp: null,
    capturedAt: new Date(Date.now() - 3600000 * 16).toISOString(),
    submittedAt: new Date(Date.now() - 3600000 * 16 + 2100).toISOString(),
    image: createSvgDataUrl("Sector 6 Residential", "Door-to-door morning route missed", "#176b4d", "🚛"),
  },
];

async function seedDemoReports() {
  const isClearOnly = process.argv.includes("--clear");

  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — DEMO REPORTS SEED / MANAGEMENT UTILITY");
  console.log("================================================================================");

  await initDatabase();

  const client = await pool.connect();
  try {
    const demoIds = DEMO_REPORTS.map((r) => r.id);

    if (isClearOnly) {
      console.log(`\nRemoving ${demoIds.length} demo reports from PostgreSQL...`);
      const deleteResult = await client.query("DELETE FROM reports WHERE id = ANY($1);", [demoIds]);
      console.log(`✔ Successfully removed ${deleteResult.rowCount} demo report(s).`);
      return;
    }

    console.log(`\nSeeding ${DEMO_REPORTS.length} demo reports into PostgreSQL & PostGIS...`);
    for (const report of DEMO_REPORTS) {
      const saved = await createOrUpdateReportInDb(report);
      const coordsDisplay =
        saved.latitude != null && saved.longitude != null
          ? `(${saved.latitude.toFixed(6)}, ${saved.longitude.toFixed(6)})`
          : "[Unmapped / No GPS]";
      console.log(`✔ Inserted #${saved.id} - ${saved.categoryLabel} ${coordsDisplay}`);
    }

    // Verify database counts
    const countRes = await client.query("SELECT COUNT(*) FROM reports;");
    const totalCount = parseInt(countRes.rows[0].count, 10);
    const mappedRes = await client.query("SELECT COUNT(*) FROM reports WHERE location IS NOT NULL;");
    const mappedCount = parseInt(mappedRes.rows[0].count, 10);

    console.log("\n--------------------------------------------------------------------------------");
    console.log(`Summary:`);
    console.log(`  - Total reports in DB:   ${totalCount}`);
    console.log(`  - Plottable map markers: ${mappedCount}`);
    console.log(`  - Unmapped reports:      ${totalCount - mappedCount}`);
    console.log("--------------------------------------------------------------------------------");
    console.log("✔ Ready for Google Maps marker testing at http://localhost:3000/map");
  } finally {
    client.release();
    await pool.end();
  }
}

seedDemoReports().catch((err) => {
  console.error("Failed to seed demo reports:", err);
  process.exit(1);
});
