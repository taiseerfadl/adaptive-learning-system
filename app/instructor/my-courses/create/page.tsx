"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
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
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import {
  COURSE_CATEGORIES,
  COURSE_CURRENCIES,
  calculateDiscountPercent,
  formatCoursePrice,
  resolveCoursePricing,
  type CourseCurrency,
  type InstructorCoursePricing,
} from "@/stores/instructor-store";

export default function CreateInstructorCoursePage() {
  const router = useRouter();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState<string>("");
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

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    if (title.trim().length < 3) {
      setError(
        isEn
          ? "Course title must be at least 3 characters."
          : "عنوان الدورة يجب ألا يقل عن 3 أحرف.",
      );
      return;
    }

    if (description.trim().length < 10) {
      setError(
        isEn
          ? "Course description must be at least 10 characters."
          : "وصف الدورة يجب ألا يقل عن 10 أحرف.",
      );
      return;
    }

    const parsedPrice = Number(price);
    if (
      pricingType === "paid" &&
      (!Number.isFinite(parsedPrice) || parsedPrice <= 0)
    ) {
      setError(
        isEn
          ? "Paid courses must have a price greater than 0."
          : "يجب أن يكون سعر الدورة المدفوعة أكبر من صفر.",
      );
      return;
    }

    const hasDiscount =
      pricingType === "paid" && discountPrice.trim().length > 0;
    const parsedDiscount = hasDiscount ? Number(discountPrice) : null;

    if (hasDiscount) {
      if (
        parsedDiscount === null ||
        !Number.isFinite(parsedDiscount) ||
        parsedDiscount <= 0 ||
        parsedDiscount >= parsedPrice
      ) {
        setError(
          isEn
            ? "Discounted price must be greater than 0 and less than the original price."
            : "السعر بعد الخصم يجب أن يكون أكبر من صفر وأقل من السعر الأصلي.",
        );
        return;
      }

      if (!discountStartsAt || !discountEndsAt) {
        setError(
          isEn
            ? "Please specify both discount start and end dates."
            : "يرجى تحديد تاريخ بداية الخصم ونهايته.",
        );
        return;
      }

      if (discountEndsAt < discountStartsAt) {
        setError(
          isEn
            ? "Discount end date must be on or after the start date."
            : "تاريخ نهاية الخصم يجب أن يكون بعد أو مساويًا لتاريخ البداية.",
        );
        return;
      }
    }

    if (pricingType === "paid" && isFreeOffer) {
      if (!freeOfferStartsAt || !freeOfferEndsAt) {
        setError(
          isEn
            ? "Please specify both free offer start and end dates."
            : "يرجى تحديد تاريخ بداية العرض المجاني ونهايته.",
        );
        return;
      }

      if (freeOfferEndsAt < freeOfferStartsAt) {
        setError(
          isEn
            ? "Free offer end date must be on or after the start date."
            : "تاريخ نهاية العرض المجاني يجب أن يكون بعد أو مساويًا لتاريخ البداية.",
        );
        return;
      }
    }

    if (
      enrollmentStartsAt &&
      enrollmentEndsAt &&
      enrollmentEndsAt < enrollmentStartsAt
    ) {
      setError(
        isEn
          ? "Enrollment end date must be on or after the start date."
          : "تاريخ نهاية التسجيل يجب أن يكون بعد أو مساويًا لتاريخ البداية.",
      );
      return;
    }

    const parsedMaxStudents = maxStudents.trim()
      ? Number(maxStudents)
      : null;
    if (
      parsedMaxStudents !== null &&
      (!Number.isInteger(parsedMaxStudents) || parsedMaxStudents <= 0)
    ) {
      setError(
        isEn
          ? "Maximum students must be a positive whole number."
          : "الحد الأقصى للطلاب يجب أن يكون رقمًا صحيحًا أكبر من صفر.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/instructor/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          thumbnailUrl:
            thumbnailUrl.trim() || "/images/course-placeholder.png",
          pricingType,
          price: pricingType === "free" ? 0 : parsedPrice,
          currency: pricingType === "free" ? null : currency,
          discountPrice: hasDiscount ? parsedDiscount : null,
          discountStartsAt: hasDiscount ? discountStartsAt : null,
          discountEndsAt: hasDiscount ? discountEndsAt : null,
          isFreeOffer: pricingType === "paid" && isFreeOffer,
          freeOfferStartsAt:
            pricingType === "paid" && isFreeOffer ? freeOfferStartsAt : null,
          freeOfferEndsAt:
            pricingType === "paid" && isFreeOffer ? freeOfferEndsAt : null,
          enrollmentOpen,
          maxStudents: parsedMaxStudents,
          enrollmentStartsAt: enrollmentStartsAt || null,
          enrollmentEndsAt: enrollmentEndsAt || null,
          enrollmentMode,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        const firstFieldError = data.errors
          ? Object.values(data.errors).flat()[0]
          : null;
        throw new Error(
          (typeof firstFieldError === "string" && firstFieldError) ||
            data.message ||
            (isEn ? "Failed to create course." : "تعذر حفظ الدورة."),
        );
      }

      router.push("/instructor/my-courses");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Unexpected error while creating course."
            : "حدث خطأ غير متوقع أثناء إنشاء الدورة.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Create New Course" : "إنشاء دورة جديدة"}
        description={
          isEn
            ? "Set up your course details, pricing, currency, and enrollment preferences. New courses are saved as drafts."
            : "أدخل بيانات الدورة الأساسية والتسعير وإعدادات التسجيل. تُحفظ الدورة الجديدة كمسودة حتى تستكمل محتواها وتنشرها."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          {
            label: isEn ? "My Courses" : "دوراتي",
            href: "/instructor/my-courses",
          },
          { label: isEn ? "Create Course" : "إنشاء دورة جديدة" },
        ]}
        actions={
          <InstructorBackButton
            fallbackHref="/instructor/my-courses"
            labelAr="العودة إلى قائمة الدورات"
            labelEn="Back to Courses"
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

          {/* 1. المعلومات الأساسية */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {isEn ? "1. Basic Information" : "1. المعلومات الأساسية"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="create-course-title"
                  className="block text-sm font-medium text-[var(--color-text)]"
                >
                  {isEn ? "Course Title" : "عنوان الدورة"}
                </label>
                <Input
                  id="create-course-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    isEn
                      ? "e.g. Modern Web Development with Next.js"
                      : "مثال: تطوير تطبيقات الويب التفاعلية الحديثة"
                  }
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="create-course-description"
                  className="block text-sm font-medium text-[var(--color-text)]"
                >
                  {isEn ? "Course Description" : "وصف الدورة"}
                </label>
                <Textarea
                  id="create-course-description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    isEn
                      ? "Describe what students will learn in this course..."
                      : "اكتب وصفًا واضحًا يشرح محاور الدورة وما سيكتسبه الطالب..."
                  }
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="create-course-category"
                  className="block text-sm font-medium text-[var(--color-text)]"
                >
                  {isEn ? "Category" : "تصنيف الدورة"}
                </label>
                <Input
                  id="create-course-category"
                  list="create-course-categories-list"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={
                    isEn
                      ? "Type any category (e.g. Web Development, AI, Cybersecurity)"
                      : "اكتب تصنيف الدورة بحرية (مثال: تطوير الويب، الذكاء الاصطناعي، المحاسبة)"
                  }
                  disabled={submitting}
                  required
                />
                <datalist id="create-course-categories-list">
                  {COURSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {isEn
                    ? "You can choose a suggested category or type any custom category."
                    : "يمكنك اختيار تصنيف مقترح أو كتابة أي تصنيف جديد يناسب محتوى الدورة."}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* 2. نوع الدورة والتسعير */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {isEn
                  ? "2. Course Type & Pricing"
                  : "2. نوع الدورة والتسعير"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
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
                        htmlFor="create-course-price"
                        className="block text-sm font-medium text-[var(--color-text)]"
                      >
                        {isEn ? "Original Price" : "السعر الأصلي"}
                      </label>
                      <Input
                        id="create-course-price"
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
                        {isEn
                          ? "Discounts & Limited Offers (Optional)"
                          : "الخصومات والعروض (اختياري)"}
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
                      <label
                        htmlFor="create-discount-price"
                        className="block text-xs font-medium text-[var(--color-text-muted)]"
                      >
                        {isEn ? "Discounted Price" : "السعر بعد الخصم"}
                      </label>
                      <Input
                        id="create-discount-price"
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
                      <label
                        htmlFor="create-discount-start"
                        className="block text-xs font-medium text-[var(--color-text-muted)]"
                      >
                        {isEn ? "Discount Start" : "تاريخ بداية الخصم"}
                      </label>
                      <Input
                        id="create-discount-start"
                        type="date"
                        value={discountStartsAt}
                        onChange={(e) => setDiscountStartsAt(e.target.value)}
                        disabled={submitting}
                      />
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor="create-discount-end"
                        className="block text-xs font-medium text-[var(--color-text-muted)]"
                      >
                        {isEn ? "Discount End" : "تاريخ نهاية الخصم"}
                      </label>
                      <Input
                        id="create-discount-end"
                        type="date"
                        value={discountEndsAt}
                        onChange={(e) => setDiscountEndsAt(e.target.value)}
                        disabled={submitting}
                      />
                    </div>
                  </div>

                  <div className="border-t border-[var(--color-border)] pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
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
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {isEn
                            ? "Original price and currency stay saved and resume after the offer."
                            : "يبقى السعر الأصلي والعملة محفوظين وتعود الدورة إليهما بعد انتهاء العرض."}
                        </p>
                      </div>
                      <Switch
                        checked={isFreeOffer}
                        onCheckedChange={setIsFreeOffer}
                        disabled={submitting}
                        aria-label={
                          isEn
                            ? "Toggle temporary free offer"
                            : "تفعيل العرض المجاني المؤقت"
                        }
                      />
                    </div>

                    {isFreeOffer && (
                      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <label
                            htmlFor="create-free-start"
                            className="block text-xs font-medium text-[var(--color-text-muted)]"
                          >
                            {isEn ? "Offer Start Date" : "بداية العرض المجاني"}
                          </label>
                          <Input
                            id="create-free-start"
                            type="date"
                            value={freeOfferStartsAt}
                            onChange={(e) =>
                              setFreeOfferStartsAt(e.target.value)
                            }
                            disabled={submitting}
                            required
                          />
                        </div>

                        <div className="space-y-2">
                          <label
                            htmlFor="create-free-end"
                            className="block text-xs font-medium text-[var(--color-text-muted)]"
                          >
                            {isEn ? "Offer End Date" : "نهاية العرض المجاني"}
                          </label>
                          <Input
                            id="create-free-end"
                            type="date"
                            value={freeOfferEndsAt}
                            onChange={(e) => setFreeOfferEndsAt(e.target.value)}
                            disabled={submitting}
                            required
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/40 px-4 py-3 text-xs text-[var(--color-text-muted)]">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    {isEn ? "Displayed price: " : "السعر المعروض: "}
                  </span>
                  {(livePricing.isDiscountActive ||
                    livePricing.isFreeOfferActive) && (
                    <span className="line-through opacity-75">
                      {formatCoursePrice(
                        "paid",
                        livePricing.originalPrice,
                        livePricing.currency,
                        locale,
                      )}
                    </span>
                  )}
                  <span className="font-semibold text-[var(--color-text)]">
                    {formatCoursePrice(
                      livePricing.effectivePricingType,
                      livePricing.effectivePrice,
                      livePricing.currency,
                      locale,
                    )}
                  </span>
                </div>
                <span className="text-[11px]">
                  {pricingType === "paid"
                    ? isEn
                      ? "Video hosting policy: Cloudflare Stream"
                      : "سياسة الفيديو للدورة المدفوعة: Cloudflare Stream"
                    : isEn
                      ? "Video hosting policy: YouTube"
                      : "سياسة الفيديو للدورة المجانية: YouTube"}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* 3. إعدادات التسجيل */}
          <CourseVideoPlatformPanel
            pricingType={pricingType}
            returnTo="/instructor/my-courses/create"
          />

          {/* 3. إعدادات التسجيل */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings2
                  className="h-4 w-4 text-blue-400"
                  aria-hidden="true"
                />
                <span>
                  {isEn
                    ? "3. Enrollment & Admission Settings"
                    : "3. إعدادات التسجيل وقبول الطلاب"}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]/30 p-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-[var(--color-text)]">
                    {isEn ? "Enrollment Open" : "فتح التسجيل في الدورة"}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isEn
                      ? "Allow students to enroll once the course is published."
                      : "السماح للطلاب بالتقديم والتسجيل فور نشر الدورة."}
                  </p>
                </div>
                <Switch
                  checked={enrollmentOpen}
                  onCheckedChange={setEnrollmentOpen}
                  disabled={submitting}
                  aria-label={isEn ? "Toggle enrollment open" : "فتح التسجيل"}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="create-max-students"
                    className="block text-sm font-medium text-[var(--color-text)]"
                  >
                    {isEn
                      ? "Max Students (Empty = Unlimited)"
                      : "الحد الأقصى للطلاب (اتركه فارغًا لغير محدود)"}
                  </label>
                  <Input
                    id="create-max-students"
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
                    {isEn ? "Approval Method" : "طريقة قبول الطلاب في الدورة"}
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
                          : "قبول يدوي (يحتاج إلى موافقة المدرب)"}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {enrollmentMode === "auto"
                      ? isEn
                        ? "Students join immediately once they enroll."
                        : "يتم قبول الطالب مباشرة دون انتظار مراجعة يدوية."
                      : isEn
                        ? "Requests remain pending until you approve them from the Students page."
                        : "تصل طلبات الالتحاق إلى صفحة الطلاب وتنتظر موافقتك."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="create-enroll-start"
                    className="block text-xs font-medium text-[var(--color-text-muted)]"
                  >
                    {isEn ? "Enrollment Start Date" : "تاريخ بداية التسجيل"}
                  </label>
                  <Input
                    id="create-enroll-start"
                    type="date"
                    value={enrollmentStartsAt}
                    onChange={(e) => setEnrollmentStartsAt(e.target.value)}
                    disabled={submitting}
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="create-enroll-end"
                    className="block text-xs font-medium text-[var(--color-text-muted)]"
                  >
                    {isEn ? "Enrollment End Date" : "تاريخ نهاية التسجيل"}
                  </label>
                  <Input
                    id="create-enroll-end"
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
                <Link href="/instructor/my-courses">
                  {isEn ? "Back to Courses" : "العودة إلى قائمة الدورات"}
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
                <span>
                  {isEn ? "Create Course & Continue" : "إنشاء الدورة والمتابعة"}
                </span>
              </Button>
            </CardFooter>
          </Card>
        </div>

        {/* العمود الجانبي المساعد: صورة الغلاف وملخص الخطوة التالية */}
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
                alt={title || (isEn ? "Course cover" : "صورة الدورة")}
              />
            </CardContent>
          </Card>

          <Card className="p-4 text-xs leading-relaxed text-[var(--color-text-muted)]">
            <p className="font-semibold text-[var(--color-text)]">
              {isEn ? "Next Step: Content & Publishing" : "الخطوة التالية: المحتوى والنشر"}
            </p>
            <p className="mt-1">
              {isEn
                ? "After creating the course, add your modules and lessons first; publishing is enabled once content requirements are complete."
                : "بعد إنشاء الدورة، استكمل الوحدات والدروس أولًا؛ ثم يمكنك نشر الدورة للطلاب بعد استيفاء متطلبات النشر."}
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}
