import { NextResponse } from "next/server";
import { getAllReportsFromDb, createReportInDb } from "@/lib/db/reports";
import { Report, ReportCategory, ReportStatus } from "@/types/report";
import { GeolocationStatus } from "@/hooks/useGeolocation";
import { isValidCoordinatePair } from "@/lib/map-utils";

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

    // Strict maximum payload size limit (5MB)
    if (rawBody.length > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Payload exceeds maximum allowed size limit (5MB)." },
        { status: 413 }
      );
    }

    // 2. JSON Payload Parsing Stage
    const tParseStart = performance.now();
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Malformed JSON payload: request body must be valid JSON." },
        { status: 400 }
      );
    }
    const tParseEnd = performance.now();
    const jsonParseMs = Math.round((tParseEnd - tParseStart) * 100) / 100;

    // 3. Image/Evidence Extraction Stage
    const tImageExtractStart = performance.now();
    const rawImage = typeof body.image === "string" ? body.image : "";
    const imageSizeKb = Math.round((rawImage.length / 1024) * 100) / 100;
    const tImageExtractEnd = performance.now();
    const imageExtractionMs = Math.round((tImageExtractEnd - tImageExtractStart) * 100) / 100;

    // 4. Image Format/Header Validation Stage
    const tImageValStart = performance.now();
    if (rawImage && !rawImage.startsWith("data:image/") && !rawImage.startsWith("idb:")) {
      return NextResponse.json(
        { error: "Invalid image format: image must be a valid data:image/* data URL or idb reference." },
        { status: 400 }
      );
    }
    const tImageValEnd = performance.now();
    const imageValidationMs = Math.round((tImageValEnd - tImageValStart) * 100) / 100;

    // 5. Metadata & Evidence Required Fields Validation Stage
    const tMetaValStart = performance.now();
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Request payload must be an object." },
        { status: 400 }
      );
    }
    if (typeof body.id !== "string" || body.id.trim().length === 0 || body.id.length > 64) {
      return NextResponse.json(
        { error: "Invalid or missing report id: must be a non-empty string of 64 characters or fewer." },
        { status: 400 }
      );
    }
    if (typeof body.category !== "string" || body.category.trim().length === 0) {
      return NextResponse.json(
        { error: "Invalid or missing report category." },
        { status: 400 }
      );
    }
    if (typeof body.capturedAt !== "string" || isNaN(Date.parse(body.capturedAt))) {
      return NextResponse.json(
        { error: "Invalid or missing capturedAt timestamp." },
        { status: 400 }
      );
    }
    const tMetaValEnd = performance.now();
    const metadataValidationMs = Math.round((tMetaValEnd - tMetaValStart) * 100) / 100;

    // 6. GPS & Location Metadata Validation Stage (Mandatory GPS - No Exceptions)
    const tGpsValStart = performance.now();

    // Rejection 1: Reject submissions attempted while GPS acquisition is still actively pending
    if (body.locationStatus === "ACQUIRING") {
      return NextResponse.json(
        { error: "Cannot submit report while GPS acquisition is still in progress." },
        { status: 400 }
      );
    }

    // Rejection 2: Reject unusable or non-accepted GPS statuses
    if (body.locationStatus !== "SUCCESS" && body.locationStatus !== "LOW_ACCURACY") {
      return NextResponse.json(
        {
          error: `Cannot submit report without an accepted GPS fix (received status: "${body.locationStatus || "UNKNOWN"}").`,
        },
        { status: 400 }
      );
    }

    // Rejection 3: Coordinate validation - require numeric, finite, in-range latitude & longitude
    const { latitude, longitude } = body;
    if (
      latitude === undefined ||
      latitude === null ||
      longitude === undefined ||
      longitude === null ||
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return NextResponse.json(
        {
          error:
            "Mandatory GPS coordinates missing or non-numeric: valid latitude and longitude are required.",
        },
        { status: 400 }
      );
    }

    if (!isValidCoordinatePair(latitude, longitude)) {
      return NextResponse.json(
        {
          error:
            "Invalid geographic coordinates: latitude must be between -90 and 90, longitude between -180 and 180.",
        },
        { status: 400 }
      );
    }

    const tGpsValEnd = performance.now();
    const gpsValidationMs = Math.round((tGpsValEnd - tGpsValStart) * 100) / 100;

    // 7. PostGIS / Geospatial Parameter Preparation Stage
    const tGeoPrepStart = performance.now();
    const locationSource =
      body.locationSource === "exif" || body.locationSource === "manual_pin"
        ? body.locationSource
        : "device_geolocation";

    const reportToSave: Report = {
      id: body.id as string,
      image: typeof body.image === "string" ? body.image : "",
      latitude,
      longitude,
      gpsAccuracyMeters:
        typeof body.gpsAccuracyMeters === "number" && Number.isFinite(body.gpsAccuracyMeters)
          ? body.gpsAccuracyMeters
          : null,
      locationSource,
      locationStatus: body.locationStatus as GeolocationStatus,
      positionTimestamp: typeof body.positionTimestamp === "string" ? body.positionTimestamp : null,
      capturedAt: body.capturedAt as string,
      submittedAt: typeof body.submittedAt === "string" ? body.submittedAt : new Date().toISOString(),
      category: body.category as ReportCategory,
      categoryLabel: typeof body.categoryLabel === "string" ? body.categoryLabel : (body.category as string),
      userConfirmed: typeof body.userConfirmed === "boolean" ? body.userConfirmed : true,
      status:
        typeof body.status === "string" &&
        ["NEW", "VALIDATED", "REPORTED", "RESOLVED", "VERIFIED"].includes(body.status)
          ? (body.status as ReportStatus)
          : "REPORTED",
      groupedCount: typeof body.groupedCount === "number" ? body.groupedCount : 1,
      isTestData: typeof body.isTestData === "boolean" ? body.isTestData : false,
    };
    const tGeoPrepEnd = performance.now();
    const geospatialPrepMs = Math.round((tGeoPrepEnd - tGeoPrepStart) * 100) / 100;

    // 8. PostgreSQL / PostGIS DB Operations Stage
    const dbInsertStartedTimestamp = new Date().toISOString();
    const tDbStart = performance.now();
    const savedReportWithTiming = await createReportInDb(reportToSave);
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
      isTestData: body.isTestData ?? false,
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
  } catch (error: unknown) {
    const pgError = error as { code?: string; message?: string };
    if (pgError && pgError.code === "23505") {
      return NextResponse.json(
        { error: "Conflict: A report with this ID already exists." },
        { status: 409 }
      );
    }
    console.error("POST /api/reports database error:", error);
    return NextResponse.json(
      { error: "Failed to save report to server database" },
      { status: 500 }
    );
  }
}
