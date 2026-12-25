"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ImageIcon,
  Percent,
  Save,
  Settings2,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import { CourseImagePicker } from "@/components/instructor/course-image-picker";
import { CourseVideoPlatformPanel } from "@/components/instructor/course-video-platform-panel";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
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
  Switch,
  Textarea,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import {
  COURSE_CATEGORIES,
  COURSE_CURRENCIES,
  calculateDiscountPercent,
  formatCourseDate,
  formatCoursePrice,
  resolveCoursePricing,
  type CourseCurrency,
  type InstructorCoursePricing,
  type InstructorCourseSummary,
} from "@/stores/instructor-store";

interface CourseEditData extends InstructorCourseSummary {
  enrollmentOpen?: boolean;
  maxStudents?: number | null;
  enrollmentStartsAt?: string | null;
  enrollmentEndsAt?: string | null;
  enrollmentMode?: "auto" | "manual";
}

function toDateInputValue(isoValue?: string | null): string {
  if (!isoValue) return "";
  return isoValue.slice(0, 10);
}

export default function EditInstructorCoursePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const courseId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const detailsHref = courseId
    ? `/instructor/my-courses/${courseId}`
    : "/instructor/my-courses";

  const [course, setCourse] = React.useState<CourseEditData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || uploadingImage) return;
    setUploadingImage(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload/image", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.data?.url) {
        throw new Error(
          data.message ||
            (isEn ? "Failed to upload cover image." : "تعذر رفع صورة الغلاف."),
        );
      }
      setThumbnailUrl(data.data.url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to upload cover image."
            : "تعذر رفع صورة الغلاف.",
      );
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  }

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState<string>(COURSE_CATEGORIES[0]);
  const [thumbnailUrl, setThumbnailUrl] = React.useState(
    "/images/course-placeholder.png",
  );
  const [pricingType, setPricingType] =
    React.useState<InstructorCoursePricing>("free");
  const [price, setPrice] = React.useState("0");
  const [currency, setCurrency] = React.useState<CourseCurrency>("USD");
  const [discountPrice, setDiscountPrice] = React.useState("");
  const [discountStartsAt, setDiscountStartsAt] = React.useState("");
  const [discountEndsAt, setDiscountEndsAt] = React.useState("");
  const [isFreeOffer, setIsFreeOffer] = React.useState(false);
  const [freeOfferStartsAt, setFreeOfferStartsAt] = React.useState("");
  const [freeOfferEndsAt, setFreeOfferEndsAt] = React.useState("");
  const [enrollmentOpen, setEnrollmentOpen] = React.useState(true);
  const [maxStudents, setMaxStudents] = React.useState("");
  const [enrollmentStartsAt, setEnrollmentStartsAt] = React.useState("");
  const [enrollmentEndsAt, setEnrollmentEndsAt] = React.useState("");
  const [enrollmentMode, setEnrollmentMode] = React.useState<"auto" | "manual">(
    "auto",
  );

  React.useEffect(() => {
    if (!courseId) return;
    let cancelled = false;

    async function loadCourse() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/instructor/courses/${courseId}`, {
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.data?.course) {
          throw new Error(
            data.message ||
              (isEn ? "Course not found." : "لم يتم العثور على الدورة."),
          );
        }
        if (cancelled) return;
        const c = data.data.course as CourseEditData;
        setCourse(c);
        setTitle(c.title);
        setDescription(c.description);
        setCategory(c.category || COURSE_CATEGORIES[0]);
        setThumbnailUrl(c.thumbnailUrl || "/images/course-placeholder.png");
        setPricingType(c.pricingType);
        setPrice(String(c.price ?? 0));
        setCurrency(c.currency ?? "USD");
        setDiscountPrice(
          c.discountPrice != null ? String(c.discountPrice) : "",
        );
        setDiscountStartsAt(toDateInputValue(c.discountStartsAt));
        setDiscountEndsAt(toDateInputValue(c.discountEndsAt));
        setIsFreeOffer(Boolean(c.isFreeOffer));
        setFreeOfferStartsAt(toDateInputValue(c.freeOfferStartsAt));
        setFreeOfferEndsAt(toDateInputValue(c.freeOfferEndsAt));
        setEnrollmentOpen(c.enrollmentOpen ?? true);
        setMaxStudents(c.maxStudents != null ? String(c.maxStudents) : "");
        setEnrollmentStartsAt(toDateInputValue(c.enrollmentStartsAt));
        setEnrollmentEndsAt(toDateInputValue(c.enrollmentEndsAt));
        setEnrollmentMode(c.enrollmentMode ?? "auto");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isEn
                ? "Failed to load course."
                : "تعذر تحميل بيانات الدورة.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadCourse();
    return () => {
      cancelled = true;
    };
  }, [courseId, isEn]);

  const parsedPriceNum = Number(price) || 0;
  const parsedDiscountNum = discountPrice.trim() ? Number(discountPrice) : null;
  const autoDiscountPercent = calculateDiscountPercent(
    parsedPriceNum,
    parsedDiscountNum,
  );
  const livePricing = resolveCoursePricing({
    pricingType,
    price: pricingType === "free" ? 0 : parsedPriceNum,
    currency: pricingType === "free" ? null : currency,
    discountPrice: parsedDiscountNum,
    discountStartsAt: discountStartsAt
      ? `${discountStartsAt}T00:00:00.000Z`
      : null,
    discountEndsAt: discountEndsAt ? `${discountEndsAt}T23:59:59.999Z` : null,
    isFreeOffer,
    freeOfferStartsAt: freeOfferStartsAt
      ? `${freeOfferStartsAt}T00:00:00.000Z`
      : null,
    freeOfferEndsAt: freeOfferEndsAt
      ? `${freeOfferEndsAt}T23:59:59.999Z`
      : null,
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={isEn ? "Edit Course" : "تعديل الدورة"}
          breadcrumbItems={[
            { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
            {
              label: isEn ? "My Courses" : "دوراتي",
              href: "/instructor/my-courses",
            },
            { label: isEn ? "Edit Course" : "تعديل الدورة" },
          ]}
        />
        <EmptyState
          icon={BookOpen}
          title={isEn ? "Course not found" : "لم يتم العثور على الدورة"}
          description={error ?? undefined}
          actionLabel={isEn ? "Back to My Courses" : "العودة إلى دوراتي"}
          onAction={() => router.push("/instructor/my-courses")}
        />
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!course || submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const hasDiscount =
        pricingType === "paid" && discountPrice.trim().length > 0;
      const parsedDiscount = hasDiscount ? Number(discountPrice) : null;
      const parsedMax = maxStudents.trim() ? Number(maxStudents) : null;

      const res = await fetch(`/api/instructor/courses/${course.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          thumbnailUrl:
            thumbnailUrl.trim() || "/images/course-placeholder.png",
          pricingType,
          price: pricingType === "free" ? 0 : Number(price),
          currency: pricingType === "free" ? null : currency,
          discountPrice: hasDiscount ? parsedDiscount : null,
          discountStartsAt: hasDiscount ? discountStartsAt || null : null,
          discountEndsAt: hasDiscount ? discountEndsAt || null : null,
          isFreeOffer: pricingType === "paid" && isFreeOffer,
          freeOfferStartsAt:
            pricingType === "paid" && isFreeOffer
              ? freeOfferStartsAt || null
              : null,
          freeOfferEndsAt:
            pricingType === "paid" && isFreeOffer
              ? freeOfferEndsAt || null
              : null,
          enrollmentOpen,
          maxStudents: parsedMax,
          enrollmentStartsAt: enrollmentStartsAt || null,
          enrollmentEndsAt: enrollmentEndsAt || null,
          enrollmentMode,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const firstFieldError = data.errors
          ? Object.values(data.errors).flat()[0]
          : null;
        throw new Error(
          (typeof firstFieldError === "string" && firstFieldError) ||
            data.message ||
            (isEn ? "Failed to update course." : "تعذر تحديث الدورة."),
        );
      }

      router.push(detailsHref);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Unexpected error while updating."
            : "حدث خطأ غير متوقع أثناء التحديث.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const availableCategories = COURSE_CATEGORIES.includes(
    category as (typeof COURSE_CATEGORIES)[number],
  )
    ? COURSE_CATEGORIES
    : ([category, ...COURSE_CATEGORIES] as const);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Edit Course" : "تعديل الدورة"}
        description={course.title}
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          {
            label: isEn ? "My Courses" : "دوراتي",
            href: "/instructor/my-courses",
          },
          { label: course.title, href: detailsHref },
          { label: isEn ? "Edit" : "تعديل الدورة" },
        ]}
        actions={
          <InstructorBackButton
            fallbackHref={detailsHref}
            labelAr="العودة إلى تفاصيل الدورة"
            labelEn="Back to Course Details"
          />
        }
      />

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div className="space-y-6 lg:col-span-8">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {isEn ? "Course Details & Pricing" : "بيانات الدورة والتسعير"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="edit-course-title"
                  className="block text-sm font-medium text-[var(--color-text)]"
                >
                  {isEn ? "Course Title" : "عنوان الدورة"}
                </label>
                <Input
                  id="edit-course-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="edit-course-description"
                  className="block text-sm font-medium text-[var(--color-text)]"
                >
                  {isEn ? "Course Description" : "وصف الدورة"}
                </label>
                <Textarea
                  id="edit-course-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="edit-course-category"
                  className="block text-sm font-medium text-[var(--color-text)]"
                >
                  {isEn ? "Category" : "التصنيف"}
                </label>
                <Input
                  id="edit-course-category"
                  list="edit-course-categories-list"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={
                    isEn
                      ? "Type any category..."
                      : "اكتب تصنيف الدورة أو اختر من الاقتراحات..."
                  }
                  disabled={submitting}
                  required
                />
                <datalist id="edit-course-categories-list">
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-[var(--color-text)]">
                    {isEn ? "Pricing Type" : "نوع الدورة"}
                  </label>
                  <Select
                    value={pricingType}
                    disabled={submitting}
                    onValueChange={(value) => {
                      const next = value as InstructorCoursePricing;
                      setPricingType(next);
                      if (next === "free") {
                        setPrice("0");
                        setDiscountPrice("");
                        setDiscountStartsAt("");
                        setDiscountEndsAt("");
                        setIsFreeOffer(false);
                        setFreeOfferStartsAt("");
                        setFreeOfferEndsAt("");
                      } else if (Number(price) <= 0) {
                        setPrice("49");
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="free">
                        {isEn ? "Free" : "مجانية"}
                      </SelectItem>
                      <SelectItem value="paid">
                        {isEn ? "Paid" : "مدفوعة"}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {pricingType === "paid" && (
                  <>
                    <div className="space-y-2">
                      <label
                        htmlFor="edit-course-price"
                        className="block text-sm font-medium text-[var(--color-text)]"
                      >
                        {isEn ? "Original Price" : "السعر الأصلي"}
                      </label>
                      <Input
                        id="edit-course-price"
                        type="number"
                        min={0.01}
                        step="any"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        disabled={submitting}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-[var(--color-text)]">
                        {isEn ? "Currency" : "العملة"}
                      </label>
                      <Select
                        value={currency}
                        disabled={submitting}
                        onValueChange={(value) =>
                          setCurrency(value as CourseCurrency)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COURSE_CURRENCIES.map((curr) => (
                            <SelectItem key={curr.code} value={curr.code}>
                              {isEn ? curr.labelEn : curr.labelAr}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>

              {pricingType === "paid" && (
                <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Percent
                        className="h-4 w-4 text-blue-400"
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-[var(--color-text)]">
                        {isEn ? "Discounts & Offers" : "الخصومات والعروض"}
                      </h3>
                    </div>
                    {autoDiscountPercent !== null && (
                      <Badge variant="success">
                        {isEn
                          ? `${autoDiscountPercent}% OFF`
                          : `خصم ${autoDiscountPercent}%`}
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-[var(--color-text-muted)]">
                        {isEn ? "Discounted Price" : "السعر بعد الخصم"}
                      </label>
                      <Input
                        type="number"
                        min={0}
                        step="any"
                        value={discountPrice}
                        onChange={(e) => setDiscountPrice(e.target.value)}
                        placeholder={isEn ? "Optional" : "اختياري"}
                        disabled={submitting}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-[var(--color-text-muted)]">
                        {isEn ? "Discount Start" : "بداية الخصم"}
                      </label>
                      <Input
                        type="date"
                        value={discountStartsAt}
                        onChange={(e) => setDiscountStartsAt(e.target.value)}
                        disabled={submitting}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-[var(--color-text-muted)]">
                        {isEn ? "Discount End" : "نهاية الخصم"}
                      </label>
                      <Input
                        type="date"
                        value={discountEndsAt}
                        onChange={(e) => setDiscountEndsAt(e.target.value)}
                        disabled={submitting}
                      />
                    </div>
                  </div>

                  <div className="border-t border-[var(--color-border)] pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-text)]">
                        <Sparkles
                          className="h-4 w-4 text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>
                          {isEn
                            ? "Temporary Free Offer"
                            : "عرض مجاني لفترة محددة"}
                        </span>
                      </p>
                      <Switch
                        checked={isFreeOffer}
                        onCheckedChange={setIsFreeOffer}
                        disabled={submitting}
                      />
                    </div>

                    {isFreeOffer && (
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          type="date"
                          value={freeOfferStartsAt}
                          onChange={(e) =>
                            setFreeOfferStartsAt(e.target.value)
                          }
                          disabled={submitting}
                          required
                        />
                        <Input
                          type="date"
                          value={freeOfferEndsAt}
                          onChange={(e) => setFreeOfferEndsAt(e.target.value)}
                          disabled={submitting}
                          required
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/40 px-4 py-3 text-xs text-[var(--color-text-muted)]">
                <span>
                  {isEn ? "Displayed price: " : "السعر المعروض: "}
                  <strong className="text-[var(--color-text)]">
                    {formatCoursePrice(
                      livePricing.effectivePricingType,
                      livePricing.effectivePrice,
                      livePricing.currency,
                      locale,
                    )}
                  </strong>
                </span>
              </div>
            </CardContent>
          </Card>

          <CourseVideoPlatformPanel
            pricingType={pricingType}
            returnTo={`/instructor/my-courses/${course.id}/edit`}
          />

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings2
                  className="h-4 w-4 text-blue-400"
                  aria-hidden="true"
                />
                <span>
                  {isEn
                    ? "Enrollment & Admission Settings"
                    : "إعدادات التسجيل وقبول الطلاب"}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/30 p-4">
                <div>
                  <span className="block text-sm font-medium text-[var(--color-text)]">
                    {isEn ? "Enrollment Status" : "حالة التسجيل في الدورة"}
                  </span>
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {enrollmentOpen
                      ? isEn
                        ? "Open for new students"
                        : "التسجيل مفتوح للطلاب الجدد"
                      : isEn
                        ? "Closed for new enrollments"
                        : "التسجيل مغلق حاليًا"}
                  </span>
                </div>
                <Switch
                  checked={enrollmentOpen}
                  onCheckedChange={setEnrollmentOpen}
                  disabled={submitting}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-[var(--color-text)]">
                    {isEn
                      ? "Max Students (Empty = Unlimited)"
                      : "الحد الأقصى للطلاب (اتركه فارغًا لغير محدود)"}
                  </label>
                  <Input
                    type="number"
                    min={1}
                    step="1"
                    value={maxStudents}
                    onChange={(e) => setMaxStudents(e.target.value)}
                    placeholder={isEn ? "Unlimited" : "غير محدود"}
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-[var(--color-text)]">
                    {isEn ? "Approval Method" : "طريقة قبول الطلاب"}
                  </label>
                  <Select
                    value={enrollmentMode}
                    disabled={submitting}
                    onValueChange={(value) =>
                      setEnrollmentMode(value as "auto" | "manual")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">
                        {isEn
                          ? "Automatic (Instant Enrollment)"
                          : "قبول تلقائي (ينضم الطالب فورًا)"}
                      </SelectItem>
                      <SelectItem value="manual">
                        {isEn
                          ? "Manual (Requires Instructor Approval)"
                          : "قبول يدوي (يحتاج موافقة المدرب)"}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--color-text-muted)]">
                    {isEn ? "Enrollment Start Date" : "تاريخ بداية التسجيل"}
                  </label>
                  <Input
                    type="date"
                    value={enrollmentStartsAt}
                    onChange={(e) => setEnrollmentStartsAt(e.target.value)}
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--color-text-muted)]">
                    {isEn ? "Enrollment End Date" : "تاريخ نهاية التسجيل"}
                  </label>
                  <Input
                    type="date"
                    value={enrollmentEndsAt}
                    onChange={(e) => setEnrollmentEndsAt(e.target.value)}
                    disabled={submitting}
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] px-6 py-4">
              <Button
                asChild
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
              >
                <Link href={detailsHref}>
                  {isEn ? "Cancel" : "إلغاء والعودة للتفاصيل"}
                </Link>
              </Button>
              <Button
                type="submit"
                size="sm"
                className="gap-1.5"
                isLoading={submitting}
                disabled={submitting}
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Save Changes" : "حفظ التعديلات"}</span>
              </Button>
            </CardFooter>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-6 lg:col-span-4 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ImageIcon
                  className="h-4 w-4 text-blue-400"
                  aria-hidden="true"
                />
                <span>{isEn ? "Course Cover" : "صورة وغلاف الدورة"}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CourseImagePicker
                value={thumbnailUrl}
                onChange={setThumbnailUrl}
                disabled={submitting}
                alt={title || course.title}
              />
            </CardContent>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-muted)]">
                  {isEn ? "Created at" : "تاريخ الإنشاء"}
                </span>
                <span className="font-medium text-[var(--color-text)]">
                  {formatCourseDate(course.createdAt, locale)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-3">
                <span className="text-[var(--color-text-muted)]">
                  {isEn ? "Last updated" : "آخر تحديث"}
                </span>
                <span className="font-medium text-[var(--color-text)]">
                  {formatCourseDate(course.updatedAt, locale)}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}
