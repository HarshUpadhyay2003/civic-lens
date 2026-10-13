import { NextResponse } from "next/server";
import { getReportByIdFromDb } from "@/lib/db/reports";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Missing report ID" }, { status: 400 });
    }

    const report = await getReportByIdFromDb(id);
    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    console.error("GET /api/reports/[id] database error:", error);
    return NextResponse.json(
      { error: "Failed to fetch report from server database" },
      { status: 500 }
    );
  }
}
