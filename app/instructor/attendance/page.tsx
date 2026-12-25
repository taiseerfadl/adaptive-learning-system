"use client";

import * as React from "react";
import { CalendarCheck, CheckCircle2, Download, Search, Users } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Button,
  Card,
  CardContent,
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
import type { InstructorCourseSummary } from "@/stores/instructor-store";

type AttendanceStatus = "present" | "absent" | "late" | "excused";

interface EnrolledStudent {
  studentId: number;
  name: string | null;
  username: string;
  email: string | null;
  attendanceCount: number;
}

function localizeApiError(
  raw: unknown,
  isEn: boolean,
  fallbackEn: string,
  fallbackAr: string,
): string {
  const msg = typeof raw === "string" ? raw.trim() : "";
  if (msg && (!isEn || !/[\u0600-\u06FF]/.test(msg))) {
    return msg;
  }
  return isEn ? fallbackEn : fallbackAr;
}

export default function InstructorAttendancePage() {
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";

  const [courses, setCourses] = React.useState<InstructorCourseSummary[]>([]);
  const [selectedCourseId, setSelectedCourseId] = React.useState("");
  const [sessionDate, setSessionDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [sessionTitle, setSessionTitle] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "absent">(
    "all",
  );
  const [searchQuery, setSearchQuery] = React.useState("");

  const [students, setStudents] = React.useState<EnrolledStudent[]>([]);
  const [attendanceMap, setAttendanceMap] = React.useState<
    Record<number, AttendanceStatus>
  >({});
  const [notesMap, setNotesMap] = React.useState<Record<number, string>>({});

  const [loadingCourses, setLoadingCourses] = React.useState(true);
  const [loadingStudents, setLoadingStudents] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function loadCourses() {
      setLoadingCourses(true);
      try {
        const res = await instructorFetch("/api/instructor/courses");
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(
            localizeApiError(
              data.message,
              isEn,
              "Unable to load courses.",
              "تعذر تحميل الدورات.",
            ),
          );
        }
        if (cancelled) return;
        const list: InstructorCourseSummary[] = data.data?.courses ?? [];
        setCourses(list);
        if (list.length > 0) setSelectedCourseId(list[0].id);
      } catch (err) {
        if (!cancelled) {
          setError(
            localizeApiError(
              err instanceof Error ? err.message : "",
              isEn,
              "Unable to load courses.",
              "تعذر تحميل الدورات.",
            ),
          );
        }
      } finally {
        if (!cancelled) setLoadingCourses(false);
      }
    }
    loadCourses();
    return () => {
      cancelled = true;
    };
  }, [isEn]);

  React.useEffect(() => {
    if (!selectedCourseId) {
      setStudents([]);
      return;
    }
    let cancelled = false;
    async function loadEnrolled() {
      setLoadingStudents(true);
      setError(null);
      try {
        const res = await instructorFetch(
          `/api/instructor/courses/${selectedCourseId}/enrollments`,
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(
            localizeApiError(
              data.message,
              isEn,
              "Unable to load course students.",
              "تعذر جلب طلاب الدورة.",
            ),
          );
        }
        if (cancelled) return;
        const rawList = data.data?.enrollments ?? [];
        const approved: EnrolledStudent[] = rawList
          .filter((e: { status: string }) => e.status === "approved")
          .map(
            (e: {
              studentId: number;
              name?: string | null;
              username: string;
              email?: string | null;
              attendanceCount?: number;
            }) => ({
              studentId: e.studentId,
              name: e.name ?? null,
              username: e.username,
              email: e.email ?? null,
              attendanceCount: e.attendanceCount ?? 0,
            }),
          );
        setStudents(approved);
        const initialStatus: Record<number, AttendanceStatus> = {};
        for (const st of approved) {
          initialStatus[st.studentId] = "present";
        }
        setAttendanceMap(initialStatus);
      } catch (err) {
        if (!cancelled) {
          setError(
            localizeApiError(
              err instanceof Error ? err.message : "",
              isEn,
              "Unable to load course students.",
              "تعذر جلب طلاب الدورة.",
            ),
          );
        }
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    }
    loadEnrolled();
    return () => {
      cancelled = true;
    };
  }, [selectedCourseId, isEn]);

  function handleMarkAllPresent() {
    const next: Record<number, AttendanceStatus> = {};
    for (const s of students) next[s.studentId] = "present";
    setAttendanceMap(next);
  }

  async function handleSaveAttendance() {
    if (!selectedCourseId || students.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    setFeedback(null);

    const effectiveTitle =
      sessionTitle.trim() ||
      (isEn ? `Session ${sessionDate}` : `جلسة ${sessionDate}`);

    try {
      await Promise.all(
        students.map(async (student) => {
          const res = await fetch(
            `/api/instructor/courses/${selectedCourseId}/students/${student.studentId}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({
                type: "attendance",
                sessionTitle: effectiveTitle,
                sessionDate,
                status: attendanceMap[student.studentId] ?? "present",
                notes: notesMap[student.studentId]?.trim() || null,
              }),
            },
          );
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(
              localizeApiError(
                errData.message,
                isEn,
                "Failed to save attendance.",
                "تعذر حفظ سجل الحضور.",
              ),
            );
          }
        }),
      );
      setFeedback(
        isEn
          ? "Attendance saved successfully for all students."
          : "تم حفظ سجل الحضور لجميع الطلاب بنجاح.",
      );
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Failed to save attendance.",
          "تعذر حفظ سجل الحضور.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  const presentCount = students.filter(
    (s) => (attendanceMap[s.studentId] ?? "present") === "present",
  ).length;
  const absentCount = students.filter(
    (s) => attendanceMap[s.studentId] === "absent",
  ).length;
  const attendanceRate =
    students.length > 0
      ? Math.round((presentCount / students.length) * 100)
      : 0;

  const visibleStudents = students.filter((s) => {
    const matchesStatus =
      statusFilter !== "absent" || attendanceMap[s.studentId] === "absent";
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (s.name ?? "").toLowerCase().includes(q) ||
      s.username.toLowerCase().includes(q) ||
      (s.email ?? "").toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  function handleExportCsv() {
    if (visibleStudents.length === 0) return;
    const courseName =
      courses.find((c) => c.id === selectedCourseId)?.title ?? "";
    const headers = isEn
      ? ["Course", "Date", "Student", "Username", "Status", "Notes"]
      : ["الدورة", "التاريخ", "الطالب", "اسم المستخدم", "الحالة", "ملاحظات"];
    const statusLabels: Record<AttendanceStatus, string> = isEn
      ? {
          present: "Present",
          absent: "Absent",
          late: "Late",
          excused: "Excused",
        }
      : {
          present: "حاضر",
          absent: "غائب",
          late: "متأخر",
          excused: "بعذر",
        };
    const rows = visibleStudents.map((s) => {
      const st = attendanceMap[s.studentId] ?? "present";
      return [
        courseName,
        sessionDate,
        s.name || s.username,
        s.username,
        statusLabels[st] ?? st,
        notesMap[s.studentId] ?? "",
      ];
    });
    const csv = [headers, ...rows]
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${selectedCourseId}-${sessionDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className="space-y-6">
      <PageHeader
        title={isEn ? "Attendance & Follow-Up" : "الحضور والمتابعة"}
        description={
          isEn
            ? "Record student attendance for live sessions and follow up on absent learners."
            : "سجّل حضور الطلاب في الجلسات المباشرة، وتابع سجل الحضور والطلاب المتغيبين."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Attendance & Follow-Up" : "الحضور والمتابعة" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <InstructorBackButton fallbackHref="/instructor" />
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              disabled={visibleStudents.length === 0}
              className="gap-2"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Export Report" : "تصدير تقرير الحضور"}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleMarkAllPresent}
              disabled={students.length === 0 || saving}
            >
              {isEn ? "Mark All Present" : "تحديد الكل حاضر"}
            </Button>
            <Button
              type="button"
              onClick={handleSaveAttendance}
              disabled={students.length === 0 || saving}
              className="gap-2 bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
            >
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {saving
                  ? isEn
                    ? "Saving..."
                    : "جارٍ الحفظ..."
                  : isEn
                    ? "Save Attendance"
                    : "حفظ سجل الحضور"}
              </span>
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

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Session Controls & Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              {loadingCourses ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <Select
                  value={selectedCourseId}
                  onValueChange={setSelectedCourseId}
                >
                  <SelectTrigger aria-label={isEn ? "Select Course" : "اختر الدورة"}>
                    <SelectValue
                      placeholder={isEn ? "Select Course" : "اختر الدورة"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <Input
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              aria-label={isEn ? "Session Date" : "تاريخ الجلسة"}
            />
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as "all" | "absent")}
            >
              <SelectTrigger aria-label={isEn ? "Filter Status" : "تصفية الحالة"}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {isEn ? "All Students" : "جميع الطلاب"}
                </SelectItem>
                <SelectItem value="absent">
                  {isEn ? "Absent Only" : "المتغيبون فقط"}
                </SelectItem>
              </SelectContent>
            </Select>
            <div className="sm:col-span-2">
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute start-3 h-4 w-4 text-[var(--color-text-muted)]"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isEn ? "Search students..." : "ابحث عن طالب..."
                  }
                  className="ps-9"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <Input
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder={
                  isEn
                    ? "Session title (optional, e.g. Week 3 Live Review)"
                    : "عنوان الجلسة (اختياري، مثال: مراجعة الأسبوع الثالث)"
                }
              />
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-3 gap-3 lg:col-span-4">
          <Card>
            <CardContent className="flex flex-col justify-center p-4">
              <span className="text-xs text-[var(--color-text-secondary)]">
                {isEn ? "Present" : "الحاضرون"}
              </span>
              <span className="mt-1 text-2xl font-bold tabular-nums text-emerald-500">
                {presentCount}
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col justify-center p-4">
              <span className="text-xs text-[var(--color-text-secondary)]">
                {isEn ? "Absent" : "المتغيبون"}
              </span>
              <span className="mt-1 text-2xl font-bold tabular-nums text-red-500">
                {absentCount}
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col justify-center p-4">
              <span className="text-xs text-[var(--color-text-secondary)]">
                {isEn ? "Rate" : "نسبة الحضور"}
              </span>
              <span className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-primary)]">
                {attendanceRate}%
              </span>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Attendance Table */}
      {loadingStudents ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : visibleStudents.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            isEn
              ? "No students available for attendance"
              : "لا يوجد طلاب متاحون لتسجيل الحضور"
          }
          description={
            isEn
              ? "Select a course with approved enrolled students."
              : "اختر دورة تحتوي على طلاب مقبولين لعرضهم في قائمة الحضور."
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
                      {isEn ? "Recorded Sessions" : "الجلسات المسجلة"}
                    </TableHead>
                    <TableHead>
                      {isEn ? "Session Status" : "حالة الحضور للجلسة"}
                    </TableHead>
                    <TableHead>
                      {isEn ? "Follow-Up Notes" : "ملاحظات المتابعة"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleStudents.map((student) => (
                    <TableRow key={student.studentId}>
                      <TableCell>
                        <div className="font-medium text-[var(--color-text)]">
                          {student.name || student.username}
                        </div>
                        <div className="text-xs text-[var(--color-text-muted)]">
                          {student.email || student.username}
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        <Badge variant="secondary">
                          {student.attendanceCount}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={attendanceMap[student.studentId] ?? "present"}
                          onValueChange={(v) =>
                            setAttendanceMap((prev) => ({
                              ...prev,
                              [student.studentId]: v as AttendanceStatus,
                            }))
                          }
                        >
                          <SelectTrigger className="w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="present">
                              {isEn ? "Present" : "حاضر"}
                            </SelectItem>
                            <SelectItem value="absent">
                              {isEn ? "Absent" : "غائب"}
                            </SelectItem>
                            <SelectItem value="late">
                              {isEn ? "Late" : "متأخر"}
                            </SelectItem>
                            <SelectItem value="excused">
                              {isEn ? "Excused" : "بعذر"}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          value={notesMap[student.studentId] ?? ""}
                          onChange={(e) =>
                            setNotesMap((prev) => ({
                              ...prev,
                              [student.studentId]: e.target.value,
                            }))
                          }
                          placeholder={
                            isEn ? "Optional note..." : "ملاحظة متابعة..."
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
