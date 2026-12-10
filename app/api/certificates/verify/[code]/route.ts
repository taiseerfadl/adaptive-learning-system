import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await params;

    const cert = await prisma.certificate.findFirst({
      where: {
        OR: [
          { certificateNumber: code },
          { verificationHash: code },
        ],
      },
      include: {
        student: { include: { user: { select: { name: true, username: true } } } },
        course: { select: { id: true, title: true } },
        institution: { include: { user: { select: { name: true } } } },
      },
    });

    if (!cert) {
      return NextResponse.json(
        { success: false, valid: false, message: "الشهادة غير موجودة أو غير صالحة" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      valid: true,
      certificate: {
        certificateNumber: cert.certificateNumber,
        studentName: cert.student.user.name || cert.student.user.username,
        courseTitle: cert.course.title,
        type: cert.type === "COMPLETION" ? "completion" : "attendance",
        grade: cert.grade,
        issuedAt: cert.issuedAt.toISOString(),
        digitalSignature: cert.digitalSignature,
        verificationHash: cert.verificationHash,
        institutionName: cert.institution?.user?.name || "المنصة الذكية للتعلم التكيفي",
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, valid: false, message: error?.message || "Verification failed" },
      { status: 500 },
    );
  }
}
