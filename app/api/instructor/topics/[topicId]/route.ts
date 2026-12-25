import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import {
  deleteInstructorTopic,
  updateInstructorTopic,
} from "@/services/instructor-skills-service";

export const runtime = "nodejs";

const updateTopicSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "اسم الموضوع يجب ألا يقل عن حرفين")
    .max(150, "اسم الموضوع طويل جدًا")
    .optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  skillId: z.coerce.number().int().positive().optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ topicId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { topicId: rawTopicId } = await context.params;
    const topicId = parsePositiveIntId(rawTopicId);
    if (!topicId) {
      return NextResponse.json(
        { success: false, message: "معرّف الموضوع غير صالح" },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => null);
    const validation = updateTopicSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "بيانات تحديث الموضوع غير صالحة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const topic = await updateInstructorTopic(
      auth.user.id,
      topicId,
      validation.data,
    );
    return NextResponse.json({
      success: true,
      message: "تم تحديث الموضوع بنجاح",
      data: { topic },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "TOPIC_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "الموضوع غير موجود أو غير مصرح لك به" },
          { status: 404 },
        );
      }
      if (error.message === "DUPLICATE_TOPIC") {
        return NextResponse.json(
          { success: false, message: "يوجد لديك موضوع آخر بنفس الاسم" },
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
    console.error("TOPIC_PATCH_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر تحديث الموضوع" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ topicId: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { topicId: rawTopicId } = await context.params;
    const topicId = parsePositiveIntId(rawTopicId);
    if (!topicId) {
      return NextResponse.json(
        { success: false, message: "معرّف الموضوع غير صالح" },
        { status: 400 },
      );
    }

    await deleteInstructorTopic(auth.user.id, topicId);
    return NextResponse.json({
      success: true,
      message: "تم حذف الموضوع بنجاح",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "TOPIC_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "الموضوع غير موجود أو غير مصرح لك به" },
        { status: 404 },
      );
    }
    console.error("TOPIC_DELETE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر حذف الموضوع" },
      { status: 500 },
    );
  }
}
