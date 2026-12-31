import { prisma } from "@/lib/db/prisma";
import {
  updateBKTState,
  DEFAULT_BKT_PARAMS,
  type BKTConceptState,
} from "@/lib/algorithms/bkt";
import {
  evaluateConceptMastery,
  evaluateLevelCompletion,
  DEFAULT_ADAPTIVE_THRESHOLDS,
  type AdaptiveAction,
  type AdaptiveThresholds,
} from "@/lib/algorithms/adaptive-rules";
import { runKMeans, type StudentFeatureVector } from "@/lib/algorithms/k-means";
import { analyzeStudentMastery } from "@/lib/algorithms/mastery-analysis";
import {
  generateAdaptiveLessonContent,
  type AdaptiveGeminiContent,
} from "@/lib/ai/gemini-client";

export interface LessonCompletionInput {
  studentId: number;
  courseId: number;
  lessonId: number;
  timeSpentSeconds?: number;
  thresholds?: AdaptiveThresholds;
  forceRegenerate?: boolean;
}

export interface LessonAdaptiveResult {
  alreadyCompleted: boolean;
  lessonProgress: {
    lessonId: number;
    status: string;
    isMastered: boolean;
    lastScore: number | null;
    timeSpentSeconds: number;
  };
  courseProgress: {
    overallProgressPercentage: number;
    completedLessonsCount: number;
    totalLessonsCount: number;
    lastLessonId: number | null;
  };
  masteryOverview: ReturnType<typeof analyzeStudentMastery>;
  ruleDecision: {
    action: AdaptiveAction;
    reason: string;
    weakConcepts: string[];
    strongConcepts: string[];
  };
  clusterInfo: {
    clusterLabel: string;
    pedagogicalRecommendation: string | null;
  } | null;
  geminiStatus: "GENERATED" | "SKIPPED_MASTERED" | "FAILED" | "PENDING";
  adaptiveContent: AdaptiveGeminiContent | null;
  eventId: number;
  nextLessonId: number | null;
}

/**
 * Updates BKT mastery records in DB for a list of (conceptId, isCorrect) observations.
 */
export async function updateStudentConceptMasteries(
  studentId: number,
  observations: Array<{ conceptId: number; isCorrect: boolean }>,
) {
  const updatedMasteries: Array<{
    conceptId: number;
    prior: number;
    newMastery: number;
    isCorrect: boolean;
  }> = [];

  for (const obs of observations) {
    const existing = await prisma.studentConceptMastery.findUnique({
      where: {
        studentId_conceptId: {
          studentId,
          conceptId: obs.conceptId,
        },
      },
    });

    let currentState: BKTConceptState | null = null;
    if (existing) {
      let history = [];
      if (existing.historyJson) {
        try {
          history = JSON.parse(existing.historyJson);
        } catch {
          history = [];
        }
      }
      currentState = {
        conceptId: obs.conceptId,
        currentMastery: existing.pKnown,
        parameters: {
          pL0: DEFAULT_BKT_PARAMS.pL0,
          pT: existing.pLearn,
          pG: existing.pGuess,
          pS: existing.pSlip,
        },
        history,
        lastUpdated: existing.updatedAt.toISOString(),
      };
    }

    const { newState, result } = updateBKTState(
      currentState,
      obs.conceptId,
      obs.isCorrect,
    );

    await prisma.studentConceptMastery.upsert({
      where: {
        studentId_conceptId: {
          studentId,
          conceptId: obs.conceptId,
        },
      },
      update: {
        pKnown: newState.currentMastery,
        historyJson: JSON.stringify(newState.history.slice(-30)),
      },
      create: {
        studentId,
        conceptId: obs.conceptId,
        pKnown: newState.currentMastery,
        pLearn: newState.parameters.pT,
        pGuess: newState.parameters.pG,
        pSlip: newState.parameters.pS,
        historyJson: JSON.stringify(newState.history),
      },
    });

    updatedMasteries.push({
      conceptId: obs.conceptId,
      prior: result.priorProbability,
      newMastery: result.newMasteryProbability,
      isCorrect: obs.isCorrect,
    });
  }

  return updatedMasteries;
}

/**
 * Runs K-Means clustering across all enrolled students in a course and persists assignments.
 */
export async function runCourseKMeansClustering(courseId: number) {
  const enrollments = await prisma.courseEnrollment.findMany({
    where: { courseId },
    select: { studentId: true, completionRate: true },
  });

  if (enrollments.length === 0) {
    return { clusters: [], updatedCount: 0 };
  }

  const studentIds = enrollments.map((e) => e.studentId);

  const [masteries, attempts, progresses] = await Promise.all([
    prisma.studentConceptMastery.findMany({
      where: {
        studentId: { in: studentIds },
        concept: { courseId },
      },
    }),
    prisma.assessmentAttempt.findMany({
      where: {
        student_id: { in: studentIds },
        assessment: { course_id: courseId },
        graded_at: { not: null },
      },
    }),
    prisma.studentCourseProgress.findMany({
      where: {
        studentId: { in: studentIds },
        courseId,
      },
    }),
  ]);

  const vectors: StudentFeatureVector[] = enrollments.map((enr) => {
    const sMasteries = masteries.filter((m) => m.studentId === enr.studentId);
    const avgMastery =
      sMasteries.length > 0
        ? sMasteries.reduce((sum, m) => sum + m.pKnown, 0) / sMasteries.length
        : 0.15;

    const sAttempts = attempts.filter((a) => a.student_id === enr.studentId);
    const avgScore =
      sAttempts.length > 0
        ? sAttempts.reduce((sum, a) => sum + Number(a.score_percent ?? 0), 0) / sAttempts.length / 100
        : 0;

    const prog = progresses.find((p) => p.studentId === enr.studentId);
    const timeHours = (prog?.totalTimeSpentSeconds ?? 0) / 3600;

    return {
      studentId: enr.studentId,
      averageMastery: avgMastery,
      averageAssessmentScore: avgScore,
      totalAttempts: sAttempts.length,
      completionRate: (enr.completionRate ?? 0) / 100,
      timeSpentHours: timeHours,
    };
  });

  const kResult = runKMeans(vectors, 3);

  for (const vec of vectors) {
    const cluster = kResult.studentClusterMap.get(vec.studentId);
    if (!cluster) continue;

    await prisma.studentClusterAssignment.upsert({
      where: {
        studentId_courseId: {
          studentId: vec.studentId,
          courseId,
        },
      },
      update: {
        clusterIndex: cluster.id,
        clusterLabel: cluster.labelArabic,
        pedagogicalRecommendation: cluster.pedagogicalRecommendation,
        featuresJson: JSON.stringify(vec),
      },
      create: {
        studentId: vec.studentId,
        courseId,
        clusterIndex: cluster.id,
        clusterLabel: cluster.labelArabic,
        pedagogicalRecommendation: cluster.pedagogicalRecommendation,
        featuresJson: JSON.stringify(vec),
      },
    });
  }

  return {
    clusters: kResult.clusters,
    iterations: kResult.iterations,
    updatedCount: vectors.length,
  };
}

/**
 * Core continuous adaptive flow triggered after completing each lesson.
 * Distinguishes between lesson completion and concept mastery.
 */
export async function processLessonCompletionAdaptive(
  input: LessonCompletionInput,
): Promise<LessonAdaptiveResult> {
  const thresholds = input.thresholds ?? DEFAULT_ADAPTIVE_THRESHOLDS;
  const { studentId, courseId, lessonId } = input;

  // 1. Load lesson, level, course, concepts, and all lessons in course
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      level: {
        include: {
          course: {
            include: {
              levels: {
                orderBy: { levelNumber: "asc" },
                include: {
                  lessons: {
                    orderBy: { orderIndex: "asc" },
                    select: { id: true, levelId: true, orderIndex: true },
                  },
                },
              },
            },
          },
        },
      },
      concepts: true,
      assessments: {
        select: { id: true },
      },
    },
  });

  if (!lesson || lesson.level.courseId !== courseId) {
    throw new Error("LESSON_NOT_FOUND_IN_COURSE");
  }

  const course = lesson.level.course;
  const orderedLessons = course.levels.flatMap((lvl) => lvl.lessons);
  const totalLessonsCount = orderedLessons.length;
  const currentIdx = orderedLessons.findIndex((l) => l.id === lessonId);
  const nextLessonId =
    currentIdx >= 0 && currentIdx + 1 < orderedLessons.length
      ? orderedLessons[currentIdx + 1].id
      : null;

  // 2. Check existing lesson progress (idempotency guard against duplicate submissions)
  const existingLessonProgress = await prisma.lessonProgress.findUnique({
    where: { studentId_lessonId: { studentId, lessonId } },
  });

  const existingLatestEvent = await prisma.adaptiveLearningEvent.findFirst({
    where: { studentId, courseId, lessonId },
    orderBy: { createdAt: "desc" },
  });

  // 3. Gather lesson assessment attempts & responses
  const lessonAssessmentIds = lesson.assessments.map((a) => a.id);
  const lessonAttempts =
    lessonAssessmentIds.length > 0
      ? await prisma.assessmentAttempt.findMany({
          where: {
            student_id: studentId,
            assessment_id: { in: lessonAssessmentIds },
            graded_at: { not: null },
          },
          include: {
            studentAnswers: {
              select: {
                is_correct: true,
                attemptQuestion: {
                  select: { questionVersion: { select: { prompt: true } } },
                },
              },
            },
          },
          orderBy: { started_at: "desc" },
        })
      : [];

  const latestAttempt = lessonAttempts[0] ?? null;
  const lessonScorePercentage = latestAttempt
    ? Math.round(Number(latestAttempt.score_percent ?? 0))
    : existingLessonProgress?.lastScore !== null &&
        existingLessonProgress?.lastScore !== undefined
      ? Math.round(existingLessonProgress.lastScore * 100)
      : null;

  // 4. Load BKT concept masteries for lesson concepts (or course concepts if lesson has none)
  const targetConcepts =
    lesson.concepts.length > 0
      ? lesson.concepts
      : await prisma.concept.findMany({
          where: { courseId, levelId: lesson.levelId },
          take: 5,
        });

  const conceptIds = targetConcepts.map((c) => c.id);
  const masteryRecords =
    conceptIds.length > 0
      ? await prisma.studentConceptMastery.findMany({
          where: {
            studentId,
            conceptId: { in: conceptIds },
          },
        })
      : [];

  const masteryMap = new Map(masteryRecords.map((m) => [m.conceptId, m]));

  const bktStatesInput = targetConcepts.map((c) => {
    const rec = masteryMap.get(c.id);
    let history = [];
    if (rec?.historyJson) {
      try {
        history = JSON.parse(rec.historyJson);
      } catch {
        history = [];
      }
    }
    const bktState: BKTConceptState | null = rec
      ? {
          conceptId: c.id,
          currentMastery: rec.pKnown,
          parameters: {
            pL0: DEFAULT_BKT_PARAMS.pL0,
            pT: rec.pLearn,
            pG: rec.pGuess,
            pS: rec.pSlip,
          },
          history,
          lastUpdated: rec.updatedAt.toISOString(),
        }
      : null;
    return {
      conceptId: c.id,
      conceptName: c.name,
      bktState,
    };
  });

  const masteryOverview = analyzeStudentMastery(bktStatesInput, thresholds);

  // 5. Determine whether the student truly mastered the lesson (not just clicked Complete)
  const avgMasteryProb =
    masteryOverview.totalConcepts > 0
      ? masteryOverview.overallMasteryPercentage / 100
      : lessonScorePercentage !== null
        ? lessonScorePercentage / 100
        : 0.5;

  const effectiveScoreRatio =
    lessonScorePercentage !== null ? lessonScorePercentage / 100 : avgMasteryProb;

  // Combine BKT mastery and quiz score when both exist
  const combinedReadiness =
    masteryOverview.totalConcepts > 0 && lessonScorePercentage !== null
      ? avgMasteryProb * 0.6 + (lessonScorePercentage / 100) * 0.4
      : effectiveScoreRatio;

  const isMastered =
    combinedReadiness >= thresholds.highThreshold &&
    (lessonScorePercentage === null ||
      lessonScorePercentage / 100 >= thresholds.examPassingScore);

  const ruleDecisionObj = evaluateConceptMastery(
    combinedReadiness,
    lessonId,
    lesson.title,
    thresholds,
  );

  const weakConcepts = masteryOverview.concepts
    .filter((c) => c.masteryProbability < thresholds.highThreshold)
    .map((c) => c.conceptName);
  const strongConcepts = masteryOverview.concepts
    .filter((c) => c.masteryProbability >= thresholds.highThreshold)
    .map((c) => c.conceptName);

  const repeatedMistakes: string[] = [];
  for (const att of lessonAttempts.slice(0, 2)) {
    for (const resp of att.studentAnswers) {
      if (resp.is_correct === false) {
        repeatedMistakes.push(
          resp.attemptQuestion.questionVersion.prompt.slice(0, 120),
        );
      }
    }
  }

  // 6. Save LessonProgress + StudentCourseProgress + CourseEnrollment in a single transaction
  const addedSeconds = Math.max(0, input.timeSpentSeconds ?? 0);
  const alreadyCompleted = existingLessonProgress?.status === "COMPLETED";

  const txResult = await prisma.$transaction(async (tx) => {
    const savedLessonProg = await tx.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId, lessonId } },
      update: {
        status: "COMPLETED",
        isMastered,
        lastScore:
          lessonScorePercentage !== null ? lessonScorePercentage / 100 : undefined,
        timeSpentSeconds: {
          increment: alreadyCompleted ? 0 : addedSeconds,
        },
        completedAt: existingLessonProgress?.completedAt ?? new Date(),
      },
      create: {
        studentId,
        courseId,
        lessonId,
        status: "COMPLETED",
        isMastered,
        lastScore:
          lessonScorePercentage !== null ? lessonScorePercentage / 100 : null,
        attemptsCount: lessonAttempts.length,
        timeSpentSeconds: addedSeconds,
        completedAt: new Date(),
      },
    });

    const allCompleted = await tx.lessonProgress.findMany({
      where: { studentId, courseId, status: "COMPLETED" },
      select: { lessonId: true },
    });

    const completedIds = Array.from(new Set(allCompleted.map((l) => l.lessonId)));
    const overallProgressPercentage =
      totalLessonsCount > 0
        ? Math.round((completedIds.length / totalLessonsCount) * 100)
        : 0;

    const existingCourseProg = await tx.studentCourseProgress.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    });

    const savedCourseProg = await tx.studentCourseProgress.upsert({
      where: { studentId_courseId: { studentId, courseId } },
      update: {
        lastLessonId: lessonId,
        currentLevelNumber: lesson.level.levelNumber,
        completedLessonsJson: JSON.stringify(completedIds),
        overallProgressPercentage,
        totalTimeSpentSeconds: {
          increment: alreadyCompleted ? 0 : addedSeconds,
        },
        lastAccessedAt: new Date(),
      },
      create: {
        studentId,
        courseId,
        lastLessonId: lessonId,
        currentLevelNumber: lesson.level.levelNumber,
        unlockedLevelsJson: JSON.stringify([lesson.level.levelNumber]),
        completedLessonsJson: JSON.stringify(completedIds),
        overallProgressPercentage,
        totalTimeSpentSeconds: addedSeconds,
        lastAccessedAt: new Date(),
      },
    });

    await tx.courseEnrollment.updateMany({
      where: { studentId, courseId },
      data: {
        completionRate: overallProgressPercentage,
      },
    });

    // Award points only once per lesson completion
    if (!alreadyCompleted) {
      await tx.student.update({
        where: { userId: studentId },
        data: {
          progressPoints: { increment: isMastered ? 20 : 10 },
        },
      });
    }

    return {
      savedLessonProg,
      savedCourseProg,
      completedCount: completedIds.length,
      previousProgress: existingCourseProg?.overallProgressPercentage ?? 0,
    };
  });

  // 7. Return cached adaptive event on duplicate completion request unless failed or forced
  if (
    alreadyCompleted &&
    !input.forceRegenerate &&
    existingLatestEvent &&
    existingLatestEvent.geminiStatus !== "FAILED"
  ) {
    let cachedContent: AdaptiveGeminiContent | null = null;
    if (existingLatestEvent.geminiContentJson) {
      try {
        cachedContent = JSON.parse(existingLatestEvent.geminiContentJson);
      } catch {
        cachedContent = null;
      }
    }

    const cluster = await prisma.studentClusterAssignment.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    });

    return {
      alreadyCompleted: true,
      lessonProgress: {
        lessonId,
        status: txResult.savedLessonProg.status,
        isMastered: txResult.savedLessonProg.isMastered,
        lastScore: txResult.savedLessonProg.lastScore,
        timeSpentSeconds: txResult.savedLessonProg.timeSpentSeconds,
      },
      courseProgress: {
        overallProgressPercentage:
          txResult.savedCourseProg.overallProgressPercentage,
        completedLessonsCount: txResult.completedCount,
        totalLessonsCount,
        lastLessonId: txResult.savedCourseProg.lastLessonId,
      },
      masteryOverview,
      ruleDecision: {
        action: existingLatestEvent.ruleAction as AdaptiveAction,
        reason: existingLatestEvent.ruleReason,
        weakConcepts,
        strongConcepts,
      },
      clusterInfo: cluster
        ? {
            clusterLabel: cluster.clusterLabel,
            pedagogicalRecommendation: cluster.pedagogicalRecommendation,
          }
        : null,
      geminiStatus: existingLatestEvent.geminiStatus as any,
      adaptiveContent: cachedContent,
      eventId: existingLatestEvent.id,
      nextLessonId,
    };
  }

  // 8. Refresh K-Means cluster context (non-blocking fallback if needed)
  let cluster = await prisma.studentClusterAssignment.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
  });
  if (!cluster) {
    await runCourseKMeansClustering(courseId);
    cluster = await prisma.studentClusterAssignment.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    });
  }

  // 9. Call Gemini only when needed (weak/moderate mastery, or enrichment when requested/no quiz yet)
  let geminiStatus: "GENERATED" | "SKIPPED_MASTERED" | "FAILED" =
    "SKIPPED_MASTERED";
  let adaptiveContent: AdaptiveGeminiContent | null = null;

  const needsAdaptiveSupport =
    ruleDecisionObj.action === "BASIC_EXPLANATION" ||
    ruleDecisionObj.action === "PRACTICE_AND_EXAMPLES" ||
    !isMastered ||
    Boolean(input.forceRegenerate);

  if (needsAdaptiveSupport) {
    const geminiResult = await generateAdaptiveLessonContent({
      courseTitle: course.title,
      levelTitle: lesson.level.title,
      lessonTitle: lesson.title,
      lessonObjectives: lesson.objectives,
      lessonContent: lesson.content ?? lesson.description,
      targetConcepts: masteryOverview.concepts.map((c) => ({
        name: c.conceptName,
        masteryProbability: c.masteryProbability,
        status: c.statusArabic,
      })),
      lessonScorePercentage,
      ruleAction: ruleDecisionObj.action,
      ruleReason: ruleDecisionObj.descriptionArabic,
      clusterLabel: cluster?.clusterLabel,
      clusterRecommendation: cluster?.pedagogicalRecommendation,
      weakConcepts,
      strongConcepts,
      repeatedMistakes: repeatedMistakes.slice(0, 5),
      previousProgressPercentage: Math.round(txResult.previousProgress),
    });

    if (geminiResult.ok && geminiResult.content) {
      geminiStatus = "GENERATED";
      adaptiveContent = geminiResult.content;
    } else {
      geminiStatus = "FAILED";
    }
  }

  // 10. Persist AdaptiveLearningEvent in DB
  const savedEvent = await prisma.adaptiveLearningEvent.create({
    data: {
      studentId,
      courseId,
      lessonId,
      conceptId: targetConcepts[0]?.id ?? null,
      eventType: "LESSON_COMPLETED",
      masterySnapshotJson: JSON.stringify(masteryOverview.concepts),
      ruleAction: ruleDecisionObj.action,
      ruleReason: ruleDecisionObj.descriptionArabic,
      clusterLabel: cluster?.clusterLabel ?? null,
      geminiStatus,
      geminiContentJson: adaptiveContent
        ? JSON.stringify(adaptiveContent)
        : null,
    },
  });

  return {
    alreadyCompleted,
    lessonProgress: {
      lessonId,
      status: txResult.savedLessonProg.status,
      isMastered: txResult.savedLessonProg.isMastered,
      lastScore: txResult.savedLessonProg.lastScore,
      timeSpentSeconds: txResult.savedLessonProg.timeSpentSeconds,
    },
    courseProgress: {
      overallProgressPercentage:
        txResult.savedCourseProg.overallProgressPercentage,
      completedLessonsCount: txResult.completedCount,
      totalLessonsCount,
      lastLessonId: txResult.savedCourseProg.lastLessonId,
    },
    masteryOverview,
    ruleDecision: {
      action: ruleDecisionObj.action,
      reason: ruleDecisionObj.descriptionArabic,
      weakConcepts,
      strongConcepts,
    },
    clusterInfo: cluster
      ? {
          clusterLabel: cluster.clusterLabel,
          pedagogicalRecommendation: cluster.pedagogicalRecommendation,
        }
      : null,
    geminiStatus,
    adaptiveContent,
    eventId: savedEvent.id,
    nextLessonId,
  };
}

/**
 * Re-evaluates student mastery after completing Gemini-generated remedial quick-check questions.
 */
export async function submitRemedialQuickCheck(params: {
  studentId: number;
  eventId: number;
  answers: Array<{ questionIndex: number; selectedAnswer: string }>;
}) {
  const event = await prisma.adaptiveLearningEvent.findUnique({
    where: { id: params.eventId },
  });

  if (!event || event.studentId !== params.studentId) {
    throw new Error("ADAPTIVE_EVENT_NOT_FOUND");
  }

  if (!event.geminiContentJson) {
    throw new Error("NO_ADAPTIVE_CONTENT_FOR_EVENT");
  }

  const content = JSON.parse(event.geminiContentJson) as AdaptiveGeminiContent;
  const questions = content.quickCheckQuestions ?? [];
  if (questions.length === 0) {
    throw new Error("NO_QUICK_CHECK_QUESTIONS");
  }

  let correctCount = 0;
  const feedbackItems = questions.map((q, idx) => {
    const userAns = params.answers.find((a) => a.questionIndex === idx);
    const isCorrect =
      userAns?.selectedAnswer?.trim() === q.correctAnswer?.trim();
    if (isCorrect) correctCount++;
    return {
      questionIndex: idx,
      isCorrect,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      conceptName: q.conceptName,
    };
  });

  const remedialScore = correctCount / questions.length;

  // Update BKT for concepts associated with this lesson
  if (event.lessonId) {
    const lessonConcepts = await prisma.concept.findMany({
      where: { lessonId: event.lessonId },
    });

    if (lessonConcepts.length > 0) {
      const observations = lessonConcepts.map((c) => {
        const matchingItem = feedbackItems.find(
          (f) => f.conceptName && c.name.includes(f.conceptName),
        );
        return {
          conceptId: c.id,
          isCorrect: matchingItem
            ? matchingItem.isCorrect
            : remedialScore >= 0.6,
        };
      });
      await updateStudentConceptMasteries(params.studentId, observations);
    }

    if (remedialScore >= 0.7) {
      await prisma.lessonProgress.updateMany({
        where: { studentId: params.studentId, lessonId: event.lessonId },
        data: { isMastered: true, lastScore: remedialScore },
      });
    }
  }

  await prisma.adaptiveLearningEvent.update({
    where: { id: event.id },
    data: {
      remedialCompleted: true,
      remedialScore,
    },
  });

  return {
    eventId: event.id,
    remedialScore: Math.round(remedialScore * 100),
    passedRemedial: remedialScore >= 0.7,
    feedbackItems,
  };
}

/**
 * Evaluates level completion using Rule-Based Engine + BKT masteries.
 */
export async function checkLevelCompletionAdaptive(
  studentId: number,
  levelId: number,
  examScore: number,
  thresholds: AdaptiveThresholds = DEFAULT_ADAPTIVE_THRESHOLDS,
) {
  const level = await prisma.courseLevel.findUnique({
    where: { id: levelId },
    include: { concepts: true },
  });
  if (!level) throw new Error("LEVEL_NOT_FOUND");

  const masteries = await prisma.studentConceptMastery.findMany({
    where: {
      studentId,
      conceptId: { in: level.concepts.map((c) => c.id) },
    },
  });
  const mMap = new Map(masteries.map((m) => [m.conceptId, m.pKnown]));

  const conceptMasteryList = level.concepts.map((c) => ({
    conceptId: c.id,
    conceptName: c.name,
    mastery: mMap.get(c.id) ?? DEFAULT_BKT_PARAMS.pL0,
  }));

  const decision = evaluateLevelCompletion(
    examScore,
    conceptMasteryList,
    thresholds,
  );

  if (decision.canUnlockNextLevel) {
    const nextLevel = await prisma.courseLevel.findFirst({
      where: {
        courseId: level.courseId,
        levelNumber: { gt: level.levelNumber },
      },
      orderBy: { levelNumber: "asc" },
    });

    const prog = await prisma.studentCourseProgress.findUnique({
      where: {
        studentId_courseId: { studentId, courseId: level.courseId },
      },
    });

    let unlocked: number[] = [1];
    if (prog?.unlockedLevelsJson) {
      try {
        unlocked = JSON.parse(prog.unlockedLevelsJson);
      } catch {
        unlocked = [1];
      }
    }
    if (nextLevel && !unlocked.includes(nextLevel.levelNumber)) {
      unlocked.push(nextLevel.levelNumber);
    }

    await prisma.studentCourseProgress.upsert({
      where: {
        studentId_courseId: { studentId, courseId: level.courseId },
      },
      update: {
        currentLevelNumber: nextLevel
          ? nextLevel.levelNumber
          : level.levelNumber,
        unlockedLevelsJson: JSON.stringify(unlocked),
      },
      create: {
        studentId,
        courseId: level.courseId,
        currentLevelNumber: nextLevel
          ? nextLevel.levelNumber
          : level.levelNumber,
        unlockedLevelsJson: JSON.stringify(unlocked),
      },
    });
  }

  return decision;
}

/**
 * Retrieves the complete cumulative learning journey for a student.
 */
export async function getStudentLearningJourney(
  studentId: number,
  courseId?: number,
) {
  const [
    enrollments,
    courseProgresses,
    lessonProgresses,
    masteries,
    attempts,
    adaptiveEvents,
    clusters,
  ] = await Promise.all([
    prisma.courseEnrollment.findMany({
      where: { studentId, ...(courseId ? { courseId } : {}) },
      include: { course: { select: { id: true, title: true, code: true } } },
    }),
    prisma.studentCourseProgress.findMany({
      where: { studentId, ...(courseId ? { courseId } : {}) },
    }),
    prisma.lessonProgress.findMany({
      where: { studentId, ...(courseId ? { courseId } : {}) },
      include: { lesson: { select: { id: true, title: true, levelId: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.studentConceptMastery.findMany({
      where: {
        studentId,
        ...(courseId ? { concept: { courseId } } : {}),
      },
      include: { concept: { select: { id: true, name: true, code: true, courseId: true } } },
      orderBy: { pKnown: "desc" },
    }),
    prisma.assessmentAttempt.findMany({
      where: {
        student_id: studentId,
        ...(courseId ? { assessment: { course_id: courseId } } : {}),
      },
      include: {
        assessment: { select: { id: true, title: true, type: true, course_id: true } },
      },
      orderBy: { started_at: "desc" },
    }),
    prisma.adaptiveLearningEvent.findMany({
      where: { studentId, ...(courseId ? { courseId } : {}) },
      include: {
        lesson: { select: { id: true, title: true } },
        course: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.studentClusterAssignment.findMany({
      where: { studentId, ...(courseId ? { courseId } : {}) },
    }),
  ]);

  const totalTimeSpentSeconds = courseProgresses.reduce(
    (sum, p) => sum + p.totalTimeSpentSeconds,
    0,
  );

  return {
    enrollments,
    courseProgresses,
    lessonProgresses,
    totalTimeSpentSeconds,
    masteries: masteries.map((m) => ({
      conceptId: m.conceptId,
      conceptName: m.concept.name,
      courseId: m.concept.courseId,
      pKnown: m.pKnown,
      masteryPercentage: Math.round(m.pKnown * 100),
      status:
        m.pKnown >= 0.8
          ? "متقن"
          : m.pKnown >= 0.4
            ? "قيد التقدم"
            : "بحاجة لمراجعة",
      history: m.historyJson ? JSON.parse(m.historyJson) : [],
    })),
    attempts,
    adaptiveEvents: adaptiveEvents.map((ev) => ({
      ...ev,
      geminiContent: ev.geminiContentJson
        ? JSON.parse(ev.geminiContentJson)
        : null,
    })),
    clusters,
  };
}