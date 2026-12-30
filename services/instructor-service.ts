import { prisma } from "@/lib/db/prisma";

export async function listInstructorCourses(instructorId: number) {
  const courses = await prisma.course.findMany({
    where: {
      OR: [{ instructorId }, { batches: { some: { instructorId } } }],
    },
    include: {
      levels: {
        orderBy: { levelNumber: "asc" },
        include: {
          _count: { select: { lessons: true } },
        },
      },
      _count: {
        select: { enrollments: true, assessments: true, concepts: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return courses.map((c) => ({ ...c, price: Number(c.price) }));
}

export async function createCourseModule(data: {
  courseId: number;
  title: string;
  description?: string | null;
  levelNumber?: number;
  estimatedDurationMinutes?: number;
  orderIndex?: number;
}) {
  const existingCount = await prisma.courseLevel.count({
    where: { courseId: data.courseId },
  });
  const levelNumber = data.levelNumber ?? existingCount + 1;

  return prisma.courseLevel.create({
    data: {
      courseId: data.courseId,
      levelNumber,
      title: data.title,
      description: data.description ?? null,
      estimatedDurationMinutes: data.estimatedDurationMinutes ?? 30,
      orderIndex: data.orderIndex ?? levelNumber,
    },
  });
}

export async function createModuleLesson(data: {
  levelId: number;
  title: string;
  description?: string | null;
  objectives?: string | null;
  content?: string | null;
  youtubeUrl?: string | null;
  durationMinutes?: number;
  orderIndex?: number;
  conceptNames?: string[];
}) {
  const level = await prisma.courseLevel.findUnique({
    where: { id: data.levelId },
    select: { id: true, courseId: true },
  });
  if (!level) throw new Error("MODULE_NOT_FOUND");

  const existingCount = await prisma.lesson.count({
    where: { levelId: data.levelId },
  });

  return prisma.$transaction(async (tx) => {
    const lesson = await tx.lesson.create({
      data: {
        levelId: data.levelId,
        title: data.title,
        description: data.description ?? null,
        objectives: data.objectives ?? null,
        content: data.content ?? null,
        youtubeUrl: data.youtubeUrl ?? null,
        durationMinutes: data.durationMinutes ?? 15,
        orderIndex: data.orderIndex ?? existingCount + 1,
      },
    });

    if (data.conceptNames && data.conceptNames.length > 0) {
      for (const name of data.conceptNames) {
        const trimmed = name.trim();
        if (!trimmed) continue;
        const code = trimmed
          .toUpperCase()
          .replace(/[^A-Z0-9\u0600-\u06FF]+/g, "_")
          .slice(0, 40);
        await tx.concept.create({
          data: {
            courseId: level.courseId,
            levelId: level.id,
            lessonId: lesson.id,
            name: trimmed,
            code: `${code}_${lesson.id}`,
          },
        });
      }
    }

    return lesson;
  });
}

export async function addLearningMaterial(data: {
  lessonId: number;
  title: string;
  type: string;
  url?: string | null;
  content?: string | null;
  orderIndex?: number;
}) {
  const existingCount = await prisma.learningMaterial.count({
    where: { lessonId: data.lessonId },
  });

  return prisma.learningMaterial.create({
    data: {
      lessonId: data.lessonId,
      title: data.title,
      type: data.type,
      url: data.url ?? null,
      content: data.content ?? null,
      orderIndex: data.orderIndex ?? existingCount + 1,
    },
  });
}

export async function createAssessmentWithOptionalLesson(data: {
  courseId: number;
  levelId?: number | null;
  lessonId?: number | null;
  type: string;
  title: string;
  description?: string | null;
  passingScore?: number;
  timeLimitMinutes?: number;
  maxAttempts?: number;
}) {
  return prisma.assessment.create({
    data: {
      courseId: data.courseId,
      levelId: data.levelId ?? null,
      lessonId: data.lessonId ?? null,
      type: data.type,
      title: data.title,
      description: data.description ?? null,
      passingScore: data.passingScore ?? 0.7,
      timeLimitMinutes: data.timeLimitMinutes ?? 30,
      maxAttempts: data.maxAttempts ?? 3,
    },
  });
}

export async function addQuestionToAssessment(data: {
  assessmentId: number;
  conceptId?: number | null;
  questionType: "MCQ" | "TRUE_FALSE" | "SHORT_ANSWER";
  questionText: string;
  codeSnippet?: string | null;
  expectedAnswer?: string | null;
  explanation?: string | null;
  points?: number;
  difficulty?: string;
  orderIndex?: number;
  options?: Array<{ optionText: string; isCorrect: boolean }>;
}) {
  const existingCount = await prisma.question.count({
    where: { assessmentId: data.assessmentId },
  });

  return prisma.$transaction(async (tx) => {
    const question = await tx.question.create({
      data: {
        assessmentId: data.assessmentId,
        conceptId: data.conceptId ?? null,
        questionType: data.questionType,
        questionText: data.questionText,
        codeSnippet: data.codeSnippet ?? null,
        expectedAnswer: data.expectedAnswer ?? null,
        explanation: data.explanation ?? null,
        points: data.points ?? 1,
        difficulty: data.difficulty ?? "medium",
        orderIndex: data.orderIndex ?? existingCount + 1,
      },
    });

    if (data.questionType !== "SHORT_ANSWER" && data.options?.length) {
      await tx.questionOption.createMany({
        data: data.options.map((opt, idx) => ({
          questionId: question.id,
          optionText: opt.optionText,
          isCorrect: opt.isCorrect,
          orderIndex: idx + 1,
        })),
      });
    }

    return tx.question.findUnique({
      where: { id: question.id },
      include: { options: true },
    });
  });
}

export async function listInstructorAssessments(instructorId: number) {
  return prisma.assessment.findMany({
    where: {
      course: {
        OR: [{ instructorId }, { batches: { some: { instructorId } } }],
      },
    },
    include: {
      course: { select: { id: true, title: true } },
      level: { select: { id: true, title: true } },
      lesson: { select: { id: true, title: true } },
      _count: { select: { questions: true, attempts: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getInstructorStudentsOverview(instructorId: number) {
  const courses = await prisma.course.findMany({
    where: {
      OR: [{ instructorId }, { batches: { some: { instructorId } } }],
    },
    select: { id: true, title: true },
  });
  const courseIds = courses.map((c) => c.id);
  if (courseIds.length === 0) return [];

  const enrollments = await prisma.courseEnrollment.findMany({
    where: { courseId: { in: courseIds } },
    include: {
      course: { select: { id: true, title: true } },
      student: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          conceptMasteries: {
            where: { concept: { courseId: { in: courseIds } } },
            include: { concept: { select: { courseId: true, name: true } } },
          },
          clusterAssignments: {
            where: { courseId: { in: courseIds } },
          },
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  });

  return enrollments.map((enr) => {
    const courseMasteries = enr.student.conceptMasteries.filter(
      (m) => m.concept.courseId === enr.courseId,
    );
    const avgMastery =
      courseMasteries.length > 0
        ? Math.round(
            (courseMasteries.reduce((s, m) => s + m.pKnown, 0) /
              courseMasteries.length) *
              100,
          )
        : 0;
    const cluster = enr.student.clusterAssignments.find(
      (c) => c.courseId === enr.courseId,
    );

    return {
      enrollmentId: enr.id,
      studentId: enr.studentId,
      studentName: enr.student.user.name || "طالب",
      studentEmail: enr.student.user.email,
      courseId: enr.courseId,
      courseTitle: enr.course.title,
      completionRate: Math.round(enr.completionRate),
      averageMasteryPercentage: avgMastery,
      clusterLabel: cluster?.clusterLabel ?? "غير مصنف",
      enrolledAt: enr.enrolledAt,
    };
  });
}

export async function gradeAttemptWithFeedback(
  attemptId: number,
  feedback: string,
) {
  return prisma.assessmentAttempt.update({
    where: { id: attemptId },
    data: { instructorFeedback: feedback },
  });
}
