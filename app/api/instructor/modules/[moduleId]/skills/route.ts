import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import { syncModuleSkillsAndTopics } from "@/services/instructor-skills-service";

export const runtime = "nodejs";

const syncModuleSchema = z.object({
  skillIds: z.array(z.coerce.number().int().positive()).optional(),
  topicIds: z.array(z.coerce.number().int().positive()).optional(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ moduleId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { moduleId: rawModuleId } = await context.params;
    const moduleId = parsePositiveIntId(rawModuleId);
    if (!moduleId) {
      return NextResponse.json(
        { success: false, message: "معرّف الوحدة غير صالح" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);
    const validation = syncModuleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: "بيانات ربط الوحدة غير صالحة" },
        { status: 400 },
      );
    }

    const result = await syncModuleSkillsAndTopics(
      auth.user.id,
      moduleId,
      validation.data,
    );
    return NextResponse.json({
      success: true,
      message: "تم حفظ ربط المهارات والموضوعات بالوحدة بنجاح",
      data: result,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "MODULE_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "الوحدة غير موجودة أو غير مصرح لك بها" },
          { status: 404 },
        );
      }
      if (error.message === "SKILL_OWNERSHIP_MISMATCH") {
        return NextResponse.json(
          {
            success: false,
            message: "لا يمكن ربط مهارات غير مملوكة لك بهذه الوحدة",
          },
          { status: 403 },
        );
      }
      if (error.message === "TOPIC_OWNERSHIP_MISMATCH") {
        return NextResponse.json(
          {
            success: false,
            message: "لا يمكن ربط موضوعات غير مملوكة لك بهذه الوحدة",
          },
          { status: 403 },
        );
      }
    }
    console.error("MODULE_SKILLS_PUT_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر حفظ ربط المهارات والموضوعات بالوحدة" },
      { status: 500 },
    );
  }
}
