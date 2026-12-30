"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Badge,
} from "@/components/ui";
import { Plus, Users, BookOpen, BarChart3 } from "lucide-react";

export function InstructorCourseWorkspace() {
  const [courses, setCourses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("برمجة وتقنية");
  const [priceType, setPriceType] = useState<"free" | "paid">("free");
  const [price, setPrice] = useState("0");
  const [creating, setCreating] = useState(false);
  const [clusteringCourseId, setClusteringCourseId] = useState<number | null>(null);
  const [clusterMessage, setClusterMessage] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [cRes, sRes] = await Promise.all([
        fetch("/api/instructor/courses", { cache: "no-store" }),
        fetch("/api/instructor/students", { cache: "no-store" }),
      ]);
      const cJson = await cRes.json();
      const sJson = await sRes.json();
      if (cJson.success) setCourses(cJson.courses || []);
      if (sJson.success) setStudents(sJson.students || []);
    } catch (err: any) {
      setError(err?.message || "تعذر تحميل بيانات المدرب");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      setCreating(true);
      setError(null);
      const res = await fetch("/api/instructor/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category,
          priceType,
          price: priceType === "free" ? 0 : Number(price || 0),
          status: "published",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "تعذر إنشاء الدورة");
      }
      setTitle("");
      setDescription("");
      await loadData();
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setCreating(false);
    }
  };

  const handleRunKMeans = async (courseId: number) => {
    try {
      setClusteringCourseId(courseId);
      setClusterMessage(null);
      const res = await fetch("/api/adaptive/calculate-level", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "فشل تشغيل تحليل K-Means");
      }
      setClusterMessage(
        `تم تحديث تصنيف K-Means لعدد ${json.data?.updatedCount ?? 0} طالب في الدورة #${courseId}.`,
      );
      await loadData();
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setClusteringCourseId(null);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {error && (
        <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {clusterMessage && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-700">
          {clusterMessage}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="h-4 w-4" />
            إنشاء دورة جديدة
          </CardTitle>
          <CardDescription>
            أنشئ دورة مجانية أو مدفوعة وحدد تصنيفها لبدء إضافة الوحدات والدروس.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateCourse} className="grid gap-3 md:grid-cols-2">
            <input
              type="text"
              placeholder="عنوان الدورة"
              className="rounded-md border px-3 py-2 text-sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="التصنيف (المجال)"
              className="rounded-md border px-3 py-2 text-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
            <select
              className="rounded-md border px-3 py-2 text-sm"
              value={priceType}
              onChange={(e) => setPriceType(e.target.value as "free" | "paid")}
            >
              <option value="free">مجانية</option>
              <option value="paid">مدفوعة</option>
            </select>
            {priceType === "paid" && (
              <input
                type="number"
                min="0"
                placeholder="السعر"
                className="rounded-md border px-3 py-2 text-sm"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            )}
            <textarea
              placeholder="وصف الدورة"
              className="rounded-md border px-3 py-2 text-sm md:col-span-2"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div>
              <Button type="submit" disabled={creating}>
                {creating ? "جاري الإنشاء..." : "إنشاء الدورة"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4" />
            دوراتي ({courses.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="text-sm">جاري التحميل...</div>
          ) : courses.length === 0 ? (
            <div className="text-sm text-[var(--color-text-secondary)]">
              لا توجد دورات مسندة لك حتى الآن.
            </div>
          ) : (
            courses.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
              >
                <div>
                  <div className="flex items-center gap-2 font-semibold">
                    <span>{c.title}</span>
                    <Badge variant="outline">
                      {c.priceType === "free" ? "مجانية" : `${c.price} ر.س`}
                    </Badge>
                    {c.category && <Badge variant="secondary">{c.category}</Badge>}
                  </div>
                  <div className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    الوحدات: {c.levels?.length ?? 0} | المسجلون:{" "}
                    {c._count?.enrollments ?? 0} | الاختبارات:{" "}
                    {c._count?.assessments ?? 0}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleRunKMeans(c.id)}
                  disabled={clusteringCourseId === c.id}
                >
                  <BarChart3 className="ml-1.5 h-4 w-4" />
                  {clusteringCourseId === c.id
                    ? "جاري التحليل..."
                    : "تحليل أنماط الطلاب (K-Means)"}
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4" />
            متابعة الطلاب ومستوى الإتقان
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {students.length === 0 ? (
            <div className="text-sm text-[var(--color-text-secondary)]">
              لا يوجد طلاب مسجلون في دوراتك حالياً.
            </div>
          ) : (
            students.map((s) => (
              <div
                key={s.enrollmentId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
              >
                <div>
                  <div className="font-medium">{s.studentName}</div>
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    {s.courseTitle} — {s.studentEmail}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">الإكمال: {s.completionRate}%</Badge>
                  <Badge variant="outline">
                    إتقان BKT: {s.averageMasteryPercentage}%
                  </Badge>
                  <Badge>{s.clusterLabel}</Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
