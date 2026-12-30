import { z } from "zod";
import {
  actorSchema,
  questionDifficultySchema,
  questionTypeSchema,
} from "@/lib/validators/question-bank-schema";

// ============================================================================
// Enums & Primitives
// ============================================================================

export const assessmentTypeSchema = z.enum([
  "placement_test",
  "short_quiz",
  "exam",
  "adaptive_test",
]);

export const assessmentSelectionModeSchema = z.enum([
  "fixed",
  "random",
  "hybrid",
]);

const trimmedTitleSchema = z
  .string()
  .trim()
  .min(1, "عنوان الاختبار مطلوب")
  .max(200, "عنوان الاختبار يجب ألا يتجاوز 200 حرف");

const trimmedDescriptionSchema = z
  .string()
  .trim()
  .max(5000, "وصف الاختبار يجب ألا يتجاوز 5000 حرف");

// ============================================================================
// Fixed Questions & Random Rules
// ============================================================================

export const fixedQuestionItemSchema = z
  .object({
    questionId: z.number().int().positive("معرّف السؤال غير صالح"),
    orderIndex: z.number().int().min(1, "ترتيب السؤال يبدأ من 1"),
    points: z
      .number()
      .positive("درجة السؤال يجب أن تكون أكبر من صفر")
      .max(1000, "درجة السؤال يجب ألا تتجاوز 1000"),
  })
  .strict();

export const randomRuleInputSchema = z
  .object({
    conceptId: z
      .number()
      .int()
      .positive("معرّف المفهوم غير صالح")
      .nullable()
      .optional(),
    difficulty: questionDifficultySchema.nullable().optional(),
    questionType: questionTypeSchema.nullable().optional(),
    questionCount: z
      .number()
      .int()
      .min(1, "عدد الأسئلة في القاعدة يجب أن يكون 1 على الأقل")
      .max(200, "عدد الأسئلة في القاعدة يجب ألا يتجاوز 200"),
    pointsPerQuestion: z
      .number()
      .positive("درجة السؤال يجب أن تكون أكبر من صفر")
      .max(1000, "درجة السؤال يجب ألا تتجاوز 1000"),
  })
  .strict();

// ============================================================================
// Create, Update & Filter Schemas
// ============================================================================

function validateSelectionModeConsistency(
  mode: z.infer<typeof assessmentSelectionModeSchema> | undefined,
  fixedQuestions: unknown[] | undefined,
  randomRules: unknown[] | undefined,
  ctx: z.RefinementCtx,
) {
  if (!mode) return;
  if (mode === "fixed" && randomRules && randomRules.length > 0) {
    ctx.addIssue({
      code: "custom",
      path: ["randomRules"],
      message: "الاختبار من نوع الاختيار الثابت لا يقبل قواعد عشوائية",
    });
  }
  if (mode === "random" && fixedQuestions && fixedQuestions.length > 0) {
    ctx.addIssue({
      code: "custom",
      path: ["fixedQuestions"],
      message: "الاختبار من نوع الاختيار العشوائي لا يقبل أسئلة ثابتة",
    });
  }
}

function validateUniqueFixedQuestionIds(
  fixedQuestions: Array<{ questionId: number }> | undefined,
  ctx: z.RefinementCtx,
) {
  if (!fixedQuestions) return;
  const seen = new Set<number>();
  for (const item of fixedQuestions) {
    if (seen.has(item.questionId)) {
      ctx.addIssue({
        code: "custom",
        path: ["fixedQuestions"],
        message: "لا يمكن تكرار نفس السؤال في الاختبار",
      });
      return;
    }
    seen.add(item.questionId);
  }
}

export const createAssessmentInputSchema = z
  .object({
    courseId: z.number().int().positive("معرّف الدورة غير صالح"),
    levelId: z
      .number()
      .int()
      .positive("معرّف المستوى غير صالح")
      .nullable()
      .optional(),
    lessonId: z
      .number()
      .int()
      .positive("معرّف الدرس غير صالح")
      .nullable()
      .optional(),
    type: assessmentTypeSchema,
    title: trimmedTitleSchema,
    description: trimmedDescriptionSchema.nullable().optional(),
    passingScore: z
      .number()
      .min(0, "درجة النجاح يجب ألا تقل عن 0")
      .max(1, "درجة النجاح يجب ألا تتجاوز 1")
      .default(0.7),
    timeLimitMinutes: z
      .number()
      .int()
      .min(1, "المدة الزمنية يجب أن تكون دقيقة واحدة على الأقل")
      .max(1440, "المدة الزمنية يجب ألا تتجاوز 1440 دقيقة")
      .nullable()
      .optional(),
    selectionMode: assessmentSelectionModeSchema.default("fixed"),
    maxAttempts: z
      .number()
      .int()
      .min(1, "الحد الأقصى للمحاولات يجب أن يكون 1 على الأقل")
      .max(100, "الحد الأقصى للمحاولات يجب ألا يتجاوز 100")
      .nullable()
      .optional(),
    allowRetake: z.boolean().default(false),
    retakeWaitHours: z
      .number()
      .int("مدة الانتظار يجب أن تكون عددًا صحيحًا")
      .min(0, "مدة الانتظار يجب ألا تقل عن 0 ساعة")
      .max(8760, "مدة الانتظار يجب ألا تتجاوز 8760 ساعة")
      .nullable()
      .optional(),
    shuffleQuestions: z.boolean().default(false),
    shuffleOptions: z.boolean().default(false),
    fixedQuestions: z.array(fixedQuestionItemSchema).max(200).optional(),
    randomRules: z
      .array(randomRuleInputSchema)
      .max(15, "عدد القواعد العشوائية يجب ألا يتجاوز 15")
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    validateSelectionModeConsistency(
      data.selectionMode,
      data.fixedQuestions,
      data.randomRules,
      ctx,
    );
    validateUniqueFixedQuestionIds(data.fixedQuestions, ctx);
  })
  .transform((data) => ({
    ...data,
    retakeWaitHours: data.allowRetake ? (data.retakeWaitHours ?? null) : null,
  }));

export const updateAssessmentInputSchema = z
  .object({
    levelId: z
      .number()
      .int()
      .positive("معرّف المستوى غير صالح")
      .nullable()
      .optional(),
    lessonId: z
      .number()
      .int()
      .positive("معرّف الدرس غير صالح")
      .nullable()
      .optional(),
    type: assessmentTypeSchema.optional(),
    title: trimmedTitleSchema.optional(),
    description: trimmedDescriptionSchema.nullable().optional(),
    passingScore: z
      .number()
      .min(0, "درجة النجاح يجب ألا تقل عن 0")
      .max(1, "درجة النجاح يجب ألا تتجاوز 1")
      .optional(),
    timeLimitMinutes: z
      .number()
      .int()
      .min(1, "المدة الزمنية يجب أن تكون دقيقة واحدة على الأقل")
      .max(1440, "المدة الزمنية يجب ألا تتجاوز 1440 دقيقة")
      .nullable()
      .optional(),
    selectionMode: assessmentSelectionModeSchema.optional(),
    maxAttempts: z
      .number()
      .int()
      .min(1, "الحد الأقصى للمحاولات يجب أن يكون 1 على الأقل")
      .max(100, "الحد الأقصى للمحاولات يجب ألا يتجاوز 100")
      .nullable()
      .optional(),
    allowRetake: z.boolean().optional(),
    retakeWaitHours: z
      .number()
      .int("مدة الانتظار يجب أن تكون عددًا صحيحًا")
      .min(0, "مدة الانتظار يجب ألا تقل عن 0 ساعة")
      .max(8760, "مدة الانتظار يجب ألا تتجاوز 8760 ساعة")
      .nullable()
      .optional(),
    shuffleQuestions: z.boolean().optional(),
    shuffleOptions: z.boolean().optional(),
    isPublished: z.boolean().optional(),
    fixedQuestions: z.array(fixedQuestionItemSchema).max(200).optional(),
    randomRules: z
      .array(randomRuleInputSchema)
      .max(15, "عدد القواعد العشوائية يجب ألا يتجاوز 15")
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    validateSelectionModeConsistency(
      data.selectionMode,
      data.fixedQuestions,
      data.randomRules,
      ctx,
    );
    validateUniqueFixedQuestionIds(data.fixedQuestions, ctx);
  })
  .transform((data) =>
    data.allowRetake === false ? { ...data, retakeWaitHours: null } : data,
  );

export const assessmentListFiltersSchema = z
  .object({
    courseId: z.number().int().positive().optional(),
    type: assessmentTypeSchema.optional(),
    isPublished: z.boolean().optional(),
    includeDeleted: z.boolean().default(false),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(100).default(20),
  })
  .strict();

export { actorSchema };

export type AssessmentType = z.infer<typeof assessmentTypeSchema>;
export type AssessmentSelectionMode = z.infer<
  typeof assessmentSelectionModeSchema
>;
export type FixedQuestionItemInput = z.infer<typeof fixedQuestionItemSchema>;
export type RandomRuleInput = z.infer<typeof randomRuleInputSchema>;
export type CreateAssessmentInput = z.input<typeof createAssessmentInputSchema>;
export type UpdateAssessmentInput = z.input<typeof updateAssessmentInputSchema>;
export type AssessmentListFilters = z.input<typeof assessmentListFiltersSchema>;

// ---- من main: يستخدمه app/api/adaptive/weak-areas/route.ts ----
export const remedialCheckSchema = z.object({
  eventId: z.coerce.number().int().positive(),
  answers: z.array(
    z.object({
      questionIndex: z.coerce.number().int().min(0),
      selectedAnswer: z.string().min(1),
    }),
  ),
});
