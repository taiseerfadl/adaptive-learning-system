"use client";

import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Plus,
  Search,
  Filter,
  Users,
  Clock,
  Layers,
  Edit3,
  Trash2,
  Calendar,
  CheckCircle,
  AlertCircle,
  Eye,
  DollarSign,
  MapPin,
  X,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Input } from "@/components/ui";

interface Batch {
  id: number;
  name: string;
  code?: string | null;
  capacity: number;
  scheduleDays?: string | null;
  scheduleTime?: string | null;
  room?: string | null;
  status: string;
  instructor?: {
    user?: { name?: string | null };
  } | null;
  _count?: { enrollments?: number };
}

interface CourseItem {
  id: number;
  title: string;
  code?: string | null;
  description: string;
  durationHours?: number | null;
  durationWeeks?: number | null;
  price: number;
  priceType: string;
  status: string;
  level?: string | null;
  instructor?: {
    userId: number;
    user?: { name?: string | null };
  } | null;
  batches?: Batch[];
  _count?: {
    enrollments?: number;
    batches?: number;
  };
}

export function CoursesManager() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [trainers, setTrainers] = useState<any[]>([]);

  // Modals state
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [selectedCourseForBatches, setSelectedCourseForBatches] = useState<CourseItem | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);

  // Course Form
  const [courseForm, setCourseForm] = useState({
    title: "",
    code: "",
    description: "",
    durationHours: 60,
    durationWeeks: 6,
    price: 200,
    priceType: "paid",
    status: "published",
    level: "جميع المستويات",
    instructorId: "",
  });

  // Batch Form
  const [batchForm, setBatchForm] = useState({
    name: "",
    code: "",
    capacity: 25,
    instructorId: "",
    scheduleDays: "الأحد، الثلاثاء، الخميس",
    scheduleTime: "09:00 - 11:30",
    room: "معمل الحاسوب (1)",
    status: "active",
  });

  useEffect(() => {
    fetchCourses();
    fetchTrainers();
  }, [statusFilter]);

  async function fetchCourses() {
    try {
      setLoading(true);
      const url = statusFilter !== "all"
        ? `/api/courses?status=${statusFilter}`
        : `/api/courses`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setCourses(data.courses);
      }
    } catch (err) {
      console.error("Error fetching courses:", err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchTrainers() {
    try {
      const res = await fetch("/api/institution/trainers");
      const data = await res.json();
      if (data.success) {
        setTrainers(data.trainers);
      }
    } catch (err) {
      console.error("Error fetching trainers:", err);
    }
  }

  const filteredCourses = courses.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      (c.code && c.code.toLowerCase().includes(q)) ||
      c.description.toLowerCase().includes(q)
    );
  });

  function openCreateCourseModal() {
    setEditingCourse(null);
    setCourseForm({
      title: "",
      code: "",
      description: "",
      durationHours: 60,
      durationWeeks: 6,
      price: 200,
      priceType: "paid",
      status: "published",
      level: "جميع المستويات",
      instructorId: trainers[0]?.userId ? String(trainers[0].userId) : "",
    });
    setIsCourseModalOpen(true);
  }

  function openEditCourseModal(course: CourseItem) {
    setEditingCourse(course);
    setCourseForm({
      title: course.title,
      code: course.code || "",
      description: course.description || "",
      durationHours: course.durationHours || 60,
      durationWeeks: course.durationWeeks || 6,
      price: course.price || 0,
      priceType: course.priceType || "paid",
      status: course.status || "published",
      level: course.level || "جميع المستويات",
      instructorId: course.instructor?.userId ? String(course.instructor.userId) : "",
    });
    setIsCourseModalOpen(true);
  }

  async function handleSaveCourse(e: React.FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        title: courseForm.title,
        code: courseForm.code || null,
        description: courseForm.description,
        durationHours: Number(courseForm.durationHours),
        durationWeeks: Number(courseForm.durationWeeks),
        price: courseForm.priceType === "free" ? 0 : Number(courseForm.price),
        priceType: courseForm.priceType,
        status: courseForm.status,
        level: courseForm.level,
        instructorId: courseForm.instructorId ? Number(courseForm.instructorId) : null,
      };

      if (editingCourse) {
        const res = await fetch(`/api/courses/${editingCourse.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          setIsCourseModalOpen(false);
          fetchCourses();
        }
      } else {
        const res = await fetch("/api/courses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          setIsCourseModalOpen(false);
          fetchCourses();
        }
      }
    } catch (err) {
      console.error("Save course error:", err);
    }
  }

  async function handleDeleteCourse(id: number) {
    if (!confirm("هل أنت متأكد من حذف هذه الدورة وكافة المجموعات المرتبطة بها؟")) return;
    try {
      const res = await fetch(`/api/courses/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchCourses();
        if (selectedCourseForBatches?.id === id) {
          setSelectedCourseForBatches(null);
        }
      }
    } catch (err) {
      console.error("Delete course error:", err);
    }
  }

  async function handleSaveBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseForBatches) return;
    try {
      const res = await fetch(`/api/courses/${selectedCourseForBatches.id}/batches`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: batchForm.name,
          code: batchForm.code || null,
          capacity: Number(batchForm.capacity),
          instructorId: batchForm.instructorId ? Number(batchForm.instructorId) : null,
          scheduleDays: batchForm.scheduleDays,
          scheduleTime: batchForm.scheduleTime,
          room: batchForm.room,
          status: batchForm.status,
        }),
      });

      if (res.ok) {
        setIsBatchModalOpen(false);
        setBatchForm({
          name: "",
          code: "",
          capacity: 25,
          instructorId: "",
          scheduleDays: "الأحد، الثلاثاء، الخميس",
          scheduleTime: "09:00 - 11:30",
          room: "معمل الحاسوب (1)",
          status: "active",
        });
        // Refresh courses to update batch count
        await fetchCourses();
        // Update selected course details
        const refreshedRes = await fetch(`/api/courses/${selectedCourseForBatches.id}`);
        const refreshedData = await refreshedRes.json();
        if (refreshedData.success) {
          setSelectedCourseForBatches(refreshedData.course);
        }
      }
    } catch (err) {
      console.error("Save batch error:", err);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-1 items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="ابحث عن دورة بالاسم أو الكود..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 bg-slate-50 border-slate-200"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="all">كافة الحالات</option>
              <option value="published">منشورة</option>
              <option value="draft">مسودة</option>
              <option value="archived">مؤرشفة</option>
            </select>
          </div>
        </div>
        <Button
          onClick={openCreateCourseModal}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm"
        >
          <Plus className="ml-1.5 h-4 w-4" />
          إضافة دورة جديدة
        </Button>
      </div>

      {/* Courses List */}
      {loading ? (
        <div className="p-12 text-center text-slate-500">جاري تحميل الدورات...</div>
      ) : filteredCourses.length === 0 ? (
        <Card className="p-12 text-center text-slate-500 border-dashed">
          <BookOpen className="mx-auto h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-base font-bold text-slate-700">لا توجد دورات مطابقة</h3>
          <p className="text-xs text-slate-400 mt-1">ابدأ بإنشاء دورة تدريبية جديدة وإضافة الشعب التابعة لها.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <Card
              key={course.id}
              className="border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <CardHeader className="pb-3 border-b border-slate-100">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    {course.code && (
                      <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {course.code}
                      </span>
                    )}
                    <CardTitle className="text-base font-bold text-slate-900 leading-snug">
                      {course.title}
                    </CardTitle>
                  </div>
                  <Badge
                    variant="outline"
                    className={`text-xs ${
                      course.status === "published"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {course.status === "published" ? "منشورة" : "مسودة"}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="pt-3 pb-4 space-y-4 flex-1">
                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {course.description}
                </p>

                {/* Details Pills */}
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-blue-600" />
                    <span>{course.durationHours || 0} ساعة ({course.durationWeeks || 0} أسابيع)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="font-bold text-slate-900">
                      {course.priceType === "free" ? "مجانية" : `$${course.price}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-indigo-600" />
                    <span>{course._count?.enrollments || 0} طالب مسجل</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-amber-600" />
                    <span>{course._count?.batches || 0} شعبة / مجموعة</span>
                  </div>
                </div>

                {course.instructor?.user?.name && (
                  <p className="text-xs text-slate-500">
                    المدرب المسؤول: <span className="font-semibold text-slate-800">{course.instructor.user.name}</span>
                  </p>
                )}
              </CardContent>

              {/* Action Buttons */}
              <div className="p-3 bg-slate-50/70 border-t border-slate-100 rounded-b-xl flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedCourseForBatches(course)}
                  className="text-xs bg-white text-blue-700 border-blue-200 hover:bg-blue-50 font-semibold"
                >
                  <Layers className="ml-1 h-3.5 w-3.5" />
                  الشعب ({course._count?.batches || 0})
                </Button>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditCourseModal(course)}
                    className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600"
                    title="تعديل الدورة"
                  >
                    <Edit3 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteCourse(course.id)}
                    className="h-8 w-8 p-0 text-slate-600 hover:text-rose-600"
                    title="حذف الدورة"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal: Create or Edit Course */}
      {isCourseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingCourse ? "تعديل بيانات الدورة" : "إنشاء دورة تدريبية جديدة"}
              </h3>
              <button
                onClick={() => setIsCourseModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-slate-700">عنوان الدورة *</label>
                  <Input
                    required
                    value={courseForm.title}
                    onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                    placeholder="مثال: دبلوم تطوير تطبيقات الويب الشامل"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">رمز / كود الدورة</label>
                  <Input
                    value={courseForm.code}
                    onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                    placeholder="CS-101"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">وصف الدورة *</label>
                <textarea
                  required
                  rows={3}
                  value={courseForm.description}
                  onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                  placeholder="اكتب نبذة عن الدورة ومحتواها..."
                  className="w-full rounded-md border border-slate-200 p-2.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">مدة الدورة (بالساعات)</label>
                  <Input
                    type="number"
                    value={courseForm.durationHours}
                    onChange={(e) => setCourseForm({ ...courseForm, durationHours: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">مدة الدورة (بالأسابيع)</label>
                  <Input
                    type="number"
                    value={courseForm.durationWeeks}
                    onChange={(e) => setCourseForm({ ...courseForm, durationWeeks: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">نوع السعر</label>
                  <select
                    value={courseForm.priceType}
                    onChange={(e) => setCourseForm({ ...courseForm, priceType: e.target.value })}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                  >
                    <option value="paid">مدفوعة</option>
                    <option value="free">مجانية</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">السعر ($)</label>
                  <Input
                    type="number"
                    disabled={courseForm.priceType === "free"}
                    value={courseForm.price}
                    onChange={(e) => setCourseForm({ ...courseForm, price: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">المدرب المسؤول</label>
                  <select
                    value={courseForm.instructorId}
                    onChange={(e) => setCourseForm({ ...courseForm, instructorId: e.target.value })}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                  >
                    <option value="">بدون تحديد</option>
                    {trainers.map((t) => (
                      <option key={t.userId} value={t.userId}>
                        {t.name} ({t.academicId || `ID: ${t.userId}`})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">حالة النشر</label>
                  <select
                    value={courseForm.status}
                    onChange={(e) => setCourseForm({ ...courseForm, status: e.target.value })}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                  >
                    <option value="published">منشورة ومتاحة للتسجيل</option>
                    <option value="draft">مسودة داخلية</option>
                    <option value="archived">مؤرشفة</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCourseModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  {editingCourse ? "حفظ التعديلات" : "إنشاء الدورة"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal / Slide-over: Manage Batches for Course */}
      {selectedCourseForBatches && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  إدارة المجموعات والشُعب
                </h3>
                <p className="text-xs text-slate-500">
                  الدورة: <span className="font-semibold text-blue-700">{selectedCourseForBatches.title}</span>
                </p>
              </div>
              <button
                onClick={() => setSelectedCourseForBatches(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-800">الشعب والمجموعات القائمة</h4>
              <Button
                size="sm"
                onClick={() => setIsBatchModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
              >
                <Plus className="ml-1 h-3.5 w-3.5" />
                إضافة شعبة جديدة
              </Button>
            </div>

            {/* Batches Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-3">اسم الشعبة</th>
                    <th className="p-3">أيام ومواعيد الدوام</th>
                    <th className="p-3">القاعة / المعمل</th>
                    <th className="p-3">المدرب</th>
                    <th className="p-3">السعة والمسجلون</th>
                    <th className="p-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {selectedCourseForBatches.batches && selectedCourseForBatches.batches.length > 0 ? (
                    selectedCourseForBatches.batches.map((batch) => (
                      <tr key={batch.id} className="hover:bg-slate-50/50">
                        <td className="p-3 font-bold text-slate-900">{batch.name}</td>
                        <td className="p-3">
                          <div>{batch.scheduleDays || "—"}</div>
                          <div className="text-[11px] text-slate-400">{batch.scheduleTime}</div>
                        </td>
                        <td className="p-3">{batch.room || "—"}</td>
                        <td className="p-3 font-medium">
                          {batch.instructor?.user?.name || "غير محدد"}
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-blue-700">
                            {batch._count?.enrollments || 0}
                          </span>
                          <span className="text-slate-400"> / {batch.capacity}</span>
                        </td>
                        <td className="p-3">
                          <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                            {batch.status === "active" ? "نشطة" : batch.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-400">
                        لا توجد شعب منشأة لهذه الدورة حتى الآن.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Modal: Add New Batch */}
      {isBatchModalOpen && selectedCourseForBatches && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">إضافة شعبة ومجموعة جديدة</h3>
              <button
                onClick={() => setIsBatchModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBatch} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">اسم المجموعة / الشعبة *</label>
                <Input
                  required
                  placeholder="مثال: الشعبة الأولى - صباحي"
                  value={batchForm.name}
                  onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">رمز الشعبة</label>
                  <Input
                    placeholder="GRP-01"
                    value={batchForm.code}
                    onChange={(e) => setBatchForm({ ...batchForm, code: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">السعة الاستيعابية</label>
                  <Input
                    type="number"
                    value={batchForm.capacity}
                    onChange={(e) => setBatchForm({ ...batchForm, capacity: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">المدرب المشرف</label>
                <select
                  value={batchForm.instructorId}
                  onChange={(e) => setBatchForm({ ...batchForm, instructorId: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                >
                  <option value="">اختر المدرب...</option>
                  {trainers.map((t) => (
                    <option key={t.userId} value={t.userId}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">أيام الدوام الأسبوعية</label>
                <Input
                  placeholder="مثال: الأحد، الثلاثاء، الخميس"
                  value={batchForm.scheduleDays}
                  onChange={(e) => setBatchForm({ ...batchForm, scheduleDays: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">التوقيت</label>
                  <Input
                    placeholder="09:00 - 11:30"
                    value={batchForm.scheduleTime}
                    onChange={(e) => setBatchForm({ ...batchForm, scheduleTime: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">القاعة / المعمل</label>
                  <Input
                    placeholder="معمل (1)"
                    value={batchForm.room}
                    onChange={(e) => setBatchForm({ ...batchForm, room: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsBatchModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  حفظ الشعبة
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
