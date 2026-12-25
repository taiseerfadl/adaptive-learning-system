import { NextResponse } from "next/server";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import { updateLessonSchema } from "@/lib/validators/lesson-schema";
import {
  deleteCourseLesson,
  getCourseLessonById,
  updateCourseLesson,
} from "@/services/instructor-content-service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; lessonId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id, lessonId: rawLessonId } = await context.params;
    const courseId = parsePositiveIntId(id);
    const lessonId = parsePositiveIntId(rawLessonId);
    if (!courseId || !lessonId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة أو الدرس غير صالح" },
        { status: 400 },
      );
    }

    const result = await getCourseLessonById(auth.user.id, courseId, lessonId);
    if (!result) {
      return NextResponse.json(
        { success: false, message: "الدرس غير موجود" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof Error && error.message === "COURSE_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "الدورة غير موجودة أو غير مصرح لك بها" },
        { status: 404 },
      );
    }
    console.error("LESSON_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب بيانات الدرس" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; lessonId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id, lessonId: rawLessonId } = await context.params;
    const courseId = parsePositiveIntId(id);
    const lessonId = parsePositiveIntId(rawLessonId);
    if (!courseId || !lessonId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة أو الدرس غير صالح" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);
    const validation = updateLessonSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "بيانات تحديث الدرس غير صالحة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const lesson = await updateCourseLesson(
      auth.user.id,
      courseId,
      lessonId,
      validation.data,
    );

    return NextResponse.json({
      success: true,
      message: "تم تحديث الدرس بنجاح",
      data: { lesson },
    });
  } catch (error) {
    if (error instanceof Error) {
      const map: Record<string, { status: number; message: string }> = {
        COURSE_NOT_FOUND: {
          status: 404,
          message: "الدورة غير موجودة أو غير مصرح لك بها",
        },
        LESSON_NOT_FOUND: { status: 404, message: "الدرس غير موجود" },
        YOUTUBE_URL_REQUIRED: {
          status: 400,
          message: "يرجى إدخال رابط فيديو YouTube للدورة المجانية",
        },
        INVALID_YOUTUBE_URL: {
          status: 400,
          message: "رابط YouTube غير صالح.",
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
    console.error("LESSON_PATCH_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر تحديث الدرس" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; lessonId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id, lessonId: rawLessonId } = await context.params;
    const courseId = parsePositiveIntId(id);
    const lessonId = parsePositiveIntId(rawLessonId);
    if (!courseId || !lessonId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة أو الدرس غير صالح" },
        { status: 400 },
      );
    }

    await deleteCourseLesson(auth.user.id, courseId, lessonId);
    return NextResponse.json({
      success: true,
      message: "تم حذف الدرس بنجاح",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "COURSE_NOT_FOUND" ||
        error.message === "LESSON_NOT_FOUND")
    ) {
      return NextResponse.json(
        { success: false, message: "الدرس أو الدورة غير موجودة" },
        { status: 404 },
      );
    }
    console.error("LESSON_DELETE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر حذف الدرس" },
      { status: 500 },
    );
  }
}
