"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, Layers, Plus, Route } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";
import type { InstructorCourseSummary } from "@/stores/instructor-store";

export default function InstructorContentPage() {
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [courses, setCourses] = React.useState<InstructorCourseSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await instructorFetch("/api/instructor/courses");
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(
            data.message ||
              (isEn ? "Unable to load courses." : "تعذر تحميل الدورات."),
          );
        }
        if (!cancelled) {
          setCourses(data.data?.courses ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isEn
                ? "Unable to load courses."
                : "تعذر تحميل الدورات.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [isEn]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Content & Lessons" : "المحتوى والدروس"}
        description={
          isEn
            ? "Select any course to organize its modules, lessons, videos, and attachments."
            : "اختر الدورة التعليمية لإدارة وحداتها وبناء الدروس والمرفقات والفيديوهات."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Content & Lessons" : "المحتوى والدروس" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <InstructorBackButton fallbackHref="/instructor" />
            <Button asChild size="sm" className="gap-2">
              <Link href="/instructor/my-courses/create">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Create Course" : "إنشاء دورة جديدة"}</span>
              </Link>
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-44 w-full rounded-xl" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          icon={Route}
          title={isEn ? "No courses available yet" : "لا توجد دورات متاحة بعد"}
          description={
            isEn
              ? "Create your first course to start building modules and lessons."
              : "أنشئ دورتك الأولى للبدء في بناء الوحدات وإضافة الدروس."
          }
          actionLabel={isEn ? "Create Course" : "إنشاء دورة جديدة"}
          onAction={() => {
            window.location.href = "/instructor/my-courses/create";
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {courses.map((course) => (
            <Card key={course.id} className="flex flex-col justify-between">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{course.title}</CardTitle>
                  <Badge variant="secondary">{course.category}</Badge>
                </div>
                <p className="line-clamp-2 text-sm text-[var(--color-text-secondary)]">
                  {course.description}
                </p>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-4 text-sm text-[var(--color-text-secondary)]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Layers className="h-4 w-4 text-[var(--color-primary)]" />
                  {isEn
                    ? `${course.modulesCount} modules`
                    : `${course.modulesCount} وحدات`}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <BookOpen className="h-4 w-4 text-[var(--color-primary)]" />
                  {isEn
                    ? `${course.lessonsCount} lessons`
                    : `${course.lessonsCount} دروس`}
                </span>
              </CardContent>
              <CardFooter className="border-t border-[var(--color-border)] pt-4">
                <Button asChild className="w-full gap-2">
                  <Link href={`/instructor/my-courses/${course.id}/modules`}>
                    <Layers className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isEn
                        ? "Manage Modules & Lessons"
                        : "إدارة الوحدات والدروس"}
                    </span>
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
