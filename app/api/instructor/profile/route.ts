import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import { prisma } from "@/lib/db/prisma";

export const runtime = "nodejs";

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "الاسم الكامل يجب ألا يقل عن حرفين")
    .max(120, "الاسم طويل جدًا"),
  phoneNumber: z
    .string()
    .trim()
    .max(30, "رقم الهاتف طويل جدًا")
    .optional()
    .nullable(),
  profileImageUrl: z
    .string()
    .trim()
    .max(255, "رابط الصورة طويل جدًا")
    .optional()
    .nullable(),
  academicId: z
    .string()
    .trim()
    .max(50, "المعرف الأكاديمي طويل جدًا")
    .optional()
    .nullable(),
  cvUrl: z
    .string()
    .trim()
    .max(255, "رابط السيرة الذاتية طويل جدًا")
    .optional()
    .nullable(),
});

export async function GET() {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        phoneNumber: true,
        profileImageUrl: true,
        status: true,
        instructor: {
          select: {
            instructorType: true,
            academicId: true,
            cvUrl: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "لم يتم العثور على بيانات المدرب" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: { profile: user } });
  } catch (error) {
    console.error("INSTRUCTOR_PROFILE_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب بيانات الملف الشخصي" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const body = await request.json().catch(() => null);
    const validation = updateProfileSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "يرجى التحقق من صحة البيانات المدخلة",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { name, phoneNumber, profileImageUrl, academicId, cvUrl } =
      validation.data;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: auth.user.id },
        data: {
          name: name.trim(),
          ...(phoneNumber !== undefined
            ? { phoneNumber: phoneNumber?.trim() || null }
            : {}),
          ...(profileImageUrl !== undefined
            ? { profileImageUrl: profileImageUrl?.trim() || null }
            : {}),
        },
      });

      await tx.instructor.upsert({
        where: { userId: auth.user.id },
        create: {
          userId: auth.user.id,
          academicId: academicId?.trim() || null,
          cvUrl: cvUrl?.trim() || null,
        },
        update: {
          ...(academicId !== undefined
            ? { academicId: academicId?.trim() || null }
            : {}),
          ...(cvUrl !== undefined ? { cvUrl: cvUrl?.trim() || null } : {}),
        },
      });

      return tx.user.findUnique({
        where: { id: auth.user.id },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          phoneNumber: true,
          profileImageUrl: true,
          status: true,
          instructor: {
            select: {
              instructorType: true,
              academicId: true,
              cvUrl: true,
            },
          },
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "تم تحديث الملف الشخصي بنجاح",
      data: { profile: updated },
    });
  } catch (error) {
    console.error("INSTRUCTOR_PROFILE_PATCH_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر حفظ تعديلات الملف الشخصي" },
      { status: 500 },
    );
  }
}
