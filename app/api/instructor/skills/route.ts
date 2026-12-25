import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import {
  createInstructorSkill,
  listInstructorSkillsWorkspace,
} from "@/services/instructor-skills-service";

export const runtime = "nodejs";

const createSkillSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "اسم المهارة يجب ألا يقل عن حرفين")
    .max(150, "اسم المهارة طويل جدًا"),
  description: z.string().trim().max(2000).optional().nullable(),
  category: z.string().trim().max(120).optional().nullable(),
  level: z.enum(["beginner", "intermediate", "advanced"]).default("intermediate"),
});

export async function GET() {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const workspace = await listInstructorSkillsWorkspace(auth.user.id);
    return NextResponse.json({ success: true, data: workspace });
  } catch (error) {
    console.error("SKILLS_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب المهارات والموضوعات" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const validation = createSkillSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "بيانات المهارة غير صالحة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const skill = await createInstructorSkill(auth.user.id, validation.data);
    return NextResponse.json(
      {
        success: true,
        message: "تمت إضافة المهارة بنجاح",
        data: { skill },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "DUPLICATE_SKILL") {
      return NextResponse.json(
        { success: false, message: "هذه المهارة مضافة مسبقًا لديك" },
        { status: 409 },
      );
    }
    console.error("SKILLS_POST_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر إضافة المهارة" },
      { status: 500 },
    );
  }
}
