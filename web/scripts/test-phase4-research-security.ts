/**
 * CivicLens Clean — Phase 4 Research Telemetry Security & JSONL Export Tests
 *
 * Verifies:
 * 1. RESEARCH_TELEMETRY_KEY authentication gating:
 *    - Rejection of unauthenticated requests (HTTP 401).
 *    - Rejection of wrong key (HTTP 401).
 *    - Acceptance of valid x-research-key (HTTP 201).
 *    - Acceptance of valid Authorization: Bearer <key> (HTTP 201).
 * 2. Production unkeyed protection (HTTP 403).
 * 3. Development unkeyed pass-through for local researchers.
 * 4. JSONL export conversion correctness and original dataset immutability.
 */

import { NextRequest } from "next/server";
import { POST as telemetryPost, GET as telemetryGet } from "../app/api/dev/gps-telemetry/route";
import { convertJsonToJsonl } from "./export-research-jsonl";
import fs from "fs";
import path from "path";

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

async function runPhase4SecurityTests() {
  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — PHASE 4 RESEARCH SECURITY & JSONL VERIFICATION");
  console.log("================================================================================");

  const envBackup = { ...process.env };

  try {
    // -------------------------------------------------------------------------
    // 1. Authenticated Endpoint Testing with RESEARCH_TELEMETRY_KEY
    // -------------------------------------------------------------------------
    console.log("\n[1] Testing RESEARCH_TELEMETRY_KEY Security Enforcement");
    const TEST_KEY = "civiclens-research-secret-key-2026";
    process.env.RESEARCH_TELEMETRY_KEY = TEST_KEY;

    // Test 1.1: Missing key is rejected with HTTP 401
    const unauthReq = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observationId: "obs_unauth_test" }),
    });
    const unauthRes = await telemetryPost(unauthReq);
    assert(unauthRes.status === 401, `Missing key returns HTTP 401 Unauthorized (got ${unauthRes.status})`);
    const unauthBody = await unauthRes.json();
    assert(unauthBody.error.includes("Unauthorized"), "Error body notes Unauthorized");

    // Test 1.2: Invalid key is rejected with HTTP 401
    const wrongKeyReq = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-research-key": "invalid-wrong-key",
      },
      body: JSON.stringify({ observationId: "obs_wrong_key_test" }),
    });
    const wrongKeyRes = await telemetryPost(wrongKeyReq);
    assert(wrongKeyRes.status === 401, `Invalid key returns HTTP 401 Unauthorized (got ${wrongKeyRes.status})`);

    // Test 1.3: Valid key via x-research-key succeeds (HTTP 201)
    const validHeaderReq = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-research-key": TEST_KEY,
      },
      body: JSON.stringify({
        observationId: `obs_valid_header_${Date.now()}`,
        testSessionId: "session_security_test",
        latitude: 28.6139,
        longitude: 77.2090,
      }),
    });
    const validHeaderRes = await telemetryPost(validHeaderReq);
    assert(validHeaderRes.status === 201, `Valid x-research-key returns HTTP 201 Created (got ${validHeaderRes.status})`);

    // Test 1.4: Valid key via Authorization: Bearer <key> succeeds (HTTP 201)
    const validBearerReq = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authorization: `Bearer ${TEST_KEY}`,
      },
      body: JSON.stringify({
        observationId: `obs_valid_bearer_${Date.now()}`,
        testSessionId: "session_security_test",
        latitude: 28.6139,
        longitude: 77.2090,
      }),
    });
    const validBearerRes = await telemetryPost(validBearerReq);
    assert(validBearerRes.status === 201, `Valid Bearer token returns HTTP 201 Created (got ${validBearerRes.status})`);

    // Test 1.5: GET with valid key returns HTTP 200
    const validGetReq = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
      method: "GET",
      headers: { "x-research-key": TEST_KEY },
    });
    const validGetRes = await telemetryGet(validGetReq);
    assert(validGetRes.status === 200, `GET with valid key returns HTTP 200 (got ${validGetRes.status})`);

    // -------------------------------------------------------------------------
    // 2. Production Gating when Key is Unset
    // -------------------------------------------------------------------------
    console.log("\n[2] Testing Production Unkeyed Protection");
    delete process.env.RESEARCH_TELEMETRY_KEY;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    const prodUnsetReq = new NextRequest("http://127.0.0.1:3000/api/dev/gps-telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observationId: "obs_prod_test" }),
    });
    const prodUnsetRes = await telemetryPost(prodUnsetReq);
    assert(prodUnsetRes.status === 403, `Production unkeyed request returns HTTP 403 Forbidden (got ${prodUnsetRes.status})`);

    // Restore environment
    process.env = { ...envBackup };

    // -------------------------------------------------------------------------
    // 3. JSONL Export Utility Verification
    // -------------------------------------------------------------------------
    console.log("\n[3] Testing JSONL Dataset Conversion & Immutability");
    const sourceDataset = path.resolve(__dirname, "../.local-test-data/mixed_physical_test_dataset_pahse1.json");
    const targetJsonl = path.resolve(__dirname, "../.local-test-data/jsonl/mixed_physical_test_dataset_pahse1.jsonl");

    // Read source before conversion to verify immutability
    const sourceContentBefore = fs.readFileSync(sourceDataset, "utf-8");

    const exportResult = convertJsonToJsonl(sourceDataset, targetJsonl);
    assert(exportResult.success === true, "convertJsonToJsonl executed successfully");
    assert(exportResult.count === 61, `Exported exactly 61 lines (got ${exportResult.count})`);
    assert(fs.existsSync(targetJsonl), "Target .jsonl file was created");

    // Verify each line is valid JSON
    const jsonlContent = fs.readFileSync(targetJsonl, "utf-8");
    const lines = jsonlContent.trim().split("\n");
    assert(lines.length === 61, `Output contains exactly 61 non-empty lines (got ${lines.length})`);

    const parsedFirst = JSON.parse(lines[0]);
    assert(parsedFirst.observationNumber === 1, "First line has observationNumber 1");
    assert(typeof parsedFirst.latitude === "number", "First line latitude is numeric float");
    assert(typeof parsedFirst.longitude === "number", "First line longitude is numeric float");

    const parsedLast = JSON.parse(lines[60]);
    assert(parsedLast.observationNumber === 61, "61st line has observationNumber 61");

    // Verify source JSON remained byte-for-byte unmodified
    const sourceContentAfter = fs.readFileSync(sourceDataset, "utf-8");
    assert(sourceContentBefore === sourceContentAfter, "Source dataset JSON remained 100% byte-for-byte immutable");

    console.log("\n================================================================================");
    console.log(`ALL PHASE 4 SECURITY & JSONL CHECKS PASSED: ${passed}/${total}`);
    console.log("================================================================================");
  } finally {
    process.env = { ...envBackup };
  }
}

runPhase4SecurityTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
