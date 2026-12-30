"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Users,
  Plus,
  Star,
  X,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  Input,
  SearchInput,
} from "@/components/ui";

interface TrainerItem {
  userId: number;
  name: string;
  username: string;
  email: string | null;
  phoneNumber: string | null;
  academicId: string | null;
  instructorType: string | null;
  coursesCount: number;
  activeBatches: string[];
  averageRating: number;
  schedulesCount: number;
  evaluations: any[];
}

interface ScheduleItem {
  id: number;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  location?: string | null;
  notes?: string | null;
  trainer: {
    user: { name: string };
  };
  course?: {
    title: string;
    code?: string;
  } | null;
  batch?: {
    name: string;
  } | null;
}

const fieldClass =
  "w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-2 text-xs text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary-500)]";

function TrainersManagerInner() {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "trainers";

  const [trainers, setTrainers] = useState<TrainerItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Schedule modal
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    trainerId: "",
    courseId: "",
    batchId: "",
    dayOfWeek: "الأحد",
    startTime: "09:00",
    endTime: "11:30",
    location: "معمل الخوارزمي (1)",
    notes: "",
  });

  // Evaluation modal
  const [isEvalModalOpen, setIsEvalModalOpen] = useState(false);
  const [evalForm, setEvalForm] = useState({
    trainerId: "",
    period: "الفصل الحالي 2026",
    rating: 5,
    feedback: "",
    evaluatedBy: "لجنة الجودة الأكاديمية",
  });

  useEffect(() => {
    fetchTrainers();
    fetchSchedules();
    fetchCourses();
  }, []);

  async function fetchTrainers() {
    try {
      setLoading(true);
      const res = await fetch("/api/institution/trainers");
      const data = await res.json();
      if (data.success) {
        setTrainers(data.trainers);
      }
    } catch (err) {
      console.error("Error fetching trainers:", err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchSchedules() {
    try {
      const res = await fetch("/api/institution/trainers/schedules");
      const data = await res.json();
      if (data.success) {
        setSchedules(data.schedules);
      }
    } catch (err) {
      console.error("Error fetching schedules:", err);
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

  const filteredTrainers = trainers.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (t.name && t.name.toLowerCase().includes(q)) ||
      (t.academicId && t.academicId.toLowerCase().includes(q)) ||
      (t.email && t.email.toLowerCase().includes(q))
    );
  });

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/institution/trainers/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainerId: Number(scheduleForm.trainerId),
          courseId: scheduleForm.courseId
            ? Number(scheduleForm.courseId)
            : undefined,
          batchId: scheduleForm.batchId
            ? Number(scheduleForm.batchId)
            : undefined,
          dayOfWeek: scheduleForm.dayOfWeek,
          startTime: scheduleForm.startTime,
          endTime: scheduleForm.endTime,
          location: scheduleForm.location,
          notes: scheduleForm.notes,
        }),
      });

      if (res.ok) {
        setIsScheduleModalOpen(false);
        fetchSchedules();
      }
    } catch (err) {
      console.error("Schedule error:", err);
    }
  }

  async function handleCreateEvaluation(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/institution/trainers/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainerId: Number(evalForm.trainerId),
          period: evalForm.period,
          rating: Number(evalForm.rating),
          feedback: evalForm.feedback,
          evaluatedBy: evalForm.evaluatedBy,
        }),
      });

      if (res.ok) {
        setIsEvalModalOpen(false);
        fetchTrainers();
      }
    } catch (err) {
      console.error("Evaluation error:", err);
    }
  }

  return (
    <div className="space-y-6">
      {/* TAB 1: Trainers */}
      {activeTab === "trainers" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              placeholder="ابحث عن مدرب بالاسم أو الرقم الأكاديمي..."
              value={search}
              onChange={setSearch}
              className="w-full max-w-md [&_input]:bg-[var(--color-bg-soft)]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => setIsScheduleModalOpen(true)}
                variant="outline"
                size="sm"
                className="text-xs font-semibold"
              >
                <Plus className="me-1 h-3.5 w-3.5" />
                إضافة موعد لجدول
              </Button>
              <Button
                onClick={() => setIsEvalModalOpen(true)}
                size="sm"
                className="text-xs font-bold"
              >
                <Star className="me-1 h-3.5 w-3.5" />
                تسجيل تقييم مدرب
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
              جاري تحميل المدربين...
            </div>
          ) : filteredTrainers.length === 0 ? (
            <Card className="border-dashed p-12 text-center shadow-none">
              <Users className="mx-auto mb-3 h-12 w-12 text-[var(--color-text-muted)] opacity-50" />
              <h3 className="text-base font-bold text-[var(--color-text)]">
                لا يوجد مدربون مسجلون
              </h3>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredTrainers.map((trainer) => (
                <Card
                  key={trainer.userId}
                  className="shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-primary-border)]"
                >
                  <CardContent className="space-y-4 p-5 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-lg font-bold text-indigo-400">
                          {trainer.name ? trainer.name[0] : "م"}
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-[var(--color-text)]">
                            {trainer.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                            <span>
                              {trainer.academicId || `ID: ${trainer.userId}`}
                            </span>
                            <span>•</span>
                            <span>
                              {trainer.instructorType === "INSTITUTIONAL"
                                ? "مدرب مؤسسي"
                                : "مدرب معتمد"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-[var(--color-warning-soft)] px-2.5 py-1 text-xs font-bold text-[var(--color-warning)]">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        <span>{trainer.averageRating} / 5</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-center text-xs">
                      <div>
                        <span className="block text-[10px] text-[var(--color-text-muted)]">
                          الدورات
                        </span>
                        <strong className="text-sm text-[var(--color-text)]">
                          {trainer.coursesCount}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--color-text-muted)]">
                          الشعب النشطة
                        </span>
                        <strong className="text-sm text-[var(--color-primary-500)]">
                          {trainer.activeBatches.length}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--color-text-muted)]">
                          الحصص الأسبوعية
                        </span>
                        <strong className="text-sm text-indigo-400">
                          {trainer.schedulesCount}
                        </strong>
                      </div>
                    </div>

                    {trainer.activeBatches.length > 0 && (
                      <div className="text-xs text-[var(--color-text-secondary)]">
                        <span className="text-[var(--color-text-muted)]">
                          الشعب المكلف بها:{" "}
                        </span>
                        {trainer.activeBatches.join("، ")}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Schedules */}
      {activeTab === "schedules" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                جدول الحصص والمحاضرات الأسبوعي ({schedules.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                مواعيد القاعات والمعامل وتوزيع المدربين
              </p>
            </div>
            <Button
              onClick={() => setIsScheduleModalOpen(true)}
              size="sm"
              className="text-xs font-bold"
            >
              <Plus className="me-1 h-3.5 w-3.5" />
              إضافة فترة في الجدول
            </Button>
          </div>

          <Card className="overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="p-3.5">اليوم</th>
                    <th className="p-3.5">التوقيت</th>
                    <th className="p-3.5">المدرب</th>
                    <th className="p-3.5">الدورة / الشعبة</th>
                    <th className="p-3.5">القاعة / المعمل</th>
                    <th className="p-3.5">ملاحظات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                  {schedules.length > 0 ? (
                    schedules.map((sch) => (
                      <tr
                        key={sch.id}
                        className="hover:bg-[var(--color-bg-soft)]/50"
                      >
                        <td className="p-3.5 font-bold text-[var(--color-primary-500)]">
                          {sch.dayOfWeek}
                        </td>
                        <td className="p-3.5 font-mono font-medium">
                          {sch.startTime} - {sch.endTime}
                        </td>
                        <td className="p-3.5 font-semibold text-[var(--color-text)]">
                          {sch.trainer?.user?.name}
                        </td>
                        <td className="p-3.5">
                          <div className="font-semibold text-[var(--color-text)]">
                            {sch.course?.title || "—"}
                          </div>
                          {sch.batch && (
                            <div className="text-[11px] text-[var(--color-text-muted)]">
                              ({sch.batch.name})
                            </div>
                          )}
                        </td>
                        <td className="p-3.5">{sch.location || "—"}</td>
                        <td className="p-3.5 text-[var(--color-text-muted)]">
                          {sch.notes || "—"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-8 text-center text-[var(--color-text-muted)]"
                      >
                        لا توجد مواعيد مضافة في الجدول بعد.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: Evaluations */}
      {activeTab === "evaluations" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                سجل تقييمات أداء المدربين
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                نتائج التقييمات الدورية للجنة الجودة وملاحظات التطوير
              </p>
            </div>
            <Button
              onClick={() => setIsEvalModalOpen(true)}
              size="sm"
              className="text-xs font-bold"
            >
              <Plus className="me-1 h-3.5 w-3.5" />
              إضافة تقييم جديد
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {trainers.flatMap((t) =>
              t.evaluations.map((ev: any) => (
                <Card key={ev.id} className="shadow-[var(--shadow-sm)]">
                  <CardContent className="space-y-2.5 p-5 sm:p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[var(--color-text)]">
                        {t.name}
                      </span>
                      <div className="flex items-center gap-1 text-xs font-bold text-[var(--color-warning)]">
                        <Star className="h-4 w-4 fill-amber-400" />
                        <span>{ev.rating} / 5.0</span>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      الفترة: {ev.period} • المقيم: {ev.evaluatedBy}
                    </p>
                    <p className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-xs text-[var(--color-text-secondary)]">
                      {ev.feedback || "لا توجد ملاحظات تفصيلية"}
                    </p>
                  </CardContent>
                </Card>
              )),
            )}
            {trainers.every((t) => t.evaluations.length === 0) && (
              <Card className="col-span-full border-dashed p-10 text-center shadow-none">
                <Star className="mx-auto mb-2 h-10 w-10 text-[var(--color-text-muted)] opacity-50" />
                <p className="text-sm font-semibold text-[var(--color-text)]">
                  لا توجد تقييمات مسجلة حتى الآن
                </p>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Modal: Create Schedule */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                إضافة موعد في الجدول الأسبوعي
              </h3>
              <button
                onClick={() => setIsScheduleModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSchedule} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  المدرب *
                </label>
                <select
                  required
                  value={scheduleForm.trainerId}
                  onChange={(e) =>
                    setScheduleForm({
                      ...scheduleForm,
                      trainerId: e.target.value,
                    })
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
                  الدورة (اختياري)
                </label>
                <select
                  value={scheduleForm.courseId}
                  onChange={(e) =>
                    setScheduleForm({
                      ...scheduleForm,
                      courseId: e.target.value,
                    })
                  }
                  className={fieldClass}
                >
                  <option value="">اختر الدورة...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    اليوم *
                  </label>
                  <select
                    value={scheduleForm.dayOfWeek}
                    onChange={(e) =>
                      setScheduleForm({
                        ...scheduleForm,
                        dayOfWeek: e.target.value,
                      })
                    }
                    className={fieldClass}
                  >
                    <option value="السبت">السبت</option>
                    <option value="الأحد">الأحد</option>
                    <option value="الإثنين">الإثنين</option>
                    <option value="الثلاثاء">الثلاثاء</option>
                    <option value="الأربعاء">الأربعاء</option>
                    <option value="الخميس">الخميس</option>
                    <option value="الجمعة">الجمعة</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    القاعة / المعمل
                  </label>
                  <Input
                    value={scheduleForm.location}
                    onChange={(e) =>
                      setScheduleForm({
                        ...scheduleForm,
                        location: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    وقت البدء *
                  </label>
                  <Input
                    type="time"
                    value={scheduleForm.startTime}
                    onChange={(e) =>
                      setScheduleForm({
                        ...scheduleForm,
                        startTime: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    وقت الانتهاء *
                  </label>
                  <Input
                    type="time"
                    value={scheduleForm.endTime}
                    onChange={(e) =>
                      setScheduleForm({
                        ...scheduleForm,
                        endTime: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsScheduleModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  حفظ الموعد
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Evaluation */}
      {isEvalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                تسجيل تقييم مدرب
              </h3>
              <button
                onClick={() => setIsEvalModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEvaluation} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  المدرب *
                </label>
                <select
                  required
                  value={evalForm.trainerId}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, trainerId: e.target.value })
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

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    فترة التقييم *
                  </label>
                  <Input
                    value={evalForm.period}
                    onChange={(e) =>
                      setEvalForm({ ...evalForm, period: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    التقييم (من 5.0) *
                  </label>
                  <Input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={evalForm.rating}
                    onChange={(e) =>
                      setEvalForm({
                        ...evalForm,
                        rating: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  الملاحظات والتوصيات
                </label>
                <textarea
                  rows={3}
                  value={evalForm.feedback}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, feedback: e.target.value })
                  }
                  placeholder="ملاحظات تفصيلية حول أداء المدرب وتفاعل الطلاب..."
                  className={fieldClass}
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEvalModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  حفظ التقييم
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function TrainersManager() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
          جاري تحميل قسم المدربين...
        </div>
      }
    >
      <TrainersManagerInner />
    </Suspense>
  );
}
