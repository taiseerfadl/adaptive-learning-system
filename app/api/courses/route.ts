import { NextRequest, NextResponse } from "next/server";
import { listCourses, createCourse } from "@/services/course-service";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import { requireRole } from "@/lib/auth/authorization";
import { createCourseSchema } from "@/lib/validators/course-schema";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const search = searchParams.get("search") || undefined;
    const category = searchParams.get("category") || undefined;
    const level = searchParams.get("level") || undefined;
    const priceType = searchParams.get("priceType") || undefined;
    const institutionIdParam = searchParams.get("institutionId");

    let institutionId: number | undefined = undefined;
    if (institutionIdParam) {
      institutionId = parseInt(institutionIdParam, 10);
    }

    const courses = await listCourses({
      institutionId,
      category,
      level,
      priceType,
      status,
      search,
    });

    return NextResponse.json({ success: true, courses });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load courses" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireRole("ADMIN", "INSTITUTION", "INSTRUCTOR");
    const body = await request.json();
    const parsed = createCourseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "بيانات الدورة غير صالحة",
          errors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const institutionId =
      user.role === "INSTITUTION"
        ? user.id
        : await getSessionInstitutionId();

    const courseData = {
      ...parsed.data,
      description: parsed.data.description ?? "",
      instructorId:
        user.role === "INSTRUCTOR" ? user.id : parsed.data.instructorId,
    };

    const course = await createCourse(
      courseData as any,
      institutionId ?? undefined,
    );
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
