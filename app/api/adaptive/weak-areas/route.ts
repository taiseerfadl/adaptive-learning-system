import { NextRequest, NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import {
  getStudentLearningJourney,
  submitRemedialQuickCheck,
} from "@/services/adaptive-service";
import { remedialCheckSchema } from "@/lib/validators/assessment-schema";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const studentId = await getSessionStudentId(true);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const courseIdParam = searchParams.get("courseId");
    const courseId = courseIdParam ? parseInt(courseIdParam, 10) : undefined;

    const journey = await getStudentLearningJourney(studentId, courseId);
    const weakAreas = journey.masteries.filter((m) => m.pKnown < 0.8);

    return NextResponse.json({
      success: true,
      weakAreas,
      allMasteries: journey.masteries,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to analyze weak areas" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const studentId = await getSessionStudentId(false);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "يجب تسجيل الدخول أولاً" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = remedialCheckSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات التقييم العلاجي غير صالحة" },
        { status: 400 },
      );
    }

    const result = await submitRemedialQuickCheck({
      studentId,
      eventId: parsed.data.eventId,
      answers: parsed.data.answers,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to submit remedial check" },
      { status: 500 },
    );
  }
}
