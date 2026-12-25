import { NextResponse } from "next/server";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import { restoreInstructorCourse } from "@/services/instructor-service";

export const runtime = "nodejs";

export async function POST(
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

    const course = await restoreInstructorCourse(auth.user.id, courseId);
    return NextResponse.json({
      success: true,
      message: "تمت استعادة الدورة من سلة المهملات بنجاح",
      data: { course },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "COURSE_NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          message: "الدورة غير موجودة في سلة المهملات أو لا تملك صلاحية استعادتها",
        },
        { status: 404 },
      );
    }
    console.error("INSTRUCTOR_COURSE_RESTORE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر استعادة الدورة" },
      { status: 500 },
    );
  }
}
