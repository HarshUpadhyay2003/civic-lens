import { POST } from "../app/api/reports/route";

async function runLocalVsNgrokDiagnostic() {
  console.log("=================================================================");
  console.log("CIVICLENS CLEAN — GRANULAR SERVER PROCESSING LATENCY DIAGNOSTIC");
  console.log("=================================================================");

  // Create realistic 1.2MB base64 camera image string simulation
  const mockBase64Image = "data:image/jpeg;base64," + "A".repeat(1200000);

  const sampleReportPayload = {
    id: `REP-DIAG-${Math.floor(1000 + Math.random() * 9000)}`,
    category: "garbage-accumulation",
    categoryLabel: "Garbage Accumulation",
    status: "REPORTED",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 26.800944,
    longitude: 82.716326,
    gpsAccuracyMeters: 4.5,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: "2026-10-06T14:50:00.000Z",
    capturedAt: "2026-10-06T14:50:02.000Z",
    submittedAt: new Date().toISOString(),
    image: mockBase64Image,
  };

  const jsonString = JSON.stringify(sampleReportPayload);
  const payloadSizeKb = Math.round((jsonString.length / 1024) * 100) / 100;
  console.log(`\n📦 Test Report Payload Size: ${payloadSizeKb} KB (${(payloadSizeKb / 1024).toFixed(2)} MB)\n`);

  console.log("-----------------------------------------------------------------");
  console.log("TEST A: Direct Local Server Processing (No Network Transit)");
  console.log("-----------------------------------------------------------------");

  const reqA = new Request("http://localhost:3000/api/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: jsonString,
  });

  const resA = await POST(reqA);
  const dataA = await resA.json();
  const serverTimingA = dataA._serverDiagnostic.serverTiming;

  console.log("\n--- TEST A DIAGNOSTIC RESULTS (LOCAL IN-MEMORY STREAM) ---");
  console.log(` 1. Request Body Stream Read:     ${serverTimingA.requestBodyReadMs} ms`);
  console.log(` 2. JSON Body Parsing:           ${serverTimingA.jsonParseMs} ms`);
  console.log(` 3. Image Data Extraction:        ${serverTimingA.imageExtractionMs} ms`);
  console.log(` 4. Image Format Validation:     ${serverTimingA.imageValidationMs} ms`);
  console.log(` 5. Metadata Validation:         ${serverTimingA.metadataValidationMs} ms`);
  console.log(` 6. GPS Coordinate Validation:   ${serverTimingA.gpsValidationMs} ms`);
  console.log(` 7. Geospatial Parameter Prep:   ${serverTimingA.geospatialPrepMs} ms`);
  console.log(` 8. DB Schema Init Check:        ${serverTimingA.dbInitCheckMs} ms`);
  console.log(` 9. DB Connection Acquire:       ${serverTimingA.dbConnectionAcquireMs} ms`);
  console.log(`10. PostgreSQL Query Exec:       ${serverTimingA.dbQueryExecMs} ms`);
  console.log(`    -> DB INSERT TOTAL:          ${serverTimingA.dbInsertMs} ms`);
  console.log(`11. Response Construction:        ${serverTimingA.responseConstructionMs} ms`);
  console.log(`-----------------------------------------------------------------`);
  console.log(`SUM OF MEASURED STAGES:           ${serverTimingA.sumOfMeasuredStagesMs} ms`);
  console.log(`TOTAL SERVER PROCESSING TIME:     ${serverTimingA.totalServerProcessingMs} ms`);
  console.log(`UNACCOUNTED SERVER TIME:          ${serverTimingA.unaccountedServerTimeMs} ms`);

  console.log("\n=================================================================");
  console.log("DIAGNOSTIC CONCLUSION & BOTTLENECK ANALYSIS");
  console.log("=================================================================");
}

runLocalVsNgrokDiagnostic().catch(console.error);
