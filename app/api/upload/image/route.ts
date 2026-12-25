import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { getUserForSession } from "@/services/auth-service";

export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("accessToken")?.value;
    if (!accessToken) {
      return NextResponse.json(
        { success: false, message: "يجب تسجيل الدخول أولًا" },
        { status: 401 },
      );
    }

    const payload = verifyAccessToken(accessToken);
    await getUserForSession(payload.userId, payload.sessionId);

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "يرجى اختيار ملف صورة صالح" },
        { status: 400 },
      );
    }

    const ext = ALLOWED_MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        {
          success: false,
          message: "صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG، PNG، WEBP.",
        },
        { status: 400 },
      );
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: "حجم الصورة يجب ألا يتجاوز 5 ميجابايت.",
        },
        { status: 400 },
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "courses");
    await fs.mkdir(uploadDir, { recursive: true });

    const fileName = `course-${payload.userId}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    const filePath = path.join(uploadDir, fileName);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(filePath, buffer);

    return NextResponse.json(
      {
        success: true,
        message: "تم رفع الصورة بنجاح",
        data: { url: `/uploads/courses/${fileName}` },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("IMAGE_UPLOAD_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر رفع الصورة" },
      { status: 500 },
    );
  }
}
