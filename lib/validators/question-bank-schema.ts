import { z } from "zod";

// ============================================================================
// Shared Enums & Primitives (aligned with prisma/schema.prisma)
// ============================================================================

export const questionTypeSchema = z.enum([
  "multiple_choice",
  "true_false",
  "fill_blank",
  "matching",
  "ordering",
  "essay",
]);

export const questionDifficultySchema = z.enum(["easy", "medium", "hard"]);

export const bloomLevelSchema = z.enum([
  "remember",
  "understand",
  "apply",
  "analyze",
  "evaluate",
  "create",
]);

export const actorRoleSchema = z.enum([
  "ADMIN",
  "INSTITUTION",
  "INSTRUCTOR",
  "STUDENT",
]);

export const actorSchema = z
  .object({
    userId: z.number().int().positive(),
    role: actorRoleSchema,
  })
  .strict();

const trimmedNonEmptyString = (min: number, max: number, label = "النص") =>
  z
    .string()
    .trim()
    .min(min, `${label} يجب ألا يقل عن ${min} حرف/أحرف`)
    .max(max, `${label} يجب ألا يتجاوز ${max} حرفًا`);

export const questionPromptSchema = trimmedNonEmptyString(1, 5000, "نص السؤال");
export const questionExplanationSchema = trimmedNonEmptyString(
  1,
  4000,
  "الشرح",
);

export const questionOptionSchema = z
  .object({
    id: trimmedNonEmptyString(1, 64, "معرّف العنصر"),
    label: trimmedNonEmptyString(1, 500, "نص العنصر"),
  })
  .strict();

// Forbidden answer-leaking keys that must never appear inside displayData
export const FORBIDDEN_DISPLAY_DATA_KEYS = [
  "isCorrect",
  "correct",
  "answer",
  "correctOptionId",
  "solution",
] as const;

const FORBIDDEN_DISPLAY_DATA_KEY_SET = new Set<string>(
  FORBIDDEN_DISPLAY_DATA_KEYS,
);

function findForbiddenDisplayDataPaths(
  value: unknown,
  basePath: (string | number)[] = ["displayData"],
): Array<{ key: string; path: (string | number)[] }> {
  const hits: Array<{ key: string; path: (string | number)[] }> = [];

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findForbiddenDisplayDataPaths(item, [...basePath, index]));
    });
    return hits;
  }

  if (value !== null && typeof value === "object") {
    for (const [key, nested] of Object.entries(
      value as Record<string, unknown>,
    )) {
      const currentPath = [...basePath, key];
      if (FORBIDDEN_DISPLAY_DATA_KEY_SET.has(key)) {
        hits.push({ key, path: currentPath });
      }
      hits.push(...findForbiddenDisplayDataPaths(nested, currentPath));
    }
  }

  return hits;
}

// ============================================================================
// 1. Multiple Choice
// ============================================================================

export const multipleChoiceDisplayDataSchema = z
  .object({
    options: z
      .array(questionOptionSchema)
      .min(2, "سؤال الاختيار من متعدد يتطلب خيارين على الأقل")
      .max(8, "سؤال الاختيار من متعدد يجب ألا يتجاوز 8 خيارات"),
    shuffleable: z.boolean(),
  })
  .strict();

export const multipleChoiceAnswerKeySchema = z
  .object({
    correctOptionId: trimmedNonEmptyString(1, 64, "معرّف الإجابة الصحيحة"),
  })
  .strict();

// ============================================================================
// 2. True / False
// ============================================================================

export const trueFalseDisplayDataSchema = z.object({}).strict();

export const trueFalseAnswerKeySchema = z
  .object({
    correct: z.boolean(),
  })
  .strict();

// ============================================================================
// 3. Fill in the Blank
// ============================================================================

export const fillBlankDisplayDataSchema = z
  .object({
    template: trimmedNonEmptyString(1, 4000, "قالب السؤال"),
    blanksCount: z
      .number()
      .int()
      .min(1, "يجب أن يحتوي السؤال على فراغ واحد على الأقل")
      .max(20, "عدد الفراغات يجب ألا يتجاوز 20"),
  })
  .strict();

export const fillBlankAnswerItemSchema = z
  .object({
    index: z.number().int().min(1, "فهرس الفراغ يبدأ من 1").max(20),
    accepted: z
      .array(trimmedNonEmptyString(1, 200, "الإجابة المقبولة"))
      .min(1, "يجب تحديد إجابة مقبولة واحدة على الأقل لكل فراغ")
      .max(20, "عدد الإجابات البديلة للفراغ يجب ألا يتجاوز 20"),
    caseSensitive: z.boolean(),
  })
  .strict();

export const fillBlankAnswerKeySchema = z
  .object({
    blanks: z.array(fillBlankAnswerItemSchema).min(1).max(20),
  })
  .strict();

export const fillBlankGradingConfigSchema = z
  .object({
    trimWhitespace: z.boolean().optional(),
    collapseWhitespace: z.boolean().optional(),
    normalizeArabic: z.boolean().optional(),
    ignorePunctuation: z.boolean().optional(),
  })
  .strict();

// ============================================================================
// 4. Matching
// ============================================================================

export const matchingDisplayDataSchema = z
  .object({
    leftItems: z
      .array(questionOptionSchema)
      .min(2, "سؤال المطابقة يتطلب عنصرين على الأقل في العمود الأيسر")
      .max(15, "العمود الأيسر يجب ألا يتجاوز 15 عنصرًا"),
    rightItems: z
      .array(questionOptionSchema)
      .min(2, "سؤال المطابقة يتطلب عنصرين على الأقل في العمود الأيمن")
      .max(15, "العمود الأيمن يجب ألا يتجاوز 15 عنصرًا"),
  })
  .strict();

export const matchingAnswerKeySchema = z
  .object({
    pairs: z.record(
      trimmedNonEmptyString(1, 64, "معرّف العنصر الأيسر"),
      trimmedNonEmptyString(1, 64, "معرّف العنصر الأيمن"),
    ),
  })
  .strict();

// ============================================================================
// 5. Ordering
// ============================================================================

export const orderingDisplayDataSchema = z
  .object({
    items: z
      .array(questionOptionSchema)
      .min(2, "سؤال الترتيب يتطلب عنصرين على الأقل")
      .max(15, "سؤال الترتيب يجب ألا يتجاوز 15 عنصرًا"),
  })
  .strict();

export const orderingAnswerKeySchema = z
  .object({
    correctOrder: z
      .array(trimmedNonEmptyString(1, 64, "معرّف العنصر"))
      .min(2)
      .max(15),
  })
  .strict();

// ============================================================================
// 6. Essay
// ============================================================================

export const essayDisplayDataSchema = z
  .object({
    maxLength: z
      .number()
      .int()
      .min(50, "الحد الأقصى لطول الإجابة المقالية يجب ألا يقل عن 50 حرفًا")
      .max(20000, "الحد الأقصى لطول الإجابة المقالية يجب ألا يتجاوز 20000 حرف"),
    guidelines: trimmedNonEmptyString(1, 2000, "إرشادات الإجابة"),
  })
  .strict();

export const essayAnswerKeySchema = z
  .object({
    sampleAnswer: trimmedNonEmptyString(1, 20000, "الإجابة النموذجية"),
  })
  .strict();

export const essayRubricCriterionSchema = z
  .object({
    name: trimmedNonEmptyString(1, 120, "اسم المعيار"),
    maxPoints: z
      .number()
      .positive("درجة المعيار يجب أن تكون أكبر من صفر")
      .max(1000, "درجة المعيار يجب ألا تتجاوز 1000"),
    description: trimmedNonEmptyString(1, 1000, "وصف المعيار"),
  })
  .strict();

export const essayGradingConfigSchema = z
  .object({
    rubricVersion: z
      .number()
      .int()
      .min(1, "رقم إصدار معايير التصحيح يجب أن يبدأ من 1"),
    criteria: z
      .array(essayRubricCriterionSchema)
      .min(1, "يجب تحديد معيار تصحيح واحد على الأقل")
      .max(20, "عدد معايير التصحيح يجب ألا يتجاوز 20"),
  })
  .strict();

// ============================================================================
// Discriminated Unions & Content Validation
// ============================================================================

export const questionDisplayDataSchema = z.union([
  multipleChoiceDisplayDataSchema,
  trueFalseDisplayDataSchema,
  fillBlankDisplayDataSchema,
  matchingDisplayDataSchema,
  orderingDisplayDataSchema,
  essayDisplayDataSchema,
]);

export const questionAnswerKeySchema = z.union([
  multipleChoiceAnswerKeySchema,
  trueFalseAnswerKeySchema,
  fillBlankAnswerKeySchema,
  matchingAnswerKeySchema,
  orderingAnswerKeySchema,
  essayAnswerKeySchema,
]);

export const questionGradingConfigSchema = z.union([
  fillBlankGradingConfigSchema,
  essayGradingConfigSchema,
]);

export interface QuestionContentInput {
  prompt: unknown;
  displayData: unknown;
  answerKey: unknown;
  gradingConfig?: unknown;
}

const BLANK_PLACEHOLDER_REGEX = /\{\{blank_(\d+)\}\}/g;

function hasUniqueIds(items: ReadonlyArray<{ id: string }>): boolean {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
  }
  return true;
}

const multipleChoiceContentSchema = z
  .object({
    type: z.literal("multiple_choice"),
    prompt: questionPromptSchema,
    displayData: multipleChoiceDisplayDataSchema,
    answerKey: multipleChoiceAnswerKeySchema,
    gradingConfig: z.null().optional(),
  })
  .superRefine((data, ctx) => {
    if (!hasUniqueIds(data.displayData.options)) {
      ctx.addIssue({
        code: "custom",
        path: ["displayData", "options"],
        message: "معرّفات الخيارات في الاختيار من متعدد يجب أن تكون فريدة",
      });
    }

    const optionIds = new Set(data.displayData.options.map((o) => o.id));
    if (!optionIds.has(data.answerKey.correctOptionId)) {
      ctx.addIssue({
        code: "custom",
        path: ["answerKey", "correctOptionId"],
        message: "معرّف الإجابة الصحيحة غير موجود ضمن خيارات السؤال",
      });
    }
  });

const trueFalseContentSchema = z.object({
  type: z.literal("true_false"),
  prompt: questionPromptSchema,
  displayData: trueFalseDisplayDataSchema,
  answerKey: trueFalseAnswerKeySchema,
  gradingConfig: z.null().optional(),
});

const fillBlankContentSchema = z
  .object({
    type: z.literal("fill_blank"),
    prompt: questionPromptSchema,
    displayData: fillBlankDisplayDataSchema,
    answerKey: fillBlankAnswerKeySchema,
    gradingConfig: fillBlankGradingConfigSchema.nullish(),
  })
  .superRefine((data, ctx) => {
    const { template, blanksCount } = data.displayData;
    const templateIndices = new Set<number>();
    for (const match of template.matchAll(BLANK_PLACEHOLDER_REGEX)) {
      const idx = Number.parseInt(match[1], 10);
      templateIndices.add(idx);
    }

    if (templateIndices.size !== blanksCount) {
      ctx.addIssue({
        code: "custom",
        path: ["displayData", "blanksCount"],
        message:
          "عدد الفراغات (blanksCount) يجب أن يطابق عدد placeholders الفريدة في القالب",
      });
    }

    for (let i = 1; i <= blanksCount; i++) {
      if (!templateIndices.has(i)) {
        ctx.addIssue({
          code: "custom",
          path: ["displayData", "template"],
          message: `القالب يفتقد placeholder رقم {{blank_${i}}}`,
        });
      }
    }

    if (data.answerKey.blanks.length !== blanksCount) {
      ctx.addIssue({
        code: "custom",
        path: ["answerKey", "blanks"],
        message: "عدد عناصر answerKey.blanks يجب أن يطابق blanksCount",
      });
    }

    const seenAnswerIndices = new Set<number>();
    for (const blank of data.answerKey.blanks) {
      if (seenAnswerIndices.has(blank.index)) {
        ctx.addIssue({
          code: "custom",
          path: ["answerKey", "blanks"],
          message: `فهرس الفراغ ${blank.index} مكرر في answerKey.blanks`,
        });
      }
      seenAnswerIndices.add(blank.index);
      if (blank.index < 1 || blank.index > blanksCount) {
        ctx.addIssue({
          code: "custom",
          path: ["answerKey", "blanks"],
          message: `فهرس الفراغ ${blank.index} خارج النطاق (1..${blanksCount})`,
        });
      }
    }
  });

const matchingContentSchema = z
  .object({
    type: z.literal("matching"),
    prompt: questionPromptSchema,
    displayData: matchingDisplayDataSchema,
    answerKey: matchingAnswerKeySchema,
    gradingConfig: z.null().optional(),
  })
  .superRefine((data, ctx) => {
    const { leftItems, rightItems } = data.displayData;
    const { pairs } = data.answerKey;

    if (!hasUniqueIds(leftItems)) {
      ctx.addIssue({
        code: "custom",
        path: ["displayData", "leftItems"],
        message: "معرّفات عناصر العمود الأيسر يجب أن تكون فريدة",
      });
    }
    if (!hasUniqueIds(rightItems)) {
      ctx.addIssue({
        code: "custom",
        path: ["displayData", "rightItems"],
        message: "معرّفات عناصر العمود الأيمن يجب أن تكون فريدة",
      });
    }

    const leftIds = new Set(leftItems.map((i) => i.id));
    const rightIds = new Set(rightItems.map((i) => i.id));

    for (const leftId of leftIds) {
      if (!(leftId in pairs)) {
        ctx.addIssue({
          code: "custom",
          path: ["answerKey", "pairs"],
          message: `العنصر الأيسر '${leftId}' غير مغطى في أزواج المطابقة`,
        });
      }
    }

    for (const [leftId, rightId] of Object.entries(pairs)) {
      if (!leftIds.has(leftId)) {
        ctx.addIssue({
          code: "custom",
          path: ["answerKey", "pairs", leftId],
          message: `المفتاح '${leftId}' غير موجود في leftItems`,
        });
      }
      if (!rightIds.has(rightId)) {
        ctx.addIssue({
          code: "custom",
          path: ["answerKey", "pairs", leftId],
          message: `القيمة '${rightId}' غير موجودة في rightItems`,
        });
      }
    }
  });

const orderingContentSchema = z
  .object({
    type: z.literal("ordering"),
    prompt: questionPromptSchema,
    displayData: orderingDisplayDataSchema,
    answerKey: orderingAnswerKeySchema,
    gradingConfig: z.null().optional(),
  })
  .superRefine((data, ctx) => {
    const { items } = data.displayData;
    const { correctOrder } = data.answerKey;

    if (!hasUniqueIds(items)) {
      ctx.addIssue({
        code: "custom",
        path: ["displayData", "items"],
        message: "معرّفات عناصر الترتيب يجب أن تكون فريدة",
      });
    }

    const itemIds = new Set(items.map((i) => i.id));
    const seenOrder = new Set<string>();

    for (const id of correctOrder) {
      if (seenOrder.has(id)) {
        ctx.addIssue({
          code: "custom",
          path: ["answerKey", "correctOrder"],
          message: `المعرّف '${id}' مكرر في correctOrder`,
        });
      }
      seenOrder.add(id);

      if (!itemIds.has(id)) {
        ctx.addIssue({
          code: "custom",
          path: ["answerKey", "correctOrder"],
          message: `المعرّف '${id}' في correctOrder غير موجود ضمن items`,
        });
      }
    }

    if (seenOrder.size !== itemIds.size) {
      ctx.addIssue({
        code: "custom",
        path: ["answerKey", "correctOrder"],
        message: "correctOrder يجب أن يغطي جميع عناصر الترتيب",
      });
    }
  });

const essayContentSchema = z
  .object({
    type: z.literal("essay"),
    prompt: questionPromptSchema,
    displayData: essayDisplayDataSchema,
    answerKey: essayAnswerKeySchema,
    gradingConfig: essayGradingConfigSchema,
  })
  .superRefine((data, ctx) => {
    const criteria = data.gradingConfig.criteria;
    const totalPoints = criteria.reduce((sum, c) => sum + c.maxPoints, 0);

    if (totalPoints <= 0 || totalPoints > 1000) {
      ctx.addIssue({
        code: "custom",
        path: ["gradingConfig", "criteria"],
        message: "مجموع درجات معايير التصحيح يجب أن يكون أكبر من 0 ولا يتجاوز 1000",
      });
    }

    const seenNames = new Set<string>();
    for (const criterion of criteria) {
      const normalized = criterion.name.toLowerCase();
      if (seenNames.has(normalized)) {
        ctx.addIssue({
          code: "custom",
          path: ["gradingConfig", "criteria"],
          message: `اسم المعيار '${criterion.name}' مكرر في معايير التصحيح`,
        });
      }
      seenNames.add(normalized);
    }
  });

export const typedQuestionContentSchema = z.union([
  multipleChoiceContentSchema,
  trueFalseContentSchema,
  fillBlankContentSchema,
  matchingContentSchema,
  orderingContentSchema,
  essayContentSchema,
]);

const contentSchemaByType = {
  multiple_choice: multipleChoiceContentSchema,
  true_false: trueFalseContentSchema,
  fill_blank: fillBlankContentSchema,
  matching: matchingContentSchema,
  ordering: orderingContentSchema,
  essay: essayContentSchema,
} as const;

export function validateQuestionContent(
  type: z.infer<typeof questionTypeSchema>,
  content: QuestionContentInput,
) {
  const forbiddenHits = findForbiddenDisplayDataPaths(content.displayData);
  if (forbiddenHits.length > 0) {
    const issues: z.ZodIssue[] = forbiddenHits.map((hit) => ({
      code: "custom",
      path: hit.path,
      message: `الحقل '${hit.key}' غير مسموح به داخل displayData لأنه يخص الإجابة`,
    }));
    return {
      success: false as const,
      error: new z.ZodError(issues),
    };
  }

  return contentSchemaByType[type].safeParse({
    type,
    prompt: content.prompt,
    displayData: content.displayData,
    answerKey: content.answerKey,
    gradingConfig: content.gradingConfig,
  });
}

// ============================================================================
// Create, Update & Filter Input Schemas
// ============================================================================

const conceptLinkInputSchema = z
  .object({
    conceptId: z.number().int().positive(),
    isPrimary: z.boolean().default(false),
  })
  .strict();

export const createQuestionInputSchema = z
  .object({
    type: questionTypeSchema,
    difficulty: questionDifficultySchema,
    bloomLevel: bloomLevelSchema.optional().nullable(),
    defaultPoints: z.number().positive().max(1000).default(1),
    prompt: questionPromptSchema,
    displayData: z.unknown(),
    answerKey: z.unknown(),
    gradingConfig: z.unknown().optional(),
    explanation: questionExplanationSchema.optional().nullable(),
    concepts: z.array(conceptLinkInputSchema).max(20).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const result = validateQuestionContent(data.type, {
      prompt: data.prompt,
      displayData: data.displayData,
      answerKey: data.answerKey,
      gradingConfig: data.gradingConfig,
    });
    if (!result.success) {
      for (const issue of result.error.issues) {
        ctx.addIssue(issue);
      }
    }

    if (data.concepts) {
      const primaryCount = data.concepts.filter((c) => c.isPrimary).length;
      if (primaryCount > 1) {
        ctx.addIssue({
          code: "custom",
          path: ["concepts"],
          message: "يمكن تحديد مفهوم أساسي واحد فقط للسؤال",
        });
      }
      const uniqueConceptIds = new Set(data.concepts.map((c) => c.conceptId));
      if (uniqueConceptIds.size !== data.concepts.length) {
        ctx.addIssue({
          code: "custom",
          path: ["concepts"],
          message: "لا يمكن تكرار نفس المفهوم في السؤال",
        });
      }
    }
  });

export const updateQuestionInputSchema = z
  .object({
    difficulty: questionDifficultySchema.optional(),
    bloomLevel: bloomLevelSchema.optional().nullable(),
    defaultPoints: z.number().positive().max(1000).optional(),
    isActive: z.boolean().optional(),
    prompt: questionPromptSchema.optional(),
    displayData: z.unknown().optional(),
    answerKey: z.unknown().optional(),
    gradingConfig: z.unknown().optional(),
    explanation: questionExplanationSchema.optional().nullable(),
    concepts: z.array(conceptLinkInputSchema).max(20).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.displayData !== undefined) {
      const forbiddenHits = findForbiddenDisplayDataPaths(data.displayData);
      for (const hit of forbiddenHits) {
        ctx.addIssue({
          code: "custom",
          path: hit.path,
          message: `الحقل '${hit.key}' غير مسموح به داخل displayData لأنه يخص الإجابة`,
        });
      }
    }

    if (data.concepts) {
      const primaryCount = data.concepts.filter((c) => c.isPrimary).length;
      if (primaryCount > 1) {
        ctx.addIssue({
          code: "custom",
          path: ["concepts"],
          message: "يمكن تحديد مفهوم أساسي واحد فقط للسؤال",
        });
      }
      const uniqueConceptIds = new Set(data.concepts.map((c) => c.conceptId));
      if (uniqueConceptIds.size !== data.concepts.length) {
        ctx.addIssue({
          code: "custom",
          path: ["concepts"],
          message: "لا يمكن تكرار نفس المفهوم في السؤال",
        });
      }
    }
  });

export const questionListFiltersSchema = z
  .object({
    type: questionTypeSchema.optional(),
    difficulty: questionDifficultySchema.optional(),
    bloomLevel: bloomLevelSchema.optional(),
    conceptId: z.number().int().positive().optional(),
    isActive: z.boolean().optional(),
    search: trimmedNonEmptyString(1, 200, "نص البحث").optional(),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(100).default(20),
  })
  .strict();
