import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionStudentId } from "@/lib/student-auth";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

function signCertificate(payload: string): { signature: string; verificationHash: string } {
  const secret = process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET || "adaptive-learning-cert-key";
  const hmac = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const verificationHash = crypto.createHash("sha256").update(`${payload}:${hmac}`).digest("hex");
  return {
    signature: `HMAC-SHA256:${hmac}`,
    verificationHash,
  };
}

function scoreToGrade(score: number | null): string {
  if (score === null) return "مكتمل (Passed)";
  if (score >= 95) return "ممتاز مرتفع (A+)";
  if (score >= 90) return "ممتاز (A)";
  if (score >= 85) return "جيد جداً مرتفع (B+)";
  if (score >= 80) return "جيد جداً (B)";
  if (score >= 70) return "جيد (C)";
  return "ناجح (Pass)";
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

    // Sync/issue certificates for completed enrollments & verified attendance
    const enrollments = await prisma.courseEnrollment.findMany({
      where: { studentId },
      include: {
        course: { select: { id: true, title: true, institutionId: true } },
        attendances: { where: { status: "present" }, select: { id: true } },
      },
    });

    for (const enr of enrollments) {
      const isCompleted = enr.completionRate >= 100 || enr.status === "completed";
      if (isCompleted) {
        const existing = await prisma.certificate.findUnique({
          where: {
            studentId_courseId_type: {
              studentId,
              courseId: enr.courseId,
              type: "COMPLETION",
            },
          },
        });
        if (!existing) {
          const certNo = `ACAD-${new Date().getFullYear()}-${studentId}-${enr.courseId}-C`;
          const payload = `${certNo}|${studentId}|${enr.courseId}|COMPLETION`;
          const { signature, verificationHash } = signCertificate(payload);
          await prisma.certificate.create({
            data: {
              certificateNumber: certNo,
              studentId,
              courseId: enr.courseId,
              institutionId: enr.institutionId ?? enr.course.institutionId,
              type: "COMPLETION",
              grade: scoreToGrade(enr.finalGrade),
              score: enr.finalGrade,
              digitalSignature: signature,
              verificationHash,
            },
          });
        }
      } else if (enr.attendances.length > 0) {
        const existing = await prisma.certificate.findUnique({
          where: {
            studentId_courseId_type: {
              studentId,
              courseId: enr.courseId,
              type: "ATTENDANCE",
            },
          },
        });
        if (!existing) {
          const certNo = `ACAD-${new Date().getFullYear()}-${studentId}-${enr.courseId}-A`;
          const payload = `${certNo}|${studentId}|${enr.courseId}|ATTENDANCE`;
          const { signature, verificationHash } = signCertificate(payload);
          await prisma.certificate.create({
            data: {
              certificateNumber: certNo,
              studentId,
              courseId: enr.courseId,
              institutionId: enr.institutionId ?? enr.course.institutionId,
              type: "ATTENDANCE",
              grade: "شهادة حضور",
              digitalSignature: signature,
              verificationHash,
            },
          });
        }
      }
    }

    const certificates = await prisma.certificate.findMany({
      where: { studentId },
      include: {
        student: { include: { user: { select: { name: true, username: true } } } },
        course: { select: { id: true, title: true, durationHours: true } },
        institution: { include: { user: { select: { name: true } } } },
      },
      orderBy: { issuedAt: "desc" },
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    const data = certificates.map((c) => ({
      id: c.id.toString(),
      certificateNumber: c.certificateNumber,
      studentName: c.student.user.name || c.student.user.username,
      courseId: c.courseId.toString(),
      courseTitle: c.course.title,
      type: c.type === "COMPLETION" ? "completion" : "attendance",
      issuedAt: c.issuedAt.toISOString(),
      digitalSignature: c.digitalSignature,
      verificationHash: c.verificationHash,
      qrCodeUrl: `${appUrl}/api/certificates/verify/${c.certificateNumber}`,
      grade: c.grade,
      score: c.score,
      institutionName: c.institution?.user?.name || "المنصة الذكية للتعلم التكيفي",
    }));

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load certificates" },
      { status: 500 },
    );
  }
}
