import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionStudentId } from "@/lib/student-auth";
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

    const courseId = Number(body.courseId);
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { institutionId: true },
    });

    if (!course) {
      return NextResponse.json(
        { success: false, message: "الدورة غير موجودة." },
        { status: 404 },
      );
    }

    let studentId: number | undefined = body.studentId
      ? Number(body.studentId)
      : undefined;

    if (!course.institutionId) {
      const sessionStudentId = await getSessionStudentId(false);
      if (!sessionStudentId) {
        return NextResponse.json(
          { success: false, message: "يجب تسجيل الدخول كطالب للتسجيل في هذه الدورة." },
          { status: 401 },
        );
      }
      studentId = sessionStudentId;
    }

    const result = await submitRegistrationRequest({
      courseId,
      batchId: body.batchId ? Number(body.batchId) : undefined,
      studentId,
      applicantName: body.applicantName,
      applicantEmail: body.applicantEmail,
      applicantPhone: body.applicantPhone,
      notes: body.notes,
    });

    if (result.mode === "enrolled") {
      return NextResponse.json({
        success: true,
        message: "تم تسجيلك في الدورة بنجاح! يمكنك البدء بالتعلّم الآن.",
        enrollment: result.enrollment,
      });
    }

    if (result.mode === "already_enrolled") {
      return NextResponse.json({
        success: true,
        message: "أنت مسجّل بالفعل في هذه الدورة.",
        enrollment: result.enrollment,
      });
    }

    return NextResponse.json({
      success: true,
      message: "تم إرسال طلب التسجيل إلى المؤسسة بنجاح",
      request: result.request,
    });
  } catch (error: any) {
    if (error?.message === "STUDENT_AUTH_REQUIRED") {
      return NextResponse.json(
        { success: false, message: "يجب تسجيل الدخول كطالب للتسجيل في هذه الدورة." },
        { status: 401 },
      );
    }
    if (error?.message === "Course not found.") {
      return NextResponse.json(
        { success: false, message: "الدورة غير موجودة." },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to submit request" },
      { status: 500 },
    );
  }
}
