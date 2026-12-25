import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import {
  getCourseStudentDetail,
  recordStudentAttempt,
  recordStudentAttendance,
} from "@/services/instructor-students-service";

export const runtime = "nodejs";

const actionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("attendance"),
    sessionTitle: z.string().trim().min(2).max(200),
    sessionDate: z.string().trim().min(4),
    status: z.enum(["present", "absent", "late", "excused"]),
    notes: z.string().trim().max(255).optional().nullable(),
  }),
  z.object({
    type: z.literal("attempt"),
    title: z.string().trim().min(2).max(200),
    score: z.coerce.number().min(0),
    maxScore: z.coerce.number().positive().default(100),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; studentId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id, studentId: rawStudentId } = await context.params;
    const courseId = parsePositiveIntId(id);
    const studentId = parsePositiveIntId(rawStudentId);
    if (!courseId || !studentId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة أو الطالب غير صالح" },
        { status: 400 },
      );
    }

    const detail = await getCourseStudentDetail(
      auth.user.id,
      courseId,
      studentId,
    );
    return NextResponse.json({ success: true, data: detail });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "COURSE_NOT_FOUND" ||
        error.message === "ENROLLMENT_NOT_FOUND")
    ) {
      return NextResponse.json(
        { success: false, message: "الطالب غير مسجل في هذه الدورة" },
        { status: 404 },
      );
    }
    console.error("COURSE_STUDENT_DETAIL_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب تفاصيل تقدم الطالب" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; studentId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id, studentId: rawStudentId } = await context.params;
    const courseId = parsePositiveIntId(id);
    const studentId = parsePositiveIntId(rawStudentId);
    if (!courseId || !studentId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة أو الطالب غير صالح" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);
    const validation = actionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "البيانات المرسلة غير صالحة" },
        { status: 400 },
      );
    }

    if (validation.data.type === "attendance") {
      const record = await recordStudentAttendance(auth.user.id, courseId, {
        studentId,
        sessionTitle: validation.data.sessionTitle,
        sessionDate: validation.data.sessionDate,
        status: validation.data.status,
        notes: validation.data.notes,
      });
      return NextResponse.json(
        {
          success: true,
          message: "تم تسجيل الحضور بنجاح",
          data: { record },
        },
        { status: 201 },
      );
    }

    const attempt = await recordStudentAttempt(auth.user.id, courseId, {
      studentId,
      title: validation.data.title,
      score: validation.data.score,
      maxScore: validation.data.maxScore,
    });
    return NextResponse.json(
      {
        success: true,
        message: "تم تسجيل نتيجة المحاولة بنجاح",
        data: { attempt },
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "COURSE_NOT_FOUND" ||
        error.message === "ENROLLMENT_NOT_FOUND")
    ) {
      return NextResponse.json(
        { success: false, message: "الطالب غير مسجل في هذه الدورة" },
        { status: 404 },
      );
    }
    console.error("COURSE_STUDENT_RECORD_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر حفظ السجل" },
      { status: 500 },
    );
  }
}
