"use client";

import React, { useState, useEffect } from "react";
import {
  GraduationCap,
  Search,
  Plus,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  Award,
  Layers,
  BookOpen,
  Filter,
  UserCheck,
  UserPlus,
  AlertCircle,
  X,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Input } from "@/components/ui";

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

export function StudentsManager() {
  const [activeTab, setActiveTab] = useState<"students" | "attendance">("students");
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [attendances, setAttendances] = useState<AttendanceItem[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Enroll modal
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [selectedStudentForEnroll, setSelectedStudentForEnroll] = useState<StudentItem | null>(null);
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

  async function handleEnrollStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudentForEnroll || !selectedCourseId) return;

    try {
      const res = await fetch("/api/institution/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudentForEnroll.userId,
          courseId: Number(selectedCourseId),
          batchId: selectedBatchId ? Number(selectedBatchId) : undefined,
        }),
      });

      if (res.ok) {
        setIsEnrollModalOpen(false);
        setSelectedStudentForEnroll(null);
        setSelectedCourseId("");
        setSelectedBatchId("");
        fetchStudents();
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
          batchId: attendanceForm.batchId ? Number(attendanceForm.batchId) : undefined,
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

  const selectedCourseBatches = courses.find((c) => String(c.id) === selectedCourseId)?.batches || [];

  return (
    <div className="space-y-6">
      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("students")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "students"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <GraduationCap className="h-4 w-4" />
          قائمة الطلاب والتقدم الأكاديمي ({students.length})
        </button>
        <button
          onClick={() => setActiveTab("attendance")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "attendance"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Calendar className="h-4 w-4" />
          سجلات الحضور والغياب ({attendances.length})
        </button>
      </div>

      {activeTab === "students" && (
        <div className="space-y-4">
          {/* Top Search bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="ابحث عن طالب بالاسم أو الرقم الأكاديمي أو التخصص..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9 bg-slate-50 border-slate-200"
              />
            </div>
          </div>

          {/* Students List */}
          {loading ? (
            <div className="p-12 text-center text-slate-500">جاري تحميل بيانات الطلاب...</div>
          ) : filteredStudents.length === 0 ? (
            <Card className="p-12 text-center text-slate-500 border-dashed">
              <GraduationCap className="mx-auto h-12 w-12 text-slate-300 mb-3" />
              <h3 className="text-base font-bold text-slate-700">لا يوجد طلاب مسجلون حالياً</h3>
              <p className="text-xs text-slate-400 mt-1">الطلاب المنضمون لمؤسستك سيظهرون هنا تلقائياً.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredStudents.map((student) => (
                <Card key={student.userId} className="border-slate-200 bg-white shadow-sm hover:shadow transition-all">
                  <CardContent className="p-5">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      {/* Student info */}
                      <div className="flex items-start gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-800 font-bold text-base shrink-0">
                          {student.name ? student.name[0] : "ط"}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900">{student.name}</h3>
                            {student.academicId && (
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono font-semibold text-slate-700 border border-slate-200">
                                {student.academicId}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span>التخصص: <strong className="text-slate-700">{student.major || "غير محدد"}</strong></span>
                            <span>•</span>
                            <span>المستوى: <strong className="text-slate-700">{student.academicLevel || "غير محدد"}</strong></span>
                            <span>•</span>
                            <span>الهاتف: {student.phoneNumber || "—"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Action */}
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedStudentForEnroll(student);
                            setIsEnrollModalOpen(true);
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs"
                        >
                          <UserPlus className="ml-1.5 h-3.5 w-3.5" />
                          ربط بدورة جديدة
                        </Button>
                      </div>
                    </div>

                    {/* Enrolled Courses Accordion / List */}
                    {student.enrollments.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-slate-100">
                        <h4 className="text-xs font-bold text-slate-600 mb-2 flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                          الدورات المسجلة ({student.enrollments.length}):
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {student.enrollments.map((enr) => (
                            <div
                              key={enr.id}
                              className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-1">
                                <p className="font-bold text-slate-800">{enr.courseTitle}</p>
                                <p className="text-[11px] text-slate-500">
                                  الشعبة: <span className="font-semibold">{enr.batchName}</span> | الرسوم:{" "}
                                  <span className={enr.paymentStatus === "paid" ? "text-emerald-600 font-bold" : "text-amber-600 font-bold"}>
                                    {enr.paymentStatus === "paid" ? "مسددة" : "معلقة"}
                                  </span>
                                </p>
                                <div className="flex items-center gap-2 text-[11px] text-slate-600">
                                  <span>الإنجاز: {enr.completionRate}%</span>
                                  {enr.finalGrade !== null && (
                                    <span>• الدرجة: <strong className="text-blue-700">{enr.finalGrade} / 100</strong></span>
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
                                className="text-xs h-7 bg-white text-slate-700"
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

      {/* Attendance Tab */}
      {activeTab === "attendance" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">سجل رصد الحضور والغياب</h3>
              <p className="text-xs text-slate-500">متابعة حضور الطلاب اليومي للشعب والمحاضرات</p>
            </div>
            <Button
              onClick={() => setIsAttendanceModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              <Plus className="ml-1 h-3.5 w-3.5" />
              تسجيل حضور طالب
            </Button>
          </div>

          <Card className="border-slate-200 bg-white overflow-hidden shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">اسم الطالب</th>
                  <th className="p-3">الشعبة / المجموعة</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">حالة الحضور</th>
                  <th className="p-3">الملاحظات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {attendances.length > 0 ? (
                  attendances.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-bold text-slate-900">
                        {att.student?.user?.name || att.student?.user?.username}
                      </td>
                      <td className="p-3">{att.batch?.name || "عام"}</td>
                      <td className="p-3 text-slate-600">
                        {new Date(att.date).toLocaleDateString("ar-EG")}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={`text-xs ${
                            att.status === "present"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : att.status === "absent"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {att.status === "present" ? "حاضر" : att.status === "absent" ? "غائب" : att.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-slate-500">{att.notes || "—"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      لا توجد سجلات حضور مسجلة حتى الآن.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Modal: Enroll Student into Course / Batch */}
      {isEnrollModalOpen && selectedStudentForEnroll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                ربط الطالب بدورة ومجموعة
              </h3>
              <button onClick={() => setIsEnrollModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEnrollStudent} className="space-y-4">
              <div className="bg-blue-50 p-3 rounded-lg text-xs text-blue-900">
                الطالب المحدد: <strong>{selectedStudentForEnroll.name}</strong>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">اختر الدورة التدريبية *</label>
                <select
                  required
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setSelectedBatchId("");
                  }}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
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
                <label className="text-xs font-semibold text-slate-700">اختر الشعبة / المجموعة (اختياري)</label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                >
                  <option value="">الشعبة العامة (بدون تخصيص شعبة)</option>
                  {selectedCourseBatches.map((b: any) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.scheduleDays || "مواعيد مرنة"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsEnrollModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  تأكيد الربط والتسجيل
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Attendance */}
      {isAttendanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">تسجيل حضور طالب</h3>
              <button onClick={() => setIsAttendanceModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordAttendance} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الطالب *</label>
                <select
                  required
                  value={attendanceForm.studentId}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, studentId: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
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
                <label className="text-xs font-semibold text-slate-700">التاريخ *</label>
                <Input
                  type="date"
                  required
                  value={attendanceForm.date}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, date: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">حالة الحضور *</label>
                <select
                  value={attendanceForm.status}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, status: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                >
                  <option value="present">حاضر (Present)</option>
                  <option value="absent">غائب (Absent)</option>
                  <option value="late">متأخر (Late)</option>
                  <option value="excused">معذور (Excused)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">ملاحظات إضافية</label>
                <Input
                  placeholder="ملاحظات الحضور..."
                  value={attendanceForm.notes}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, notes: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAttendanceModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  حفظ سجل الحضور
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update Progress / Grade */}
      {editingEnrollment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                تحديث نتيجة وتقدم الطالب
              </h3>
              <button onClick={() => setEditingEnrollment(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateProgress} className="space-y-3.5">
              <p className="text-xs text-slate-600 font-semibold bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                الدورة: {editingEnrollment.courseTitle}
              </p>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">نسبة الإنجاز في الدورة (%)</label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={progressForm.completionRate}
                  onChange={(e) => setProgressForm({ ...progressForm, completionRate: Number(e.target.value) })}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الدرجة النهائية (من 100)</label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={progressForm.finalGrade}
                  onChange={(e) => setProgressForm({ ...progressForm, finalGrade: Number(e.target.value) })}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">حالة سداد الرسوم</label>
                <select
                  value={progressForm.paymentStatus}
                  onChange={(e) => setProgressForm({ ...progressForm, paymentStatus: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                >
                  <option value="paid">مسددة بالكامل (Paid)</option>
                  <option value="partial">سداد جزئي (Partial)</option>
                  <option value="pending">معلقة (Pending)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditingEnrollment(null)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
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
