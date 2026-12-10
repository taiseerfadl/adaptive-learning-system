import { NextRequest, NextResponse } from "next/server";
import {
  getCourseById,
  updateCourse,
  deleteCourse,
} from "@/services/course-service";
import { requireRole } from "@/lib/auth/authorization";
import { updateCourseSchema } from "@/lib/validators/course-schema";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const courseId = parseInt(id, 10);
    if (isNaN(courseId)) {
      return NextResponse.json(
        { success: false, message: "Invalid course ID" },
        { status: 400 },
      );
    }

    const course = await getCourseById(courseId);
    if (!course) {
      return NextResponse.json(
        { success: false, message: "Course not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, course });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load course" },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireRole("ADMIN", "INSTITUTION", "INSTRUCTOR");
    const { id } = await params;
    const courseId = parseInt(id, 10);

    const existing = await getCourseById(courseId);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Course not found" },
        { status: 404 },
      );
    }

    if (
      user.role === "INSTRUCTOR" &&
      existing.instructorId !== user.id
    ) {
      return NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 },
      );
    }

    if (
      user.role === "INSTITUTION" &&
      existing.institutionId !== user.id
    ) {
      return NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = updateCourseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات التحديث غير صالحة", errors: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const updated = await updateCourse(courseId, parsed.data as any);
    return NextResponse.json({ success: true, course: updated });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update course" },
      { status },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { user } = await requireRole("ADMIN", "INSTITUTION", "INSTRUCTOR");
    const { id } = await params;
    const courseId = parseInt(id, 10);

    const existing = await getCourseById(courseId);
    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Course not found" },
        { status: 404 },
      );
    }

    if (
      (user.role === "INSTRUCTOR" && existing.instructorId !== user.id) ||
      (user.role === "INSTITUTION" && existing.institutionId !== user.id)
    ) {
      return NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 },
      );
    }

    await deleteCourse(courseId);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to delete course" },
      { status },
    );
  }
}
