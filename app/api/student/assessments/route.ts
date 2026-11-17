import { NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { getStudentDashboardData } from "@/services/student-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const studentUserId = await getSessionStudentId();
    const data = await getStudentDashboardData(studentUserId);
    return NextResponse.json({
      success: true,
      assessments: data?.upcomingAssessments ?? [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load assessments" },
      { status: 500 },
    );
  }
}
