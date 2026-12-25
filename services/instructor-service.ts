import { prisma } from "@/lib/db/prisma";
import type { CreateCourseInput } from "@/lib/validators/course-schema";
import {
  CourseCurrency,
  CoursePricingType,
  CourseStatus,
  EnrollmentMode,
  EnrollmentStatus,
  Role,
} from "@/generated/prisma/client";

export interface InstructorCourseDTO {
  id: string;
  instructorId: number;
  institutionId: number | null;
  title: string;
  description: string;
  category: string;
  thumbnailUrl: string;
  status: "draft" | "published" | "paused";
  pricingType: "free" | "paid";
  price: number;
  currency: "YER" | "SAR" | "USD" | null;
  discountPrice: number | null;
  discountStartsAt: string | null;
  discountEndsAt: string | null;
  isFreeOffer: boolean;
  freeOfferStartsAt: string | null;
  freeOfferEndsAt: string | null;
  enrollmentOpen: boolean;
  maxStudents: number | null;
  enrollmentStartsAt: string | null;
  enrollmentEndsAt: string | null;
  enrollmentMode: "auto" | "manual";
  studentsCount: number;
  modulesCount: number;
  lessonsCount: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function toIsoOrNull(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

function parseStartDate(value?: string | null): Date | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T00:00:00.000Z`
    : trimmed;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseEndDate(value?: string | null): Date | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T23:59:59.999Z`
    : trimmed;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function serializeCourse(
  course: {
    id: number;
    instructorId: number;
    institutionId: number | null;
    title: string;
    description: string;
    category: string;
    thumbnailUrl: string | null;
    status: CourseStatus;
    pricingType: CoursePricingType;
    price: { toString(): string } | number;
    currency: CourseCurrency | null;
    discountPrice: { toString(): string } | number | null;
    discountStartsAt: Date | null;
    discountEndsAt: Date | null;
    isFreeOffer: boolean;
    freeOfferStartsAt: Date | null;
    freeOfferEndsAt: Date | null;
    enrollmentOpen: boolean;
    maxStudents: number | null;
    enrollmentStartsAt: Date | null;
    enrollmentEndsAt: Date | null;
    enrollmentMode: EnrollmentMode;
    deletedAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
    _count?: { enrollments: number; modules?: number; lessons?: number };
    modules?: Array<{
      id: number;
      title: string;
      order: number;
      lessons: Array<{
        id: number;
        title: string;
        levelType: string;
      }>;
    }>;
  },
): InstructorCourseDTO & {
  modules?: Array<{
    id: string;
    title: string;
    order: number;
    lessons: Array<{ id: string; title: string; levelType: "basic" | "advanced" }>;
  }>;
} {
  const statusMap: Record<CourseStatus, "draft" | "published" | "paused"> = {
    DRAFT: "draft",
    PUBLISHED: "published",
    PAUSED: "paused",
  };
  const pricingMap: Record<CoursePricingType, "free" | "paid"> = {
    FREE: "free",
    PAID: "paid",
  };
  const modeMap: Record<EnrollmentMode, "auto" | "manual"> = {
    AUTO: "auto",
    MANUAL: "manual",
  };

  return {
    id: String(course.id),
    instructorId: course.instructorId,
    institutionId: course.institutionId,
    title: course.title,
    description: course.description,
    category: course.category,
    thumbnailUrl: course.thumbnailUrl || "/images/course-placeholder.png",
    status: statusMap[course.status],
    pricingType: pricingMap[course.pricingType],
    price: Number(course.price),
    currency: course.currency,
    discountPrice:
      course.discountPrice !== null ? Number(course.discountPrice) : null,
    discountStartsAt: toIsoOrNull(course.discountStartsAt),
    discountEndsAt: toIsoOrNull(course.discountEndsAt),
    isFreeOffer: course.isFreeOffer,
    freeOfferStartsAt: toIsoOrNull(course.freeOfferStartsAt),
    freeOfferEndsAt: toIsoOrNull(course.freeOfferEndsAt),
    enrollmentOpen: course.enrollmentOpen,
    maxStudents: course.maxStudents,
    enrollmentStartsAt: toIsoOrNull(course.enrollmentStartsAt),
    enrollmentEndsAt: toIsoOrNull(course.enrollmentEndsAt),
    enrollmentMode: modeMap[course.enrollmentMode],
    studentsCount: course._count?.enrollments ?? 0,
    modulesCount: course._count?.modules ?? course.modules?.length ?? 0,
    lessonsCount:
      course._count?.lessons ??
      (course.modules
        ? course.modules.reduce((acc, m) => acc + m.lessons.length, 0)
        : 0),
    deletedAt: course.deletedAt ? course.deletedAt.toISOString() : null,
    createdAt: course.createdAt.toISOString(),
    updatedAt: course.updatedAt.toISOString(),
    ...(course.modules
      ? {
          modules: course.modules.map((m) => ({
            id: String(m.id),
            title: m.title,
            order: m.order,
            lessons: m.lessons.map((l) => ({
              id: String(l.id),
              title: l.title,
              levelType: l.levelType === "ADVANCED" ? "advanced" : "basic",
            })),
          })),
        }
      : {}),
  };
}

export async function requireInstructorProfile(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { instructor: true },
  });

  if (!user || user.role !== Role.INSTRUCTOR || !user.instructor) {
    throw new Error("INSTRUCTOR_FORBIDDEN");
  }

  return user.instructor;
}

export async function listInstructorCourses(
  instructorUserId: number,
): Promise<InstructorCourseDTO[]> {
  await requireInstructorProfile(instructorUserId);

  const courses = await prisma.course.findMany({
    where: {
      instructorId: instructorUserId,
      deletedAt: null,
    },
    include: {
      _count: {
        select: {
          enrollments: {
            where: { status: EnrollmentStatus.APPROVED },
          },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  // Count modules & lessons safely when content tables are migrated
  const moduleCounts = new Map<number, number>();
  const lessonCounts = new Map<number, number>();
  if (courses.length > 0) {
    const courseIds = courses.map((c) => c.id);
    try {
      const [mods, lessons] = await Promise.all([
        prisma.courseModule.groupBy({
          by: ["courseId"],
          where: { courseId: { in: courseIds } },
          _count: { id: true },
        }),
        prisma.courseLesson.groupBy({
          by: ["courseId"],
          where: { courseId: { in: courseIds } },
          _count: { id: true },
        }),
      ]);
      for (const m of mods) moduleCounts.set(m.courseId, m._count.id);
      for (const l of lessons) lessonCounts.set(l.courseId, l._count.id);
    } catch {
      // Content tables (course_modules / course_lessons) may not be migrated yet
    }
  }

  return courses.map((c) =>
    serializeCourse({
      ...c,
      _count: {
        enrollments: c._count.enrollments,
        modules: moduleCounts.get(c.id) ?? 0,
        lessons: lessonCounts.get(c.id) ?? 0,
      },
    }),
  );
}

export async function getInstructorCourseById(
  instructorUserId: number,
  courseId: number,
): Promise<InstructorCourseDTO | null> {
  await requireInstructorProfile(instructorUserId);

  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: null,
    },
    include: {
      _count: {
        select: {
          enrollments: {
            where: { status: EnrollmentStatus.APPROVED },
          },
        },
      },
    },
  });

  if (!course) return null;

  let modulesList: Array<{
    id: number;
    title: string;
    order: number;
    lessons: Array<{ id: number; title: string; levelType: string }>;
  }> = [];

  try {
    modulesList = await prisma.courseModule.findMany({
      where: { courseId },
      orderBy: { order: "asc" },
      include: {
        lessons: {
          orderBy: { order: "asc" },
          select: { id: true, title: true, levelType: true },
        },
      },
    });
  } catch {
    // Content tables may not be migrated yet
  }

  return serializeCourse({
    ...course,
    modules: modulesList,
    _count: {
      enrollments: course._count.enrollments,
      modules: modulesList.length,
      lessons: modulesList.reduce((acc, m) => acc + m.lessons.length, 0),
    },
  });
}

export async function updateInstructorCourse(
  instructorUserId: number,
  courseId: number,
  input: CreateCourseInput,
): Promise<InstructorCourseDTO> {
  const instructor = await requireInstructorProfile(instructorUserId);

  const existing = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: null,
    },
  });

  if (!existing) {
    throw new Error("COURSE_NOT_FOUND");
  }

  const isPaid = input.pricingType === "paid";
  const hasDiscount =
    isPaid && input.discountPrice !== null && input.discountPrice !== undefined;
  const hasFreeOffer = isPaid && Boolean(input.isFreeOffer);

  const updated = await prisma.course.update({
    where: { id: courseId },
    data: {
      institutionId: instructor.institutionId ?? null,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category.trim(),
      thumbnailUrl:
        input.thumbnailUrl?.trim() || "/images/course-placeholder.png",
      pricingType: isPaid ? CoursePricingType.PAID : CoursePricingType.FREE,
      price: isPaid ? input.price : 0,
      currency: isPaid ? (input.currency as CourseCurrency) : null,
      discountPrice: hasDiscount ? input.discountPrice! : null,
      discountStartsAt: hasDiscount
        ? parseStartDate(input.discountStartsAt)
        : null,
      discountEndsAt: hasDiscount ? parseEndDate(input.discountEndsAt) : null,
      isFreeOffer: hasFreeOffer,
      freeOfferStartsAt: hasFreeOffer
        ? parseStartDate(input.freeOfferStartsAt)
        : null,
      freeOfferEndsAt: hasFreeOffer
        ? parseEndDate(input.freeOfferEndsAt)
        : null,
      enrollmentOpen: input.enrollmentOpen ?? true,
      maxStudents: input.maxStudents ?? null,
      enrollmentStartsAt: parseStartDate(input.enrollmentStartsAt),
      enrollmentEndsAt: parseEndDate(input.enrollmentEndsAt),
      enrollmentMode:
        input.enrollmentMode === "manual"
          ? EnrollmentMode.MANUAL
          : EnrollmentMode.AUTO,
    },
    include: {
      _count: {
        select: {
          enrollments: {
            where: { status: EnrollmentStatus.APPROVED },
          },
        },
      },
    },
  });

  return serializeCourse(updated);
}

export async function updateInstructorCourseStatus(
  instructorUserId: number,
  courseId: number,
  nextStatus: "draft" | "published" | "paused",
): Promise<InstructorCourseDTO> {
  await requireInstructorProfile(instructorUserId);

  const existing = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: null,
    },
  });

  if (!existing) {
    throw new Error("COURSE_NOT_FOUND");
  }

  if (nextStatus === "published") {
    const missing: string[] = [];
    if (!existing.title.trim()) missing.push("عنوان الدورة");
    if (!existing.description.trim()) missing.push("وصف الدورة");
    if (!existing.category.trim()) missing.push("تصنيف الدورة");
    if (
      existing.pricingType === CoursePricingType.PAID &&
      (Number(existing.price) <= 0 || !existing.currency)
    ) {
      missing.push("السعر والعملة");
    }

    if (missing.length > 0) {
      throw new Error(`PUBLISH_INCOMPLETE:${missing.join("، ")}`);
    }
  }

  const statusMap: Record<"draft" | "published" | "paused", CourseStatus> = {
    draft: CourseStatus.DRAFT,
    published: CourseStatus.PUBLISHED,
    paused: CourseStatus.PAUSED,
  };

  const updated = await prisma.course.update({
    where: { id: courseId },
    data: { status: statusMap[nextStatus] },
    include: {
      _count: {
        select: {
          enrollments: {
            where: { status: EnrollmentStatus.APPROVED },
          },
        },
      },
    },
  });

  return serializeCourse(updated);
}

export async function softDeleteInstructorCourse(
  instructorUserId: number,
  courseId: number,
): Promise<void> {
  await requireInstructorProfile(instructorUserId);

  const existing = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: null,
    },
  });

  if (!existing) {
    throw new Error("COURSE_NOT_FOUND");
  }

  await prisma.course.update({
    where: { id: courseId },
    data: { deletedAt: new Date(), status: CourseStatus.PAUSED },
  });
}

export async function listTrashedInstructorCourses(
  instructorUserId: number,
): Promise<InstructorCourseDTO[]> {
  await requireInstructorProfile(instructorUserId);

  const courses = await prisma.course.findMany({
    where: {
      instructorId: instructorUserId,
      deletedAt: { not: null },
    },
    include: {
      _count: {
        select: { enrollments: true },
      },
    },
    orderBy: { deletedAt: "desc" },
  });

  return courses.map((course) => serializeCourse(course));
}

export async function restoreInstructorCourse(
  instructorUserId: number,
  courseId: number,
): Promise<InstructorCourseDTO> {
  await requireInstructorProfile(instructorUserId);

  const existing = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: { not: null },
    },
  });

  if (!existing) {
    throw new Error("COURSE_NOT_FOUND");
  }

  const restored = await prisma.course.update({
    where: { id: courseId },
    data: { deletedAt: null },
    include: {
      _count: {
        select: { enrollments: true },
      },
    },
  });

  return serializeCourse(restored);
}

export async function permanentlyDeleteInstructorCourse(
  instructorUserId: number,
  courseId: number,
): Promise<void> {
  await requireInstructorProfile(instructorUserId);

  const existing = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: { not: null },
    },
    select: { id: true },
  });

  if (!existing) {
    throw new Error("COURSE_NOT_FOUND");
  }

  const enrolledCount = await prisma.enrollment.count({
    where: { courseId },
  });

  if (enrolledCount > 0) {
    throw new Error(`COURSE_HAS_ENROLLMENTS:${enrolledCount}`);
  }

  await prisma.course.delete({ where: { id: courseId } });
}

export async function createInstructorCourse(
  instructorUserId: number,
  input: CreateCourseInput,
): Promise<InstructorCourseDTO> {
  const instructor = await requireInstructorProfile(instructorUserId);

  const isPaid = input.pricingType === "paid";
  const hasDiscount =
    isPaid && input.discountPrice !== null && input.discountPrice !== undefined;
  const hasFreeOffer = isPaid && Boolean(input.isFreeOffer);

  const created = await prisma.course.create({
    data: {
      instructorId: instructor.userId,
      // Enforce institutional consistency with the instructor's own profile
      institutionId: instructor.institutionId ?? null,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category.trim(),
      thumbnailUrl:
        input.thumbnailUrl?.trim() || "/images/course-placeholder.png",
      // Always created as draft; never auto-published
      status: CourseStatus.DRAFT,
      pricingType: isPaid ? CoursePricingType.PAID : CoursePricingType.FREE,
      price: isPaid ? input.price : 0,
      currency: isPaid ? (input.currency as CourseCurrency) : null,
      discountPrice: hasDiscount ? input.discountPrice! : null,
      discountStartsAt: hasDiscount
        ? parseStartDate(input.discountStartsAt)
        : null,
      discountEndsAt: hasDiscount ? parseEndDate(input.discountEndsAt) : null,
      isFreeOffer: hasFreeOffer,
      freeOfferStartsAt: hasFreeOffer
        ? parseStartDate(input.freeOfferStartsAt)
        : null,
      freeOfferEndsAt: hasFreeOffer
        ? parseEndDate(input.freeOfferEndsAt)
        : null,
      enrollmentOpen: input.enrollmentOpen ?? true,
      maxStudents: input.maxStudents ?? null,
      enrollmentStartsAt: parseStartDate(input.enrollmentStartsAt),
      enrollmentEndsAt: parseEndDate(input.enrollmentEndsAt),
      enrollmentMode:
        input.enrollmentMode === "manual"
          ? EnrollmentMode.MANUAL
          : EnrollmentMode.AUTO,
    },
    include: {
      _count: {
        select: {
          enrollments: {
            where: { status: EnrollmentStatus.APPROVED },
          },
        },
      },
    },
  });

  return serializeCourse(created);
}
