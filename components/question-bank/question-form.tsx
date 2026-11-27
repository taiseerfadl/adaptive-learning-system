"use client";

import * as React from "react";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Badge,
  Button,
  Checkbox,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui";
import { MultipleChoiceEditor } from "@/components/question-bank/editors/multiple-choice-editor";
import { EssayEditor } from "@/components/question-bank/editors/essay-editor";
import {
  FillBlankEditor,
  extractUniqueBlankIndices,
} from "@/components/question-bank/editors/fill-blank-editor";
import { MatchingEditor } from "@/components/question-bank/editors/matching-editor";
import { OrderingEditor } from "@/components/question-bank/editors/ordering-editor";
import { TrueFalseEditor } from "@/components/question-bank/editors/true-false-editor";
import { useAuthoringOptions } from "@/hooks/use-authoring-options";
import {
  bloomLevelSchema,
  createQuestionInputSchema,
  questionDifficultySchema,
  questionPromptSchema,
  questionTypeSchema,
} from "@/lib/validators/question-bank-schema";
import type {
  BloomLevel,
  QuestionBankType,
  QuestionDifficulty,
} from "@/types/question-bank";

// ─── Form schema (derived from server createQuestionInputSchema) ──────────────

const baseOptionItemSchema = z.object({
  id: z.string(),
  label: z.string(),
});

const formSchema = z
  .object({
    type: questionTypeSchema,
    prompt: questionPromptSchema,
    difficulty: questionDifficultySchema,
    bloomLevel: bloomLevelSchema.optional().nullable(),
    defaultPoints: z.coerce.number(),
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

// ─── Label maps ───────────────────────────────────────────────────────────────

const TYPE_LABELS: Record<QuestionBankType, string> = {
  multiple_choice: "اختيار متعدد",
  true_false: "صح/خطأ",
  fill_blank: "ملء الفراغ",
  matching: "مطابقة",
  ordering: "ترتيب",
  essay: "مقال",
};

const DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  easy: "سهل",
  medium: "متوسط",
  hard: "صعب",
};

const BLOOM_LABELS: Record<BloomLevel, string> = {
  remember: "تذكّر",
  understand: "فهم",
  apply: "تطبيق",
  analyze: "تحليل",
  evaluate: "تقييم",
  create: "إبداع",
};

// ─── Props ────────────────────────────────────────────────────────────────────

interface QuestionFormProps {
  returnPath?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function QuestionForm({
  returnPath = "/instructor/questions",
}: QuestionFormProps) {
  const router = useRouter();
  const { courses, loading: coursesLoading, statusCode: coursesStatusCode } =
    useAuthoringOptions();

  const [submitting, setSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastVariant, setToastVariant] = useState<"success" | "destructive">(
    "success",
  );
  const [toastMsg, setToastMsg] = useState("");

  const {
    register,
    control,
    watch,
    setValue,
    clearErrors,
    handleSubmit,
    formState: { errors },
  } = useForm<QuestionFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: "multiple_choice",
      prompt: "",
      difficulty: "medium",
      bloomLevel: null,
      defaultPoints: 1,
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
    },
  });

  const questionType = watch("type");
  const conceptSelections = watch("conceptSelections");

  // ── Per-course primary concept validation ──
  const getPrimaryCourseErrors = useCallback(() => {
    const errs: string[] = [];
    for (const course of courses) {
      const selectedConcepts = course.concepts.filter(
        (cn) => conceptSelections[String(cn.conceptId)]?.selected,
      );
      if (selectedConcepts.length === 0) continue;
      const primaryCount = selectedConcepts.filter(
        (cn) => conceptSelections[String(cn.conceptId)]?.isPrimary,
      ).length;
      if (primaryCount !== 1) {
        errs.push(course.title);
      }
    }
    return errs;
  }, [courses, conceptSelections]);

  // ── Build POST body from form values (no ownerUserId, userId, or role) ──
  const buildRequestBody = (values: QuestionFormValues) => {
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
  };

  // ── Submit ──
  const onSubmit = async (values: QuestionFormValues) => {
    setSubmitAttempted(true);

    const primaryErrorCourses = getPrimaryCourseErrors();
    if (primaryErrorCourses.length > 0) {
      setToastMsg("يجب تحديد مفهوم رئيسي واحد بالضبط لكل دورة محددة");
      setToastVariant("destructive");
      setToastOpen(true);
      return;
    }

    setSubmitting(true);

    try {
      const body = buildRequestBody(values);
      const res = await fetch("/api/instructor/questions", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (res.status === 401) {
        setToastMsg("يجب تسجيل الدخول للقيام بهذا الإجراء");
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }
      if (res.status === 403) {
        setToastMsg("ليس لديك صلاحية لإنشاء الأسئلة");
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }
      if (res.status === 400 || !res.ok) {
        setToastMsg("بيانات السؤال غير صحيحة، تحقق من الحقول");
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }

      setToastMsg("تم إنشاء السؤال بنجاح");
      setToastVariant("success");
      setToastOpen(true);
      setTimeout(() => router.push(returnPath), 1200);
    } catch {
      setToastMsg("حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى");
      setToastVariant("destructive");
      setToastOpen(true);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Auth guard on authoring-options endpoint (static text only) ──
  if (coursesStatusCode === 401) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          يجب تسجيل الدخول للوصول إلى هذه الصفحة
        </p>
      </div>
    );
  }
  if (coursesStatusCode === 403) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          ليس لديك صلاحية الوصول إلى هذه الصفحة
        </p>
      </div>
    );
  }

  return (
    <ToastProvider>
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-8 p-6"
      >
        {/* ── Page header ── */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">
            إنشاء سؤال جديد
          </h1>
          <Badge variant="default">
            {TYPE_LABELS[questionType] ?? questionType}
          </Badge>
        </div>

        {/* ── Question type selector ── */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-[var(--color-text)]">
            نوع السؤال
          </label>
          <Select
            value={questionType}
            onValueChange={(v) => {
              setValue("type", v as QuestionBankType);
              clearErrors();
            }}
          >
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="multiple_choice">اختيار متعدد</SelectItem>
              <SelectItem value="true_false">صح/خطأ</SelectItem>
              <SelectItem value="ordering">ترتيب</SelectItem>
              <SelectItem value="fill_blank">ملء الفراغ</SelectItem>
              <SelectItem value="matching">مطابقة</SelectItem>
              <SelectItem value="essay">مقال</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* ── Prompt ── */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="prompt"
            className="text-sm font-medium text-[var(--color-text)]"
          >
            نص السؤال <span className="text-red-400">*</span>
          </label>
          <textarea
            id="prompt"
            {...register("prompt")}
            rows={4}
            placeholder="اكتب نص السؤال هنا…"
            className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
          {errors.prompt && (
            <p className="text-xs text-red-400">{errors.prompt.message}</p>
          )}
        </div>

        {/* ── Type-specific editor ── */}
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          {questionType === "multiple_choice" && (
            <MultipleChoiceEditor
              control={control}
              register={register}
              errors={errors}
              watch={watch}
              setValue={setValue}
            />
          )}
          {questionType === "true_false" && (
            <TrueFalseEditor
              errors={errors}
              watch={watch}
              setValue={setValue}
            />
          )}
          {questionType === "ordering" && (
            <OrderingEditor
              control={control}
              register={register}
              errors={errors}
            />
          )}
          {questionType === "matching" && (
            <MatchingEditor
              control={control}
              register={register}
              errors={errors}
              watch={watch}
              setValue={setValue}
            />
          )}
          {questionType === "fill_blank" && (
            <FillBlankEditor
              errors={errors}
              watch={watch}
              setValue={setValue}
            />
          )}
          {questionType === "essay" && (
            <EssayEditor
              control={control}
              register={register}
              errors={errors}
              watch={watch}
            />
          )}
        </div>

        {/* ── Difficulty, Bloom, Points ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {/* Difficulty */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              الصعوبة <span className="text-red-400">*</span>
            </label>
            <Select
              value={watch("difficulty")}
              onValueChange={(v) =>
                setValue("difficulty", v as QuestionDifficulty)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DIFFICULTY_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.difficulty && (
              <p className="text-xs text-red-400">
                {errors.difficulty.message}
              </p>
            )}
          </div>

          {/* Bloom level */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              مستوى Bloom
            </label>
            <Select
              value={watch("bloomLevel") ?? "none"}
              onValueChange={(v) =>
                setValue("bloomLevel", v === "none" ? null : (v as BloomLevel))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="اختياري" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">بدون تحديد</SelectItem>
                {Object.entries(BLOOM_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Default points */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="defaultPoints"
              className="text-sm font-medium text-[var(--color-text)]"
            >
              الدرجة الافتراضية <span className="text-red-400">*</span>
            </label>
            <Input
              id="defaultPoints"
              type="number"
              min={0.5}
              max={1000}
              step={0.5}
              {...register("defaultPoints")}
            />
            {errors.defaultPoints && (
              <p className="text-xs text-red-400">
                {errors.defaultPoints.message}
              </p>
            )}
          </div>
        </div>

        {/* ── Explanation ── */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="explanation"
            className="text-sm font-medium text-[var(--color-text)]"
          >
            الشرح (اختياري)
          </label>
          <textarea
            id="explanation"
            {...register("explanation")}
            rows={3}
            placeholder="اكتب شرح السؤال هنا (يظهر بعد الإجابة)…"
            className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
          {errors.explanation && (
            <p className="text-xs text-red-400">{errors.explanation.message}</p>
          )}
        </div>

        {/* ── Concepts ── */}
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              المفاهيم <span className="text-red-400">*</span>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              اختر مفهومًا واحدًا على الأقل وحدد مفهومًا رئيسيًا واحدًا لكل دورة
            </p>
          </div>

          {errors.conceptSelections && (
            <p className="text-xs text-red-400">
              {String(
                (errors.conceptSelections as { message?: string }).message ??
                "يجب اختيار مفهوم واحد على الأقل",
              )}
            </p>
          )}

          {coursesLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <p className="text-sm text-[var(--color-text-muted)]">
              لا توجد دورات أو مفاهيم متاحة لربطها بهذا السؤال
            </p>
          ) : (
            courses.map((course) => {
              const selectedInCourse = course.concepts.filter(
                (cn) => conceptSelections[String(cn.conceptId)]?.selected,
              );
              const primaryCount = selectedInCourse.filter(
                (cn) => conceptSelections[String(cn.conceptId)]?.isPrimary,
              ).length;
              const hasPrimaryError =
                selectedInCourse.length > 0 &&
                primaryCount !== 1 &&
                submitAttempted;

              return (
                <div
                  key={course.courseId}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
                >
                  <p className="mb-2 text-sm font-medium text-[var(--color-text)]">
                    {course.title}
                  </p>
                  {hasPrimaryError && (
                    <p className="mb-2 text-xs text-red-400">
                      يجب تحديد مفهوم رئيسي واحد بالضبط لهذه الدورة
                    </p>
                  )}
                  <div className="flex flex-col gap-1.5">
                    {course.concepts.map((cn) => {
                      const key = String(cn.conceptId);
                      const sel = conceptSelections[key];
                      const isSelected = sel?.selected ?? false;
                      const isPrimary = sel?.isPrimary ?? false;

                      return (
                        <div
                          key={cn.conceptId}
                          className="flex items-center gap-3"
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(checked) => {
                              const newSel = !!checked;
                              setValue(`conceptSelections.${key}`, {
                                selected: newSel,
                                isPrimary: newSel ? isPrimary : false,
                              });
                            }}
                            aria-label={`اختيار المفهوم ${cn.name}`}
                          />
                          <span className="flex-1 text-sm text-[var(--color-text)]">
                            {cn.name}
                          </span>
                          {isSelected && (
                            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                              <input
                                type="radio"
                                name={`primary_course_${course.courseId}`}
                                checked={isPrimary}
                                onChange={() => {
                                  for (const sibling of course.concepts) {
                                    const sibKey = String(sibling.conceptId);
                                    const sibSel = conceptSelections[sibKey];
                                    if (sibSel?.selected) {
                                      setValue(`conceptSelections.${sibKey}`, {
                                        selected: true,
                                        isPrimary:
                                          sibling.conceptId === cn.conceptId,
                                      });
                                    }
                                  }
                                }}
                                className="accent-blue-600"
                              />
                              رئيسي
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ── Actions ── */}
        <div className="flex justify-end gap-3 border-t border-[var(--color-border)] pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(returnPath)}
            disabled={submitting}
          >
            إلغاء
          </Button>
          <Button type="submit" disabled={submitting || coursesLoading}>
            {submitting ? "جارٍ الحفظ…" : "حفظ السؤال"}
          </Button>
        </div>
      </form>

      {/* Toast */}
      <Toast
        variant={toastVariant}
        open={toastOpen}
        onOpenChange={setToastOpen}
      >
        <div className="flex flex-col gap-1">
          <ToastTitle>
            {toastVariant === "success" ? "نجاح" : "خطأ"}
          </ToastTitle>
          <ToastDescription>{toastMsg}</ToastDescription>
        </div>
        <ToastClose />
      </Toast>
      <ToastViewport />
    </ToastProvider>
  );
}
