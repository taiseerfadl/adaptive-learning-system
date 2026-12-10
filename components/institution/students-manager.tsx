"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  GraduationCap,
  Plus,
  BookOpen,
  UserPlus,
  UserCheck,
  CheckCircle2,
  ArrowUpRight,
  X,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Input,
  SearchInput,
} from "@/components/ui";

interface StudentItem {
  userId: number;
  name: string;
  username: string;
  email: string | null;
  phoneNumber: string | null;
  academicId: string | null;
  major: string | null;
  academicLevel: string | null;
  registeredAt: string;
  enrollmentsCount: number;
  activeCourses: string[];
  enrollments: Array<{
    id: number;
    courseId: number;
    courseTitle: string;
    batchName: string;
    status: string;
    completionRate: number;
    finalGrade: number | null;
    paymentStatus: string;
  }>;
}

interface AttendanceItem {
  id: number;
  date: string;
  status: string;
  notes?: string | null;
  student: {
    user: { name: string; username: string };
  };
  batch?: {
    name: string;
    code?: string;
  };
}

interface PendingJoinRequest {
  id: number;
  applicantName: string;
  applicantEmail?: string | null;
  applicantPhone?: string | null;
  status: string;
  createdAt: string;
  course?: { title: string; code?: string | null };
  batch?: { name: string } | null;
}

const fieldClass =
  "w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-2 text-xs text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary-500)]";

function StudentsManagerInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "students";

  const [students, setStudents] = useState<StudentItem[]>([]);
  const [attendances, setAttendances] = useState<AttendanceItem[]>([]);
  const [joinRequests, setJoinRequests] = useState<PendingJoinRequest[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Enroll modal / inline state
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedStudentForEnroll, setSelectedStudentForEnroll] =
    useState<StudentItem | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState("");

  // Attendance recording modal
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [attendanceForm, setAttendanceForm] = useState({
    studentId: "",
    batchId: "",
    date: new Date().toISOString().split("T")[0],
    status: "present",
    notes: "",
  });

  // Progress update modal
  const [editingEnrollment, setEditingEnrollment] = useState<any | null>(null);
  const [progressForm, setProgressForm] = useState({
    completionRate: 0,
    finalGrade: 0,
    paymentStatus: "paid",
  });

  useEffect(() => {
    fetchStudents();
    fetchCourses();
    fetchAttendances();
    fetchJoinRequests();
  }, []);

  async function fetchStudents() {
    try {
      setLoading(true);
      const res = await fetch("/api/institution/students");
      const data = await res.json();
      if (data.success) {
        setStudents(data.students);
      }
    } catch (err) {
      console.error("Error fetching students:", err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchCourses() {
    try {
      const res = await fetch("/api/courses");
      const data = await res.json();
      if (data.success) {
        setCourses(data.courses);
      }
    } catch (err) {
      console.error("Error fetching courses:", err);
    }
  }

  async function fetchAttendances() {
    try {
      const res = await fetch("/api/institution/students/attendance");
      const data = await res.json();
      if (data.success) {
        setAttendances(data.attendances);
      }
    } catch (err) {
      console.error("Error fetching attendances:", err);
    }
  }

  async function fetchJoinRequests() {
    try {
      const res = await fetch("/api/institution/crm/requests?status=pending");
      const data = await res.json();
      if (data.success) {
        setJoinRequests(data.requests);
      }
    } catch (err) {
      console.error("Error fetching join requests:", err);
    }
  }

  const filteredStudents = students.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (s.name && s.name.toLowerCase().includes(q)) ||
      (s.academicId && s.academicId.toLowerCase().includes(q)) ||
      (s.major && s.major.toLowerCase().includes(q)) ||
      (s.email && s.email.toLowerCase().includes(q))
    );
  });

  async function handleEnrollStudent(
    e: React.FormEvent,
    redirectToList = false,
  ) {
    e.preventDefault();
    const targetStudentId =
      selectedStudentForEnroll?.userId || Number(selectedStudentId);
    if (!targetStudentId || !selectedCourseId) return;

    try {
      const res = await fetch("/api/institution/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: targetStudentId,
          courseId: Number(selectedCourseId),
          batchId: selectedBatchId ? Number(selectedBatchId) : undefined,
        }),
      });

      if (res.ok) {
        setIsEnrollModalOpen(false);
        setSelectedStudentForEnroll(null);
        setSelectedStudentId("");
        setSelectedCourseId("");
        setSelectedBatchId("");
        setFeedback("تم ربط الطالب بالدورة التدريبية بنجاح.");
        setTimeout(() => setFeedback(null), 3500);
        await fetchStudents();
        if (redirectToList) {
          router.push("/institution/students");
        }
      }
    } catch (err) {
      console.error("Enroll error:", err);
    }
  }

  async function handleRecordAttendance(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/institution/students/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: Number(attendanceForm.studentId),
          batchId: attendanceForm.batchId
            ? Number(attendanceForm.batchId)
            : undefined,
          date: attendanceForm.date,
          status: attendanceForm.status,
          notes: attendanceForm.notes,
        }),
      });

      if (res.ok) {
        setIsAttendanceModalOpen(false);
        setAttendanceForm({
          studentId: "",
          batchId: "",
          date: new Date().toISOString().split("T")[0],
          status: "present",
          notes: "",
        });
        fetchAttendances();
      }
    } catch (err) {
      console.error("Record attendance error:", err);
    }
  }

  async function handleUpdateProgress(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEnrollment) return;

    try {
      const res = await fetch("/api/institution/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollmentId: editingEnrollment.id,
          completionRate: Number(progressForm.completionRate),
          finalGrade: Number(progressForm.finalGrade),
          paymentStatus: progressForm.paymentStatus,
        }),
      });

      if (res.ok) {
        setEditingEnrollment(null);
        fetchStudents();
      }
    } catch (err) {
      console.error("Update progress error:", err);
    }
  }

  async function handleApproveJoinRequest(requestId: number) {
    try {
      const res = await fetch("/api/institution/crm/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId,
          status: "approved",
          notes: "تم اعتماد انضمام الطالب من قسم شؤون الطلاب.",
        }),
      });
      if (res.ok) {
        setFeedback("تم قبول طلب الانضمام وتسجيل الطالب في الدورة بنجاح.");
        setTimeout(() => setFeedback(null), 3500);
        fetchJoinRequests();
        fetchStudents();
      }
    } catch (err) {
      console.error("Approve join request error:", err);
    }
  }

  const selectedCourseBatches =
    courses.find((c) => String(c.id) === selectedCourseId)?.batches || [];

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-[var(--color-success-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-success)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* TAB 1: Students Directory */}
      {activeTab === "students" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              placeholder="ابحث عن طالب بالاسم أو الرقم الأكاديمي أو التخصص..."
              value={search}
              onChange={setSearch}
              className="w-full max-w-md [&_input]:bg-[var(--color-bg-soft)]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[var(--color-bg-soft)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                إجمالي الطلاب: {students.length}
              </span>
              <Link href="/institution/students?tab=enroll">
                <Button size="sm" className="text-xs">
                  <UserPlus className="me-1.5 h-3.5 w-3.5" />
                  تسجيل طالب بدورة
                </Button>
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
              جاري تحميل بيانات الطلاب...
            </div>
          ) : filteredStudents.length === 0 ? (
            <Card className="border-dashed p-12 text-center shadow-none">
              <GraduationCap className="mx-auto mb-3 h-12 w-12 text-[var(--color-text-muted)] opacity-50" />
              <h3 className="text-base font-bold text-[var(--color-text)]">
                لا يوجد طلاب مسجلون حالياً
              </h3>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                الطلاب المنضمون لمؤسستك سيظهرون هنا تلقائياً.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredStudents.map((student) => (
                <Card
                  key={student.userId}
                  className="shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-primary-border)]"
                >
                  <CardContent className="p-5 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex items-start gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-base font-bold text-[var(--color-primary-500)]">
                          {student.name ? student.name[0] : "ط"}
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[var(--color-text)]">
                              {student.name}
                            </h3>
                            {student.academicId && (
                              <span className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-text-secondary)]">
                                {student.academicId}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-muted)]">
                            <span>
                              التخصص:{" "}
                              <strong className="text-[var(--color-text-secondary)]">
                                {student.major || "غير محدد"}
                              </strong>
                            </span>
                            <span>•</span>
                            <span>
                              المستوى:{" "}
                              <strong className="text-[var(--color-text-secondary)]">
                                {student.academicLevel || "غير محدد"}
                              </strong>
                            </span>
                            <span>•</span>
                            <span>الهاتف: {student.phoneNumber || "—"}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedStudentForEnroll(student);
                            setIsEnrollModalOpen(true);
                          }}
                          className="text-xs font-semibold"
                        >
                          <UserPlus className="me-1.5 h-3.5 w-3.5" />
                          ربط بدورة جديدة
                        </Button>
                      </div>
                    </div>

                    {student.enrollments.length > 0 && (
                      <div className="mt-4 border-t border-[var(--color-border)] pt-4">
                        <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[var(--color-text-secondary)]">
                          <BookOpen className="h-3.5 w-3.5 text-[var(--color-primary-500)]" />
                          الدورات المسجلة ({student.enrollments.length}):
                        </h4>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {student.enrollments.map((enr) => (
                            <div
                              key={enr.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-xs"
                            >
                              <div className="space-y-1">
                                <p className="font-bold text-[var(--color-text)]">
                                  {enr.courseTitle}
                                </p>
                                <p className="text-[11px] text-[var(--color-text-muted)]">
                                  الشعبة:{" "}
                                  <span className="font-semibold text-[var(--color-text-secondary)]">
                                    {enr.batchName}
                                  </span>{" "}
                                  | الرسوم:{" "}
                                  <span
                                    className={
                                      enr.paymentStatus === "paid"
                                        ? "font-bold text-[var(--color-success)]"
                                        : "font-bold text-[var(--color-warning)]"
                                    }
                                  >
                                    {enr.paymentStatus === "paid"
                                      ? "مسددة"
                                      : "معلقة"}
                                  </span>
                                </p>
                                <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-secondary)]">
                                  <span>الإنجاز: {enr.completionRate}%</span>
                                  {enr.finalGrade !== null && (
                                    <span>
                                      • الدرجة:{" "}
                                      <strong className="text-[var(--color-primary-500)]">
                                        {enr.finalGrade} / 100
                                      </strong>
                                    </span>
                                  )}
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditingEnrollment(enr);
                                  setProgressForm({
                                    completionRate: enr.completionRate,
                                    finalGrade: enr.finalGrade ?? 0,
                                    paymentStatus: enr.paymentStatus,
                                  });
                                }}
                                className="h-8 text-xs"
                              >
                                تحديث النتيجة
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Enroll Student Inline */}
      {activeTab === "enroll" && (
        <Card className="mx-auto max-w-2xl shadow-[var(--shadow-sm)]">
          <CardHeader className="p-6 sm:p-6">
            <CardTitle className="text-lg">
              تسجيل وربط طالب بدورة تدريبية
            </CardTitle>
            <p className="text-xs text-[var(--color-text-muted)]">
              اختر الطالب والدورة والشعبة الدراسية لتثبيت التسجيل الفوري في النظام.
            </p>
          </CardHeader>
          <CardContent className="p-6 pt-5 sm:p-6 sm:pt-5">
            <form
              onSubmit={(e) => handleEnrollStudent(e, true)}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  اختر الطالب *
                </label>
                <select
                  required
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className={fieldClass}
                >
                  <option value="">حدد الطالب...</option>
                  {students.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.name} ({s.academicId || `ID: ${s.userId}`})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  اختر الدورة التدريبية *
                </label>
                <select
                  required
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setSelectedBatchId("");
                  }}
                  className={fieldClass}
                >
                  <option value="">حدد الدورة...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.code || "بدون كود"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  اختر الشعبة / المجموعة (اختياري)
                </label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className={fieldClass}
                >
                  <option value="">الشعبة العامة (بدون تخصيص شعبة)</option>
                  {selectedCourseBatches.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.scheduleDays || "مواعيد مرنة"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                <Link href="/institution/students">
                  <Button type="button" variant="outline">
                    إلغاء
                  </Button>
                </Link>
                <Button type="submit">تأكيد الربط والتسجيل</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: Attendance */}
      {activeTab === "attendance" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                سجل رصد الحضور والغياب
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                متابعة حضور الطلاب اليومي للشعب والمحاضرات
              </p>
            </div>
            <Button
              onClick={() => setIsAttendanceModalOpen(true)}
              className="text-xs font-bold"
            >
              <Plus className="me-1.5 h-3.5 w-3.5" />
              تسجيل حضور طالب
            </Button>
          </div>

          <Card className="overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="p-3.5">اسم الطالب</th>
                    <th className="p-3.5">الشعبة / المجموعة</th>
                    <th className="p-3.5">التاريخ</th>
                    <th className="p-3.5">حالة الحضور</th>
                    <th className="p-3.5">الملاحظات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                  {attendances.length > 0 ? (
                    attendances.map((att) => (
                      <tr
                        key={att.id}
                        className="hover:bg-[var(--color-bg-soft)]/50"
                      >
                        <td className="p-3.5 font-bold text-[var(--color-text)]">
                          {att.student?.user?.name || att.student?.user?.username}
                        </td>
                        <td className="p-3.5">{att.batch?.name || "عام"}</td>
                        <td className="p-3.5">
                          {new Date(att.date).toLocaleDateString("ar-EG")}
                        </td>
                        <td className="p-3.5">
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              att.status === "present"
                                ? "border-emerald-500/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                                : att.status === "absent"
                                  ? "border-rose-500/30 bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                                  : "border-amber-500/30 bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
                            }`}
                          >
                            {att.status === "present"
                              ? "حاضر"
                              : att.status === "absent"
                                ? "غائب"
                                : att.status}
                          </Badge>
                        </td>
                        <td className="p-3.5 text-[var(--color-text-muted)]">
                          {att.notes || "—"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-8 text-center text-[var(--color-text-muted)]"
                      >
                        لا توجد سجلات حضور مسجلة حتى الآن.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: Pending Join Requests */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                طلبات انضمام الطلاب المعلقة ({joinRequests.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                اعتماد مباشر لطلبات التسجيل الواردة من الطلاب وربطهم بالدورات
              </p>
            </div>
            <Link href="/institution/crm">
              <Button variant="outline" size="sm" className="text-xs">
                إدارة كافة الطلبات في CRM
                <ArrowUpRight className="ms-1 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          {joinRequests.length === 0 ? (
            <Card className="border-dashed p-10 text-center shadow-none">
              <UserCheck className="mx-auto mb-3 h-10 w-10 text-[var(--color-success)] opacity-80" />
              <p className="text-sm font-bold text-[var(--color-text)]">
                لا توجد طلبات انضمام معلقة حالياً
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {joinRequests.map((req) => (
                <Card key={req.id} className="shadow-[var(--shadow-sm)]">
                  <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-[var(--color-text)]">
                          {req.applicantName}
                        </h4>
                        <Badge
                          variant="outline"
                          className="border-amber-500/30 bg-[var(--color-warning-soft)] text-[11px] text-[var(--color-warning)]"
                        >
                          قيد الانتظار
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        الدورة: <strong>{req.course?.title || "—"}</strong>
                        {req.batch?.name && ` (${req.batch.name})`}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)]">
                        هاتف: {req.applicantPhone || "—"} •{" "}
                        {new Date(req.createdAt).toLocaleDateString("ar-EG")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleApproveJoinRequest(req.id)}
                      className="text-xs font-semibold"
                    >
                      <UserCheck className="me-1.5 h-3.5 w-3.5" />
                      اعتماد وانضمام
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Enroll Student */}
      {isEnrollModalOpen && selectedStudentForEnroll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                ربط الطالب بدورة ومجموعة
              </h3>
              <button
                onClick={() => setIsEnrollModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => handleEnrollStudent(e, false)}
              className="space-y-4"
            >
              <div className="rounded-xl bg-[var(--color-primary-soft)] p-3 text-xs text-[var(--color-text)]">
                الطالب المحدد: <strong>{selectedStudentForEnroll.name}</strong>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  اختر الدورة التدريبية *
                </label>
                <select
                  required
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setSelectedBatchId("");
                  }}
                  className={fieldClass}
                >
                  <option value="">حدد الدورة...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.code || "بدون كود"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  اختر الشعبة / المجموعة (اختياري)
                </label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className={fieldClass}
                >
                  <option value="">الشعبة العامة (بدون تخصيص شعبة)</option>
                  {selectedCourseBatches.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.scheduleDays || "مواعيد مرنة"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEnrollModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  تأكيد الربط والتسجيل
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Attendance */}
      {isAttendanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                تسجيل حضور طالب
              </h3>
              <button
                onClick={() => setIsAttendanceModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordAttendance} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  الطالب *
                </label>
                <select
                  required
                  value={attendanceForm.studentId}
                  onChange={(e) =>
                    setAttendanceForm({
                      ...attendanceForm,
                      studentId: e.target.value,
                    })
                  }
                  className={fieldClass}
                >
                  <option value="">اختر الطالب...</option>
                  {students.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.name} ({s.academicId || `ID: ${s.userId}`})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  التاريخ *
                </label>
                <Input
                  type="date"
                  required
                  value={attendanceForm.date}
                  onChange={(e) =>
                    setAttendanceForm({ ...attendanceForm, date: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  حالة الحضور *
                </label>
                <select
                  value={attendanceForm.status}
                  onChange={(e) =>
                    setAttendanceForm({
                      ...attendanceForm,
                      status: e.target.value,
                    })
                  }
                  className={fieldClass}
                >
                  <option value="present">حاضر (Present)</option>
                  <option value="absent">غائب (Absent)</option>
                  <option value="late">متأخر (Late)</option>
                  <option value="excused">معذور (Excused)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  ملاحظات إضافية
                </label>
                <Input
                  placeholder="ملاحظات الحضور..."
                  value={attendanceForm.notes}
                  onChange={(e) =>
                    setAttendanceForm({
                      ...attendanceForm,
                      notes: e.target.value,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAttendanceModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  حفظ سجل الحضور
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update Progress / Grade */}
      {editingEnrollment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                تحديث نتيجة وتقدم الطالب
              </h3>
              <button
                onClick={() => setEditingEnrollment(null)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateProgress} className="space-y-3.5">
              <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-2.5 text-xs font-semibold text-[var(--color-text)]">
                الدورة: {editingEnrollment.courseTitle}
              </p>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  نسبة الإنجاز في الدورة (%)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={progressForm.completionRate}
                  onChange={(e) =>
                    setProgressForm({
                      ...progressForm,
                      completionRate: Number(e.target.value),
                    })
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  الدرجة النهائية (من 100)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={progressForm.finalGrade}
                  onChange={(e) =>
                    setProgressForm({
                      ...progressForm,
                      finalGrade: Number(e.target.value),
                    })
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  حالة سداد الرسوم
                </label>
                <select
                  value={progressForm.paymentStatus}
                  onChange={(e) =>
                    setProgressForm({
                      ...progressForm,
                      paymentStatus: e.target.value,
                    })
                  }
                  className={fieldClass}
                >
                  <option value="paid">مسددة بالكامل (Paid)</option>
                  <option value="partial">سداد جزئي (Partial)</option>
                  <option value="pending">معلقة (Pending)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingEnrollment(null)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  حفظ النتيجة
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function StudentsManager() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
          جاري تحميل قسم الطلاب...
        </div>
      }
    >
      <StudentsManagerInner />
    </Suspense>
  );
}
