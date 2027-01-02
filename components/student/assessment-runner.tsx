"use client";

import * as React from "react";
import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Badge,
} from "@/components/ui";
import {
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Hourglass,
  AlertTriangle,
  ShieldAlert,
} from "lucide-react";
import { Breadcrumbs, PageHeader } from "@/components/layout";
import { useLanguage } from "@/context/language-context";

interface AssessmentRunnerProps {
  assessmentId: number;
}

interface StudentAssessmentDetail {
  id: number;
  title: string;
  courseId: number;
  courseTitle: string;
  timeLimitMinutes: number | null;
  allowRetake: boolean;
  maxAttempts: number | null;
  passingScore: number;
  attemptCount: number;
  lastAttempt: {
    id: number;
    status: string;
    scorePercent: number | null;
    submittedAt: string | null;
  } | null;
  state: "available" | "in_progress" | "wait" | "no_attempts_left" | "completed";
  availableAt: string | null;
  questionCount: number;
}

interface QuestionOption {
  id: string;
  label: string;
}

interface AttemptQuestionView {
  attemptQuestionId: number;
  questionId: number;
  orderIndex: number;
  type:
    | "multiple_choice"
    | "true_false"
    | "fill_blank"
    | "matching"
    | "ordering"
    | "essay"
    | string;
  prompt: string;
  displayData: Record<string, unknown>;
  points: number;
}

interface StartAttemptResult {
  attemptId: number;
  attemptNumber: number;
  resumed: boolean;
  startedAt: string;
  expiresAt: string | null;
  timeLimitMinutes: number | null;
  maxScore: number;
  questions: AttemptQuestionView[];
}

interface SubmitQuestionOutcome {
  attemptQuestionId: number;
  questionId: number;
  gradingStatus: string;
  isCorrect: boolean | null;
  pointsEarned: number;
  maxPoints: number;
  feedback?: string | null;
}

interface ConceptOutcome {
  questionId: number;
  conceptId: number;
  isCorrect: boolean | null;
}

interface AttemptResultData {
  attemptId: number;
  status: string;
  score: number;
  maxScore: number;
  scorePercent: number;
  passed: boolean | null;
  hasPendingEssay: boolean;
  submittedAt: string;
  questions: SubmitQuestionOutcome[];
  conceptOutcomes?: ConceptOutcome[];
}

type AnswerDraft =
  | { selectedOptionId?: string }
  | { selected?: boolean }
  | { blanks?: Record<number, string> }
  | { pairs?: Record<string, string> }
  | { orderedIds?: string[] }
  | { text?: string };

function buildInitialDrafts(
  questions: AttemptQuestionView[],
): Record<number, AnswerDraft> {
  const initial: Record<number, AnswerDraft> = {};
  for (const q of questions) {
    if (q.type === "ordering" && Array.isArray(q.displayData?.items)) {
      const items = q.displayData.items as QuestionOption[];
      initial[q.attemptQuestionId] = {
        orderedIds: items.map((item) => item.id),
      };
    }
  }
  return initial;
}

function buildAnswerPayload(
  q: AttemptQuestionView,
  draft: AnswerDraft | undefined,
): unknown {
  if (!draft) return undefined;

  switch (q.type) {
    case "multiple_choice": {
      const selectedOptionId = (draft as { selectedOptionId?: string })
        .selectedOptionId;
      return selectedOptionId ? { selectedOptionId } : undefined;
    }
    case "true_false": {
      const selected = (draft as { selected?: boolean }).selected;
      return typeof selected === "boolean" ? { selected } : undefined;
    }
    case "fill_blank": {
      const blanksMap = (draft as { blanks?: Record<number, string> }).blanks;
      if (!blanksMap) return undefined;
      const blanks = Object.entries(blanksMap).map(([idx, value]) => ({
        index: Number(idx),
        value,
      }));
      return blanks.length > 0 ? { blanks } : undefined;
    }
    case "matching": {
      const pairs = (draft as { pairs?: Record<string, string> }).pairs;
      return pairs && Object.keys(pairs).length > 0 ? { pairs } : undefined;
    }
    case "ordering": {
      const orderedIds = (draft as { orderedIds?: string[] }).orderedIds;
      return orderedIds && orderedIds.length > 0 ? { orderedIds } : undefined;
    }
    case "essay": {
      const text = (draft as { text?: string }).text;
      return typeof text === "string" ? { text } : undefined;
    }
    default:
      return undefined;
  }
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function StudentAssessmentRunnerPageContent({
  assessmentId,
}: AssessmentRunnerProps) {
  const { t } = useLanguage();

  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: t("roles.student", undefined, "الطالب"), href: "/student" },
          {
            label: t("nav.myAssessments", undefined, "اختباراتي"),
            href: "/student/assessments",
          },
          { label: t("studentAssessments.runnerBreadcrumb", undefined, "تنفيذ الاختبار") },
        ]}
      />
      <PageHeader
        title={t("studentAssessments.runnerTitle", undefined, "الاختبار التقييمي")}
        description={t(
          "studentAssessments.runnerDescription",
          undefined,
          "أجب عن الأسئلة ليتم حساب نتيجتك وتحديث مستوى إتقان المهارات عبر خوارزمية BKT.",
        )}
      />
      <AssessmentRunner assessmentId={assessmentId} />
    </div>
  );
}

export function AssessmentRunner({ assessmentId }: AssessmentRunnerProps) {
  const { t, locale } = useLanguage();
  const [detail, setDetail] = useState<StudentAssessmentDetail | null>(null);
  const [attempt, setAttempt] = useState<StartAttemptResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [refreshingResult, setRefreshingResult] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<number, AnswerDraft>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AttemptResultData | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittingRef = useRef(false);
  const autoSubmittedAttemptIdRef = useRef<number | null>(null);
  const noticeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAttemptActive = Boolean(attempt && !result);

  const startOrResumeAttempt = useCallback(async () => {
    try {
      setStarting(true);
      setError(null);
      const res = await fetch(`/api/student/assessments/${assessmentId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json.message ||
            t("studentAssessments.startError", undefined, "تعذر بدء الاختبار"),
        );
      }
      const started = json.data as StartAttemptResult;
      setAttempt(started);
      setAnswers(buildInitialDrafts(started.questions));
      setResult(null);
      setTabSwitchCount(0);
      setClipboardNotice(null);
      autoSubmittedAttemptIdRef.current = null;
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : t("studentAssessments.startError", undefined, "تعذر بدء الاختبار"),
      );
    } finally {
      setStarting(false);
    }
  }, [assessmentId, t]);

  const fetchAttemptResult = useCallback(async (attemptId: number) => {
    try {
      setRefreshingResult(true);
      setError(null);
      const res = await fetch(`/api/student/attempts/${attemptId}/result`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json.message ||
            t("studentAssessments.loadResultError", undefined, "تعذر تحميل نتيجة المحاولة"),
        );
      }
      setResult(json.data as AttemptResultData);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : t("studentAssessments.loadResultError", undefined, "تعذر تحميل نتيجة المحاولة"),
      );
    } finally {
      setRefreshingResult(false);
    }
  }, [t]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`/api/student/assessments/${assessmentId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(
            json.message ||
              t("studentAssessments.loadAssessmentError", undefined, "تعذر تحميل الاختبار"),
          );
        }
        if (!active) return;
        const info = json.data as StudentAssessmentDetail;
        setDetail(info);

        if (info.state === "in_progress") {
          await startOrResumeAttempt();
        } else if (
          (info.state === "completed" || info.state === "no_attempts_left") &&
          info.lastAttempt &&
          info.lastAttempt.status !== "in_progress"
        ) {
          await fetchAttemptResult(info.lastAttempt.id);
        }
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : t("studentAssessments.loadAssessmentError", undefined, "تعذر تحميل الاختبار"),
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [assessmentId, startOrResumeAttempt, fetchAttemptResult, t]);

  const submitAttempt = useCallback(async () => {
    if (!attempt || submittingRef.current) return;
    try {
      submittingRef.current = true;
      setSubmitting(true);
      setError(null);
      const payload = {
        answers: attempt.questions.map((q) => ({
          attemptQuestionId: q.attemptQuestionId,
          answer: buildAnswerPayload(q, answersRef.current[q.attemptQuestionId]),
        })),
      };

      const res = await fetch(
        `/api/student/attempts/${attempt.attemptId}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json.message ||
            t("studentAssessments.submitError", undefined, "تعذر تسليم الاختبار"),
        );
      }
      setResult(json.data as AttemptResultData);
      setAttempt(null);
      setTabSwitchCount(0);
      setClipboardNotice(null);
      setRemainingSeconds(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : t("studentAssessments.submitError", undefined, "تعذر تسليم الاختبار"),
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [attempt, t]);

  const submitAttemptRef = useRef(submitAttempt);
  submitAttemptRef.current = submitAttempt;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitAttempt();
  };

  useEffect(() => {
    if (!isAttemptActive) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        setTabSwitchCount((prev) => prev + 1);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isAttemptActive]);

  useEffect(() => {
    if (!isAttemptActive || !attempt?.expiresAt) {
      setRemainingSeconds(null);
      return;
    }

    const expiresAtMs = new Date(attempt.expiresAt).getTime();
    if (Number.isNaN(expiresAtMs)) {
      setRemainingSeconds(null);
      return;
    }

    const attemptId = attempt.attemptId;

    const tick = () => {
      const secs = Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
      if (
        secs === 0 &&
        autoSubmittedAttemptIdRef.current !== attemptId &&
        !submittingRef.current
      ) {
        autoSubmittedAttemptIdRef.current = attemptId;
        void submitAttemptRef.current();
      }
    };

    tick();
    const intervalId = setInterval(tick, 1000);
    return () => clearInterval(intervalId);
  }, [isAttemptActive, attempt?.attemptId, attempt?.expiresAt]);

  useEffect(() => {
    return () => {
      if (noticeTimeoutRef.current) {
        clearTimeout(noticeTimeoutRef.current);
      }
    };
  }, []);

  const showClipboardNotice = useCallback(() => {
    setClipboardNotice(
      t(
        "studentAssessments.clipboardBlockedNotice",
        undefined,
        "غير مسموح بالنسخ أو القص أو اللصق أو السحب أو فتح قائمة السياق أثناء أداء الاختبار.",
      ),
    );
    if (noticeTimeoutRef.current) {
      clearTimeout(noticeTimeoutRef.current);
    }
    noticeTimeoutRef.current = setTimeout(() => {
      setClipboardNotice(null);
    }, 4000);
  }, [t]);

  const handleBlockedAction = useCallback(
    (e: React.SyntheticEvent) => {
      if (!isAttemptActive) return;
      e.preventDefault();
      showClipboardNotice();
    },
    [isAttemptActive, showClipboardNotice],
  );

  const moveOrderingItem = (
    attemptQuestionId: number,
    index: number,
    direction: -1 | 1,
    fallbackIds: string[],
  ) => {
    setAnswers((prev) => {
      const current =
        (prev[attemptQuestionId] as { orderedIds?: string[] } | undefined)
          ?.orderedIds ?? fallbackIds;
      const target = index + direction;
      if (target < 0 || target >= current.length) return prev;
      const next = [...current];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return { ...prev, [attemptQuestionId]: { orderedIds: next } };
    });
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm">
          {t("studentAssessments.loadingAssessment", undefined, "جاري تحميل الاختبار...")}
        </CardContent>
      </Card>
    );
  }

  if (error && !detail) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-red-600">
          {error}
        </CardContent>
      </Card>
    );
  }

  if (!detail) return null;

  const remainingAttempts =
    detail.maxAttempts !== null
      ? Math.max(0, detail.maxAttempts - detail.attemptCount)
      : null;

  return (
    <div className="space-y-6 font-sans">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{detail.title}</CardTitle>
              <CardDescription className="mt-1">
                {detail.courseTitle} —{" "}
                {t(
                  "studentAssessments.questionCountText",
                  { count: detail.questionCount },
                  `${detail.questionCount} سؤال`,
                )}{" "}
                (
                {t(
                  "studentAssessments.passingScoreText",
                  { percent: Math.round(detail.passingScore * 100) },
                  `درجة النجاح: ${Math.round(detail.passingScore * 100)}%`,
                )}
                )
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {detail.timeLimitMinutes && (
                <Badge variant="outline">
                  <Clock className="me-1 h-3.5 w-3.5" />
                  {t(
                    "studentAssessments.durationMinutes",
                    { minutes: detail.timeLimitMinutes },
                    `${detail.timeLimitMinutes} دقيقة`,
                  )}
                </Badge>
              )}
              <Badge
                variant={
                  remainingAttempts === null || remainingAttempts > 0
                    ? "default"
                    : "destructive"
                }
              >
                {remainingAttempts !== null
                  ? t(
                      "studentAssessments.remainingAttemptsText",
                      {
                        remaining: remainingAttempts,
                        max: detail.maxAttempts ?? 0,
                      },
                      `المحاولات المتبقية: ${remainingAttempts} / ${detail.maxAttempts}`,
                    )
                  : t(
                      "studentAssessments.usedAttemptsText",
                      { count: detail.attemptCount },
                      `المحاولات المستخدمة: ${detail.attemptCount}`,
                    )}
              </Badge>
            </div>
          </div>
        </CardHeader>
      </Card>

      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {result ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {result.hasPendingEssay ? (
                <Hourglass className="h-6 w-6 text-amber-600" />
              ) : result.passed ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <XCircle className="h-6 w-6 text-amber-600" />
              )}
              {result.hasPendingEssay
                ? t(
                    "studentAssessments.resultTitlePending",
                    {
                      percent: Math.round(result.scorePercent),
                      score: result.score,
                      maxScore: result.maxScore,
                    },
                    `بانتظار التصحيح — الدرجة المبدئية: ${Math.round(result.scorePercent)}% (${result.score} / ${result.maxScore} نقطة)`,
                  )
                : t(
                    "studentAssessments.resultTitleFinal",
                    {
                      percent: Math.round(result.scorePercent),
                      score: result.score,
                      maxScore: result.maxScore,
                    },
                    `النتيجة: ${Math.round(result.scorePercent)}% (${result.score} / ${result.maxScore} نقطة)`,
                  )}
            </CardTitle>
            <CardDescription>
              {result.hasPendingEssay
                ? t(
                    "studentAssessments.resultDescPending",
                    undefined,
                    "تم حفظ إجاباتك بنجاح. يحتوي الاختبار على أسئلة مقالية قيد التصحيح، وستظهر النتيجة النهائية فور مراجعتها.",
                  )
                : result.passed
                  ? t(
                      "studentAssessments.resultDescPassed",
                      undefined,
                      "تم اجتياز الاختبار بنجاح وتحديث مستوى إتقان المهارات (BKT).",
                    )
                  : t(
                      "studentAssessments.resultDescFailed",
                      undefined,
                      "لم تصل لدرجة الاجتياز المطلوبة. تم تحديث مستويات المهارات لتوجيه الدعم التكيفي.",
                    )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {result.hasPendingEssay && (
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="outline">
                  {t(
                    "studentAssessments.statusPendingBadge",
                    undefined,
                    "الحالة: بانتظار التصحيح",
                  )}
                </Badge>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={refreshingResult}
                  onClick={() => fetchAttemptResult(result.attemptId)}
                >
                  <RefreshCw className="me-2 h-3.5 w-3.5" />
                  {refreshingResult
                    ? t("studentAssessments.refreshingStatus", undefined, "جاري التحديث...")
                    : t("studentAssessments.refreshStatus", undefined, "تحديث حالة التصحيح")}
                </Button>
              </div>
            )}

            {result.questions?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold">
                  {t("studentAssessments.questionDetailsTitle", undefined, "تفاصيل الأسئلة:")}
                </h4>
                <div className="flex flex-wrap gap-2">
                  {result.questions.map((q, idx) => (
                    <Badge
                      key={q.attemptQuestionId}
                      variant={
                        q.isCorrect === null
                          ? "outline"
                          : q.isCorrect
                            ? "default"
                            : "destructive"
                      }
                    >
                      {t(
                        "studentAssessments.questionScoreBadge",
                        {
                          index: idx + 1,
                          earned: q.pointsEarned,
                          max: q.maxPoints,
                        },
                        `س${idx + 1}: ${q.pointsEarned} / ${q.maxPoints}`,
                      )}
                      {q.isCorrect === null
                        ? t(
                            "studentAssessments.gradingInProgressSuffix",
                            undefined,
                            " (قيد التصحيح)",
                          )
                        : ""}
                    </Badge>
                  ))}
                </div>
                {result.questions.some(
                  (q) => q.feedback && q.feedback.trim().length > 0,
                ) && (
                  <div className="space-y-2 pt-2">
                    {result.questions.map((q, idx) =>
                      q.feedback && q.feedback.trim().length > 0 ? (
                        <div
                          key={`feedback-${q.attemptQuestionId}`}
                          className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3 text-sm"
                        >
                          <p className="mb-1 text-xs font-semibold text-muted-foreground">
                            {t(
                              "studentAssessments.questionFeedbackLabel",
                              { index: idx + 1 },
                              `ملاحظات السؤال ${idx + 1}:`,
                            )}
                          </p>
                          <p className="whitespace-pre-wrap">{q.feedback}</p>
                        </div>
                      ) : null,
                    )}
                  </div>
                )}
              </div>
            )}

            {result.conceptOutcomes && result.conceptOutcomes.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold">
                  {t("studentAssessments.conceptOutcomesTitle", undefined, "نتائج المفاهيم:")}
                </h4>
                <div className="flex flex-wrap gap-2">
                  {result.conceptOutcomes.map((c, i) => (
                    <Badge key={i} variant="outline">
                      {t(
                        "studentAssessments.conceptLabel",
                        { id: c.conceptId },
                        `مفهوم #${c.conceptId}:`,
                      )}{" "}
                      {c.isCorrect === null
                        ? t("studentAssessments.conceptPending", undefined, "قيد التصحيح")
                        : c.isCorrect
                          ? t("studentAssessments.conceptMastered", undefined, "متقن")
                          : t("studentAssessments.conceptNeedsReview", undefined, "بحاجة لمراجعة")}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Link href={`/student/courses/${detail.courseId}/learn`}>
                <Button>
                  <ArrowRight className="me-2 h-4 w-4 ltr:rotate-180" />
                  {t("studentAssessments.backToCoursePath", undefined, "العودة إلى مسار الدورة")}
                </Button>
              </Link>
              {detail.state === "available" && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={starting}
                  onClick={startOrResumeAttempt}
                >
                  {starting
                    ? t("studentAssessments.preparing", undefined, "جاري التحضير...")
                    : t("studentAssessments.startNewAttempt", undefined, "بدء محاولة جديدة")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : attempt ? (
        <form
          onSubmit={handleSubmit}
          onPaste={handleBlockedAction}
          onDrop={handleBlockedAction}
          onCopy={handleBlockedAction}
          onCut={handleBlockedAction}
          onContextMenu={handleBlockedAction}
          className="space-y-4"
        >
          {remainingSeconds !== null && (
            <div
              className={`sticky top-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-sm shadow-sm ${
                remainingSeconds <= 60
                  ? "border-red-300 bg-red-50 text-red-800"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                <Clock className="h-4 w-4 shrink-0" />
                {t("studentAssessments.timeRemaining", undefined, "الوقت المتبقي للاختبار")}
              </span>
              <span dir="ltr" className="font-mono text-base font-bold">
                {formatCountdown(remainingSeconds)}
              </span>
            </div>
          )}

          {tabSwitchCount > 0 && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {t(
                  "studentAssessments.tabSwitchWarning",
                  { count: tabSwitchCount },
                  `تحذير: غادرت تبويب الاختبار (${tabSwitchCount} مرة). يُرجى البقاء في صفحة الاختبار حتى التسليم.`,
                )}
              </span>
            </div>
          )}

          {clipboardNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
              <span>{clipboardNotice}</span>
            </div>
          )}

          {attempt.questions.map((q, idx) => {
            const draft = answers[q.attemptQuestionId];
            return (
              <Card key={q.attemptQuestionId}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="select-none text-base">
                      {idx + 1}. {q.prompt}
                    </CardTitle>
                    <Badge variant="outline">
                      {t(
                        "studentAssessments.pointsBadge",
                        { points: q.points },
                        `${q.points} نقطة`,
                      )}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {q.type === "multiple_choice" &&
                    Array.isArray(q.displayData?.options) && (
                      <div className="space-y-2">
                        {(q.displayData.options as QuestionOption[]).map(
                          (opt) => {
                            const selected =
                              (draft as { selectedOptionId?: string } | undefined)
                                ?.selectedOptionId === opt.id;
                            return (
                              <label
                                key={opt.id}
                                className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm hover:bg-[var(--color-bg-secondary)]"
                              >
                                <input
                                  type="radio"
                                  name={`aq-${q.attemptQuestionId}`}
                                  checked={selected}
                                  onChange={() =>
                                    setAnswers((prev) => ({
                                      ...prev,
                                      [q.attemptQuestionId]: {
                                        selectedOptionId: opt.id,
                                      },
                                    }))
                                  }
                                />
                                <span>{opt.label}</span>
                              </label>
                            );
                          },
                        )}
                      </div>
                    )}

                  {q.type === "true_false" && (
                    <div className="space-y-2">
                      {[
                        {
                          value: true,
                          label: t("studentAssessments.trueLabel", undefined, "صح"),
                        },
                        {
                          value: false,
                          label: t("studentAssessments.falseLabel", undefined, "خطأ"),
                        },
                      ].map((choice) => {
                        const selected =
                          (draft as { selected?: boolean } | undefined)
                            ?.selected === choice.value;
                        return (
                          <label
                            key={String(choice.value)}
                            className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm hover:bg-[var(--color-bg-secondary)]"
                          >
                            <input
                              type="radio"
                              name={`aq-${q.attemptQuestionId}`}
                              checked={selected}
                              onChange={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [q.attemptQuestionId]: {
                                    selected: choice.value,
                                  },
                                }))
                              }
                            />
                            <span>{choice.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {q.type === "fill_blank" && (
                    <div className="space-y-3">
                      {typeof q.displayData?.template === "string" && (
                        <p className="rounded-md bg-[var(--color-bg-secondary)] p-3 text-sm">
                          {q.displayData.template}
                        </p>
                      )}
                      {Array.from(
                        {
                          length: Math.max(
                            1,
                            Number(q.displayData?.blanksCount ?? 1),
                          ),
                        },
                        (_, i) => i + 1,
                      ).map((blankIndex) => {
                        const blanksMap =
                          (draft as { blanks?: Record<number, string> } | undefined)
                            ?.blanks ?? {};
                        return (
                          <div key={blankIndex} className="space-y-1">
                            <label className="text-xs text-muted-foreground">
                              {t(
                                "studentAssessments.blankLabel",
                                { index: blankIndex },
                                `الفراغ #${blankIndex}`,
                              )}
                            </label>
                            <input
                              type="text"
                              className="w-full rounded-md border px-3 py-2 text-sm"
                              placeholder={t(
                                "studentAssessments.blankPlaceholder",
                                { index: blankIndex },
                                `أدخل إجابة الفراغ ${blankIndex}...`,
                              )}
                              value={blanksMap[blankIndex] ?? ""}
                              onChange={(e) =>
                                setAnswers((prev) => {
                                  const existing =
                                    (
                                      prev[q.attemptQuestionId] as
                                        | { blanks?: Record<number, string> }
                                        | undefined
                                    )?.blanks ?? {};
                                  return {
                                    ...prev,
                                    [q.attemptQuestionId]: {
                                      blanks: {
                                        ...existing,
                                        [blankIndex]: e.target.value,
                                      },
                                    },
                                  };
                                })
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {q.type === "matching" &&
                    Array.isArray(q.displayData?.leftItems) &&
                    Array.isArray(q.displayData?.rightItems) && (
                      <div className="space-y-2">
                        {(q.displayData.leftItems as QuestionOption[]).map(
                          (left) => {
                            const rightItems = q.displayData
                              .rightItems as QuestionOption[];
                            const pairs =
                              (
                                draft as
                                  | { pairs?: Record<string, string> }
                                  | undefined
                              )?.pairs ?? {};
                            return (
                              <div
                                key={left.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5 text-sm"
                              >
                                <span className="font-medium">{left.label}</span>
                                <select
                                  className="rounded-md border px-2.5 py-1.5 text-sm"
                                  value={pairs[left.id] ?? ""}
                                  onChange={(e) =>
                                    setAnswers((prev) => {
                                      const existing =
                                        (
                                          prev[q.attemptQuestionId] as
                                            | { pairs?: Record<string, string> }
                                            | undefined
                                        )?.pairs ?? {};
                                      return {
                                        ...prev,
                                        [q.attemptQuestionId]: {
                                          pairs: {
                                            ...existing,
                                            [left.id]: e.target.value,
                                          },
                                        },
                                      };
                                    })
                                  }
                                >
                                  <option value="">
                                    {t(
                                      "studentAssessments.selectMatchPlaceholder",
                                      undefined,
                                      "اختر المطابق...",
                                    )}
                                  </option>
                                  {rightItems.map((right) => (
                                    <option key={right.id} value={right.id}>
                                      {right.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          },
                        )}
                      </div>
                    )}

                  {q.type === "ordering" &&
                    Array.isArray(q.displayData?.items) && (
                      <div className="space-y-2">
                        {(() => {
                          const items = q.displayData.items as QuestionOption[];
                          const byId = new Map(items.map((it) => [it.id, it]));
                          const fallbackIds = items.map((it) => it.id);
                          const orderedIds =
                            (
                              draft as
                                | { orderedIds?: string[] }
                                | undefined
                            )?.orderedIds ?? fallbackIds;
                          return orderedIds.map((id, itemIdx) => {
                            const item = byId.get(id);
                            if (!item) return null;
                            return (
                              <div
                                key={id}
                                className="flex items-center justify-between gap-2 rounded-md border p-2.5 text-sm"
                              >
                                <span>
                                  {itemIdx + 1}. {item.label}
                                </span>
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={itemIdx === 0}
                                    onClick={() =>
                                      moveOrderingItem(
                                        q.attemptQuestionId,
                                        itemIdx,
                                        -1,
                                        fallbackIds,
                                      )
                                    }
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={itemIdx === orderedIds.length - 1}
                                    onClick={() =>
                                      moveOrderingItem(
                                        q.attemptQuestionId,
                                        itemIdx,
                                        1,
                                        fallbackIds,
                                      )
                                    }
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    )}

                  {q.type === "essay" && (
                    <div className="space-y-2">
                      {typeof q.displayData?.guidelines === "string" && (
                        <p className="rounded-md bg-[var(--color-bg-secondary)] p-2.5 text-xs text-muted-foreground">
                          {q.displayData.guidelines}
                        </p>
                      )}
                      <textarea
                        rows={5}
                        maxLength={
                          typeof q.displayData?.maxLength === "number"
                            ? q.displayData.maxLength
                            : undefined
                        }
                        className="w-full rounded-md border px-3 py-2 text-sm"
                        placeholder={t(
                          "studentAssessments.essayPlaceholder",
                          undefined,
                          "اكتب إجابتك المقالية هنا...",
                        )}
                        value={(draft as { text?: string } | undefined)?.text ?? ""}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.attemptQuestionId]: { text: e.target.value },
                          }))
                        }
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          <Button type="submit" disabled={submitting}>
            {submitting
              ? t("studentAssessments.submittingBtn", undefined, "جاري التصحيح وتحديث BKT...")
              : t("studentAssessments.submitBtn", undefined, "تسليم الاختبار")}
          </Button>
        </form>
      ) : (
        <Card>
          <CardContent className="space-y-4 p-6">
            {detail.state === "available" ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {t(
                    "studentAssessments.readyToStart",
                    undefined,
                    "الاختبار جاهز للبدء. اضغط على الزر لبدء محاولة جديدة.",
                  )}
                </p>
                <Button
                  type="button"
                  disabled={starting}
                  onClick={startOrResumeAttempt}
                >
                  {starting
                    ? t("studentAssessments.preparing", undefined, "جاري التحضير...")
                    : t("studentAssessments.actionStart", undefined, "بدء الاختبار")}
                </Button>
              </div>
            ) : detail.state === "wait" ? (
              <p className="text-sm text-amber-700">
                {t(
                  "studentAssessments.mustWaitRetake",
                  undefined,
                  "يجب الانتظار قبل إعادة المحاولة.",
                )}
                {detail.availableAt
                  ? ` ${t(
                      "studentAssessments.availableAtText",
                      {
                        date: new Date(detail.availableAt).toLocaleString(
                          locale === "en" ? "en-US" : "ar-EG",
                        ),
                      },
                      `متاح في: ${new Date(detail.availableAt).toLocaleString("ar-EG")}`,
                    )}`
                  : ""}
              </p>
            ) : detail.state === "no_attempts_left" ? (
              <p className="text-sm text-red-600">
                {t(
                  "studentAssessments.noAttemptsLeftMsg",
                  undefined,
                  "لقد استنفدت جميع المحاولات المتاحة لهذا الاختبار.",
                )}
              </p>
            ) : (
              <p className="text-sm text-emerald-700">
                {t(
                  "studentAssessments.completedMsg",
                  undefined,
                  "تم إتمام هذا الاختبار بنجاح.",
                )}
              </p>
            )}

            {detail.lastAttempt && detail.lastAttempt.status !== "in_progress" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={refreshingResult}
                onClick={() => fetchAttemptResult(detail.lastAttempt!.id)}
              >
                {refreshingResult
                  ? t("studentAssessments.loadingBtn", undefined, "جاري التحميل...")
                  : t(
                      "studentAssessments.viewLastAttemptResult",
                      undefined,
                      "عرض نتيجة آخر محاولة",
                    )}
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
