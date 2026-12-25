"use client";

import * as React from "react";
import { BarChart3, CheckCircle2, Users } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";
import type { InstructorCourseSummary } from "@/stores/instructor-store";

interface StudentAnalyticsRow {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  studentId: number;
  name: string | null;
  username: string;
  status: string;
  attemptsCount: number;
  averageScorePercent: number | null;
  attendanceCount: number;
  enrolledAt?: string;
}

export default function InstructorAnalyticsPage() {
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [courses, setCourses] = React.useState<InstructorCourseSummary[]>([]);
  const [students, setStudents] = React.useState<StudentAnalyticsRow[]>([]);
  const [selectedCourseId, setSelectedCourseId] = React.useState("all");
  const [periodFilter, setPeriodFilter] = React.useState<
    "all" | "7d" | "30d" | "90d"
  >("all");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [coursesRes, studentsRes] = await Promise.all([
          instructorFetch("/api/instructor/courses"),
          instructorFetch("/api/instructor/students"),
        ]);
        const [coursesData, studentsData] = await Promise.all([
          coursesRes.json(),
          studentsRes.json(),
        ]);

        if (!coursesRes.ok || !coursesData.success) {
          throw new Error(
            coursesData.message ||
              (isEn ? "Unable to load analytics." : "تعذر تحميل التقارير."),
          );
        }
        if (!studentsRes.ok || !studentsData.success) {
          throw new Error(
            studentsData.message ||
              (isEn ? "Unable to load student analytics." : "تعذر تحميل إحصائيات الطلاب."),
          );
        }

        if (!cancelled) {
          setCourses(coursesData.data?.courses ?? []);
          setStudents(studentsData.data?.students ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isEn
                ? "Unable to load analytics."
                : "تعذر تحميل التقارير.",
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

  const filteredStudents = React.useMemo(() => {
    const now = Date.now();
    const maxAgeDays =
      periodFilter === "7d"
        ? 7
        : periodFilter === "30d"
          ? 30
          : periodFilter === "90d"
            ? 90
            : null;
    return students.filter((s) => {
      if (s.status !== "approved") return false;
      if (selectedCourseId !== "all" && s.courseId !== selectedCourseId)
        return false;
      if (maxAgeDays !== null && s.enrolledAt) {
        const enrolledMs = new Date(s.enrolledAt).getTime();
        if (!Number.isNaN(enrolledMs)) {
          if (now - enrolledMs > maxAgeDays * 86_400_000) return false;
        }
      }
      return true;
    });
  }, [students, selectedCourseId, periodFilter]);

  const metrics = React.useMemo(() => {
    const totalStudents = filteredStudents.length;
    const withScores = filteredStudents.filter(
      (s) => s.averageScorePercent !== null,
    );
    const avgScore =
      withScores.length > 0
        ? Math.round(
            withScores.reduce(
              (sum, s) => sum + (s.averageScorePercent ?? 0),
              0,
            ) / withScores.length,
          )
        : 0;
    const totalAttendance = filteredStudents.reduce(
      (sum, s) => sum + s.attendanceCount,
      0,
    );
    const publishedCourses = courses.filter(
      (c) => c.status === "published",
    ).length;

    const advanced = filteredStudents.filter(
      (s) => (s.averageScorePercent ?? 0) >= 80,
    ).length;
    const intermediate = filteredStudents.filter((s) => {
      const score = s.averageScorePercent ?? 0;
      return score >= 60 && score < 80;
    }).length;
    const beginner = Math.max(0, totalStudents - advanced - intermediate);

    return {
      totalStudents,
      avgScore,
      totalAttendance,
      publishedCourses,
      advanced,
      intermediate,
      beginner,
    };
  }, [filteredStudents, courses]);

  const pct = (count: number) =>
    metrics.totalStudents > 0
      ? Math.round((count / metrics.totalStudents) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Reports & Analytics" : "التقارير والإحصائيات"}
        description={
          isEn
            ? "Analyze student performance, average scores, attendance records, and level distribution."
            : "تحليل أداء الطلاب، متوسط الدرجات، سجلات الحضور، وتوزيع المستويات التعليمية."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Reports & Analytics" : "التقارير والإحصائيات" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <InstructorBackButton fallbackHref="/instructor" />
            <div className="w-full sm:w-44">
              <Select
                value={periodFilter}
                onValueChange={(v) =>
                  setPeriodFilter(v as "all" | "7d" | "30d" | "90d")
                }
              >
                <SelectTrigger aria-label={isEn ? "Time period" : "الفترة الزمنية"}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {isEn ? "All Time" : "كل الفترات"}
                  </SelectItem>
                  <SelectItem value="7d">
                    {isEn ? "Last 7 Days" : "آخر 7 أيام"}
                  </SelectItem>
                  <SelectItem value="30d">
                    {isEn ? "Last 30 Days" : "آخر 30 يومًا"}
                  </SelectItem>
                  <SelectItem value="90d">
                    {isEn ? "Last 90 Days" : "آخر 90 يومًا"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-full sm:w-64">
              <Select
                value={selectedCourseId}
                onValueChange={setSelectedCourseId}
              >
                <SelectTrigger aria-label={isEn ? "Select course" : "تحديد الدورة"}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {isEn ? "All Courses Report" : "تقرير جميع الدورات"}
                  </SelectItem>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <div className="text-sm text-[var(--color-text-secondary)]">
                  {isEn ? "Enrolled Students" : "إجمالي الطلاب المسجلين"}
                </div>
                <div className="mt-2 text-3xl font-bold tabular-nums text-[var(--color-text)]">
                  {metrics.totalStudents}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-sm text-[var(--color-text-secondary)]">
                  {isEn ? "Average Assessment Score" : "متوسط درجات الاختبارات"}
                </div>
                <div className="mt-2 text-3xl font-bold tabular-nums text-[var(--color-primary)]">
                  {metrics.avgScore}%
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-sm text-[var(--color-text-secondary)]">
                  {isEn ? "Published Courses" : "الدورات المنشورة"}
                </div>
                <div className="mt-2 text-3xl font-bold tabular-nums text-emerald-500">
                  {metrics.publishedCourses}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-sm text-[var(--color-text-secondary)]">
                  {isEn ? "Total Attendance Records" : "إجمالي سجلات الحضور"}
                </div>
                <div className="mt-2 text-3xl font-bold tabular-nums text-[var(--color-text)]">
                  {metrics.totalAttendance}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Level Distribution */}
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>
                    {isEn
                      ? "Student Level Distribution"
                      : "توزيع الطلاب حسب المستوى التعليمي"}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {[
                  {
                    label: isEn ? "Advanced (80%+)" : "متقدم (80% فأعلى)",
                    count: metrics.advanced,
                    color: "bg-emerald-500",
                  },
                  {
                    label: isEn ? "Intermediate (60–79%)" : "متوسط (60% – 79%)",
                    count: metrics.intermediate,
                    color: "bg-[var(--color-primary)]",
                  },
                  {
                    label: isEn
                      ? "Beginner / Needs Support (<60%)"
                      : "مبتدئ أو يحتاج دعمًا (أقل من 60%)",
                    count: metrics.beginner,
                    color: "bg-amber-500",
                  },
                ].map((tier) => {
                  const percent = pct(tier.count);
                  return (
                    <div key={tier.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-[var(--color-text)]">
                          {tier.label}
                        </span>
                        <span className="tabular-nums text-[var(--color-text-secondary)]">
                          {isEn
                            ? `${tier.count} (${percent}%)`
                            : `${tier.count} طالب (${percent}%)`}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-elevated)]">
                        <div
                          className={`h-full rounded-full ${tier.color}`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Student Performance Comparison */}
            <Card className="overflow-hidden lg:col-span-7">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>
                    {isEn
                      ? "Student Performance Comparison"
                      : "مقارنة أداء الطلاب وتقدمهم"}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {filteredStudents.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={Users}
                      title={
                        isEn
                          ? "No student performance data yet"
                          : "لا توجد بيانات أداء للطلاب حتى الآن"
                      }
                      description={
                        isEn
                          ? "Performance metrics appear once students enroll and complete assessments."
                          : "تظهر مؤشرات الأداء فور تسجيل الطلاب وإجراء الاختبارات."
                      }
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{isEn ? "Student" : "الطالب"}</TableHead>
                          <TableHead>{isEn ? "Course" : "الدورة"}</TableHead>
                          <TableHead>
                            {isEn ? "Avg. Score" : "متوسط الاختبارات"}
                          </TableHead>
                          <TableHead>
                            {isEn ? "Classification" : "التصنيف"}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredStudents.map((s) => {
                          const score = s.averageScorePercent;
                          const badge =
                            score === null
                              ? {
                                  variant: "secondary" as const,
                                  label: isEn ? "No Attempts" : "لا توجد محاولات",
                                }
                              : score >= 80
                                ? {
                                    variant: "success" as const,
                                    label: isEn ? "Advanced" : "متقدم",
                                  }
                                : score >= 60
                                  ? {
                                      variant: "default" as const,
                                      label: isEn ? "Intermediate" : "متوسط",
                                    }
                                  : {
                                      variant: "destructive" as const,
                                      label: isEn ? "Needs Support" : "يحتاج دعمًا",
                                    };

                          return (
                            <TableRow key={s.enrollmentId}>
                              <TableCell className="font-medium">
                                {s.name || s.username}
                              </TableCell>
                              <TableCell className="text-[var(--color-text-secondary)]">
                                {s.courseTitle}
                              </TableCell>
                              <TableCell className="tabular-nums">
                                {score !== null ? `${score}%` : "—"}
                              </TableCell>
                              <TableCell>
                                <Badge variant={badge.variant}>
                                  {badge.label}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
