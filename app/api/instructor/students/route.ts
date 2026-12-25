import { NextResponse } from "next/server";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import { listAllInstructorStudents } from "@/services/instructor-students-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const students = await listAllInstructorStudents(auth.user.id);
    return NextResponse.json({ success: true, data: { students } });
  } catch (error) {
    console.error("INSTRUCTOR_STUDENTS_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب قائمة الطلاب" },
      { status: 500 },
    );
  }
}
