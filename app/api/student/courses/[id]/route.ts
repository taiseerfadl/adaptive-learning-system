import { NextRequest, NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { getStudentCourseCurriculum } from "@/services/student-service";
import { verifyStudentCourseAccess } from "@/services/course-service";
import { processLessonCompletionAdaptive } from "@/services/adaptive-service";
import { completeLessonSchema } from "@/lib/validators/course-schema";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const studentId = await getSessionStudentId(true);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const { id } = await params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) {
      return NextResponse.json(
        { success: false, message: "Invalid course ID" },
        { status: 400 },
      );
    }

    const curriculum = await getStudentCourseCurriculum(studentId, courseId);
    if (!curriculum) {
      return NextResponse.json(
        { success: false, message: "Course not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: curriculum });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load course curriculum" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const studentId = await getSessionStudentId(false);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "يجب تسجيل الدخول لحفظ التقدم" },
        { status: 401 },
      );
    }

    const { id } = await params;
    const courseId = parseInt(id, 10);
    const body = await request.json();

    const parsed = completeLessonSchema.safeParse({
      ...body,
      courseId,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات إكمال الدرس غير صالحة", errors: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const access = await verifyStudentCourseAccess(studentId, courseId);
    if (!access.allowed) {
      return NextResponse.json(
        { success: false, message: `غير مصرح بالوصول للدورة: ${access.reason}` },
        { status: 403 },
      );
    }

    const adaptiveResult = await processLessonCompletionAdaptive({
      studentId,
      courseId,
      lessonId: parsed.data.lessonId,
      timeSpentSeconds: parsed.data.timeSpentSeconds,
      forceRegenerate: parsed.data.forceRegenerate,
    });

    return NextResponse.json({
      success: true,
      data: adaptiveResult,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to complete lesson" },
      { status: 500 },
    );
  }
}
