"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  FolderOpen,
  Layers,
  PauseCircle,
  Pencil,
  Plus,
  Send,
  Tag,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/layout";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import {
  formatCourseDate,
  formatCoursePrice,
  resolveCoursePricing,
  type InstructorCourseStatus,
  type InstructorCourseSummary,
} from "@/stores/instructor-store";

interface CourseDetailState extends InstructorCourseSummary {
  enrollmentOpen?: boolean;
  maxStudents?: number | null;
  enrollmentStartsAt?: string | null;
  enrollmentEndsAt?: string | null;
  enrollmentMode?: "auto" | "manual";
}

const STATUS_BADGE_MAP: Record<
  InstructorCourseStatus,
  { ar: string; en: string; variant: "success" | "secondary" | "destructive" }
> = {
  published: { ar: "منشورة", en: "Published", variant: "success" },
  draft: { ar: "مسودة", en: "Draft", variant: "secondary" },
  paused: { ar: "متوقفة", en: "Paused", variant: "destructive" },
};

export default function InstructorCourseDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";

  const courseId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const [course, setCourse] = React.useState<CourseDetailState | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);
  const [publishFeedback, setPublishFeedback] = React.useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  React.useEffect(() => {
    if (!courseId) return;
    let cancelled = false;

    async function fetchCourse() {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`/api/instructor/courses/${courseId}`, {
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(
            data.message ||
              (isEn ? "Course not found." : "لم يتم العثور على الدورة."),
          );
        }
        if (!cancelled) {
          setCourse(data.data?.course ?? null);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : isEn
                ? "Failed to load course details."
                : "تعذر جلب تفاصيل الدورة.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchCourse();
    return () => {
      cancelled = true;
    };
  }, [courseId, isEn]);

  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-56 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!course || loadError) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={isEn ? "Course Details" : "تفاصيل الدورة"}
          description={
            isEn
              ? "View course information, content structure, and progress."
              : "عرض معلومات الدورة، المحتوى التعليمي، وإحصائيات التقدم."
          }
          breadcrumbItems={[
            { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
            {
              label: isEn ? "My Courses" : "دوراتي",
              href: "/instructor/my-courses",
            },
            { label: isEn ? "Course Not Found" : "غير موجودة" },
          ]}
          actions={
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href="/instructor/my-courses">
                <BackArrow className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Back to My Courses" : "العودة إلى دوراتي"}</span>
              </Link>
            </Button>
          }
        />

        <EmptyState
          icon={BookOpen}
          title={isEn ? "Course not found" : "لم يتم العثور على الدورة"}
          description={
            loadError ||
            (isEn
              ? "The selected course could not be found in your courses list."
              : "تعذّر العثور على الدورة المطلوبة ضمن قائمة دوراتك الحالية.")
          }
          actionLabel={isEn ? "Back to My Courses" : "العودة إلى دوراتي"}
          onAction={() => router.push("/instructor/my-courses")}
        />
      </div>
    );
  }

  const statusMeta = STATUS_BADGE_MAP[course.status];
  const resolvedPricing = resolveCoursePricing(course);
  const formattedPrice = formatCoursePrice(
    resolvedPricing.effectivePricingType,
    resolvedPricing.effectivePrice,
    resolvedPricing.currency,
    locale,
  );
  const formattedOriginalPrice = formatCoursePrice(
    "paid",
    resolvedPricing.originalPrice,
    resolvedPricing.currency,
    locale,
  );
  const modulesList = course.modules ?? [];
  const hasModules = modulesList.length > 0;
  const remainingSeats =
    course.maxStudents != null
      ? Math.max(0, course.maxStudents - course.studentsCount)
      : null;

  async function updateStatus(nextStatus: "published" | "paused") {
    if (!course || updatingStatus) return;
    setUpdatingStatus(true);
    setPublishFeedback(null);
    try {
      const res = await fetch(`/api/instructor/courses/${course.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn ? "Unable to update status." : "تعذر تحديث حالة الدورة."),
        );
      }
      setCourse(data.data?.course ?? course);
      setPublishFeedback({
        type: "success",
        text:
          nextStatus === "published"
            ? isEn
              ? "Course published directly."
              : "تم نشر الدورة مباشرة بنجاح."
            : isEn
              ? "Course paused. New enrollments are closed."
              : "تم إيقاف الدورة مؤقتًا ولا تقبل تسجيلات جديدة.",
      });
    } catch (err) {
      setPublishFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : isEn
              ? "Unable to update status."
              : "تعذر تحديث حالة الدورة.",
      });
    } finally {
      setUpdatingStatus(false);
    }
  }

  const statCards = [
    {
      label: isEn ? "Total Students" : "إجمالي الطلاب",
      value: String(course.studentsCount),
      icon: Users,
      tone: "bg-blue-500/10 text-blue-400",
    },
    {
      label: isEn ? "Modules" : "عدد الوحدات",
      value: String(course.modulesCount),
      icon: Layers,
      tone: "bg-indigo-500/10 text-indigo-400",
    },
    {
      label: isEn ? "Lessons" : "عدد الدروس",
      value: String(course.lessonsCount),
      icon: BookOpen,
      tone: "bg-emerald-500/10 text-emerald-400",
    },
    {
      label: isEn ? "Completion Rate" : "نسبة إكمال الدورة",
      value:
        course.completionRate != null
          ? `${course.completionRate}%`
          : isEn
            ? "Unavailable"
            : "غير متوفرة",
      icon: TrendingUp,
      tone: "bg-amber-500/10 text-amber-400",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={course.title}
        description={course.description}
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          {
            label: isEn ? "My Courses" : "دوراتي",
            href: "/instructor/my-courses",
          },
          { label: course.title },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href="/instructor/my-courses">
                <BackArrow className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Back to My Courses" : "العودة إلى دوراتي"}</span>
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <Link href={`/instructor/my-courses/${course.id}/edit`}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Edit Course" : "تعديل الدورة"}</span>
              </Link>
            </Button>
            {course.status !== "published" ? (
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                disabled={updatingStatus}
                isLoading={updatingStatus}
                onClick={() => updateStatus("published")}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>
                  {course.status === "paused"
                    ? isEn
                      ? "Republish Course"
                      : "إعادة نشر الدورة"
                    : isEn
                      ? "Publish Course"
                      : "نشر الدورة"}
                </span>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={updatingStatus}
                isLoading={updatingStatus}
                onClick={() => updateStatus("paused")}
              >
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Pause Course" : "إيقاف مؤقت"}</span>
              </Button>
            )}
          </div>
        }
      />

      {publishFeedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${
            publishFeedback.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {publishFeedback.type === "success" && (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{publishFeedback.text}</span>
        </div>
      )}

      {/* بطاقة الغلاف والشارات الأساسية */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-surface-hover)] lg:col-span-4 lg:aspect-auto lg:min-h-[210px] lg:border-b-0 lg:border-e">
            <img
              src={course.thumbnailUrl}
              alt={course.title}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-8">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={statusMeta.variant}>
                  {isEn ? statusMeta.en : statusMeta.ar}
                </Badge>
                <Badge
                  variant={
                    resolvedPricing.effectivePricingType === "free"
                      ? "default"
                      : "secondary"
                  }
                >
                  {resolvedPricing.effectivePricingType === "free"
                    ? formattedPrice
                    : `${isEn ? "Paid" : "مدفوعة"} • ${formattedPrice}`}
                </Badge>
                {resolvedPricing.isFreeOfferActive && (
                  <Badge variant="success">
                    {isEn ? "Free Limited Offer" : "مجانية لفترة محدودة"}
                  </Badge>
                )}
                {resolvedPricing.isDiscountActive &&
                  resolvedPricing.discountPercent !== null && (
                    <Badge variant="success">
                      {isEn
                        ? `Special Offer • -${resolvedPricing.discountPercent}%`
                        : `عرض خاص • خصم ${resolvedPricing.discountPercent}%`}
                    </Badge>
                  )}
                <Badge variant="outline">{course.category}</Badge>
              </div>

              <h2 className="text-lg font-bold text-[var(--color-text)]">
                {course.title}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {course.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-4">
              <Button asChild size="sm" variant="outline" className="gap-1.5">
                <Link href={`/instructor/my-courses/${course.id}/modules`}>
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>{isEn ? "Manage Content" : "إدارة المحتوى"}</span>
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="gap-1.5">
                <Link href={`/instructor/my-courses/${course.id}/students`}>
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>{isEn ? "Enrolled Students" : "الطلاب المسجلون"}</span>
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* بطاقات الإحصائيات */}
      <section
        aria-label={isEn ? "Course statistics" : "إحصائيات الدورة"}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[var(--color-text-muted)]">
                    {item.label}
                  </p>
                  <p className="text-xl font-bold text-[var(--color-text)]">
                    {item.value}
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

      {/* معلومات الدورة + إعدادات التسجيل */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">
              {isEn ? "Course Information" : "معلومات الدورة"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--color-text-muted)]">
                {isEn ? "Description" : "وصف الدورة"}
              </p>
              <p className="text-sm leading-relaxed text-[var(--color-text)]">
                {course.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--color-border)] pt-4 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/40 p-3">
                <Tag
                  className="mt-0.5 h-4 w-4 shrink-0 text-blue-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isEn ? "Category" : "التصنيف"}
                  </p>
                  <p className="text-sm font-medium text-[var(--color-text)]">
                    {course.category}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/40 p-3">
                <Wallet
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isEn ? "Pricing" : "نوع الدورة والسعر"}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[var(--color-text)]">
                    {(resolvedPricing.isDiscountActive ||
                      resolvedPricing.isFreeOfferActive) && (
                      <span className="text-xs text-[var(--color-text-muted)] line-through">
                        {formattedOriginalPrice}
                      </span>
                    )}
                    <span>
                      {resolvedPricing.effectivePricingType === "free"
                        ? formattedPrice
                        : `${isEn ? "Paid" : "مدفوعة"} (${formattedPrice})`}
                    </span>
                  </div>
                </div>
              </div>

              {(course.createdAt || course.updatedAt) && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/40 p-3 sm:col-span-2">
                  <Calendar
                    className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400"
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap gap-x-6 gap-y-1">
                    {course.createdAt && (
                      <div>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {isEn ? "Created at" : "تاريخ الإنشاء"}
                        </p>
                        <p className="text-sm font-medium text-[var(--color-text)]">
                          {formatCourseDate(course.createdAt, locale)}
                        </p>
                      </div>
                    )}
                    {course.updatedAt && (
                      <div>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {isEn ? "Last updated" : "آخر تحديث"}
                        </p>
                        <p className="text-sm font-medium text-[var(--color-text)]">
                          {formatCourseDate(course.updatedAt, locale)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* إعدادات التسجيل والمقاعد */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3
                className="h-4 w-4 text-blue-400"
                aria-hidden="true"
              />
              <span>
                {isEn ? "Enrollment & Seats" : "التسجيل والمقاعد"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] p-3">
              <span className="text-[var(--color-text-muted)]">
                {isEn ? "Enrollment Status" : "حالة التسجيل"}
              </span>
              <Badge variant={course.enrollmentOpen ? "success" : "destructive"}>
                {course.enrollmentOpen
                  ? isEn
                    ? "Open"
                    : "مفتوح"
                  : isEn
                    ? "Closed"
                    : "مغلق"}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] p-3">
              <span className="text-[var(--color-text-muted)]">
                {isEn ? "Approval Mode" : "طريقة القبول"}
              </span>
              <span className="font-medium text-[var(--color-text)]">
                {course.enrollmentMode === "manual"
                  ? isEn
                    ? "Manual by Instructor"
                    : "قبول يدوي"
                  : isEn
                    ? "Automatic"
                    : "قبول تلقائي"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-[var(--color-border)] p-2.5">
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  {isEn ? "Enrolled" : "المسجلون"}
                </p>
                <p className="mt-1 font-bold text-[var(--color-text)]">
                  {course.studentsCount}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] p-2.5">
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  {isEn ? "Max Seats" : "الحد الأقصى"}
                </p>
                <p className="mt-1 font-bold text-[var(--color-text)]">
                  {course.maxStudents ?? (isEn ? "∞" : "غير محدود")}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] p-2.5">
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  {isEn ? "Remaining" : "المتبقي"}
                </p>
                <p className="mt-1 font-bold text-[var(--color-text)]">
                  {remainingSeats ?? (isEn ? "∞" : "غير محدود")}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* قسم محتوى الدورة */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FolderOpen
              className="h-4 w-4 text-blue-400"
              aria-hidden="true"
            />
            <span>{isEn ? "Course Content" : "محتوى الدورة"}</span>
          </CardTitle>
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link href={`/instructor/my-courses/${course.id}/modules`}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Manage Modules & Lessons" : "إدارة الوحدات والدروس"}</span>
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {hasModules ? (
            <div className="space-y-3">
              {modulesList.map((mod) => (
                <div
                  key={mod.id}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/40 p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      {mod.order}. {mod.title}
                    </h3>
                    <Badge variant="secondary">
                      {mod.lessons.length} {isEn ? "lessons" : "دروس"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Layers}
              title={
                isEn
                  ? "No modules or lessons yet"
                  : "لا توجد وحدات أو دروس بعد"
              }
              description={
                isEn
                  ? "Start adding modules, levels, and lessons to this course."
                  : "ابدأ بإضافة المستويات والوحدات والدروس لهذه الدورة."
              }
              actionLabel={
                isEn ? "Add Course Content" : "إضافة محتوى للدورة"
              }
              onAction={() =>
                router.push(`/instructor/my-courses/${course.id}/modules`)
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
