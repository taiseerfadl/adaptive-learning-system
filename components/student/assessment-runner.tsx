"use client";

import * as React from "react";
import { useEffect, useState, useRef } from "react";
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
import { CheckCircle2, XCircle, Clock, ArrowRight } from "lucide-react";

interface AssessmentRunnerProps {
  assessmentId: number;
}

export function AssessmentRunner({ assessmentId }: AssessmentRunnerProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<
    Record<number, { selectedOptionId?: number; textAnswer?: string }>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/student/assessments/${assessmentId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.message || "تعذر تحميل الاختبار");
        }
        setData(json.data);
        startTimeRef.current = Date.now();
      } catch (err: any) {
        setError(err?.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [assessmentId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.assessment) return;
    try {
      setSubmitting(true);
      setError(null);
      const timeSpentSeconds = Math.max(
        1,
        Math.round((Date.now() - startTimeRef.current) / 1000),
      );
      const payload = {
        timeSpentSeconds,
        answers: data.assessment.questions.map((q: any) => ({
          questionId: q.id,
          selectedOptionId: answers[q.id]?.selectedOptionId ?? null,
          textAnswer: answers[q.id]?.textAnswer ?? null,
        })),
      };

      const res = await fetch(`/api/student/assessments/${assessmentId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "تعذر تسليم الاختبار");
      }
      setResult(json.data);
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm">
          جاري تحميل الاختبار...
        </CardContent>
      </Card>
    );
  }

  if (error && !data) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-red-600">
          {error}
        </CardContent>
      </Card>
    );
  }

  if (!data?.assessment) return null;
  const { assessment, attemptsUsed, remainingAttempts } = data;

  return (
    <div className="space-y-6 font-sans">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{assessment.title}</CardTitle>
              <CardDescription className="mt-1">
                {assessment.course?.title} — {assessment.description || "اختبار تقييمي"}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                <Clock className="ml-1 h-3.5 w-3.5" />
                {assessment.timeLimitMinutes} دقيقة
              </Badge>
              <Badge variant={remainingAttempts > 0 ? "default" : "destructive"}>
                المحاولات المتبقية: {remainingAttempts} / {assessment.maxAttempts}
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
              {result.passed ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <XCircle className="h-6 w-6 text-amber-600" />
              )}
              النتيجة: {result.scorePercentage}% ({result.earnedPoints} /{" "}
              {result.totalPoints} نقطة)
            </CardTitle>
            <CardDescription>
              {result.passed
                ? "تم اجتياز الاختبار بنجاح وتحديث مستوى إتقان المهارات (BKT)."
                : "لم تصل لدرجة الاجتياز المطلوبة. تم تحديث مستويات المهارات لتوجيه الدعم التكيفي."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {result.bktUpdates?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold">تحديثات إتقان المهارات (BKT):</h4>
                <div className="flex flex-wrap gap-2">
                  {result.bktUpdates.map((b: any, i: number) => (
                    <Badge key={i} variant="outline">
                      مهارة #{b.conceptId}: {Math.round(b.prior * 100)}% ←{" "}
                      {Math.round(b.newMastery * 100)}%
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {result.placementDecision && (
              <div className="rounded-md border bg-[var(--color-bg-secondary)] p-3 text-sm">
                تم تحديد مستواك المناسب للبدء: المستوى{" "}
                {result.placementDecision.recommendedLevelNumber}
              </div>
            )}

            {result.levelDecision && (
              <div className="rounded-md border bg-[var(--color-bg-secondary)] p-3 text-sm">
                {result.levelDecision.summaryArabic}
              </div>
            )}

            <Link href={`/student/courses/${assessment.courseId}/learn`}>
              <Button>
                <ArrowRight className="ml-2 h-4 w-4" />
                العودة إلى مسار الدورة
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {assessment.questions.map((q: any, idx: number) => (
            <Card key={q.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    {idx + 1}. {q.questionText}
                  </CardTitle>
                  <Badge variant="outline">{q.points} نقطة</Badge>
                </div>
                {q.concept && (
                  <CardDescription>المهارة: {q.concept.name}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-2">
                {q.codeSnippet && (
                  <pre className="overflow-x-auto rounded-md bg-slate-900 p-3 text-xs text-slate-100">
                    {q.codeSnippet}
                  </pre>
                )}

                {q.questionType === "SHORT_ANSWER" ? (
                  <input
                    type="text"
                    className="w-full rounded-md border px-3 py-2 text-sm"
                    placeholder="اكتب إجابتك القصيرة هنا..."
                    value={answers[q.id]?.textAnswer || ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.id]: { textAnswer: e.target.value },
                      }))
                    }
                  />
                ) : (
                  <div className="space-y-2">
                    {q.options.map((opt: any) => (
                      <label
                        key={opt.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm hover:bg-[var(--color-bg-secondary)]"
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={answers[q.id]?.selectedOptionId === opt.id}
                          onChange={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: { selectedOptionId: opt.id },
                            }))
                          }
                        />
                        <span>{opt.optionText}</span>
                      </label>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          <Button
            type="submit"
            disabled={submitting || remainingAttempts <= 0 || attemptsUsed >= assessment.maxAttempts}
          >
            {submitting ? "جاري التصحيح وتحديث BKT..." : "تسليم الاختبار"}
          </Button>
        </form>
      )}
    </div>
  );
}
