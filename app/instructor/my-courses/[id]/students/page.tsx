"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  TrendingUp,
  Users,
  X,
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
  SearchInput,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import type {
  CourseStudentReportItem,
  StudentLevelTier,
} from "@/services/instructor-students-service";

const LEVEL_META: Record<
  StudentLevelTier,
  { ar: string; en: string; variant: "destructive" | "default" | "success" }
> = {
  weak: { ar: "ضعيف", en: "Weak", variant: "destructive" },
  average: { ar: "متوسط", en: "Average", variant: "default" },
  advanced: { ar: "متقدم", en: "Advanced", variant: "success" },
};

const ENROLLMENT_STATUS_META: Record<
  CourseStudentReportItem["status"],
  { ar: string; en: string; variant: "success" | "secondary" | "destructive" }
> = {
  approved: { ar: "معتمد", en: "Approved", variant: "success" },
  pending: { ar: "قيد المراجعة", en: "Pending", variant: "secondary" },
  rejected: { ar: "مرفوض", en: "Rejected", variant: "destructive" },
  cancelled: { ar: "ملغي", en: "Cancelled", variant: "secondary" },
};

export default function InstructorCourseStudentsPage() {
  const params = useParams<{ id: string }>();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const courseId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const detailsHref = courseId
    ? `/instructor/my-courses/${courseId}`
    : "/instructor/my-courses";

  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [reviewingId, setReviewingId] = React.useState<string | null>(null);

  const [courseInfo, setCourseInfo] = React.useState<{
    title: string;
    enrollmentMode: "auto" | "manual";
    maxStudents: number | null;
    approvedCount: number;
    pendingCount: number;
    remainingSeats: number | null;
  } | null>(null);
  const [levelSummary, setLevelSummary] = React.useState({
    weak: 0,
    average: 0,
    advanced: 0,
  });
  const [students, setStudents] = React.useState<CourseStudentReportItem[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [levelFilter, setLevelFilter] = React.useState<
    "all" | StudentLevelTier
  >("all");

  const loadReport = React.useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/instructor/courses/${courseId}/enrollments`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر جلب طلاب الدورة");
      }
      setCourseInfo(data.data.course);
      setLevelSummary(data.data.levelSummary);
      setStudents(data.data.students ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر جلب طلاب الدورة");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  React.useEffect(() => {
    loadReport();
  }, [loadReport]);

  async function handleReview(
    enrollmentId: string,
    action: "approve" | "reject",
  ) {
    if (!courseId || reviewingId) return;
    setReviewingId(enrollmentId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${courseId}/enrollments`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            enrollmentId: Number(enrollmentId),
            action,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر تحديث حالة الطلب");
      }
      setFeedback(data.message);
      await loadReport();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث حالة الطلب");
    } finally {
      setReviewingId(null);
    }
  }

  const filteredStudents = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesLevel = levelFilter === "all" || s.level === levelFilter;
      const matchesQuery =
        !q ||
        (s.name ?? "").toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.email ?? "").toLowerCase().includes(q);
      return matchesLevel && matchesQuery;
    });
  }, [students, levelFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Enrolled Students & Reports" : "إدارة طلاب الدورة والتقارير"}
        description={
          courseInfo
            ? `${courseInfo.title} • ${
                courseInfo.enrollmentMode === "manual"
                  ? isEn
                    ? "Manual Approval"
                    : "قبول يدوي"
                  : isEn
                    ? "Automatic Approval"
                    : "قبول تلقائي"
              }`
            : undefined
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          {
            label: isEn ? "My Courses" : "دوراتي",
            href: "/instructor/my-courses",
          },
          {
            label: courseInfo?.title ?? (isEn ? "Course" : "الدورة"),
            href: detailsHref,
          },
          { label: isEn ? "Students" : "الطلاب" },
        ]}
        actions={
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={detailsHref}>
              <BackArrow className="h-4 w-4" aria-hidden="true" />
              <span>
                {isEn ? "Back to Course Details" : "العودة إلى تفاصيل الدورة"}
              </span>
            </Link>
          </Button>
        }
      />

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {feedback}
        </div>
      )}

      {/* ملخص المقاعد وتقرير المستويات */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            {isEn ? "Approved Students" : "المسجلون المعتمدون"}
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--color-text)]">
            {courseInfo?.approvedCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            {isEn ? "Pending:" : "قيد المراجعة:"}{" "}
            {courseInfo?.pendingCount ?? 0}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            {isEn ? "Remaining Seats" : "المقاعد المتبقية"}
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--color-text)]">
            {courseInfo?.remainingSeats ?? (isEn ? "∞" : "غير محدود")}
          </p>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            {isEn ? "Max:" : "الحد الأقصى:"}{" "}
            {courseInfo?.maxStudents ?? (isEn ? "Unlimited" : "غير محدود")}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            {isEn ? "Advanced / Average" : "متقدم / متوسط"}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant="success">
              {isEn ? "Advanced" : "متقدم"}: {levelSummary.advanced}
            </Badge>
            <Badge variant="default">
              {isEn ? "Average" : "متوسط"}: {levelSummary.average}
            </Badge>
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            {isEn ? "Needs Support (Weak)" : "يحتاج دعمًا (ضعيف)"}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant="destructive">
              {isEn ? "Weak" : "ضعيف"}: {levelSummary.weak}
            </Badge>
          </div>
        </Card>
      </div>

      {/* الفلاتر والبحث */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            value={levelFilter}
            onValueChange={(v) => setLevelFilter(v as "all" | StudentLevelTier)}
          >
            <TabsList>
              <TabsTrigger value="all">
                {isEn ? "All" : "الكل"} ({students.length})
              </TabsTrigger>
              <TabsTrigger value="advanced">
                {isEn ? "Advanced" : "متقدم"} ({levelSummary.advanced})
              </TabsTrigger>
              <TabsTrigger value="average">
                {isEn ? "Average" : "متوسط"} ({levelSummary.average})
              </TabsTrigger>
              <TabsTrigger value="weak">
                {isEn ? "Weak" : "ضعيف"} ({levelSummary.weak})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="w-full sm:w-64">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder={
                isEn ? "Search by name or username..." : "ابحث باسم الطالب..."
              }
            />
          </div>
        </div>
      </Card>

      {/* جدول الطلاب */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <span>{isEn ? "Students List" : "قائمة الطلاب"}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title={
                isEn
                  ? "No enrolled students yet"
                  : "لا يوجد طلاب مسجلون في هذه الدورة بعد"
              }
              description={
                isEn
                  ? "Approved and pending student enrollments will appear here."
                  : "سيظهر هنا الطلاب المسجلون وطلبات الالتحاق وتقارير مستوياتهم."
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isEn ? "Student" : "الطالب"}</TableHead>
                    <TableHead>{isEn ? "Status" : "الحالة"}</TableHead>
                    <TableHead>{isEn ? "Progress" : "التقدم"}</TableHead>
                    <TableHead>{isEn ? "Attempts" : "النتائج"}</TableHead>
                    <TableHead>{isEn ? "Attendance" : "الحضور"}</TableHead>
                    <TableHead>{isEn ? "Level" : "المستوى"}</TableHead>
                    <TableHead>{isEn ? "Actions" : "الإجراءات"}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.map((s) => {
                    const statusMeta = ENROLLMENT_STATUS_META[s.status];
                    const levelMeta = LEVEL_META[s.level];

                    return (
                      <TableRow key={s.enrollmentId}>
                        <TableCell>
                          <div className="space-y-0.5">
                            <p className="font-medium text-[var(--color-text)]">
                              {s.name || s.username}
                            </p>
                            <p className="text-xs text-[var(--color-text-muted)]">
                              @{s.username}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusMeta.variant}>
                            {isEn ? statusMeta.en : statusMeta.ar}
                          </Badge>
                        </TableCell>
                        <TableCell className="min-w-[140px]">
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span>{s.progressPercent}%</span>
                              <span className="text-[var(--color-text-muted)]">
                                {s.lessonsCompleted}/{s.totalLessons}
                              </span>
                            </div>
                            <Progress value={s.progressPercent} />
                          </div>
                        </TableCell>
                        <TableCell>
                          {s.averageScorePercent !== null
                            ? `${s.averageScorePercent}% (${s.attemptsCount})`
                            : "—"}
                        </TableCell>
                        <TableCell>
                          {s.attendanceTotal > 0
                            ? `${s.attendancePresent}/${s.attendanceTotal}`
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={levelMeta.variant}>
                            {isEn ? levelMeta.en : levelMeta.ar}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {s.status === "pending" && (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={reviewingId === s.enrollmentId}
                                  onClick={() =>
                                    handleReview(s.enrollmentId, "approve")
                                  }
                                  className="h-8 gap-1 text-emerald-400"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>{isEn ? "Approve" : "قبول"}</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={reviewingId === s.enrollmentId}
                                  onClick={() =>
                                    handleReview(s.enrollmentId, "reject")
                                  }
                                  className="h-8 gap-1 text-red-400"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  <span>{isEn ? "Reject" : "رفض"}</span>
                                </Button>
                              </>
                            )}
                            <Button asChild size="sm" variant="ghost">
                              <Link
                                href={`/instructor/students/${s.studentId}/progress?courseId=${courseId}`}
                              >
                                <TrendingUp className="me-1 h-3.5 w-3.5" />
                                <span>{isEn ? "Details" : "المتابعة"}</span>
                              </Link>
                            </Button>
                          </div>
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
  );
}
