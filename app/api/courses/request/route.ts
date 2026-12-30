import { NextRequest, NextResponse } from "next/server";
import { submitRegistrationRequest } from "@/services/course-service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.courseId || !body.applicantName) {
      return NextResponse.json(
        { success: false, message: "Course ID and applicant name are required." },
        { status: 400 },
      );
    }

    const regRequest = await submitRegistrationRequest({
      courseId: Number(body.courseId),
      batchId: body.batchId ? Number(body.batchId) : undefined,
      studentId: body.studentId ? Number(body.studentId) : undefined,
      applicantName: body.applicantName,
      applicantEmail: body.applicantEmail,
      applicantPhone: body.applicantPhone,
      notes: body.notes,
    });

    return NextResponse.json({
      success: true,
      message: "تم إرسال طلب التسجيل إلى المؤسسة بنجاح",
      request: regRequest,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to submit request" },
      { status: 500 },
    );
  }
}
