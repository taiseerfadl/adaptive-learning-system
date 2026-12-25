import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import {
  createInstructorTopic,
  listInstructorSkillsWorkspace,
} from "@/services/instructor-skills-service";

export const runtime = "nodejs";

const createTopicSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "اسم الموضوع يجب ألا يقل عن حرفين")
    .max(150, "اسم الموضوع طويل جدًا"),
  description: z.string().trim().max(2000).optional().nullable(),
  skillId: z.coerce.number().int().positive().optional().nullable(),
});

export async function GET() {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const workspace = await listInstructorSkillsWorkspace(auth.user.id);
    return NextResponse.json({
      success: true,
      data: { topics: workspace.topics },
    });
  } catch (error) {
    console.error("TOPICS_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب الموضوعات" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const validation = createTopicSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "بيانات الموضوع غير صالحة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const topic = await createInstructorTopic(auth.user.id, validation.data);
    return NextResponse.json(
      {
        success: true,
        message: "تمت إضافة الموضوع بنجاح",
        data: { topic },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "DUPLICATE_TOPIC") {
        return NextResponse.json(
          { success: false, message: "هذا الموضوع مضاف مسبقًا لديك" },
          { status: 409 },
        );
      }
      if (error.message === "SKILL_OWNERSHIP_MISMATCH") {
        return NextResponse.json(
          { success: false, message: "لا يمكن ربط الموضوع بمهارة لا تملكها" },
          { status: 403 },
        );
      }
    }
    console.error("TOPICS_POST_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر إضافة الموضوع" },
      { status: 500 },
    );
  }
}
