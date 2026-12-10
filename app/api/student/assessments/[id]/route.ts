import { NextRequest, NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import {
  getStudentAssessmentDetails,
  submitStudentAssessmentAttempt,
} from "@/services/student-service";
import { submitAssessmentSchema } from "@/lib/validators/assessment-schema";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const studentId = await getSessionStudentId(true);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const { id } = await params;
    const assessmentId = parseInt(id, 10);
    if (isNaN(assessmentId)) {
      return NextResponse.json(
        { success: false, message: "Invalid assessment ID" },
        { status: 400 },
      );
    }

    const data = await getStudentAssessmentDetails(studentId, assessmentId);
    if (!data) {
      return NextResponse.json(
        { success: false, message: "Assessment not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load assessment" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const studentId = await getSessionStudentId(false);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "يجب تسجيل الدخول لتقديم الاختبار" },
        { status: 401 },
      );
    }

    const { id } = await params;
    const assessmentId = parseInt(id, 10);
    const body = await request.json();

    const parsed = submitAssessmentSchema.safeParse({
      ...body,
      assessmentId,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات الإجابات غير صالحة", errors: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const result = await submitStudentAssessmentAttempt({
      studentId,
      assessmentId,
      timeSpentSeconds: parsed.data.timeSpentSeconds,
      answers: parsed.data.answers,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    const status = error?.message === "MAX_ATTEMPTS_REACHED" ? 400 : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to submit assessment" },
      { status },
    );
  }
}
