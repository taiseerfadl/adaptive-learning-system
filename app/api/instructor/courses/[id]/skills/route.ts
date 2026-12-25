import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import { syncCourseSkills } from "@/services/instructor-skills-service";

export const runtime = "nodejs";

const syncCourseSkillsSchema = z.object({
  skillIds: z.array(z.coerce.number().int().positive()),
  topicIds: z.array(z.coerce.number().int().positive()).optional(),
});

export async function PUT(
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
    const validation = syncCourseSkillsSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "قائمة المهارات غير صالحة" },
        { status: 400 },
      );
    }

    const result = await syncCourseSkills(
      auth.user.id,
      courseId,
      validation.data.skillIds,
      validation.data.topicIds,
    );
    return NextResponse.json({
      success: true,
      message: "تم حفظ ربط المهارات والموضوعات بالدورة بنجاح",
      data: {
        courseId: String(courseId),
        skillIds: result.skillIds,
        topicIds: result.topicIds,
      },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "COURSE_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "الدورة غير موجودة أو غير مصرح لك بها" },
          { status: 404 },
        );
      }
      if (error.message === "SKILL_OWNERSHIP_MISMATCH") {
        return NextResponse.json(
          {
            success: false,
            message: "لا يمكن ربط مهارات غير مملوكة لك بهذه الدورة",
          },
          { status: 403 },
        );
      }
      if (error.message === "TOPIC_OWNERSHIP_MISMATCH") {
        return NextResponse.json(
          {
            success: false,
            message: "لا يمكن ربط موضوعات غير مملوكة لك بهذه الدورة",
          },
          { status: 403 },
        );
      }
    }
    console.error("COURSE_SKILLS_PUT_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر حفظ ربط المهارات بالدورة" },
      { status: 500 },
    );
  }
}
