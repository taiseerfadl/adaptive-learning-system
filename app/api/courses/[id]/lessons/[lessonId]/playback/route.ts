import { NextResponse } from "next/server";
import {
  getOptionalSessionUserId,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import { getAuthorizedLessonPlayback } from "@/services/instructor-content-service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; lessonId: string }> },
) {
  try {
    const { id, lessonId: rawLessonId } = await context.params;
    const courseId = parsePositiveIntId(id);
    const lessonId = parsePositiveIntId(rawLessonId);
    if (!courseId || !lessonId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة أو الدرس غير صالح" },
        { status: 400 },
      );
    }

    const userId = await getOptionalSessionUserId();
    const playback = await getAuthorizedLessonPlayback(
      userId,
      courseId,
      lessonId,
    );

    return NextResponse.json({ success: true, data: playback });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "LESSON_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "الدرس غير موجود" },
          { status: 404 },
        );
      }
      if (error.message === "PLAYBACK_UNAUTHORIZED") {
        return NextResponse.json(
          { success: false, message: "يجب تسجيل الدخول لمشاهدة هذا الدرس" },
          { status: 401 },
        );
      }
      if (error.message === "PLAYBACK_FORBIDDEN") {
        return NextResponse.json(
          { success: false, message: "غير مصرح لك بمشاهدة هذا الدرس" },
          { status: 403 },
        );
      }
      if (error.message === "PAYMENT_REQUIRED") {
        return NextResponse.json(
          {
            success: false,
            message: "يرجى إتمام دفع رسوم الدورة للوصول إلى هذا الدرس",
          },
          { status: 402 },
        );
      }
    }

    console.error("LESSON_PLAYBACK_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب رابط التشغيل" },
      { status: 500 },
    );
  }
}
