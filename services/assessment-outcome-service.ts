import { prisma } from "@/lib/db/prisma";
import { checkLevelCompletionAdaptive } from "@/services/adaptive-service";
import { determinePlacementLevel } from "@/lib/algorithms/adaptive-rules";

/**
 * Applies post-grading adaptive side effects for a fully graded assessment attempt:
 * - LessonProgress upsert (when linked to a lesson)
 * - Placement level determination & StudentCourseProgress upsert (placement_test)
 * - Level completion adaptive check (exam linked to a level)
 *
 * BKT concept masteries are already updated by submitAttempt / essay grading.
 */
export async function applyAssessmentOutcome(attemptId: number): Promise<void> {
  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { id: attemptId },
    select: {
      id: true,
      student_id: true,
      score: true,
      max_score: true,
      score_percent: true,
      passed: true,
      assessment: {
        select: {
          course_id: true,
          level_id: true,
          lesson_id: true,
          type: true,
        },
      },
    },
  });

  if (!attempt) return;

  const maxScore = Number(attempt.max_score);
  const scoreRatio =
    attempt.score_percent !== null
      ? Number(attempt.score_percent) / 100
      : maxScore > 0
        ? Number(attempt.score) / maxScore
        : 0;

  if (attempt.assessment.lesson_id) {
    await prisma.lessonProgress.upsert({
      where: {
        studentId_lessonId: {
          studentId: attempt.student_id,
          lessonId: attempt.assessment.lesson_id,
        },
      },
      update: {
        lastScore: Number(scoreRatio.toFixed(4)),
        attemptsCount: { increment: 1 },
        status: attempt.passed ? "COMPLETED" : "IN_PROGRESS",
      },
      create: {
        studentId: attempt.student_id,
        courseId: attempt.assessment.course_id,
        lessonId: attempt.assessment.lesson_id,
        status: attempt.passed ? "COMPLETED" : "IN_PROGRESS",
        lastScore: Number(scoreRatio.toFixed(4)),
        attemptsCount: 1,
        isMastered: false,
      },
    });
  }

  if (attempt.assessment.type === "placement_test") {
    const levels = await prisma.courseLevel.findMany({
      where: { courseId: attempt.assessment.course_id },
      include: { concepts: { select: { id: true } } },
      orderBy: { levelNumber: "asc" },
    });
    const masteries = await prisma.studentConceptMastery.findMany({
      where: {
        studentId: attempt.student_id,
        concept: { courseId: attempt.assessment.course_id },
      },
    });
    const mMap = new Map<number | string, number>(
      masteries.map((m) => [m.conceptId, m.pKnown]),
    );

    if (levels.length > 0) {
      const placementDecision = determinePlacementLevel(
        levels.map((l) => ({
          levelNumber: l.levelNumber,
          levelId: l.id,
          conceptIds: l.concepts.map((c) => c.id),
        })),
        mMap,
      );

      await prisma.studentCourseProgress.upsert({
        where: {
          studentId_courseId: {
            studentId: attempt.student_id,
            courseId: attempt.assessment.course_id,
          },
        },
        update: {
          placementCompleted: true,
          placementScore: scoreRatio,
          currentLevelNumber: placementDecision.recommendedLevelNumber,
        },
        create: {
          studentId: attempt.student_id,
          courseId: attempt.assessment.course_id,
          placementCompleted: true,
          placementScore: scoreRatio,
          currentLevelNumber: placementDecision.recommendedLevelNumber,
        },
      });
    }
  } else if (
    attempt.assessment.type === "exam" &&
    attempt.assessment.level_id
  ) {
    await checkLevelCompletionAdaptive(
      attempt.student_id,
      attempt.assessment.level_id,
      scoreRatio,
    );
  }
}
