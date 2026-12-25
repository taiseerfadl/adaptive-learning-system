"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  FileEdit,
  Layers,
  PauseCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  EmptyState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@/components/ui";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import {
  formatCourseDate,
  formatCoursePrice,
  resolveCoursePricing,
  type InstructorCoursePricing as CoursePricing,
  type InstructorCourseStatus as CourseStatus,
  type InstructorCourseSummary,
} from "@/stores/instructor-store";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";

const STATUS_META: Record<
  CourseStatus,
  { ar: string; en: string; variant: "success" | "secondary" | "destructive" }
> = {
  published: { ar: "منشورة", en: "Published", variant: "success" },
  draft: { ar: "مسودة", en: "Draft", variant: "secondary" },
  paused: { ar: "متوقفة", en: "Paused", variant: "destructive" },
};

export default function InstructorMyCoursesPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [courses, setCourses] = React.useState<InstructorCourseSummary[]>([]);
  const [trashedCourses, setTrashedCourses] = React.useState<
    InstructorCourseSummary[]
  >([]);
  const [activeTab, setActiveTab] = React.useState<"active" | "trash">(
    "active",
  );
  const [loading, setLoading] = React.useState(true);
  const [loadingTrash, setLoadingTrash] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = React.useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | CourseStatus>(
    "all",
  );
  const [pricingFilter, setPricingFilter] = React.useState<
    "all" | CoursePricing
  >("all");
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<InstructorCourseSummary | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] =
    React.useState<InstructorCourseSummary | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);

  const loadCourses = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await instructorFetch("/api/instructor/courses");
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn ? "Unable to load courses." : "تعذر تحميل الدورات."),
        );
      }
      setCourses(data.data?.courses ?? []);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Unable to load courses."
            : "تعذر تحميل الدورات.",
      );
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  const loadTrashedCourses = React.useCallback(async () => {
    setLoadingTrash(true);
    try {
      const res = await instructorFetch("/api/instructor/courses?trashed=true");
      const data = await res.json();
      if (res.ok && data.success) {
        setTrashedCourses(data.data?.courses ?? []);
      }
    } catch {
      // Non-blocking background trash count fetch
    } finally {
      setLoadingTrash(false);
    }
  }, []);

  React.useEffect(() => {
    loadCourses();
    loadTrashedCourses();
  }, [loadCourses, loadTrashedCourses]);

  const stats = React.useMemo(() => {
    const total = courses.length;
    const published = courses.filter((c) => c.status === "published").length;
    const draft = courses.filter((c) => c.status === "draft").length;
    const paused = courses.filter((c) => c.status === "paused").length;
    const totalStudents = courses.reduce((sum, c) => sum + c.studentsCount, 0);

    return { total, published, draft, paused, totalStudents };
  }, [courses]);

  const filteredCourses = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((course) => {
      const matchesStatus =
        statusFilter === "all" || course.status === statusFilter;
      const matchesPricing =
        pricingFilter === "all" || course.pricingType === pricingFilter;
      const matchesQuery =
        !q ||
        course.title.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q) ||
        course.description.toLowerCase().includes(q);
      return matchesStatus && matchesPricing && matchesQuery;
    });
  }, [courses, searchQuery, statusFilter, pricingFilter]);

  async function handleStatusChange(
    courseId: string,
    nextStatus: CourseStatus,
  ) {
    if (updatingId) return;
    setUpdatingId(courseId);
    setStatusFeedback(null);
    try {
      const res = await instructorFetch(`/api/instructor/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn
              ? "Failed to update course status."
              : "تعذر تحديث حالة الدورة."),
        );
      }

      const updatedCourse = data.data?.course;
      if (updatedCourse) {
        setCourses((prev) =>
          prev.map((c) => (c.id === courseId ? updatedCourse : c)),
        );
      }
      setStatusFeedback({
        type: "success",
        text: isEn
          ? "Course status updated successfully."
          : "تم تحديث حالة الدورة بنجاح.",
      });
    } catch (err) {
      setStatusFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : isEn
              ? "Failed to update course status."
              : "تعذر تحديث حالة الدورة.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setStatusFeedback(null);
    try {
      const res = await fetch(`/api/instructor/courses/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn ? "Failed to archive course." : "تعذر أرشفة الدورة."),
        );
      }
      const moved = deleteTarget;
      setCourses((prev) => prev.filter((c) => c.id !== moved.id));
      setTrashedCourses((prev) => [
        { ...moved, deletedAt: new Date().toISOString() },
        ...prev,
      ]);
      setStatusFeedback({
        type: "success",
        text: isEn
          ? "Course moved to trash."
          : "تم نقل الدورة إلى سلة المهملات بنجاح.",
      });
      setDeleteTarget(null);
    } catch (err) {
      setStatusFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : isEn
              ? "Failed to move course to trash."
              : "تعذر نقل الدورة إلى سلة المهملات.",
      });
    } finally {
      setDeleting(false);
    }
  }

  async function handleRestoreCourse(course: InstructorCourseSummary) {
    if (restoringId) return;
    setRestoringId(course.id);
    setStatusFeedback(null);
    try {
      const res = await instructorFetch(
        `/api/instructor/courses/${course.id}/restore`,
        { method: "POST" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn ? "Failed to restore course." : "تعذر استعادة الدورة."),
        );
      }
      const restored = data.data?.course ?? { ...course, deletedAt: null };
      setTrashedCourses((prev) => prev.filter((c) => c.id !== course.id));
      setCourses((prev) => [restored, ...prev]);
      setStatusFeedback({
        type: "success",
        text: isEn
          ? "Course restored from trash."
          : "تمت استعادة الدورة من سلة المهملات بنجاح.",
      });
    } catch (err) {
      setStatusFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : isEn
              ? "Failed to restore course."
              : "تعذر استعادة الدورة.",
      });
    } finally {
      setRestoringId(null);
    }
  }

  async function handleConfirmPermanentDelete() {
    if (!permanentDeleteTarget || deleting) return;
    setDeleting(true);
    setStatusFeedback(null);
    try {
      const res = await instructorFetch(
        `/api/instructor/courses/${permanentDeleteTarget.id}?permanent=true`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn
              ? "Failed to permanently delete course."
              : "تعذر الحذف النهائي للدورة."),
        );
      }
      setTrashedCourses((prev) =>
        prev.filter((c) => c.id !== permanentDeleteTarget.id),
      );
      setStatusFeedback({
        type: "success",
        text: isEn
          ? "Course permanently deleted."
          : "تم حذف الدورة نهائيًا بنجاح.",
      });
      setPermanentDeleteTarget(null);
    } catch (err) {
      setStatusFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : isEn
              ? "Failed to permanently delete course."
              : "تعذر الحذف النهائي للدورة.",
      });
      setPermanentDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("all");
    setPricingFilter("all");
  }

  const statItems = [
    {
      label: isEn ? "Total Courses" : "إجمالي الدورات",
      value: stats.total,
      hint: isEn ? "All created courses" : "كل الدورات المسجلة",
      icon: BookOpen,
      tone: "bg-blue-500/10 text-blue-400",
    },
    {
      label: isEn ? "Published Courses" : "الدورات المنشورة",
      value: stats.published,
      hint: isEn ? "Available to students" : "متاحة للطلاب حاليًا",
      icon: CheckCircle2,
      tone: "bg-emerald-500/10 text-emerald-400",
    },
    {
      label: isEn ? "Drafts & Paused" : "المسودات والمتوقفة",
      value: stats.draft + stats.paused,
      hint: isEn
        ? `${stats.draft} draft • ${stats.paused} paused`
        : `${stats.draft} مسودة • ${stats.paused} متوقفة`,
      icon: FileEdit,
      tone: "bg-amber-500/10 text-amber-400",
    },
    {
      label: isEn ? "Enrolled Students" : "الطلاب المسجلون",
      value: stats.totalStudents,
      hint: isEn ? "Across all courses" : "في جميع دوراتك",
      icon: Users,
      tone: "bg-teal-500/10 text-teal-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header — Stitch layout & primary CTA button */}
      <PageHeader
        title={
          isEn
            ? "Course Management & Curriculum"
            : "إدارة الدورات وبناء المنهج"
        }
        description={
          isEn
            ? "Create your courses and organize levels, units, and lessons with YouTube and Cloudflare Stream."
            : "أنشئ دوراتك التدريبية، ونظّم المستويات والوحدات والدروس مع دعم يوتيوب والبث المحمي."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "My Courses" : "دوراتي" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <InstructorBackButton fallbackHref="/instructor" />
            <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("active")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === "active"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]"
                }`}
              >
                {isEn
                  ? `Active (${courses.length})`
                  : `الدورات (${courses.length})`}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("trash")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === "trash"
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)]"
                }`}
              >
                {isEn
                  ? `Trash (${trashedCourses.length})`
                  : `سلة المهملات (${trashedCourses.length})`}
              </button>
            </div>
            <Link
              href="/instructor/my-courses/create"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-blue-950/40 transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>{isEn ? "Create New Course" : "إنشاء دورة جديدة"}</span>
            </Link>
          </div>
        }
      />

      {/* Summary Stats Grid */}
      <section
        aria-label={isEn ? "Courses summary" : "ملخص الدورات"}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {statItems.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[var(--color-text-muted)]">
                    {item.label}
                  </p>
                  <p className="text-2xl font-bold tabular-nums text-[var(--color-text)]">
                    {loading ? "—" : item.value}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {item.hint}
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>
            </Card>
          );
        })}
      </section>

      {statusFeedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            statusFeedback.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {statusFeedback.text}
        </div>
      )}

      {/* Stitch Filters Bar (12-col grid) */}
      <Card className="p-4">
        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
          <div className="relative flex items-center md:col-span-6">
            <Search
              className="pointer-events-none absolute start-3 h-4 w-4 text-[var(--color-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isEn
                  ? "Search by course title or category..."
                  : "ابحث عن دورة بالعنوان أو التخصص..."
              }
              aria-label={isEn ? "Search courses" : "البحث في الدورات"}
              className="h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] pe-3 ps-10 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as "all" | CourseStatus)}
            >
              <SelectTrigger aria-label={isEn ? "Filter by status" : "تصفية حسب الحالة"}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {isEn ? `All Statuses (${stats.total})` : `جميع الحالات (${stats.total})`}
                </SelectItem>
                <SelectItem value="published">
                  {isEn ? `Published (${stats.published})` : `منشورة (${stats.published})`}
                </SelectItem>
                <SelectItem value="draft">
                  {isEn ? `Draft (${stats.draft})` : `مسودة (${stats.draft})`}
                </SelectItem>
                <SelectItem value="paused">
                  {isEn ? `Paused (${stats.paused})` : `متوقفة (${stats.paused})`}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              value={pricingFilter}
              onValueChange={(v) =>
                setPricingFilter(v as "all" | CoursePricing)
              }
            >
              <SelectTrigger aria-label={isEn ? "Filter by type" : "تصفية حسب النوع"}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {isEn ? "Free & Paid" : "مجانية ومدفوعة"}
                </SelectItem>
                <SelectItem value="free">
                  {isEn ? "Free Courses" : "دورات مجانية"}
                </SelectItem>
                <SelectItem value="paid">
                  {isEn ? "Paid Courses" : "دورات مدفوعة"}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Loading / Error / Empty / Courses Grid */}
      {activeTab === "trash" ? (
        <section aria-label={isEn ? "Trash" : "سلة المهملات"} className="space-y-4">
          {loadingTrash ? (
            <Skeleton className="h-44 w-full rounded-xl" />
          ) : trashedCourses.length === 0 ? (
            <EmptyState
              icon={Trash2}
              title={isEn ? "Trash is empty" : "سلة المهملات فارغة"}
              description={
                isEn
                  ? "Deleted courses appear here so you can restore or permanently remove them."
                  : "تظهر هنا الدورات المنقولة إلى سلة المهملات لتتمكن من استعادتها أو حذفها نهائيًا."
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {trashedCourses.map((course) => (
                <Card key={course.id} className="flex flex-col justify-between">
                  <CardContent className="space-y-2 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-[var(--color-text)]">
                        {course.title}
                      </h3>
                      <Badge variant="secondary">{course.category}</Badge>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {isEn ? "Deleted on:" : "تاريخ الحذف:"}{" "}
                      <span className="tabular-nums">
                        {formatCourseDate(course.deletedAt, locale)}
                      </span>
                      {" · "}
                      {isEn
                        ? `${course.studentsCount} enrolled`
                        : `${course.studentsCount} طالب مسجل`}
                    </p>
                  </CardContent>
                  <CardFooter className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--color-border)] px-5 py-3">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={restoringId === course.id || deleting}
                      onClick={() => handleRestoreCourse(course)}
                      className="gap-1.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? "Restore" : "استعادة"}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={deleting || restoringId === course.id}
                      onClick={() => setPermanentDeleteTarget(course)}
                      className="gap-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? "Delete Permanently" : "حذف نهائي"}</span>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </section>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {[1, 2].map((item) => (
            <Card key={item} className="space-y-4 overflow-hidden p-5">
              <Skeleton className="h-36 w-full rounded-lg" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-9 w-full" />
            </Card>
          ))}
        </div>
      ) : loadError ? (
        <EmptyState
          icon={BookOpen}
          title={isEn ? "Unable to load courses" : "تعذر تحميل الدورات"}
          description={loadError}
          actionLabel={isEn ? "Retry" : "إعادة المحاولة"}
          onAction={loadCourses}
        />
      ) : filteredCourses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={
            courses.length === 0
              ? isEn
                ? "No courses yet"
                : "لا توجد دورات حتى الآن"
              : isEn
                ? "No matching courses"
                : "لا توجد دورات مطابقة"
          }
          description={
            courses.length === 0
              ? isEn
                ? "Start by creating your first course, then add levels, units, and lessons."
                : "ابدأ بإنشاء دورتك الأولى ثم أضف المستويات والوحدات والدروس لتكون جاهزة للطلاب."
              : isEn
                ? "Try adjusting your search keywords or resetting the status and type filters."
                : "جرّب تغيير كلمات البحث أو إعادة ضبط فلاتر الحالة ونوع الدورة."
          }
          actionLabel={
            courses.length === 0
              ? isEn
                ? "Create New Course"
                : "إنشاء دورة جديدة"
              : isEn
                ? "Reset Filters"
                : "إعادة ضبط الفلاتر"
          }
          onAction={
            courses.length === 0
              ? () => router.push("/instructor/my-courses/create")
              : resetFilters
          }
        />
      ) : (
        <section
          aria-label={isEn ? "Courses list" : "قائمة دوراتي"}
          className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2"
        >
          {filteredCourses.map((course) => {
            const statusMeta = STATUS_META[course.status];
            const resolvedPricing = resolveCoursePricing(course);
            const effectiveLabel = formatCoursePrice(
              resolvedPricing.effectivePricingType,
              resolvedPricing.effectivePrice,
              resolvedPricing.currency,
              locale,
            );
            const originalLabel = formatCoursePrice(
              "paid",
              resolvedPricing.originalPrice,
              resolvedPricing.currency,
              locale,
            );

            return (
              <Card
                key={course.id}
                className="flex h-full flex-col justify-between overflow-hidden transition-colors hover:border-[var(--color-border-strong)]"
              >
                <div>
                  {/* Cover image matching Stitch 2-col card */}
                  <Link
                    href={`/instructor/my-courses/${course.id}`}
                    className="block h-40 w-full overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-surface-hover)]"
                  >
                    <img
                      src={course.thumbnailUrl}
                      alt={course.title}
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                    />
                  </Link>

                  <CardContent className="flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            resolvedPricing.effectivePricingType === "free"
                              ? "default"
                              : "secondary"
                          }
                        >
                          {(resolvedPricing.isDiscountActive ||
                            resolvedPricing.isFreeOfferActive) && (
                            <span className="line-through opacity-75">
                              {originalLabel}
                            </span>
                          )}
                          <span>
                            {resolvedPricing.effectivePricingType === "free"
                              ? effectiveLabel
                              : `${isEn ? "Paid" : "مدفوعة"} • ${effectiveLabel}`}
                          </span>
                        </Badge>
                        {resolvedPricing.isFreeOfferActive ? (
                          <Badge variant="success">
                            {isEn ? "Limited Free" : "عرض مجاني"}
                          </Badge>
                        ) : resolvedPricing.isDiscountActive &&
                          resolvedPricing.discountPercent !== null ? (
                          <Badge variant="success">
                            {isEn
                              ? `-${resolvedPricing.discountPercent}%`
                              : `خصم ${resolvedPricing.discountPercent}%`}
                          </Badge>
                        ) : null}
                      </div>
                      <Badge variant={statusMeta.variant}>
                        {isEn ? statusMeta.en : statusMeta.ar}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
                      <span className="font-medium text-blue-400">
                        {course.category}
                      </span>
                      <span>
                        {isEn ? "Updated:" : "آخر تحديث:"}{" "}
                        {formatCourseDate(course.updatedAt, locale)}
                      </span>
                    </div>

                    <Link
                      href={`/instructor/my-courses/${course.id}`}
                      className="line-clamp-2 text-lg font-bold leading-snug text-[var(--color-text)] transition-colors hover:text-blue-400"
                    >
                      {course.title}
                    </Link>

                    <p className="line-clamp-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
                      {course.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs tabular-nums text-[var(--color-text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <Layers
                          className="h-3.5 w-3.5 text-[var(--color-text-muted)]"
                          aria-hidden="true"
                        />
                        {course.modulesCount} {isEn ? "modules" : "وحدات"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen
                          className="h-3.5 w-3.5 text-[var(--color-text-muted)]"
                          aria-hidden="true"
                        />
                        {course.lessonsCount} {isEn ? "lessons" : "دروس"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users
                          className="h-3.5 w-3.5 text-[var(--color-text-muted)]"
                          aria-hidden="true"
                        />
                        {course.studentsCount} {isEn ? "students" : "طالب"}
                      </span>
                    </div>
                  </CardContent>
                </div>

                {/* Stitch Card Footer Actions */}
                <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-bg)]/40 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button asChild size="sm">
                      <Link href={`/instructor/my-courses/${course.id}/modules`}>
                        {isEn ? "Build Curriculum" : "بناء المنهج"}
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/instructor/my-courses/${course.id}/edit`}>
                        <Pencil className="me-1 h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Edit" : "تعديل"}</span>
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/instructor/my-courses/${course.id}`}>
                        <span>{isEn ? "Details" : "التفاصيل"}</span>
                      </Link>
                    </Button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {course.status !== "published" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={updatingId === course.id}
                        isLoading={updatingId === course.id}
                        onClick={() => handleStatusChange(course.id, "published")}
                      >
                        {isEn ? "Publish" : "نشر"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={updatingId === course.id}
                        isLoading={updatingId === course.id}
                        onClick={() => handleStatusChange(course.id, "paused")}
                      >
                        <PauseCircle
                          className="me-1 h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>{isEn ? "Pause" : "إيقاف"}</span>
                      </Button>
                    )}

                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-9 w-9 text-red-400 hover:text-red-300"
                      onClick={() => setDeleteTarget(course)}
                      aria-label={
                        isEn
                          ? `Archive ${course.title}`
                          : `أرشفة ${course.title}`
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </section>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={isEn ? "Move Course to Trash" : "نقل الدورة إلى سلة المهملات"}
        description={
          deleteTarget
            ? isEn
              ? `Are you sure you want to move "${deleteTarget.title}" to trash? You can restore it later.`
              : `هل أنت متأكد من نقل الدورة «${deleteTarget.title}» إلى سلة المهملات؟ يمكنك استعادتها لاحقًا دون فقدان بيانات الطلاب.`
            : undefined
        }
        confirmLabel={isEn ? "Move to Trash" : "نقل إلى سلة المهملات"}
        cancelLabel={isEn ? "Cancel" : "إلغاء"}
        destructive
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
      />

      <ConfirmModal
        open={Boolean(permanentDeleteTarget)}
        onOpenChange={(open) => {
          if (!open) setPermanentDeleteTarget(null);
        }}
        title={isEn ? "Permanent Delete" : "تأكيد الحذف النهائي"}
        description={
          permanentDeleteTarget
            ? isEn
              ? `This will permanently delete "${permanentDeleteTarget.title}" from the database. Deletion is blocked if students are enrolled.`
              : `سيتم حذف الدورة «${permanentDeleteTarget.title}» نهائيًا من قاعدة البيانات. يُمنع الحذف النهائي تلقائيًا إذا كان هناك طلاب مسجلون.`
            : undefined
        }
        confirmLabel={isEn ? "Delete Permanently" : "حذف نهائي"}
        cancelLabel={isEn ? "Cancel" : "إلغاء"}
        destructive
        isLoading={deleting}
        onConfirm={handleConfirmPermanentDelete}
      />
    </div>
  );
}
