import { NextResponse } from "next/server";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import {
  updateCourseSchema,
  updateCourseStatusSchema,
} from "@/lib/validators/course-schema";
import {
  getInstructorCourseById,
  permanentlyDeleteInstructorCourse,
  softDeleteInstructorCourse,
  updateInstructorCourse,
  updateInstructorCourseStatus,
} from "@/services/instructor-service";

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

    const course = await getInstructorCourseById(auth.user.id, courseId);
    if (!course) {
      return NextResponse.json(
        { success: false, message: "لم يتم العثور على الدورة" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: { course } });
  } catch (error) {
    console.error("INSTRUCTOR_COURSE_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب بيانات الدورة" },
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
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "بيانات الطلب غير صالحة" },
        { status: 400 },
      );
    }

    // Status-only update vs full course update
    const keys = Object.keys(body);
    if (keys.length === 1 && keys[0] === "status") {
      const statusCheck = updateCourseStatusSchema.safeParse(body);
      if (!statusCheck.success) {
        return NextResponse.json(
          { success: false, message: "حالة الدورة غير صالحة" },
          { status: 400 },
        );
      }

      const course = await updateInstructorCourseStatus(
        auth.user.id,
        courseId,
        statusCheck.data.status,
      );
      return NextResponse.json({
        success: true,
        message: "تم تحديث حالة الدورة بنجاح",
        data: { course },
      });
    }

    const validation = updateCourseSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "يرجى التحقق من صحة البيانات المدخلة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const course = await updateInstructorCourse(
      auth.user.id,
      courseId,
      validation.data,
    );

    return NextResponse.json({
      success: true,
      message: "تم تحديث بيانات الدورة بنجاح",
      data: { course },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "COURSE_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "الدورة غير موجودة أو لا تملك صلاحية تعديلها" },
          { status: 404 },
        );
      }
      if (error.message.startsWith("PUBLISH_INCOMPLETE:")) {
        const missing = error.message.replace("PUBLISH_INCOMPLETE:", "");
        return NextResponse.json(
          {
            success: false,
            message: `لا يمكن نشر الدورة قبل استكمال: ${missing}.`,
          },
          { status: 400 },
        );
      }
    }

    console.error("INSTRUCTOR_COURSE_PATCH_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "حدث خطأ أثناء تحديث الدورة" },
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
    if (!courseId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة غير صالح" },
        { status: 400 },
      );
    }

    const permanent =
      new URL(request.url).searchParams.get("permanent") === "true";

    if (permanent) {
      await permanentlyDeleteInstructorCourse(auth.user.id, courseId);
      return NextResponse.json({
        success: true,
        message: "تم حذف الدورة نهائيًا بنجاح",
      });
    }

    await softDeleteInstructorCourse(auth.user.id, courseId);
    return NextResponse.json({
      success: true,
      message: "تم نقل الدورة إلى سلة المهملات بنجاح",
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "COURSE_NOT_FOUND") {
        return NextResponse.json(
          { success: false, message: "الدورة غير موجودة أو لا تملك صلاحية حذفها" },
          { status: 404 },
        );
      }
      if (error.message.startsWith("COURSE_HAS_ENROLLMENTS:")) {
        const count = error.message.split(":")[1] ?? "1";
        return NextResponse.json(
          {
            success: false,
            message: `لا يمكن الحذف النهائي لوجود ${count} طالب مسجل في هذه الدورة.`,
          },
          { status: 409 },
        );
      }
    }
    console.error("INSTRUCTOR_COURSE_DELETE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "حدث خطأ أثناء حذف الدورة" },
      { status: 500 },
    );
  }
}
