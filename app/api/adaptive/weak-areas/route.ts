import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { getUserForSession } from "@/services/auth-service";
import { parsePositiveIntId } from "@/lib/auth/instructor-guard";
import { analyzeStudentAdaptiveProfile } from "@/services/adaptive-learning-service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("accessToken")?.value;
    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "يجب تسجيل الدخول أولًا" },
        { status: 401 },
      );
    }

    const payload = verifyAccessToken(accessToken);
    const user = await getUserForSession(payload.userId, payload.sessionId);

    const { searchParams } = new URL(request.url);
    const rawStudentId = searchParams.get("studentId");
    const rawCourseId = searchParams.get("courseId");
    const courseId = rawCourseId ? parsePositiveIntId(rawCourseId) : undefined;
    if (rawCourseId && !courseId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة غير صالح" },
        { status: 400 },
      );
    }

    let targetStudentId = user.id;
    let instructorScopeId: number | undefined;

    if (user.role === "INSTRUCTOR") {
      if (!rawStudentId) {
        return NextResponse.json(
          { success: false, message: "يرجى تحديد معرّف الطالب" },
          { status: 400 },
        );
      }
      const parsedStudentId = parsePositiveIntId(rawStudentId);
      if (!parsedStudentId) {
        return NextResponse.json(
          { success: false, message: "معرّف الطالب غير صالح" },
          { status: 400 },
        );
      }
      targetStudentId = parsedStudentId;
      instructorScopeId = user.id;
    } else if (user.role === "ADMIN" && rawStudentId) {
      const parsedStudentId = parsePositiveIntId(rawStudentId);
      if (!parsedStudentId) {
        return NextResponse.json(
          { success: false, message: "معرّف الطالب غير صالح" },
          { status: 400 },
        );
      }
      targetStudentId = parsedStudentId;
    } else if (user.role !== "STUDENT" && user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, message: "غير مصرح لك بالوصول إلى تحليل نقاط الضعف" },
        { status: 403 },
      );
    }

    const profile = await analyzeStudentAdaptiveProfile(targetStudentId, {
      courseId: courseId ?? undefined,
      instructorScopeId,
    });

    return NextResponse.json({
      success: true,
      data: {
        studentId: profile.studentId,
        estimatedLevel: profile.estimatedLevel,
        overallAverageScore: profile.overallAverageScore,
        totalAttempts: profile.totalAttempts,
        masteredSkills: profile.masteredSkills,
        weakSkills: profile.weakSkills,
        weakTopics: profile.weakTopics,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "STUDENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, message: "حساب الطالب غير موجود" },
        { status: 404 },
      );
    }
    console.error("ADAPTIVE_WEAK_AREAS_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر تحليل نقاط الضعف والمهارات" },
      { status: 500 },
    );
  }
}
