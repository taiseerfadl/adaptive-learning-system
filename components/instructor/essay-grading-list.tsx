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

const STATUS_LABELS: Record<
  string,
  { label: string; variant: "default" | "outline" | "destructive" }
> = {
  PENDING_AI: { label: "بانتظار التصحيح", variant: "outline" },
  NEEDS_REVIEW: { label: "يحتاج مراجعة المدرب", variant: "destructive" },
  AI_FAILED: { label: "يحتاج تصحيح يدوي", variant: "destructive" },
  AI_GRADED: { label: "مصحح آليًا — قابل للمراجعة", variant: "default" },
};

export function EssayGradingList({ initialItems }: EssayGradingListProps) {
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
  const [submittingId, setSubmittingId] = useState<number | null>(null);
  const [aiGradingId, setAiGradingId] = useState<number | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGradeWithAI = async (item: PendingEssayItem) => {
    try {
      setAiGradingId(item.id);
      setErrorMsg(null);
      setSuccessMsg(null);

      const res = await fetch(
        `/api/instructor/essay-gradings/${item.id}/grade-ai`,
        { method: "POST" },
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "تعذر التصحيح بالذكاء الاصطناعي");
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
        setErrorMsg(
          "تعذر التصحيح الآلي لهذه الإجابة، يمكنك المحاولة مجددًا أو التصحيح يدويًا.",
        );
      } else {
        setSuccessMsg("تم التصحيح بالذكاء الاصطناعي بنجاح.");
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "تعذر التصحيح بالذكاء الاصطناعي",
      );
    } finally {
      setAiGradingId(null);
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
      setErrorMsg(`الدرجة يجب أن تكون بين 0 و${item.maxScore}`);
      return;
    }

    try {
      setSubmittingId(item.id);
      setErrorMsg(null);
      setSuccessMsg(null);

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
        throw new Error(json.message || "تعذر حفظ التقييم");
      }

      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setSuccessMsg(
        `تم اعتماد درجة إجابة الطالب (${item.studentName}) بنجاح.`,
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "تعذر حفظ التقييم",
      );
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-12 text-center space-y-2">
            <ClipboardCheck className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <h3 className="text-base font-semibold">
              لا توجد إجابات مقالية بانتظار المراجعة
            </h3>
            <p className="text-sm text-muted-foreground">
              ستظهر هنا الإجابات المقالية المقدمة من الطلاب لتصحيحها ومراجعتها.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const statusMeta = STATUS_LABELS[item.status] ?? {
              label: item.status,
              variant: "outline" as const,
            };
            const draft = drafts[item.id] ?? { score: "", feedback: "" };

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
                        الدرجة القصوى: {item.maxScore}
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
                      السؤال:
                    </p>
                    <p className="whitespace-pre-wrap">{item.questionPrompt}</p>
                  </div>

                  <div className="space-y-1.5 rounded-md border p-3 text-sm">
                    <p className="text-xs font-semibold text-muted-foreground">
                      إجابة الطالب:
                    </p>
                    <p className="whitespace-pre-wrap">
                      {item.answerText || "لم يكتب الطالب نصًا."}
                    </p>
                  </div>

                  {(item.aiScore !== null || item.aiFeedback) && (
                    <div className="space-y-1.5 rounded-md border border-blue-200 bg-blue-50/60 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                          <Sparkles className="h-3.5 w-3.5" />
                          تقييم الذكاء الاصطناعي
                        </span>
                        <div className="flex items-center gap-2 text-xs text-blue-800">
                          {item.aiScore !== null && (
                            <span>
                              الدرجة المقترحة: {item.aiScore} / {item.maxScore}
                            </span>
                          )}
                          {item.aiConfidence !== null && (
                            <span>
                              (الثقة: {Math.round(item.aiConfidence * 100)}%)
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
                          الدرجة (من {item.maxScore})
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
                          ملاحظات المدرب للطالب (اختياري)
                        </label>
                        <textarea
                          rows={2}
                          className="w-full rounded-md border px-3 py-2 text-sm"
                          placeholder="أضف تعليقًا أو توجيهًا للطالب..."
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
                          disabled={aiGradingId === item.id || submittingId === item.id}
                          onClick={() => handleGradeWithAI(item)}
                        >
                          <Sparkles className="ml-2 h-4 w-4" />
                          {aiGradingId === item.id
                            ? "جاري التصحيح الآلي..."
                            : "تصحيح بالذكاء الاصطناعي"}
                        </Button>
                      )}
                      <Button
                        type="submit"
                        disabled={submittingId === item.id || aiGradingId === item.id}
                      >
                        {submittingId === item.id
                          ? "جاري الحفظ..."
                          : "اعتماد الدرجة والملاحظات"}
                      </Button>
                    </div>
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
