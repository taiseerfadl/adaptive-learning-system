import { prisma } from "@/lib/db/prisma";
import type { CreateCourseDTO, CourseStatus } from "@/types/course";

export async function listCourses(filters?: {
  institutionId?: number;
  instructorId?: number;
  category?: string;
  level?: string;
  priceType?: string;
  status?: string;
  search?: string;
}) {
  const where: any = {};

  if (filters?.institutionId) {
    where.institutionId = filters.institutionId;
  }
  if (filters?.instructorId) {
    where.instructorId = filters.instructorId;
  }
  if (filters?.category && filters.category !== "all") {
    where.category = filters.category;
  }
  if (filters?.level && filters.level !== "all") {
    where.level = filters.level;
  }
  if (filters?.priceType && filters.priceType !== "all") {
    where.priceType = filters.priceType;
  }
  if (filters?.status && filters.status !== "all") {
    where.status = filters.status;
  }
  if (filters?.search) {
    where.OR = [
      { title: { contains: filters.search } },
      { code: { contains: filters.search } },
      { description: { contains: filters.search } },
    ];
  }

  const courses = await prisma.course.findMany({
    where,
    include: {
      instructor: {
        include: {
          user: {
            select: { name: true, username: true, email: true },
          },
        },
      },
      batches: {
        include: {
          instructor: {
            include: {
              user: {
                select: { name: true },
              },
            },
          },
          _count: {
            select: { enrollments: true },
          },
        },
      },
      _count: {
        select: {
          enrollments: true,
          batches: true,
          requests: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return courses.map((course) => ({
    ...course,
    price: Number(course.price),
  }));
}

export async function getCourseById(id: number) {
  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      institution: {
        include: {
          user: { select: { name: true, email: true, phoneNumber: true } },
        },
      },
      instructor: {
        include: {
          user: { select: { name: true, username: true, email: true, profileImageUrl: true } },
        },
      },
      batches: {
        include: {
          instructor: {
            include: { user: { select: { name: true } } },
          },
          enrollments: {
            include: {
              student: {
                include: { user: { select: { name: true, email: true, phoneNumber: true } } },
              },
            },
          },
          _count: {
            select: { enrollments: true },
          },
        },
      },
      enrollments: {
        include: {
          student: {
            include: {
              user: { select: { name: true, username: true, email: true, phoneNumber: true } },
            },
          },
          batch: true,
        },
      },
    },
  });

  if (!course) return null;

  return {
    ...course,
    price: Number(course.price),
  };
}

export async function createCourse(
  data: CreateCourseDTO,
  institutionId?: number,
) {
  return prisma.course.create({
    data: {
      title: data.title,
      code: data.code || null,
      description: data.description,
      durationHours: data.durationHours ?? 0,
      durationWeeks: data.durationWeeks ?? 0,
      price: data.priceType === "free" ? 0 : (data.price ?? 0),
      priceType: data.priceType || "paid",
      status: data.status || "published",
      level: data.level || "all_levels",
      category: data.category || null,
      completionRequirement:
        data.completionRequirement || "all_lessons_and_assessments",
      passingPercentage: data.passingPercentage ?? 70,
      institutionId: institutionId || null,
      instructorId: data.instructorId || null,
    },
  });
}

export async function updateCourse(id: number, data: Partial<CreateCourseDTO>) {
  return prisma.course.update({
    where: { id },
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.code !== undefined && { code: data.code }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.durationHours !== undefined && { durationHours: data.durationHours }),
      ...(data.durationWeeks !== undefined && { durationWeeks: data.durationWeeks }),
      ...(data.price !== undefined && { price: data.price }),
      ...(data.priceType !== undefined && { priceType: data.priceType }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.level !== undefined && { level: data.level }),
      ...(data.category !== undefined && { category: data.category }),
      ...(data.completionRequirement !== undefined && {
        completionRequirement: data.completionRequirement,
      }),
      ...(data.passingPercentage !== undefined && {
        passingPercentage: data.passingPercentage,
      }),
      ...(data.instructorId !== undefined && { instructorId: data.instructorId }),
    },
  });
}

export async function deleteCourse(id: number) {
  return prisma.course.delete({
    where: { id },
  });
}

export async function listBatches(courseId: number) {
  return prisma.courseBatch.findMany({
    where: { courseId },
    include: {
      instructor: {
        include: {
          user: { select: { name: true } },
        },
      },
      _count: {
        select: { enrollments: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createBatch(data: {
  courseId: number;
  name: string;
  code?: string;
  capacity?: number;
  instructorId?: number;
  startDate?: Date;
  endDate?: Date;
  scheduleDays?: string;
  scheduleTime?: string;
  room?: string;
  status?: string;
}) {
  return prisma.courseBatch.create({
    data: {
      courseId: data.courseId,
      name: data.name,
      code: data.code || null,
      capacity: data.capacity ?? 30,
      instructorId: data.instructorId || null,
      startDate: data.startDate || null,
      endDate: data.endDate || null,
      scheduleDays: data.scheduleDays || null,
      scheduleTime: data.scheduleTime || null,
      room: data.room || null,
      status: data.status || "active",
    },
  });
}

export async function updateBatch(
  id: number,
  data: {
    name?: string;
    code?: string;
    capacity?: number;
    instructorId?: number | null;
    startDate?: Date | null;
    endDate?: Date | null;
    scheduleDays?: string | null;
    scheduleTime?: string | null;
    room?: string | null;
    status?: string;
  },
) {
  return prisma.courseBatch.update({
    where: { id },
    data,
  });
}

export async function deleteBatch(id: number) {
  return prisma.courseBatch.delete({
    where: { id },
  });
}

export async function submitRegistrationRequest(data: {
  courseId: number;
  batchId?: number;
  studentId?: number;
  applicantName: string;
  applicantEmail?: string;
  applicantPhone?: string;
  notes?: string;
}) {
  const course = await prisma.course.findUnique({
    where: { id: data.courseId },
    select: {
      id: true,
      institutionId: true,
      priceType: true,
      price: true,
    },
  });

  if (!course) {
    throw new Error("Course not found.");
  }

  // Independent instructor course (no institution): enroll student directly
  if (!course.institutionId) {
    if (!data.studentId) {
      throw new Error("STUDENT_AUTH_REQUIRED");
    }

    const existing = await prisma.courseEnrollment.findFirst({
      where: {
        studentId: data.studentId,
        courseId: data.courseId,
      },
    });
    if (existing) {
      return { mode: "already_enrolled" as const, enrollment: existing };
    }

    const isFree = course.priceType === "free" || Number(course.price) <= 0;
    const enrollment = await prisma.courseEnrollment.create({
      data: {
        studentId: data.studentId,
        courseId: data.courseId,
        institutionId: null,
        batchId: data.batchId || null,
        status: "active",
        paymentStatus: isFree ? "paid" : "pending",
      },
    });

    return { mode: "enrolled" as const, enrollment };
  }

  const request = await prisma.courseRegistrationRequest.create({
    data: {
      institutionId: course.institutionId,
      courseId: data.courseId,
      batchId: data.batchId || null,
      studentId: data.studentId || null,
      applicantName: data.applicantName,
      applicantEmail: data.applicantEmail || null,
      applicantPhone: data.applicantPhone || null,
      status: "pending",
      notes: data.notes || null,
    },
  });

  // Log activity
  await prisma.crmActivityLog.create({
    data: {
      institutionId: course.institutionId,
      requestId: request.id,
      type: "note",
      details: `طلب تسجيل جديد قادم من منصة الطلاب: ${data.applicantName}`,
      performedBy: "النظام (بوابة الطلاب)",
    },
  });

  return { mode: "request" as const, request };
}

export async function enrollStudentInCourse(params: {
  studentId: number;
  courseId: number;
  batchId?: number | null;
}) {
  const course = await prisma.course.findUnique({
    where: { id: params.courseId },
    include: {
      levels: {
        orderBy: { levelNumber: "asc" },
        take: 1,
        include: {
          lessons: { orderBy: { orderIndex: "asc" }, take: 1 },
        },
      },
    },
  });

  if (!course) throw new Error("COURSE_NOT_FOUND");
  if (course.status !== "published") throw new Error("COURSE_NOT_PUBLISHED");

  const existing = await prisma.courseEnrollment.findFirst({
    where: {
      studentId: params.studentId,
      courseId: params.courseId,
    },
  });
  if (existing) return existing;

  const isFree = course.priceType === "free" || Number(course.price) <= 0;

  return prisma.$transaction(async (tx) => {
    const enrollment = await tx.courseEnrollment.create({
      data: {
        studentId: params.studentId,
        courseId: params.courseId,
        institutionId: course.institutionId,
        batchId: params.batchId ?? null,
        status: "active",
        paymentStatus: isFree ? "paid" : "pending",
      },
    });

    await tx.studentCourseProgress.upsert({
      where: {
        studentId_courseId: {
          studentId: params.studentId,
          courseId: params.courseId,
        },
      },
      update: {},
      create: {
        studentId: params.studentId,
        courseId: params.courseId,
        currentLevelNumber: course.levels[0]?.levelNumber ?? 1,
        lastLessonId: course.levels[0]?.lessons[0]?.id ?? null,
        unlockedLevelsJson: JSON.stringify([course.levels[0]?.levelNumber ?? 1]),
      },
    });

    return enrollment;
  });
}

export async function verifyStudentCourseAccess(
  studentId: number,
  courseId: number,
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, priceType: true, price: true, status: true },
  });
  if (!course) return { allowed: false, reason: "COURSE_NOT_FOUND" };

  const enrollment = await prisma.courseEnrollment.findFirst({
    where: { studentId, courseId, status: { in: ["active", "completed"] } },
  });
  if (!enrollment) return { allowed: false, reason: "NOT_ENROLLED" };

  const isPaidCourse =
    course.priceType === "paid" && Number(course.price) > 0;
  if (
    isPaidCourse &&
    enrollment.paymentStatus !== "paid" &&
    enrollment.paymentStatus !== "waived"
  ) {
    return { allowed: false, reason: "PAYMENT_REQUIRED", enrollment };
  }

  return { allowed: true, enrollment };
}
