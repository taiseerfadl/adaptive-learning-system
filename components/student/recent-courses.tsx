"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Layers } from "lucide-react";
import { Progress, Skeleton, Button, Badge } from "@/components/ui";
import type { StudentRecentCourseItem } from "@/services/student-service";

interface RecentCoursesProps extends React.HTMLAttributes<HTMLDivElement> {
  courses?: StudentRecentCourseItem[];
  loading?: boolean;
}

export function RecentCourses({
  courses,
  loading = false,
  className,
  ...props
}: RecentCoursesProps) {
  if (loading) {
    return (
      <div className="space-y-3" {...props}>
        {[1, 2].map((i) => (
          <div key={i} className="rounded-lg border border-[var(--color-border)] p-4">
            <Skeleton className="mb-2 h-5 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
    );
  }

  if (!courses || courses.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--color-border)] p-6 text-center" {...props}>
        <BookOpen className="mx-auto mb-2 h-8 w-8 text-[var(--color-text-secondary)] opacity-50" />
        <p className="text-sm font-medium text-[var(--color-text)]">
          لم تسجل في أي دورة تدريبية حتى الآن
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          تصفح دليل الدورات المتاحة وقدم طلب انضمامك للبدء فوراً.
        </p>
        <Button asChild size="sm" className="mt-3">
          <Link href="/student/courses">تصفح دليل الدورات</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3" {...props}>
      {courses.map((course) => (
        <div
          key={course.id}
          className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-4 transition-all hover:border-[var(--color-border-strong)] sm:flex-row sm:items-center"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-bold text-[var(--color-text)] sm:text-base">
                {course.title}
              </h3>
              {course.code && (
                <Badge variant="outline" className="text-xs">
                  {course.code}
                </Badge>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-secondary)]">
              <span>المدرب: {course.instructorName}</span>
              <span className="flex items-center gap-1">
                <Layers className="h-3 w-3" />
                المستوى الحالي: {course.currentLevelNumber}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <Progress value={course.completionRate} className="h-2 flex-1" />
              <span className="text-xs font-semibold text-[var(--color-text)]">
                {course.completionRate}%
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center">
            <Button asChild size="sm" variant="default" className="w-full gap-1 sm:w-auto">
              <Link href={`/student/courses/${course.id}`}>
                <span>متابعة التعلم</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
