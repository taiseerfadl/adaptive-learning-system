import { NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const studentId = await getSessionStudentId(false);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const [student, enrollments, attempts, masteries, certificates] = await Promise.all([
      prisma.student.findUnique({ where: { userId: studentId } }),
      prisma.courseEnrollment.findMany({ where: { studentId }, orderBy: { enrolledAt: "asc" } }),
      prisma.assessmentAttempt.findMany({ where: { student_id: studentId }, orderBy: { started_at: "asc" } }),
      prisma.studentConceptMastery.findMany({ where: { studentId } }),
      prisma.certificate.findMany({ where: { studentId }, orderBy: { issuedAt: "asc" } }),
    ]);

    const achievements: any[] = [];

    if (enrollments.length > 0) {
      achievements.push({
        id: "ACH-ENROLL-1",
        title: "بداية المسار التعليمي",
        description: `التسجيل في ${enrollments.length} دورة تدريبية على المنصة.`,
        category: "academic",
        unlockedAt: enrollments[0].enrolledAt.toISOString(),
        points: 50,
        iconCode: "school",
      });
    }

    const completedCourses = enrollments.filter((e) => e.completionRate >= 100 || e.status === "completed");
    if (completedCourses.length > 0) {
      achievements.push({
        id: "ACH-COMPLETE-1",
        title: "إتمام الدورات بنجاح",
        description: `إتمام ${completedCourses.length} دورة تدريبية بنسبة 100%.`,
        category: "skill",
        unlockedAt: completedCourses[0].updatedAt.toISOString(),
        points: 200 * completedCourses.length,
        iconCode: "military_tech",
      });
    }

    const highScoreAttempt = attempts.find((a) => (a.score <= 1 ? a.score * 100 : a.score) >= 90);
    if (highScoreAttempt) {
      achievements.push({
        id: "ACH-PERF-90",
        title: "التفوق في التقييمات",
        description: "تحقيق درجة 90% فأعلى في أحد التقييمات الأكاديمية.",
        category: "perfection",
        unlockedAt: (highScoreAttempt.completed_at ?? highScoreAttempt.started_at).toISOString(),
        points: 150,
        iconCode: "verified",
      });
    }

    const masteredCount = masteries.filter((m) => m.pKnown >= 0.8).length;
    if (masteredCount >= 3) {
      achievements.push({
        id: "ACH-MASTERY-3",
        title: "إتقان المفاهيم التكيفية",
        description: `إتقان ${masteredCount} مفاهيم تعليمية وفق نموذج التعلم التكيفي.`,
        category: "skill",
        unlockedAt: new Date().toISOString(),
        points: 100 + masteredCount * 20,
        iconCode: "psychology",
      });
    }

    if (certificates.length > 0) {
      achievements.push({
        id: "ACH-CERT-1",
        title: "الباحث الأكاديمي الموثق",
        description: `الحصول على ${certificates.length} شهادة موثقة رقميًا.`,
        category: "academic",
        unlockedAt: certificates[0].issuedAt.toISOString(),
        points: 150,
        iconCode: "workspace_premium",
      });
    }

    if ((student?.progressPoints ?? 0) >= 500) {
      achievements.push({
        id: "ACH-POINTS-500",
        title: "شعلة الإنجاز المستمر",
        description: `تجاوز ${student?.progressPoints} نقطة تقدم تعليمي.`,
        category: "streak",
        unlockedAt: new Date().toISOString(),
        points: 100,
        iconCode: "local_fire_department",
      });
    }

    return NextResponse.json({ success: true, data: achievements });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load achievements" },
      { status: 500 },
    );
  }
}
