import { create } from "zustand";

export type InstructorCourseStatus = "published" | "draft" | "paused";
export type InstructorCoursePricing = "free" | "paid";
export type CourseCurrency = "YER" | "SAR" | "USD";

export interface InstructorCourseLessonPreview {
  id: string;
  title: string;
  levelType: "basic" | "advanced";
}

export interface InstructorCourseModulePreview {
  id: string;
  title: string;
  order: number;
  lessons: InstructorCourseLessonPreview[];
}

export interface InstructorCourseProgressStats {
  averageCompletionRate: number;
  activeStudentsCount: number;
  completedStudentsCount: number;
}

export interface InstructorCourseSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  thumbnailUrl: string;
  status: InstructorCourseStatus;
  pricingType: InstructorCoursePricing;
  price: number;
  currency: CourseCurrency | null;
  discountPrice?: number | null;
  discountStartsAt?: string | null;
  discountEndsAt?: string | null;
  isFreeOffer?: boolean;
  freeOfferStartsAt?: string | null;
  freeOfferEndsAt?: string | null;
  modulesCount: number;
  lessonsCount: number;
  studentsCount: number;
  completionRate: number | null;
  deletedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  modules?: InstructorCourseModulePreview[];
  progressStats?: InstructorCourseProgressStats | null;
}

export interface UpdateInstructorCourseInput {
  title: string;
  description: string;
  category: string;
  thumbnailUrl: string;
  pricingType: InstructorCoursePricing;
  price: number;
  currency?: CourseCurrency | null;
  discountPrice?: number | null;
  discountStartsAt?: string | null;
  discountEndsAt?: string | null;
  isFreeOffer?: boolean;
  freeOfferStartsAt?: string | null;
  freeOfferEndsAt?: string | null;
  status?: InstructorCourseStatus;
}

export interface ResolvedCoursePricing {
  isPaidCourse: boolean;
  isFreeOfferActive: boolean;
  isDiscountActive: boolean;
  effectivePricingType: InstructorCoursePricing;
  effectivePrice: number;
  originalPrice: number;
  discountPercent: number | null;
  currency: CourseCurrency | null;
}

export interface PublishValidationResult {
  valid: boolean;
  missingFields: string[];
  message: string | null;
}

export const COURSE_CATEGORIES = [
  "تطوير الويب",
  "قواعد البيانات",
  "التعليم الذكي",
  "هندسة البرمجيات",
  "الذكاء الاصطناعي",
  "أمن المعلومات",
  "تصميم واجهات المستخدم",
] as const;

export const COURSE_CURRENCIES: ReadonlyArray<{
  code: CourseCurrency;
  labelAr: string;
  labelEn: string;
}> = [
  { code: "YER", labelAr: "الريال اليمني", labelEn: "Yemeni Rial (YER)" },
  { code: "SAR", labelAr: "الريال السعودي", labelEn: "Saudi Riyal (SAR)" },
  { code: "USD", labelAr: "الدولار الأمريكي", labelEn: "US Dollar (USD)" },
];

const CURRENCY_LABELS_AR: Record<CourseCurrency, string> = {
  YER: "ر.ي",
  SAR: "ر.س",
  USD: "دولار",
};

export function formatCourseDate(
  dateValue: string | null | undefined,
  locale: string,
): string {
  if (!dateValue) return locale === "en" ? "Unavailable" : "غير متوفر";
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return dateValue;

  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ar-SA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
}

export function formatCoursePrice(
  pricingType: InstructorCoursePricing,
  price: number,
  currency: CourseCurrency | null | undefined,
  locale: string,
): string {
  const isEn = locale === "en";
  if (pricingType === "free") {
    return isEn ? "Free" : "مجانية";
  }

  const safeCurrency: CourseCurrency = currency ?? "USD";
  const formattedAmount = new Intl.NumberFormat(isEn ? "en-US" : "ar-SA", {
    maximumFractionDigits: 2,
  }).format(Math.max(0, price));

  return isEn
    ? `${formattedAmount} ${safeCurrency}`
    : `${formattedAmount} ${CURRENCY_LABELS_AR[safeCurrency]}`;
}

function isWithinDateWindow(
  now: Date,
  startsAt?: string | null,
  endsAt?: string | null,
): boolean {
  if (!startsAt && !endsAt) return false;
  const nowMs = now.getTime();

  if (startsAt) {
    const startMs = new Date(startsAt).getTime();
    if (Number.isNaN(startMs) || nowMs < startMs) return false;
  }

  if (endsAt) {
    const endMs = new Date(endsAt).getTime();
    if (Number.isNaN(endMs) || nowMs > endMs) return false;
  }

  return true;
}

export function calculateDiscountPercent(
  originalPrice: number,
  discountPrice: number | null | undefined,
): number | null {
  if (
    !Number.isFinite(originalPrice) ||
    originalPrice <= 0 ||
    discountPrice === null ||
    discountPrice === undefined ||
    !Number.isFinite(discountPrice) ||
    discountPrice <= 0 ||
    discountPrice >= originalPrice
  ) {
    return null;
  }

  return Math.round(((originalPrice - discountPrice) / originalPrice) * 100);
}

export function resolveCoursePricing(
  course: Pick<
    InstructorCourseSummary,
    | "pricingType"
    | "price"
    | "currency"
    | "discountPrice"
    | "discountStartsAt"
    | "discountEndsAt"
    | "isFreeOffer"
    | "freeOfferStartsAt"
    | "freeOfferEndsAt"
  >,
  now: Date = new Date(),
): ResolvedCoursePricing {
  if (course.pricingType === "free" || course.price <= 0) {
    return {
      isPaidCourse: false,
      isFreeOfferActive: false,
      isDiscountActive: false,
      effectivePricingType: "free",
      effectivePrice: 0,
      originalPrice: 0,
      discountPercent: null,
      currency: null,
    };
  }

  const originalPrice = course.price;
  const currency = course.currency ?? "USD";

  const isFreeOfferActive =
    Boolean(course.isFreeOffer) &&
    isWithinDateWindow(now, course.freeOfferStartsAt, course.freeOfferEndsAt);

  if (isFreeOfferActive) {
    return {
      isPaidCourse: true,
      isFreeOfferActive: true,
      isDiscountActive: false,
      effectivePricingType: "free",
      effectivePrice: 0,
      originalPrice,
      discountPercent: 100,
      currency,
    };
  }

  const discountPct = calculateDiscountPercent(
    originalPrice,
    course.discountPrice,
  );
  const isDiscountActive =
    discountPct !== null &&
    isWithinDateWindow(now, course.discountStartsAt, course.discountEndsAt);

  if (isDiscountActive && course.discountPrice != null) {
    return {
      isPaidCourse: true,
      isFreeOfferActive: false,
      isDiscountActive: true,
      effectivePricingType: "paid",
      effectivePrice: course.discountPrice,
      originalPrice,
      discountPercent: discountPct,
      currency,
    };
  }

  return {
    isPaidCourse: true,
    isFreeOfferActive: false,
    isDiscountActive: false,
    effectivePricingType: "paid",
    effectivePrice: originalPrice,
    originalPrice,
    discountPercent: null,
    currency,
  };
}

export function validateCourseForPublish(
  course: InstructorCourseSummary,
  locale: string = "ar",
): PublishValidationResult {
  const isEn = locale === "en";
  const missing: string[] = [];

  if (!course.title?.trim()) {
    missing.push(isEn ? "course title" : "عنوان الدورة");
  }
  if (!course.description?.trim()) {
    missing.push(isEn ? "course description" : "وصف الدورة");
  }
  if (!course.category?.trim()) {
    missing.push(isEn ? "course category" : "تصنيف الدورة");
  }
  if (!course.thumbnailUrl?.trim()) {
    missing.push(isEn ? "course cover image" : "صورة الدورة");
  }

  const hasModulesCount = course.modulesCount > 0 && course.lessonsCount > 0;
  const hasModuleList =
    Array.isArray(course.modules) &&
    course.modules.length > 0 &&
    course.modules.some((m) => m.lessons.length > 0);
  if (!hasModulesCount && !hasModuleList) {
    missing.push(
      isEn
        ? "at least one module and one lesson"
        : "المحتوى الأساسي (وحدة واحدة ودرس واحد على الأقل)",
    );
  }

  if (course.pricingType === "paid") {
    if (!Number.isFinite(course.price) || course.price <= 0) {
      missing.push(
        isEn ? "valid price greater than 0" : "سعر صحيح أكبر من صفر",
      );
    }
    if (
      course.currency !== "YER" &&
      course.currency !== "SAR" &&
      course.currency !== "USD"
    ) {
      missing.push(isEn ? "course currency" : "عملة التسعير");
    }
  }

  if (missing.length === 0) {
    return { valid: true, missingFields: [], message: null };
  }

  const message = isEn
    ? `Cannot publish course yet. Please complete: ${missing.join(", ")}.`
    : `لا يمكن نشر الدورة قبل استكمال: ${missing.join("، ")}.`;

  return { valid: false, missingFields: missing, message };
}

export function getStudentVisibleCourses(
  courses: InstructorCourseSummary[],
): InstructorCourseSummary[] {
  return courses.filter((course) => course.status !== "draft");
}

export function canAcceptNewEnrollments(
  course: InstructorCourseSummary,
): boolean {
  return course.status === "published";
}

const INITIAL_COURSES: InstructorCourseSummary[] = [
  {
    id: "1",
    title: "أساسيات تطوير الويب الحديث باستخدام React و Next.js",
    description:
      "مسار تطبيقي لبناء واجهات تفاعلية سريعة مع إدارة الحالة والتوجيه وتكامل واجهات البرمجة.",
    category: "تطوير الويب",
    thumbnailUrl: "/images/course-placeholder.png",
    status: "published",
    pricingType: "paid",
    price: 49,
    currency: "USD",
    discountPrice: 35,
    discountStartsAt: "2026-11-01T00:00:00.000Z",
    discountEndsAt: "2026-12-31T23:59:59.000Z",
    isFreeOffer: false,
    freeOfferStartsAt: null,
    freeOfferEndsAt: null,
    modulesCount: 6,
    lessonsCount: 28,
    studentsCount: 142,
    completionRate: null,
    createdAt: "2026-10-12T09:00:00.000Z",
    updatedAt: "2026-11-26T14:30:00.000Z",
    modules: [],
    progressStats: null,
  },
  {
    id: "2",
    title: "مدخل عملي إلى قواعد البيانات العلائقية و SQL",
    description:
      "تصميم الجداول، العلاقات، الفهارس، وكتابة استعلامات فعالة باستخدام MySQL و MariaDB.",
    category: "قواعد البيانات",
    thumbnailUrl: "/images/course-placeholder.png",
    status: "published",
    pricingType: "free",
    price: 0,
    currency: null,
    discountPrice: null,
    discountStartsAt: null,
    discountEndsAt: null,
    isFreeOffer: false,
    freeOfferStartsAt: null,
    freeOfferEndsAt: null,
    modulesCount: 4,
    lessonsCount: 18,
    studentsCount: 215,
    completionRate: null,
    createdAt: "2026-10-03T10:15:00.000Z",
    updatedAt: "2026-11-23T11:20:00.000Z",
    modules: [],
    progressStats: null,
  },
  {
    id: "3",
    title: "تطبيقات التعلم التكيفي وتخصيص المسارات التعليمية",
    description:
      "بناء اختبارات تشخيصية وتوجيه المتعلمين تلقائيًا بناءً على مستوى الإتقان والمهارات.",
    category: "التعليم الذكي",
    thumbnailUrl: "/images/course-placeholder.png",
    status: "draft",
    pricingType: "paid",
    price: 250,
    currency: "SAR",
    discountPrice: null,
    discountStartsAt: null,
    discountEndsAt: null,
    isFreeOffer: false,
    freeOfferStartsAt: null,
    freeOfferEndsAt: null,
    modulesCount: 3,
    lessonsCount: 11,
    studentsCount: 0,
    completionRate: null,
    createdAt: "2026-11-18T08:00:00.000Z",
    updatedAt: "2026-11-28T09:00:00.000Z",
    modules: [],
    progressStats: null,
  },
  {
    id: "4",
    title: "مبادئ هندسة البرمجيات وإدارة المشاريع التقنية",
    description:
      "دورة تأسيسية في تحليل المتطلبات، توثيق الأنظمة، واختبار الجودة قبل الإطلاق.",
    category: "هندسة البرمجيات",
    thumbnailUrl: "/images/course-placeholder.png",
    status: "paused",
    pricingType: "free",
    price: 0,
    currency: null,
    discountPrice: null,
    discountStartsAt: null,
    discountEndsAt: null,
    isFreeOffer: false,
    freeOfferStartsAt: null,
    freeOfferEndsAt: null,
    modulesCount: 5,
    lessonsCount: 20,
    studentsCount: 64,
    completionRate: null,
    createdAt: "2026-09-20T12:00:00.000Z",
    updatedAt: "2026-11-14T16:45:00.000Z",
    modules: [],
    progressStats: null,
  },
];

interface InstructorStoreState {
  courses: InstructorCourseSummary[];
  updateCourseStatus: (courseId: string, nextStatus: InstructorCourseStatus) => void;
  publishCourse: (
    courseId: string,
    locale?: string,
  ) => PublishValidationResult;
  updateCourse: (courseId: string, updates: UpdateInstructorCourseInput) => void;
}

export const useInstructorStore = create<InstructorStoreState>((set, get) => ({
  courses: INITIAL_COURSES,
  updateCourseStatus: (courseId, nextStatus) =>
    set((state) => ({
      courses: state.courses.map((course) =>
        course.id === courseId
          ? {
              ...course,
              status: nextStatus,
              updatedAt: new Date().toISOString(),
            }
          : course,
      ),
    })),
  publishCourse: (courseId, locale = "ar") => {
    const target = get().courses.find((course) => course.id === courseId);
    if (!target) {
      return {
        valid: false,
        missingFields: [],
        message: locale === "en" ? "Course not found." : "لم يتم العثور على الدورة.",
      };
    }

    const validation = validateCourseForPublish(target, locale);
    if (!validation.valid) {
      return validation;
    }

    set((state) => ({
      courses: state.courses.map((course) =>
        course.id === courseId
          ? {
              ...course,
              status: "published",
              updatedAt: new Date().toISOString(),
            }
          : course,
      ),
    }));

    return { valid: true, missingFields: [], message: null };
  },
  updateCourse: (courseId, updates) =>
    set((state) => ({
      courses: state.courses.map((course) => {
        if (course.id !== courseId) return course;

        const isFree = updates.pricingType === "free";
        return {
          ...course,
          title: updates.title.trim(),
          description: updates.description.trim(),
          category: updates.category.trim(),
          thumbnailUrl:
            updates.thumbnailUrl.trim() || "/images/course-placeholder.png",
          pricingType: updates.pricingType,
          price: isFree ? 0 : Math.max(0, Number(updates.price) || 0),
          currency: isFree ? null : (updates.currency ?? course.currency ?? "USD"),
          discountPrice: isFree ? null : (updates.discountPrice ?? null),
          discountStartsAt: isFree ? null : (updates.discountStartsAt ?? null),
          discountEndsAt: isFree ? null : (updates.discountEndsAt ?? null),
          isFreeOffer: isFree ? false : Boolean(updates.isFreeOffer),
          freeOfferStartsAt:
            isFree || !updates.isFreeOffer
              ? null
              : (updates.freeOfferStartsAt ?? null),
          freeOfferEndsAt:
            isFree || !updates.isFreeOffer
              ? null
              : (updates.freeOfferEndsAt ?? null),
          ...(updates.status ? { status: updates.status } : {}),
          updatedAt: new Date().toISOString(),
        };
      }),
    })),
}));
