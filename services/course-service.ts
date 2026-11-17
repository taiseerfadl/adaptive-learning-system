import { prisma } from "@/lib/db/prisma";
import type { CreateCourseDTO, CourseStatus } from "@/types/course";

export async function listCourses(filters?: {
  institutionId?: number;
  status?: string;
  search?: string;
}) {
  const where: any = {};

  if (filters?.institutionId) {
    where.institutionId = filters.institutionId;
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
      price: data.price ?? 0,
      priceType: data.priceType || "paid",
      status: data.status || "published",
      level: data.level || "all_levels",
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
    select: { institutionId: true },
  });

  if (!course || !course.institutionId) {
    throw new Error("Course not found or has no institution associated.");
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

  return request;
}
