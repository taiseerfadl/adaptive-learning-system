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

const TYPE_ARABIC: Record<string, string> = {
  placement_test: "اختبار تحديد المستوى",
  short_quiz: "اختبار قصير",
  exam: "اختبار نهائي",
  adaptive_test: "اختبار تكيفي",
};

function getStatusMeta(item: StudentAssessmentSummary): {
  label: string;
  variant: "default" | "outline" | "destructive";
  actionLabel: string;
} {
  if (item.lastAttempt?.status === "submitted") {
    return {
      label: "بانتظار التصحيح",
      variant: "outline",
      actionLabel: "عرض الحالة",
    };
  }

  switch (item.state) {
    case "completed":
      return {
        label: "مكتمل",
        variant: "default",
        actionLabel: "عرض النتيجة",
      };
    case "in_progress":
      return {
        label: "قيد التنفيذ",
        variant: "outline",
        actionLabel: "استكمال الاختبار",
      };
    case "wait":
      return {
        label: "بانتظار الإعادة",
        variant: "outline",
        actionLabel: "عرض التفاصيل",
      };
    case "no_attempts_left":
      return {
        label: "استنفدت المحاولات",
        variant: "destructive",
        actionLabel: "عرض النتيجة",
      };
    case "available":
    default:
      return {
        label: "متاح",
        variant: "default",
        actionLabel: "بدء الاختبار",
      };
  }
}

export function StudentAssessmentsList() {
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
          throw new Error(json.message || "تعذر تحميل قائمة التقييمات");
        }
        if (active) {
          setAssessments(Array.isArray(json.data) ? json.data : []);
        }
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "تعذر تحميل قائمة التقييمات",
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
  }, []);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          جاري تحميل التقييمات...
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
          <h3 className="text-base font-semibold">لا توجد تقييمات متاحة حاليًا</h3>
          <p className="text-sm text-muted-foreground">
            ستظهر هنا الاختبارات والتقييمات الخاصة بالدورات المسجّل فيها.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {assessments.map((item) => {
        const statusMeta = getStatusMeta(item);
        const typeLabel = item.type
          ? TYPE_ARABIC[item.type] ?? item.type
          : "تقييم أكاديمي";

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
                    المدة
                  </span>
                  <span className="font-medium">
                    {item.timeLimitMinutes
                      ? `${item.timeLimitMinutes} دقيقة`
                      : "بدون حد زمني"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <RotateCcw className="h-3.5 w-3.5" />
                    المحاولات
                  </span>
                  <span className="font-medium">
                    {item.maxAttempts !== null
                      ? `${item.attemptCount} / ${item.maxAttempts}`
                      : `${item.attemptCount} محاولة`}
                  </span>
                </div>
                {item.lastAttempt?.scorePercent !== null &&
                  item.lastAttempt?.scorePercent !== undefined && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">آخر نتيجة</span>
                      <span className="font-semibold">
                        {Math.round(item.lastAttempt.scorePercent)}%
                      </span>
                    </div>
                  )}
              </div>

              <Link href={`/student/assessments/${item.id}`} className="block">
                <Button className="w-full">
                  <span>{statusMeta.actionLabel}</span>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
