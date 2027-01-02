"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLanguage } from "@/context/language-context";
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
import { FixedQuestionsPicker } from "@/components/assessment-builder/fixed-questions-picker";
import { RandomRulesEditor } from "@/components/assessment-builder/random-rules-editor";
import { useAuthoringOptions } from "@/hooks/use-authoring-options";
import {
  assessmentSelectionModeSchema,
  assessmentTypeSchema,
  createAssessmentInputSchema,
  randomRuleInputSchema,
  type AssessmentSelectionMode,
  type AssessmentType,
  type CreateAssessmentInput,
  type FixedQuestionItemInput,
  type RandomRuleInput,
  type UpdateAssessmentInput,
} from "@/lib/validators/assessment-schema";
import type { AuthorAssessmentView } from "@/services/assessment-service";

// ─── Label maps ──────────────────────────────────────────────────────────────

type TranslateFn = (
  key: string,
  vars?: Record<string, string | number>,
  fallback?: string,
) => string;

const ASSESSMENT_TYPE_OPTIONS: { value: AssessmentType; key: string; fallback: string }[] = [
  { value: "placement_test", key: "assessmentBuilder.typePlacement", fallback: "اختبار تحديد مستوى" },
  { value: "short_quiz", key: "assessmentBuilder.typeShortQuiz", fallback: "اختبار قصير" },
  { value: "exam", key: "assessmentBuilder.typeExam", fallback: "اختبار شامل" },
  { value: "adaptive_test", key: "assessmentBuilder.typeAdaptive", fallback: "اختبار تكيّفي" },
];

const SELECTION_MODE_OPTIONS: { value: AssessmentSelectionMode; key: string; fallback: string }[] = [
  { value: "fixed", key: "assessmentBuilder.modeFixed", fallback: "ثابت" },
  { value: "random", key: "assessmentBuilder.modeRandom", fallback: "عشوائي" },
  { value: "hybrid", key: "assessmentBuilder.modeHybrid", fallback: "مختلط" },
];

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

function parseOptionalRetakeWaitHours(
  raw: string,
): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true, value: null };
  if (!/^\d+$/.test(trimmed)) return { ok: false };
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 0 || num > 8760) {
    return { ok: false };
  }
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

function createAssessmentFormSchema(t: TranslateFn) {
  return z
    .object({
      courseId: z.string(),
      type: assessmentTypeSchema,
      title: z.string(),
      description: z.string(),
      passingScorePercent: z.string(),
      timeLimitMinutes: z.string(),
      maxAttempts: z.string(),
      allowRetake: z.boolean(),
      retakeWaitHours: z.string(),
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
          message: t("assessmentBuilder.errSelectCourse", undefined, "يجب اختيار الدورة"),
        });
      }

      const passingParsed = parsePassingScorePercent(data.passingScorePercent);
      if (!passingParsed.ok) {
        ctx.addIssue({
          code: "custom",
          path: ["passingScorePercent"],
          message: t(
            "assessmentBuilder.errPassingScore",
            undefined,
            "درجة النجاح يجب أن تكون رقمًا بين 0 و 100",
          ),
        });
      }

      const timeLimitParsed = parseOptionalPositiveInt(data.timeLimitMinutes);
      if (!timeLimitParsed.ok) {
        ctx.addIssue({
          code: "custom",
          path: ["timeLimitMinutes"],
          message: t(
            "assessmentBuilder.errTimeLimit",
            undefined,
            "مدة الاختبار يجب أن تكون عددًا صحيحًا موجبًا",
          ),
        });
      }

      const maxAttemptsParsed = parseOptionalPositiveInt(data.maxAttempts);
      if (data.allowRetake && !maxAttemptsParsed.ok) {
        ctx.addIssue({
          code: "custom",
          path: ["maxAttempts"],
          message: t(
            "assessmentBuilder.errMaxAttempts",
            undefined,
            "عدد المحاولات يجب أن يكون عددًا صحيحًا موجبًا",
          ),
        });
      }

      const retakeWaitParsed = parseOptionalRetakeWaitHours(data.retakeWaitHours);
      if (data.allowRetake && !retakeWaitParsed.ok) {
        ctx.addIssue({
          code: "custom",
          path: ["retakeWaitHours"],
          message: t(
            "assessmentBuilder.errRetakeWait",
            undefined,
            "مدة الانتظار يجب أن تكون عددًا صحيحًا بين 0 و 8760",
          ),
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
        maxAttempts:
          data.allowRetake && maxAttemptsParsed.ok
            ? maxAttemptsParsed.value
            : null,
        allowRetake: data.allowRetake,
        retakeWaitHours:
          data.allowRetake && retakeWaitParsed.ok
            ? retakeWaitParsed.value
            : null,
        selectionMode: data.selectionMode,
        shuffleQuestions: data.shuffleQuestions,
        shuffleOptions: data.shuffleOptions,
      };

      const parsed = createAssessmentInputSchema.safeParse(candidate);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const [field] = issue.path;
          if (
            field === "courseId" &&
            (!Number.isSafeInteger(courseIdNum) || courseIdNum <= 0)
          ) {
            continue;
          }
          if (field === "passingScore") {
            if (passingParsed.ok) {
              ctx.addIssue({
                ...issue,
                path: ["passingScorePercent"],
                message: t(
                  "assessmentBuilder.errPassingScore",
                  undefined,
                  "درجة النجاح يجب أن تكون رقمًا بين 0 و 100",
                ),
              });
            }
            continue;
          }
          if (field === "timeLimitMinutes" && !timeLimitParsed.ok) continue;
          if (field === "maxAttempts" && (!data.allowRetake || !maxAttemptsParsed.ok))
            continue;
          if (
            field === "retakeWaitHours" &&
            (!data.allowRetake || !retakeWaitParsed.ok)
          )
            continue;
          ctx.addIssue(issue);
        }
      }
    });
}

type AssessmentFormValues = z.infer<ReturnType<typeof createAssessmentFormSchema>>;

function createDefaultFormValues(): AssessmentFormValues {
  return {
    courseId: "",
    type: "short_quiz",
    title: "",
    description: "",
    passingScorePercent: "70",
    timeLimitMinutes: "",
    maxAttempts: "",
    allowRetake: false,
    retakeWaitHours: "",
    selectionMode: "fixed",
    shuffleQuestions: false,
    shuffleOptions: false,
  };
}

function viewToFormValues(view: AuthorAssessmentView): AssessmentFormValues {
  return {
    courseId: String(view.courseId),
    type: view.type,
    title: view.title,
    description: view.description ?? "",
    passingScorePercent: String(Number((view.passingScore * 100).toFixed(2))),
    timeLimitMinutes:
      view.timeLimitMinutes !== null ? String(view.timeLimitMinutes) : "",
    maxAttempts: view.maxAttempts !== null ? String(view.maxAttempts) : "",
    allowRetake: view.allowRetake ?? false,
    retakeWaitHours:
      view.retakeWaitHours !== null && view.retakeWaitHours !== undefined
        ? String(view.retakeWaitHours)
        : "",
    selectionMode: view.selectionMode,
    shuffleQuestions: view.shuffleQuestions,
    shuffleOptions: view.shuffleOptions,
  };
}

function buildQuestionSelectionPayload(
  selectionMode: AssessmentSelectionMode,
  fixedQuestions?: FixedQuestionItemInput[],
  randomRules?: RandomRuleInput[],
) {
  const supportsFixed =
    selectionMode === "fixed" || selectionMode === "hybrid";
  const supportsRandom =
    selectionMode === "random" || selectionMode === "hybrid";

  return {
    ...(supportsFixed && fixedQuestions !== undefined
      ? {
          fixedQuestions: fixedQuestions.map((fq, idx) => ({
            questionId: fq.questionId,
            orderIndex: idx + 1,
            points: fq.points,
          })),
        }
      : {}),
    ...(supportsRandom && randomRules !== undefined
      ? {
          randomRules: randomRules.map((rr) => ({
            conceptId: rr.conceptId ?? null,
            difficulty: rr.difficulty ?? null,
            questionType: rr.questionType ?? null,
            questionCount: rr.questionCount,
            pointsPerQuestion: rr.pointsPerQuestion,
          })),
        }
      : {}),
  };
}

function buildCreateAssessmentBody(
  values: AssessmentFormValues,
  fixedQuestions?: FixedQuestionItemInput[],
  randomRules?: RandomRuleInput[],
): CreateAssessmentInput {
  const passingParsed = parsePassingScorePercent(values.passingScorePercent);
  const timeLimitParsed = parseOptionalPositiveInt(values.timeLimitMinutes);
  const maxAttemptsParsed = parseOptionalPositiveInt(values.maxAttempts);
  const retakeWaitParsed = parseOptionalRetakeWaitHours(values.retakeWaitHours);
  const trimmedDesc = values.description.trim();

  return {
    courseId: Number(values.courseId),
    type: values.type,
    title: values.title.trim(),
    description: trimmedDesc.length > 0 ? trimmedDesc : null,
    passingScore: passingParsed.ok ? passingParsed.ratio : 0.7,
    timeLimitMinutes: timeLimitParsed.ok ? timeLimitParsed.value : null,
    maxAttempts:
      values.allowRetake && maxAttemptsParsed.ok
        ? maxAttemptsParsed.value
        : null,
    allowRetake: values.allowRetake,
    retakeWaitHours:
      values.allowRetake && retakeWaitParsed.ok
        ? retakeWaitParsed.value
        : null,
    selectionMode: values.selectionMode,
    shuffleQuestions: values.shuffleQuestions,
    shuffleOptions: values.shuffleOptions,
    ...buildQuestionSelectionPayload(
      values.selectionMode,
      fixedQuestions,
      randomRules,
    ),
  };
}

function buildUpdateAssessmentBody(
  values: AssessmentFormValues,
  isLockedByAttempts: boolean,
  fixedQuestions?: FixedQuestionItemInput[],
  randomRules?: RandomRuleInput[],
): UpdateAssessmentInput {
  const timeLimitParsed = parseOptionalPositiveInt(values.timeLimitMinutes);
  const trimmedDesc = values.description.trim();

  if (isLockedByAttempts) {
    return {
      title: values.title.trim(),
      description: trimmedDesc.length > 0 ? trimmedDesc : null,
      timeLimitMinutes: timeLimitParsed.ok ? timeLimitParsed.value : null,
    };
  }

  const passingParsed = parsePassingScorePercent(values.passingScorePercent);
  const maxAttemptsParsed = parseOptionalPositiveInt(values.maxAttempts);
  const retakeWaitParsed = parseOptionalRetakeWaitHours(values.retakeWaitHours);

  return {
    type: values.type,
    title: values.title.trim(),
    description: trimmedDesc.length > 0 ? trimmedDesc : null,
    passingScore: passingParsed.ok ? passingParsed.ratio : 0.7,
    timeLimitMinutes: timeLimitParsed.ok ? timeLimitParsed.value : null,
    allowRetake: values.allowRetake,
    retakeWaitHours:
      values.allowRetake && retakeWaitParsed.ok
        ? retakeWaitParsed.value
        : null,
    ...(values.allowRetake
      ? {
          maxAttempts: maxAttemptsParsed.ok ? maxAttemptsParsed.value : null,
        }
      : {}),
    selectionMode: values.selectionMode,
    shuffleQuestions: values.shuffleQuestions,
    shuffleOptions: values.shuffleOptions,
    ...buildQuestionSelectionPayload(
      values.selectionMode,
      fixedQuestions,
      randomRules,
    ),
  };
}

function getSubmitErrorMessage(
  status: number,
  isEditMode: boolean,
  t: TranslateFn,
): string {
  switch (status) {
    case 401:
      return t("assessmentBuilder.submitErr401", undefined, "يجب تسجيل الدخول للقيام بهذا الإجراء");
    case 403:
      return isEditMode
        ? t("assessmentBuilder.submitErr403Edit", undefined, "ليس لديك صلاحية لتعديل هذا الاختبار")
        : t("assessmentBuilder.submitErr403Create", undefined, "ليس لديك صلاحية لإنشاء الاختبارات");
    case 404:
      return t("assessmentBuilder.submitErr404", undefined, "الاختبار المطلوب غير موجود أو تم حذفه");
    case 400:
      return t("assessmentBuilder.submitErr400", undefined, "بيانات الاختبار غير صحيحة، تحقق من الحقول");
    case 409:
      return t(
        "assessmentBuilder.submitErr409",
        undefined,
        "لا يمكن تعديل بعض الحقول بعد وجود محاولات مسجلة",
      );
    default:
      return isEditMode
        ? t(
            "assessmentBuilder.submitErrDefaultEdit",
            undefined,
            "حدث خطأ في الخادم أثناء تحديث الاختبار، يرجى المحاولة مرة أخرى",
          )
        : t(
            "assessmentBuilder.submitErrDefaultCreate",
            undefined,
            "حدث خطأ في الخادم أثناء إنشاء الاختبار، يرجى المحاولة مرة أخرى",
          );
  }
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface AssessmentFormProps {
  mode?: "create" | "edit";
  assessmentId?: number;
  returnPath?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function AssessmentForm({
  mode = "create",
  assessmentId,
  returnPath = "/instructor/assessments",
}: AssessmentFormProps) {
  const { t } = useLanguage();
  const isEditMode = mode === "edit";
  const isValidAssessmentId =
    typeof assessmentId === "number" &&
    Number.isSafeInteger(assessmentId) &&
    assessmentId > 0;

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

  // Edit mode assessment fetch state
  const [assessmentLoading, setAssessmentLoading] = useState(
    isEditMode && isValidAssessmentId,
  );
  const [assessmentLoaded, setAssessmentLoaded] = useState(!isEditMode);
  const [assessmentStatusCode, setAssessmentStatusCode] = useState<
    number | null
  >(null);
  const [assessmentFetchError, setAssessmentFetchError] = useState(false);
  const [assessmentFetchTick, setAssessmentFetchTick] = useState(0);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [fixedQuestions, setFixedQuestions] = useState<
    FixedQuestionItemInput[]
  >([]);
  const [fixedQuestionsError, setFixedQuestionsError] = useState<
    string | undefined
  >(undefined);
  const [randomRules, setRandomRules] = useState<RandomRuleInput[]>([]);
  const [randomRulesError, setRandomRulesError] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const formResolver = useMemo(
    () => zodResolver(createAssessmentFormSchema(t)),
    [t],
  );

  const {
    register,
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<AssessmentFormValues>({
    resolver: formResolver,
    defaultValues: createDefaultFormValues(),
  });

  useEffect(() => {
    if (!isEditMode || !isValidAssessmentId) return;
    let cancelled = false;

    async function fetchAssessment() {
      setAssessmentLoading(true);
      setAssessmentFetchError(false);
      setAssessmentStatusCode(null);

      try {
        const res = await fetch(`/api/instructor/assessments/${assessmentId}`, {
          credentials: "include",
        });

        if (cancelled) return;
        setAssessmentStatusCode(res.status);

        if (res.status === 401 || res.status === 403 || res.status === 404) {
          setAssessmentLoaded(false);
          return;
        }

        if (!res.ok) {
          setAssessmentFetchError(true);
          setAssessmentLoaded(false);
          return;
        }

        const json = await res.json();
        if (cancelled) return;

        if (json?.success && json?.data) {
          const view = json.data as AuthorAssessmentView;
          setAttemptsCount(
            typeof view.attemptsCount === "number" ? view.attemptsCount : 0,
          );
          setFixedQuestions(
            Array.isArray(view.fixedQuestions)
              ? view.fixedQuestions.map((fq, idx) => ({
                  questionId: fq.questionId,
                  orderIndex:
                    typeof fq.orderIndex === "number" && fq.orderIndex >= 1
                      ? fq.orderIndex
                      : idx + 1,
                  points: fq.points,
                }))
              : [],
          );
          setFixedQuestionsError(undefined);
          setRandomRules(
            Array.isArray(view.randomRules)
              ? view.randomRules.map((rr) => ({
                  conceptId: rr.conceptId ?? null,
                  difficulty: rr.difficulty ?? null,
                  questionType: rr.questionType ?? null,
                  questionCount: rr.questionCount,
                  pointsPerQuestion: rr.pointsPerQuestion,
                }))
              : [],
          );
          setRandomRulesError(undefined);
          reset(viewToFormValues(view));
          setAssessmentLoaded(true);
        } else {
          setAssessmentFetchError(true);
          setAssessmentLoaded(false);
        }
      } catch {
        if (cancelled) return;
        setAssessmentFetchError(true);
        setAssessmentLoaded(false);
        setAssessmentStatusCode(null);
      } finally {
        if (!cancelled) setAssessmentLoading(false);
      }
    }

    void fetchAssessment();
    return () => {
      cancelled = true;
    };
  }, [isEditMode, isValidAssessmentId, assessmentId, assessmentFetchTick, reset]);

  const isLockedByAttempts = isEditMode && attemptsCount > 0;
  const selectedCourseId = watch("courseId");
  const hasSelectedCourse = Number(selectedCourseId) > 0;
  const selectedType = watch("type");
  const selectedMode = watch("selectionMode");
  const selectedCourseConcepts =
    courses.find((c) => String(c.courseId) === selectedCourseId)?.concepts ??
    [];

  const onSubmit = async (values: AssessmentFormValues) => {
    if (isSubmittingRef.current) return;

    const supportsFixed =
      values.selectionMode === "fixed" || values.selectionMode === "hybrid";
    const supportsRandom =
      values.selectionMode === "random" || values.selectionMode === "hybrid";
    if (!isLockedByAttempts && supportsFixed) {
      const seen = new Set<number>();
      for (const fq of fixedQuestions) {
        if (seen.has(fq.questionId)) {
          const msg = t(
            "assessmentBuilder.errDuplicateFixedQuestion",
            undefined,
            "لا يمكن تكرار نفس السؤال في الاختبار",
          );
          setFixedQuestionsError(msg);
          setToastMsg(msg);
          setToastVariant("destructive");
          setToastOpen(true);
          return;
        }
        seen.add(fq.questionId);
        if (
          !Number.isFinite(fq.points) ||
          fq.points <= 0 ||
          fq.points > 1000
        ) {
          const msg = t(
            "assessmentBuilder.errFixedQuestionPoints",
            undefined,
            "يجب أن تكون درجة كل سؤال أكبر من صفر ولا تتجاوز 1000",
          );
          setFixedQuestionsError(msg);
          setToastMsg(msg);
          setToastVariant("destructive");
          setToastOpen(true);
          return;
        }
      }
      setFixedQuestionsError(undefined);
    }

    if (!isLockedByAttempts && supportsRandom) {
      if (randomRules.length > 15) {
        const msg = t(
          "assessmentBuilder.errMaxRandomRules",
          undefined,
          "عدد القواعد العشوائية يجب ألا يتجاوز 15",
        );
        setRandomRulesError(msg);
        setToastMsg(msg);
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }
      const seenSigs = new Set<string>();
      for (const rr of randomRules) {
        const parsedRule = randomRuleInputSchema.safeParse({
          conceptId: rr.conceptId ?? null,
          difficulty: rr.difficulty ?? null,
          questionType: rr.questionType ?? null,
          questionCount: rr.questionCount,
          pointsPerQuestion: rr.pointsPerQuestion,
        });
        if (!parsedRule.success) {
          const msg =
            parsedRule.error.issues[0]?.message ??
            t(
              "assessmentBuilder.errInvalidRandomRule",
              undefined,
              "تحقق من قيم القواعد العشوائية",
            );
          setRandomRulesError(msg);
          setToastMsg(msg);
          setToastVariant("destructive");
          setToastOpen(true);
          return;
        }
        const sig = `${rr.conceptId ?? "all"}::${rr.difficulty ?? "all"}::${rr.questionType ?? "all"}`;
        if (seenSigs.has(sig)) {
          const msg = t(
            "assessmentBuilder.errDuplicateRandomRule",
            undefined,
            "لا يمكن تكرار قاعدة عشوائية بنفس المفهوم والفلاتر",
          );
          setRandomRulesError(msg);
          setToastMsg(msg);
          setToastVariant("destructive");
          setToastOpen(true);
          return;
        }
        seenSigs.add(sig);
      }
      setRandomRulesError(undefined);
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    let succeeded = false;

    try {
      const url = isEditMode
        ? `/api/instructor/assessments/${assessmentId}`
        : "/api/instructor/assessments";
      const method = isEditMode ? "PATCH" : "POST";
      const body = isEditMode
        ? buildUpdateAssessmentBody(
            values,
            isLockedByAttempts,
            supportsFixed ? fixedQuestions : undefined,
            supportsRandom ? randomRules : undefined,
          )
        : buildCreateAssessmentBody(
            values,
            supportsFixed ? fixedQuestions : undefined,
            supportsRandom ? randomRules : undefined,
          );

      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        setToastMsg(getSubmitErrorMessage(res.status, isEditMode, t));
        setToastVariant("destructive");
        setToastOpen(true);
        return;
      }

      succeeded = true;
      setToastMsg(
        isEditMode
          ? t("assessmentBuilder.submitSuccessEdit", undefined, "تم تحديث الاختبار بنجاح")
          : t("assessmentBuilder.submitSuccessCreate", undefined, "تم إنشاء الاختبار كمسودة بنجاح"),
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
          "assessmentBuilder.submitNetworkError",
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
  if (isEditMode && !isValidAssessmentId) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t("assessmentBuilder.invalidId", undefined, "معرّف الاختبار غير صالح")}
        </p>
        <Button variant="outline" onClick={() => router.push(returnPath)}>
          {t("assessmentBuilder.backToAssessments", undefined, "العودة إلى الاختبارات")}
        </Button>
      </div>
    );
  }
  if (coursesStatusCode === 401 || assessmentStatusCode === 401) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t(
            "assessmentBuilder.authRequired",
            undefined,
            "يجب تسجيل الدخول للوصول إلى هذه الصفحة",
          )}
        </p>
      </div>
    );
  }
  if (coursesStatusCode === 403 || assessmentStatusCode === 403) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t(
            "assessmentBuilder.forbidden",
            undefined,
            "ليس لديك صلاحية الوصول إلى هذه الصفحة",
          )}
        </p>
      </div>
    );
  }
  if (isEditMode && assessmentStatusCode === 404) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t(
            "assessmentBuilder.notFound",
            undefined,
            "الاختبار المطلوب غير موجود أو تم حذفه",
          )}
        </p>
        <Button variant="outline" onClick={() => router.push(returnPath)}>
          {t("assessmentBuilder.backToAssessments", undefined, "العودة إلى الاختبارات")}
        </Button>
      </div>
    );
  }
  if (isEditMode && assessmentFetchError) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          {t(
            "assessmentBuilder.fetchError",
            undefined,
            "تعذّر تحميل بيانات الاختبار",
          )}
        </p>
        <Button
          variant="outline"
          onClick={() => setAssessmentFetchTick((t) => t + 1)}
        >
          {t("assessmentBuilder.retry", undefined, "إعادة المحاولة")}
        </Button>
      </div>
    );
  }
  if (isEditMode && assessmentLoading) {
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
        className="flex flex-col gap-6 p-6"
      >
        {/* ── Page header ── */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">
            {isEditMode
              ? t("assessmentBuilder.editTitle", undefined, "تعديل الاختبار")
              : t("assessmentBuilder.createTitle", undefined, "إنشاء اختبار جديد")}
          </h1>
        </div>

        {/* ── Attempts lock notice ── */}
        {isLockedByAttempts && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {t(
              "assessmentBuilder.lockedByAttemptsNotice",
              { count: attemptsCount },
              `يوجد ${attemptsCount} محاولة مسجلة على هذا الاختبار؛ تم قفل الإعدادات الأساسية، ويُسمح بتعديل العنوان والوصف والمدة الزمنية فقط.`,
            )}
          </div>
        )}

        {/* ── Course & Type ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Course */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              {t("assessmentBuilder.courseLabel", undefined, "الدورة")}{" "}
              <span className="text-red-400">*</span>
            </label>
            {coursesLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : coursesError ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2">
                <span className="text-xs text-red-400">
                  {t(
                    "assessmentBuilder.coursesLoadError",
                    undefined,
                    "تعذّر تحميل الدورات",
                  )}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={refetchCourses}
                >
                  {t("assessmentBuilder.retry", undefined, "إعادة المحاولة")}
                </Button>
              </div>
            ) : (
              <Select
                value={selectedCourseId}
                disabled={isEditMode || courses.length === 0 || submitting}
                onValueChange={(v) => {
                  if (isEditMode) return;
                  if (v !== selectedCourseId) {
                    setFixedQuestions([]);
                    setFixedQuestionsError(undefined);
                    setRandomRules([]);
                    setRandomRulesError(undefined);
                  }
                  setValue("courseId", v, { shouldValidate: true });
                }}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      courses.length === 0
                        ? t(
                            "assessmentBuilder.noCoursesAvailable",
                            undefined,
                            "لا توجد دورات متاحة",
                          )
                        : t(
                            "assessmentBuilder.selectCoursePlaceholder",
                            undefined,
                            "اختر الدورة",
                          )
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
            {isEditMode && (
              <p className="text-xs text-[var(--color-text-muted)]">
                {t(
                  "assessmentBuilder.courseReadonlyHint",
                  undefined,
                  "الدورة للقراءة فقط ولا يمكن تغييرها بعد إنشاء الاختبار",
                )}
              </p>
            )}
            {errors.courseId && (
              <p className="text-xs text-red-400">{errors.courseId.message}</p>
            )}
          </div>

          {/* Assessment type */}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              {t("assessmentBuilder.typeLabel", undefined, "نوع الاختبار")}{" "}
              <span className="text-red-400">*</span>
            </label>
            <Select
              value={selectedType}
              disabled={submitting || isLockedByAttempts}
              onValueChange={(v) => setValue("type", v as AssessmentType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ASSESSMENT_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {t(opt.key, undefined, opt.fallback)}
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
            {t("assessmentBuilder.titleLabel", undefined, "عنوان الاختبار")}{" "}
            <span className="text-red-400">*</span>
          </label>
          <Input
            id="assessment-title"
            type="text"
            placeholder={t(
              "assessmentBuilder.titlePlaceholder",
              undefined,
              "أدخل عنوان الاختبار…",
            )}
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
            {t("assessmentBuilder.descriptionLabel", undefined, "الوصف (اختياري)")}
          </label>
          <textarea
            id="assessment-description"
            rows={3}
            placeholder={t(
              "assessmentBuilder.descriptionPlaceholder",
              undefined,
              "أدخل وصفًا مختصرًا للاختبار…",
            )}
            disabled={submitting}
            {...register("description")}
            className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
          {errors.description && (
            <p className="text-xs text-red-400">{errors.description.message}</p>
          )}
        </div>

        {/* ── Passing score, Time limit ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="passing-score"
              className="text-sm font-medium text-[var(--color-text)]"
            >
              {t("assessmentBuilder.passingScoreLabel", undefined, "درجة النجاح (%)")}{" "}
              <span className="text-red-400">*</span>
            </label>
            <Input
              id="passing-score"
              type="number"
              min={0}
              max={100}
              step={1}
              disabled={submitting || isLockedByAttempts}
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
              {t(
                "assessmentBuilder.timeLimitLabel",
                undefined,
                "مدة الاختبار بالدقائق (اختياري)",
              )}
            </label>
            <Input
              id="time-limit"
              type="number"
              min={1}
              max={1440}
              step={1}
              placeholder={t(
                "assessmentBuilder.noTimeLimitPlaceholder",
                undefined,
                "بدون حد زمني",
              )}
              disabled={submitting}
              {...register("timeLimitMinutes")}
            />
            {errors.timeLimitMinutes && (
              <p className="text-xs text-red-400">
                {errors.timeLimitMinutes.message}
              </p>
            )}
          </div>
        </div>

        {/* ── Retake policy ── */}
        <div className="flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-[var(--color-text)]">
            <Checkbox
              checked={watch("allowRetake")}
              disabled={submitting || isLockedByAttempts}
              onCheckedChange={(checked) => {
                const next = !!checked;
                setValue("allowRetake", next);
                if (!next) {
                  setValue("retakeWaitHours", "");
                }
              }}
            />
            {t("assessmentBuilder.allowRetakeLabel", undefined, "السماح بإعادة الاختبار")}
          </label>

          {watch("allowRetake") && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="max-attempts"
                  className="text-sm font-medium text-[var(--color-text)]"
                >
                  {t(
                    "assessmentBuilder.maxAttemptsLabel",
                    undefined,
                    "عدد المحاولات (اختياري)",
                  )}
                </label>
                <Input
                  id="max-attempts"
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  placeholder={t(
                    "assessmentBuilder.unlimitedPlaceholder",
                    undefined,
                    "غير محدود",
                  )}
                  disabled={submitting || isLockedByAttempts}
                  {...register("maxAttempts")}
                />
                {errors.maxAttempts && (
                  <p className="text-xs text-red-400">
                    {errors.maxAttempts.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="retake-wait-hours"
                  className="text-sm font-medium text-[var(--color-text)]"
                >
                  {t(
                    "assessmentBuilder.retakeWaitHoursLabel",
                    undefined,
                    "مدة الانتظار بين المحاولات (بالساعات)",
                  )}
                </label>
                <Input
                  id="retake-wait-hours"
                  type="number"
                  min={0}
                  max={8760}
                  step={1}
                  placeholder={t(
                    "assessmentBuilder.noWaitPlaceholder",
                    undefined,
                    "بلا انتظار",
                  )}
                  disabled={submitting || isLockedByAttempts}
                  {...register("retakeWaitHours")}
                />
                {errors.retakeWaitHours && (
                  <p className="text-xs text-red-400">
                    {errors.retakeWaitHours.message}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Selection mode & Shuffle options ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-[var(--color-text)]">
              {t("assessmentBuilder.selectionModeLabel", undefined, "وضع الاختيار")}
            </label>
            <Select
              value={selectedMode}
              disabled={submitting || isLockedByAttempts}
              onValueChange={(v) =>
                setValue("selectionMode", v as AssessmentSelectionMode)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SELECTION_MODE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {t(opt.key, undefined, opt.fallback)}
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
                disabled={submitting || isLockedByAttempts}
                onCheckedChange={(checked) =>
                  setValue("shuffleQuestions", !!checked)
                }
              />
              {t("assessmentBuilder.shuffleQuestionsLabel", undefined, "خلط الأسئلة")}
            </label>
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-[var(--color-text)]">
              <Checkbox
                checked={watch("shuffleOptions")}
                disabled={submitting || isLockedByAttempts}
                onCheckedChange={(checked) =>
                  setValue("shuffleOptions", !!checked)
                }
              />
              {t("assessmentBuilder.shuffleOptionsLabel", undefined, "خلط الخيارات")}
            </label>
          </div>
        </div>

        {/* ── Fixed questions picker (fixed/hybrid) ── */}
        {hasSelectedCourse &&
          (selectedMode === "fixed" || selectedMode === "hybrid") && (
            <FixedQuestionsPicker
              courseId={Number(selectedCourseId) || 0}
              value={fixedQuestions}
              onChange={(next) => {
                setFixedQuestions(next);
                setFixedQuestionsError(undefined);
              }}
              disabled={submitting || isLockedByAttempts}
              error={fixedQuestionsError}
            />
          )}

        {/* ── Random rules editor (random/hybrid) ── */}
        {hasSelectedCourse &&
          (selectedMode === "random" || selectedMode === "hybrid") && (
            <RandomRulesEditor
              courseId={Number(selectedCourseId) || 0}
              concepts={selectedCourseConcepts}
              value={randomRules}
              onChange={(next) => {
                setRandomRules(next);
                setRandomRulesError(undefined);
              }}
              disabled={submitting || isLockedByAttempts}
              error={randomRulesError}
            />
          )}

        {/* ── Actions ── */}
        <div className="flex justify-end gap-3 border-t border-[var(--color-border)] pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(returnPath)}
            disabled={submitting}
          >
            {t("assessmentBuilder.cancelBtn", undefined, "إلغاء")}
          </Button>
          <Button
            type="submit"
            disabled={
              submitting ||
              coursesLoading ||
              coursesError ||
              !selectedCourseId ||
              (isEditMode && (assessmentLoading || !assessmentLoaded))
            }
          >
            {submitting
              ? t("assessmentBuilder.savingBtn", undefined, "جارٍ الحفظ…")
              : isEditMode
                ? t("assessmentBuilder.saveChangesBtn", undefined, "حفظ التعديلات")
                : t("assessmentBuilder.saveAssessmentBtn", undefined, "حفظ الاختبار")}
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
              ? t("assessmentBuilder.toastSuccessTitle", undefined, "نجاح")
              : t("assessmentBuilder.toastErrorTitle", undefined, "خطأ")}
          </ToastTitle>
          <ToastDescription>{toastMsg}</ToastDescription>
        </div>
        <ToastClose />
      </Toast>
      <ToastViewport />
    </ToastProvider>
  );
}
