import { pool } from "../lib/db/index";
import { Report } from "../types/report";

async function runDataIntegrityValidation() {
  console.log("================================================================================");
  console.log("CIVICLENS CLEAN — DATA INTEGRITY & TEST PURGE VALIDATION SUITE");
  console.log("================================================================================");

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

  // 1. Check PostgreSQL reports table is empty
  console.log("\n[1] Checking PostgreSQL Database State");
  const countRes = await pool.query("SELECT COUNT(*) FROM reports;");
  const dbCount = parseInt(countRes.rows[0].count, 10);
  assert(dbCount === 0, `Database reports table is completely empty (count = ${dbCount})`);

  // 2. Check GET /api/reports returns empty array []
  console.log("\n[2] Checking GET /api/reports API Endpoint");
  const listRes = await fetch("http://localhost:3000/api/reports", {
    headers: { Accept: "application/json" },
  });
  assert(listRes.status === 200, "GET /api/reports returns HTTP 200");
  const listData: Report[] = await listRes.json();
  assert(Array.isArray(listData) && listData.length === 0, `GET /api/reports returns empty array (length = ${listData.length})`);
  assert(
    listRes.headers.get("cache-control")?.includes("no-store") === true,
    "GET /api/reports includes Cache-Control: no-store header"
  );

  // 3. Confirm 4 deleted test IDs return HTTP 404
  console.log("\n[3] Checking Deleted Test IDs Return HTTP 404");
  const testIdsToCheck = [
    "REP-TEST-IDEMPOTENT",
    "REP-NEARBY-01",
    "REP-NEARBY-02",
    "REP-META-PRESERVE",
  ];

  for (const id of testIdsToCheck) {
    const singleRes = await fetch(`http://localhost:3000/api/reports/${id}`, {
      headers: { Accept: "application/json" },
    });
    assert(singleRes.status === 404, `GET /api/reports/${id} returns HTTP 404 Not Found`);
    const singleBody = await singleRes.json();
    assert(singleBody.error === "Report not found", `Response payload contains { error: "Report not found" }`);
    assert(
      singleRes.headers.get("cache-control")?.includes("no-store") === true,
      `GET /api/reports/${id} response has Cache-Control: no-store header`
    );
  }

  // 4. Submit one genuine test report through the application API
  console.log("\n[4] Submitting Genuine Test Report Through POST /api/reports");
  const genuineReportId = `REP-GENUINE-VAL-${Date.now()}`;
  const genuinePayload: Report = {
    id: genuineReportId,
    category: "garbage-accumulation",
    categoryLabel: "Garbage Accumulation",
    status: "REPORTED",
    userConfirmed: true,
    groupedCount: 1,
    latitude: 23.215635,
    longitude: 72.636941,
    gpsAccuracyMeters: 4.2,
    locationSource: "device_geolocation",
    locationStatus: "SUCCESS",
    positionTimestamp: new Date().toISOString(),
    capturedAt: new Date().toISOString(),
    submittedAt: new Date().toISOString(),
    image: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
  };

  const postRes = await fetch("http://localhost:3000/api/reports", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(genuinePayload),
  });
  assert(postRes.status === 201, `POST /api/reports returned HTTP 201 Created`);
  const postData = await postRes.json();
  assert(postData.id === genuineReportId, `Created report ID matches: ${genuineReportId}`);

  // 5. Verify the genuine report appears exactly once in GET /api/reports
  console.log("\n[5] Verifying Genuine Report in Reports List");
  const afterPostRes = await fetch("http://localhost:3000/api/reports", {
    headers: { Accept: "application/json" },
  });
  assert(afterPostRes.status === 200, "GET /api/reports returns HTTP 200");
  const afterPostData: Report[] = await afterPostRes.json();
  assert(afterPostData.length === 1, `Reports list contains exactly 1 report (found ${afterPostData.length})`);
  assert(afterPostData[0].id === genuineReportId, `Listed report ID matches: ${genuineReportId}`);

  // 6. Verify single GET /api/reports/[id] returns 200
  console.log("\n[6] Verifying GET /api/reports/[id] for Genuine Report");
  const getSingleRes = await fetch(`http://localhost:3000/api/reports/${genuineReportId}`, {
    headers: { Accept: "application/json" },
  });
  assert(getSingleRes.status === 200, `GET /api/reports/${genuineReportId} returns HTTP 200`);
  const singleReport = await getSingleRes.json();
  assert(singleReport.id === genuineReportId, `Report details fetched successfully`);

  // 7. Delete that report through database workflow
  console.log("\n[7] Deleting Genuine Report from Database");
  const deleteRes = await pool.query("DELETE FROM reports WHERE id = $1;", [genuineReportId]);
  assert((deleteRes.rowCount ?? 0) === 1, `Deleted exactly 1 report row from PostgreSQL`);

  // 8. Confirm that it stays deleted (GET /api/reports returns [], GET /api/reports/[id] returns 404)
  console.log("\n[8] Verifying Report Stays Deleted Across Requests");
  const afterDeleteListRes = await fetch("http://localhost:3000/api/reports", {
    headers: { Accept: "application/json" },
  });
  const afterDeleteListData: Report[] = await afterDeleteListRes.json();
  assert(afterDeleteListData.length === 0, `GET /api/reports returns 0 reports after deletion`);

  const afterDeleteSingleRes = await fetch(`http://localhost:3000/api/reports/${genuineReportId}`, {
    headers: { Accept: "application/json" },
  });
  assert(
    afterDeleteSingleRes.status === 404,
    `GET /api/reports/${genuineReportId} returns HTTP 404 after deletion`
  );

  console.log("\n================================================================================");
  console.log(`ALL DATA INTEGRITY VERIFICATION CHECKS PASSED: ${passed}/${total}`);
  console.log("================================================================================");

  await pool.end();
}

runDataIntegrityValidation().catch((err) => {
  console.error("Data integrity validation failed:", err);
  process.exit(1);
});
