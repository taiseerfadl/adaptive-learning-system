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
  Progress,
} from "@/components/ui";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Sparkles,
  Brain,
  FileText,
  Video,
  ClipboardCheck,
  ArrowLeft,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

interface CourseLearningWorkspaceProps {
  courseId: number;
}

export function CourseLearningWorkspace({
  courseId,
}: CourseLearningWorkspaceProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [completing, setCompleting] = useState(false);
  const [adaptiveResult, setAdaptiveResult] = useState<any>(null);
  const [remedialAnswers, setRemedialAnswers] = useState<Record<number, string>>({});
  const [remedialFeedback, setRemedialFeedback] = useState<any>(null);
  const [submittingRemedial, setSubmittingRemedial] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const lessonStartRef = useRef<number>(Date.now());

  const loadCurriculum = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/student/courses/${courseId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "تعذر تحميل منهج الدورة");
      }
      setData(json.data);

      const lastId = json.data?.courseProgress?.lastLessonId;
      const allLessons = (json.data?.levels || []).flatMap(
        (lvl: any) => lvl.lessons || [],
      );
      if (!selectedLessonId && allLessons.length > 0) {
        const foundLast = allLessons.find((l: any) => l.id === lastId);
        setSelectedLessonId(foundLast ? foundLast.id : allLessons[0].id);
      }
    } catch (err: any) {
      setError(err?.message || "حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCurriculum();
  }, [courseId]);

  useEffect(() => {
    lessonStartRef.current = Date.now();
    setAdaptiveResult(null);
    setRemedialAnswers({});
    setRemedialFeedback(null);
  }, [selectedLessonId]);

  const allLessons: any[] = (data?.levels || []).flatMap(
    (lvl: any) => lvl.lessons || [],
  );
  const currentLesson =
    allLessons.find((l) => l.id === selectedLessonId) ?? allLessons[0] ?? null;

  const handleEnroll = async () => {
    try {
      setEnrolling(true);
      const res = await fetch("/api/student/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "تعذر التسجيل في الدورة");
      }
      await loadCurriculum();
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setEnrolling(false);
    }
  };

  const handleCompleteLesson = async (forceRegenerate = false) => {
    if (!currentLesson) return;
    try {
      setCompleting(true);
      setError(null);
      const elapsedSeconds = Math.max(
        5,
        Math.round((Date.now() - lessonStartRef.current) / 1000),
      );
      const res = await fetch(`/api/student/courses/${courseId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: currentLesson.id,
          timeSpentSeconds: elapsedSeconds,
          forceRegenerate,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "تعذر إكمال الدرس");
      }
      setAdaptiveResult(json.data);
      await loadCurriculum();
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setCompleting(false);
    }
  };

  const handleSubmitRemedial = async (eventId: number) => {
    try {
      setSubmittingRemedial(true);
      const answers = Object.entries(remedialAnswers).map(([idx, val]) => ({
        questionIndex: Number(idx),
        selectedAnswer: val,
      }));
      const res = await fetch("/api/adaptive/weak-areas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, answers }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "تعذر إرسال التقييم العلاجي");
      }
      setRemedialFeedback(json.data);
      await loadCurriculum();
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setSubmittingRemedial(false);
    }
  };

  if (loading && !data) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-[var(--color-text-secondary)]">
          جاري تحميل محتوى الدورة والمسار التكيفي...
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

  if (!data) return null;

  const progressPct = Math.round(
    data.courseProgress?.overallProgressPercentage ?? 0,
  );
  const displayedAdaptive =
    adaptiveResult ||
    (currentLesson?.latestAdaptiveEvent
      ? {
          eventId: currentLesson.latestAdaptiveEvent.id,
          ruleDecision: {
            action: currentLesson.latestAdaptiveEvent.ruleAction,
            reason: currentLesson.latestAdaptiveEvent.ruleReason,
          },
          geminiStatus: currentLesson.latestAdaptiveEvent.geminiStatus,
          adaptiveContent: currentLesson.latestAdaptiveEvent.adaptiveContent,
        }
      : null);

  return (
    <div className="space-y-6 font-sans">
      <Card>
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{data.course.title}</CardTitle>
              <Badge variant="outline">
                {data.course.priceType === "free"
                  ? "مجانية"
                  : `${data.course.price} ر.س`}
              </Badge>
              {data.cluster && (
                <Badge variant="secondary">{data.cluster.clusterLabel}</Badge>
              )}
            </div>
            <CardDescription className="mt-1">
              {data.course.description} — المدرب: {data.course.instructorName}
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            {!data.enrollment ? (
              <Button onClick={handleEnroll} disabled={enrolling}>
                {enrolling ? "جاري التسجيل..." : "التسجيل في الدورة"}
              </Button>
            ) : (
              <div className="min-w-[180px]">
                <div className="mb-1 flex justify-between text-xs">
                  <span>تقدمك في الدورة</span>
                  <span>{progressPct}%</span>
                </div>
                <Progress value={progressPct} />
              </div>
            )}
          </div>
        </CardHeader>
      </Card>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Curriculum Sidebar */}
        <div className="space-y-4 lg:col-span-4">
          {data.placementAssessments?.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">اختبار تحديد المستوى</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {data.placementAssessments.map((pa: any) => (
                  <Link
                    key={pa.id}
                    href={`/student/assessments/${pa.id}`}
                    className="flex items-center justify-between rounded-md border p-2 text-sm hover:bg-[var(--color-bg-secondary)]"
                  >
                    <span>{pa.title}</span>
                    <Badge>ابدأ</Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">الوحدات والدروس</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.levels.map((lvl: any) => (
                <div key={lvl.id} className="space-y-2">
                  <div className="text-sm font-semibold">
                    الوحدة {lvl.levelNumber}: {lvl.title}
                  </div>
                  <div className="space-y-1">
                    {lvl.lessons.map((lesson: any) => {
                      const isDone = lesson.progress?.status === "COMPLETED";
                      const isMastered = lesson.progress?.isMastered;
                      const isSelected = currentLesson?.id === lesson.id;
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => setSelectedLessonId(lesson.id)}
                          className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-right text-sm transition ${
                            isSelected
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 font-medium"
                              : "hover:bg-[var(--color-bg-secondary)]"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Circle className="h-4 w-4 text-gray-400" />
                            )}
                            <span>{lesson.title}</span>
                          </span>
                          {isDone && (
                            <Badge variant={isMastered ? "default" : "secondary"}>
                              {isMastered ? "متقن" : "مكتمل"}
                            </Badge>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Lesson Viewer & Continuous Adaptive Gemini Panel */}
        <div className="space-y-6 lg:col-span-8">
          {currentLesson ? (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="h-5 w-5" />
                      {currentLesson.title}
                    </CardTitle>
                    <span className="text-xs text-[var(--color-text-secondary)]">
                      المدة التقديرية: {currentLesson.durationMinutes || 15} دقيقة
                    </span>
                  </div>
                  {currentLesson.objectives && (
                    <CardDescription>
                      <strong>أهداف الدرس:</strong> {currentLesson.objectives}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-5">
                  {currentLesson.youtubeUrl && (
                    <div className="rounded-lg border bg-black/5 p-3 text-sm">
                      <div className="mb-2 flex items-center gap-2 font-medium">
                        <Video className="h-4 w-4" />
                        فيديو الدرس
                      </div>
                      <a
                        href={currentLesson.youtubeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 underline"
                      >
                        {currentLesson.youtubeUrl}
                      </a>
                    </div>
                  )}

                  {currentLesson.content && (
                    <div className="prose max-w-none whitespace-pre-wrap rounded-lg border p-4 text-sm leading-7">
                      {currentLesson.content}
                    </div>
                  )}

                  {currentLesson.materials?.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">المواد التعليمية المرفقة</h4>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {currentLesson.materials.map((mat: any) => (
                          <div
                            key={mat.id}
                            className="flex items-start gap-2 rounded-md border p-3 text-sm"
                          >
                            <FileText className="mt-0.5 h-4 w-4 shrink-0" />
                            <div>
                              <div className="font-medium">{mat.title}</div>
                              <div className="text-xs text-[var(--color-text-secondary)]">
                                {mat.type}
                              </div>
                              {mat.url && (
                                <a
                                  href={mat.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs text-blue-600 underline"
                                >
                                  فتح المرفق
                                </a>
                              )}
                              {mat.content && (
                                <p className="mt-1 text-xs">{mat.content}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentLesson.concepts?.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                        <Brain className="h-4 w-4" />
                        المهارات المستهدفة (BKT)
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {currentLesson.concepts.map((c: any) => (
                          <Badge key={c.id} variant="outline">
                            {c.name}: {Math.round((c.masteryProbability ?? 0.15) * 100)}%
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentLesson.assessments?.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                        <ClipboardCheck className="h-4 w-4" />
                        أنشطة واختبارات الدرس
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {currentLesson.assessments.map((a: any) => (
                          <Link
                            key={a.id}
                            href={`/student/assessments/${a.id}`}
                          >
                            <Button variant="outline" size="sm">
                              {a.title} ({a._count?.questions ?? 0} أسئلة)
                            </Button>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                    <Button
                      onClick={() => handleCompleteLesson(false)}
                      disabled={completing || !data.enrollment}
                    >
                      {completing
                        ? "جاري تحليل الأداء وتوليد التوجيه..."
                        : "إكمال الدرس وتشغيل التكيف الذكي"}
                    </Button>

                    {adaptiveResult?.nextLessonId && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          setSelectedLessonId(adaptiveResult.nextLessonId)
                        }
                      >
                        الانتقال للدرس التالي
                        <ArrowLeft className="mr-2 h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Adaptive Feedback & Gemini Generated Content */}
              {displayedAdaptive && (
                <Card className="border-[var(--color-primary)]/40">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Sparkles className="h-5 w-5 text-amber-500" />
                        التحليل والمحتوى التكيفي (Gemini + BKT + Rules)
                      </CardTitle>
                      <Badge>{displayedAdaptive.ruleDecision?.action}</Badge>
                    </div>
                    <CardDescription>
                      {displayedAdaptive.ruleDecision?.reason}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    {displayedAdaptive.geminiStatus === "FAILED" && (
                      <div className="flex items-center justify-between rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-800">
                        <span className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4" />
                          تم حفظ تقدمك بنجاح، لكن تعذر الاتصال بـ Gemini حالياً.
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCompleteLesson(true)}
                          disabled={completing}
                        >
                          <RefreshCw className="ml-1 h-3.5 w-3.5" />
                          إعادة المحاولة
                        </Button>
                      </div>
                    )}

                    {displayedAdaptive.geminiStatus === "SKIPPED_MASTERED" && (
                      <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-emerald-800">
                        ممتاز! أظهرت إتقاناً عالياً لمفاهيم هذا الدرس. يمكنك الانتقال للدرس التالي مباشرة أو طلب نشاط إثرائي.
                      </div>
                    )}

                    {displayedAdaptive.adaptiveContent && (
                      <div className="space-y-4">
                        <div className="rounded-md bg-[var(--color-bg-secondary)] p-3">
                          <strong>ملخص حالتك:</strong>{" "}
                          {displayedAdaptive.adaptiveContent.summary}
                        </div>

                        {displayedAdaptive.adaptiveContent.simplifiedExplanation && (
                          <div>
                            <h5 className="mb-1 font-semibold">شرح مبسط مخصص لك:</h5>
                            <p className="whitespace-pre-wrap leading-6">
                              {displayedAdaptive.adaptiveContent.simplifiedExplanation}
                            </p>
                          </div>
                        )}

                        {displayedAdaptive.adaptiveContent.alternativeExplanation && (
                          <div>
                            <h5 className="mb-1 font-semibold">شرح بديل بطريقة أخرى:</h5>
                            <p className="whitespace-pre-wrap leading-6">
                              {displayedAdaptive.adaptiveContent.alternativeExplanation}
                            </p>
                          </div>
                        )}

                        {displayedAdaptive.adaptiveContent.practicalExamples?.length > 0 && (
                          <div>
                            <h5 className="mb-1 font-semibold">أمثلة تطبيقية:</h5>
                            <ul className="list-disc space-y-1 pr-5">
                              {displayedAdaptive.adaptiveContent.practicalExamples.map(
                                (ex: string, i: number) => (
                                  <li key={i}>{ex}</li>
                                ),
                              )}
                            </ul>
                          </div>
                        )}

                        {displayedAdaptive.adaptiveContent.remedialActivities?.length > 0 && (
                          <div>
                            <h5 className="mb-1 font-semibold">أنشطة علاجية مقترحة:</h5>
                            <ul className="list-disc space-y-1 pr-5">
                              {displayedAdaptive.adaptiveContent.remedialActivities.map(
                                (act: string, i: number) => (
                                  <li key={i}>{act}</li>
                                ),
                              )}
                            </ul>
                          </div>
                        )}

                        {displayedAdaptive.adaptiveContent.enrichmentContent && (
                          <div className="rounded-md border border-indigo-200 bg-indigo-50/50 p-3">
                            <h5 className="mb-1 font-semibold">نشاط إثرائي متقدم:</h5>
                            <p>{displayedAdaptive.adaptiveContent.enrichmentContent}</p>
                          </div>
                        )}

                        {displayedAdaptive.adaptiveContent.quickCheckQuestions?.length >
                          0 && (
                          <div className="space-y-3 rounded-lg border p-4">
                            <h5 className="font-semibold">
                              تحقق سريع من الفهم (إعادة التقييم التكيفي)
                            </h5>
                            {displayedAdaptive.adaptiveContent.quickCheckQuestions.map(
                              (q: any, qIdx: number) => (
                                <div key={qIdx} className="space-y-2 border-b pb-3 last:border-b-0">
                                  <div className="font-medium">
                                    {qIdx + 1}. {q.questionText}
                                  </div>
                                  <div className="space-y-1">
                                    {(q.options || []).map((opt: string, oIdx: number) => (
                                      <label
                                        key={oIdx}
                                        className="flex cursor-pointer items-center gap-2 text-sm"
                                      >
                                        <input
                                          type="radio"
                                          name={`remedial-q-${qIdx}`}
                                          value={opt}
                                          checked={remedialAnswers[qIdx] === opt}
                                          onChange={() =>
                                            setRemedialAnswers((prev) => ({
                                              ...prev,
                                              [qIdx]: opt,
                                            }))
                                          }
                                        />
                                        <span>{opt}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              ),
                            )}
                            <Button
                              size="sm"
                              onClick={() =>
                                handleSubmitRemedial(displayedAdaptive.eventId)
                              }
                              disabled={submittingRemedial}
                            >
                              {submittingRemedial
                                ? "جاري التقييم..."
                                : "إرسال إجابات التحقق وتحديث الإتقان"}
                            </Button>

                            {remedialFeedback && (
                              <div className="mt-2 rounded-md border bg-[var(--color-bg-secondary)] p-3">
                                <div className="font-semibold">
                                  نتيجة إعادة التقييم: {remedialFeedback.remedialScore}% (
                                  {remedialFeedback.passedRemedial
                                    ? "تم التحسن وإتقان الدرس"
                                    : "يُنصح بمراجعة إضافية"}
                                  )
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {displayedAdaptive.adaptiveContent.nextStepRecommendation && (
                          <div className="text-xs text-[var(--color-text-secondary)]">
                            <strong>التوصية التالية:</strong>{" "}
                            {displayedAdaptive.adaptiveContent.nextStepRecommendation}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="p-8 text-center text-sm text-[var(--color-text-secondary)]">
                لا توجد دروس مضافة في هذه الدورة حتى الآن.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
