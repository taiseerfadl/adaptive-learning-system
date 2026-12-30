import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/authorization";
import {
  createCourseModule,
  createModuleLesson,
  addLearningMaterial,
} from "@/services/instructor-service";
import {
  createModuleSchema,
  createLessonSchema,
  createMaterialSchema,
} from "@/lib/validators/course-schema";

export async function POST(request: NextRequest) {
  try {
    await requireRole("INSTRUCTOR", "ADMIN", "INSTITUTION");
    const body = await request.json();
    const kind = body?.kind as "module" | "lesson" | "material";

    if (kind === "module") {
      const parsed = createModuleSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, message: "بيانات الوحدة غير صالحة", errors: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const created = await createCourseModule(parsed.data);
      return NextResponse.json({ success: true, module: created }, { status: 201 });
    }

    if (kind === "lesson") {
      const parsed = createLessonSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, message: "بيانات الدرس غير صالحة", errors: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const created = await createModuleLesson(parsed.data);
      return NextResponse.json({ success: true, lesson: created }, { status: 201 });
    }

    if (kind === "material") {
      const parsed = createMaterialSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, message: "بيانات المادة التعليمية غير صالحة", errors: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const created = await addLearningMaterial(parsed.data);
      return NextResponse.json({ success: true, material: created }, { status: 201 });
    }

    return NextResponse.json(
      { success: false, message: "نوع المحتوى غير مدعوم (module | lesson | material)" },
      { status: 400 },
    );
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to save content" },
      { status },
    );
  }
}
