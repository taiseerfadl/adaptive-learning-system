import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionStudentId } from "@/lib/student-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const studentId = await getSessionStudentId(false);

    let studentInstitutionId: number | null = null;
    if (studentId) {
      const student = await prisma.student.findUnique({
        where: { userId: studentId },
        select: { institutionId: true },
      });
      studentInstitutionId = student?.institutionId ?? null;
    }

    const institutions = await prisma.institution.findMany({
      where: {
        user: { status: "ACTIVE" },
        ...(search
          ? {
              OR: [
                { user: { name: { contains: search } } },
                { contactPersonName: { contains: search } },
                { description: { contains: search } },
              ],
            }
          : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            profileImageUrl: true,
          },
        },
        _count: {
          select: {
            courses: { where: { status: "published" } },
            students: true,
            instructors: true,
          },
        },
      },
      orderBy: { userId: "asc" },
    });

    const formatted = institutions.map((inst) => ({
      id: inst.userId,
      name: inst.user.name || inst.contactPersonName,
      email: inst.user.email,
      profileImageUrl: inst.user.profileImageUrl,
      contactPersonName: inst.contactPersonName,
      phone: inst.phone,
      address: inst.address,
      website: inst.website,
      description: inst.description,
      coursesCount: inst._count.courses,
      studentsCount: inst._count.students,
      instructorsCount: inst._count.instructors,
      isStudentEnrolled: studentInstitutionId === inst.userId,
    }));

    return NextResponse.json({ success: true, institutions: formatted });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load institutions" },
      { status: 500 },
    );
  }
}
