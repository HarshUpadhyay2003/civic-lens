/**
 * CivicLens Clean — Research Telemetry JSONL Export Utility
 *
 * Converts recorded GPS telemetry JSON datasets into line-delimited JSONL format
 * for streamlined consumption by data science, spatial analytics, and ML research pipelines.
 *
 * Usage:
 *   npx tsx scripts/export-research-jsonl.ts [optional-json-file-path]
 *
 * Adheres to Ponytail engineering:
 * - Minimal, robust, uses standard Node.js libraries (fs, path).
 * - Leaves original source JSON files strictly immutable.
 * - Produces atomic, validated line-delimited JSONL files.
 */

import fs from "fs";
import path from "path";

interface TelemetryInputFile {
  schemaVersion?: string;
  session?: {
    testSessionId?: string;
    totalObservations?: number;
    startTime?: string | null;
    endTime?: string | null;
  };
  observations?: Record<string, unknown>[];
}

export function convertJsonToJsonl(
  sourcePath: string,
  targetPath?: string
): { success: boolean; count: number; outputPath: string; fileSize: number } {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Source dataset file does not exist: ${sourcePath}`);
  }

  const raw = fs.readFileSync(sourcePath, "utf-8");
  const parsed: TelemetryInputFile = JSON.parse(raw);

  if (!parsed || !Array.isArray(parsed.observations)) {
    throw new Error(`Invalid telemetry dataset: 'observations' array missing in ${sourcePath}`);
  }

  const outPath =
    targetPath ||
    path.join(
      path.dirname(sourcePath),
      "jsonl",
      `${path.basename(sourcePath, path.extname(sourcePath))}.jsonl`
    );

  const outDir = path.dirname(outPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const lines: string[] = [];

  for (let idx = 0; idx < parsed.observations.length; idx++) {
    const rawObs = parsed.observations[idx];

    // Sanitize and preserve research fields with exact float precision
    const cleanRecord: Record<string, unknown> = {
      observationNumber: typeof rawObs.observationNumber === "number" ? rawObs.observationNumber : idx + 1,
      observationId: rawObs.observationId ?? `obs_derived_${idx + 1}`,
      testSessionId: rawObs.testSessionId ?? parsed.session?.testSessionId ?? "session_unknown",
      reportId: rawObs.reportId ?? null,
      physicalPointLabel: rawObs.physicalPointLabel ?? null,
      plannedOffsetMeters: typeof rawObs.plannedOffsetMeters === "number" ? rawObs.plannedOffsetMeters : null,
      latitude: typeof rawObs.latitude === "number" ? rawObs.latitude : null,
      longitude: typeof rawObs.longitude === "number" ? rawObs.longitude : null,
      gpsAccuracyMeters: typeof rawObs.gpsAccuracyMeters === "number" ? rawObs.gpsAccuracyMeters : null,
      positionTimestamp: rawObs.positionTimestamp ?? null,
      capturedAt: rawObs.capturedAt ?? null,
      gpsAcquisitionStartTime: rawObs.gpsAcquisitionStartTime ?? null,
      gpsAcquisitionEndTime: rawObs.gpsAcquisitionEndTime ?? null,
      gpsAcquisitionDurationMs:
        typeof rawObs.gpsAcquisitionDurationMs === "number" ? rawObs.gpsAcquisitionDurationMs : null,
      locationStatus: rawObs.locationStatus ?? null,
      locationSource: rawObs.locationSource ?? null,
      locationErrorMessage: rawObs.locationErrorMessage ?? null,
      reportCategory: rawObs.reportCategory ?? null,
      submissionTimestamp: rawObs.submissionTimestamp ?? null,
      submissionSuccess: typeof rawObs.submissionSuccess === "boolean" ? rawObs.submissionSuccess : true,
      submissionError: rawObs.submissionError ?? null,
      movementCondition: rawObs.movementCondition ?? null,
      testBatchId: rawObs.testBatchId ?? null,
      physicalTargetId: rawObs.physicalTargetId ?? null,
      captureSequence: typeof rawObs.captureSequence === "number" ? rawObs.captureSequence : null,
      approxMovementSteps: typeof rawObs.approxMovementSteps === "number" ? rawObs.approxMovementSteps : null,
      movementDistanceEstimateMeters:
        typeof rawObs.movementDistanceEstimateMeters === "number" ? rawObs.movementDistanceEstimateMeters : null,
      locationSnapshot: rawObs.locationSnapshot ?? null,
      isExplicitlyRefreshed: typeof rawObs.isExplicitlyRefreshed === "boolean" ? rawObs.isExplicitlyRefreshed : false,
      device: rawObs.device ?? null,
      network: rawObs.network ?? null,
      environment: rawObs.environment ?? null,
    };

    lines.push(JSON.stringify(cleanRecord));
  }

  // Write atomically
  const tempPath = `${outPath}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, lines.join("\n") + "\n", "utf-8");
  fs.renameSync(tempPath, outPath);

  const stats = fs.statSync(outPath);

  return {
    success: true,
    count: lines.length,
    outputPath: outPath,
    fileSize: stats.size,
  };
}

// CLI Execution Entrypoint
if (require.main === module) {
  const customArg = process.argv[2];
  const dataDir = path.resolve(__dirname, "../.local-test-data");

  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — RESEARCH DATASET JSONL EXPORTER");
  console.log("================================================================================");

  let filesToProcess: string[] = [];

  if (customArg) {
    const resolvedPath = path.resolve(process.cwd(), customArg);
    filesToProcess = [resolvedPath];
  } else {
    // Process all JSON files found in .local-test-data
    if (fs.existsSync(dataDir)) {
      const allFiles = fs.readdirSync(dataDir);
      filesToProcess = allFiles
        .filter((f) => f.endsWith(".json"))
        .map((f) => path.join(dataDir, f));
    }
  }

  if (filesToProcess.length === 0) {
    console.log("No JSON datasets found to export.");
    process.exit(0);
  }

  let totalConverted = 0;
  for (const src of filesToProcess) {
    try {
      const result = convertJsonToJsonl(src);
      console.log(`✔ Converted: ${path.basename(src)}`);
      console.log(`  Records:   ${result.count} lines`);
      console.log(`  Output:    ${path.relative(process.cwd(), result.outputPath)}`);
      console.log(`  Size:      ${(result.fileSize / 1024).toFixed(2)} KB\n`);
      totalConverted += result.count;
    } catch (err) {
      console.error(`❌ Failed converting ${path.basename(src)}:`, err instanceof Error ? err.message : err);
    }
  }

  console.log("================================================================================");
  console.log(`JSONL EXPORT COMPLETE: ${totalConverted} total observation records exported.`);
  console.log("================================================================================");
}
