import { NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { getStudentDashboardData } from "@/services/student-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const studentUserId = await getSessionStudentId();
    const data = await getStudentDashboardData(studentUserId);

    if (!data) {
      return NextResponse.json(
        { success: false, message: "Student profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    console.error("STUDENT_DASHBOARD_API_ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Internal server error" },
      { status: 500 },
    );
  }
}
