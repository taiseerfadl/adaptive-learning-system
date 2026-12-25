import { NextResponse } from "next/server";
import { getAuthenticatedSessionUser } from "@/lib/auth/instructor-guard";
import { prisma } from "@/lib/db/prisma";

export const runtime = "nodejs";

export interface DerivedNotification {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  href: string;
  createdAt: string;
  type: "enrollment" | "course";
}

export async function GET() {
  try {
    const auth = await getAuthenticatedSessionUser();
    if ("error" in auth && auth.error) return auth.error;
    const { user } = auth;

    const notifications: DerivedNotification[] = [];

    if (user.role === "INSTRUCTOR") {
      const [courses, enrollments] = await Promise.all([
        prisma.course.findMany({
          where: { instructorId: user.id, deletedAt: null },
          select: {
            id: true,
            title: true,
            status: true,
            updatedAt: true,
            createdAt: true,
          },
          orderBy: { updatedAt: "desc" },
          take: 20,
        }),
        prisma.enrollment.findMany({
          where: {
            course: { instructorId: user.id, deletedAt: null },
            status: { in: ["PENDING", "APPROVED"] },
          },
          include: {
            course: { select: { id: true, title: true } },
            student: {
              select: {
                userId: true,
                user: {
                  select: {
                    id: true,
                    name: true,
                    username: true,
                  },
                },
              },
            },
          },
          orderBy: { enrolledAt: "desc" },
          take: 30,
        }),
      ]);

      for (const enr of enrollments) {
        const studentLabel =
          enr.student.user.name || enr.student.user.username;
        if (enr.status === "PENDING") {
          notifications.push({
            id: `enroll-pending-${enr.id}`,
            titleAr: `طلب التحاق جديد من ${studentLabel}`,
            titleEn: `New enrollment request from ${studentLabel}`,
            bodyAr: `بانتظار مراجعتك في دورة: ${enr.course.title}`,
            bodyEn: `Awaiting your review in course: ${enr.course.title}`,
            href: "/instructor/students",
            createdAt: enr.enrolledAt.toISOString(),
            type: "enrollment",
          });
        } else {
          notifications.push({
            id: `enroll-approved-${enr.id}`,
            titleAr: `انضم الطالب ${studentLabel} إلى دورتك`,
            titleEn: `${studentLabel} enrolled in your course`,
            bodyAr: `الدورة: ${enr.course.title}`,
            bodyEn: `Course: ${enr.course.title}`,
            href: `/instructor/students/${enr.student.userId}?courseId=${enr.course.id}`,
            createdAt: enr.enrolledAt.toISOString(),
            type: "enrollment",
          });
        }
      }

      for (const course of courses) {
        if (course.status === "DRAFT") {
          notifications.push({
            id: `course-draft-${course.id}`,
            titleAr: `دورة غير منشورة: ${course.title}`,
            titleEn: `Unpublished draft course: ${course.title}`,
            bodyAr:
              "الدورة ما زالت في وضع المسودة ويمكنك استكمال محتواها ونشرها.",
            bodyEn:
              "This course is still a draft and ready for content completion.",
            href: `/instructor/my-courses/${course.id}/modules`,
            createdAt: (course.updatedAt ?? course.createdAt).toISOString(),
            type: "course",
          });
        }
      }
    }

    notifications.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return NextResponse.json({
      success: true,
      data: { notifications },
    });
  } catch (error) {
    console.error("NOTIFICATIONS_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر تحميل الإشعارات" },
      { status: 500 },
    );
  }
}
