"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Lock, PlayCircle, MapPin } from "lucide-react";
import { Skeleton, Badge, Button } from "@/components/ui";
import type { StudentLearningPathLevel } from "@/services/student-service";

interface LearningPathProps extends React.HTMLAttributes<HTMLDivElement> {
  path?: {
    courseId: number;
    courseTitle: string;
    currentLevelNumber: number;
    levels: StudentLearningPathLevel[];
  } | null;
  loading?: boolean;
}

export function LearningPath({
  path,
  loading = false,
  className,
  ...props
}: LearningPathProps) {
  if (loading) {
    return (
      <div className="space-y-3" {...props}>
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (!path || path.levels.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--color-border)] p-6 text-center" {...props}>
        <MapPin className="mx-auto mb-2 h-8 w-8 text-[var(--color-text-secondary)] opacity-50" />
        <p className="text-sm font-medium text-[var(--color-text)]">
          لا يوجد مسار تعليمي نشط حالياً
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          بمجرد تسجيلك في دورة واجتياز اختبار تحديد المستوى، سيتم رسم مسارك التعليمي التكيفي هنا.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4" {...props}>
      <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2 text-xs text-[var(--color-text-secondary)]">
        <span>الدورة: {path.courseTitle}</span>
        <Badge variant="outline" className="text-xs">
          أنت في المستوى {path.currentLevelNumber}
        </Badge>
      </div>
      <div className="space-y-3">
        {path.levels.map((lvl) => {
          const isCompleted = lvl.status === "completed";
          const isCurrent = lvl.status === "current";
          const isLocked = lvl.status === "locked";

          return (
            <div
              key={lvl.levelId}
              className={`flex items-center justify-between rounded-lg border p-3 transition-all ${
                isCurrent
                  ? "border-blue-500/50 bg-blue-500/5 shadow-sm"
                  : isCompleted
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-[var(--color-border)] bg-[var(--color-bg-surface)] opacity-75"
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCompleted
                      ? "bg-emerald-500 text-white"
                      : isCurrent
                        ? "bg-blue-600 text-white ring-4 ring-blue-500/20"
                        : "bg-[var(--color-border)] text-[var(--color-text-secondary)]"
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : isLocked ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    lvl.levelNumber
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-[var(--color-text)]">
                      {lvl.title}
                    </h4>
                    {isCurrent && (
                      <Badge className="bg-blue-600 text-[10px] text-white">
                        الحالي
                      </Badge>
                    )}
                    {isCompleted && (
                      <Badge className="bg-emerald-600 text-[10px] text-white">
                        مكتمل
                      </Badge>
                    )}
                    {isLocked && (
                      <Badge variant="secondary" className="text-[10px]">
                        مقفل
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                    {lvl.lessonsCount > 0 ? `${lvl.lessonsCount} درسًا تعليميًا` : "محتوى المستوى"}
                    {lvl.description ? ` • ${lvl.description}` : ""}
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                {!isLocked ? (
                  <Button asChild size="sm" variant={isCurrent ? "default" : "outline"}>
                    <Link href={`/student/courses/${path.courseId}`}>
                      <PlayCircle className="h-4 w-4 gap-1" />
                      <span>{isCurrent ? "متابعة" : "عرض"}</span>
                    </Link>
                  </Button>
                ) : (
                  <span className="text-xs text-[var(--color-text-secondary)]">
                    مقفل
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
