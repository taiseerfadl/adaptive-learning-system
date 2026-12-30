import { NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

function toGradeLetter(score: number): string {
  if (score >= 95) return "A+";
  if (score >= 90) return "A";
  if (score >= 85) return "A-";
  if (score >= 80) return "B+";
  if (score >= 75) return "B";
  if (score >= 70) return "C+";
  if (score >= 60) return "C";
  return "F";
}

function toGpaPoints(score: number): number {
  if (score >= 95) return 4.0;
  if (score >= 90) return 3.85;
  if (score >= 85) return 3.6;
  if (score >= 80) return 3.3;
  if (score >= 75) return 3.0;
  if (score >= 70) return 2.5;
  if (score >= 60) return 2.0;
  return 0.0;
}

export async function GET() {
  try {
    const studentId = await getSessionStudentId(false);
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      );
    }

    const [student, enrollments, certificates] = await Promise.all([
      prisma.student.findUnique({
        where: { userId: studentId },
        include: { user: { select: { name: true, username: true } } },
      }),
      prisma.courseEnrollment.findMany({
        where: { studentId },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              code: true,
              durationHours: true,
            },
          },
        },
        orderBy: { enrolledAt: "desc" },
      }),
      prisma.certificate.findMany({
        where: { studentId },
        select: { courseId: true },
      }),
    ]);

    const certifiedCourseIds = new Set(certificates.map((c) => c.courseId));

    const gradedEnrollments = enrollments.filter(
      (e) => e.finalGrade !== null || e.completionRate >= 100 || e.status === "completed",
    );

    const courseItems = enrollments.map((e) => {
      const score = e.finalGrade ?? e.completionRate;
      return {
        courseCode: e.course.code || `CRS-${e.courseId}`,
        title: e.course.title,
        creditHours: Math.max(1, Math.round((e.course.durationHours ?? 10) / 5)),
        gradeLetter: toGradeLetter(score),
        numericScore: Math.round(score),
        isVerified: certifiedCourseIds.has(e.courseId) || e.completionRate >= 100,
      };
    });

    const totalCredits = gradedEnrollments.reduce(
      (sum, e) => sum + Math.max(1, Math.round((e.course.durationHours ?? 10) / 5)),
      0,
    );

    const avgGpa =
      gradedEnrollments.length > 0
        ? Number(
            (
              gradedEnrollments.reduce(
                (sum, e) => sum + toGpaPoints(e.finalGrade ?? e.completionRate),
                0,
              ) / gradedEnrollments.length
            ).toFixed(2),
          )
        : 0.0;

    return NextResponse.json({
      success: true,
      data: {
        id: `REC-${studentId}`,
        studentAcademicId: student?.academicId || `STD-${studentId}`,
        major: student?.major || "التعلم التكيفي والعلوم الرقمية",
        academicLevel: student?.academicLevel || "المستوى الأكاديمي الحالي",
        cumulativeGpa: avgGpa,
        maxGpa: 4.0,
        totalCreditsCompleted: totalCredits,
        semesters: [
          {
            semesterName: "السجل الحالي",
            academicYear: `${new Date().getFullYear()}`,
            termGpa: avgGpa,
            termCredits: totalCredits,
            courses: courseItems,
          },
        ],
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load academic record" },
      { status: 500 },
    );
  }
}
