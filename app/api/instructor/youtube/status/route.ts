import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import {
  isGoogleOAuthConfigured,
  YT_COOKIE_NAME,
} from "@/lib/video/video-hosting";

export const runtime = "nodejs";

interface YouTubeCookiePayload {
  userId: number;
  channelId: string;
  channelTitle: string;
}

function getSigningSecret(): string | null {
  return process.env.JWT_SECRET?.trim() || null;
}

export async function GET() {
  const auth = await authenticateInstructorSession();
  if ("error" in auth && auth.error) return auth.error;

  const oauthConfigured = isGoogleOAuthConfigured();
  const missingEnvKeys: string[] = [];
  if (!process.env.GOOGLE_CLIENT_ID?.trim())
    missingEnvKeys.push("GOOGLE_CLIENT_ID");
  if (!process.env.GOOGLE_CLIENT_SECRET?.trim())
    missingEnvKeys.push("GOOGLE_CLIENT_SECRET");

  let connected = false;
  let channelId: string | null = null;
  let channelTitle: string | null = null;

  const secret = getSigningSecret();
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(YT_COOKIE_NAME)?.value;

  if (secret && rawCookie) {
    try {
      const decoded = jwt.verify(rawCookie, secret) as YouTubeCookiePayload;
      if (decoded.userId === auth.user.id && decoded.channelId) {
        connected = true;
        channelId = decoded.channelId;
        channelTitle = decoded.channelTitle;
      }
    } catch {
      // Invalid or expired YouTube connection cookie
    }
  }

  return NextResponse.json({
    success: true,
    data: {
      oauthConfigured,
      missingEnvKeys,
      connected,
      channelId,
      channelTitle,
    },
  });
}

export async function DELETE() {
  const auth = await authenticateInstructorSession();
  if ("error" in auth && auth.error) return auth.error;

  const res = NextResponse.json({
    success: true,
    message: "تم فصل قناة YouTube بنجاح",
  });
  res.cookies.set(YT_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(0),
    path: "/",
  });
  return res;
}
