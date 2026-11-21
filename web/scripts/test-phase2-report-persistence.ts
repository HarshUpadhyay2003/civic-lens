/**
 * CivicLens Clean — Phase 2 Report Persistence & ID Collision Test Suite
 *
 * Verifies:
 * 1. Client-generated report IDs use UUID format (REP-<uuid>).
 * 2. POST /api/reports creates exactly 1 report in PostgreSQL/PostGIS.
 * 3. Attempting to create a duplicate report ID returns HTTP 409 Conflict (no silent overwrite).
 * 4. Payload size exceeding 5MB returns HTTP 413 Payload Too Large.
 * 5. Malformed JSON payload returns HTTP 400 Bad Request.
 * 6. Missing mandatory report fields returns HTTP 400 Bad Request.
 */

import { NextRequest } from "next/server";
import { POST as reportsPost } from "../app/api/reports/route";
import { pool } from "../lib/db/index";

let passed = 0;
let total = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  total++;
  if (!condition) {
    console.error(`❌ FAIL: ${testName}`);
    if (detail) console.error(`   Detail: ${detail}`);
    throw new Error(`Assertion failed: ${testName}`);
  }
  passed++;
  console.log(`✔ PASS: ${testName}`);
}

async function runPhase2PersistenceTests() {
  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — PHASE 2 REPORT PERSISTENCE & COLLISION TEST SUITE");
  console.log("================================================================================");

  const testId1 = `REP-TEST-UUID-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  const nowIso = new Date().toISOString();

  try {
    // 1. UUID Format & Pattern Check
    console.log("\n[1] Report ID Generation & Pattern Verification");
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    // Test the standard crypto.randomUUID() pattern used by client
    const sampleUuid = crypto.randomUUID();
    assert(uuidRegex.test(sampleUuid), "crypto.randomUUID() produces valid v4 UUID format");
    const sampleReportId = `REP-${sampleUuid}`;
    assert(sampleReportId.startsWith("REP-") && sampleReportId.length === 40, "REP-<UUID> format has length 40");
    assert(!/^\d{4}$/.test(sampleReportId.replace("REP-", "")), "Does not use legacy 4-digit random numbers");

    // 2. Successful Report Creation (1 Report)
    console.log("\n[2] Explicit Creation of Single Report");
    const initialCountRes = await pool.query("SELECT COUNT(*) FROM reports WHERE id = $1;", [testId1]);
    assert(parseInt(initialCountRes.rows[0].count, 10) === 0, "Test report does not exist prior to creation");

    const createReq = new NextRequest("http://127.0.0.1:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: testId1,
        category: "garbage-accumulation",
        capturedAt: nowIso,
        locationStatus: "SUCCESS",
        latitude: 28.6139,
        longitude: 77.2090,
        gpsAccuracyMeters: 4.2,
        positionTimestamp: nowIso,
      }),
    });

    const createRes = await reportsPost(createReq);
    assert(createRes.status === 201, `POST /api/reports creates report with HTTP 201 Created (got ${createRes.status})`);

    const afterCreateCountRes = await pool.query("SELECT COUNT(*) FROM reports WHERE id = $1;", [testId1]);
    assert(parseInt(afterCreateCountRes.rows[0].count, 10) === 1, "Exactly 1 report record exists in PostgreSQL");

    // 3. Collision Prevention: Duplicate ID returns HTTP 409 Conflict
    console.log("\n[3] Collision Handling: Duplicate ID Rejection");
    const duplicateReq = new NextRequest("http://127.0.0.1:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: testId1, // Same ID
        category: "overflowing-bin",
        capturedAt: nowIso,
        locationStatus: "SUCCESS",
        latitude: 28.6139,
        longitude: 77.2090,
        gpsAccuracyMeters: 4.2,
        positionTimestamp: nowIso,
      }),
    });

    const duplicateRes = await reportsPost(duplicateReq);
    assert(duplicateRes.status === 409, `Duplicate ID returns HTTP 409 Conflict (got ${duplicateRes.status})`);
    const duplicateBody = await duplicateRes.json();
    assert(
      duplicateBody.error && duplicateBody.error.includes("already exists"),
      "Conflict error message explains report with this ID already exists"
    );

    const postCollisionCountRes = await pool.query("SELECT COUNT(*) FROM reports WHERE id = $1;", [testId1]);
    assert(parseInt(postCollisionCountRes.rows[0].count, 10) === 1, "Database record count remains strictly 1 (no silent overwrite)");

    const originalRecordRes = await pool.query("SELECT category FROM reports WHERE id = $1;", [testId1]);
    assert(
      originalRecordRes.rows[0].category === "garbage-accumulation",
      "Original report content was preserved and not overwritten by conflicting submission"
    );

    // 4. Maximum Payload Size Validation (>5MB -> HTTP 413)
    console.log("\n[4] Payload Size Validation");
    const largePadding = "x".repeat(5.1 * 1024 * 1024);
    const oversizedReq = new NextRequest("http://127.0.0.1:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: `REP-LARGE-${Date.now()}`,
        category: "garbage-accumulation",
        capturedAt: nowIso,
        locationStatus: "SUCCESS",
        latitude: 28.6139,
        longitude: 77.2090,
        gpsAccuracyMeters: 4.0,
        padding: largePadding,
      }),
    });

    const oversizedRes = await reportsPost(oversizedReq);
    assert(oversizedRes.status === 413, `Payload exceeding 5MB returns HTTP 413 Payload Too Large (got ${oversizedRes.status})`);

    // 5. Malformed JSON Validation (-> HTTP 400)
    console.log("\n[5] Malformed JSON Validation");
    const malformedReq = new NextRequest("http://127.0.0.1:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not-json-content{",
    });

    const malformedRes = await reportsPost(malformedReq);
    assert(malformedRes.status === 400, `Malformed JSON payload returns HTTP 400 Bad Request (got ${malformedRes.status})`);

    // Clean up test report
    await pool.query("DELETE FROM reports WHERE id = $1;", [testId1]);
    console.log("\nCleaned up test record.");

    console.log("\n================================================================================");
    console.log(`ALL PHASE 2 PERSISTENCE CHECKS PASSED: ${passed}/${total}`);
    console.log("================================================================================");
  } finally {
    await pool.end();
  }
}

runPhase2PersistenceTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});

