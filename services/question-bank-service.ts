import { prisma } from "@/lib/db/prisma";
import {
  BloomLevel as PrismaBloomLevel,
  Prisma,
  QuestionDifficulty as PrismaQuestionDifficulty,
  QuestionType as PrismaQuestionType,
} from "@/generated/prisma/client";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/question-bank/errors";
import {
  actorSchema,
  createQuestionInputSchema,
  questionListFiltersSchema,
  updateQuestionInputSchema,
  validateQuestionContent,
} from "@/lib/validators/question-bank-schema";
import type {
  Actor,
  AuthorQuestionView,
  BloomLevel,
  CreateQuestionInput,
  QuestionAnswerKey,
  QuestionBankType,
  QuestionConceptLink,
  QuestionDifficulty,
  QuestionDisplayData,
  QuestionGradingConfig,
  QuestionListFilters,
  QuestionSummary,
  UpdateQuestionInput,
} from "@/types/question-bank";

const CONCEPT_NOT_FOUND_MESSAGE = "المفهوم المطلوب غير موجود أو غير متاح";
const QUESTION_NOT_FOUND_MESSAGE = "السؤال المطلوب غير موجود";

// ============================================================================
// Enum Mappers (Zod string values <-> Prisma enums)
// ============================================================================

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

const TO_PRISMA_BLOOM: Record<BloomLevel, PrismaBloomLevel> = {
  remember: PrismaBloomLevel.REMEMBER,
  understand: PrismaBloomLevel.UNDERSTAND,
  apply: PrismaBloomLevel.APPLY,
  analyze: PrismaBloomLevel.ANALYZE,
  evaluate: PrismaBloomLevel.EVALUATE,
  create: PrismaBloomLevel.CREATE,
};

const FROM_PRISMA_BLOOM: Record<PrismaBloomLevel, BloomLevel> = {
  [PrismaBloomLevel.REMEMBER]: "remember",
  [PrismaBloomLevel.UNDERSTAND]: "understand",
  [PrismaBloomLevel.APPLY]: "apply",
  [PrismaBloomLevel.ANALYZE]: "analyze",
  [PrismaBloomLevel.EVALUATE]: "evaluate",
  [PrismaBloomLevel.CREATE]: "create",
};

// ============================================================================
// Ownership Resolution
// ============================================================================

export async function resolveEffectiveOwnerId(actor: Actor): Promise<number> {
  const parsedActor = actorSchema.safeParse(actor);
  if (!parsedActor.success) {
    throw new ValidationError("بيانات المستخدم غير صالحة", parsedActor.error);
  }

  const { userId, role } = parsedActor.data;

  if (role === "INSTITUTION") {
    const institution = await prisma.institution.findUnique({
      where: { userId },
      select: { userId: true },
    });
    if (!institution) {
      throw new ForbiddenError("حساب المؤسسة غير موجود أو غير مفعّل");
    }
    return institution.userId;
  }

  if (role === "INSTRUCTOR") {
    const instructor = await prisma.instructor.findUnique({
      where: { userId },
      select: { userId: true, institutionId: true },
    });
    if (!instructor) {
      throw new ForbiddenError("حساب المدرب غير موجود أو غير مفعّل");
    }
    return instructor.institutionId ?? instructor.userId;
  }

  throw new ForbiddenError("هذا الدور غير مصرح له بإدارة بنك الأسئلة");
}

// ============================================================================
// View Mapper
// ============================================================================

function toAuthorQuestionView(params: {
  question: {
    id: number;
    owner_user_id: number;
    created_by_user_id: number;
    type: PrismaQuestionType;
    difficulty: PrismaQuestionDifficulty;
    bloom_level: PrismaBloomLevel | null;
    default_points: Prisma.Decimal;
    is_active: boolean;
    created_at: Date;
    updated_at: Date;
  };
  version: {
    id: number;
    version_number: number;
    prompt: string;
    display_data: Prisma.JsonValue;
    explanation: string | null;
  };
  answerKey: {
    answer_key: Prisma.JsonValue;
    grading_config: Prisma.JsonValue | null;
  };
  concepts: QuestionConceptLink[];
}): AuthorQuestionView {
  const { question, version, answerKey, concepts } = params;

  return {
    id: question.id,
    ownerUserId: question.owner_user_id,
    createdByUserId: question.created_by_user_id,
    type: FROM_PRISMA_QUESTION_TYPE[question.type],
    difficulty: FROM_PRISMA_DIFFICULTY[question.difficulty],
    bloomLevel: question.bloom_level
      ? FROM_PRISMA_BLOOM[question.bloom_level]
      : null,
    defaultPoints: Number(question.default_points),
    isActive: question.is_active,
    versionId: version.id,
    versionNumber: version.version_number,
    prompt: version.prompt,
    displayData: version.display_data as unknown as QuestionDisplayData,
    explanation: version.explanation,
    answerKey: answerKey.answer_key as unknown as QuestionAnswerKey,
    gradingConfig:
      (answerKey.grading_config as unknown as QuestionGradingConfig | null) ??
      null,
    concepts,
    createdAt: question.created_at,
    updatedAt: question.updated_at,
  };
}

// ============================================================================
// Shared Concept Validation Helper
// ============================================================================

async function validateConceptsForOwner(
  tx: Prisma.TransactionClient,
  effectiveOwnerId: number,
  conceptLinks: QuestionConceptLink[],
): Promise<void> {
  if (conceptLinks.length === 0) {
    throw new ValidationError("يجب ربط السؤال بمفهوم واحد على الأقل");
  }

  const conceptIds = conceptLinks.map((c) => c.conceptId);

  const dbConcepts = await tx.concept.findMany({
    where: { id: { in: conceptIds } },
    select: {
      id: true,
      course_id: true,
      course: {
        select: {
          id: true,
          institution_id: true,
          instructor_id: true,
        },
      },
    },
  });

  if (dbConcepts.length !== conceptIds.length) {
    throw new NotFoundError(CONCEPT_NOT_FOUND_MESSAGE);
  }

  const courseIdByConceptId = new Map<number, number>();
  for (const concept of dbConcepts) {
    const courseOwnerId =
      concept.course.institution_id ?? concept.course.instructor_id;
    if (courseOwnerId !== effectiveOwnerId) {
      throw new NotFoundError(CONCEPT_NOT_FOUND_MESSAGE);
    }
    courseIdByConceptId.set(concept.id, concept.course_id);
  }

  const primaryCountByCourse = new Map<number, number>();
  for (const link of conceptLinks) {
    const courseId = courseIdByConceptId.get(link.conceptId)!;
    const currentCount = primaryCountByCourse.get(courseId) ?? 0;
    primaryCountByCourse.set(
      courseId,
      currentCount + (link.isPrimary ? 1 : 0),
    );
  }

  for (const [courseId, primaryCount] of primaryCountByCourse.entries()) {
    if (primaryCount !== 1) {
      throw new ValidationError(
        `يجب تحديد مفهوم رئيسي واحد بالضبط للدورة رقم ${courseId}`,
      );
    }
  }
}

// ============================================================================
// Service Operations
// ============================================================================

export async function createQuestion(
  actor: Actor,
  input: CreateQuestionInput,
): Promise<AuthorQuestionView> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  const parsedInput = createQuestionInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new ValidationError("مدخلات السؤال غير صالحة", parsedInput.error);
  }

  const data = parsedInput.data;

  const contentCheck = validateQuestionContent(data.type, {
    prompt: data.prompt,
    displayData: data.displayData,
    answerKey: data.answerKey,
    gradingConfig: data.gradingConfig,
  });
  if (!contentCheck.success) {
    throw new ValidationError("محتوى السؤال غير صالح", contentCheck.error);
  }

  const conceptLinks: QuestionConceptLink[] = (data.concepts ?? []).map(
    (c) => ({
      conceptId: c.conceptId,
      isPrimary: c.isPrimary,
    }),
  );
  if (conceptLinks.length === 0) {
    throw new ValidationError("يجب ربط السؤال بمفهوم واحد على الأقل عند الإنشاء");
  }

  const validatedContent = contentCheck.data;

  return prisma.$transaction(async (tx) => {
    await validateConceptsForOwner(tx, effectiveOwnerId, conceptLinks);

    // 3. Create Question with current_version_id = null (circular FK)
    const question = await tx.question.create({
      data: {
        owner_user_id: effectiveOwnerId,
        created_by_user_id: actor.userId,
        type: TO_PRISMA_QUESTION_TYPE[data.type],
        difficulty: TO_PRISMA_DIFFICULTY[data.difficulty],
        bloom_level: data.bloomLevel ? TO_PRISMA_BLOOM[data.bloomLevel] : null,
        default_points: data.defaultPoints,
        current_version_id: null,
        is_active: true,
      },
    });

    // 4. Create QuestionVersion (v1) + QuestionAnswerKey
    const version = await tx.questionVersion.create({
      data: {
        question_id: question.id,
        version_number: 1,
        prompt: validatedContent.prompt,
        display_data: validatedContent.displayData as Prisma.InputJsonValue,
        explanation: data.explanation ?? null,
        created_by_user_id: actor.userId,
        answerKey: {
          create: {
            answer_key: validatedContent.answerKey as Prisma.InputJsonValue,
            grading_config:
              "gradingConfig" in validatedContent &&
              validatedContent.gradingConfig !== undefined &&
              validatedContent.gradingConfig !== null
                ? (validatedContent.gradingConfig as Prisma.InputJsonValue)
                : undefined,
          },
        },
      },
      include: {
        answerKey: true,
      },
    });

    // 5. Create QuestionConcept links
    await tx.questionConcept.createMany({
      data: conceptLinks.map((c) => ({
        question_id: question.id,
        concept_id: c.conceptId,
        is_primary: c.isPrimary,
      })),
    });

    // 6. Point Question.current_version_id to v1
    const updatedQuestion = await tx.question.update({
      where: { id: question.id },
      data: { current_version_id: version.id },
    });

    return toAuthorQuestionView({
      question: updatedQuestion,
      version,
      answerKey: version.answerKey!,
      concepts: conceptLinks.map((c) => ({
        conceptId: c.conceptId,
        isPrimary: c.isPrimary,
      })),
    });
  });
}

export async function getQuestionForAuthor(
  actor: Actor,
  questionId: number,
  options?: { includeDeleted?: boolean },
): Promise<AuthorQuestionView> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  if (!Number.isInteger(questionId) || questionId <= 0) {
    throw new NotFoundError(QUESTION_NOT_FOUND_MESSAGE);
  }

  const question = await prisma.question.findFirst({
    where: {
      id: questionId,
      owner_user_id: effectiveOwnerId,
      ...(options?.includeDeleted ? {} : { deleted_at: null }),
    },
    include: {
      currentVersion: {
        include: {
          answerKey: true,
        },
      },
      questionConcepts: {
        select: {
          concept_id: true,
          is_primary: true,
        },
      },
    },
  });

  if (
    !question ||
    !question.currentVersion ||
    !question.currentVersion.answerKey
  ) {
    throw new NotFoundError(QUESTION_NOT_FOUND_MESSAGE);
  }

  return toAuthorQuestionView({
    question,
    version: question.currentVersion,
    answerKey: question.currentVersion.answerKey,
    concepts: question.questionConcepts.map((qc) => ({
      conceptId: qc.concept_id,
      isPrimary: qc.is_primary,
    })),
  });
}

export interface ListQuestionsResult {
  items: QuestionSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listQuestions(
  actor: Actor,
  filters: QuestionListFilters = {},
): Promise<ListQuestionsResult> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  const parsedFilters = questionListFiltersSchema.safeParse(filters);
  if (!parsedFilters.success) {
    throw new ValidationError("معايير البحث غير صالحة", parsedFilters.error);
  }

  const f = parsedFilters.data;
  const andClauses: Prisma.QuestionWhereInput[] = [];

  if (f.conceptId !== undefined) {
    andClauses.push({
      questionConcepts: { some: { concept_id: f.conceptId } },
    });
  }

  if (f.courseId !== undefined) {
    andClauses.push({
      questionConcepts: { some: { concept: { course_id: f.courseId } } },
    });
  }

  const where: Prisma.QuestionWhereInput = {
    owner_user_id: effectiveOwnerId,
    ...(f.includeArchived ? {} : { deleted_at: null }),
    ...(f.type ? { type: TO_PRISMA_QUESTION_TYPE[f.type] } : {}),
    ...(f.difficulty ? { difficulty: TO_PRISMA_DIFFICULTY[f.difficulty] } : {}),
    ...(f.bloomLevel ? { bloom_level: TO_PRISMA_BLOOM[f.bloomLevel] } : {}),
    ...(f.isActive !== undefined ? { is_active: f.isActive } : {}),
    ...(f.search ? { currentVersion: { prompt: { contains: f.search } } } : {}),
    ...(andClauses.length > 0 ? { AND: andClauses } : {}),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.question.count({ where }),
    prisma.question.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: {
        currentVersion: {
          select: {
            version_number: true,
            prompt: true,
          },
        },
        questionConcepts: {
          select: {
            concept_id: true,
            is_primary: true,
          },
        },
      },
    }),
  ]);

  const items: QuestionSummary[] = rows.map((q) => ({
    id: q.id,
    type: FROM_PRISMA_QUESTION_TYPE[q.type],
    difficulty: FROM_PRISMA_DIFFICULTY[q.difficulty],
    bloomLevel: q.bloom_level ? FROM_PRISMA_BLOOM[q.bloom_level] : null,
    defaultPoints: Number(q.default_points),
    currentVersionId: q.current_version_id,
    versionNumber: q.currentVersion?.version_number ?? null,
    prompt: q.currentVersion?.prompt ?? "",
    isActive: q.is_active,
    deletedAt: q.deleted_at ? q.deleted_at.toISOString() : null,
    concepts: q.questionConcepts.map((qc) => ({
      conceptId: qc.concept_id,
      isPrimary: qc.is_primary,
    })),
    createdAt: q.created_at,
    updatedAt: q.updated_at,
  }));

  return {
    items,
    total,
    page: f.page,
    pageSize: f.pageSize,
    totalPages: Math.ceil(total / f.pageSize),
  };
}

export async function updateQuestion(
  actor: Actor,
  questionId: number,
  input: UpdateQuestionInput,
): Promise<AuthorQuestionView> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  if (!Number.isInteger(questionId) || questionId <= 0) {
    throw new NotFoundError(QUESTION_NOT_FOUND_MESSAGE);
  }

  const parsedInput = updateQuestionInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new ValidationError("مدخلات التعديل غير صالحة", parsedInput.error);
  }

  const data = parsedInput.data;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.question.findFirst({
      where: {
        id: questionId,
        owner_user_id: effectiveOwnerId,
        deleted_at: null,
      },
      include: {
        currentVersion: {
          include: {
            answerKey: true,
          },
        },
        questionConcepts: {
          select: {
            concept_id: true,
            is_primary: true,
          },
        },
      },
    });

    if (
      !existing ||
      !existing.currentVersion ||
      !existing.currentVersion.answerKey
    ) {
      throw new NotFoundError(QUESTION_NOT_FOUND_MESSAGE);
    }

    const currentVersion = existing.currentVersion;
    const currentAnswerKey = existing.currentVersion.answerKey;
    const questionType = FROM_PRISMA_QUESTION_TYPE[existing.type];

    const hasContentChange =
      data.prompt !== undefined ||
      data.displayData !== undefined ||
      data.answerKey !== undefined ||
      data.gradingConfig !== undefined ||
      data.explanation !== undefined;

    let finalVersion = currentVersion;
    let finalAnswerKey = currentAnswerKey;
    let nextCurrentVersionId = existing.current_version_id;

    if (hasContentChange) {
      const mergedPrompt = data.prompt ?? currentVersion.prompt;
      const mergedDisplayData =
        data.displayData !== undefined
          ? data.displayData
          : currentVersion.display_data;
      const mergedAnswerKey =
        data.answerKey !== undefined
          ? data.answerKey
          : currentAnswerKey.answer_key;
      const mergedGradingConfig =
        data.gradingConfig !== undefined
          ? data.gradingConfig
          : currentAnswerKey.grading_config;
      const mergedExplanation =
        data.explanation !== undefined
          ? data.explanation
          : currentVersion.explanation;

      const contentCheck = validateQuestionContent(questionType, {
        prompt: mergedPrompt,
        displayData: mergedDisplayData,
        answerKey: mergedAnswerKey,
        gradingConfig: mergedGradingConfig ?? undefined,
      });
      if (!contentCheck.success) {
        throw new ValidationError("محتوى السؤال غير صالح", contentCheck.error);
      }

      const validatedContent = contentCheck.data;
      const gradingConfigValue =
        "gradingConfig" in validatedContent &&
        validatedContent.gradingConfig !== undefined &&
        validatedContent.gradingConfig !== null
          ? (validatedContent.gradingConfig as Prisma.InputJsonValue)
          : undefined;

      const usedInAttemptsCount = await tx.attemptQuestion.count({
        where: { question_version_id: currentVersion.id },
      });

      if (usedInAttemptsCount > 0) {
        const versionAgg = await tx.questionVersion.aggregate({
          where: { question_id: existing.id },
          _max: { version_number: true },
        });
        const nextVersionNumber =
          (versionAgg._max.version_number ?? currentVersion.version_number) +
          1;

        const createdVersion = await tx.questionVersion.create({
          data: {
            question_id: existing.id,
            version_number: nextVersionNumber,
            prompt: validatedContent.prompt,
            display_data: validatedContent.displayData as Prisma.InputJsonValue,
            explanation: mergedExplanation ?? null,
            created_by_user_id: actor.userId,
            answerKey: {
              create: {
                answer_key: validatedContent.answerKey as Prisma.InputJsonValue,
                grading_config: gradingConfigValue,
              },
            },
          },
          include: {
            answerKey: true,
          },
        });

        finalVersion = createdVersion;
        finalAnswerKey = createdVersion.answerKey!;
        nextCurrentVersionId = createdVersion.id;
      } else {
        const updatedVersion = await tx.questionVersion.update({
          where: { id: currentVersion.id },
          data: {
            prompt: validatedContent.prompt,
            display_data: validatedContent.displayData as Prisma.InputJsonValue,
            explanation: mergedExplanation ?? null,
          },
        });

        const updatedAnswerKey = await tx.questionAnswerKey.update({
          where: { question_version_id: currentVersion.id },
          data: {
            answer_key: validatedContent.answerKey as Prisma.InputJsonValue,
            grading_config: gradingConfigValue ?? Prisma.DbNull,
          },
        });

        finalVersion = { ...updatedVersion, answerKey: updatedAnswerKey };
        finalAnswerKey = updatedAnswerKey;
      }
    }

    let finalConcepts: QuestionConceptLink[] = existing.questionConcepts.map(
      (qc) => ({
        conceptId: qc.concept_id,
        isPrimary: qc.is_primary,
      }),
    );

    if (data.concepts !== undefined) {
      const nextConcepts: QuestionConceptLink[] = data.concepts.map((c) => ({
        conceptId: c.conceptId,
        isPrimary: c.isPrimary,
      }));
      await validateConceptsForOwner(tx, effectiveOwnerId, nextConcepts);

      await tx.questionConcept.deleteMany({
        where: { question_id: existing.id },
      });
      await tx.questionConcept.createMany({
        data: nextConcepts.map((c) => ({
          question_id: existing.id,
          concept_id: c.conceptId,
          is_primary: c.isPrimary,
        })),
      });
      finalConcepts = nextConcepts;
    }

    const updatedQuestion = await tx.question.update({
      where: { id: existing.id },
      data: {
        ...(data.difficulty !== undefined
          ? { difficulty: TO_PRISMA_DIFFICULTY[data.difficulty] }
          : {}),
        ...(data.bloomLevel !== undefined
          ? {
              bloom_level: data.bloomLevel
                ? TO_PRISMA_BLOOM[data.bloomLevel]
                : null,
            }
          : {}),
        ...(data.defaultPoints !== undefined
          ? { default_points: data.defaultPoints }
          : {}),
        ...(data.isActive !== undefined ? { is_active: data.isActive } : {}),
        ...(nextCurrentVersionId !== existing.current_version_id
          ? { current_version_id: nextCurrentVersionId }
          : {}),
      },
    });

    return toAuthorQuestionView({
      question: updatedQuestion,
      version: finalVersion,
      answerKey: finalAnswerKey,
      concepts: finalConcepts,
    });
  });
}

export async function softDeleteQuestion(
  actor: Actor,
  questionId: number,
): Promise<void> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  if (!Number.isInteger(questionId) || questionId <= 0) {
    throw new NotFoundError(QUESTION_NOT_FOUND_MESSAGE);
  }

  const result = await prisma.question.updateMany({
    where: {
      id: questionId,
      owner_user_id: effectiveOwnerId,
      deleted_at: null,
    },
    data: {
      deleted_at: new Date(),
      is_active: false,
    },
  });

  if (result.count === 0) {
    throw new NotFoundError(QUESTION_NOT_FOUND_MESSAGE);
  }
}

export async function restoreQuestion(
  actor: Actor,
  questionId: number,
): Promise<void> {
  const effectiveOwnerId = await resolveEffectiveOwnerId(actor);

  if (!Number.isInteger(questionId) || questionId <= 0) {
    throw new NotFoundError(QUESTION_NOT_FOUND_MESSAGE);
  }

  const result = await prisma.question.updateMany({
    where: {
      id: questionId,
      owner_user_id: effectiveOwnerId,
      deleted_at: { not: null },
    },
    data: {
      deleted_at: null,
      is_active: true,
    },
  });

  if (result.count === 0) {
    throw new NotFoundError(QUESTION_NOT_FOUND_MESSAGE);
  }
}
