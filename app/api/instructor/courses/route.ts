import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/authorization";
import { listInstructorCourses } from "@/services/instructor-service";
import { createCourse } from "@/services/course-service";
import { createCourseSchema } from "@/lib/validators/course-schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user } = await requireRole("INSTRUCTOR", "ADMIN", "INSTITUTION");
    const courses = await listInstructorCourses(user.id);
    return NextResponse.json({ success: true, courses });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load courses" },
      { status },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole("INSTRUCTOR", "ADMIN", "INSTITUTION");
    const body = await request.json();
    const parsed = createCourseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات الدورة غير صالحة", errors: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const course = await createCourse({
      ...parsed.data,
      description: parsed.data.description ?? "",
      instructorId: user.role === "INSTRUCTOR" ? user.id : parsed.data.instructorId,
    } as any);

    return NextResponse.json({ success: true, course }, { status: 201 });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create course" },
      { status },
    );
  }
}
