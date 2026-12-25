"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  ClipboardCheck,
  Plus,
  TrendingUp,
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
  Input,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { formatCourseDate } from "@/stores/instructor-store";

interface StudentDetailResponse {
  course: { id: string; title: string };
  student: {
    id: number;
    name: string | null;
    username: string;
    email: string | null;
    phoneNumber: string | null;
  };
  summary: {
    lessonsCompleted: number;
    totalLessons: number;
    progressPercent: number;
    averageScorePercent: number | null;
    attendancePresent: number;
    attendanceTotal: number;
    attendancePercent: number | null;
    compositeScore: number;
    level: "weak" | "average" | "advanced";
  };
  attempts: Array<{
    id: string;
    title: string;
    score: number;
    maxScore: number;
    passed: boolean;
    attemptedAt: string;
  }>;
  attendance: Array<{
    id: string;
    sessionTitle: string;
    sessionDate: string;
    status: "present" | "absent" | "late" | "excused";
    notes: string | null;
  }>;
}

const LEVEL_MAP = {
  weak: { ar: "ضعيف", en: "Weak", variant: "destructive" as const },
  average: { ar: "متوسط", en: "Average", variant: "default" as const },
  advanced: { ar: "متقدم", en: "Advanced", variant: "success" as const },
};

export default function InstructorStudentProgressPage() {
  const params = useParams<{ studentId: string }>();
  const searchParams = useSearchParams();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const studentId = Array.isArray(params?.studentId)
    ? params.studentId[0]
    : params?.studentId;
  const courseId = searchParams.get("courseId");
  const backHref = courseId
    ? `/instructor/my-courses/${courseId}/students`
    : "/instructor/students";

  const [detail, setDetail] = React.useState<StudentDetailResponse | null>(
    null,
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [attTitle, setAttTitle] = React.useState("");
  const [attDate, setAttDate] = React.useState(
    new Date().toISOString().slice(0, 10),
  );
  const [attStatus, setAttStatus] = React.useState<
    "present" | "absent" | "late" | "excused"
  >("present");
  const [savingAtt, setSavingAtt] = React.useState(false);

  const [quizTitle, setQuizTitle] = React.useState("");
  const [quizScore, setQuizScore] = React.useState("");
  const [quizMax, setQuizMax] = React.useState("100");
  const [savingAttempt, setSavingAttempt] = React.useState(false);

  const loadDetail = React.useCallback(async () => {
    if (!courseId || !studentId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${courseId}/students/${studentId}`,
        { credentials: "include" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر جلب تفاصيل الطالب");
      }
      setDetail(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر جلب تفاصيل الطالب");
    } finally {
      setLoading(false);
    }
  }, [courseId, studentId]);

  React.useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleRecordAttendance(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId || !studentId || savingAtt) return;
    setSavingAtt(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${courseId}/students/${studentId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            type: "attendance",
            sessionTitle: attTitle.trim(),
            sessionDate: attDate,
            status: attStatus,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر تسجيل الحضور");
      }
      setAttTitle("");
      setFeedback(data.message);
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تسجيل الحضور");
    } finally {
      setSavingAtt(false);
    }
  }

  async function handleRecordAttempt(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId || !studentId || savingAttempt) return;
    setSavingAttempt(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${courseId}/students/${studentId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            type: "attempt",
            title: quizTitle.trim(),
            score: Number(quizScore),
            maxScore: Number(quizMax) || 100,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر تسجيل النتيجة");
      }
      setQuizTitle("");
      setQuizScore("");
      setFeedback(data.message);
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تسجيل النتيجة");
    } finally {
      setSavingAttempt(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!courseId || !detail) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={isEn ? "Student Progress" : "تقدم الطالب"}
          actions={
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href={backHref}>
                <BackArrow className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Back" : "العودة"}</span>
              </Link>
            </Button>
          }
        />
        <EmptyState
          title={isEn ? "Student data unavailable" : "بيانات الطالب غير متوفرة"}
          description={
            error ||
            (isEn
              ? "Please select a student from a course students page."
              : "يرجى فتح متابعة الطالب من صفحة طلاب الدورة.")
          }
        />
      </div>
    );
  }

  const levelMeta = LEVEL_MAP[detail.summary.level];

  return (
    <div className="space-y-6">
      <PageHeader
        title={detail.student.name || detail.student.username}
        description={`${detail.course.title} • @${detail.student.username}`}
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          {
            label: isEn ? "Course Students" : "طلاب الدورة",
            href: backHref,
          },
          { label: detail.student.name || detail.student.username },
        ]}
        actions={
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={backHref}>
              <BackArrow className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Back to Students" : "العودة إلى الطلاب"}</span>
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

      {/* ملخص الأداء والمستوى */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            {isEn ? "Student Level" : "تصنيف المستوى"}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant={levelMeta.variant}>
              {isEn ? levelMeta.en : levelMeta.ar}
            </Badge>
            <span className="text-sm font-semibold">
              ({detail.summary.compositeScore}%)
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            {isEn ? "Lessons Progress" : "تقدم الدروس"}
          </p>
          <p className="mt-1 text-xl font-bold">
            {detail.summary.progressPercent}%
          </p>
          <Progress value={detail.summary.progressPercent} className="mt-2" />
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            {isEn ? "Average Score" : "متوسط النتائج"}
          </p>
          <p className="mt-1 text-xl font-bold">
            {detail.summary.averageScorePercent !== null
              ? `${detail.summary.averageScorePercent}%`
              : "—"}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-[var(--color-text-muted)]">
            {isEn ? "Attendance" : "الحضور"}
          </p>
          <p className="mt-1 text-xl font-bold">
            {detail.summary.attendanceTotal > 0
              ? `${detail.summary.attendancePresent}/${detail.summary.attendanceTotal}`
              : "—"}
          </p>
        </Card>
      </div>

      {/* المحاولات + الحضور */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="h-4 w-4 text-blue-400" />
              <span>{isEn ? "Attempts & Results" : "المحاولات والنتائج"}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleRecordAttempt}
              className="grid grid-cols-1 gap-2 sm:grid-cols-12"
            >
              <Input
                className="sm:col-span-5"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                placeholder={isEn ? "Assessment title" : "عنوان الاختبار/المهمة"}
                required
              />
              <Input
                className="sm:col-span-2"
                type="number"
                min={0}
                value={quizScore}
                onChange={(e) => setQuizScore(e.target.value)}
                placeholder={isEn ? "Score" : "الدرجة"}
                required
              />
              <Input
                className="sm:col-span-2"
                type="number"
                min={1}
                value={quizMax}
                onChange={(e) => setQuizMax(e.target.value)}
                placeholder="100"
              />
              <Button
                type="submit"
                size="sm"
                className="sm:col-span-3 gap-1"
                isLoading={savingAttempt}
                disabled={savingAttempt}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? "Add" : "تسجيل"}</span>
              </Button>
            </form>

            {detail.attempts.length === 0 ? (
              <p className="text-center text-xs text-[var(--color-text-muted)]">
                {isEn ? "No attempts recorded." : "لا توجد محاولات مسجلة."}
              </p>
            ) : (
              <ul className="space-y-2">
                {detail.attempts.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm"
                  >
                    <span>{a.title}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {a.score}/{a.maxScore}
                      </span>
                      <Badge variant={a.passed ? "success" : "destructive"}>
                        {a.passed
                          ? isEn
                            ? "Passed"
                            : "ناجح"
                          : isEn
                            ? "Failed"
                            : "راسب"}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarCheck className="h-4 w-4 text-emerald-400" />
              <span>{isEn ? "Attendance Log" : "سجل الحضور"}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleRecordAttendance}
              className="grid grid-cols-1 gap-2 sm:grid-cols-12"
            >
              <Input
                className="sm:col-span-4"
                value={attTitle}
                onChange={(e) => setAttTitle(e.target.value)}
                placeholder={isEn ? "Session title" : "اسم الجلسة"}
                required
              />
              <Input
                className="sm:col-span-3"
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                required
              />
              <div className="sm:col-span-3">
                <Select
                  value={attStatus}
                  onValueChange={(v) =>
                    setAttStatus(
                      v as "present" | "absent" | "late" | "excused",
                    )
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="present">
                      {isEn ? "Present" : "حاضر"}
                    </SelectItem>
                    <SelectItem value="late">
                      {isEn ? "Late" : "متأخر"}
                    </SelectItem>
                    <SelectItem value="absent">
                      {isEn ? "Absent" : "غائب"}
                    </SelectItem>
                    <SelectItem value="excused">
                      {isEn ? "Excused" : "بعذر"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="submit"
                size="sm"
                className="sm:col-span-2 gap-1"
                isLoading={savingAtt}
                disabled={savingAtt}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span>{isEn ? "Save" : "حفظ"}</span>
              </Button>
            </form>

            {detail.attendance.length === 0 ? (
              <p className="text-center text-xs text-[var(--color-text-muted)]">
                {isEn ? "No attendance records." : "لا توجد سجلات حضور."}
              </p>
            ) : (
              <ul className="space-y-2">
                {detail.attendance.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium">{att.sessionTitle}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {formatCourseDate(att.sessionDate, locale)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        att.status === "present"
                          ? "success"
                          : att.status === "absent"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {att.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
