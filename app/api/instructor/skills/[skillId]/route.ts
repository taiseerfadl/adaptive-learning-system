import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import {
  deleteInstructorSkill,
  updateInstructorSkill,
} from "@/services/instructor-skills-service";

export const runtime = "nodejs";

const updateSkillSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "اسم المهارة يجب ألا يقل عن حرفين")
    .max(150, "اسم المهارة طويل جدًا")
    .optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  category: z.string().trim().max(120).optional().nullable(),
  level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ skillId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { skillId: rawSkillId } = await context.params;
    const skillId = parsePositiveIntId(rawSkillId);
    if (!skillId) {
      return NextResponse.json(
        { success: false, message: "معرّف المهارة غير صالح" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);
    const validation = updateSkillSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "بيانات تحديث المهارة غير صالحة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const skill = await updateInstructorSkill(
      auth.user.id,
      skillId,
      validation.data,
    );
    return NextResponse.json({
      success: true,
      message: "تم تحديث المهارة بنجاح",
      data: { skill },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "SKILL_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "المهارة غير موجودة أو غير مصرح لك بها" },
          { status: 404 },
        );
      }
      if (error.message === "DUPLICATE_SKILL") {
        return NextResponse.json(
          { success: false, message: "يوجد لديك مهارة أخرى بنفس الاسم" },
          { status: 409 },
        );
      }
    }
    console.error("SKILL_PATCH_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر تحديث المهارة" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ skillId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { skillId: rawSkillId } = await context.params;
    const skillId = parsePositiveIntId(rawSkillId);
    if (!skillId) {
      return NextResponse.json(
        { success: false, message: "معرّف المهارة غير صالح" },
        { status: 400 },
      );
    }

    await deleteInstructorSkill(auth.user.id, skillId);
    return NextResponse.json({
      success: true,
      message: "تم حذف المهارة بنجاح",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "SKILL_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "المهارة غير موجودة أو غير مصرح لك بها" },
        { status: 404 },
      );
    }
    console.error("SKILL_DELETE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر حذف المهارة" },
      { status: 500 },
    );
  }
}
