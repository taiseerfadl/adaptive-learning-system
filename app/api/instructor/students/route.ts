import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/authorization";
import {
  getInstructorStudentsOverview,
  gradeAttemptWithFeedback,
} from "@/services/instructor-service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const feedbackSchema = z.object({
  attemptId: z.coerce.number().int().positive(),
  feedback: z.string().min(1).max(3000),
});

export async function GET() {
  try {
    const { user } = await requireRole("INSTRUCTOR", "ADMIN", "INSTITUTION");
    const students = await getInstructorStudentsOverview(user.id);
    return NextResponse.json({ success: true, students });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load students" },
      { status },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole("INSTRUCTOR", "ADMIN", "INSTITUTION");
    const body = await request.json();
    const parsed = feedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات التقييم غير صالحة" },
        { status: 400 },
      );
    }

    const updated = await gradeAttemptWithFeedback(
      parsed.data.attemptId,
      parsed.data.feedback,
    );
    return NextResponse.json({ success: true, attempt: updated });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to save feedback" },
      { status },
    );
  }
}
