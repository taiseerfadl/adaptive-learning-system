import { NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const studentId = await getSessionStudentId(false);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const attempts = await prisma.assessmentAttempt.findMany({
      where: { studentId },
      include: {
        assessment: {
          include: {
            course: { select: { id: true, title: true } },
            _count: { select: { questions: true } },
          },
        },
        responses: {
          select: { isCorrect: true },
        },
      },
      orderBy: { startedAt: "desc" },
    });

    const data = attempts.map((a) => {
      const totalQ = a.assessment._count.questions || a.responses.length;
      const correctQ = a.responses.filter((r) => r.isCorrect).length;
      const scorePercent = a.score <= 1 ? Math.round(a.score * 100) : Math.round(a.score);

      let outcome = "repeat_same_level";
      if (a.passed && scorePercent >= 85) {
        outcome = "advance_to_harder";
      } else if (!a.passed) {
        outcome = "remedial_required";
      }

      return {
        id: a.id.toString(),
        assessmentId: a.assessmentId.toString(),
        assessmentTitle: a.assessment.title,
        assessmentType: a.assessment.type,
        courseId: a.assessment.courseId.toString(),
        courseTitle: a.assessment.course.title,
        score: scorePercent,
        passed: a.passed,
        outcome,
        submittedAt: (a.completedAt ?? a.startedAt).toISOString(),
        totalQuestions: totalQ,
        correctAnswers: correctQ,
        feedback: a.instructorFeedback,
      };
    });

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load results" },
      { status: 500 },
    );
  }
}
