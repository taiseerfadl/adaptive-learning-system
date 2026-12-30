import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionStudentId } from "@/lib/student-auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const institutionId = parseInt(id, 10);
    if (isNaN(institutionId)) {
      return NextResponse.json(
        { success: false, message: "Invalid institution ID" },
        { status: 400 },
      );
    }

    const studentId = await getSessionStudentId(false);

    const institution = await prisma.institution.findUnique({
      where: { userId: institutionId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            profileImageUrl: true,
          },
        },
        courses: {
          where: { status: "published" },
          include: {
            instructor: {
              include: { user: { select: { name: true, profileImageUrl: true } } },
            },
            _count: { select: { enrollments: true, levels: true } },
            ...(studentId
              ? {
                  enrollments: {
                    where: { studentId },
                    select: {
                      id: true,
                      status: true,
                      completionRate: true,
                      paymentStatus: true,
                    },
                  },
                }
              : {}),
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: { students: true, instructors: true, courses: true },
        },
      },
    });

    if (!institution) {
      return NextResponse.json(
        { success: false, message: "Institution not found" },
        { status: 404 },
      );
    }

    let isStudentMember = false;
    if (studentId) {
      const student = await prisma.student.findUnique({
        where: { userId: studentId },
        select: { institutionId: true },
      });
      isStudentMember = student?.institutionId === institutionId;
    }

    const courses = institution.courses.map((c: any) => {
      const enrollment = c.enrollments?.[0] ?? null;
      return {
        id: c.id,
        title: c.title,
        code: c.code,
        description: c.description,
        durationHours: c.durationHours ?? 0,
        durationWeeks: c.durationWeeks ?? 0,
        price: Number(c.price),
        priceType: c.priceType,
        level: c.level,
        category: c.category,
        instructorName: c.instructor?.user?.name || "مدرب معتمد",
        institutionId: institution.userId,
        institutionName: institution.user.name || institution.contactPersonName,
        enrollmentsCount: c._count.enrollments,
        levelsCount: c._count.levels,
        isEnrolled: !!enrollment,
        enrollmentStatus: enrollment?.status ?? null,
        completionRate: enrollment?.completionRate ?? 0,
        hasAccess: c.priceType === "free" || !!enrollment || isStudentMember,
      };
    });

    return NextResponse.json({
      success: true,
      institution: {
        id: institution.userId,
        name: institution.user.name || institution.contactPersonName,
        email: institution.user.email,
        profileImageUrl: institution.user.profileImageUrl,
        contactPersonName: institution.contactPersonName,
        phone: institution.phone,
        address: institution.address,
        website: institution.website,
        description: institution.description,
        coursesCount: institution._count.courses,
        studentsCount: institution._count.students,
        instructorsCount: institution._count.instructors,
        isStudentMember,
      },
      courses,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load institution" },
      { status: 500 },
    );
  }
}
