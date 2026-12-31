import { prisma } from "@/lib/db/prisma";

export interface StudentDashboardStatsData {
  totalCourses: number;
  completedCourses: number;
  inProgressCourses: number;
  averageCompletion: number;
  progressPoints: number;
  masteredSkillsCount: number;
  totalStudyHours: number;
}

export interface StudentRecentCourseItem {
  id: number;
  title: string;
  code: string | null;
  instructorName: string;
  completionRate: number;
  currentLevelNumber: number;
  enrolledAt: string;
  status: string;
}

export interface StudentLearningPathLevel {
  levelNumber: number;
  levelId: number;
  title: string;
  description: string | null;
  status: "completed" | "current" | "locked";
  lessonsCount: number;
}

export interface StudentSkillItem {
  id: number;
  name: string;
  code: string;
  masteryPercentage: number;
  status: "mastered" | "in_progress" | "needs_review";
  statusArabic: string;
}

export interface StudentAssessmentItem {
  id: number;
  title: string;
  courseTitle: string;
  type: string;
  typeArabic: string;
  durationMinutes: number;
  status: "available" | "completed" | "needs_retake";
  statusArabic: string;
  score?: number | null;
  passed?: boolean;
}

export interface StudentRecommendationItem {
  id: string;
  type: "placement" | "weak_concept" | "next_lesson" | "ai_tutor";
  title: string;
  description: string;
  actionText: string;
  actionHref: string;
  badgeArabic: string;
}

export interface StudentStudyPlanTask {
  id: string;
  title: string;
  category: "lesson" | "quiz" | "revision";
  categoryArabic: string;
  dueText: string;
  isCompleted: boolean;
  actionHref: string;
}

export interface StudentDashboardResponse {
  student: {
    id: number;
    name: string;
    email: string | null;
    major: string | null;
    academicLevel: string | null;
    progressPoints: number;
  };
  stats: StudentDashboardStatsData;
  recentCourses: StudentRecentCourseItem[];
  learningPath: {
    courseId: number;
    courseTitle: string;
    currentLevelNumber: number;
    levels: StudentLearningPathLevel[];
  } | null;
  skillTree: StudentSkillItem[];
  upcomingAssessments: StudentAssessmentItem[];
  recommendations: StudentRecommendationItem[];
  studyPlan: StudentStudyPlanTask[];
}

export async function getStudentDashboardData(
  studentUserId?: number | null,
): Promise<StudentDashboardResponse | null> {
  let user = null;

  if (studentUserId) {
    user = await prisma.user.findUnique({
      where: { id: studentUserId },
      include: { student: true },
    });
  }

  // Graceful fallback to first student if not found or unauthenticated
  if (!user || user.role !== "STUDENT" || !user.student) {
    user = await prisma.user.findFirst({
      where: { role: "STUDENT" },
      include: { student: true },
    });
  }

  if (!user || !user.student) {
    return null;
  }

  const studentId = user.id;

  // 1. Fetch Enrollments
  const enrollments = await prisma.courseEnrollment.findMany({
    where: { studentId },
    include: {
      course: {
        include: {
          instructor: {
            include: { user: { select: { name: true } } },
          },
          levels: {
            orderBy: { levelNumber: "asc" },
            include: { _count: { select: { lessons: true } } },
          },
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  });

  // 2. Fetch Student Adaptive Course Progress
  const courseProgresses = await prisma.studentCourseProgress.findMany({
    where: { studentId },
  });
  const progressMap = new Map(courseProgresses.map((p) => [p.courseId, p]));

  // 3. Fetch Student Concept Masteries (BKT)
  const masteries = await prisma.studentConceptMastery.findMany({
    where: { studentId },
    include: { concept: true },
    orderBy: { pKnown: "desc" },
  });

  // 4. Fetch Assessments and Attempts
  const attempts = await prisma.assessmentAttempt.findMany({
    where: { student_id: studentId },
    include: { assessment: true },
    orderBy: { started_at: "desc" },
  });
  const completedAssessmentIds = new Set(
    attempts.filter((a) => a.passed).map((a) => a.assessment_id),
  );
  const attemptedAssessmentIds = new Set(attempts.map((a) => a.assessment_id));

  // Compute Overall Stats
  const totalCourses = enrollments.length;
  const completedCourses = enrollments.filter((e) => e.completionRate >= 100).length;
  const inProgressCourses = enrollments.filter(
    (e) => e.completionRate > 0 && e.completionRate < 100,
  ).length;

  const averageCompletion =
    totalCourses > 0
      ? Math.round(
          enrollments.reduce((sum, e) => sum + e.completionRate, 0) / totalCourses,
        )
      : 0;

  const masteredSkillsCount = masteries.filter((m) => m.pKnown >= 0.8).length;

  // Estimate total hours based on course durations & completion
  const totalStudyHours = Math.round(
    enrollments.reduce((sum, e) => {
      const hours = e.course.durationHours ?? 10;
      return sum + hours * (e.completionRate / 100);
    }, 0),
  );

  // Map Recent Courses
  const recentCourses: StudentRecentCourseItem[] = enrollments.map((e) => {
    const cp = progressMap.get(e.courseId);
    return {
      id: e.course.id,
      title: e.course.title,
      code: e.course.code,
      instructorName: e.course.instructor?.user?.name || "مدرب معتمد",
      completionRate: Math.round(e.completionRate),
      currentLevelNumber: cp?.currentLevelNumber ?? 1,
      enrolledAt: e.enrolledAt.toISOString(),
      status: e.status,
    };
  });

  // Map Learning Path (for primary active course)
  let learningPath: StudentDashboardResponse["learningPath"] = null;
  const primaryEnrollment = enrollments[0];

  if (primaryEnrollment && primaryEnrollment.course.levels.length > 0) {
    const course = primaryEnrollment.course;
    const cp = progressMap.get(course.id);
    const currentLvlNum = cp?.currentLevelNumber ?? 1;

    let unlockedLvlNums: number[] = [1];
    if (cp?.unlockedLevelsJson) {
      try {
        unlockedLvlNums = JSON.parse(cp.unlockedLevelsJson);
      } catch {
        unlockedLvlNums = [1];
      }
    }

    const levels: StudentLearningPathLevel[] = course.levels.map((lvl) => {
      let status: StudentLearningPathLevel["status"] = "locked";
      if (lvl.levelNumber < currentLvlNum) {
        status = "completed";
      } else if (lvl.levelNumber === currentLvlNum) {
        status = "current";
      } else if (unlockedLvlNums.includes(lvl.levelNumber)) {
        status = "current";
      }

      return {
        levelNumber: lvl.levelNumber,
        levelId: lvl.id,
        title: lvl.title,
        description: lvl.description,
        status,
        lessonsCount: lvl._count.lessons,
      };
    });

    learningPath = {
      courseId: course.id,
      courseTitle: course.title,
      currentLevelNumber: currentLvlNum,
      levels,
    };
  }

  // Map Skill Tree
  let skillTree: StudentSkillItem[] = [];
  if (masteries.length > 0) {
    skillTree = masteries.map((m) => {
      const percentage = Math.round(m.pKnown * 100);
      let status: StudentSkillItem["status"] = "needs_review";
      let statusArabic = "بحاجة لمراجعة";

      if (m.pKnown >= 0.8) {
        status = "mastered";
        statusArabic = "متقن";
      } else if (m.pKnown >= 0.4) {
        status = "in_progress";
        statusArabic = "قيد التقدم";
      }

      return {
        id: m.conceptId,
        name: m.concept.name,
        code: m.concept.code,
        masteryPercentage: percentage,
        status,
        statusArabic,
      };
    });
  } else {
    // If no BKT data yet, fetch course concepts with base priors
    const allConcepts = await prisma.concept.findMany({
      take: 6,
      orderBy: { id: "asc" },
    });
    skillTree = allConcepts.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      masteryPercentage: 15,
      status: "in_progress",
      statusArabic: "قيد التدريب الأولي",
    }));
  }

  // Map Upcoming Assessments
  const enrolledCourseIds = enrollments.map((e) => e.courseId);
  const assessments = await prisma.assessment.findMany({
    where: {
      course_id: { in: enrolledCourseIds },
      is_published: true,
      deleted_at: null,
    },
    include: {
      course: { select: { title: true } },
    },
    take: 5,
    orderBy: { created_at: "desc" },
  });

  const upcomingAssessments: StudentAssessmentItem[] = assessments.map((a) => {
    const isCompleted = completedAssessmentIds.has(a.id);
    const isAttempted = attemptedAssessmentIds.has(a.id);
    const lastAttempt = attempts.find((att) => att.assessment_id === a.id);

    let status: StudentAssessmentItem["status"] = "available";
    let statusArabic = "متاح للاختبار";

    if (isCompleted) {
      status = "completed";
      statusArabic = "تم الاجتياز بنجاح";
    } else if (isAttempted) {
      status = "needs_retake";
      statusArabic = "إعادة التقييم متاحة";
    }

    const typeArabic =
      a.type === "placement_test"
        ? "اختبار تحديد المستوى"
        : a.type === "exam"
          ? "اختبار ختام المستوى"
          : "اختبار تدريبي";

    return {
      id: a.id,
      title: a.title,
      courseTitle: a.course.title,
      type: a.type,
      typeArabic,
      durationMinutes: a.time_limit_minutes ?? 20,
      status,
      statusArabic,
      score: lastAttempt ? Math.round(lastAttempt.score * 100) : null,
      passed: lastAttempt?.passed,
    };
  });

  // Map Adaptive Recommendations
  const recommendations: StudentRecommendationItem[] = [];
  const primaryProgress = primaryEnrollment
    ? progressMap.get(primaryEnrollment.courseId)
    : null;

  if (primaryEnrollment && (!primaryProgress || !primaryProgress.placementCompleted)) {
    recommendations.push({
      id: "rec-placement",
      type: "placement",
      title: "إجراء اختبار تحديد المستوى",
      description: `ابدأ دورتك (${primaryEnrollment.course.title}) من المستوى الذي يناسب معرفتك الحالية عبر الخوارزميات التكيفية.`,
      actionText: "بدء اختبار المستوى",
      actionHref: `/student/courses/${primaryEnrollment.courseId}`,
      badgeArabic: "توصية تكيفية ذكية",
    });
  }

  const weakestMastery = masteries.find((m) => m.pKnown < 0.4);
  if (weakestMastery) {
    recommendations.push({
      id: "rec-weak-concept",
      type: "weak_concept",
      title: `مراجعة المفهوم: ${weakestMastery.concept.name}`,
      description: `أظهرت تحليلات BKT أن إتقانك لهذا المفهوم هو (${Math.round(weakestMastery.pKnown * 100)}%). استعن بمساعد Gemini للحصول على شرح مبسط وأمثلة.`,
      actionText: "مراجعة مع المساعد الذكي",
      actionHref: `/student/courses/${weakestMastery.concept.courseId}`,
      badgeArabic: "دعم تعليمي موجه",
    });
  }

  if (recommendations.length === 0 && primaryEnrollment) {
    recommendations.push({
      id: "rec-next-lesson",
      type: "next_lesson",
      title: "متابعة التقدم التعليمي",
      description: `أنت تسير بخطى ممتازة في (${primaryEnrollment.course.title}). استمر في مشاهدة الدروس وحل التمارين التفاعلية.`,
      actionText: "متابعة الدروس",
      actionHref: `/student/courses/${primaryEnrollment.courseId}`,
      badgeArabic: "خطوتك التالية",
    });
  }

  // Map Study Plan
  const studyPlan: StudentStudyPlanTask[] = [];
  if (primaryEnrollment) {
    studyPlan.push({
      id: "plan-1",
      title: `إكمال درس المستوى الحالي في (${primaryEnrollment.course.title})`,
      category: "lesson",
      categoryArabic: "درس تفاعلي",
      dueText: "اليوم",
      isCompleted: false,
      actionHref: `/student/courses/${primaryEnrollment.courseId}`,
    });

    if (upcomingAssessments.length > 0) {
      const nextAssessment = upcomingAssessments[0];
      studyPlan.push({
        id: "plan-2",
        title: `${nextAssessment.title} (${nextAssessment.courseTitle})`,
        category: "quiz",
        categoryArabic: "تقييم تكيفي",
        dueText: "هذا الأسبوع",
        isCompleted: nextAssessment.status === "completed",
        actionHref: `/student/assessments/${nextAssessment.id}`,
      });
    }

    if (weakestMastery) {
      studyPlan.push({
        id: "plan-3",
        title: `جلسة مراجعة وتمارين لمفهوم ${weakestMastery.concept.name}`,
        category: "revision",
        categoryArabic: "مراجعة ذكية",
        dueText: "مقترح غداً",
        isCompleted: false,
        actionHref: `/student/courses/${weakestMastery.concept.courseId}`,
      });
    }
  }

  return {
    student: {
      id: studentId,
      name: user.name || "طالب متميز",
      email: user.email,
      major: user.student.major,
      academicLevel: user.student.academicLevel,
      progressPoints: user.student.progressPoints,
    },
    stats: {
      totalCourses,
      completedCourses,
      inProgressCourses,
      averageCompletion,
      progressPoints: user.student.progressPoints,
      masteredSkillsCount,
      totalStudyHours,
    },
    recentCourses,
    learningPath,
    skillTree,
    upcomingAssessments,
    recommendations,
    studyPlan,
  };
}

export async function getStudentCourseCurriculum(
  studentId: number,
  courseId: number,
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      instructor: {
        include: { user: { select: { name: true, email: true } } },
      },
      levels: {
        orderBy: { levelNumber: "asc" },
        include: {
          lessons: {
            orderBy: { orderIndex: "asc" },
            include: {
              materials: { orderBy: { orderIndex: "asc" } },
              concepts: true,
              assessments: {
                where: { is_published: true, deleted_at: null },
                select: {
                  id: true,
                  title: true,
                  type: true,
                  passing_score: true,
                  time_limit_minutes: true,
                  max_attempts: true,
                  _count: { select: { assessmentQuestions: true } },
                },
              },
            },
          },
          assessments: {
            where: { is_published: true, deleted_at: null },
            select: {
              id: true,
              title: true,
              type: true,
              passing_score: true,
              time_limit_minutes: true,
            },
          },
        },
      },
      assessments: {
        where: { type: "placement_test", is_published: true, deleted_at: null },
        select: { id: true, title: true, type: true, time_limit_minutes: true },
      },
    },
  });

  if (!course) return null;

  const [
    enrollment,
    courseProgress,
    lessonProgresses,
    masteries,
    adaptiveEvents,
    cluster,
  ] = await Promise.all([
    prisma.courseEnrollment.findFirst({
      where: { studentId, courseId },
    }),
    prisma.studentCourseProgress.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    }),
    prisma.lessonProgress.findMany({
      where: { studentId, courseId },
    }),
    prisma.studentConceptMastery.findMany({
      where: { studentId, concept: { courseId } },
      include: { concept: true },
    }),
    prisma.adaptiveLearningEvent.findMany({
      where: { studentId, courseId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.studentClusterAssignment.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    }),
  ]);

  const lessonProgressMap = new Map(
    lessonProgresses.map((lp) => [lp.lessonId, lp]),
  );
  const masteryMap = new Map(masteries.map((m) => [m.conceptId, m]));

  const latestEventByLesson = new Map<number, (typeof adaptiveEvents)[number]>();
  for (const ev of adaptiveEvents) {
    if (ev.lessonId && !latestEventByLesson.has(ev.lessonId)) {
      latestEventByLesson.set(ev.lessonId, ev);
    }
  }

  return {
    course: {
      id: course.id,
      title: course.title,
      code: course.code,
      description: course.description,
      category: course.category,
      level: course.level,
      priceType: course.priceType,
      price: Number(course.price),
      completionRequirement: course.completionRequirement,
      passingPercentage: course.passingPercentage,
      instructorName: course.instructor?.user?.name || "مدرب معتمد",
    },
    enrollment,
    courseProgress,
    cluster,
    placementAssessments: course.assessments.map((a) => ({
      id: a.id,
      title: a.title,
      type: a.type,
      timeLimitMinutes: a.time_limit_minutes,
    })),
    levels: course.levels.map((lvl) => ({
      ...lvl,
      assessments: lvl.assessments.map((a) => ({
        id: a.id,
        title: a.title,
        type: a.type,
        passingScore: a.passing_score,
        timeLimitMinutes: a.time_limit_minutes,
      })),
      lessons: lvl.lessons.map((lesson) => {
        const lp = lessonProgressMap.get(lesson.id);
        const ev = latestEventByLesson.get(lesson.id);
        let adaptiveContent = null;
        if (ev?.geminiContentJson) {
          try {
            adaptiveContent = JSON.parse(ev.geminiContentJson);
          } catch {
            adaptiveContent = null;
          }
        }
        return {
          ...lesson,
          assessments: lesson.assessments.map((a) => ({
            id: a.id,
            title: a.title,
            type: a.type,
            passingScore: a.passing_score,
            timeLimitMinutes: a.time_limit_minutes,
            maxAttempts: a.max_attempts,
            _count: { questions: a._count.assessmentQuestions },
          })),
          progress: lp ?? null,
          concepts: lesson.concepts.map((c) => ({
            ...c,
            masteryProbability: masteryMap.get(c.id)?.pKnown ?? 0.15,
          })),
          latestAdaptiveEvent: ev
            ? {
                id: ev.id,
                ruleAction: ev.ruleAction,
                ruleReason: ev.ruleReason,
                geminiStatus: ev.geminiStatus,
                remedialCompleted: ev.remedialCompleted,
                remedialScore: ev.remedialScore,
                adaptiveContent,
                createdAt: ev.createdAt,
              }
            : null,
        };
      }),
    })),
  };
}

export async function getStudentAssessmentDetails(
  studentId: number,
  assessmentId: number,
) {
  const assessment = await prisma.assessment.findFirst({
    where: { id: assessmentId, is_published: true, deleted_at: null },
    include: {
      course: { select: { id: true, title: true } },
      courseLevel: { select: { id: true, title: true, levelNumber: true } },
      lesson: { select: { id: true, title: true } },
      assessmentQuestions: {
        orderBy: { order_index: "asc" },
        include: {
          question: {
            include: {
              currentVersion: {
                select: {
                  id: true,
                  version_number: true,
                  prompt: true,
                  display_data: true,
                },
              },
              questionConcepts: {
                include: {
                  concept: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!assessment) return null;

  const previousAttempts = await prisma.assessmentAttempt.findMany({
    where: { student_id: studentId, assessment_id: assessmentId },
    orderBy: { attempt_number: "desc" },
  });

  return {
    assessment,
    attemptsUsed: previousAttempts.length,
    remainingAttempts: Math.max(
      0,
      (assessment.max_attempts ?? 999) - previousAttempts.length,
    ),
    previousAttempts,
  };
}

export async function submitStudentAssessmentAttempt(params: {
  studentId: number;
  assessmentId: number;
  timeSpentSeconds?: number;
  answers: Array<{
    questionId: number;
    selectedOptionId?: number | null;
    textAnswer?: string | null;
    responseTimeSeconds?: number;
  }>;
}) {
  const { updateStudentConceptMasteries, checkLevelCompletionAdaptive } =
    await import("@/services/adaptive-service");
  const { determinePlacementLevel } = await import(
    "@/lib/algorithms/adaptive-rules"
  );

  const assessment = await prisma.assessment.findUnique({
    where: { id: params.assessmentId },
    include: {
      questions: {
        include: { options: true },
      },
    },
  });

  if (!assessment) throw new Error("ASSESSMENT_NOT_FOUND");

  const existingAttemptsCount = await prisma.assessmentAttempt.count({
    where: { studentId: params.studentId, assessmentId: assessment.id },
  });

  if (existingAttemptsCount >= assessment.maxAttempts) {
    throw new Error("MAX_ATTEMPTS_REACHED");
  }

  let totalPoints = 0;
  let earnedPoints = 0;
  const observations: Array<{ conceptId: number; isCorrect: boolean }> = [];
  const responseRecords: Array<{
    questionId: number;
    selectedOptionId: number | null;
    textAnswer: string | null;
    isCorrect: boolean;
    pointsEarned: number;
    responseTimeSeconds: number;
  }> = [];

  for (const q of assessment.questions) {
    totalPoints += q.points;
    const ans = params.answers.find((a) => a.questionId === q.id);
    let isCorrect = false;

    if (q.questionType === "SHORT_ANSWER") {
      const expected = (q.expectedAnswer || "").trim().toLowerCase();
      const given = (ans?.textAnswer || "").trim().toLowerCase();
      isCorrect = Boolean(expected && given && expected === given);
    } else {
      const selectedOpt = q.options.find((o) => o.id === ans?.selectedOptionId);
      isCorrect = Boolean(selectedOpt?.isCorrect);
    }

    const pts = isCorrect ? q.points : 0;
    earnedPoints += pts;

    if (q.conceptId) {
      observations.push({ conceptId: q.conceptId, isCorrect });
    }

    responseRecords.push({
      questionId: q.id,
      selectedOptionId: ans?.selectedOptionId ?? null,
      textAnswer: ans?.textAnswer ?? null,
      isCorrect,
      pointsEarned: pts,
      responseTimeSeconds: ans?.responseTimeSeconds ?? 0,
    });
  }

  const scoreRatio = totalPoints > 0 ? earnedPoints / totalPoints : 0;
  const passed = scoreRatio >= assessment.passingScore;

  // Save attempt & responses atomically
  const attempt = await prisma.$transaction(async (tx) => {
    const createdAttempt = await tx.assessmentAttempt.create({
      data: {
        assessmentId: assessment.id,
        studentId: params.studentId,
        attemptNumber: existingAttemptsCount + 1,
        score: Number(scoreRatio.toFixed(4)),
        passed,
        status: "completed",
        timeSpentSeconds: params.timeSpentSeconds ?? 0,
        completedAt: new Date(),
      },
    });

    if (responseRecords.length > 0) {
      await tx.questionResponse.createMany({
        data: responseRecords.map((r) => ({
          attemptId: createdAttempt.id,
          ...r,
        })),
      });
    }

    if (assessment.lessonId) {
      await tx.lessonProgress.upsert({
        where: {
          studentId_lessonId: {
            studentId: params.studentId,
            lessonId: assessment.lessonId,
          },
        },
        update: {
          lastScore: Number(scoreRatio.toFixed(4)),
          attemptsCount: { increment: 1 },
          status: passed ? "COMPLETED" : "IN_PROGRESS",
        },
        create: {
          studentId: params.studentId,
          courseId: assessment.courseId,
          lessonId: assessment.lessonId,
          status: passed ? "COMPLETED" : "IN_PROGRESS",
          lastScore: Number(scoreRatio.toFixed(4)),
          attemptsCount: 1,
          isMastered: false,
        },
      });
    }

    return createdAttempt;
  });

  // Update BKT masteries outside tx (sequential per concept)
  const bktUpdates =
    observations.length > 0
      ? await updateStudentConceptMasteries(params.studentId, observations)
      : [];

  // Handle PLACEMENT or LEVEL_FINAL adaptive rules
  let placementDecision = null;
  let levelDecision = null;

  if (assessment.type === "PLACEMENT") {
    const levels = await prisma.courseLevel.findMany({
      where: { courseId: assessment.courseId },
      include: { concepts: { select: { id: true } } },
      orderBy: { levelNumber: "asc" },
    });
    const masteries = await prisma.studentConceptMastery.findMany({
      where: {
        studentId: params.studentId,
        concept: { courseId: assessment.courseId },
      },
    });
    const mMap = new Map<number | string, number>(
      masteries.map((m) => [m.conceptId, m.pKnown]),
    );

    if (levels.length > 0) {
      placementDecision = determinePlacementLevel(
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
            studentId: params.studentId,
            courseId: assessment.courseId,
          },
        },
        update: {
          placementCompleted: true,
          placementScore: scoreRatio,
          currentLevelNumber: placementDecision.recommendedLevelNumber,
        },
        create: {
          studentId: params.studentId,
          courseId: assessment.courseId,
          placementCompleted: true,
          placementScore: scoreRatio,
          currentLevelNumber: placementDecision.recommendedLevelNumber,
        },
      });
    }
  } else if (assessment.type === "LEVEL_FINAL" && assessment.levelId) {
    levelDecision = await checkLevelCompletionAdaptive(
      params.studentId,
      assessment.levelId,
      scoreRatio,
    );
  }

  return {
    attempt,
    scorePercentage: Math.round(scoreRatio * 100),
    passed,
    earnedPoints,
    totalPoints,
    bktUpdates,
    placementDecision,
    levelDecision,
    responses: responseRecords,
  };
}
