import { NextRequest, NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { getStudentDashboardData } from "@/services/student-service";
import { enrollStudentInCourse } from "@/services/course-service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const enrollSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  batchId: z.coerce.number().int().positive().optional().nullable(),
});

export async function GET() {
  try {
    const studentUserId = await getSessionStudentId();
    if (!studentUserId) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }
    const data = await getStudentDashboardData(studentUserId);
    return NextResponse.json({ success: true, courses: data?.recentCourses ?? [] });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load courses" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const studentUserId = await getSessionStudentId();
    if (!studentUserId) {
      return NextResponse.json(
        { success: false, message: "يرجى تسجيل الدخول كطالب أولاً" },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = enrollSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "معرف الدورة غير صالح" },
        { status: 400 },
      );
    }

    const enrollment = await enrollStudentInCourse({
      studentId: studentUserId,
      courseId: parsed.data.courseId,
      batchId: parsed.data.batchId,
    });

    return NextResponse.json({ success: true, enrollment }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "فشل التسجيل في الدورة" },
      { status: 500 },
    );
  }
}
