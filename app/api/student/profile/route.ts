import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/authorization";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phoneNumber: z.string().trim().max(20).optional().nullable(),
  major: z.string().trim().max(100).optional().nullable(),
  academicLevel: z.string().trim().max(50).optional().nullable(),
});

export async function GET() {
  try {
    const { user } = await requireAuth();
    const fullUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        student: {
          include: {
            institution: {
              include: { user: { select: { name: true } } },
            },
          },
        },
      },
    });

    if (!fullUser) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      profile: {
        id: fullUser.id,
        name: fullUser.name,
        username: fullUser.username,
        email: fullUser.email,
        phoneNumber: fullUser.phoneNumber,
        profileImageUrl: fullUser.profileImageUrl,
        role: fullUser.role,
        status: fullUser.status,
        major: fullUser.student?.major ?? null,
        academicLevel: fullUser.student?.academicLevel ?? null,
        academicId: fullUser.student?.academicId ?? null,
        progressPoints: fullUser.student?.progressPoints ?? 0,
        institutionId: fullUser.student?.institutionId ?? null,
        institutionName: fullUser.student?.institution?.user?.name ?? null,
        createdAt: fullUser.createdAt,
      },
    });
  } catch (error: any) {
    const status = error?.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load profile" },
      { status },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { user } = await requireAuth();
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "بيانات التحديث غير صالحة", errors: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { name, phoneNumber, major, academicLevel } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(phoneNumber !== undefined ? { phoneNumber: phoneNumber || null } : {}),
        },
      });

      let updatedStudent = null;
      if (user.role === "STUDENT") {
        updatedStudent = await tx.student.update({
          where: { userId: user.id },
          data: {
            ...(major !== undefined ? { major } : {}),
            ...(academicLevel !== undefined ? { academicLevel } : {}),
          },
        });
      }

      return { updatedUser, updatedStudent };
    });

    return NextResponse.json({
      success: true,
      message: "تم تحديث البيانات الشخصية بنجاح",
      profile: {
        id: updated.updatedUser.id,
        name: updated.updatedUser.name,
        username: updated.updatedUser.username,
        email: updated.updatedUser.email,
        phoneNumber: updated.updatedUser.phoneNumber,
        profileImageUrl: updated.updatedUser.profileImageUrl,
        role: updated.updatedUser.role,
        major: updated.updatedStudent?.major ?? null,
        academicLevel: updated.updatedStudent?.academicLevel ?? null,
      },
    });
  } catch (error: any) {
    const status = error?.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update profile" },
      { status },
    );
  }
}
