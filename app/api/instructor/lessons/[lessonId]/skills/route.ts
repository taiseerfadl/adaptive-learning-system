import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import { updateLessonTopicAndSkills } from "@/services/instructor-skills-service";

export const runtime = "nodejs";

const updateLessonSkillsSchema = z.object({
  topic: z.string().trim().max(200, "موضوع الدرس طويل جدًا").optional().nullable(),
  skillIds: z.array(z.coerce.number().int().positive()).optional(),
  topicIds: z.array(z.coerce.number().int().positive()).optional(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { lessonId: rawLessonId } = await context.params;
    const lessonId = parsePositiveIntId(rawLessonId);
    if (!lessonId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدرس غير صالح" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);
    const validation = updateLessonSkillsSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "بيانات موضوع ومهارات الدرس غير صالحة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const result = await updateLessonTopicAndSkills(
      auth.user.id,
      lessonId,
      validation.data,
    );
    return NextResponse.json({
      success: true,
      message: "تم تحديث موضوع الدرس ومهاراته بنجاح",
      data: result,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "LESSON_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "الدرس غير موجود أو غير مصرح لك به" },
          { status: 404 },
        );
      }
      if (error.message === "SKILL_OWNERSHIP_MISMATCH") {
        return NextResponse.json(
          {
            success: false,
            message: "لا يمكن ربط مهارات غير مملوكة لك بهذا الدرس",
          },
          { status: 403 },
        );
      }
      if (error.message === "TOPIC_OWNERSHIP_MISMATCH") {
        return NextResponse.json(
          {
            success: false,
            message: "لا يمكن ربط موضوعات غير مملوكة لك بهذا الدرس",
          },
          { status: 403 },
        );
      }
    }
    console.error("LESSON_SKILLS_PUT_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر تحديث موضوع الدرس ومهاراته" },
      { status: 500 },
    );
  }
}
