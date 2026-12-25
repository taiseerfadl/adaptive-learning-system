import { NextResponse } from "next/server";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import {
  createModuleSchema,
  updateModuleSchema,
} from "@/lib/validators/lesson-schema";
import {
  createCourseModule,
  deleteCourseModule,
  listCourseModulesAndLessons,
  updateCourseModule,
} from "@/services/instructor-content-service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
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

    const result = await listCourseModulesAndLessons(auth.user.id, courseId);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof Error && error.message === "COURSE_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "الدورة غير موجودة أو غير مصرح لك بها" },
        { status: 404 },
      );
    }
    console.error("MODULES_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب وحدات الدورة" },
      { status: 500 },
    );
  }
}

export async function POST(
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
    const validation = createModuleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "يرجى التحقق من بيانات الوحدة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const created = await createCourseModule(
      auth.user.id,
      courseId,
      validation.data,
    );
    return NextResponse.json(
      {
        success: true,
        message: "تمت إضافة الوحدة بنجاح",
        data: { module: created },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "COURSE_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "الدورة غير موجودة أو غير مصرح لك بها" },
        { status: 404 },
      );
    }
    console.error("MODULES_POST_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر إنشاء الوحدة" },
      { status: 500 },
    );
  }
}

export async function PATCH(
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
    const moduleId = parsePositiveIntId(String(body?.moduleId ?? ""));
    if (!moduleId) {
      return NextResponse.json(
        { success: false, message: "معرّف الوحدة غير صالح" },
        { status: 400 },
      );
    }

    const validation = updateModuleSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "بيانات تحديث الوحدة غير صالحة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const updated = await updateCourseModule(
      auth.user.id,
      courseId,
      moduleId,
      validation.data,
    );
    return NextResponse.json({
      success: true,
      message: "تم تحديث الوحدة بنجاح",
      data: { module: updated },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message === "COURSE_NOT_FOUND" ||
        error.message === "MODULE_NOT_FOUND"
      ) {
        return NextResponse.json(
          { success: false, message: "الوحدة أو الدورة غير موجودة" },
          { status: 404 },
        );
      }
    }
    console.error("MODULES_PATCH_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر تحديث الوحدة" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id } = await context.params;
    const courseId = parsePositiveIntId(id);
    const url = new URL(request.url);
    const moduleId = parsePositiveIntId(url.searchParams.get("moduleId") ?? "");

    if (!courseId || !moduleId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة أو الوحدة غير صالح" },
        { status: 400 },
      );
    }

    await deleteCourseModule(auth.user.id, courseId, moduleId);
    return NextResponse.json({
      success: true,
      message: "تم حذف الوحدة بنجاح",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "COURSE_NOT_FOUND" ||
        error.message === "MODULE_NOT_FOUND")
    ) {
      return NextResponse.json(
        { success: false, message: "الوحدة أو الدورة غير موجودة" },
        { status: 404 },
      );
    }
    console.error("MODULES_DELETE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر حذف الوحدة" },
      { status: 500 },
    );
  }
}
