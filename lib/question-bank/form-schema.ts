import { z } from "zod";
import { extractUniqueBlankIndices } from "@/components/question-bank/editors/fill-blank-editor";
import {
  bloomLevelSchema,
  createQuestionInputSchema,
  questionDifficultySchema,
  questionPromptSchema,
  questionTypeSchema,
} from "@/lib/validators/question-bank-schema";
import type {
  AuthorQuestionView,
  BloomLevel,
  EssayAnswerKey,
  EssayDisplayData,
  EssayGradingConfig,
  FillBlankAnswerKey,
  FillBlankDisplayData,
  MatchingAnswerKey,
  MatchingDisplayData,
  MultipleChoiceAnswerKey,
  MultipleChoiceDisplayData,
  OrderingAnswerKey,
  OrderingDisplayData,
  QuestionBankType,
  QuestionDifficulty,
  TrueFalseAnswerKey,
} from "@/types/question-bank";

// ─── Form schema (derived from server createQuestionInputSchema) ──────────────

const baseOptionItemSchema = z.object({
  id: z.string(),
  label: z.string(),
});

export const formSchema = z
  .object({
    type: questionTypeSchema,
    prompt: questionPromptSchema,
    difficulty: questionDifficultySchema,
    bloomLevel: bloomLevelSchema.optional().nullable(),
    defaultPoints: z.coerce.number(),
    isActive: z.boolean().optional(),
    explanation: z.string().optional().nullable(),
    // multiple_choice
    options: z.array(baseOptionItemSchema),
    shuffleable: z.boolean(),
    correctOptionId: z.string(),
    // true_false
    trueFalseCorrect: z.boolean().nullable(),
    // ordering
    orderingItems: z.array(baseOptionItemSchema),
    // matching
    matchingLeftItems: z.array(baseOptionItemSchema),
    matchingRightItems: z.array(baseOptionItemSchema),
    matchingPairs: z.record(z.string(), z.string()),
    // fill_blank
    fillBlankTemplate: z.string(),
    fillBlankBlanks: z.array(
      z.object({
        index: z.number(),
        accepted: z.array(z.string()),
        caseSensitive: z.boolean(),
      }),
    ),
    // essay
    essayMaxLength: z.union([z.number(), z.string()]),
    essayGuidelines: z.string(),
    essaySampleAnswer: z.string(),
    essayCriteria: z.array(
      z.object({
        name: z.string(),
        maxPoints: z.union([z.number(), z.string()]),
        description: z.string(),
      }),
    ),
    // concepts
    conceptSelections: z.record(
      z.string(),
      z.object({ selected: z.boolean(), isPrimary: z.boolean() }),
    ),
  })
  .superRefine((data, ctx) => {
    const concepts = Object.entries(data.conceptSelections)
      .filter(([, sel]) => sel.selected)
      .map(([id, sel]) => ({
        conceptId: Number(id),
        isPrimary: sel.isPrimary,
      }));

    if (concepts.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["conceptSelections"],
        message: "يجب اختيار مفهوم واحد على الأقل",
      });
    }

    if (data.type === "true_false" && data.trueFalseCorrect === null) {
      ctx.addIssue({
        code: "custom",
        path: ["trueFalseCorrect"],
        message: "يجب اختيار صح أو خطأ",
      });
      return;
    }

    const { displayData, answerKey, gradingConfig } = buildTypedContent(data);

    if (data.type === "essay") {
      const maxLen = displayData.maxLength as number;
      if (!Number.isFinite(maxLen) || !Number.isInteger(maxLen)) {
        ctx.addIssue({
          code: "custom",
          path: ["essayMaxLength"],
          message: "يرجى إدخال عدد صحيح صالح للحد الأقصى",
        });
      }
      const criteria = (gradingConfig?.criteria ?? []) as Array<{
        maxPoints: number;
      }>;
      criteria.forEach((c, idx) => {
        if (!Number.isFinite(c.maxPoints)) {
          ctx.addIssue({
            code: "custom",
            path: ["essayCriteria", idx, "maxPoints"],
            message: "يرجى إدخال قيمة رقمية صالحة للدرجة",
          });
        }
      });
    }

    if (data.type === "matching") {
      const pairs = (answerKey.pairs ?? {}) as Record<string, string>;
      for (const item of data.matchingLeftItems) {
        if (!pairs[item.id]) {
          ctx.addIssue({
            code: "custom",
            path: ["matchingPairs", item.id],
            message: "يجب اختيار العنصر المطابق لهذا العنصر",
          });
        }
      }
      const values = Object.values(pairs);
      if (new Set(values).size !== values.length) {
        ctx.addIssue({
          code: "custom",
          path: ["matchingPairs"],
          message: "لا يمكن تكرار نفس العنصر المطابق لأكثر من عنصر",
        });
      }
    }

    if (data.type === "fill_blank") {
      const uniqueIndices = extractUniqueBlankIndices(data.fillBlankTemplate);
      if (uniqueIndices.some((idx, pos) => idx !== pos + 1)) {
        ctx.addIssue({
          code: "custom",
          path: ["fillBlankTemplate"],
          message:
            "أرقام الفراغات في القالب يجب أن تكون متسلسلة بدءًا من 1 دون فجوات",
        });
      }

      data.fillBlankBlanks.forEach((blank, blankPos) => {
        const seen = new Set<string>();
        for (const ans of blank.accepted) {
          const trimmed = ans.trim();
          if (trimmed.length === 0) {
            ctx.addIssue({
              code: "custom",
              path: ["fillBlankBlanks", blankPos, "accepted"],
              message: "لا يُسمح بإجابة مقبولة فارغة",
            });
            break;
          }
          if (seen.has(trimmed)) {
            ctx.addIssue({
              code: "custom",
              path: ["fillBlankBlanks", blankPos, "accepted"],
              message: "لا يمكن تكرار نفس الإجابة المقبولة داخل الفراغ الواحد",
            });
            break;
          }
          seen.add(trimmed);
        }
      });
    }

    const parsed = createQuestionInputSchema.safeParse({
      type: data.type,
      prompt: data.prompt,
      difficulty: data.difficulty,
      bloomLevel: data.bloomLevel ?? null,
      defaultPoints: data.defaultPoints,
      explanation:
        data.explanation && data.explanation.trim().length > 0
          ? data.explanation.trim()
          : null,
      displayData,
      answerKey,
      ...(gradingConfig !== undefined ? { gradingConfig } : {}),
      concepts: concepts.length > 0 ? concepts : undefined,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const [first, second, ...rest] = issue.path;
        if (first === "displayData" && second === "options") {
          ctx.addIssue({ ...issue, path: ["options", ...rest] });
        } else if (first === "answerKey" && second === "correctOptionId") {
          ctx.addIssue({ ...issue, path: ["correctOptionId"] });
        } else if (first === "answerKey" && second === "correct") {
          ctx.addIssue({ ...issue, path: ["trueFalseCorrect"] });
        } else if (
          (first === "displayData" && second === "items") ||
          (first === "answerKey" && second === "correctOrder")
        ) {
          ctx.addIssue({ ...issue, path: ["orderingItems", ...rest] });
        } else if (first === "displayData" && second === "leftItems") {
          ctx.addIssue({ ...issue, path: ["matchingLeftItems", ...rest] });
        } else if (first === "displayData" && second === "rightItems") {
          ctx.addIssue({ ...issue, path: ["matchingRightItems", ...rest] });
        } else if (first === "answerKey" && second === "pairs") {
          ctx.addIssue({ ...issue, path: ["matchingPairs", ...rest] });
        } else if (
          (first === "displayData" && second === "template") ||
          (first === "displayData" && second === "blanksCount")
        ) {
          ctx.addIssue({ ...issue, path: ["fillBlankTemplate"] });
        } else if (first === "answerKey" && second === "blanks") {
          ctx.addIssue({ ...issue, path: ["fillBlankBlanks", ...rest] });
        } else if (first === "displayData" && second === "maxLength") {
          ctx.addIssue({ ...issue, path: ["essayMaxLength"] });
        } else if (first === "displayData" && second === "guidelines") {
          ctx.addIssue({ ...issue, path: ["essayGuidelines"] });
        } else if (first === "answerKey" && second === "sampleAnswer") {
          ctx.addIssue({ ...issue, path: ["essaySampleAnswer"] });
        } else if (first === "gradingConfig" && second === "criteria") {
          ctx.addIssue({ ...issue, path: ["essayCriteria", ...rest] });
        } else if (first === "concepts") {
          ctx.addIssue({ ...issue, path: ["conceptSelections"] });
        } else {
          ctx.addIssue(issue);
        }
      }
    }
  });

export type QuestionFormValues = z.infer<typeof formSchema>;

function buildTypedContent(values: QuestionFormValues): {
  displayData: Record<string, unknown>;
  answerKey: Record<string, unknown>;
  gradingConfig?: Record<string, unknown>;
} {
  switch (values.type) {
    case "true_false":
      return {
        displayData: {},
        answerKey: { correct: values.trueFalseCorrect },
      };
    case "ordering":
      return {
        displayData: {
          items: values.orderingItems.map((item) => ({
            id: item.id,
            label: item.label,
          })),
        },
        answerKey: {
          correctOrder: values.orderingItems.map((item) => item.id),
        },
      };
    case "matching": {
      const leftIds = new Set(values.matchingLeftItems.map((i) => i.id));
      const rightIds = new Set(values.matchingRightItems.map((i) => i.id));
      const cleanPairs: Record<string, string> = {};
      for (const [leftId, rightId] of Object.entries(values.matchingPairs)) {
        if (leftIds.has(leftId) && rightIds.has(rightId)) {
          cleanPairs[leftId] = rightId;
        }
      }
      return {
        displayData: {
          leftItems: values.matchingLeftItems.map((item) => ({
            id: item.id,
            label: item.label,
          })),
          rightItems: values.matchingRightItems.map((item) => ({
            id: item.id,
            label: item.label,
          })),
        },
        answerKey: {
          pairs: cleanPairs,
        },
      };
    }
    case "fill_blank": {
      const uniqueIndices = extractUniqueBlankIndices(values.fillBlankTemplate);
      const byIndex = new Map(values.fillBlankBlanks.map((b) => [b.index, b]));
      const blanks = uniqueIndices.map((idx) => {
        const found = byIndex.get(idx);
        return {
          index: idx,
          accepted: (found?.accepted ?? []).map((a) => a.trim()),
          caseSensitive: found?.caseSensitive ?? false,
        };
      });
      return {
        displayData: {
          template: values.fillBlankTemplate.trim(),
          blanksCount: uniqueIndices.length,
        },
        answerKey: {
          blanks,
        },
      };
    }
    case "essay": {
      const rawMaxLen = values.essayMaxLength;
      const maxLength =
        typeof rawMaxLen === "string" && rawMaxLen.trim() === ""
          ? Number.NaN
          : Number(rawMaxLen);

      const criteria = values.essayCriteria.map((c) => {
        const rawPts = c.maxPoints;
        const maxPoints =
          typeof rawPts === "string" && rawPts.trim() === ""
            ? Number.NaN
            : Number(rawPts);
        return {
          name: c.name.trim(),
          maxPoints,
          description: c.description.trim(),
        };
      });

      return {
        displayData: {
          maxLength,
          guidelines: values.essayGuidelines.trim(),
        },
        answerKey: {
          sampleAnswer: values.essaySampleAnswer.trim(),
        },
        gradingConfig: {
          rubricVersion: 1,
          criteria,
        },
      };
    }
    case "multiple_choice":
    default:
      return {
        displayData: {
          options: values.options.map((o) => ({ id: o.id, label: o.label })),
          shuffleable: values.shuffleable,
        },
        answerKey: {
          correctOptionId: values.correctOptionId,
        },
      };
  }
}

export { buildTypedContent };

export function buildRequestBody(values: QuestionFormValues) {
  const concepts: { conceptId: number; isPrimary: boolean }[] = [];
  for (const [conceptIdStr, sel] of Object.entries(values.conceptSelections)) {
    if (sel.selected) {
      concepts.push({
        conceptId: Number(conceptIdStr),
        isPrimary: sel.isPrimary,
      });
    }
  }

  const trimmedExplanation =
    values.explanation && values.explanation.trim().length > 0
      ? values.explanation.trim()
      : null;

  const { displayData, answerKey, gradingConfig } = buildTypedContent(values);

  return {
    type: values.type,
    prompt: values.prompt,
    difficulty: values.difficulty,
    bloomLevel: values.bloomLevel ?? null,
    defaultPoints: values.defaultPoints,
    explanation: trimmedExplanation,
    displayData,
    answerKey,
    ...(values.type === "essay" && gradingConfig !== undefined
      ? { gradingConfig }
      : {}),
    concepts,
  };
}

export function buildUpdateRequestBody(values: QuestionFormValues) {
  const { type: _omittedType, ...rest } = buildRequestBody(values);
  return {
    ...rest,
    isActive: values.isActive ?? true,
  };
}

export function viewToFormValues(view: AuthorQuestionView): QuestionFormValues {
  const base = createDefaultFormValues();

  const conceptSelections: QuestionFormValues["conceptSelections"] = {};
  for (const c of view.concepts) {
    conceptSelections[String(c.conceptId)] = {
      selected: true,
      isPrimary: c.isPrimary,
    };
  }

  const common: QuestionFormValues = {
    ...base,
    type: view.type,
    prompt: view.prompt,
    difficulty: view.difficulty,
    bloomLevel: view.bloomLevel ?? null,
    defaultPoints: Number(view.defaultPoints),
    isActive: view.isActive,
    explanation: view.explanation ?? "",
    conceptSelections,
  };

  switch (view.type) {
    case "multiple_choice": {
      const dd = view.displayData as MultipleChoiceDisplayData;
      const ak = view.answerKey as MultipleChoiceAnswerKey;
      return {
        ...common,
        options: dd.options.map((o) => ({ id: o.id, label: o.label })),
        shuffleable: Boolean(dd.shuffleable),
        correctOptionId: ak.correctOptionId,
      };
    }
    case "true_false": {
      const ak = view.answerKey as TrueFalseAnswerKey;
      return {
        ...common,
        trueFalseCorrect: Boolean(ak.correct),
      };
    }
    case "ordering": {
      const dd = view.displayData as OrderingDisplayData;
      const ak = view.answerKey as OrderingAnswerKey;
      const itemMap = new Map(dd.items.map((item) => [item.id, item]));
      const ordered = ak.correctOrder
        .map((id) => itemMap.get(id))
        .filter((item): item is { id: string; label: string } => Boolean(item));
      return {
        ...common,
        orderingItems:
          ordered.length === dd.items.length
            ? ordered.map((i) => ({ id: i.id, label: i.label }))
            : dd.items.map((i) => ({ id: i.id, label: i.label })),
      };
    }
    case "matching": {
      const dd = view.displayData as MatchingDisplayData;
      const ak = view.answerKey as MatchingAnswerKey;
      return {
        ...common,
        matchingLeftItems: dd.leftItems.map((i) => ({ id: i.id, label: i.label })),
        matchingRightItems: dd.rightItems.map((i) => ({
          id: i.id,
          label: i.label,
        })),
        matchingPairs: { ...ak.pairs },
      };
    }
    case "fill_blank": {
      const dd = view.displayData as FillBlankDisplayData;
      const ak = view.answerKey as FillBlankAnswerKey;
      return {
        ...common,
        fillBlankTemplate: dd.template,
        fillBlankBlanks: ak.blanks.map((b) => ({
          index: Number(b.index),
          accepted: [...b.accepted],
          caseSensitive: Boolean(b.caseSensitive),
        })),
      };
    }
    case "essay": {
      const dd = view.displayData as EssayDisplayData;
      const ak = view.answerKey as EssayAnswerKey;
      const gc = view.gradingConfig as EssayGradingConfig | null;
      return {
        ...common,
        essayMaxLength: Number(dd.maxLength),
        essayGuidelines: dd.guidelines,
        essaySampleAnswer: ak.sampleAnswer,
        essayCriteria:
          gc?.criteria.map((c) => ({
            name: c.name,
            maxPoints: Number(c.maxPoints),
            description: c.description,
          })) ?? common.essayCriteria,
      };
    }
    default:
      return common;
  }
}

export function createDefaultFormValues(): QuestionFormValues {
  return {
    type: "multiple_choice",
    prompt: "",
    difficulty: "medium",
    bloomLevel: null,
    defaultPoints: 1,
    isActive: true,
    explanation: "",
    options: [
      { id: crypto.randomUUID(), label: "" },
      { id: crypto.randomUUID(), label: "" },
    ],
    correctOptionId: "",
    shuffleable: false,
    trueFalseCorrect: null,
    orderingItems: [
      { id: crypto.randomUUID(), label: "" },
      { id: crypto.randomUUID(), label: "" },
    ],
    matchingLeftItems: [
      { id: crypto.randomUUID(), label: "" },
      { id: crypto.randomUUID(), label: "" },
    ],
    matchingRightItems: [
      { id: crypto.randomUUID(), label: "" },
      { id: crypto.randomUUID(), label: "" },
    ],
    matchingPairs: {},
    fillBlankTemplate: "",
    fillBlankBlanks: [],
    essayMaxLength: 1000,
    essayGuidelines: "",
    essaySampleAnswer: "",
    essayCriteria: [{ name: "", maxPoints: 1, description: "" }],
    conceptSelections: {},
  };
}

// ─── Label maps ───────────────────────────────────────────────────────────────

export const TYPE_LABELS: Record<QuestionBankType, string> = {
  multiple_choice: "اختيار متعدد",
  true_false: "صح/خطأ",
  fill_blank: "ملء الفراغ",
  matching: "مطابقة",
  ordering: "ترتيب",
  essay: "مقال",
};

export const DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  easy: "سهل",
  medium: "متوسط",
  hard: "صعب",
};

export const BLOOM_LABELS: Record<BloomLevel, string> = {
  remember: "تذكّر",
  understand: "فهم",
  apply: "تطبيق",
  analyze: "تحليل",
  evaluate: "تقييم",
  create: "إبداع",
};
