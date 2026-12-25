import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  authenticateInstructorSession,
  parsePositiveIntId,
} from "@/lib/auth/instructor-guard";
import { requestCloudflareDirectUpload } from "@/lib/video/video-hosting";
import { CoursePricingType } from "@/generated/prisma/client";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await authenticateInstructorSession();
    if ("error" in auth && auth.error) return auth.error;

    const { id } = await context.params;
    const courseId = parsePositiveIntId(id);
    if (!courseId) {
      return NextResponse.json(
        { success: false, message: "معرّف الدورة غير صالح" },
        { status: 400 },
      );
    }

    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        instructorId: auth.user.id,
        deletedAt: null,
      },
    });

    if (!course) {
      return NextResponse.json(
        { success: false, message: "الدورة غير موجودة أو غير مصرح لك بها" },
        { status: 404 },
      );
    }

    if (course.pricingType !== CoursePricingType.PAID) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Cloudflare Stream مخصص للدورات المدفوعة فقط؛ الدورات المجانية تستخدم YouTube.",
        },
        { status: 400 },
      );
    }

    const upload = await requestCloudflareDirectUpload();
    if (!upload.configured) {
      return NextResponse.json(
        {
          success: false,
          configured: false,
          message: upload.message,
        },
        { status: 503 },
      );
    }

    return NextResponse.json({
      success: true,
      configured: true,
      data: {
        uid: upload.uid,
        uploadURL: upload.uploadURL,
      },
    });
  } catch (error) {
    console.error("CLOUDFLARE_STREAM_UPLOAD_ERROR:", error);
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "تعذر تجهيز رابط الرفع في Cloudflare Stream",
      },
      { status: 500 },
    );
  }
}
