import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyAccessToken, verifyRefreshToken } from "@/lib/auth/jwt";
import { getAuthenticatedSessionUser } from "@/lib/auth/instructor-guard";
import { prisma } from "@/lib/db/prisma";

export const runtime = "nodejs";

async function resolveCurrentSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("accessToken")?.value;
  if (accessToken) {
    try {
      return verifyAccessToken(accessToken).sessionId;
    } catch {
      // Fall back to refreshToken
    }
  }
  const refreshToken = cookieStore.get("refreshToken")?.value;
  if (refreshToken) {
    try {
      return verifyRefreshToken(refreshToken).sessionId;
    } catch {
      return null;
    }
  }
  return null;
}

export async function GET() {
  try {
    const auth = await getAuthenticatedSessionUser();
    if ("error" in auth && auth.error) return auth.error;

    const currentSessionId = await resolveCurrentSessionId();
    const sessions = await prisma.session.findMany({
      where: {
        userId: auth.user.id,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: {
        sessions: sessions.map((s) => ({
          id: s.id,
          isCurrent: s.id === currentSessionId,
          createdAt: s.createdAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
        })),
      },
    });
  } catch (error) {
    console.error("SESSIONS_GET_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر جلب الجلسات النشطة" },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  try {
    const auth = await getAuthenticatedSessionUser();
    if ("error" in auth && auth.error) return auth.error;

    const currentSessionId = await resolveCurrentSessionId();
    const deleted = await prisma.session.deleteMany({
      where: {
        userId: auth.user.id,
        ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      message: "تم إنهاء الجلسات الأخرى بنجاح",
      data: { terminatedCount: deleted.count },
    });
  } catch (error) {
    console.error("SESSIONS_DELETE_ERROR:", error);
    return NextResponse.json(
      { success: false, message: "تعذر إنهاء الجلسات الأخرى" },
      { status: 500 },
    );
  }
}
