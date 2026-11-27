"use client";

import * as React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
  createDefaultFormValues,
  formSchema,
  type QuestionFormValues,
} from "@/lib/question-bank/form-schema";
import type {
  BloomLevel,
  QuestionBankType,
  QuestionDifficulty,
} from "@/types/question-bank";

export type { QuestionFormValues } from "@/lib/question-bank/form-schema";

// ─── Props ────────────────────────────────────────────────────────────────────

interface QuestionFormProps {
  returnPath?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function QuestionForm({
  returnPath = "/instructor/questions",
}: QuestionFormProps) {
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
    clearErrors,
    handleSubmit,
    formState: { errors },
  } = useForm<QuestionFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: createDefaultFormValues(),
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

  // ── Submit ──
  const onSubmit = async (values: QuestionFormValues) => {
    if (isSubmittingRef.current) return;

    setSubmitAttempted(true);

    const primaryErrorCourses = getPrimaryCourseErrors();
    if (primaryErrorCourses.length > 0) {
      setToastMsg("يجب تحديد مفهوم رئيسي واحد بالضبط لكل دورة محددة");
      setToastVariant("destructive");
      setToastOpen(true);
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    let succeeded = false;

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

      succeeded = true;
      setToastMsg("تم إنشاء السؤال بنجاح");
      setToastVariant("success");
      setToastOpen(true);
      redirectTimerRef.current = setTimeout(
        () => router.push(returnPath),
        1200,
      );
    } catch {
      setToastMsg("حدث خطأ في الاتصال، يرجى المحاولة مرة أخرى");
      setToastVariant("destructive");
      setToastOpen(true);
    } finally {
      if (!succeeded) {
        isSubmittingRef.current = false;
        setSubmitting(false);
      }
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
                    "يجب اختيار مفهوم واحد على الأقل",
                )
              : undefined
          }
        />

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
