import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_EXPIRES_IN_SECONDS,
  generateAccessToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "@/lib/auth/jwt";
import { hashToken } from "@/lib/auth/hash";
import { prisma } from "@/lib/db/prisma";
import { getUserForSession } from "@/services/auth-service";

export type SessionGuardResult =
  | { user: Awaited<ReturnType<typeof getUserForSession>>; error?: never }
  | { error: NextResponse; user?: never };

async function resolveUserFromRefreshToken(refreshToken: string) {
  const payload = verifyRefreshToken(refreshToken);
  const tokenHash = hashToken(refreshToken);

  const session = await prisma.session.findUnique({
    where: { id: payload.sessionId },
  });

  if (
    !session ||
    session.userId !== payload.userId ||
    session.refreshTokenHash !== tokenHash ||
    session.expiresAt.getTime() < Date.now()
  ) {
    throw new Error("Invalid or expired refresh token.");
  }

  const user = await getUserForSession(payload.userId, payload.sessionId);
  const nextAccessToken = generateAccessToken(
    user.id,
    user.role,
    payload.sessionId,
  );

  return { user, nextAccessToken };
}

export async function getAuthenticatedSessionUser(): Promise<SessionGuardResult> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("accessToken")?.value;
  const refreshToken = cookieStore.get("refreshToken")?.value;

  if (!accessToken && !refreshToken) {
    return {
      error: NextResponse.json(
        { success: false, message: "يجب تسجيل الدخول أولًا" },
        { status: 401 },
      ),
    };
  }

  if (accessToken) {
    try {
      const payload = verifyAccessToken(accessToken);
      const user = await getUserForSession(payload.userId, payload.sessionId);
      return { user };
    } catch {
      // Fall through to refreshToken recovery if accessToken expired/invalid
    }
  }

  if (refreshToken) {
    try {
      const { user, nextAccessToken } =
        await resolveUserFromRefreshToken(refreshToken);
      try {
        cookieStore.set("accessToken", nextAccessToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
          path: "/",
        });
      } catch {
        // Ignore cookie write errors in read-only Server Component contexts
      }
      return { user };
    } catch (err) {
      console.error("SESSION_RECOVERY_ERROR:", err);
    }
  }

  return {
    error: NextResponse.json(
      { success: false, message: "انتهت الجلسة أو أنها غير صالحة" },
      { status: 401 },
    ),
  };
}

export async function authenticateInstructorSession(): Promise<SessionGuardResult> {
  const result = await getAuthenticatedSessionUser();
  if ("error" in result && result.error) return result;

  if (String(result.user.role).toUpperCase() !== "INSTRUCTOR") {
    return {
      error: NextResponse.json(
        { success: false, message: "هذا المسار مخصص للمدربين فقط" },
        { status: 403 },
      ),
    };
  }

  return { user: result.user };
}

export async function getOptionalSessionUserId(): Promise<number | null> {
  const result = await getAuthenticatedSessionUser();
  if ("error" in result && result.error) return null;
  return result.user.id;
}

export function parsePositiveIntId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}
