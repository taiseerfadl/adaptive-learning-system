"use client";

import * as React from "react";
import { useEffect, useState } from "react";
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
  ClipboardCheck,
  Clock,
  BookOpen,
  RotateCcw,
  ArrowLeft,
} from "lucide-react";
import { Breadcrumbs, PageHeader } from "@/components/layout";
import { useLanguage } from "@/context/language-context";

interface StudentAttemptSummary {
  id: number;
  status: string;
  scorePercent: number | null;
  submittedAt: string | null;
}

interface StudentAssessmentSummary {
  id: number;
  title: string;
  courseId: number;
  courseTitle: string;
  type?: string;
  timeLimitMinutes: number | null;
  allowRetake: boolean;
  maxAttempts: number | null;
  passingScore: number;
  attemptCount: number;
  lastAttempt: StudentAttemptSummary | null;
  state: "available" | "in_progress" | "wait" | "no_attempts_left" | "completed";
  availableAt: string | null;
}

function getTypeLabel(
  type: string | undefined,
  t: (key: string, vars?: Record<string, string | number>, fallback?: string) => string,
): string {
  switch (type) {
    case "placement_test":
      return t("studentAssessments.typePlacement", undefined, "اختبار تحديد المستوى");
    case "short_quiz":
      return t("studentAssessments.typeShortQuiz", undefined, "اختبار قصير");
    case "exam":
      return t("studentAssessments.typeExam", undefined, "اختبار نهائي");
    case "adaptive_test":
      return t("studentAssessments.typeAdaptive", undefined, "اختبار تكيفي");
    default:
      return type || t("studentAssessments.typeDefault", undefined, "تقييم أكاديمي");
  }
}

function getStatusMeta(
  item: StudentAssessmentSummary,
  t: (key: string, vars?: Record<string, string | number>, fallback?: string) => string,
): {
  label: string;
  variant: "default" | "outline" | "destructive";
  actionLabel: string;
} {
  if (item.lastAttempt?.status === "submitted") {
    return {
      label: t("studentAssessments.statusPendingGrading", undefined, "بانتظار التصحيح"),
      variant: "outline",
      actionLabel: t("studentAssessments.actionViewStatus", undefined, "عرض الحالة"),
    };
  }

  switch (item.state) {
    case "completed":
      return {
        label: t("studentAssessments.statusCompleted", undefined, "مكتمل"),
        variant: "default",
        actionLabel: t("studentAssessments.actionViewResult", undefined, "عرض النتيجة"),
      };
    case "in_progress":
      return {
        label: t("studentAssessments.statusInProgress", undefined, "قيد التنفيذ"),
        variant: "outline",
        actionLabel: t("studentAssessments.actionResume", undefined, "استكمال الاختبار"),
      };
    case "wait":
      return {
        label: t("studentAssessments.statusWaitingRetake", undefined, "بانتظار الإعادة"),
        variant: "outline",
        actionLabel: t("studentAssessments.actionViewDetails", undefined, "عرض التفاصيل"),
      };
    case "no_attempts_left":
      return {
        label: t("studentAssessments.statusNoAttemptsLeft", undefined, "استنفدت المحاولات"),
        variant: "destructive",
        actionLabel: t("studentAssessments.actionViewResult", undefined, "عرض النتيجة"),
      };
    case "available":
    default:
      return {
        label: t("studentAssessments.statusAvailable", undefined, "متاح"),
        variant: "default",
        actionLabel: t("studentAssessments.actionStart", undefined, "بدء الاختبار"),
      };
  }
}

export function StudentAssessmentsPageContent() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: t("roles.student", undefined, "الطالب"), href: "/student" },
          { label: t("nav.myAssessments", undefined, "اختباراتي") },
        ]}
      />
      <PageHeader
        title={t("studentAssessments.listTitle", undefined, "اختباراتي")}
        description={t(
          "studentAssessments.listDescription",
          undefined,
          "استعرض الاختبارات المتاحة لدوراتك، تابع حالة محاولاتك، وابدأ أو استكمل اختباراتك.",
        )}
      />
      <StudentAssessmentsList />
    </div>
  );
}

export function StudentAssessmentsList() {
  const { t } = useLanguage();
  const [assessments, setAssessments] = useState<StudentAssessmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/student/assessments", {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(
            json.message ||
              t("studentAssessments.loadListError", undefined, "تعذر تحميل قائمة الاختبارات"),
          );
        }
        if (active) {
          setAssessments(Array.isArray(json.data) ? json.data : []);
        }
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : t("studentAssessments.loadListError", undefined, "تعذر تحميل قائمة الاختبارات"),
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
  }, [t]);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          {t("studentAssessments.loadingList", undefined, "جاري تحميل الاختبارات...")}
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-red-600">
          {error}
        </CardContent>
      </Card>
    );
  }

  if (assessments.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-12 text-center space-y-2">
          <ClipboardCheck className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <h3 className="text-base font-semibold">
            {t("studentAssessments.emptyTitle", undefined, "لا توجد اختبارات متاحة حاليًا")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {t(
              "studentAssessments.emptyDescription",
              undefined,
              "ستظهر هنا الاختبارات الخاصة بالدورات المسجّل فيها.",
            )}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {assessments.map((item) => {
        const statusMeta = getStatusMeta(item, t);
        const typeLabel = getTypeLabel(item.type, t);

        return (
          <Card key={item.id} className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <Badge variant="outline">{typeLabel}</Badge>
                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              </div>
              <CardTitle className="mt-2 text-base">{item.title}</CardTitle>
              <CardDescription className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>{item.courseTitle}</span>
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-2 rounded-md bg-[var(--color-bg-secondary)] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    {t("studentAssessments.durationLabel", undefined, "المدة")}
                  </span>
                  <span className="font-medium">
                    {item.timeLimitMinutes
                      ? t(
                          "studentAssessments.durationMinutes",
                          { minutes: item.timeLimitMinutes },
                          `${item.timeLimitMinutes} دقيقة`,
                        )
                      : t("studentAssessments.noTimeLimit", undefined, "بدون حد زمني")}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("studentAssessments.attemptsLabel", undefined, "المحاولات")}
                  </span>
                  <span className="font-medium">
                    {item.maxAttempts !== null
                      ? `${item.attemptCount} / ${item.maxAttempts}`
                      : t(
                          "studentAssessments.attemptCountText",
                          { count: item.attemptCount },
                          `${item.attemptCount} محاولة`,
                        )}
                  </span>
                </div>
                {item.lastAttempt?.scorePercent !== null &&
                  item.lastAttempt?.scorePercent !== undefined && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">
                        {t("studentAssessments.lastScoreLabel", undefined, "آخر نتيجة")}
                      </span>
                      <span className="font-semibold">
                        {Math.round(item.lastAttempt.scorePercent)}%
                      </span>
                    </div>
                  )}
              </div>

              <Link href={`/student/assessments/${item.id}`} className="block">
                <Button className="w-full">
                  <span>{statusMeta.actionLabel}</span>
                  <ArrowLeft className="ms-2 h-4 w-4 ltr:rotate-180" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
