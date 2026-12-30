import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/authorization";
import { runCourseKMeansClustering } from "@/services/adaptive-service";
import { z } from "zod";

const schema = z.object({
  courseId: z.coerce.number().int().positive(),
});

export async function POST(request: NextRequest) {
  try {
    await requireRole("ADMIN", "INSTITUTION", "INSTRUCTOR");
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "courseId مطلوب" },
        { status: 400 },
      );
    }

    const result = await runCourseKMeansClustering(parsed.data.courseId);
    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    const status =
      error?.message === "AUTHENTICATION_REQUIRED"
        ? 401
        : error?.message === "FORBIDDEN"
          ? 403
          : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "K-Means clustering failed" },
      { status },
    );
  }
}
