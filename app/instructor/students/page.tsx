"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Eye,
  Search,
  TrendingUp,
  UserCheck,
  Users,
  X,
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
  Input,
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
import { formatCourseDate } from "@/stores/instructor-store";

interface InstructorStudentRow {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  studentId: number;
  name: string | null;
  username: string;
  email: string | null;
  profileImageUrl?: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
  paymentVerified: boolean;
  progressPercent?: number;
  lastLessonTitle?: string | null;
  level?: "weak" | "average" | "advanced";
  attemptsCount: number;
  averageScorePercent: number | null;
  attendanceCount: number;
  enrolledAt: string;
}

const LEVEL_LABELS: Record<
  "weak" | "average" | "advanced",
  { ar: string; en: string; variant: "destructive" | "secondary" | "success" }
> = {
  advanced: { ar: "متقدم", en: "Advanced", variant: "success" },
  average: { ar: "متوسط", en: "Average", variant: "secondary" },
  weak: { ar: "يحتاج دعمًا", en: "Needs Support", variant: "destructive" },
};

const STATUS_LABELS: Record<
  InstructorStudentRow["status"],
  { ar: string; en: string; variant: "success" | "secondary" | "destructive" }
> = {
  approved: { ar: "نشط", en: "Active", variant: "success" },
  pending: { ar: "قيد المراجعة", en: "Pending", variant: "secondary" },
  rejected: { ar: "مرفوض", en: "Rejected", variant: "destructive" },
  cancelled: { ar: "ملغى", en: "Cancelled", variant: "destructive" },
};

export default function InstructorStudentsPage() {
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [students, setStudents] = React.useState<InstructorStudentRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<"enrolled" | "requests">(
    "enrolled",
  );
  const [query, setQuery] = React.useState("");
  const [courseFilter, setCourseFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [processingId, setProcessingId] = React.useState<string | null>(null);

  const loadStudents = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await instructorFetch("/api/instructor/students");
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn ? "Unable to load students." : "تعذر جلب قائمة الطلاب."),
        );
      }
      setStudents(data.data?.students ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Unable to load students."
            : "تعذر جلب قائمة الطلاب.",
      );
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  React.useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const courseOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const s of students) {
      if (!map.has(s.courseId)) map.set(s.courseId, s.courseTitle);
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [students]);

  const enrolledList = React.useMemo(
    () => students.filter((s) => s.status !== "pending"),
    [students],
  );
  const pendingList = React.useMemo(
    () => students.filter((s) => s.status === "pending"),
    [students],
  );

  const filteredEnrolled = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrolledList.filter((s) => {
      const matchesCourse =
        courseFilter === "all" || s.courseId === courseFilter;
      const matchesStatus =
        statusFilter === "all" || s.status === statusFilter;
      const matchesQuery =
        !q ||
        (s.name ?? "").toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.email ?? "").toLowerCase().includes(q) ||
        s.courseTitle.toLowerCase().includes(q);
      return matchesCourse && matchesStatus && matchesQuery;
    });
  }, [enrolledList, query, courseFilter, statusFilter]);

  async function handleReviewRequest(
    row: InstructorStudentRow,
    action: "approve" | "reject",
  ) {
    if (processingId) return;
    setProcessingId(row.enrollmentId);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${row.courseId}/enrollments`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            enrollmentId: Number(row.enrollmentId),
            action,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn
              ? "Failed to update enrollment request."
              : "تعذر تحديث طلب الالتحاق."),
        );
      }

      const nextStatus: InstructorStudentRow["status"] =
        action === "approve" ? "approved" : "rejected";
      setStudents((prev) =>
        prev.map((item) =>
          item.enrollmentId === row.enrollmentId
            ? { ...item, status: nextStatus }
            : item,
        ),
      );
      setFeedback(
        action === "approve"
          ? isEn
            ? "Enrollment request approved."
            : "تم قبول طلب الالتحاق بنجاح."
          : isEn
            ? "Enrollment request rejected."
            : "تم رفض طلب الالتحاق.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to update enrollment request."
            : "تعذر تحديث طلب الالتحاق.",
      );
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Student Management" : "إدارة الطلاب"}
        description={
          isEn
            ? "Track enrolled students across your courses and manage enrollment requests."
            : "تابع تقدم الطلاب المسجلين في دوراتك، وأدر طلبات الالتحاق وحالات التسجيل."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Students" : "الطلاب" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <InstructorBackButton fallbackHref="/instructor" />
            <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("enrolled")}
                className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  activeTab === "enrolled"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]"
                }`}
              >
                {isEn
                  ? `Enrolled (${enrolledList.length})`
                  : `الطلاب المسجلون (${enrolledList.length})`}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  activeTab === "requests"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]"
                }`}
              >
                {isEn
                  ? `Requests (${pendingList.length})`
                  : `طلبات الالتحاق (${pendingList.length})`}
              </button>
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

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-12">
          <div className="relative flex items-center md:col-span-6">
            <Search
              className="pointer-events-none absolute start-3 h-4 w-4 text-[var(--color-text-muted)]"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? "Search by student name or course..."
                  : "ابحث باسم الطالب أو البريد أو الدورة..."
              }
              className="ps-9"
            />
          </div>

          <div className="md:col-span-3">
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger aria-label={isEn ? "Filter by course" : "تصفية حسب الدورة"}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {isEn ? "All Courses" : "جميع الدورات"}
                </SelectItem>
                {courseOptions.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger aria-label={isEn ? "Filter by status" : "تصفية حسب الحالة"}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {isEn ? "All Statuses" : "جميع الحالات"}
                </SelectItem>
                <SelectItem value="approved">
                  {isEn ? "Active" : "نشط"}
                </SelectItem>
                <SelectItem value="rejected">
                  {isEn ? "Rejected" : "مرفوض"}
                </SelectItem>
                <SelectItem value="cancelled">
                  {isEn ? "Cancelled" : "ملغى"}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-72 w-full rounded-xl" />
      ) : activeTab === "enrolled" ? (
        filteredEnrolled.length === 0 ? (
          <EmptyState
            icon={Users}
            title={
              isEn ? "No matching students" : "لا يوجد طلاب مطابقون للبحث"
            }
            description={
              isEn
                ? "Enrolled students in your courses will appear here."
                : "سيظهر هنا الطلاب المسجلون في دوراتك فور التحاقهم."
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{isEn ? "Student" : "الطالب"}</TableHead>
                      <TableHead>
                        {isEn ? "Enrolled Course" : "الدورة المسجل فيها"}
                      </TableHead>
                      <TableHead>
                        {isEn ? "Enrolled Date" : "تاريخ التسجيل"}
                      </TableHead>
                      <TableHead>{isEn ? "Progress" : "نسبة التقدم"}</TableHead>
                      <TableHead>{isEn ? "Last Lesson" : "آخر درس"}</TableHead>
                      <TableHead>{isEn ? "Level" : "المستوى"}</TableHead>
                      <TableHead>{isEn ? "Attempts" : "المحاولات"}</TableHead>
                      <TableHead>{isEn ? "Status" : "الحالة"}</TableHead>
                      <TableHead className="text-end">
                        {isEn ? "Actions" : "الإجراءات"}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEnrolled.map((row) => {
                      const statusMeta = STATUS_LABELS[row.status];
                      const levelMeta = LEVEL_LABELS[row.level ?? "weak"];
                      const initials = (row.name || row.username)
                        .slice(0, 1)
                        .toUpperCase();
                      return (
                        <TableRow key={row.enrollmentId}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              {row.profileImageUrl ? (
                                <img
                                  src={row.profileImageUrl}
                                  alt={row.name || row.username}
                                  className="h-9 w-9 rounded-full border border-[var(--color-border)] object-cover"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary)]/10 text-xs font-bold text-[var(--color-primary)]">
                                  {initials}
                                </div>
                              )}
                              <div>
                                <div className="font-medium text-[var(--color-text)]">
                                  {row.name || row.username}
                                </div>
                                <div className="text-xs text-[var(--color-text-muted)]">
                                  {row.email || row.username}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-[var(--color-text-secondary)]">
                            {row.courseTitle}
                          </TableCell>
                          <TableCell className="tabular-nums text-[var(--color-text-secondary)]">
                            {formatCourseDate(row.enrolledAt, locale)}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {row.progressPercent ?? 0}%
                          </TableCell>
                          <TableCell className="max-w-[160px] truncate text-xs text-[var(--color-text-secondary)]">
                            {row.lastLessonTitle ||
                              (isEn ? "Not started" : "لم يبدأ بعد")}
                          </TableCell>
                          <TableCell>
                            <Badge variant={levelMeta.variant}>
                              {isEn ? levelMeta.en : levelMeta.ar}
                            </Badge>
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {row.attemptsCount}
                            {row.averageScorePercent !== null
                              ? ` (${row.averageScorePercent}%)`
                              : ""}
                          </TableCell>
                          <TableCell>
                            <Badge variant={statusMeta.variant}>
                              {isEn ? statusMeta.en : statusMeta.ar}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-end">
                            <div className="inline-flex items-center gap-2">
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="gap-1.5"
                              >
                                <Link
                                  href={`/instructor/students/${row.studentId}?courseId=${row.courseId}`}
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{isEn ? "Details" : "التفاصيل"}</span>
                                </Link>
                              </Button>
                              <Button
                                asChild
                                size="sm"
                                variant="ghost"
                                className="gap-1.5"
                              >
                                <Link
                                  href={`/instructor/students/${row.studentId}/progress`}
                                >
                                  <TrendingUp
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>{isEn ? "Progress" : "التقدم"}</span>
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
            </CardContent>
          </Card>
        )
      ) : pendingList.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title={
            isEn ? "No pending requests" : "لا توجد طلبات التحاق معلقة"
          }
          description={
            isEn
              ? "Manual enrollment requests awaiting approval will appear here."
              : "ستظهر هنا طلبات الالتحاق اليدوية التي تنتظر موافقتك."
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/60 py-4">
            <CardTitle className="text-base">
              {isEn ? "Pending Enrollment Requests" : "طلبات الالتحاق المعلقة"}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--color-border)] p-0">
            {pendingList.map((row) => (
              <div
                key={row.enrollmentId}
                className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <p className="font-medium text-[var(--color-text)]">
                    {row.name || row.username}
                  </p>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    {row.courseTitle} ·{" "}
                    <span className="tabular-nums">
                      {formatCourseDate(row.enrolledAt, locale)}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={processingId === row.enrollmentId}
                    onClick={() => handleReviewRequest(row, "approve")}
                    className="gap-1.5"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{isEn ? "Approve" : "قبول"}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={processingId === row.enrollmentId}
                    onClick={() => handleReviewRequest(row, "reject")}
                    className="gap-1.5 text-red-500 hover:bg-red-500/10"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>{isEn ? "Reject" : "رفض"}</span>
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
