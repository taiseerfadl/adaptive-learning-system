import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listInstitutionStudents,
  enrollStudentInCourse,
  updateStudentEnrollmentProgress,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || undefined;

    const students = await listInstitutionStudents(institutionId, search);
    return NextResponse.json({ success: true, students });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load students" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.studentId || !body.courseId) {
      return NextResponse.json(
        { success: false, message: "studentId and courseId are required" },
        { status: 400 },
      );
    }

    const enrollment = await enrollStudentInCourse({
      institutionId,
      studentId: Number(body.studentId),
      courseId: Number(body.courseId),
      batchId: body.batchId ? Number(body.batchId) : undefined,
    });

    return NextResponse.json({ success: true, enrollment }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to enroll student" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.enrollmentId) {
      return NextResponse.json(
        { success: false, message: "enrollmentId is required" },
        { status: 400 },
      );
    }

    const updated = await updateStudentEnrollmentProgress(
      Number(body.enrollmentId),
      {
        completionRate: body.completionRate !== undefined ? Number(body.completionRate) : undefined,
        finalGrade: body.finalGrade !== undefined ? Number(body.finalGrade) : undefined,
        paymentStatus: body.paymentStatus,
        status: body.status,
      },
    );

    return NextResponse.json({ success: true, enrollment: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update enrollment" },
      { status: 500 },
    );
  }
}
