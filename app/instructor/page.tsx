"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileEdit,
  FolderKanban,
  Layers,
  PauseCircle,
  Plus,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Progress,
  Skeleton,
} from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";
import {
  formatCourseDate,
  type InstructorCourseStatus,
  type InstructorCourseSummary,
} from "@/stores/instructor-store";

const STATUS_META: Record<
  InstructorCourseStatus,
  { ar: string; en: string; variant: "success" | "secondary" | "destructive" }
> = {
  published: { ar: "منشورة", en: "Published", variant: "success" },
  draft: { ar: "مسودة", en: "Draft", variant: "secondary" },
  paused: { ar: "متوقفة", en: "Paused", variant: "destructive" },
};

export default function InstructorDashboardPage() {
  const { user } = useAuth();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const ForwardArrow = isRTL ? ArrowLeft : ArrowRight;

  const [courses, setCourses] = React.useState<InstructorCourseSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const res = await instructorFetch("/api/instructor/courses");
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(
            data.message ||
              (isEn
                ? "Unable to load instructor dashboard data."
                : "تعذر جلب بيانات لوحة التحكم."),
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
                ? "Unable to load instructor dashboard data."
                : "تعذر جلب بيانات لوحة التحكم.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [isEn]);

  const metrics = React.useMemo(() => {
    const totalCourses = courses.length;
    const publishedCourses = courses.filter(
      (c) => c.status === "published",
    ).length;
    const unpublishedCourses = courses.filter(
      (c) => c.status === "draft",
    ).length;
    const inactiveCourses = courses.filter(
      (c) => c.status === "paused",
    ).length;
    const totalStudents = courses.reduce(
      (sum, c) => sum + (c.studentsCount ?? 0),
      0,
    );
    const totalLessons = courses.reduce(
      (sum, c) => sum + (c.lessonsCount ?? 0),
      0,
    );
    const publishRate =
      totalCourses > 0
        ? Math.round((publishedCourses / totalCourses) * 100)
        : 0;

    return {
      totalCourses,
      publishedCourses,
      unpublishedCourses,
      inactiveCourses,
      totalStudents,
      totalLessons,
      publishRate,
    };
  }, [courses]);

  const instructorDisplayName =
    user?.name?.trim() || user?.username?.trim() || "";

  const kpiCards = [
    {
      label: isEn ? "Total Courses" : "إجمالي الدورات",
      value: metrics.totalCourses,
      icon: BookOpen,
      valueClass: "text-[var(--color-text)]",
      iconClass: "bg-blue-500/10 text-blue-400",
    },
    {
      label: isEn ? "Published Courses" : "الدورات المنشورة",
      value: metrics.publishedCourses,
      icon: CheckCircle2,
      valueClass: "text-emerald-400",
      iconClass: "bg-emerald-500/10 text-emerald-400",
    },
    {
      label: isEn ? "Unpublished Courses" : "الدورات غير المنشورة",
      value: metrics.unpublishedCourses,
      icon: FileEdit,
      valueClass: "text-amber-400",
      iconClass: "bg-amber-500/10 text-amber-400",
    },
    {
      label: isEn ? "Inactive Courses" : "الدورات غير النشطة",
      value: metrics.inactiveCourses,
      icon: PauseCircle,
      valueClass: "text-[var(--color-text-secondary)]",
      iconClass: "bg-slate-500/10 text-[var(--color-text-muted)]",
    },
    {
      label: isEn ? "Enrolled Students" : "الطلاب المسجلون",
      value: metrics.totalStudents,
      icon: Users,
      valueClass: "text-blue-400",
      iconClass: "bg-blue-500/10 text-blue-400",
    },
    {
      label: isEn ? "Total Lessons" : "عدد الدروس",
      value: metrics.totalLessons,
      icon: Layers,
      valueClass: "text-teal-400",
      iconClass: "bg-teal-500/10 text-teal-400",
    },
  ];

  const recentCourses = React.useMemo(() => courses.slice(0, 5), [courses]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Instructor Dashboard" : "لوحة التحكم الرئيسية"}
        description={
          instructorDisplayName
            ? isEn
              ? `Welcome, ${instructorDisplayName}. Summary of your teaching activity, courses, and student progress.`
              : `مرحبًا ${instructorDisplayName} — ملخص نشاطك التدريبي وإحصائيات الدورات والطلاب.`
            : isEn
              ? "Summary of your teaching activity, courses, and student progress."
              : "ملخص نشاطك التدريبي وإحصائيات الدورات والطلاب."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "المدرب", href: "/instructor" },
          { label: isEn ? "Dashboard" : "لوحة التحكم" },
        ]}
        actions={
          <Button asChild size="sm" className="gap-2">
            <Link href="/instructor/my-courses/create">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Create New Course" : "إنشاء دورة جديدة"}</span>
            </Link>
          </Button>
        }
      />

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Summary KPI Grid — 6 metrics matching Stitch layout */}
      <section
        aria-label={isEn ? "Dashboard metrics" : "مؤشرات لوحة التحكم"}
        className="grid grid-cols-2 gap-4 sm:grid-cols-3"
      >
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[var(--color-text-muted)]">
                    {item.label}
                  </span>
                  {loading ? (
                    <Skeleton className="h-8 w-12" />
                  ) : (
                    <span
                      className={`block text-2xl font-bold tabular-nums ${item.valueClass}`}
                    >
                      {item.value}
                    </span>
                  )}
                </div>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.iconClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
            </Card>
          );
        })}
      </section>

      {/* Empty State vs Live Course & Activity Panels */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={isEn ? "No courses yet" : "ليس لديك دورات حتى الآن"}
          description={
            isEn
              ? "Start by creating your first course, then add levels, units, and lessons to track progress here."
              : "ابدأ بإنشاء دورتك التعليمية الأولى، ثم أضف المستويات والوحدات والدروس لتظهر إحصائيات التقدم والأنشطة هنا."
          }
          actionLabel={
            isEn ? "Create Your First Course" : "إنشاء دورتك الأولى"
          }
          onAction={() => {
            window.location.href = "/instructor/my-courses/create";
          }}
        />
      ) : (
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* أحدث الدورات */}
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="text-base">
                {isEn ? "Recent Courses" : "أحدث الدورات"}
              </CardTitle>
              <Button asChild variant="ghost" size="sm" className="gap-1 text-xs">
                <Link href="/instructor/my-courses">
                  <span>{isEn ? "View all" : "عرض الكل"}</span>
                  <ForwardArrow className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {recentCourses.map((course) => {
                  const statusMeta = STATUS_META[course.status];
                  return (
                    <li
                      key={course.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <Link
                          href={`/instructor/my-courses/${course.id}`}
                          className="block truncate font-medium text-[var(--color-text)] transition-colors hover:text-blue-400"
                        >
                          {course.title}
                        </Link>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {course.studentsCount}{" "}
                          {isEn ? "students" : "طالب"} •{" "}
                          {formatCourseDate(course.updatedAt, locale)}
                        </p>
                      </div>
                      <Badge variant={statusMeta.variant}>
                        {isEn ? statusMeta.en : statusMeta.ar}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          {/* حالة النشر والوصول السريع */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {isEn ? "Courses Readiness & Quick Links" : "جاهزية الدورات والوصول السريع"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[var(--color-text-muted)]">
                    {isEn ? "Published courses ratio" : "نسبة الدورات المنشورة"}
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--color-text)]">
                    {metrics.publishRate}%
                  </span>
                </div>
                <Progress value={metrics.publishRate} />
              </div>

              <div className="grid grid-cols-1 gap-2 border-t border-[var(--color-border)] pt-4 sm:grid-cols-2">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="justify-between"
                >
                  <Link href="/instructor/my-courses">
                    <span>{isEn ? "Manage Courses" : "إدارة الدورات"}</span>
                    <ForwardArrow className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="justify-between"
                >
                  <Link href="/instructor/students">
                    <span>{isEn ? "Manage Students" : "إدارة الطلاب"}</span>
                    <ForwardArrow className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="justify-between"
                >
                  <Link href="/instructor/analytics">
                    <span>{isEn ? "Analytics" : "التقارير والإحصائيات"}</span>
                    <ForwardArrow className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="justify-between"
                >
                  <Link href="/instructor/profile">
                    <span>{isEn ? "Profile" : "الملف الشخصي"}</span>
                    <ForwardArrow className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
