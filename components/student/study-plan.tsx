"use client";

import * as React from "react";
import Link from "next/link";
import { Calendar, CheckCircle2, Circle, ArrowLeft } from "lucide-react";
import { Skeleton, Badge } from "@/components/ui";
import type { StudentStudyPlanTask } from "@/services/student-service";

interface StudyPlanProps extends React.HTMLAttributes<HTMLDivElement> {
  tasks?: StudentStudyPlanTask[];
  loading?: boolean;
}

export function StudyPlan({
  tasks,
  loading = false,
  className,
  ...props
}: StudyPlanProps) {
  if (loading) {
    return (
      <div className="space-y-3" {...props}>
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (!tasks || tasks.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--color-border)] p-6 text-center" {...props}>
        <Calendar className="mx-auto mb-2 h-8 w-8 text-[var(--color-text-secondary)] opacity-50" />
        <p className="text-sm font-medium text-[var(--color-text)]">
          خطة الدراسة فارغة حالياً
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          تظهر هنا المهام والدروس المقترحة تلقائياً لتنظيم جدول تعلمك الأسبوعي.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5" {...props}>
      {tasks.map((task) => (
        <Link
          key={task.id}
          href={task.actionHref}
          className="group flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-3 transition-all hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg)]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {task.isCompleted ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-[var(--color-text-secondary)] group-hover:text-blue-500" />
            )}
            <div className="min-w-0">
              <span
                className={`block truncate text-xs font-medium sm:text-sm ${
                  task.isCompleted
                    ? "line-through text-[var(--color-text-secondary)]"
                    : "text-[var(--color-text)]"
                }`}
              >
                {task.title}
              </span>
              <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[var(--color-text-secondary)]">
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                  {task.categoryArabic}
                </Badge>
                <span>{task.dueText}</span>
              </div>
            </div>
          </div>
          <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[var(--color-text-secondary)] opacity-0 transition-opacity group-hover:opacity-100" />
        </Link>
      ))}
    </div>
  );
}
