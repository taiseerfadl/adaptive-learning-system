import { NextResponse } from "next/server";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import { createCourseSchema } from "@/lib/validators/course-schema";
import {
  createInstructorCourse,
  listInstructorCourses,
  listTrashedInstructorCourses,
} from "@/services/instructor-service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const trashed = searchParams.get("trashed") === "true";

    const courses = trashed
      ? await listTrashedInstructorCourses(auth.user.id)
      : await listInstructorCourses(auth.user.id);
    return NextResponse.json({ success: true, data: { courses } });
  } catch (error) {
    if (error instanceof Error && error.message === "INSTRUCTOR_FORBIDDEN") {
      return NextResponse.json(
        { success: false, message: "هذا الحساب لا يملك ملف مدرب" },
        { status: 403 },
      );
    }

    console.error("INSTRUCTOR_COURSES_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب قائمة الدورات" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, message: "صيغة البيانات المرسلة غير صالحة" },
        { status: 400 },
      );
    }

    const validation = createCourseSchema.safeParse(body);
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

    const course = await createInstructorCourse(auth.user.id, validation.data);

    return NextResponse.json(
      {
        success: true,
        message: "تم إنشاء الدورة وحفظها كمسودة بنجاح",
        data: { course },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "INSTRUCTOR_FORBIDDEN") {
      return NextResponse.json(
        { success: false, message: "هذا الحساب لا يملك صلاحية إنشاء دورة" },
        { status: 403 },
      );
    }

    console.error("INSTRUCTOR_COURSE_CREATE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "حدث خطأ أثناء حفظ الدورة" },
      { status: 500 },
    );
  }
}
