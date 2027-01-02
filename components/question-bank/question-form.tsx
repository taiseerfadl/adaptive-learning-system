"use client";

import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { ConceptPicker } from "@/components/question-bank/concept-picker";
import { EssayEditor } from "@/components/question-bank/editors/essay-editor";
import { FillBlankEditor } from "@/components/question-bank/editors/fill-blank-editor";
import { MatchingEditor } from "@/components/question-bank/editors/matching-editor";
import { MultipleChoiceEditor } from "@/components/question-bank/editors/multiple-choice-editor";
import { OrderingEditor } from "@/components/question-bank/editors/ordering-editor";
import { TrueFalseEditor } from "@/components/question-bank/editors/true-false-editor";
import { useAuthoringOptions } from "@/hooks/use-authoring-options";
import {
  BLOOM_LABELS,
  DIFFICULTY_LABELS,
  TYPE_LABELS,
  buildRequestBody,
  buildUpdateRequestBody,
  createDefaultFormValues,
  formSchema,
  viewToFormValues,
  type QuestionFormValues,
} from "@/lib/question-bank/form-schema";
import type {
  AuthorQuestionView,
  BloomLevel,
  QuestionBankType,
  QuestionDifficulty,
} from "@/types/question-bank";
import { useLanguage } from "@/context/language-context";

const TYPE_KEYS: Record<QuestionBankType, string> = {
  multiple_choice: "questionBank.typeMultipleChoice",
  true_false: "questionBank.typeTrueFalse",
  fill_blank: "questionBank.typeFillBlank",
  matching: "questionBank.typeMatching",
  ordering: "questionBank.typeOrdering",
  essay: "questionBank.typeEssay",
};

const DIFFICULTY_KEYS: Record<QuestionDifficulty, string> = {
  easy: "questionBank.diffEasy",
  medium: "questionBank.diffMedium",
  hard: "questionBank.diffHard",
};

const BLOOM_KEYS: Record<BloomLevel, string> = {
  remember: "questionBank.bloomRemember",
  understand: "questionBank.bloomUnderstand",
  apply: "questionBank.bloomApply",
  analyze: "questionBank.bloomAnalyze",
  evaluate: "questionBank.bloomEvaluate",
  create: "questionBank.bloomCreate",
};

export type { QuestionFormValues } from "@/lib/question-bank/form-schema";

// ─── Props ────────────────────────────────────────────────────────────────────

interface QuestionFormProps {
  mode?: "create" | "edit";
  questionId?: number;
  returnPath?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function QuestionForm({
  mode = "create",
  questionId,
  returnPath = "/instructor/questions",
}: QuestionFormProps) {
  const { t } = useLanguage();
  const isEditMode = mode === "edit";
  const isValidQuestionId =
    typeof questionId === "number" &&
    Number.isSafeInteger(questionId) &&
    questionId > 0;

  const router = useRouter();
  const {
    courses,
    loading: coursesLoading,
    error: coursesError,
    statusCode: coursesStatusCode,
    refetch: refetchCourses,
  } = useAuthoringOptions();

  const isSubmittingRef = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastVariant, setToastVariant] = useState<"success" | "destructive">(
    "success",
  );
  const [toastMsg, setToastMsg] = useState("");

  // Edit mode question fetch state
  const [questionLoading, setQuestionLoading] = useState(
    isEditMode && isValidQuestionId,
  );
  const [questionLoaded, setQuestionLoaded] = useState(!isEditMode);
  const [questionStatusCode, setQuestionStatusCode] = useState<number | null>(
    null,
  );
  const [questionFetchError, setQuestionFetchError] = useState(false);
  const [questionFetchTick, setQuestionFetchTick] = useState(0);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const {
    register,
    control,
    watch,
    setValue,
    reset,
    clearErrors,
    handleSubmit,
    formState: { errors },
  } = useForm<QuestionFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: createDefaultFormValues(),
  });

  useEffect(() => {
    if (!isEditMode || !isValidQuestionId) return;
    let cancelled = false;

    async function fetchQuestion() {
      setQuestionLoading(true);
      setQuestionFetchError(false);
      setQuestionStatusCode(null);

      try {
        const res = await fetch(`/api/instructor/questions/${questionId}`, {
          credentials: "include",
        });

        if (cancelled) return;
        setQuestionStatusCode(res.status);

        if (res.status === 401 || res.status === 403 || res.status === 404) {
          setQuestionLoaded(false);
          return;
        }

        if (!res.ok) {
          setQuestionFetchError(true);
          setQuestionLoaded(false);
          return;
        }

        const json = await res.json();
        if (cancelled) return;

        if (json?.success && json?.data) {
          reset(viewToFormValues(json.data as AuthorQuestionView));
          setQuestionLoaded(true);
        } else {
          setQuestionFetchError(true);
          setQuestionLoaded(false);
        }
      } catch {
        if (cancelled) return;
        setQuestionFetchError(true);
        setQuestionLoaded(false);
        setQuestionStatusCode(null);
      } finally {
        if (!cancelled) setQuestionLoading(false);
      }
    }

    void fetchQuestion();
    return () => {
      cancelled = true;
    };
  }, [isEditMode, isValidQuestionId, questionId, questionFetchTick, reset]);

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

  // ── Submit ──
  const onSubmit = async (values: QuestionFormValues) => {
    if (isSubmittingRef.current) return;

    setSubmitAttempted(true);

    const primaryErrorCourses = getPrimaryCourseErrors();
    if (primaryErrorCourses.length > 0) {
      setToastMsg(
        t(
          "questionBank.errPrimaryConcept",
          undefined,
          "يجب تحديد مفهوم رئيسي واحد بالضبط لكل دورة محددة",
        ),
      );
      setToastVariant("destructive");
      setToastOpen(true);
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    let succeeded = false;

    try {
      const url = isEditMode
        ? `/api/instructor/questions/${questionId}`
        : "/api/instructor/questions";
      const method = isEditMode ? "PATCH" : "POST";
      const body = isEditMode
        ? buildUpdateRequestBody(values)
        : buildRequestBody(values);

      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (res.status === 401) {
        setToastMsg(
          t("questionBank.err401", undefined, "يجب تسجيل الدخول للقيام بهذا الإجراء"),
        );
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }
      if (res.status === 403) {
        setToastMsg(
          isEditMode
            ? t(
                "questionBank.err403Edit",
                undefined,
                "ليس لديك صلاحية لتعديل هذا السؤال",
              )
            : t(
                "questionBank.err403Create",
                undefined,
                "ليس لديك صلاحية لإنشاء الأسئلة",
              ),
        );
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }
      if (res.status === 404 && isEditMode) {
        setToastMsg(
          t(
            "questionBank.err404Deleted",
            undefined,
            "السؤال المطلوب غير موجود أو تم حذفه",
          ),
        );
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }
      if (res.status === 400 || !res.ok) {
        setToastMsg(
          t(
            "questionBank.err400",
            undefined,
            "بيانات السؤال غير صحيحة، تحقق من الحقول",
          ),
        );
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }

      succeeded = true;
      setToastMsg(
        isEditMode
          ? t("questionBank.updateSuccess", undefined, "تم تحديث السؤال بنجاح")
          : t("questionBank.createSuccess", undefined, "تم إنشاء السؤال بنجاح"),
      );
      setToastVariant("success");
      setToastOpen(true);
      redirectTimerRef.current = setTimeout(
        () => router.push(returnPath),
        1200,
      );
    } catch {
      setToastMsg(
        t(
          "questionBank.networkError",
          undefined,
          "حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى",
        ),
      );
      setToastVariant("destructive");
      setToastOpen(true);
    } finally {
      if (!succeeded) {
        isSubmittingRef.current = false;
        setSubmitting(false);
      }
    }
  };

  // ── Guards (invalid ID, 401/403/404, loading, fetch error) ──
  if (isEditMode && !isValidQuestionId) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t("questionBank.invalidId", undefined, "معرّف السؤال غير صالح")}
        </p>
        <Button variant="outline" onClick={() => router.push(returnPath)}>
          {t("questionBank.backToBank", undefined, "العودة إلى بنك الأسئلة")}
        </Button>
      </div>
    );
  }
  if (coursesStatusCode === 401 || questionStatusCode === 401) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t(
            "questionBank.authRequiredPage",
            undefined,
            "يجب تسجيل الدخول للوصول إلى هذه الصفحة",
          )}
        </p>
      </div>
    );
  }
  if (coursesStatusCode === 403 || questionStatusCode === 403) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t(
            "questionBank.forbiddenPage",
            undefined,
            "ليس لديك صلاحية الوصول إلى هذه الصفحة",
          )}
        </p>
      </div>
    );
  }
  if (isEditMode && questionStatusCode === 404) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t(
            "questionBank.err404Deleted",
            undefined,
            "السؤال المطلوب غير موجود أو تم حذفه",
          )}
        </p>
        <Button variant="outline" onClick={() => router.push(returnPath)}>
          {t("questionBank.backToBank", undefined, "العودة إلى بنك الأسئلة")}
        </Button>
      </div>
    );
  }
  if (isEditMode && questionFetchError) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t(
            "questionBank.fetchQuestionError",
            undefined,
            "تعذّر تحميل بيانات السؤال",
          )}
        </p>
        <Button
          variant="outline"
          onClick={() => setQuestionFetchTick((t) => t + 1)}
        >
          {t("questionBank.retryBtn", undefined, "إعادة المحاولة")}
        </Button>
      </div>
    );
  }
  if (isEditMode && questionLoading) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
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
            {isEditMode
              ? t("questionBank.editTitle", undefined, "تعديل السؤال")
              : t("questionBank.createTitle", undefined, "إنشاء سؤال جديد")}
          </h1>
          <Badge variant="default">
            {t(
              TYPE_KEYS[questionType],
              undefined,
              TYPE_LABELS[questionType] ?? questionType,
            )}
          </Badge>
        </div>

        {/* ── Question type selector ── */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-[var(--color-text)]">
            {t("questionBank.questionTypeLabel", undefined, "نوع السؤال")}
          </label>
          <Select
            value={questionType}
            disabled={isEditMode}
            onValueChange={(v) => {
              if (isEditMode) return;
              setValue("type", v as QuestionBankType);
              clearErrors();
            }}
          >
            <SelectTrigger className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(TYPE_KEYS) as QuestionBankType[]).map((k) => (
                <SelectItem key={k} value={k}>
                  {t(TYPE_KEYS[k], undefined, TYPE_LABELS[k] ?? k)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isEditMode && (
            <p className="text-xs text-[var(--color-text-muted)]">
              {t(
                "questionBank.typeReadonlyHint",
                undefined,
                "لا يمكن تغيير نوع السؤال بعد إنشائه",
              )}
            </p>
          )}
        </div>

        {/* ── Prompt ── */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="prompt"
            className="text-sm font-medium text-[var(--color-text)]"
          >
            {t("questionBank.promptLabel", undefined, "نص السؤال")}{" "}
            <span className="text-red-400">*</span>
          </label>
          <textarea
            id="prompt"
            {...register("prompt")}
            rows={4}
            placeholder={t(
              "questionBank.promptPlaceholder",
              undefined,
              "اكتب نص السؤال هنا…",
            )}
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
              {t("questionBank.difficultyLabel", undefined, "الصعوبة")}{" "}
              <span className="text-red-400">*</span>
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
                {(Object.keys(DIFFICULTY_KEYS) as QuestionDifficulty[]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(DIFFICULTY_KEYS[k], undefined, DIFFICULTY_LABELS[k] ?? k)}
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
              {t("questionBank.bloomLabel", undefined, "مستوى Bloom")}
            </label>
            <Select
              value={watch("bloomLevel") ?? "none"}
              onValueChange={(v) =>
                setValue("bloomLevel", v === "none" ? null : (v as BloomLevel))
              }
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={t(
                    "questionBank.optionalPlaceholder",
                    undefined,
                    "اختياري",
                  )}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">
                  {t("questionBank.bloomNone", undefined, "بدون تحديد")}
                </SelectItem>
                {(Object.keys(BLOOM_KEYS) as BloomLevel[]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(BLOOM_KEYS[k], undefined, BLOOM_LABELS[k] ?? k)}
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
              {t("questionBank.defaultPointsLabel", undefined, "الدرجة الافتراضية")}{" "}
              <span className="text-red-400">*</span>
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
            {t("questionBank.explanationLabel", undefined, "الشرح (اختياري)")}
          </label>
          <textarea
            id="explanation"
            {...register("explanation")}
            rows={3}
            placeholder={t(
              "questionBank.explanationPlaceholder",
              undefined,
              "اكتب شرح السؤال هنا (يظهر بعد الإجابة)…",
            )}
            className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
          {errors.explanation && (
            <p className="text-xs text-red-400">{errors.explanation.message}</p>
          )}
        </div>

        {/* ── Concepts ── */}
        <ConceptPicker
          courses={courses}
          loading={coursesLoading}
          error={coursesError}
          onRetry={refetchCourses}
          conceptSelections={conceptSelections}
          setValue={setValue}
          submitAttempted={submitAttempted}
          selectionError={
            errors.conceptSelections
              ? String(
                  (errors.conceptSelections as { message?: string }).message ??
                    t(
                      "questionBank.selectAtLeastOneConcept",
                      undefined,
                      "يجب اختيار مفهوم واحد على الأقل",
                    ),
                )
              : undefined
          }
        />

        {/* ── Active toggle (edit mode only) ── */}
        {isEditMode && (
          <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
            <Checkbox
              checked={watch("isActive") ?? true}
              onCheckedChange={(checked) => setValue("isActive", !!checked)}
            />
            {t("questionBank.isActiveLabel", undefined, "السؤال نشط")}
          </label>
        )}

        {/* ── Actions ── */}
        <div className="flex justify-end gap-3 border-t border-[var(--color-border)] pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(returnPath)}
            disabled={submitting}
          >
            {t("questionBank.cancelBtn", undefined, "إلغاء")}
          </Button>
          <Button
            type="submit"
            disabled={
              submitting ||
              coursesLoading ||
              coursesError ||
              (isEditMode && (questionLoading || !questionLoaded))
            }
          >
            {submitting
              ? t("questionBank.savingBtn", undefined, "جارٍ الحفظ…")
              : isEditMode
                ? t("questionBank.saveChangesBtn", undefined, "حفظ التعديلات")
                : t("questionBank.saveQuestionBtn", undefined, "حفظ السؤال")}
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
            {toastVariant === "success"
              ? t("questionBank.toastSuccessTitle", undefined, "نجاح")
              : t("questionBank.toastErrorTitle", undefined, "خطأ")}
          </ToastTitle>
          <ToastDescription>{toastMsg}</ToastDescription>
        </div>
        <ToastClose />
      </Toast>
      <ToastViewport />
    </ToastProvider>
  );
}
