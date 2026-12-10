import { NextRequest, NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { getStudentLearningJourney } from "@/services/adaptive-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const studentUserId = await getSessionStudentId(true);
    if (!studentUserId) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const courseIdParam = searchParams.get("courseId");
    const courseId = courseIdParam ? parseInt(courseIdParam, 10) : undefined;

    const journey = await getStudentLearningJourney(studentUserId, courseId);
    return NextResponse.json({
      success: true,
      data: journey,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load learning journey" },
      { status: 500 },
    );
  }
}
