"use client";

import * as React from "react";
import Link from "next/link";
import { FileQuestion, Clock, CheckCircle, ArrowLeft } from "lucide-react";
import { Skeleton, Badge, Button } from "@/components/ui";
import type { StudentAssessmentItem } from "@/services/student-service";

interface UpcomingAssessmentsProps extends React.HTMLAttributes<HTMLDivElement> {
  assessments?: StudentAssessmentItem[];
  loading?: boolean;
}

export function UpcomingAssessments({
  assessments,
  loading = false,
  className,
  ...props
}: UpcomingAssessmentsProps) {
  if (loading) {
    return (
      <div className="space-y-3" {...props}>
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (!assessments || assessments.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--color-border)] p-6 text-center" {...props}>
        <FileQuestion className="mx-auto mb-2 h-8 w-8 text-[var(--color-text-secondary)] opacity-50" />
        <p className="text-sm font-medium text-[var(--color-text)]">
          لا توجد تقييمات قادمة حالياً
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          ستظهر الاختبارات التكيفية واختبارات نهاية المستويات هنا عند التقدم في الدروس.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3" {...props}>
      {assessments.map((item) => {
        const isCompleted = item.status === "completed";
        const isRetake = item.status === "needs_retake";

        return (
          <div
            key={item.id}
            className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3 transition-all hover:border-[var(--color-border-strong)] sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="truncate text-xs font-bold text-[var(--color-text)] sm:text-sm">
                  {item.title}
                </h4>
                <Badge variant="outline" className="text-[10px]">
                  {item.typeArabic}
                </Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[var(--color-text-secondary)]">
                <span>{item.courseTitle}</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {item.durationMinutes} دقيقة
                </span>
                {typeof item.score === "number" && (
                  <span className="font-semibold text-[var(--color-text)]">
                    النتيجة: {item.score}%
                  </span>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center">
              {isCompleted ? (
                <div className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle className="h-4 w-4" />
                  <span>مجتاز</span>
                </div>
              ) : (
                <Button asChild size="sm" variant={isRetake ? "outline" : "default"} className="gap-1">
                  <Link href={`/student/assessments/${item.id}`}>
                    <span>{isRetake ? "إعادة التقييم" : "بدء الاختبار"}</span>
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
