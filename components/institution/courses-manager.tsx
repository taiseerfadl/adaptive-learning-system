"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  Filter,
  Users,
  Clock,
  Layers,
  Edit3,
  Trash2,
  CheckCircle2,
  DollarSign,
  BarChart2,
  ClipboardList,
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

interface RegistrationRequestSummary {
  id: number;
  applicantName: string;
  applicantPhone?: string | null;
  status: string;
  createdAt: string;
  course: { id: number; title: string; code?: string | null };
  batch?: { name: string } | null;
}

const initialCourseForm = {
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
};

const fieldClass =
  "w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-2 text-xs text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary-500)]";

function CoursesManagerInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "all";

  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [requests, setRequests] = useState<RegistrationRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [statusFilter, setStatusFilter] = useState("all");
  const [trainers, setTrainers] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modals state
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [selectedCourseForBatches, setSelectedCourseForBatches] =
    useState<CourseItem | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);

  const [courseForm, setCourseForm] = useState(initialCourseForm);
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
    fetchRequests();
  }, [statusFilter]);

  async function fetchCourses() {
    try {
      setLoading(true);
      const url =
        statusFilter !== "all"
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

  async function fetchRequests() {
    try {
      const res = await fetch("/api/institution/crm/requests");
      const data = await res.json();
      if (data.success) {
        setRequests(data.requests);
      }
    } catch (err) {
      console.error("Error fetching registration requests:", err);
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
      instructorId: course.instructor?.userId
        ? String(course.instructor.userId)
        : "",
    });
    setIsCourseModalOpen(true);
  }

  async function handleSaveCourse(e: React.FormEvent, redirectToList = false) {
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
        instructorId: courseForm.instructorId
          ? Number(courseForm.instructorId)
          : null,
      };

      if (editingCourse && !redirectToList) {
        const res = await fetch(`/api/courses/${editingCourse.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          setIsCourseModalOpen(false);
          setFeedback("تم تحديث بيانات الدورة بنجاح.");
          setTimeout(() => setFeedback(null), 3500);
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
          setCourseForm({
            ...initialCourseForm,
            instructorId: trainers[0]?.userId ? String(trainers[0].userId) : "",
          });
          setFeedback("تم إنشاء الدورة التدريبية الجديدة بنجاح.");
          setTimeout(() => setFeedback(null), 3500);
          await fetchCourses();
          if (redirectToList) {
            router.push("/institution/courses");
          }
        }
      }
    } catch (err) {
      console.error("Save course error:", err);
    }
  }

  async function handleDeleteCourse(id: number) {
    if (
      !confirm(
        "هل أنت متأكد من حذف هذه الدورة وكافة المجموعات المرتبطة بها؟",
      )
    )
      return;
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
      const res = await fetch(
        `/api/courses/${selectedCourseForBatches.id}/batches`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: batchForm.name,
            code: batchForm.code || null,
            capacity: Number(batchForm.capacity),
            instructorId: batchForm.instructorId
              ? Number(batchForm.instructorId)
              : null,
            scheduleDays: batchForm.scheduleDays,
            scheduleTime: batchForm.scheduleTime,
            room: batchForm.room,
            status: batchForm.status,
          }),
        },
      );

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
        await fetchCourses();
        const refreshedRes = await fetch(
          `/api/courses/${selectedCourseForBatches.id}`,
        );
        const refreshedData = await refreshedRes.json();
        if (refreshedData.success) {
          setSelectedCourseForBatches(refreshedData.course);
        }
      }
    } catch (err) {
      console.error("Save batch error:", err);
    }
  }

  // Derived statistics for the stats tab
  const totalCourses = courses.length;
  const publishedCount = courses.filter((c) => c.status === "published").length;
  const draftCount = courses.filter((c) => c.status === "draft").length;
  const totalEnrollments = courses.reduce(
    (sum, c) => sum + (c._count?.enrollments || 0),
    0,
  );
  const totalBatches = courses.reduce(
    (sum, c) => sum + (c._count?.batches || 0),
    0,
  );
  const freeCourses = courses.filter((c) => c.priceType === "free").length;
  const paidCourses = totalCourses - freeCourses;
  const topCourses = [...courses]
    .sort((a, b) => (b._count?.enrollments || 0) - (a._count?.enrollments || 0))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-[var(--color-success-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-success)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* TAB 1: All Courses */}
      {activeTab === "all" && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <SearchInput
                placeholder="ابحث عن دورة بالاسم أو الكود..."
                value={search}
                onChange={setSearch}
                className="w-full max-w-md [&_input]:bg-[var(--color-bg-soft)]"
              />
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-[var(--color-text-muted)]" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={fieldClass}
                >
                  <option value="all">كافة الحالات</option>
                  <option value="published">منشورة</option>
                  <option value="draft">مسودة</option>
                  <option value="archived">مؤرشفة</option>
                </select>
              </div>
            </div>
            <Link href="/institution/courses?tab=create">
              <Button className="w-full sm:w-auto">
                <Plus className="me-1.5 h-4 w-4" />
                إضافة دورة جديدة
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
              جاري تحميل الدورات...
            </div>
          ) : filteredCourses.length === 0 ? (
            <Card className="border-dashed p-12 text-center shadow-none">
              <BookOpen className="mx-auto mb-3 h-12 w-12 text-[var(--color-text-muted)] opacity-50" />
              <h3 className="text-base font-bold text-[var(--color-text)]">
                لا توجد دورات مطابقة
              </h3>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                ابدأ بإنشاء دورة تدريبية جديدة وإضافة الشُعب التابعة لها.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course) => (
                <Card
                  key={course.id}
                  className="flex flex-col justify-between shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-primary-border)] hover:shadow-[var(--shadow-md)]"
                >
                  <CardHeader className="p-5 pb-3.5 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1.5">
                        {course.code && (
                          <span className="inline-block rounded-md border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--color-primary-500)]">
                            {course.code}
                          </span>
                        )}
                        <CardTitle className="text-base font-bold leading-snug">
                          {course.title}
                        </CardTitle>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          course.status === "published"
                            ? "border-emerald-500/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                            : "bg-[var(--color-bg-soft)] text-[var(--color-text-muted)]"
                        }
                      >
                        {course.status === "published" ? "منشورة" : "مسودة"}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="flex-1 space-y-4 p-5 pt-4 sm:p-5 sm:pt-4">
                    <p className="line-clamp-2 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                      {course.description}
                    </p>

                    <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-xs text-[var(--color-text-secondary)]">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-blue-500" />
                        <span>
                          {course.durationHours || 0} ساعة ({course.durationWeeks || 0}{" "}
                          أسابيع)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="font-bold text-[var(--color-text)]">
                          {course.priceType === "free"
                            ? "مجانية"
                            : `$${course.price}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-indigo-500" />
                        <span>{course._count?.enrollments || 0} طالب مسجل</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 text-amber-500" />
                        <span>{course._count?.batches || 0} شعبة</span>
                      </div>
                    </div>

                    {course.instructor?.user?.name && (
                      <p className="text-xs text-[var(--color-text-muted)]">
                        المدرب المسؤول:{" "}
                        <span className="font-semibold text-[var(--color-text)]">
                          {course.instructor.user.name}
                        </span>
                      </p>
                    )}
                  </CardContent>

                  <div className="flex items-center justify-between gap-2 rounded-b-2xl border-t border-[var(--color-border)] bg-[var(--color-bg-soft)]/70 px-5 py-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedCourseForBatches(course)}
                      className="text-xs font-semibold"
                    >
                      <Layers className="me-1.5 h-3.5 w-3.5 text-[var(--color-primary-500)]" />
                      الشعب ({course._count?.batches || 0})
                    </Button>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditCourseModal(course)}
                        className="h-8 w-8 p-0 text-[var(--color-text-muted)] hover:text-[var(--color-primary-500)]"
                        title="تعديل الدورة"
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteCourse(course.id)}
                        className="h-8 w-8 p-0 text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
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
        </div>
      )}

      {/* TAB 2: Create Course inline */}
      {activeTab === "create" && (
        <Card className="mx-auto max-w-3xl shadow-[var(--shadow-sm)]">
          <CardHeader className="p-6 sm:p-6">
            <CardTitle className="text-lg">إنشاء دورة تدريبية جديدة</CardTitle>
            <p className="text-xs text-[var(--color-text-muted)]">
              أدخل البيانات الأساسية للدورة وحدد الرسوم والمدرب المسؤول وحالة النشر.
            </p>
          </CardHeader>
          <CardContent className="p-6 pt-5 sm:p-6 sm:pt-5">
            <form
              onSubmit={(e) => handleSaveCourse(e, true)}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    عنوان الدورة *
                  </label>
                  <Input
                    required
                    value={courseForm.title}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, title: e.target.value })
                    }
                    placeholder="مثال: دبلوم تطوير تطبيقات الويب الشامل"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    رمز / كود الدورة
                  </label>
                  <Input
                    value={courseForm.code}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, code: e.target.value })
                    }
                    placeholder="CS-101"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  وصف الدورة *
                </label>
                <textarea
                  required
                  rows={3}
                  value={courseForm.description}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, description: e.target.value })
                  }
                  placeholder="اكتب نبذة عن الدورة ومحتواها ومخرجاتها..."
                  className={fieldClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    مدة الدورة (بالساعات)
                  </label>
                  <Input
                    type="number"
                    value={courseForm.durationHours}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        durationHours: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    مدة الدورة (بالأسابيع)
                  </label>
                  <Input
                    type="number"
                    value={courseForm.durationWeeks}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        durationWeeks: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    نوع السعر
                  </label>
                  <select
                    value={courseForm.priceType}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, priceType: e.target.value })
                    }
                    className={fieldClass}
                  >
                    <option value="paid">مدفوعة</option>
                    <option value="free">مجانية</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    السعر ($)
                  </label>
                  <Input
                    type="number"
                    disabled={courseForm.priceType === "free"}
                    value={courseForm.price}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        price: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    المدرب المسؤول
                  </label>
                  <select
                    value={courseForm.instructorId}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        instructorId: e.target.value,
                      })
                    }
                    className={fieldClass}
                  >
                    <option value="">بدون تحديد</option>
                    {trainers.map((t) => (
                      <option key={t.userId} value={t.userId}>
                        {t.name} ({t.academicId || `ID: ${t.userId}`})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    حالة النشر
                  </label>
                  <select
                    value={courseForm.status}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, status: e.target.value })
                    }
                    className={fieldClass}
                  >
                    <option value="published">منشورة ومتاحة للتسجيل</option>
                    <option value="draft">مسودة داخلية</option>
                    <option value="archived">مؤرشفة</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[var(--color-border)] pt-4">
                <Link href="/institution/courses">
                  <Button type="button" variant="outline">
                    إلغاء
                  </Button>
                </Link>
                <Button type="submit">حفظ وإنشاء الدورة</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: Course Enrollments & Registration Requests */}
      {activeTab === "enrollments" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="shadow-[var(--shadow-sm)] lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between p-5 sm:p-5">
              <div>
                <CardTitle className="text-base">
                  التسجيلات حسب الدورة التدريبية
                </CardTitle>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  ملخص إقبال الطلاب والشعب المتاحة في كل دورة
                </p>
              </div>
              <Link href="/institution/students/enrollments">
                <Button variant="outline" size="sm" className="text-xs">
                  <ClipboardList className="me-1.5 h-3.5 w-3.5" />
                  جدول التسجيلات الكامل
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="p-0 sm:p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
                    <tr>
                      <th className="p-3.5">الدورة</th>
                      <th className="p-3.5">المدرب</th>
                      <th className="p-3.5">الشُعب</th>
                      <th className="p-3.5">الطلاب المسجلون</th>
                      <th className="p-3.5">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                    {courses.map((course) => (
                      <tr
                        key={course.id}
                        className="hover:bg-[var(--color-bg-soft)]/50"
                      >
                        <td className="p-3.5 font-semibold text-[var(--color-text)]">
                          {course.title}
                        </td>
                        <td className="p-3.5">
                          {course.instructor?.user?.name || "غير محدد"}
                        </td>
                        <td className="p-3.5">{course._count?.batches || 0}</td>
                        <td className="p-3.5 font-bold text-[var(--color-primary-500)]">
                          {course._count?.enrollments || 0}
                        </td>
                        <td className="p-3.5">
                          <Badge variant="outline" className="text-[11px]">
                            {course.status === "published" ? "منشورة" : "مسودة"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {courses.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-8 text-center text-[var(--color-text-muted)]"
                        >
                          لا توجد دورات لعرض تسجيلاتها.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-[var(--shadow-sm)]">
            <CardHeader className="flex-row items-center justify-between p-5 sm:p-5">
              <div>
                <CardTitle className="text-base">أحدث طلبات التسجيل</CardTitle>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  الطلبات الواردة على الدورات
                </p>
              </div>
              <Link href="/institution/crm">
                <Button variant="ghost" size="sm" className="text-xs">
                  إدارة الطلبات
                  <ArrowUpRight className="ms-1 h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3 p-5 pt-4 sm:p-5 sm:pt-4">
              {requests.slice(0, 6).map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--color-text)]">
                      {req.applicantName}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {req.status === "approved"
                        ? "مقبول"
                        : req.status === "rejected"
                          ? "مرفوض"
                          : "قيد المتابعة"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[var(--color-primary-500)]">
                    {req.course?.title}
                  </p>
                </div>
              ))}
              {requests.length === 0 && (
                <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">
                  لا توجد طلبات تسجيل واردة حالياً.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: Course Statistics */}
      {activeTab === "stats" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="shadow-[var(--shadow-sm)]">
              <CardContent className="p-5 sm:p-5">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  إجمالي الدورات
                </p>
                <p className="mt-2 text-2xl font-extrabold text-[var(--color-text)]">
                  {totalCourses}
                </p>
                <p className="mt-1 text-xs text-[var(--color-success)]">
                  {publishedCount} منشورة • {draftCount} مسودة
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-[var(--shadow-sm)]">
              <CardContent className="p-5 sm:p-5">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  إجمالي المسجلين
                </p>
                <p className="mt-2 text-2xl font-extrabold text-[var(--color-primary-500)]">
                  {totalEnrollments}
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  طالب عبر جميع الدورات
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-[var(--shadow-sm)]">
              <CardContent className="p-5 sm:p-5">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  الشُعب الدراسية
                </p>
                <p className="mt-2 text-2xl font-extrabold text-[var(--color-text)]">
                  {totalBatches}
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  مجموعة نشطة وموزعة
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-[var(--shadow-sm)]">
              <CardContent className="p-5 sm:p-5">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  التصنيف المالي للدورات
                </p>
                <p className="mt-2 text-2xl font-extrabold text-[var(--color-text)]">
                  {paidCourses} / {freeCourses}
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  مدفوعة مقابل مجانية
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="shadow-[var(--shadow-sm)]">
            <CardHeader className="p-5 sm:p-5">
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart2 className="h-4 w-4 text-[var(--color-primary-500)]" />
                الدورات الأعلى تسجيلاً
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-5 pt-4 sm:p-5 sm:pt-4">
              {topCourses.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">
                  لا توجد بيانات إحصائية متاحة بعد.
                </p>
              ) : (
                topCourses.map((course) => {
                  const count = course._count?.enrollments || 0;
                  const maxCount = Math.max(
                    1,
                    ...topCourses.map((c) => c._count?.enrollments || 0),
                  );
                  const pct = Math.round((count / maxCount) * 100);
                  return (
                    <div key={course.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--color-text)]">
                          {course.title}
                        </span>
                        <span className="text-[var(--color-text-muted)]">
                          {count} طالب • {course._count?.batches || 0} شُعب
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-bg-soft)]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal: Edit Course */}
      {isCourseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-lg font-bold text-[var(--color-text)]">
                {editingCourse ? "تعديل بيانات الدورة" : "إنشاء دورة تدريبية جديدة"}
              </h3>
              <button
                onClick={() => setIsCourseModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => handleSaveCourse(e, false)}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    عنوان الدورة *
                  </label>
                  <Input
                    required
                    value={courseForm.title}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, title: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    رمز / كود الدورة
                  </label>
                  <Input
                    value={courseForm.code}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, code: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  وصف الدورة *
                </label>
                <textarea
                  required
                  rows={3}
                  value={courseForm.description}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, description: e.target.value })
                  }
                  className={fieldClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    مدة الدورة (بالساعات)
                  </label>
                  <Input
                    type="number"
                    value={courseForm.durationHours}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        durationHours: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    مدة الدورة (بالأسابيع)
                  </label>
                  <Input
                    type="number"
                    value={courseForm.durationWeeks}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        durationWeeks: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    نوع السعر
                  </label>
                  <select
                    value={courseForm.priceType}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, priceType: e.target.value })
                    }
                    className={fieldClass}
                  >
                    <option value="paid">مدفوعة</option>
                    <option value="free">مجانية</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    السعر ($)
                  </label>
                  <Input
                    type="number"
                    disabled={courseForm.priceType === "free"}
                    value={courseForm.price}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        price: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    المدرب المسؤول
                  </label>
                  <select
                    value={courseForm.instructorId}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        instructorId: e.target.value,
                      })
                    }
                    className={fieldClass}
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
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    حالة النشر
                  </label>
                  <select
                    value={courseForm.status}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, status: e.target.value })
                    }
                    className={fieldClass}
                  >
                    <option value="published">منشورة ومتاحة للتسجيل</option>
                    <option value="draft">مسودة داخلية</option>
                    <option value="archived">مؤرشفة</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCourseModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit">
                  {editingCourse ? "حفظ التعديلات" : "إنشاء الدورة"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Manage Batches for Course */}
      {selectedCourseForBatches && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[var(--color-text)]">
                  إدارة المجموعات والشُعب
                </h3>
                <p className="text-xs text-[var(--color-text-muted)]">
                  الدورة:{" "}
                  <span className="font-semibold text-[var(--color-primary-500)]">
                    {selectedCourseForBatches.title}
                  </span>
                </p>
              </div>
              <button
                onClick={() => setSelectedCourseForBatches(null)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[var(--color-text)]">
                الشعب والمجموعات القائمة
              </h4>
              <Button
                size="sm"
                onClick={() => setIsBatchModalOpen(true)}
                className="text-xs"
              >
                <Plus className="me-1 h-3.5 w-3.5" />
                إضافة شعبة جديدة
              </Button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="p-3">اسم الشعبة</th>
                    <th className="p-3">أيام ومواعيد الدوام</th>
                    <th className="p-3">القاعة / المعمل</th>
                    <th className="p-3">المدرب</th>
                    <th className="p-3">السعة والمسجلون</th>
                    <th className="p-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                  {selectedCourseForBatches.batches &&
                  selectedCourseForBatches.batches.length > 0 ? (
                    selectedCourseForBatches.batches.map((batch) => (
                      <tr
                        key={batch.id}
                        className="hover:bg-[var(--color-bg-soft)]/50"
                      >
                        <td className="p-3 font-bold text-[var(--color-text)]">
                          {batch.name}
                        </td>
                        <td className="p-3">
                          <div>{batch.scheduleDays || "—"}</div>
                          <div className="text-[11px] text-[var(--color-text-muted)]">
                            {batch.scheduleTime}
                          </div>
                        </td>
                        <td className="p-3">{batch.room || "—"}</td>
                        <td className="p-3 font-medium">
                          {batch.instructor?.user?.name || "غير محدد"}
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-[var(--color-primary-500)]">
                            {batch._count?.enrollments || 0}
                          </span>
                          <span className="text-[var(--color-text-muted)]">
                            {" "}
                            / {batch.capacity}
                          </span>
                        </td>
                        <td className="p-3">
                          <Badge
                            variant="outline"
                            className="border-emerald-500/30 bg-[var(--color-success-soft)] text-[10px] text-[var(--color-success)]"
                          >
                            {batch.status === "active" ? "نشطة" : batch.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-6 text-center text-[var(--color-text-muted)]"
                      >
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
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                إضافة شعبة ومجموعة جديدة
              </h3>
              <button
                onClick={() => setIsBatchModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBatch} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  اسم المجموعة / الشعبة *
                </label>
                <Input
                  required
                  placeholder="مثال: الشعبة الأولى - صباحي"
                  value={batchForm.name}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, name: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    رمز الشعبة
                  </label>
                  <Input
                    placeholder="GRP-01"
                    value={batchForm.code}
                    onChange={(e) =>
                      setBatchForm({ ...batchForm, code: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    السعة الاستيعابية
                  </label>
                  <Input
                    type="number"
                    value={batchForm.capacity}
                    onChange={(e) =>
                      setBatchForm({
                        ...batchForm,
                        capacity: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  المدرب المشرف
                </label>
                <select
                  value={batchForm.instructorId}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, instructorId: e.target.value })
                  }
                  className={fieldClass}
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
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  أيام الدوام الأسبوعية
                </label>
                <Input
                  placeholder="مثال: الأحد، الثلاثاء، الخميس"
                  value={batchForm.scheduleDays}
                  onChange={(e) =>
                    setBatchForm({ ...batchForm, scheduleDays: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    التوقيت
                  </label>
                  <Input
                    placeholder="09:00 - 11:30"
                    value={batchForm.scheduleTime}
                    onChange={(e) =>
                      setBatchForm({ ...batchForm, scheduleTime: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    القاعة / المعمل
                  </label>
                  <Input
                    placeholder="معمل (1)"
                    value={batchForm.room}
                    onChange={(e) =>
                      setBatchForm({ ...batchForm, room: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsBatchModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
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

export function CoursesManager() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
          جاري تحميل قسم الدورات...
        </div>
      }
    >
      <CoursesManagerInner />
    </Suspense>
  );
}
