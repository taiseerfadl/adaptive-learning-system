import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/authorization";
import {
  listInstructorAssessments,
  createAssessmentWithOptionalLesson,
  addQuestionToAssessment,
} from "@/services/instructor-service";
import {
  createAssessmentSchema,
  createQuestionSchema,
} from "@/lib/validators/assessment-schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user } = await requireRole("INSTRUCTOR", "ADMIN", "INSTITUTION");
    const assessments = await listInstructorAssessments(user.id);
    return NextResponse.json({ success: true, assessments });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load assessments" },
      { status },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole("INSTRUCTOR", "ADMIN", "INSTITUTION");
    const body = await request.json();

    if (body?.kind === "question") {
      const parsed = createQuestionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, message: "بيانات السؤال غير صالحة", errors: parsed.error.flatten() },
          { status: 400 },
        );
      }
      const question = await addQuestionToAssessment(parsed.data);
      return NextResponse.json({ success: true, question }, { status: 201 });
    }

    const parsed = createAssessmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات الاختبار غير صالحة", errors: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const assessment = await createAssessmentWithOptionalLesson(parsed.data);
    return NextResponse.json({ success: true, assessment }, { status: 201 });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create assessment" },
      { status },
    );
  }
}
