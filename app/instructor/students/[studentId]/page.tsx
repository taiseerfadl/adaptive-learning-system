"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  User,
} from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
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
import { formatCourseDate } from "@/stores/instructor-store";

interface StudentDetailResponse {
  course: { id: string; title: string };
  student: {
    id: number;
    name: string | null;
    username: string;
    email: string | null;
    enrolledAt: string;
    status: string;
  };
  attendance: Array<{
    id: string;
    sessionTitle: string;
    sessionDate: string;
    status: "present" | "absent" | "late" | "excused";
    notes: string | null;
  }>;
  attempts: Array<{
    id: string;
    title: string;
    score: number;
    maxScore: number;
    percent: number;
    createdAt: string;
  }>;
}

const ATTENDANCE_LABELS: Record<
  "present" | "absent" | "late" | "excused",
  { ar: string; en: string; variant: "success" | "destructive" | "secondary" }
> = {
  present: { ar: "حاضر", en: "Present", variant: "success" },
  absent: { ar: "غائب", en: "Absent", variant: "destructive" },
  late: { ar: "متأخر", en: "Late", variant: "secondary" },
  excused: { ar: "بعذر", en: "Excused", variant: "secondary" },
};

export default function InstructorStudentDetailsPage() {
  const params = useParams<{ studentId: string }>();
  const searchParams = useSearchParams();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const studentId = Array.isArray(params?.studentId)
    ? params.studentId[0]
    : params?.studentId;
  const queryCourseId = searchParams.get("courseId");

  const [detail, setDetail] = React.useState<StudentDetailResponse | null>(
    null,
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!studentId) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        let resolvedCourseId = queryCourseId;
        if (!resolvedCourseId) {
          const listRes = await instructorFetch("/api/instructor/students");
          const listData = await listRes.json();
          if (listRes.ok && listData.success) {
            const match = (listData.data?.students ?? []).find(
              (s: { studentId: number; courseId: string }) =>
                String(s.studentId) === String(studentId),
            );
            resolvedCourseId = match?.courseId ?? null;
          }
        }

        if (!resolvedCourseId) {
          throw new Error(
            isEn
              ? "Student enrollment record not found."
              : "لم يتم العثور على سجل التحاق لهذا الطالب.",
          );
        }

        const res = await instructorFetch(
          `/api/instructor/courses/${resolvedCourseId}/students/${studentId}`,
        );
        const data = await res.json();
        if (!res.ok || !data.success || !data.data) {
          throw new Error(
            data.message ||
              (isEn
                ? "Unable to load student details."
                : "تعذر تحميل تفاصيل الطالب."),
          );
        }
        if (!cancelled) {
          setDetail(data.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isEn
                ? "Unable to load student details."
                : "تعذر تحميل تفاصيل الطالب.",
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
  }, [studentId, queryCourseId, isEn]);

  const averageScore = React.useMemo(() => {
    if (!detail || detail.attempts.length === 0) return null;
    const total = detail.attempts.reduce((sum, a) => sum + a.percent, 0);
    return Math.round(total / detail.attempts.length);
  }, [detail]);

  const presentCount = React.useMemo(() => {
    if (!detail) return 0;
    return detail.attendance.filter((a) => a.status === "present").length;
  }, [detail]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Student Details" : "تفاصيل الطالب"}
        description={
          isEn
            ? "Review student progress, attendance history, and assessment results."
            : "استعرض سجل الطالب ونسبة الحضور ونتائج الاختبارات والمحاولات."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Students" : "الطلاب", href: "/instructor/students" },
          { label: detail?.student.name || detail?.student.username || (isEn ? "Student" : "الطالب") },
        ]}
        actions={
          <InstructorBackButton
            fallbackHref="/instructor/students"
            labelAr="العودة إلى قائمة الطلاب"
            labelEn="Back to Students"
          />
        }
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : error || !detail ? (
        <EmptyState
          icon={User}
          title={isEn ? "Student details unavailable" : "تعذر عرض تفاصيل الطالب"}
          description={error ?? undefined}
          actionLabel={isEn ? "Back to Students" : "العودة إلى الطلاب"}
          onAction={() => {
            window.location.href = "/instructor/students";
          }}
        />
      ) : (
        <>
          {/* Student Profile Header Card */}
          <Card>
            <CardContent className="flex flex-col justify-between gap-6 p-6 md:flex-row md:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary)]/10 text-xl font-bold text-[var(--color-primary)]">
                  {(detail.student.name || detail.student.username)
                    .slice(0, 1)
                    .toUpperCase()}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl font-bold text-[var(--color-text)]">
                      {detail.student.name || detail.student.username}
                    </h2>
                    <Badge variant="success">{detail.course.title}</Badge>
                  </div>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    {detail.student.email || detail.student.username} ·{" "}
                    {isEn ? "Enrolled:" : "تاريخ التسجيل:"}{" "}
                    <span className="tabular-nums">
                      {formatCourseDate(detail.student.enrolledAt, locale)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2.5 text-center">
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    {isEn ? "Average Score" : "متوسط الدرجات"}
                  </div>
                  <div className="text-xl font-bold tabular-nums text-[var(--color-primary)]">
                    {averageScore !== null ? `${averageScore}%` : "—"}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2.5 text-center">
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    {isEn ? "Sessions Attended" : "جلسات الحضور"}
                  </div>
                  <div className="text-xl font-bold tabular-nums text-[var(--color-text)]">
                    {presentCount} / {detail.attendance.length}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Quiz / Assessment Results Table */}
            <Card className="overflow-hidden lg:col-span-7">
              <CardHeader className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/60 py-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Award className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>
                    {isEn
                      ? "Assessment Results & Attempts"
                      : "نتائج الاختبارات والمحاولات"}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {detail.attempts.length === 0 ? (
                  <div className="p-6 text-center text-sm text-[var(--color-text-muted)]">
                    {isEn
                      ? "No assessment attempts recorded yet."
                      : "لا توجد محاولات اختبارات مسجلة حتى الآن."}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{isEn ? "Assessment" : "الاختبار"}</TableHead>
                          <TableHead>{isEn ? "Score" : "الدرجة المحققة"}</TableHead>
                          <TableHead>{isEn ? "Percentage" : "النسبة"}</TableHead>
                          <TableHead>{isEn ? "Date" : "التاريخ"}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.attempts.map((attempt) => (
                          <TableRow key={attempt.id}>
                            <TableCell className="font-medium">
                              {attempt.title}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {attempt.score} / {attempt.maxScore}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  attempt.percent >= 60 ? "success" : "destructive"
                                }
                              >
                                {attempt.percent}%
                              </Badge>
                            </TableCell>
                            <TableCell className="tabular-nums text-[var(--color-text-secondary)]">
                              {formatCourseDate(attempt.createdAt, locale)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Attendance History */}
            <Card className="overflow-hidden lg:col-span-5">
              <CardHeader className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/60 py-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarCheck className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>{isEn ? "Attendance History" : "سجل الحضور والمتابعة"}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {detail.attendance.length === 0 ? (
                  <div className="p-6 text-center text-sm text-[var(--color-text-muted)]">
                    {isEn
                      ? "No attendance records recorded yet."
                      : "لا توجد سجلات حضور مسجلة حتى الآن."}
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {detail.attendance.map((rec) => {
                      const meta = ATTENDANCE_LABELS[rec.status];
                      return (
                        <div
                          key={rec.id}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-[var(--color-text)]">
                              {rec.sessionTitle}
                            </p>
                            <p className="text-xs tabular-nums text-[var(--color-text-muted)]">
                              {formatCourseDate(rec.sessionDate, locale)}
                              {rec.notes ? ` · ${rec.notes}` : ""}
                            </p>
                          </div>
                          <Badge variant={meta.variant}>
                            {isEn ? meta.en : meta.ar}
                          </Badge>
                        </div>
                      );
                    })}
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
