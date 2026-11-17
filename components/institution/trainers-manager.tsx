"use client";

import React, { useState, useEffect } from "react";
import {
  Users,
  Search,
  Plus,
  Calendar,
  Star,
  BookOpen,
  Layers,
  Clock,
  MapPin,
  CheckCircle,
  Award,
  X,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Input } from "@/components/ui";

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

export function TrainersManager() {
  const [activeTab, setActiveTab] = useState<"trainers" | "schedules" | "evaluations">("trainers");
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
          courseId: scheduleForm.courseId ? Number(scheduleForm.courseId) : undefined,
          batchId: scheduleForm.batchId ? Number(scheduleForm.batchId) : undefined,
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

  const selectedTrainerCourses = courses.filter(
    (c) => String(c.instructor?.userId) === scheduleForm.trainerId,
  );

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("trainers")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "trainers"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="h-4 w-4" />
          قائمة المدربين ({trainers.length})
        </button>
        <button
          onClick={() => setActiveTab("schedules")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "schedules"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Clock className="h-4 w-4" />
          الجداول والمواعيد الأسبوعية ({schedules.length})
        </button>
        <button
          onClick={() => setActiveTab("evaluations")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "evaluations"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Star className="h-4 w-4" />
          تقييمات الأداء والجودة
        </button>
      </div>

      {activeTab === "trainers" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="ابحث عن مدرب بالاسم أو الرقم الأكاديمي..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9 bg-slate-50 border-slate-200"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setIsScheduleModalOpen(true)}
                variant="outline"
                className="text-xs font-semibold"
              >
                <Plus className="ml-1 h-3.5 w-3.5" />
                إضافة موعد لجدول
              </Button>
              <Button
                onClick={() => setIsEvalModalOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
              >
                <Star className="ml-1 h-3.5 w-3.5" />
                تسجيل تقييم مدرب
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-500">جاري تحميل المدربين...</div>
          ) : filteredTrainers.length === 0 ? (
            <Card className="p-12 text-center text-slate-500 border-dashed">
              <Users className="mx-auto h-12 w-12 text-slate-300 mb-3" />
              <h3 className="text-base font-bold text-slate-700">لا يوجد مدربون مسجلون</h3>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTrainers.map((trainer) => (
                <Card key={trainer.userId} className="border-slate-200 bg-white shadow-sm hover:shadow transition-shadow">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-lg">
                          {trainer.name ? trainer.name[0] : "م"}
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-900">{trainer.name}</h3>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span>{trainer.academicId || `ID: ${trainer.userId}`}</span>
                            <span>•</span>
                            <span>{trainer.instructorType === "INSTITUTIONAL" ? "مدرب مؤسسي" : "مدرب معتمد"}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 border border-amber-200 text-amber-800 text-xs font-bold">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        <span>{trainer.averageRating} / 5</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-xs">
                      <div>
                        <span className="text-slate-400 block text-[10px]">الدورات</span>
                        <strong className="text-slate-800 text-sm">{trainer.coursesCount}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">الشعب النشطة</span>
                        <strong className="text-blue-700 text-sm">{trainer.activeBatches.length}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">الحصص الأسبوعية</span>
                        <strong className="text-indigo-700 text-sm">{trainer.schedulesCount}</strong>
                      </div>
                    </div>

                    {trainer.activeBatches.length > 0 && (
                      <div className="text-xs text-slate-600">
                        <span className="text-slate-400">الشعب المكلف بها: </span>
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

      {/* Schedules Tab */}
      {activeTab === "schedules" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">جدول الحصص والمحاضرات الأسبوعي</h3>
              <p className="text-xs text-slate-500">مواعيد القاعات والمعامل وتوزيع المدربين</p>
            </div>
            <Button
              onClick={() => setIsScheduleModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              <Plus className="ml-1 h-3.5 w-3.5" />
              إضافة فترة في الجدول
            </Button>
          </div>

          <Card className="border-slate-200 bg-white overflow-hidden shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">اليوم</th>
                  <th className="p-3">التوقيت</th>
                  <th className="p-3">المدرب</th>
                  <th className="p-3">الدورة / الشعبة</th>
                  <th className="p-3">القاعة / المعمل</th>
                  <th className="p-3">ملاحظات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {schedules.length > 0 ? (
                  schedules.map((sch) => (
                    <tr key={sch.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-bold text-blue-800">{sch.dayOfWeek}</td>
                      <td className="p-3 font-mono font-medium">
                        {sch.startTime} - {sch.endTime}
                      </td>
                      <td className="p-3 font-semibold text-slate-900">
                        {sch.trainer?.user?.name}
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{sch.course?.title || "—"}</div>
                        {sch.batch && (
                          <div className="text-[11px] text-slate-400">({sch.batch.name})</div>
                        )}
                      </td>
                      <td className="p-3">{sch.location || "—"}</td>
                      <td className="p-3 text-slate-500">{sch.notes || "—"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      لا توجد مواعيد مضافة في الجدول بعد.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Evaluations Tab */}
      {activeTab === "evaluations" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">سجل تقييمات أداء المدربين</h3>
              <p className="text-xs text-slate-500">نتائج التقييمات الدورية للجنة الجودة وملاحظات التطوير</p>
            </div>
            <Button
              onClick={() => setIsEvalModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              <Plus className="ml-1 h-3.5 w-3.5" />
              إضافة تقييم جديد
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {trainers.flatMap((t) =>
              t.evaluations.map((ev: any) => (
                <Card key={ev.id} className="border-slate-200 bg-white shadow-sm">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-900">{t.name}</span>
                      <div className="flex items-center gap-1 font-bold text-xs text-amber-600">
                        <Star className="h-4 w-4 fill-amber-400" />
                        <span>{ev.rating} / 5.0</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500">الفترة: {ev.period} • المقيم: {ev.evaluatedBy}</p>
                    <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      {ev.feedback || "لا توجد ملاحظات تفصيلية"}
                    </p>
                  </CardContent>
                </Card>
              )),
            )}
          </div>
        </div>
      )}

      {/* Modal: Create Schedule */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">إضافة موعد في الجدول الأسبوعي</h3>
              <button onClick={() => setIsScheduleModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSchedule} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">المدرب *</label>
                <select
                  required
                  value={scheduleForm.trainerId}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, trainerId: e.target.value })}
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
                <label className="text-xs font-semibold text-slate-700">الدورة (اختياري)</label>
                <select
                  value={scheduleForm.courseId}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, courseId: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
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
                  <label className="text-xs font-semibold text-slate-700">اليوم *</label>
                  <select
                    value={scheduleForm.dayOfWeek}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, dayOfWeek: e.target.value })}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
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
                  <label className="text-xs font-semibold text-slate-700">القاعة / المعمل</label>
                  <Input
                    value={scheduleForm.location}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, location: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">وقت البدء *</label>
                  <Input
                    type="time"
                    value={scheduleForm.startTime}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, startTime: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">وقت الانتهاء *</label>
                  <Input
                    type="time"
                    value={scheduleForm.endTime}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, endTime: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsScheduleModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  حفظ الموعد
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Evaluation */}
      {isEvalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">تسجيل تقييم مدرب</h3>
              <button onClick={() => setIsEvalModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEvaluation} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">المدرب *</label>
                <select
                  required
                  value={evalForm.trainerId}
                  onChange={(e) => setEvalForm({ ...evalForm, trainerId: e.target.value })}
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

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">فترة التقييم *</label>
                  <Input
                    value={evalForm.period}
                    onChange={(e) => setEvalForm({ ...evalForm, period: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">التقييم (من 5.0) *</label>
                  <Input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={evalForm.rating}
                    onChange={(e) => setEvalForm({ ...evalForm, rating: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الملاحظات والتوصيات</label>
                <textarea
                  rows={3}
                  value={evalForm.feedback}
                  onChange={(e) => setEvalForm({ ...evalForm, feedback: e.target.value })}
                  placeholder="ملاحظات تفصيلية حول أداء المدرب وتفاعل الطلاب..."
                  className="w-full rounded-md border border-slate-200 p-2.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsEvalModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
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
