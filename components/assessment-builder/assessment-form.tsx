"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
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
import { useAuthoringOptions } from "@/hooks/use-authoring-options";
import {
  assessmentSelectionModeSchema,
  assessmentTypeSchema,
  createAssessmentInputSchema,
  type AssessmentSelectionMode,
  type AssessmentType,
  type CreateAssessmentInput,
} from "@/lib/validators/assessment-schema";

// ─── Label maps ──────────────────────────────────────────────────────────────

const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  placement_test: "اختبار تحديد مستوى",
  short_quiz: "اختبار قصير",
  exam: "اختبار شامل",
  adaptive_test: "اختبار تكيّفي",
};

const SELECTION_MODE_LABELS: Record<AssessmentSelectionMode, string> = {
  fixed: "ثابت",
  random: "عشوائي",
  hybrid: "مختلط",
};

// ─── Form schema (derived from createAssessmentInputSchema) ──────────────────

function parseOptionalPositiveInt(
  raw: string,
): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true, value: null };
  if (!/^\d+$/.test(trimmed)) return { ok: false };
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 1) return { ok: false };
  return { ok: true, value: num };
}

function parsePassingScorePercent(
  raw: string,
): { ok: true; ratio: number } | { ok: false } {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: false };
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > 100) return { ok: false };
  return { ok: true, ratio: Number((num / 100).toFixed(4)) };
}

const assessmentFormSchema = z
  .object({
    courseId: z.string(),
    type: assessmentTypeSchema,
    title: z.string(),
    description: z.string(),
    passingScorePercent: z.string(),
    timeLimitMinutes: z.string(),
    maxAttempts: z.string(),
    selectionMode: assessmentSelectionModeSchema,
    shuffleQuestions: z.boolean(),
    shuffleOptions: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const courseIdNum = data.courseId.trim() ? Number(data.courseId) : NaN;
    if (!Number.isSafeInteger(courseIdNum) || courseIdNum <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["courseId"],
        message: "يجب اختيار الدورة",
      });
    }

    const passingParsed = parsePassingScorePercent(data.passingScorePercent);
    if (!passingParsed.ok) {
      ctx.addIssue({
        code: "custom",
        path: ["passingScorePercent"],
        message: "درجة النجاح يجب أن تكون رقمًا بين 0 و 100",
      });
    }

    const timeLimitParsed = parseOptionalPositiveInt(data.timeLimitMinutes);
    if (!timeLimitParsed.ok) {
      ctx.addIssue({
        code: "custom",
        path: ["timeLimitMinutes"],
        message: "مدة الاختبار يجب أن تكون عددًا صحيحًا موجبًا",
      });
    }

    const maxAttemptsParsed = parseOptionalPositiveInt(data.maxAttempts);
    if (!maxAttemptsParsed.ok) {
      ctx.addIssue({
        code: "custom",
        path: ["maxAttempts"],
        message: "عدد المحاولات يجب أن يكون عددًا صحيحًا موجبًا",
      });
    }

    const candidate: Record<string, unknown> = {
      courseId: Number.isSafeInteger(courseIdNum) ? courseIdNum : 0,
      type: data.type,
      title: data.title,
      description:
        data.description.trim().length > 0 ? data.description.trim() : null,
      passingScore: passingParsed.ok ? passingParsed.ratio : 0.7,
      timeLimitMinutes: timeLimitParsed.ok ? timeLimitParsed.value : null,
      maxAttempts: maxAttemptsParsed.ok ? maxAttemptsParsed.value : null,
      selectionMode: data.selectionMode,
      shuffleQuestions: data.shuffleQuestions,
      shuffleOptions: data.shuffleOptions,
    };

    const parsed = createAssessmentInputSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const [field] = issue.path;
        if (field === "courseId" && (!Number.isSafeInteger(courseIdNum) || courseIdNum <= 0)) {
          continue;
        }
        if (field === "passingScore") {
          if (passingParsed.ok) {
            ctx.addIssue({
              ...issue,
              path: ["passingScorePercent"],
              message: "درجة النجاح يجب أن تكون رقمًا بين 0 و 100",
            });
          }
          continue;
        }
        if (field === "timeLimitMinutes" && !timeLimitParsed.ok) continue;
        if (field === "maxAttempts" && !maxAttemptsParsed.ok) continue;
        ctx.addIssue(issue);
      }
    }
  });

type AssessmentFormValues = z.infer<typeof assessmentFormSchema>;

function buildCreateAssessmentBody(
  values: AssessmentFormValues,
): CreateAssessmentInput {
  const passingParsed = parsePassingScorePercent(values.passingScorePercent);
  const timeLimitParsed = parseOptionalPositiveInt(values.timeLimitMinutes);
  const maxAttemptsParsed = parseOptionalPositiveInt(values.maxAttempts);
  const trimmedDesc = values.description.trim();

  return {
    courseId: Number(values.courseId),
    type: values.type,
    title: values.title.trim(),
    description: trimmedDesc.length > 0 ? trimmedDesc : null,
    passingScore: passingParsed.ok ? passingParsed.ratio : 0.7,
    timeLimitMinutes: timeLimitParsed.ok ? timeLimitParsed.value : null,
    maxAttempts: maxAttemptsParsed.ok ? maxAttemptsParsed.value : null,
    selectionMode: values.selectionMode,
    shuffleQuestions: values.shuffleQuestions,
    shuffleOptions: values.shuffleOptions,
  };
}

function getCreateErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return "يجب تسجيل الدخول للقيام بهذا الإجراء";
    case 403:
      return "ليس لديك صلاحية لإنشاء الاختبارات";
    case 400:
      return "بيانات الاختبار غير صحيحة، تحقق من الحقول";
    case 409:
      return "تعذّر إنشاء الاختبار بسبب تعارض في البيانات";
    default:
      return "حدث خطأ في الخادم أثناء إنشاء الاختبار، يرجى المحاولة مرة أخرى";
  }
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface AssessmentFormProps {
  returnPath?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function AssessmentForm({
  returnPath = "/instructor/assessments",
}: AssessmentFormProps) {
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
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<AssessmentFormValues>({
    resolver: zodResolver(assessmentFormSchema),
    defaultValues: {
      courseId: "",
      type: "short_quiz",
      title: "",
      description: "",
      passingScorePercent: "70",
      timeLimitMinutes: "",
      maxAttempts: "",
      selectionMode: "fixed",
      shuffleQuestions: false,
      shuffleOptions: false,
    },
  });

  const selectedCourseId = watch("courseId");
  const selectedType = watch("type");
  const selectedMode = watch("selectionMode");

  const onSubmit = async (values: AssessmentFormValues) => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSubmitting(true);
    let succeeded = false;

    try {
      const body = buildCreateAssessmentBody(values);

      const res = await fetch("/api/instructor/assessments", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        setToastMsg(getCreateErrorMessage(res.status));
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }

      succeeded = true;
      setToastMsg("تم إنشاء الاختبار كمسودة بنجاح");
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

  // ── 401 / 403 static guards — no server text shown ──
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
        className="flex flex-col gap-6 p-6"
      >
        {/* ── Page header ── */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">
            إنشاء اختبار جديد
          </h1>
        </div>

        {/* ── Course & Type ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Course */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              الدورة <span className="text-red-400">*</span>
            </label>
            {coursesLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : coursesError ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2">
                <span className="text-xs text-red-400">
                  تعذّر تحميل الدورات
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={refetchCourses}
                >
                  إعادة المحاولة
                </Button>
              </div>
            ) : (
              <Select
                value={selectedCourseId}
                disabled={courses.length === 0 || submitting}
                onValueChange={(v) =>
                  setValue("courseId", v, { shouldValidate: true })
                }
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      courses.length === 0
                        ? "لا توجد دورات متاحة"
                        : "اختر الدورة"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem
                      key={course.courseId}
                      value={String(course.courseId)}
                    >
                      {course.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {errors.courseId && (
              <p className="text-xs text-red-400">{errors.courseId.message}</p>
            )}
          </div>

          {/* Assessment type */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              نوع الاختبار <span className="text-red-400">*</span>
            </label>
            <Select
              value={selectedType}
              disabled={submitting}
              onValueChange={(v) => setValue("type", v as AssessmentType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(ASSESSMENT_TYPE_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.type && (
              <p className="text-xs text-red-400">{errors.type.message}</p>
            )}
          </div>
        </div>

        {/* ── Title ── */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="assessment-title"
            className="text-sm font-medium text-[var(--color-text)]"
          >
            عنوان الاختبار <span className="text-red-400">*</span>
          </label>
          <Input
            id="assessment-title"
            type="text"
            placeholder="أدخل عنوان الاختبار…"
            disabled={submitting}
            {...register("title")}
          />
          {errors.title && (
            <p className="text-xs text-red-400">{errors.title.message}</p>
          )}
        </div>

        {/* ── Description ── */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="assessment-description"
            className="text-sm font-medium text-[var(--color-text)]"
          >
            الوصف (اختياري)
          </label>
          <textarea
            id="assessment-description"
            rows={3}
            placeholder="أدخل وصفًا مختصرًا للاختبار…"
            disabled={submitting}
            {...register("description")}
            className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
          {errors.description && (
            <p className="text-xs text-red-400">{errors.description.message}</p>
          )}
        </div>

        {/* ── Passing score, Time limit, Max attempts ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="passing-score"
              className="text-sm font-medium text-[var(--color-text)]"
            >
              درجة النجاح (%) <span className="text-red-400">*</span>
            </label>
            <Input
              id="passing-score"
              type="number"
              min={0}
              max={100}
              step={1}
              disabled={submitting}
              {...register("passingScorePercent")}
            />
            {errors.passingScorePercent && (
              <p className="text-xs text-red-400">
                {errors.passingScorePercent.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="time-limit"
              className="text-sm font-medium text-[var(--color-text)]"
            >
              مدة الاختبار بالدقائق (اختياري)
            </label>
            <Input
              id="time-limit"
              type="number"
              min={1}
              max={1440}
              step={1}
              placeholder="بدون حد زمني"
              disabled={submitting}
              {...register("timeLimitMinutes")}
            />
            {errors.timeLimitMinutes && (
              <p className="text-xs text-red-400">
                {errors.timeLimitMinutes.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="max-attempts"
              className="text-sm font-medium text-[var(--color-text)]"
            >
              عدد المحاولات (اختياري)
            </label>
            <Input
              id="max-attempts"
              type="number"
              min={1}
              max={100}
              step={1}
              placeholder="غير محدود"
              disabled={submitting}
              {...register("maxAttempts")}
            />
            {errors.maxAttempts && (
              <p className="text-xs text-red-400">
                {errors.maxAttempts.message}
              </p>
            )}
          </div>
        </div>

        {/* ── Selection mode & Shuffle options ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              وضع الاختيار
            </label>
            <Select
              value={selectedMode}
              disabled={submitting}
              onValueChange={(v) =>
                setValue("selectionMode", v as AssessmentSelectionMode)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(SELECTION_MODE_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.selectionMode && (
              <p className="text-xs text-red-400">
                {errors.selectionMode.message}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-end gap-3 pb-1">
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <Checkbox
                checked={watch("shuffleQuestions")}
                disabled={submitting}
                onCheckedChange={(checked) =>
                  setValue("shuffleQuestions", !!checked)
                }
              />
              خلط الأسئلة
            </label>
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <Checkbox
                checked={watch("shuffleOptions")}
                disabled={submitting}
                onCheckedChange={(checked) =>
                  setValue("shuffleOptions", !!checked)
                }
              />
              خلط الخيارات
            </label>
          </div>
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
          <Button
            type="submit"
            disabled={
              submitting ||
              coursesLoading ||
              coursesError ||
              !selectedCourseId
            }
          >
            {submitting ? "جارٍ الحفظ…" : "حفظ الاختبار"}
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
