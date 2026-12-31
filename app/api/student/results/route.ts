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
      where: { student_id: studentId },
      include: {
        assessment: {
          include: {
            course: { select: { id: true, title: true } },
            _count: { select: { assessmentQuestions: true } },
          },
        },
        studentAnswers: {
          select: {
            is_correct: true,
            essayGrading: {
              select: { instructor_feedback: true },
            },
          },
        },
      },
      orderBy: { started_at: "desc" },
    });

    const data = attempts.map((a) => {
      const totalQ = a.assessment._count.assessmentQuestions || a.studentAnswers.length;
      const correctQ = a.studentAnswers.filter((r) => r.is_correct).length;
      const scorePercent = a.score <= 1 ? Math.round(a.score * 100) : Math.round(a.score);
      const feedbacks = a.studentAnswers
        .map((ans) => ans.essayGrading?.instructor_feedback)
        .filter((f): f is string => typeof f === "string" && f.trim().length > 0);
      const instructorFeedback = feedbacks.length > 0 ? feedbacks.join("\n") : null;

      let outcome = "repeat_same_level";
      if (a.passed && scorePercent >= 85) {
        outcome = "advance_to_harder";
      } else if (!a.passed) {
        outcome = "remedial_required";
      }

      return {
        id: a.id.toString(),
        assessmentId: a.assessment_id.toString(),
        assessmentTitle: a.assessment.title,
        assessmentType: a.assessment.type,
        courseId: a.assessment.course_id.toString(),
        courseTitle: a.assessment.course.title,
        score: scorePercent,
        passed: a.passed,
        outcome,
        submittedAt: (a.completed_at ?? a.started_at).toISOString(),
        totalQuestions: totalQ,
        correctAnswers: correctQ,
        feedback: instructorFeedback,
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
