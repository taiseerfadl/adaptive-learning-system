import { NextRequest, NextResponse } from "next/server";
import { listCourses, createCourse } from "@/services/course-service";
import { getSessionInstitutionId } from "@/lib/institution-auth";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;
    const search = searchParams.get("search") || undefined;
    const institutionIdParam = searchParams.get("institutionId");

    let institutionId: number | undefined = undefined;
    if (institutionIdParam) {
      institutionId = parseInt(institutionIdParam, 10);
    }

    const courses = await listCourses({
      institutionId,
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
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.title) {
      return NextResponse.json(
        { success: false, message: "Course title is required" },
        { status: 400 },
      );
    }

    const course = await createCourse(body, institutionId);
    return NextResponse.json({ success: true, course }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create course" },
      { status: 500 },
    );
  }
}
