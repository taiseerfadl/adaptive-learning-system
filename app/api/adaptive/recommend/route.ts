import { NextRequest, NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import {
  processLessonCompletionAdaptive,
  getStudentLearningJourney,
} from "@/services/adaptive-service";
import { completeLessonSchema } from "@/lib/validators/course-schema";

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
    return NextResponse.json({
      success: true,
      adaptiveEvents: journey.adaptiveEvents,
      clusters: journey.clusters,
      masteries: journey.masteries,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load recommendations" },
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
    const parsed = completeLessonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات غير صالحة", errors: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const result = await processLessonCompletionAdaptive({
      studentId,
      courseId: parsed.data.courseId,
      lessonId: parsed.data.lessonId,
      timeSpentSeconds: parsed.data.timeSpentSeconds,
      forceRegenerate: parsed.data.forceRegenerate,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Adaptive processing failed" },
      { status: 500 },
    );
  }
}
