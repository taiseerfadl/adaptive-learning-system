import { prisma } from "@/lib/db/prisma";
import {
  AssessmentSelectionMode as PrismaSelectionMode,
  Prisma,
  QuestionDifficulty as PrismaQuestionDifficulty,
  QuestionType as PrismaQuestionType,
} from "@/generated/prisma/client";
import {
  NotFoundError,
  QuestionBankError,
  ValidationError,
} from "@/lib/question-bank/errors";
import {
  assessmentListFiltersSchema,
  createAssessmentInputSchema,
  updateAssessmentInputSchema,
  type AssessmentListFilters,
  type AssessmentSelectionMode,
  type AssessmentType,
  type CreateAssessmentInput,
  type UpdateAssessmentInput,
} from "@/lib/validators/assessment-schema";
import { resolveEffectiveOwnerId } from "@/services/question-bank-service";
import type {
  Actor,
  QuestionBankType,
  QuestionDifficulty,
} from "@/types/question-bank";

const COURSE_NOT_FOUND_MESSAGE = "الدورة المطلوبة غير موجودة أو غير متاحة";
const ASSESSMENT_NOT_FOUND_MESSAGE = "الاختبار المطلوب غير موجود";

// ============================================================================
// Enum Mappers & Arabic Labels
// ============================================================================

const TO_PRISMA_SELECTION_MODE: Record<
  AssessmentSelectionMode,
  PrismaSelectionMode
> = {
  fixed: PrismaSelectionMode.FIXED,
  random: PrismaSelectionMode.RANDOM,
  hybrid: PrismaSelectionMode.HYBRID,
};

const FROM_PRISMA_SELECTION_MODE: Record<
  PrismaSelectionMode,
  AssessmentSelectionMode
> = {
  [PrismaSelectionMode.FIXED]: "fixed",
  [PrismaSelectionMode.RANDOM]: "random",
  [PrismaSelectionMode.HYBRID]: "hybrid",
};

const TO_PRISMA_DIFFICULTY: Record<
  QuestionDifficulty,
  PrismaQuestionDifficulty
> = {
  easy: PrismaQuestionDifficulty.EASY,
  medium: PrismaQuestionDifficulty.MEDIUM,
  hard: PrismaQuestionDifficulty.HARD,
};

const FROM_PRISMA_DIFFICULTY: Record<
  PrismaQuestionDifficulty,
  QuestionDifficulty
> = {
  [PrismaQuestionDifficulty.EASY]: "easy",
  [PrismaQuestionDifficulty.MEDIUM]: "medium",
  [PrismaQuestionDifficulty.HARD]: "hard",
};

const TO_PRISMA_QUESTION_TYPE: Record<QuestionBankType, PrismaQuestionType> = {
  multiple_choice: PrismaQuestionType.MULTIPLE_CHOICE,
  true_false: PrismaQuestionType.TRUE_FALSE,
  fill_blank: PrismaQuestionType.FILL_BLANK,
  matching: PrismaQuestionType.MATCHING,
  ordering: PrismaQuestionType.ORDERING,
  essay: PrismaQuestionType.ESSAY,
};

const FROM_PRISMA_QUESTION_TYPE: Record<PrismaQuestionType, QuestionBankType> =
  {
    [PrismaQuestionType.MULTIPLE_CHOICE]: "multiple_choice",
    [PrismaQuestionType.TRUE_FALSE]: "true_false",
    [PrismaQuestionType.FILL_BLANK]: "fill_blank",
    [PrismaQuestionType.MATCHING]: "matching",
    [PrismaQuestionType.ORDERING]: "ordering",
    [PrismaQuestionType.ESSAY]: "essay",
  };

const DIFFICULTY_ARABIC: Record<QuestionDifficulty, string> = {
  easy: "سهلة",
  medium: "متوسطة",
  hard: "صعبة",
};

const QUESTION_TYPE_ARABIC: Record<QuestionBankType, string> = {
  multiple_choice: "من نوع اختيار متعدد",
  true_false: "من نوع صح/خطأ",
  fill_blank: "من نوع ملء الفراغ",
  matching: "من نوع مطابقة",
  ordering: "من نوع ترتيب",
  essay: "من نوع مقال",
};

// ============================================================================
// Return Views
// ============================================================================

export interface AssessmentFixedQuestionView {
  id: number;
  questionId: number;
  orderIndex: number;
  points: number;
}

export interface AssessmentRandomRuleView {
  id: number;
  conceptId: number | null;
  difficulty: QuestionDifficulty | null;
  questionType: QuestionBankType | null;
  questionCount: number;
  pointsPerQuestion: number;
}

export interface AuthorAssessmentView {
  id: number;
  courseId: number;
  levelId: number | null;
  type: AssessmentType;
  title: string;
  description: string | null;
  passingScore: number;
  timeLimitMinutes: number | null;
  selectionMode: AssessmentSelectionMode;
  maxAttempts: number | null;
  allowRetake: boolean;
  retakeWaitHours: number | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  isPublished: boolean;
  deletedAt: string | null;
  attemptsCount: number;
  fixedQuestions: AssessmentFixedQuestionView[];
  randomRules: AssessmentRandomRuleView[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AssessmentSummary {
  id: number;
  courseId: number;
  levelId: number | null;
  type: AssessmentType;
  title: string;
  selectionMode: AssessmentSelectionMode;
  passingScore: number;
  timeLimitMinutes: number | null;
  maxAttempts: number | null;
  isPublished: boolean;
  deletedAt: string | null;
  fixedQuestionsCount: number;
  randomRulesCount: number;
  attemptsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListAssessmentsResult {
  items: AssessmentSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ============================================================================
// Internal Helpers
// ============================================================================

type DbClient = Prisma.TransactionClient;

async function assertCourseOwnedByActor(
  tx: DbClient,
  courseId: number,
  effectiveOwnerId: number,
): Promise<{ id: number; title: string }> {
  const course = await tx.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      title: true,
      institutionId: true,
      instructorId: true,
    },
  });

  if (!course) {
    throw new NotFoundError(COURSE_NOT_FOUND_MESSAGE);
  }

  const courseOwnerId = course.institutionId ?? course.instructorId;
  if (courseOwnerId !== effectiveOwnerId) {
    throw new NotFoundError(COURSE_NOT_FOUND_MESSAGE);
  }

  return { id: course.id, title: course.title };
}

async function assertLevelInCourse(
  tx: DbClient,
  levelId: number | null | undefined,
  courseId: number,
): Promise<void> {
  if (levelId == null) return;
  const level = await tx.courseLevel.findUnique({
    where: { id: levelId },
    select: { id: true, courseId: true },
  });
  if (!level || level.courseId !== courseId) {
    throw new ValidationError("المستوى المحدد لا يتبع هذه الدورة");
  }
}

async function assertLessonInCourse(
  tx: DbClient,
  lessonId: number | null | undefined,
  courseId: number,
): Promise<void> {
  if (lessonId == null) return;
  const lesson = await tx.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, level: { select: { courseId: true } } },
  });
  if (!lesson || lesson.level?.courseId !== courseId) {
    throw new ValidationError("الدرس المحدد لا يتبع هذه الدورة");
  }
}

async function validateFixedQuestions(
  tx: DbClient,
  fixedQuestions: ReadonlyArray<{ questionId: number }>,
  effectiveOwnerId: number,
): Promise<void> {
  if (fixedQuestions.length === 0) return;

  const ids = fixedQuestions.map((q) => q.questionId);
  const found = await tx.question.findMany({
    where: {
      id: { in: ids },
      owner_user_id: effectiveOwnerId,
      deleted_at: null,
      is_active: true,
    },
    select: { id: true },
  });

  if (found.length !== ids.length) {
    throw new ValidationError(
      "يوجد سؤال واحد على الأقل غير موجود أو محذوف أو معطّل أو لا يتبع حسابك",
    );
  }
}

async function validateRandomRuleConcepts(
  tx: DbClient,
  randomRules: ReadonlyArray<{ conceptId?: number | null }>,
  courseId: number,
): Promise<void> {
  const conceptIds = Array.from(
    new Set(
      randomRules
        .map((r) => r.conceptId)
        .filter((id): id is number => typeof id === "number"),
    ),
  );
  if (conceptIds.length === 0) return;

  const concepts = await tx.concept.findMany({
    where: {
      id: { in: conceptIds },
      courseId: courseId,
    },
    select: { id: true },
  });

  if (concepts.length !== conceptIds.length) {
    throw new ValidationError(
      "يوجد مفهوم واحد على الأقل في القواعد العشوائية لا يتبع هذه الدورة",
    );
  }
}

interface RuleCheckItem {
  ruleNumber: number;
  conceptId: number | null;
  difficulty: QuestionDifficulty | null;
  questionType: QuestionBankType | null;
  questionCount: number;
  pointsPerQuestion: number;
}

async function validatePublishReadiness(
  tx: DbClient,
  params: {
    effectiveOwnerId: number;
    courseId: number;
    selectionMode: AssessmentSelectionMode;
    fixedQuestions: ReadonlyArray<{ questionId: number; points: number }>;
    randomRules: ReadonlyArray<RuleCheckItem>;
  },
): Promise<void> {
  const {
    effectiveOwnerId,
    courseId,
    selectionMode,
    fixedQuestions,
    randomRules,
  } = params;

  const fixedPoints = fixedQuestions.reduce(
    (sum, q) => sum + Number(q.points),
    0,
  );
  const randomPoints = randomRules.reduce(
    (sum, r) => sum + r.questionCount * Number(r.pointsPerQuestion),
    0,
  );

  if (selectionMode === "fixed") {
    if (fixedQuestions.length === 0) {
      throw new ValidationError(
        "لا يمكن نشر اختبار بالاختيار الثابت دون إضافة سؤال واحد على الأقل",
      );
    }
    if (fixedPoints <= 0) {
      throw new ValidationError(
        "مجموع درجات الأسئلة الثابتة يجب أن يكون أكبر من صفر قبل النشر",
      );
    }
    return;
  }

  if (selectionMode === "random") {
    if (randomRules.length === 0) {
      throw new ValidationError(
        "لا يمكن نشر اختبار بالاختيار العشوائي دون إضافة قاعدة واحدة على الأقل",
      );
    }
  } else {
    if (fixedQuestions.length === 0 && randomRules.length === 0) {
      throw new ValidationError(
        "لا يمكن نشر الاختبار الهجين دون سؤال ثابت أو قاعدة عشوائية واحدة على الأقل",
      );
    }
  }

  if (fixedPoints + randomPoints <= 0) {
    throw new ValidationError(
      "مجموع درجات الاختبار يجب أن يكون أكبر من صفر قبل النشر",
    );
  }

  if (randomRules.length === 0) return;

  // Fetch concept names for clear Arabic messages
  const conceptIds = Array.from(
    new Set(
      randomRules
        .map((r) => r.conceptId)
        .filter((id): id is number => id !== null),
    ),
  );
  const conceptRows =
    conceptIds.length > 0
      ? await tx.concept.findMany({
          where: { id: { in: conceptIds } },
          select: { id: true, name: true },
        })
      : [];
  const conceptNameById = new Map(conceptRows.map((c) => [c.id, c.name]));

  // Exclude fixed questions selected in the same assessment
  const fixedIds = fixedQuestions.map((q) => q.questionId);

  // Query DISTINCT eligible question IDs per rule
  const eligibleSets: Set<number>[] = [];

  for (const rule of randomRules) {
    const matchingQuestions = await tx.question.findMany({
      where: {
        owner_user_id: effectiveOwnerId,
        deleted_at: null,
        is_active: true,
        ...(fixedIds.length > 0 ? { id: { notIn: fixedIds } } : {}),
        ...(rule.difficulty
          ? { difficulty: TO_PRISMA_DIFFICULTY[rule.difficulty] }
          : {}),
        ...(rule.questionType
          ? { type: TO_PRISMA_QUESTION_TYPE[rule.questionType] }
          : {}),
        questionConcepts: {
          some:
            rule.conceptId !== null
              ? { concept_id: rule.conceptId }
              : { concept: { courseId: courseId } },
        },
      },
      select: { id: true },
    });

    const distinctIds = new Set(matchingQuestions.map((q) => q.id));
    eligibleSets.push(distinctIds);

    if (distinctIds.size < rule.questionCount) {
      const diffPart = rule.difficulty
        ? ` ${DIFFICULTY_ARABIC[rule.difficulty]}`
        : "";
      const typePart = rule.questionType
        ? ` ${QUESTION_TYPE_ARABIC[rule.questionType]}`
        : "";
      const conceptPart =
        rule.conceptId !== null
          ? ` من المفهوم "${conceptNameById.get(rule.conceptId) ?? rule.conceptId}"`
          : " من مفاهيم الدورة";

      throw new ValidationError(
        `القاعدة رقم ${rule.ruleNumber} تحتاج ${rule.questionCount} أسئلة${diffPart}${typePart}${conceptPart}، والمتاح ${distinctIds.size}`,
      );
    }
  }

  // Overlap check (Hall's condition across rules sharing eligible questions)
  if (randomRules.length < 2) return;

  const n = randomRules.length;
  const visited = new Array<boolean>(n).fill(false);

  const sharesQuestion = (a: Set<number>, b: Set<number>): boolean => {
    const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
    for (const id of smaller) {
      if (larger.has(id)) return true;
    }
    return false;
  };

  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const component: number[] = [];
    const queue = [i];
    visited[i] = true;

    while (queue.length > 0) {
      const cur = queue.shift()!;
      component.push(cur);
      for (let j = 0; j < n; j++) {
        if (!visited[j] && sharesQuestion(eligibleSets[cur]!, eligibleSets[j]!)) {
          visited[j] = true;
          queue.push(j);
        }
      }
    }

    if (component.length < 2) continue;

    if (component.length <= 12) {
      const m = component.length;
      for (let mask = 1; mask < 1 << m; mask++) {
        // Check subsets of size >= 2
        if ((mask & (mask - 1)) === 0) continue;

        let needed = 0;
        const unionIds = new Set<number>();
        const ruleNums: number[] = [];

        for (let bit = 0; bit < m; bit++) {
          if ((mask & (1 << bit)) === 0) continue;
          const idx = component[bit]!;
          const rule = randomRules[idx]!;
          needed += rule.questionCount;
          ruleNums.push(rule.ruleNumber);
          for (const qId of eligibleSets[idx]!) {
            unionIds.add(qId);
          }
        }

        if (needed > unionIds.size) {
          throw new ValidationError(
            `القواعد المتعارضة (${ruleNums.join("، ")}) تحتاج معًا ${needed} أسئلة متميزة، والمتاح في اتحادها ${unionIds.size} بعد استبعاد الأسئلة الثابتة`,
          );
        }
      }
    } else {
      let totalNeeded = 0;
      const unionIds = new Set<number>();
      const ruleNums: number[] = [];
      for (const idx of component) {
        const rule = randomRules[idx]!;
        totalNeeded += rule.questionCount;
        ruleNums.push(rule.ruleNumber);
        for (const qId of eligibleSets[idx]!) {
          unionIds.add(qId);
        }
      }
      if (totalNeeded > unionIds.size) {
        throw new ValidationError(
          `القواعد المتعارضة (${ruleNums.join("، ")}) تحتاج معًا ${totalNeeded} أسئلة متميزة، والمتاح في اتحادها ${unionIds.size} بعد استبعاد الأسئلة الثابتة`,
        );
      }
    }
  }
}

function toAuthorAssessmentView(params: {
  assessment: {
    id: number;
    course_id: number;
    level_id: number | null;
    type: string;
    title: string;
    description: string | null;
    passing_score: number;
    time_limit_minutes: number | null;
    selection_mode: PrismaSelectionMode;
    max_attempts: number | null;
    allow_retake: boolean;
    retake_wait_hours: number | null;
    shuffle_questions: boolean;
    shuffle_options: boolean;
    is_published: boolean;
    deleted_at: Date | null;
    created_at: Date;
    updated_at: Date;
  };
  fixedQuestions: Array<{
    id: number;
    question_id: number;
    order_index: number;
    points: Prisma.Decimal;
  }>;
  randomRules: Array<{
    id: number;
    concept_id: number | null;
    difficulty: PrismaQuestionDifficulty | null;
    question_type: PrismaQuestionType | null;
    question_count: number;
    points_per_question: Prisma.Decimal;
  }>;
  attemptsCount: number;
}): AuthorAssessmentView {
  const { assessment, fixedQuestions, randomRules, attemptsCount } = params;
  return {
    id: assessment.id,
    courseId: assessment.course_id,
    levelId: assessment.level_id,
    type: assessment.type as AssessmentType,
    title: assessment.title,
    description: assessment.description,
    passingScore: assessment.passing_score,
    timeLimitMinutes: assessment.time_limit_minutes,
    selectionMode: FROM_PRISMA_SELECTION_MODE[assessment.selection_mode],
    maxAttempts: assessment.max_attempts,
    allowRetake: assessment.allow_retake,
    retakeWaitHours: assessment.retake_wait_hours,
    shuffleQuestions: assessment.shuffle_questions,
    shuffleOptions: assessment.shuffle_options,
    isPublished: assessment.is_published,
    deletedAt: assessment.deleted_at
      ? assessment.deleted_at.toISOString()
      : null,
    attemptsCount,
    fixedQuestions: fixedQuestions.map((fq) => ({
      id: fq.id,
      questionId: fq.question_id,
      orderIndex: fq.order_index,
      points: Number(fq.points),
    })),
    randomRules: randomRules.map((rr) => ({
      id: rr.id,
      conceptId: rr.concept_id,
      difficulty: rr.difficulty ? FROM_PRISMA_DIFFICULTY[rr.difficulty] : null,
      questionType: rr.question_type
        ? FROM_PRISMA_QUESTION_TYPE[rr.question_type]
        : null,
      questionCount: rr.question_count,
      pointsPerQuestion: Number(rr.points_per_question),
    })),
    createdAt: assessment.created_at,
    updatedAt: assessment.updated_at,
  };
}

// ============================================================================
// Public Service Functions
// ============================================================================

export async function createAssessment(
  actor: Actor,
  input: CreateAssessmentInput,
): Promise<AuthorAssessmentView> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  const parsedInput = createAssessmentInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new ValidationError("بيانات الاختبار غير صالحة", parsedInput.error);
  }
  const data = parsedInput.data;

  return prisma.$transaction(async (tx) => {
    await assertCourseOwnedByActor(tx, data.courseId, effectiveOwnerId);
    await assertLevelInCourse(tx, data.levelId, data.courseId);
    await assertLessonInCourse(tx, data.lessonId, data.courseId);

    const fixedQuestions = data.fixedQuestions ?? [];
    const randomRules = data.randomRules ?? [];

    await validateFixedQuestions(tx, fixedQuestions, effectiveOwnerId);
    await validateRandomRuleConcepts(tx, randomRules, data.courseId);

    const created = await tx.assessment.create({
      data: {
        course_id: data.courseId,
        level_id: data.levelId ?? null,
        lesson_id: data.lessonId ?? null,
        type: data.type,
        title: data.title,
        description: data.description ?? null,
        passing_score: data.passingScore,
        time_limit_minutes: data.timeLimitMinutes ?? null,
        selection_mode: TO_PRISMA_SELECTION_MODE[data.selectionMode],
        max_attempts: data.maxAttempts ?? null,
        allow_retake: data.allowRetake,
        retake_wait_hours: data.allowRetake
          ? (data.retakeWaitHours ?? null)
          : null,
        shuffle_questions: data.shuffleQuestions,
        shuffle_options: data.shuffleOptions,
        is_published: false,
      },
    });

    if (fixedQuestions.length > 0) {
      await tx.assessmentQuestion.createMany({
        data: fixedQuestions.map((fq) => ({
          assessment_id: created.id,
          question_id: fq.questionId,
          order_index: fq.orderIndex,
          points: fq.points,
        })),
      });
    }

    if (randomRules.length > 0) {
      await tx.assessmentRandomRule.createMany({
        data: randomRules.map((rr) => ({
          assessment_id: created.id,
          concept_id: rr.conceptId ?? null,
          difficulty: rr.difficulty
            ? TO_PRISMA_DIFFICULTY[rr.difficulty]
            : null,
          question_type: rr.questionType
            ? TO_PRISMA_QUESTION_TYPE[rr.questionType]
            : null,
          question_count: rr.questionCount,
          points_per_question: rr.pointsPerQuestion,
        })),
      });
    }

    const [savedFixed, savedRules] = await Promise.all([
      tx.assessmentQuestion.findMany({
        where: { assessment_id: created.id },
        orderBy: { order_index: "asc" },
      }),
      tx.assessmentRandomRule.findMany({
        where: { assessment_id: created.id },
        orderBy: { id: "asc" },
      }),
    ]);

    return toAuthorAssessmentView({
      assessment: created,
      fixedQuestions: savedFixed,
      randomRules: savedRules,
      attemptsCount: 0,
    });
  });
}

export async function getAssessmentForAuthor(
  actor: Actor,
  assessmentId: number,
): Promise<AuthorAssessmentView> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
    throw new NotFoundError(ASSESSMENT_NOT_FOUND_MESSAGE);
  }

  const row = await prisma.assessment.findFirst({
    where: {
      id: assessmentId,
      deleted_at: null,
      course: {
        OR: [
          { institutionId: effectiveOwnerId },
          { institutionId: null, instructorId: effectiveOwnerId },
        ],
      },
    },
    include: {
      assessmentQuestions: { orderBy: { order_index: "asc" } },
      randomRules: { orderBy: { id: "asc" } },
      _count: { select: { assessmentAttempts: true } },
    },
  });

  if (!row) {
    throw new NotFoundError(ASSESSMENT_NOT_FOUND_MESSAGE);
  }

  return toAuthorAssessmentView({
    assessment: row,
    fixedQuestions: row.assessmentQuestions,
    randomRules: row.randomRules,
    attemptsCount: row._count.assessmentAttempts,
  });
}

export async function listAssessments(
  actor: Actor,
  filters: AssessmentListFilters = {},
): Promise<ListAssessmentsResult> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  const parsedFilters = assessmentListFiltersSchema.safeParse(filters);
  if (!parsedFilters.success) {
    throw new ValidationError("معايير البحث غير صالحة", parsedFilters.error);
  }
  const f = parsedFilters.data;

  const where: Prisma.AssessmentWhereInput = {
    course: {
      OR: [
        { institutionId: effectiveOwnerId },
        { institutionId: null, instructorId: effectiveOwnerId },
      ],
    },
    ...(f.includeDeleted ? {} : { deleted_at: null }),
    ...(f.courseId !== undefined ? { course_id: f.courseId } : {}),
    ...(f.type !== undefined ? { type: f.type } : {}),
    ...(f.isPublished !== undefined ? { is_published: f.isPublished } : {}),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.assessment.count({ where }),
    prisma.assessment.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: {
        _count: {
          select: {
            assessmentQuestions: true,
            randomRules: true,
            assessmentAttempts: true,
          },
        },
      },
    }),
  ]);

  const items: AssessmentSummary[] = rows.map((row) => ({
    id: row.id,
    courseId: row.course_id,
    levelId: row.level_id,
    type: row.type as AssessmentType,
    title: row.title,
    selectionMode: FROM_PRISMA_SELECTION_MODE[row.selection_mode],
    passingScore: row.passing_score,
    timeLimitMinutes: row.time_limit_minutes,
    maxAttempts: row.max_attempts,
    isPublished: row.is_published,
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
    fixedQuestionsCount: row._count.assessmentQuestions,
    randomRulesCount: row._count.randomRules,
    attemptsCount: row._count.assessmentAttempts,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return {
    items,
    total,
    page: f.page,
    pageSize: f.pageSize,
    totalPages: Math.ceil(total / f.pageSize),
  };
}

export async function updateAssessment(
  actor: Actor,
  assessmentId: number,
  input: UpdateAssessmentInput,
): Promise<AuthorAssessmentView> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
    throw new NotFoundError(ASSESSMENT_NOT_FOUND_MESSAGE);
  }

  const parsedInput = updateAssessmentInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new ValidationError("مدخلات التعديل غير صالحة", parsedInput.error);
  }
  const data = parsedInput.data;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.assessment.findFirst({
      where: {
        id: assessmentId,
        deleted_at: null,
        course: {
          OR: [
            { institutionId: effectiveOwnerId },
            { institutionId: null, instructorId: effectiveOwnerId },
          ],
        },
      },
      include: {
        assessmentQuestions: { orderBy: { order_index: "asc" } },
        randomRules: { orderBy: { id: "asc" } },
        _count: { select: { assessmentAttempts: true } },
      },
    });

    if (!existing) {
      throw new NotFoundError(ASSESSMENT_NOT_FOUND_MESSAGE);
    }

    const attemptsCount = existing._count.assessmentAttempts;

    if (attemptsCount > 0) {
      const touchesLockedFields =
        data.fixedQuestions !== undefined ||
        data.randomRules !== undefined ||
        data.selectionMode !== undefined ||
        data.type !== undefined ||
        data.levelId !== undefined ||
        data.passingScore !== undefined ||
        data.maxAttempts !== undefined ||
        data.allowRetake !== undefined ||
        data.retakeWaitHours !== undefined ||
        data.shuffleQuestions !== undefined ||
        data.shuffleOptions !== undefined ||
        data.isPublished === true;

      if (touchesLockedFields) {
        throw new QuestionBankError(
          "CONFLICT",
          "لا يمكن تعديل بنية الاختبار أو إعداده بعد وجود محاولات؛ يُسمح بتعديل العنوان والوصف والمدة وإلغاء النشر فقط",
        );
      }

      const updated = await tx.assessment.update({
        where: { id: assessmentId },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
          ...(data.timeLimitMinutes !== undefined
            ? { time_limit_minutes: data.timeLimitMinutes }
            : {}),
          ...(data.isPublished === false ? { is_published: false } : {}),
        },
      });

      return toAuthorAssessmentView({
        assessment: updated,
        fixedQuestions: existing.assessmentQuestions,
        randomRules: existing.randomRules,
        attemptsCount,
      });
    }

    // No attempts yet — full update allowed
    if (data.levelId !== undefined) {
      await assertLevelInCourse(tx, data.levelId, existing.course_id);
    }
    if (data.lessonId !== undefined) {
      await assertLessonInCourse(tx, data.lessonId, existing.course_id);
    }

    const nextSelectionMode =
      data.selectionMode ?? FROM_PRISMA_SELECTION_MODE[existing.selection_mode];

    const nextFixedQuestions =
      data.fixedQuestions !== undefined
        ? data.fixedQuestions.map((fq) => ({
            questionId: fq.questionId,
            orderIndex: fq.orderIndex,
            points: fq.points,
          }))
        : existing.assessmentQuestions.map((fq) => ({
            questionId: fq.question_id,
            orderIndex: fq.order_index,
            points: Number(fq.points),
          }));

    const nextRandomRules =
      data.randomRules !== undefined
        ? data.randomRules.map((rr) => ({
            conceptId: rr.conceptId ?? null,
            difficulty: rr.difficulty ?? null,
            questionType: rr.questionType ?? null,
            questionCount: rr.questionCount,
            pointsPerQuestion: rr.pointsPerQuestion,
          }))
        : existing.randomRules.map((rr) => ({
            conceptId: rr.concept_id,
            difficulty: rr.difficulty
              ? FROM_PRISMA_DIFFICULTY[rr.difficulty]
              : null,
            questionType: rr.question_type
              ? FROM_PRISMA_QUESTION_TYPE[rr.question_type]
              : null,
            questionCount: rr.question_count,
            pointsPerQuestion: Number(rr.points_per_question),
          }));

    // Enforce selectionMode consistency across combined state
    if (nextSelectionMode === "fixed" && nextRandomRules.length > 0) {
      throw new ValidationError(
        "الاختبار من نوع الاختيار الثابت لا يقبل قواعد عشوائية",
      );
    }
    if (nextSelectionMode === "random" && nextFixedQuestions.length > 0) {
      throw new ValidationError(
        "الاختبار من نوع الاختيار العشوائي لا يقبل أسئلة ثابتة",
      );
    }

    if (data.fixedQuestions !== undefined) {
      await validateFixedQuestions(tx, nextFixedQuestions, effectiveOwnerId);
      await tx.assessmentQuestion.deleteMany({
        where: { assessment_id: assessmentId },
      });
      if (nextFixedQuestions.length > 0) {
        await tx.assessmentQuestion.createMany({
          data: nextFixedQuestions.map((fq) => ({
            assessment_id: assessmentId,
            question_id: fq.questionId,
            order_index: fq.orderIndex,
            points: fq.points,
          })),
        });
      }
    }

    if (data.randomRules !== undefined) {
      await validateRandomRuleConcepts(tx, nextRandomRules, existing.course_id);
      await tx.assessmentRandomRule.deleteMany({
        where: { assessment_id: assessmentId },
      });
      if (nextRandomRules.length > 0) {
        await tx.assessmentRandomRule.createMany({
          data: nextRandomRules.map((rr) => ({
            assessment_id: assessmentId,
            concept_id: rr.conceptId,
            difficulty: rr.difficulty
              ? TO_PRISMA_DIFFICULTY[rr.difficulty]
              : null,
            question_type: rr.questionType
              ? TO_PRISMA_QUESTION_TYPE[rr.questionType]
              : null,
            question_count: rr.questionCount,
            points_per_question: rr.pointsPerQuestion,
          })),
        });
      }
    }

    const willBePublished = data.isPublished ?? existing.is_published;
    if (willBePublished) {
      await validatePublishReadiness(tx, {
        effectiveOwnerId,
        courseId: existing.course_id,
        selectionMode: nextSelectionMode,
        fixedQuestions: nextFixedQuestions,
        randomRules: nextRandomRules.map((r, i) => ({
          ...r,
          ruleNumber: i + 1,
        })),
      });
    }

    const nextAllowRetake = data.allowRetake ?? existing.allow_retake;
    const nextRetakeWaitHours = !nextAllowRetake
      ? null
      : data.retakeWaitHours !== undefined
        ? data.retakeWaitHours
        : existing.retake_wait_hours;

    const updated = await tx.assessment.update({
      where: { id: assessmentId },
      data: {
        ...(data.levelId !== undefined ? { level_id: data.levelId } : {}),
        ...(data.lessonId !== undefined
          ? { lesson_id: data.lessonId }
          : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.passingScore !== undefined
          ? { passing_score: data.passingScore }
          : {}),
        ...(data.timeLimitMinutes !== undefined
          ? { time_limit_minutes: data.timeLimitMinutes }
          : {}),
        ...(data.selectionMode !== undefined
          ? { selection_mode: TO_PRISMA_SELECTION_MODE[data.selectionMode] }
          : {}),
        ...(data.maxAttempts !== undefined
          ? { max_attempts: data.maxAttempts }
          : {}),
        ...(data.allowRetake !== undefined ||
        data.retakeWaitHours !== undefined
          ? {
              allow_retake: nextAllowRetake,
              retake_wait_hours: nextRetakeWaitHours,
            }
          : {}),
        ...(data.shuffleQuestions !== undefined
          ? { shuffle_questions: data.shuffleQuestions }
          : {}),
        ...(data.shuffleOptions !== undefined
          ? { shuffle_options: data.shuffleOptions }
          : {}),
        ...(data.isPublished !== undefined
          ? { is_published: data.isPublished }
          : {}),
      },
    });

    const [savedFixed, savedRules] = await Promise.all([
      tx.assessmentQuestion.findMany({
        where: { assessment_id: assessmentId },
        orderBy: { order_index: "asc" },
      }),
      tx.assessmentRandomRule.findMany({
        where: { assessment_id: assessmentId },
        orderBy: { id: "asc" },
      }),
    ]);

    return toAuthorAssessmentView({
      assessment: updated,
      fixedQuestions: savedFixed,
      randomRules: savedRules,
      attemptsCount: 0,
    });
  });
}

export async function softDeleteAssessment(
  actor: Actor,
  assessmentId: number,
): Promise<{ id: number; deletedAt: string }> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
    throw new NotFoundError(ASSESSMENT_NOT_FOUND_MESSAGE);
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.assessment.findFirst({
      where: {
        id: assessmentId,
        deleted_at: null,
        course: {
          OR: [
            { institutionId: effectiveOwnerId },
            { institutionId: null, instructorId: effectiveOwnerId },
          ],
        },
      },
      include: {
        _count: { select: { assessmentAttempts: true } },
      },
    });

    if (!existing) {
      throw new NotFoundError(ASSESSMENT_NOT_FOUND_MESSAGE);
    }

    if (existing.is_published && existing._count.assessmentAttempts > 0) {
      throw new QuestionBankError(
        "CONFLICT",
        "لا يمكن حذف اختبار منشور له محاولات مسجلة؛ يمكنك إلغاء نشره أولًا",
      );
    }

    const now = new Date();
    await tx.assessment.update({
      where: { id: assessmentId },
      data: {
        deleted_at: now,
        is_published: false,
      },
    });

    return {
      id: assessmentId,
      deletedAt: now.toISOString(),
    };
  });
}
