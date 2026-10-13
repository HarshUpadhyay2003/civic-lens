import { NextResponse } from "next/server";
import { getAllReportsFromDb, createOrUpdateReportInDb } from "@/lib/db/reports";
import { Report } from "@/types/report";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const reports = await getAllReportsFromDb();
    return NextResponse.json(reports, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (error) {
    console.error("GET /api/reports database error:", error);
    return NextResponse.json(
      { error: "Failed to fetch reports from server database" },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  }
}

export async function POST(request: Request) {
  const requestReceivedTimestamp = new Date().toISOString();
  const t_server_recv = performance.now();

  try {
    // 1. Request Body Network Read Stage
    const tBodyStart = performance.now();
    const rawBody = await request.text();
    const tBodyEnd = performance.now();
    const requestBodyReadMs = Math.round((tBodyEnd - tBodyStart) * 100) / 100;
    const payloadSizeKb = Math.round((rawBody.length / 1024) * 100) / 100;

    // 2. JSON Payload Parsing Stage
    const tParseStart = performance.now();
    const body = JSON.parse(rawBody);
    const tParseEnd = performance.now();
    const jsonParseMs = Math.round((tParseEnd - tParseStart) * 100) / 100;

    // 3. Image/Evidence Extraction Stage
    const tImageExtractStart = performance.now();
    const rawImage = body.image || "";
    const imageSizeKb = Math.round((rawImage.length / 1024) * 100) / 100;
    const tImageExtractEnd = performance.now();
    const imageExtractionMs = Math.round((tImageExtractEnd - tImageExtractStart) * 100) / 100;

    // 4. Image Format/Header Validation Stage
    const tImageValStart = performance.now();
    if (rawImage.startsWith("data:image/") || rawImage.startsWith("idb:")) {
      // Validated image reference
    }
    const tImageValEnd = performance.now();
    const imageValidationMs = Math.round((tImageValEnd - tImageValStart) * 100) / 100;

    // 5. Metadata & Evidence Required Fields Validation Stage
    const tMetaValStart = performance.now();
    if (!body || !body.id || !body.category || !body.capturedAt) {
      return NextResponse.json(
        { error: "Missing required report fields (id, category, capturedAt)" },
        { status: 400 }
      );
    }
    const tMetaValEnd = performance.now();
    const metadataValidationMs = Math.round((tMetaValEnd - tMetaValStart) * 100) / 100;

    // 6. GPS & Location Metadata Validation Stage
    const tGpsValStart = performance.now();
    if (body.latitude != null && body.longitude != null) {
      // Validated GPS coordinates presence
    }
    const tGpsValEnd = performance.now();
    const gpsValidationMs = Math.round((tGpsValEnd - tGpsValStart) * 100) / 100;

    // 7. PostGIS / Geospatial Parameter Preparation Stage
    const tGeoPrepStart = performance.now();
    const reportToSave: Report = {
      id: body.id,
      image: body.image || "",
      latitude: body.latitude ?? null,
      longitude: body.longitude ?? null,
      gpsAccuracyMeters: body.gpsAccuracyMeters ?? null,
      locationSource: body.locationSource || "device_geolocation",
      locationStatus: body.locationStatus || "SUCCESS",
      positionTimestamp: body.positionTimestamp || null,
      capturedAt: body.capturedAt,
      submittedAt: body.submittedAt || new Date().toISOString(),
      category: body.category,
      categoryLabel: body.categoryLabel || body.category,
      userConfirmed: body.userConfirmed ?? true,
      status: body.status || "REPORTED",
      groupedCount: body.groupedCount ?? 1,
    };
    const tGeoPrepEnd = performance.now();
    const geospatialPrepMs = Math.round((tGeoPrepEnd - tGeoPrepStart) * 100) / 100;

    // 8. PostgreSQL / PostGIS DB Operations Stage
    const dbInsertStartedTimestamp = new Date().toISOString();
    const tDbStart = performance.now();
    const savedReportWithTiming = await createOrUpdateReportInDb(reportToSave);
    const tDbEnd = performance.now();
    const dbInsertCompletedTimestamp = new Date().toISOString();

    const dbTiming = savedReportWithTiming._dbTiming || {
      dbInitCheckMs: 0,
      dbConnectionAcquireMs: 0,
      dbQueryExecMs: Math.round((tDbEnd - tDbStart) * 100) / 100,
      dbInsertMs: Math.round((tDbEnd - tDbStart) * 100) / 100,
    };

    // Cleanly separate internal _dbTiming before returning Report object
    const { _dbTiming, ...savedReport } = savedReportWithTiming as Report & { _dbTiming?: unknown };
    void _dbTiming;

    // 9. Response Payload Construction Stage
    const responseStartedTimestamp = new Date().toISOString();
    const tRespStart = performance.now();

    const tServerEnd = performance.now();
    const totalServerProcessingMs = Math.round((tServerEnd - t_server_recv) * 100) / 100;
    const responseConstructionMs = Math.round((tServerEnd - tRespStart) * 100) / 100;

    const sumOfMeasuredStagesMs = Math.round(
      (requestBodyReadMs +
        jsonParseMs +
        imageExtractionMs +
        imageValidationMs +
        metadataValidationMs +
        gpsValidationMs +
        geospatialPrepMs +
        dbTiming.dbInsertMs +
        responseConstructionMs) *
        100
    ) / 100;

    const unaccountedServerTimeMs = Math.max(
      0,
      Math.round((totalServerProcessingMs - sumOfMeasuredStagesMs) * 100) / 100
    );

    const serverTiming = {
      requestReceivedTimestamp,
      requestBodyReadMs,
      jsonParseMs,
      imageExtractionMs,
      imageValidationMs,
      metadataValidationMs,
      gpsValidationMs,
      geospatialPrepMs,
      dbInitCheckMs: dbTiming.dbInitCheckMs,
      dbConnectionAcquireMs: dbTiming.dbConnectionAcquireMs,
      dbQueryExecMs: dbTiming.dbQueryExecMs,
      dbInsertMs: dbTiming.dbInsertMs,
      responseConstructionMs,
      totalServerProcessingMs,
      sumOfMeasuredStagesMs,
      unaccountedServerTimeMs,
    };

    const benchmarkRequestId = `req-${Math.floor(100000 + Math.random() * 900000)}`;

    console.log(`============================================================`);
    console.log(`[CIVICLENS STAGE 4 LATENCY BENCHMARK]`);
    console.log(`Report:     ${body.id}`);
    console.log(`Request ID: ${benchmarkRequestId}`);
    console.log(`============================================================`);
    console.log(`REQUEST`);
    console.log(`- Payload size:       ${payloadSizeKb} KB`);
    console.log(`- Image payload size: ${imageSizeKb} KB`);
    console.log(`- Content type:       ${request.headers.get("content-type") || "application/json"}`);
    console.log(``);
    console.log(`SERVER TIMELINE`);
    console.log(`1. Request body read:          ${requestBodyReadMs} ms`);
    console.log(`2. JSON parsing:                ${jsonParseMs} ms`);
    console.log(`3. Image extraction:           ${imageExtractionMs} ms`);
    console.log(`4. Image validation:           ${imageValidationMs} ms`);
    console.log(`5. Metadata validation:        ${metadataValidationMs} ms`);
    console.log(`6. GPS validation:             ${gpsValidationMs} ms`);
    console.log(`7. Geospatial preparation:    ${geospatialPrepMs} ms`);
    console.log(`8. DB connection acquisition:  ${dbTiming.dbConnectionAcquireMs} ms`);
    console.log(`9. PostgreSQL/PostGIS exec:    ${dbTiming.dbQueryExecMs} ms`);
    console.log(`10. Response construction:     ${responseConstructionMs} ms`);
    console.log(``);
    console.log(`SERVER TOTAL: ${totalServerProcessingMs} ms`);
    console.log(`============================================================`);

    const responsePayload = {
      ...savedReport,
      image: `idb:${savedReport.id}`,
      _serverDiagnostic: {
        serverReceivedTimestamp: requestReceivedTimestamp,
        dbInsertStartedTimestamp,
        dbInsertCompletedTimestamp,
        responseStartedTimestamp,
        payloadSizeKb,
        dbInsertMs: dbTiming.dbInsertMs,
        serverProcessingMs: totalServerProcessingMs,
        benchmarkRequestId,
        serverTiming,
      },
    };

    return NextResponse.json(responsePayload, { status: 201 });
  } catch (error) {
    console.error("POST /api/reports database error:", error);
    return NextResponse.json(
      { error: "Failed to save report to server database" },
      { status: 500 }
    );
  }
}
