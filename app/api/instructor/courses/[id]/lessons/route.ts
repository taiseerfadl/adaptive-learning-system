import { NextResponse } from "next/server";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import { createLessonSchema } from "@/lib/validators/lesson-schema";
import { createCourseLesson } from "@/services/instructor-content-service";

export const runtime = "nodejs";

export async function POST(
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
    const validation = createLessonSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "يرجى التحقق من بيانات الدرس",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const lesson = await createCourseLesson(
      auth.user.id,
      courseId,
      validation.data,
    );

    return NextResponse.json(
      {
        success: true,
        message: "تم إنشاء الدرس بنجاح",
        data: { lesson },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error) {
      const map: Record<string, { status: number; message: string }> = {
        COURSE_NOT_FOUND: {
          status: 404,
          message: "الدورة غير موجودة أو غير مصرح لك بها",
        },
        MODULE_NOT_FOUND: { status: 404, message: "الوحدة المحددة غير موجودة" },
        YOUTUBE_URL_REQUIRED: {
          status: 400,
          message: "يرجى إدخال رابط فيديو YouTube للدورة المجانية",
        },
        INVALID_YOUTUBE_URL: {
          status: 400,
          message: "رابط YouTube غير صالح. تأكد من إدخال رابط فيديو صحيح.",
        },
        CLOUDFLARE_UID_REQUIRED: {
          status: 400,
          message:
            "يرجى رفع الفيديو عبر Cloudflare Stream أو إدخال معرّف الفيديو (UID) للدورة المدفوعة.",
        },
      };
      if (map[error.message]) {
        return NextResponse.json(
          { success: false, message: map[error.message].message },
          { status: map[error.message].status },
        );
      }
    }

    console.error("LESSONS_POST_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر إنشاء الدرس" },
      { status: 500 },
    );
  }
}
