import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import {
  listCourseEnrollmentsAndReport,
  reviewCourseEnrollment,
} from "@/services/instructor-students-service";

export const runtime = "nodejs";

const reviewSchema = z.object({
  enrollmentId: z.coerce.number().int().positive(),
  action: z.enum(["approve", "reject"]),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id } = await context.params;
    const courseId = parsePositiveIntId(id);
    if (!courseId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة غير صالح" },
        { status: 400 },
      );
    }

    const report = await listCourseEnrollmentsAndReport(auth.user.id, courseId);
    return NextResponse.json({ success: true, data: report });
  } catch (error) {
    if (error instanceof Error && error.message === "COURSE_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "الدورة غير موجودة أو غير مصرح لك بها" },
        { status: 404 },
      );
    }
    console.error("COURSE_ENROLLMENTS_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب طلاب الدورة" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id } = await context.params;
    const courseId = parsePositiveIntId(id);
    if (!courseId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة غير صالح" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);
    const validation = reviewSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "بيانات مراجعة الطلب غير صالحة" },
        { status: 400 },
      );
    }

    const updated = await reviewCourseEnrollment(
      auth.user.id,
      courseId,
      validation.data.enrollmentId,
      validation.data.action,
    );

    return NextResponse.json({
      success: true,
      message:
        validation.data.action === "approve"
          ? "تم قبول الطالب في الدورة"
          : "تم رفض طلب التسجيل",
      data: updated,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message === "COURSE_NOT_FOUND" ||
        error.message === "ENROLLMENT_NOT_FOUND"
      ) {
        return NextResponse.json(
          { success: false, message: "الطلب أو الدورة غير موجودة" },
          { status: 404 },
        );
      }
      if (error.message === "SEATS_FULL") {
        return NextResponse.json(
          { success: false, message: "اكتمل الحد الأقصى للمقاعد في هذه الدورة" },
          { status: 409 },
        );
      }
    }
    console.error("COURSE_ENROLLMENTS_PATCH_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر تحديث حالة التسجيل" },
      { status: 500 },
    );
  }
}
