"use client";

import React, { useState, useEffect } from "react";
import { X, Video, Lock, Globe, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

interface CreateLiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (sessionId: number) => void;
}

export function CreateLiveModal({ isOpen, onClose, onCreated }: CreateLiveModalProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [courseId, setCourseId] = useState<string>("");
  const [courses, setCourses] = useState<Array<{ id: number; title: string }>>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Fetch instructor's courses
      (async () => {
        try {
          setLoadingCourses(true);
          const res = await fetch("/api/instructor/courses");
          const data = await res.json();
          if (data.courses && Array.isArray(data.courses)) {
            setCourses(data.courses);
          } else if (Array.isArray(data)) {
            setCourses(data);
          }
        } catch (err) {
          console.error("Error fetching instructor courses:", err);
        } finally {
          setLoadingCourses(false);
        }
      })();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("يرجى إدخال عنوان البث المباشر.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const res = await fetch("/api/live/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          type,
          courseId: courseId ? parseInt(courseId, 10) : undefined,
        }),
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || "فشل إنشاء البث المباشر.");
      }

      onClose();
      if (onCreated) {
        onCreated(data.session.id);
      } else {
        router.push(`/instructor/live/${data.session.id}`);
      }
    } catch (err: any) {
      setError(err.message || "حدث خطأ أثناء إنشاء البث.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" dir="rtl">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Video className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold">بدء بث مباشر تعليمي جديد</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              عنوان البث / المحاضرة <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="مثال: محاضرة تفاعلية: بنية النظم الحديثة..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              وصف المحاضرة أو محاورها (اختياري)
            </label>
            <textarea
              rows={3}
              placeholder="اكتب نبذة عن موضوع البث المباشر..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground">
              الدورة المرتبطة (اختياري)
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">-- بدون ربط بدورة محددة (عام) --</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-foreground">
              نوع البث المباشر
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setType("PUBLIC")}
                className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-center transition ${
                  type === "PUBLIC"
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-sm"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Globe className="h-5 w-5" />
                <span className="text-xs">بث عام (متاح للجميع)</span>
              </button>

              <button
                type="button"
                onClick={() => setType("PRIVATE")}
                className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-center transition ${
                  type === "PRIVATE"
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-sm"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Lock className="h-5 w-5" />
                <span className="text-xs">بث خاص (بطلب انضمام)</span>
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {type === "PUBLIC"
                ? "يستطيع الطلاب الانضمام ومشاهدة البث مباشرة دون الحاجة لموافقة مسبقة."
                : "يتطلب من الطالب إرسال طلب انضمام وموافقتك كمدرب قبل تمكنه من الدخول للبث."}
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
              <span>بدء البث الآن</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
