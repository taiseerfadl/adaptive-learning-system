"use client";

import * as React from "react";
import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Badge,
  Input,
} from "@/components/ui";
import { CheckCircle2, ClipboardCheck, Sparkles, User } from "lucide-react";
import { Breadcrumbs, PageHeader } from "@/components/layout";
import { useLanguage } from "@/context/language-context";

export interface PendingEssayItem {
  id: number;
  status: string;
  maxScore: number;
  aiScore: number | null;
  aiConfidence: number | null;
  aiFeedback: string | null;
  createdAt: string;
  studentName: string;
  studentEmail: string | null;
  courseTitle: string;
  assessmentTitle: string;
  questionPrompt: string;
  answerText: string;
}

interface EssayGradingListProps {
  initialItems: PendingEssayItem[];
}

type TranslateFn = (
  key: string,
  vars?: Record<string, string | number>,
  fallback?: string,
) => string;

function getStatusMeta(
  status: string,
  t: TranslateFn,
): { label: string; variant: "default" | "outline" | "destructive" } {
  switch (status) {
    case "PENDING_AI":
      return {
        label: t("essayGrading.statusPendingAi", undefined, "بانتظار التصحيح"),
        variant: "outline",
      };
    case "NEEDS_REVIEW":
      return {
        label: t("essayGrading.statusNeedsReview", undefined, "يحتاج مراجعة المدرب"),
        variant: "destructive",
      };
    case "AI_FAILED":
      return {
        label: t("essayGrading.statusAiFailed", undefined, "يحتاج تصحيح يدوي"),
        variant: "destructive",
      };
    case "AI_GRADED":
      return {
        label: t(
          "essayGrading.statusAiGraded",
          undefined,
          "مصحح آليًا — قابل للمراجعة",
        ),
        variant: "default",
      };
    default:
      return { label: status, variant: "outline" };
  }
}

export function EssayGradingPageContent({
  isAuthenticated,
  initialItems = [],
}: {
  isAuthenticated: boolean;
  initialItems?: PendingEssayItem[];
}) {
  const { t } = useLanguage();

  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          {
            label: t("essayGrading.instructorBreadcrumb", undefined, "المدرب"),
            href: "/instructor",
          },
          {
            label: t(
              "essayGrading.gradingBreadcrumb",
              undefined,
              "تصحيح الأسئلة المقالية",
            ),
          },
        ]}
      />
      <PageHeader
        title={t("essayGrading.pageTitle", undefined, "تصحيح الإجابات المقالية")}
        description={
          isAuthenticated
            ? t(
                "essayGrading.pageDescription",
                undefined,
                "استعرض الإجابات المقالية المعلّقة، راجع تقييم الذكاء الاصطناعي، واعتمد الدرجة والملاحظات.",
              )
            : t(
                "essayGrading.pageDescriptionAuthRequired",
                undefined,
                "مراجعة وتقييم إجابات الطلاب المقالية واعتماد درجاتهم.",
              )
        }
      />
      {isAuthenticated ? (
        <EssayGradingList initialItems={initialItems} />
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            {t(
              "essayGrading.authRequiredMessage",
              undefined,
              "يرجى تسجيل الدخول بحساب مدرب للوصول إلى صفحة التصحيح.",
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

type ItemMessage = { type: "success" | "error"; text: string };

function addIdToSet(
  setter: React.Dispatch<React.SetStateAction<Set<number>>>,
  id: number,
) {
  setter((prev) => {
    const next = new Set(prev);
    next.add(id);
    return next;
  });
}

function removeIdFromSet(
  setter: React.Dispatch<React.SetStateAction<Set<number>>>,
  id: number,
) {
  setter((prev) => {
    if (!prev.has(id)) return prev;
    const next = new Set(prev);
    next.delete(id);
    return next;
  });
}

export function EssayGradingList({ initialItems }: EssayGradingListProps) {
  const { t } = useLanguage();
  const [items, setItems] = useState<PendingEssayItem[]>(initialItems);
  const [drafts, setDrafts] = useState<
    Record<number, { score: string; feedback: string }>
  >(() => {
    const initial: Record<number, { score: string; feedback: string }> = {};
    for (const item of initialItems) {
      initial[item.id] = {
        score: item.aiScore !== null ? String(item.aiScore) : "",
        feedback: item.aiFeedback ?? "",
      };
    }
    return initial;
  });
  const [submittingIds, setSubmittingIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [aiGradingIds, setAiGradingIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [itemMessages, setItemMessages] = useState<Record<number, ItemMessage>>(
    {},
  );
  const [topSuccessMsg, setTopSuccessMsg] = useState<string | null>(null);

  const clearItemMessage = (id: number) => {
    setItemMessages((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const setItemMessage = (id: number, message: ItemMessage) => {
    setItemMessages((prev) => ({ ...prev, [id]: message }));
  };

  const handleGradeWithAI = async (item: PendingEssayItem) => {
    try {
      addIdToSet(setAiGradingIds, item.id);
      clearItemMessage(item.id);

      const res = await fetch(
        `/api/instructor/essay-gradings/${item.id}/grade-ai`,
        { method: "POST" },
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json.message ||
            t("essayGrading.aiGradeError", undefined, "تعذر التصحيح بالذكاء الاصطناعي"),
        );
      }

      const data = json.data as {
        status: string;
        aiScore: number | null;
        confidence: number | null;
        feedback: string | null;
      };

      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id
            ? {
                ...x,
                status: data.status,
                aiScore: data.aiScore,
                aiConfidence: data.confidence,
                aiFeedback: data.feedback,
              }
            : x,
        ),
      );

      setDrafts((prev) => {
        const current = prev[item.id] ?? { score: "", feedback: "" };
        return {
          ...prev,
          [item.id]: {
            score:
              data.aiScore !== null ? String(data.aiScore) : current.score,
            feedback: data.feedback ?? current.feedback,
          },
        };
      });

      if (data.status === "AI_FAILED") {
        setItemMessage(item.id, {
          type: "error",
          text: t(
            "essayGrading.aiFailedNotice",
            undefined,
            "تعذر التصحيح الآلي لهذه الإجابة، يمكنك المحاولة مجددًا أو التصحيح يدويًا.",
          ),
        });
      } else {
        setItemMessage(item.id, {
          type: "success",
          text: t(
            "essayGrading.aiSuccessNotice",
            undefined,
            "تم التصحيح بالذكاء الاصطناعي بنجاح.",
          ),
        });
      }
    } catch (err: unknown) {
      setItemMessage(item.id, {
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : t("essayGrading.aiGradeError", undefined, "تعذر التصحيح بالذكاء الاصطناعي"),
      });
    } finally {
      removeIdFromSet(setAiGradingIds, item.id);
    }
  };

  const handleReviewSubmit = async (
    e: React.FormEvent,
    item: PendingEssayItem,
  ) => {
    e.preventDefault();
    const draft = drafts[item.id] ?? { score: "", feedback: "" };
    const numericScore = Number(draft.score);
    if (
      draft.score.trim() === "" ||
      Number.isNaN(numericScore) ||
      numericScore < 0 ||
      numericScore > item.maxScore
    ) {
      setItemMessage(item.id, {
        type: "error",
        text: t(
          "essayGrading.scoreRangeError",
          { max: item.maxScore },
          `الدرجة يجب أن تكون بين 0 و${item.maxScore}`,
        ),
      });
      return;
    }

    try {
      addIdToSet(setSubmittingIds, item.id);
      clearItemMessage(item.id);

      const res = await fetch(
        `/api/instructor/essay-gradings/${item.id}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            score: numericScore,
            feedback: draft.feedback.trim() || null,
          }),
        },
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(
          json.message ||
            t("essayGrading.saveReviewError", undefined, "تعذر حفظ التقييم"),
        );
      }

      setItems((prev) => prev.filter((x) => x.id !== item.id));
      clearItemMessage(item.id);
      setTopSuccessMsg(
        t(
          "essayGrading.approveSuccess",
          { name: item.studentName },
          `تم اعتماد درجة إجابة الطالب (${item.studentName}) بنجاح.`,
        ),
      );
    } catch (err: unknown) {
      setItemMessage(item.id, {
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : t("essayGrading.saveReviewError", undefined, "تعذر حفظ التقييم"),
      });
    } finally {
      removeIdFromSet(setSubmittingIds, item.id);
    }
  };

  return (
    <div className="space-y-4">
      {topSuccessMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{topSuccessMsg}</span>
        </div>
      )}

      {items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-12 text-center space-y-2">
            <ClipboardCheck className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <h3 className="text-base font-semibold">
              {t(
                "essayGrading.emptyTitle",
                undefined,
                "لا توجد إجابات مقالية بانتظار المراجعة",
              )}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t(
                "essayGrading.emptyDescription",
                undefined,
                "ستظهر هنا الإجابات المقالية المقدمة من الطلاب لتصحيحها ومراجعتها.",
              )}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const statusMeta = getStatusMeta(item.status, t);
            const draft = drafts[item.id] ?? { score: "", feedback: "" };
            const isAiGrading = aiGradingIds.has(item.id);
            const isSubmitting = submittingIds.has(item.id);
            const isBusy = isAiGrading || isSubmitting;
            const itemMessage = itemMessages[item.id];

            return (
              <Card key={item.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-base">
                        {item.assessmentTitle}
                      </CardTitle>
                      <CardDescription className="flex flex-wrap items-center gap-2">
                        <span>{item.courseTitle}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3.5 w-3.5" />
                          {item.studentName}
                          {item.studentEmail ? ` (${item.studentEmail})` : ""}
                        </span>
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {t(
                          "essayGrading.maxScoreBadge",
                          { max: item.maxScore },
                          `الدرجة القصوى: ${item.maxScore}`,
                        )}
                      </Badge>
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="space-y-1.5 rounded-md bg-[var(--color-bg-secondary)] p-3 text-sm">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {t("essayGrading.questionLabel", undefined, "السؤال:")}
                    </p>
                    <p className="whitespace-pre-wrap">{item.questionPrompt}</p>
                  </div>

                  <div className="space-y-1.5 rounded-md border p-3 text-sm">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {t("essayGrading.studentAnswerLabel", undefined, "إجابة الطالب:")}
                    </p>
                    <p className="whitespace-pre-wrap">
                      {item.answerText ||
                        t(
                          "essayGrading.noAnswerText",
                          undefined,
                          "لم يكتب الطالب نصًا.",
                        )}
                    </p>
                  </div>

                  {(item.aiScore !== null || item.aiFeedback) && (
                    <div className="space-y-1.5 rounded-md border border-blue-200 bg-blue-50/60 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                          <Sparkles className="h-3.5 w-3.5" />
                          {t(
                            "essayGrading.aiAssessmentTitle",
                            undefined,
                            "تقييم الذكاء الاصطناعي",
                          )}
                        </span>
                        <div className="flex items-center gap-2 text-xs text-blue-800">
                          {item.aiScore !== null && (
                            <span>
                              {t(
                                "essayGrading.suggestedScore",
                                { score: item.aiScore, max: item.maxScore },
                                `الدرجة المقترحة: ${item.aiScore} / ${item.maxScore}`,
                              )}
                            </span>
                          )}
                          {item.aiConfidence !== null && (
                            <span>
                              {t(
                                "essayGrading.confidence",
                                { percent: Math.round(item.aiConfidence * 100) },
                                `(الثقة: ${Math.round(item.aiConfidence * 100)}%)`,
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                      {item.aiFeedback && (
                        <p className="text-xs text-blue-900 whitespace-pre-wrap">
                          {item.aiFeedback}
                        </p>
                      )}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => handleReviewSubmit(e, item)}
                    className="space-y-3 border-t pt-3"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <div className="space-y-1">
                        <label className="text-xs font-medium">
                          {t(
                            "essayGrading.scoreInputLabel",
                            { max: item.maxScore },
                            `الدرجة (من ${item.maxScore})`,
                          )}
                        </label>
                        <Input
                          type="number"
                          min={0}
                          max={item.maxScore}
                          step="0.5"
                          required
                          value={draft.score}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [item.id]: {
                                ...draft,
                                score: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-3">
                        <label className="text-xs font-medium">
                          {t(
                            "essayGrading.feedbackLabel",
                            undefined,
                            "ملاحظات المدرب للطالب (اختياري)",
                          )}
                        </label>
                        <textarea
                          rows={2}
                          className="w-full rounded-md border px-3 py-2 text-sm"
                          placeholder={t(
                            "essayGrading.feedbackPlaceholder",
                            undefined,
                            "أضف تعليقًا أو توجيهًا للطالب...",
                          )}
                          value={draft.feedback}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [item.id]: {
                                ...draft,
                                feedback: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {(item.status === "PENDING_AI" ||
                        item.status === "AI_FAILED") && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleGradeWithAI(item)}
                        >
                          <Sparkles className="me-2 h-4 w-4" />
                          {isAiGrading
                            ? t(
                                "essayGrading.aiGradingBtnLoading",
                                undefined,
                                "جاري التصحيح الآلي...",
                              )
                            : t(
                                "essayGrading.aiGradingBtn",
                                undefined,
                                "تصحيح بالذكاء الاصطناعي",
                              )}
                        </Button>
                      )}
                      <Button
                        type="submit"
                        disabled={isBusy}
                      >
                        {isSubmitting
                          ? t("essayGrading.savingBtn", undefined, "جاري الحفظ...")
                          : t(
                              "essayGrading.approveBtn",
                              undefined,
                              "اعتماد الدرجة والملاحظات",
                            )}
                      </Button>
                    </div>

                    {itemMessage &&
                      (itemMessage.type === "success" ? (
                        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{itemMessage.text}</span>
                        </div>
                      ) : (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                          {itemMessage.text}
                        </div>
                      ))}
                  </form>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
