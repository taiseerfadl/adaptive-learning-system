import { prisma } from "@/lib/db/prisma";
import { requireInstructorProfile } from "@/services/instructor-service";
import {
  AttendanceStatus,
  EnrollmentStatus,
} from "@/generated/prisma/client";

export type StudentLevelTier = "weak" | "average" | "advanced";

export interface CourseStudentReportItem {
  enrollmentId: string;
  studentId: number;
  name: string | null;
  username: string;
  email: string | null;
  phoneNumber: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
  paymentVerified: boolean;
  enrolledAt: string;
  lessonsCompleted: number;
  totalLessons: number;
  progressPercent: number;
  attemptsCount: number;
  averageScorePercent: number | null;
  attendancePresent: number;
  attendanceTotal: number;
  attendancePercent: number | null;
  compositeScore: number;
  level: StudentLevelTier;
}

export function classifyStudentLevel(compositeScore: number): StudentLevelTier {
  if (compositeScore >= 80) return "advanced";
  if (compositeScore >= 50) return "average";
  return "weak";
}

function mapEnrollmentStatus(
  s: EnrollmentStatus,
): "pending" | "approved" | "rejected" | "cancelled" {
  if (s === EnrollmentStatus.APPROVED) return "approved";
  if (s === EnrollmentStatus.REJECTED) return "rejected";
  if (s === EnrollmentStatus.CANCELLED) return "cancelled";
  return "pending";
}

function computeCompositeScore(
  progressPercent: number,
  averageScorePercent: number | null,
  attendancePercent: number | null,
): number {
  const weights: Array<{ value: number; weight: number }> = [
    { value: progressPercent, weight: 0.4 },
  ];
  if (averageScorePercent !== null) {
    weights.push({ value: averageScorePercent, weight: 0.4 });
  }
  if (attendancePercent !== null) {
    weights.push({ value: attendancePercent, weight: 0.2 });
  }

  const totalWeight = weights.reduce((sum, w) => sum + w.weight, 0);
  if (totalWeight === 0) return 0;
  const weightedSum = weights.reduce((sum, w) => sum + w.value * w.weight, 0);
  return Math.round(weightedSum / totalWeight);
}

async function requireOwnedCourse(instructorUserId: number, courseId: number) {
  await requireInstructorProfile(instructorUserId);
  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: null,
    },
  });
  if (!course) throw new Error("COURSE_NOT_FOUND");
  return course;
}

export async function listCourseEnrollmentsAndReport(
  instructorUserId: number,
  courseId: number,
) {
  const course = await requireOwnedCourse(instructorUserId, courseId);
  const totalLessons = await prisma.courseLesson.count({
    where: { courseId },
  });

  const enrollments = await prisma.enrollment.findMany({
    where: { courseId },
    include: {
      student: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              email: true,
              phoneNumber: true,
            },
          },
        },
      },
      lessonProgress: true,
      attempts: true,
      attendance: true,
    },
    orderBy: { enrolledAt: "desc" },
  });

  const items: CourseStudentReportItem[] = enrollments.map((enr) => {
    const lessonsCompleted = enr.lessonProgress.filter(
      (p) => p.completed,
    ).length;
    const progressPercent =
      totalLessons > 0
        ? Math.round((lessonsCompleted / totalLessons) * 100)
        : enr.lessonProgress.length > 0
          ? Math.round(
              enr.lessonProgress.reduce((s, p) => s + p.progressPercent, 0) /
                enr.lessonProgress.length,
            )
          : 0;

    const attemptsCount = enr.attempts.length;
    const averageScorePercent =
      attemptsCount > 0
        ? Math.round(
            enr.attempts.reduce((sum, a) => {
              const max = Number(a.maxScore) || 100;
              return sum + (Number(a.score) / max) * 100;
            }, 0) / attemptsCount,
          )
        : null;

    const attendanceTotal = enr.attendance.length;
    const attendancePresent = enr.attendance.filter(
      (a) =>
        a.status === AttendanceStatus.PRESENT ||
        a.status === AttendanceStatus.LATE,
    ).length;
    const attendancePercent =
      attendanceTotal > 0
        ? Math.round((attendancePresent / attendanceTotal) * 100)
        : null;

    const compositeScore = computeCompositeScore(
      progressPercent,
      averageScorePercent,
      attendancePercent,
    );

    return {
      enrollmentId: String(enr.id),
      studentId: enr.studentId,
      name: enr.student.user.name,
      username: enr.student.user.username,
      email: enr.student.user.email,
      phoneNumber: enr.student.user.phoneNumber,
      status: mapEnrollmentStatus(enr.status),
      paymentVerified: enr.paymentVerified,
      enrolledAt: enr.enrolledAt.toISOString(),
      lessonsCompleted,
      totalLessons,
      progressPercent,
      attemptsCount,
      averageScorePercent,
      attendancePresent,
      attendanceTotal,
      attendancePercent,
      compositeScore,
      level: classifyStudentLevel(compositeScore),
    };
  });

  const approvedCount = items.filter((i) => i.status === "approved").length;
  const pendingCount = items.filter((i) => i.status === "pending").length;
  const approvedItems = items.filter((i) => i.status === "approved");

  return {
    course: {
      id: String(course.id),
      title: course.title,
      enrollmentOpen: course.enrollmentOpen,
      enrollmentMode: course.enrollmentMode === "MANUAL" ? "manual" : "auto",
      maxStudents: course.maxStudents,
      approvedCount,
      pendingCount,
      remainingSeats:
        course.maxStudents !== null
          ? Math.max(0, course.maxStudents - approvedCount)
          : null,
    },
    levelSummary: {
      weak: approvedItems.filter((i) => i.level === "weak").length,
      average: approvedItems.filter((i) => i.level === "average").length,
      advanced: approvedItems.filter((i) => i.level === "advanced").length,
    },
    students: items,
  };
}

export async function reviewCourseEnrollment(
  instructorUserId: number,
  courseId: number,
  enrollmentId: number,
  action: "approve" | "reject",
) {
  await requireOwnedCourse(instructorUserId, courseId);

  return prisma.$transaction(async (tx) => {
    // Lock course row inside transaction to enforce seat limit under concurrency
    const lockedRows = await tx.$queryRaw<
      Array<{ course_id: number; max_students: number | null }>
    >`SELECT course_id, max_students FROM courses WHERE course_id = ${courseId} FOR UPDATE`;

    const lockedCourse = lockedRows[0];
    if (!lockedCourse) throw new Error("COURSE_NOT_FOUND");

    const enrollment = await tx.enrollment.findFirst({
      where: { id: enrollmentId, courseId },
    });
    if (!enrollment) throw new Error("ENROLLMENT_NOT_FOUND");

    if (action === "approve" && lockedCourse.max_students !== null) {
      const currentApproved = await tx.enrollment.count({
        where: {
          courseId,
          status: EnrollmentStatus.APPROVED,
          id: { not: enrollmentId },
        },
      });
      if (currentApproved >= lockedCourse.max_students) {
        throw new Error("SEATS_FULL");
      }
    }

    const updated = await tx.enrollment.update({
      where: { id: enrollmentId },
      data: {
        status:
          action === "approve"
            ? EnrollmentStatus.APPROVED
            : EnrollmentStatus.REJECTED,
        reviewedAt: new Date(),
        reviewedBy: instructorUserId,
      },
    });

    return {
      enrollmentId: String(updated.id),
      status: mapEnrollmentStatus(updated.status),
    };
  });
}

export async function getCourseStudentDetail(
  instructorUserId: number,
  courseId: number,
  studentId: number,
) {
  const course = await requireOwnedCourse(instructorUserId, courseId);

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      courseId_studentId: { courseId, studentId },
    },
    include: {
      student: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              email: true,
              phoneNumber: true,
            },
          },
        },
      },
      lessonProgress: {
        include: {
          lesson: {
            select: { id: true, title: true, levelType: true, order: true },
          },
        },
        orderBy: { lastAccessedAt: "desc" },
      },
      attempts: {
        orderBy: { attemptedAt: "desc" },
      },
      attendance: {
        orderBy: { sessionDate: "desc" },
      },
    },
  });

  if (!enrollment) throw new Error("ENROLLMENT_NOT_FOUND");

  const totalLessons = await prisma.courseLesson.count({ where: { courseId } });
  const lessonsCompleted = enrollment.lessonProgress.filter(
    (p) => p.completed,
  ).length;
  const progressPercent =
    totalLessons > 0 ? Math.round((lessonsCompleted / totalLessons) * 100) : 0;

  const attempts = enrollment.attempts.map((a) => ({
    id: String(a.id),
    title: a.title,
    score: Number(a.score),
    maxScore: Number(a.maxScore),
    passed: a.passed,
    attemptedAt: a.attemptedAt.toISOString(),
  }));

  const averageScorePercent =
    attempts.length > 0
      ? Math.round(
          attempts.reduce(
            (s, a) => s + (a.score / (a.maxScore || 100)) * 100,
            0,
          ) / attempts.length,
        )
      : null;

  const attendanceTotal = enrollment.attendance.length;
  const attendancePresent = enrollment.attendance.filter(
    (a) =>
      a.status === AttendanceStatus.PRESENT ||
      a.status === AttendanceStatus.LATE,
  ).length;
  const attendancePercent =
    attendanceTotal > 0
      ? Math.round((attendancePresent / attendanceTotal) * 100)
      : null;

  const compositeScore = computeCompositeScore(
    progressPercent,
    averageScorePercent,
    attendancePercent,
  );

  return {
    course: { id: String(course.id), title: course.title },
    student: {
      id: enrollment.studentId,
      name: enrollment.student.user.name,
      username: enrollment.student.user.username,
      email: enrollment.student.user.email,
      phoneNumber: enrollment.student.user.phoneNumber,
    },
    enrollment: {
      id: String(enrollment.id),
      status: mapEnrollmentStatus(enrollment.status),
      paymentVerified: enrollment.paymentVerified,
      enrolledAt: enrollment.enrolledAt.toISOString(),
    },
    summary: {
      lessonsCompleted,
      totalLessons,
      progressPercent,
      averageScorePercent,
      attendancePresent,
      attendanceTotal,
      attendancePercent,
      compositeScore,
      level: classifyStudentLevel(compositeScore),
    },
    lessonProgress: enrollment.lessonProgress.map((p) => ({
      id: String(p.id),
      lessonId: String(p.lessonId),
      lessonTitle: p.lesson.title,
      completed: p.completed,
      progressPercent: p.progressPercent,
      watchedSeconds: p.watchedSeconds,
      lastAccessedAt: p.lastAccessedAt.toISOString(),
    })),
    attempts,
    attendance: enrollment.attendance.map((a) => ({
      id: String(a.id),
      sessionTitle: a.sessionTitle,
      sessionDate: a.sessionDate.toISOString(),
      status: a.status.toLowerCase() as "present" | "absent" | "late" | "excused",
      notes: a.notes,
    })),
  };
}

export async function recordStudentAttendance(
  instructorUserId: number,
  courseId: number,
  input: {
    studentId: number;
    sessionTitle: string;
    sessionDate: string;
    status: "present" | "absent" | "late" | "excused";
    notes?: string | null;
  },
) {
  await requireOwnedCourse(instructorUserId, courseId);

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      courseId_studentId: { courseId, studentId: input.studentId },
    },
  });
  if (!enrollment) throw new Error("ENROLLMENT_NOT_FOUND");

  const statusMap: Record<
    "present" | "absent" | "late" | "excused",
    AttendanceStatus
  > = {
    present: AttendanceStatus.PRESENT,
    absent: AttendanceStatus.ABSENT,
    late: AttendanceStatus.LATE,
    excused: AttendanceStatus.EXCUSED,
  };

  const targetDate = new Date(input.sessionDate);
  const dayStart = new Date(targetDate);
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayEnd = new Date(targetDate);
  dayEnd.setUTCHours(23, 59, 59, 999);

  const existingRecord = await prisma.attendanceRecord.findFirst({
    where: {
      courseId,
      studentId: input.studentId,
      sessionDate: { gte: dayStart, lte: dayEnd },
    },
  });

  const saved = existingRecord
    ? await prisma.attendanceRecord.update({
        where: { id: existingRecord.id },
        data: {
          sessionTitle: input.sessionTitle.trim(),
          sessionDate: targetDate,
          status: statusMap[input.status],
          notes: input.notes?.trim() || null,
          recordedBy: instructorUserId,
        },
      })
    : await prisma.attendanceRecord.create({
        data: {
          enrollmentId: enrollment.id,
          courseId,
          studentId: input.studentId,
          sessionTitle: input.sessionTitle.trim(),
          sessionDate: targetDate,
          status: statusMap[input.status],
          notes: input.notes?.trim() || null,
          recordedBy: instructorUserId,
        },
      });

  return {
    id: String(saved.id),
    sessionTitle: saved.sessionTitle,
    sessionDate: saved.sessionDate.toISOString(),
    status: saved.status.toLowerCase(),
    deduplicated: Boolean(existingRecord),
  };
}

export async function recordStudentAttempt(
  instructorUserId: number,
  courseId: number,
  input: {
    studentId: number;
    title: string;
    score: number;
    maxScore?: number;
  },
) {
  await requireOwnedCourse(instructorUserId, courseId);

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      courseId_studentId: { courseId, studentId: input.studentId },
    },
  });
  if (!enrollment) throw new Error("ENROLLMENT_NOT_FOUND");

  const maxScore = input.maxScore && input.maxScore > 0 ? input.maxScore : 100;
  const score = Math.max(0, Math.min(maxScore, input.score));
  const passed = (score / maxScore) * 100 >= 50;

  const created = await prisma.studentAttempt.create({
    data: {
      enrollmentId: enrollment.id,
      courseId,
      studentId: input.studentId,
      title: input.title.trim(),
      score,
      maxScore,
      passed,
    },
  });

  return {
    id: String(created.id),
    title: created.title,
    score: Number(created.score),
    maxScore: Number(created.maxScore),
    passed: created.passed,
    attemptedAt: created.attemptedAt.toISOString(),
  };
}

export async function listAllInstructorStudents(instructorUserId: number) {
  await requireInstructorProfile(instructorUserId);

  const courses = await prisma.course.findMany({
    where: { instructorId: instructorUserId, deletedAt: null },
    select: { id: true, title: true },
  });

  const courseIds = courses.map((c) => c.id);
  if (courseIds.length === 0) return [];

  const enrollments = await prisma.enrollment.findMany({
    where: { courseId: { in: courseIds } },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          _count: { select: { lessons: true } },
        },
      },
      student: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              email: true,
              profileImageUrl: true,
            },
          },
        },
      },
      lessonProgress: {
        orderBy: { lastAccessedAt: "desc" },
        include: {
          lesson: { select: { title: true } },
        },
      },
      attempts: true,
      attendance: true,
    },
    orderBy: { enrolledAt: "desc" },
  });

  return enrollments.map((enr) => {
    const totalLessons = enr.course._count.lessons;
    const lessonsCompleted = enr.lessonProgress.filter(
      (p) => p.completed,
    ).length;
    const progressPercent =
      totalLessons > 0
        ? Math.round((lessonsCompleted / totalLessons) * 100)
        : enr.lessonProgress.length > 0
          ? Math.round(
              enr.lessonProgress.reduce((s, p) => s + p.progressPercent, 0) /
                enr.lessonProgress.length,
            )
          : 0;
    const lastLessonTitle = enr.lessonProgress[0]?.lesson?.title ?? null;

    const avgScore =
      enr.attempts.length > 0
        ? Math.round(
            enr.attempts.reduce(
              (s, a) => s + (Number(a.score) / (Number(a.maxScore) || 100)) * 100,
              0,
            ) / enr.attempts.length,
          )
        : null;

    const attendancePresent = enr.attendance.filter(
      (a) => a.status === AttendanceStatus.PRESENT,
    ).length;
    const attendancePercent =
      enr.attendance.length > 0
        ? Math.round((attendancePresent / enr.attendance.length) * 100)
        : null;

    const level = classifyStudentLevel(
      computeCompositeScore(progressPercent, avgScore, attendancePercent),
    );

    return {
      enrollmentId: String(enr.id),
      courseId: String(enr.courseId),
      courseTitle: enr.course.title,
      studentId: enr.studentId,
      name: enr.student.user.name,
      username: enr.student.user.username,
      email: enr.student.user.email,
      profileImageUrl: enr.student.user.profileImageUrl ?? null,
      status: mapEnrollmentStatus(enr.status),
      paymentVerified: enr.paymentVerified,
      progressPercent,
      lastLessonTitle,
      level,
      attemptsCount: enr.attempts.length,
      averageScorePercent: avgScore,
      attendanceCount: enr.attendance.length,
      enrolledAt: enr.enrolledAt.toISOString(),
    };
  });
}
