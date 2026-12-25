"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  FileText,
  GripVertical,
  Layers,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Video,
} from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import type {
  CourseLessonDTO,
  CourseModuleDTO,
} from "@/services/instructor-content-service";

const LEVEL_LABELS: Record<
  "beginner" | "intermediate" | "advanced",
  { ar: string; en: string }
> = {
  beginner: { ar: "مبتدئ", en: "Beginner" },
  intermediate: { ar: "متوسط", en: "Intermediate" },
  advanced: { ar: "متقدم", en: "Advanced" },
};

export default function InstructorCourseModulesPage() {
  const params = useParams<{ id: string }>();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const courseId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const detailsHref = courseId
    ? `/instructor/my-courses/${courseId}`
    : "/instructor/my-courses";

  const [courseTitle, setCourseTitle] = React.useState("");
  const [coursePricing, setCoursePricing] = React.useState<"free" | "paid">(
    "free",
  );
  const [modules, setModules] = React.useState<CourseModuleDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [modTitle, setModTitle] = React.useState("");
  const [modLevel, setModLevel] = React.useState<
    "beginner" | "intermediate" | "advanced"
  >("beginner");
  const [quizEvery, setQuizEvery] = React.useState("0");
  const [creatingMod, setCreatingMod] = React.useState(false);

  const [editingModuleId, setEditingModuleId] = React.useState<string | null>(
    null,
  );
  const [editModTitle, setEditModTitle] = React.useState("");
  const [editModLevel, setEditModLevel] = React.useState<
    "beginner" | "intermediate" | "advanced"
  >("beginner");
  const [editQuizEvery, setEditQuizEvery] = React.useState("0");
  const [savingModEdit, setSavingModEdit] = React.useState(false);

  const [draggedModuleId, setDraggedModuleId] = React.useState<string | null>(
    null,
  );
  const [draggedLesson, setDraggedLesson] = React.useState<{
    moduleId: string;
    lessonId: string;
  } | null>(null);
  const [reordering, setReordering] = React.useState(false);
  const [deleteConfirm, setDeleteConfirm] = React.useState<{
    kind: "module" | "lesson";
    id: string;
    title: string;
  } | null>(null);
  const [deletingTarget, setDeletingTarget] = React.useState(false);

  const [activeModuleForLesson, setActiveModuleForLesson] = React.useState<
    string | null
  >(null);
  const [lessonTitle, setLessonTitle] = React.useState("");
  const [lessonType, setLessonType] = React.useState<"text" | "video" | "file">(
    "text",
  );
  const [lessonLevelType, setLessonLevelType] = React.useState<
    "basic" | "advanced"
  >("basic");
  const [lessonVideoUrl, setLessonVideoUrl] = React.useState("");
  const [lessonCloudflareUid, setLessonCloudflareUid] = React.useState("");
  const [creatingLesson, setCreatingLesson] = React.useState(false);

  const loadModules = React.useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/instructor/courses/${courseId}/modules`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn ? "Failed to load modules." : "تعذر جلب وحدات الدورة."),
        );
      }
      setCourseTitle(data.data?.course?.title ?? "");
      setCoursePricing(data.data?.course?.pricingType ?? "free");
      setModules(data.data?.modules ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to load modules."
            : "تعذر جلب وحدات الدورة.",
      );
    } finally {
      setLoading(false);
    }
  }, [courseId, isEn]);

  React.useEffect(() => {
    loadModules();
  }, [loadModules]);

  async function handleCreateModule(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId || !modTitle.trim() || creatingMod) return;
    setCreatingMod(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/instructor/courses/${courseId}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: modTitle.trim(),
          level: modLevel,
          quizAfterEveryNLessons: Number(quizEvery) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر إضافة الوحدة");
      }
      setModTitle("");
      setQuizEvery("0");
      setFeedback(isEn ? "Module added." : "تمت إضافة الوحدة بنجاح.");
      await loadModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إضافة الوحدة");
    } finally {
      setCreatingMod(false);
    }
  }

  async function handleUpdateModule(e: React.FormEvent, moduleId: string) {
    e.preventDefault();
    if (!courseId || !editModTitle.trim() || savingModEdit) return;
    setSavingModEdit(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/instructor/courses/${courseId}/modules`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          moduleId: Number(moduleId),
          title: editModTitle.trim(),
          level: editModLevel,
          quizAfterEveryNLessons: Number(editQuizEvery) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn ? "Failed to update module." : "تعذر تحديث الوحدة."),
        );
      }
      setEditingModuleId(null);
      setFeedback(isEn ? "Module updated." : "تم تحديث الوحدة بنجاح.");
      await loadModules();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to update module."
            : "تعذر تحديث الوحدة.",
      );
    } finally {
      setSavingModEdit(false);
    }
  }

  async function handleDeleteModule(moduleId: string) {
    if (!courseId) return;
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${courseId}/modules?moduleId=${moduleId}`,
        { method: "DELETE", credentials: "include" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر حذف الوحدة");
      }
      setFeedback(isEn ? "Module deleted." : "تم حذف الوحدة.");
      await loadModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حذف الوحدة");
    }
  }

  async function handleCreateLesson(e: React.FormEvent, moduleId: string) {
    e.preventDefault();
    if (!courseId || !lessonTitle.trim() || creatingLesson) return;
    setCreatingLesson(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/instructor/courses/${courseId}/lessons`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          moduleId: Number(moduleId),
          title: lessonTitle.trim(),
          contentType: lessonType,
          levelType: lessonLevelType,
          ...(lessonType === "video" && coursePricing === "free"
            ? { videoUrl: lessonVideoUrl.trim() }
            : {}),
          ...(lessonType === "video" && coursePricing === "paid"
            ? { cloudflareVideoUid: lessonCloudflareUid.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر إنشاء الدرس");
      }
      setLessonTitle("");
      setLessonVideoUrl("");
      setLessonCloudflareUid("");
      setActiveModuleForLesson(null);
      setFeedback(isEn ? "Lesson created." : "تم إنشاء الدرس بنجاح.");
      await loadModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إنشاء الدرس");
    } finally {
      setCreatingLesson(false);
    }
  }

  async function handleDeleteLesson(lessonId: string) {
    if (!courseId) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${courseId}/lessons/${lessonId}`,
        { method: "DELETE", credentials: "include" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر حذف الدرس");
      }
      await loadModules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حذف الدرس");
    }
  }

  async function handleConfirmDelete() {
    if (!deleteConfirm || deletingTarget) return;
    setDeletingTarget(true);
    try {
      if (deleteConfirm.kind === "module") {
        await handleDeleteModule(deleteConfirm.id);
      } else {
        await handleDeleteLesson(deleteConfirm.id);
      }
      setDeleteConfirm(null);
    } finally {
      setDeletingTarget(false);
    }
  }

  async function handleDropModule(targetModuleId: string) {
    if (
      !courseId ||
      !draggedModuleId ||
      draggedModuleId === targetModuleId ||
      reordering
    ) {
      setDraggedModuleId(null);
      return;
    }
    const fromIdx = modules.findIndex((m) => m.id === draggedModuleId);
    const toIdx = modules.findIndex((m) => m.id === targetModuleId);
    setDraggedModuleId(null);
    if (fromIdx === -1 || toIdx === -1) return;

    const reordered = [...modules];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    const withOrder = reordered.map((m, idx) => ({ ...m, order: idx + 1 }));
    setModules(withOrder);

    setReordering(true);
    setError(null);
    try {
      await Promise.all(
        withOrder.map((m) =>
          fetch(`/api/instructor/courses/${courseId}/modules`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ moduleId: Number(m.id), order: m.order }),
          }),
        ),
      );
      setFeedback(
        isEn ? "Module order saved." : "تم حفظ ترتيب الوحدات بنجاح.",
      );
    } catch {
      setError(isEn ? "Failed to save module order." : "تعذر حفظ ترتيب الوحدات.");
      await loadModules();
    } finally {
      setReordering(false);
    }
  }

  async function handleDropLesson(moduleId: string, targetLessonId: string) {
    if (
      !courseId ||
      !draggedLesson ||
      draggedLesson.moduleId !== moduleId ||
      draggedLesson.lessonId === targetLessonId ||
      reordering
    ) {
      setDraggedLesson(null);
      return;
    }

    const mod = modules.find((m) => m.id === moduleId);
    if (!mod) {
      setDraggedLesson(null);
      return;
    }

    const fromIdx = mod.lessons.findIndex(
      (l) => l.id === draggedLesson.lessonId,
    );
    const toIdx = mod.lessons.findIndex((l) => l.id === targetLessonId);
    setDraggedLesson(null);
    if (fromIdx === -1 || toIdx === -1) return;

    const nextLessons = [...mod.lessons];
    const [moved] = nextLessons.splice(fromIdx, 1);
    nextLessons.splice(toIdx, 0, moved);
    const withOrder = nextLessons.map((l, idx) => ({ ...l, order: idx + 1 }));

    setModules((prev) =>
      prev.map((m) => (m.id === moduleId ? { ...m, lessons: withOrder } : m)),
    );

    setReordering(true);
    setError(null);
    try {
      await Promise.all(
        withOrder.map((l) =>
          fetch(`/api/instructor/courses/${courseId}/lessons/${l.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ order: l.order }),
          }),
        ),
      );
      setFeedback(
        isEn ? "Lesson order saved." : "تم حفظ ترتيب الدروس بنجاح.",
      );
    } catch {
      setError(isEn ? "Failed to save lesson order." : "تعذر حفظ ترتيب الدروس.");
      await loadModules();
    } finally {
      setReordering(false);
    }
  }

  function isLessonReady(lesson: CourseLessonDTO): boolean {
    if (lesson.contentType === "video") {
      return Boolean(lesson.videoUrl || lesson.cloudflareVideoUid);
    }
    if (lesson.contentType === "file") {
      return Boolean(lesson.attachmentUrl || lesson.textContent);
    }
    return Boolean(lesson.textContent && lesson.textContent.trim().length > 0);
  }

  function renderLessonIcon(lesson: CourseLessonDTO) {
    if (lesson.contentType === "video") {
      return <Video className="h-4 w-4 text-blue-400" aria-hidden="true" />;
    }
    if (lesson.contentType === "file") {
      return (
        <Paperclip className="h-4 w-4 text-amber-400" aria-hidden="true" />
      );
    }
    return <FileText className="h-4 w-4 text-emerald-400" aria-hidden="true" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Modules & Lessons" : "المستويات والوحدات والدروس"}
        description={
          courseTitle
            ? `${courseTitle} • ${
                coursePricing === "paid"
                  ? isEn
                    ? "Paid (Cloudflare Stream)"
                    : "مدفوعة (Cloudflare Stream)"
                  : isEn
                    ? "Free (YouTube)"
                    : "مجانية (YouTube)"
              }`
            : undefined
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          {
            label: isEn ? "My Courses" : "دوراتي",
            href: "/instructor/my-courses",
          },
          { label: courseTitle || (isEn ? "Course" : "الدورة"), href: detailsHref },
          { label: isEn ? "Modules & Lessons" : "الوحدات والدروس" },
        ]}
        actions={
          <InstructorBackButton
            fallbackHref={detailsHref}
            labelAr="العودة إلى تفاصيل الدورة"
            labelEn="Back to Course Details"
          />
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

      {/* نموذج إضافة وحدة */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Layers className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <span>{isEn ? "Add New Module" : "إضافة وحدة جديدة"}</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateModule}
            className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end"
          >
            <div className="space-y-2 md:col-span-5">
              <label className="block text-xs font-medium text-[var(--color-text-muted)]">
                {isEn ? "Module Title" : "عنوان الوحدة"}
              </label>
              <Input
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                placeholder={
                  isEn
                    ? "e.g. Module 1: Fundamentals"
                    : "مثال: الوحدة الأولى — الأساسيات"
                }
                disabled={creatingMod}
                required
              />
            </div>

            <div className="space-y-2 md:col-span-3">
              <label className="block text-xs font-medium text-[var(--color-text-muted)]">
                {isEn ? "Level" : "المستوى"}
              </label>
              <Select
                value={modLevel}
                disabled={creatingMod}
                onValueChange={(v) =>
                  setModLevel(v as "beginner" | "intermediate" | "advanced")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">
                    {isEn ? "Beginner" : "مبتدئ"}
                  </SelectItem>
                  <SelectItem value="intermediate">
                    {isEn ? "Intermediate" : "متوسط"}
                  </SelectItem>
                  <SelectItem value="advanced">
                    {isEn ? "Advanced" : "متقدم"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <label className="block text-xs font-medium text-[var(--color-text-muted)]">
                {isEn ? "Quiz every N lessons" : "اختبار كل N دروس"}
              </label>
              <Input
                type="number"
                min={0}
                value={quizEvery}
                onChange={(e) => setQuizEvery(e.target.value)}
                disabled={creatingMod}
              />
            </div>

            <div className="md:col-span-2">
              <Button
                type="submit"
                size="sm"
                className="w-full gap-1.5"
                isLoading={creatingMod}
                disabled={creatingMod}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Add Module" : "إضافة"}</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* قائمة الوحدات والدروس */}
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      ) : modules.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={isEn ? "No modules yet" : "لا توجد وحدات في هذه الدورة بعد"}
          description={
            isEn
              ? "Add your first module above, then start creating lessons."
              : "أضف الوحدة الأولى من النموذج أعلاه ثم أضف الدروس بداخلها."
          }
        />
      ) : (
        <div className="space-y-4">
          {modules.map((mod) => (
            <Card
              key={mod.id}
              draggable
              onDragStart={() => setDraggedModuleId(mod.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropModule(mod.id)}
              className={
                draggedModuleId === mod.id ? "opacity-60" : undefined
              }
            >
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <GripVertical
                    className="h-4 w-4 cursor-grab text-[var(--color-text-muted)]"
                    aria-hidden="true"
                  />
                  <CardTitle className="text-base">
                    {mod.order}. {mod.title}
                  </CardTitle>
                  <Badge variant="default">
                    {isEn
                      ? LEVEL_LABELS[mod.level].en
                      : LEVEL_LABELS[mod.level].ar}
                  </Badge>
                  <Badge variant="secondary">
                    {mod.lessons.length} {isEn ? "lessons" : "دروس"}
                  </Badge>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() =>
                      setActiveModuleForLesson(
                        activeModuleForLesson === mod.id ? null : mod.id,
                      )
                    }
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? "Add Lesson" : "إضافة درس"}</span>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9"
                    onClick={() => {
                      if (editingModuleId === mod.id) {
                        setEditingModuleId(null);
                      } else {
                        setEditingModuleId(mod.id);
                        setEditModTitle(mod.title);
                        setEditModLevel(mod.level);
                        setEditQuizEvery(String(mod.quizAfterEveryNLessons ?? 0));
                      }
                    }}
                    aria-label={isEn ? "Edit module" : "تعديل الوحدة"}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9 text-red-400 hover:text-red-300"
                    onClick={() =>
                      setDeleteConfirm({
                        kind: "module",
                        id: mod.id,
                        title: mod.title,
                      })
                    }
                    aria-label={isEn ? "Delete module" : "حذف الوحدة"}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-4">
                {editingModuleId === mod.id && (
                  <form
                    onSubmit={(e) => handleUpdateModule(e, mod.id)}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/5 p-4 sm:grid-cols-12"
                  >
                    <div className="sm:col-span-5">
                      <Input
                        value={editModTitle}
                        onChange={(e) => setEditModTitle(e.target.value)}
                        placeholder={isEn ? "Module title" : "عنوان الوحدة"}
                        required
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Select
                        value={editModLevel}
                        onValueChange={(v) =>
                          setEditModLevel(
                            v as "beginner" | "intermediate" | "advanced",
                          )
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="beginner">
                            {isEn ? "Beginner" : "مبتدئ"}
                          </SelectItem>
                          <SelectItem value="intermediate">
                            {isEn ? "Intermediate" : "متوسط"}
                          </SelectItem>
                          <SelectItem value="advanced">
                            {isEn ? "Advanced" : "متقدم"}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        type="number"
                        min={0}
                        value={editQuizEvery}
                        onChange={(e) => setEditQuizEvery(e.target.value)}
                        aria-label={
                          isEn ? "Quiz after N lessons" : "اختبار كل عدد دروس"
                        }
                      />
                    </div>
                    <div className="flex items-center gap-2 sm:col-span-2">
                      <Button type="submit" size="sm" disabled={savingModEdit}>
                        {savingModEdit
                          ? isEn
                            ? "Saving..."
                            : "حفظ..."
                          : isEn
                            ? "Save"
                            : "حفظ"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingModuleId(null)}
                      >
                        {isEn ? "Cancel" : "إلغاء"}
                      </Button>
                    </div>
                  </form>
                )}
                {activeModuleForLesson === mod.id && (
                  <form
                    onSubmit={(e) => handleCreateLesson(e, mod.id)}
                    className="space-y-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <Input
                        value={lessonTitle}
                        onChange={(e) => setLessonTitle(e.target.value)}
                        placeholder={
                          isEn ? "Lesson title" : "عنوان الدرس الجديد"
                        }
                        required
                      />
                      <Select
                        value={lessonType}
                        onValueChange={(v) =>
                          setLessonType(v as "text" | "video" | "file")
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="text">
                            {isEn ? "Text Lesson" : "درس نصي"}
                          </SelectItem>
                          <SelectItem value="video">
                            {isEn ? "Video Lesson" : "درس فيديو"}
                          </SelectItem>
                          <SelectItem value="file">
                            {isEn ? "Attachment / File" : "مرفق / ملف"}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <Select
                        value={lessonLevelType}
                        onValueChange={(v) =>
                          setLessonLevelType(v as "basic" | "advanced")
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="basic">
                            {isEn ? "Basic" : "أساسي"}
                          </SelectItem>
                          <SelectItem value="advanced">
                            {isEn ? "Advanced" : "متقدم"}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {lessonType === "video" && (
                      <div>
                        {coursePricing === "free" ? (
                          <Input
                            value={lessonVideoUrl}
                            onChange={(e) => setLessonVideoUrl(e.target.value)}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="dir-ltr text-left"
                            required
                          />
                        ) : (
                          <Input
                            value={lessonCloudflareUid}
                            onChange={(e) =>
                              setLessonCloudflareUid(e.target.value)
                            }
                            placeholder={
                              isEn
                                ? "Cloudflare Stream Video UID"
                                : "معرّف فيديو Cloudflare Stream (UID)"
                            }
                            className="dir-ltr text-left"
                            required
                          />
                        )}
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setActiveModuleForLesson(null)}
                      >
                        {isEn ? "Cancel" : "إلغاء"}
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        isLoading={creatingLesson}
                        disabled={creatingLesson}
                      >
                        {isEn ? "Create Lesson" : "حفظ الدرس"}
                      </Button>
                    </div>
                  </form>
                )}

                {mod.lessons.length === 0 ? (
                  <p className="py-2 text-center text-xs text-[var(--color-text-muted)]">
                    {isEn
                      ? "No lessons in this module yet."
                      : "لا توجد دروس في هذه الوحدة بعد."}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {mod.lessons.map((lesson) => {
                      const ready = isLessonReady(lesson);
                      return (
                      <li
                        key={lesson.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedLesson({
                            moduleId: mod.id,
                            lessonId: lesson.id,
                          });
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={(e) => {
                          e.stopPropagation();
                          handleDropLesson(mod.id, lesson.id);
                        }}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/40 px-3.5 py-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <GripVertical
                            className="h-4 w-4 cursor-grab text-[var(--color-text-muted)]"
                            aria-hidden="true"
                          />
                          {renderLessonIcon(lesson)}
                          <span className="text-sm font-medium text-[var(--color-text)]">
                            {lesson.order}. {lesson.title}
                          </span>
                          <Badge variant="secondary">
                            {lesson.levelType === "advanced"
                              ? isEn
                                ? "Advanced"
                                : "متقدم"
                              : isEn
                                ? "Basic"
                                : "أساسي"}
                          </Badge>
                          <Badge variant={ready ? "success" : "secondary"}>
                            {ready
                              ? isEn
                                ? "Ready"
                                : "جاهز"
                              : isEn
                                ? "Needs Content"
                                : "بحاجة لمحتوى"}
                          </Badge>
                          {lesson.durationMinutes != null && (
                            <Badge variant="outline" className="gap-1 tabular-nums">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {lesson.durationMinutes} {isEn ? "min" : "د"}
                            </Badge>
                          )}
                          {lesson.topic && (
                            <Badge variant="outline">{lesson.topic}</Badge>
                          )}
                          {lesson.isFreePreview && (
                            <Badge variant="success">
                              {isEn ? "Free Preview" : "معاينة مجانية"}
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="gap-1.5"
                          >
                            <Link
                              href={`/instructor/content/${courseId}/lessons/${lesson.id}`}
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>{isEn ? "Edit Lesson" : "محرر الدرس"}</span>
                            </Link>
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-red-400 hover:text-red-300"
                            onClick={() =>
                              setDeleteConfirm({
                                kind: "lesson",
                                id: lesson.id,
                                title: lesson.title,
                              })
                            }
                            aria-label={isEn ? "Delete lesson" : "حذف الدرس"}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteConfirm)}
        onOpenChange={(open) => {
          if (!open && !deletingTarget) setDeleteConfirm(null);
        }}
        title={
          deleteConfirm?.kind === "module"
            ? isEn
              ? "Delete Module"
              : "تأكيد حذف الوحدة"
            : isEn
              ? "Delete Lesson"
              : "تأكيد حذف الدرس"
        }
        description={
          deleteConfirm
            ? isEn
              ? `Are you sure you want to delete "${deleteConfirm.title}"?`
              : `هل أنت متأكد من حذف «${deleteConfirm.title}»؟`
            : ""
        }
        confirmLabel={isEn ? "Delete" : "حذف"}
        cancelLabel={isEn ? "Cancel" : "إلغاء"}
        destructive
        isLoading={deletingTarget}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
