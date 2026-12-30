"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Clock, Sparkles } from "lucide-react";
import { Progress, Skeleton, Badge } from "@/components/ui";
import type { StudentSkillItem } from "@/services/student-service";

interface SkillTreeProps extends React.HTMLAttributes<HTMLDivElement> {
  skills?: StudentSkillItem[];
  loading?: boolean;
}

export function SkillTree({
  skills,
  loading = false,
  className,
  ...props
}: SkillTreeProps) {
  if (loading) {
    return (
      <div className="space-y-3" {...props}>
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (!skills || skills.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--color-border)] p-6 text-center" {...props}>
        <Sparkles className="mx-auto mb-2 h-8 w-8 text-[var(--color-text-secondary)] opacity-50" />
        <p className="text-sm font-medium text-[var(--color-text)]">
          لم يتم قياس المهارات بعد
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          تبدأ خوارزمية BKT في تتبع إتقانك لكل مفهوم برمجي تلقائياً عند حل التمارين والاختبارات.
        </p>
      </div>
    );
  }

  const masteredCount = skills.filter((s) => s.status === "mastered").length;
  const inProgressCount = skills.filter((s) => s.status === "in_progress").length;
  const needsReviewCount = skills.filter((s) => s.status === "needs_review").length;

  return (
    <div className="space-y-4" {...props}>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-bg)] p-3 text-xs">
        <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" />
          <span>متقنة: {masteredCount}</span>
        </div>
        <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
          <Clock className="h-4 w-4" />
          <span>قيد التقدم: {inProgressCount}</span>
        </div>
        <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
          <AlertCircle className="h-4 w-4" />
          <span>بحاجة لمراجعة: {needsReviewCount}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {skills.map((skill) => {
          const isMastered = skill.status === "mastered";
          const isNeedsReview = skill.status === "needs_review";

          return (
            <div
              key={skill.id}
              className="flex flex-col justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3 transition-all hover:border-[var(--color-border-strong)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block truncate text-xs font-bold text-[var(--color-text)] sm:text-sm">
                    {skill.name}
                  </span>
                  <span className="text-[10px] text-[var(--color-text-secondary)]">
                    {skill.code}
                  </span>
                </div>
                <Badge
                  variant={isMastered ? "default" : isNeedsReview ? "destructive" : "secondary"}
                  className="shrink-0 text-[10px]"
                >
                  {skill.statusArabic}
                </Badge>
              </div>

              <div className="mt-2">
                <div className="mb-1 flex justify-between text-[11px] text-[var(--color-text-secondary)]">
                  <span>نسبة الإتقان (BKT)</span>
                  <span className="font-semibold text-[var(--color-text)]">
                    {skill.masteryPercentage}%
                  </span>
                </div>
                <Progress
                  value={skill.masteryPercentage}
                  className={`h-1.5 ${
                    isMastered
                      ? "[&>div]:bg-emerald-500"
                      : isNeedsReview
                        ? "[&>div]:bg-amber-500"
                        : "[&>div]:bg-blue-500"
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
