import { prisma } from "@/lib/db/prisma";
import type { Assessment } from "@/generated/prisma/client";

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

// أنواع التقييمات المعتمدة، ومقابلة الأنواع القديمة لها
const ASSESSMENT_TYPES = ["placement_test", "short_quiz", "exam", "adaptive_test"];
const LEGACY_ASSESSMENT_TYPES: Record<string, string> = {
  PLACEMENT: "placement_test",
  LESSON_QUIZ: "short_quiz",
  LEVEL_FINAL: "exam",
  PRACTICE: "short_quiz",
  REMEDIAL: "adaptive_test",
};

// تحويل أسماء أعمدة قاعدة البيانات إلى الأسماء التي تستخدمها الواجهة
function toAssessmentDto(a: Assessment) {
  return {
    id: a.id,
    courseId: a.course_id,
    levelId: a.level_id,
    lessonId: a.lesson_id,
    type: a.type,
    title: a.title,
    description: a.description,
    passingScore: a.passing_score,
    timeLimitMinutes: a.time_limit_minutes,
    maxAttempts: a.max_attempts,
    isPublished: a.is_published,
    createdAt: a.created_at,
  };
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
  const type = LEGACY_ASSESSMENT_TYPES[data.type] ?? data.type;
  if (!ASSESSMENT_TYPES.includes(type)) {
    throw new Error("INVALID_ASSESSMENT_TYPE");
  }

  const assessment = await prisma.assessment.create({
    data: {
      course_id: data.courseId,
      level_id: data.levelId ?? null,
      lesson_id: data.lessonId ?? null,
      type,
      title: data.title,
      description: data.description ?? null,
      passing_score: data.passingScore ?? 0.7,
      time_limit_minutes: data.timeLimitMinutes ?? 30,
      max_attempts: data.maxAttempts ?? 3,
    },
  });

  return toAssessmentDto(assessment);
}

// TODO: يجب أن تمر إضافة السؤال عبر خدمة بنك الأسئلة
// (questions + question_versions + question_answer_keys + assessment_questions)
export async function addQuestionToAssessment(_data: {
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
}): Promise<never> {
  throw new Error("USE_QUESTION_BANK");
}

export async function listInstructorAssessments(instructorId: number) {
  const assessments = await prisma.assessment.findMany({
    where: {
      deleted_at: null,
      course: {
        OR: [{ instructorId }, { batches: { some: { instructorId } } }],
      },
    },
    include: {
      course: { select: { id: true, title: true } },
      courseLevel: { select: { id: true, title: true } },
      lesson: { select: { id: true, title: true } },
      _count: {
        select: { assessmentQuestions: true, assessmentAttempts: true },
      },
    },
    orderBy: { created_at: "desc" },
  });

  return assessments.map((a) => ({
    ...toAssessmentDto(a),
    course: a.course,
    level: a.courseLevel,
    lesson: a.lesson,
    _count: {
      questions: a._count.assessmentQuestions,
      attempts: a._count.assessmentAttempts,
    },
  }));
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

// لا يوجد تعليق على مستوى المحاولة في المخطط الجديد:
// تعليق المدرب يحفظ لكل إجابة مقالية في essay_gradings.instructor_feedback
export async function gradeAttemptWithFeedback(
  _attemptId: number,
  _feedback: string,
): Promise<never> {
  throw new Error("USE_ESSAY_GRADING");
}