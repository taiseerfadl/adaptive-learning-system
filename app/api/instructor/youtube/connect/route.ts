import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import { isGoogleOAuthConfigured } from "@/lib/video/video-hosting";

export const runtime = "nodejs";
const STATE_COOKIE = "yt_oauth_state";

export async function GET(request: Request) {
  const auth = await authenticateInstructorSession();
  if ("error" in auth && auth.error) return auth.error;

  const url = new URL(request.url);
  const returnTo = url.searchParams.get("returnTo") || "/instructor/my-courses/create";

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        message:
          "إعدادات Google OAuth غير مكتملة في الخادم (GOOGLE_CLIENT_ID وGOOGLE_CLIENT_SECRET).",
      },
      { status: 503 },
    );
  }

  const secret = process.env.JWT_SECRET!;
  const stateToken = jwt.sign(
    { userId: auth.user.id, returnTo },
    secret,
    { expiresIn: "10m" },
  );

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    `${url.origin}/api/instructor/youtube/callback`;

  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!.trim());
  googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set(
    "scope",
    "https://www.googleapis.com/auth/youtube.readonly",
  );
  googleAuthUrl.searchParams.set("access_type", "offline");
  googleAuthUrl.searchParams.set("prompt", "consent");
  googleAuthUrl.searchParams.set("state", stateToken);

  const res = NextResponse.redirect(googleAuthUrl);
  res.cookies.set(STATE_COOKIE, stateToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return res;
}
