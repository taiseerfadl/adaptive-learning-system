import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { authenticateInstructorSession } from "@/lib/auth/instructor-guard";
import {
  isGoogleOAuthConfigured,
  YT_COOKIE_NAME,
} from "@/lib/video/video-hosting";

export const runtime = "nodejs";
const STATE_COOKIE = "yt_oauth_state";

export async function GET(request: Request) {
  const auth = await authenticateInstructorSession();
  if ("error" in auth && auth.error) return auth.error;

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const cookieStore = await cookies();
  const savedState = cookieStore.get(STATE_COOKIE)?.value;
  const secret = process.env.JWT_SECRET?.trim();

  let returnTo = "/instructor/my-courses/create";
  if (secret && savedState && state && savedState === state) {
    try {
      const decoded = jwt.verify(state, secret) as {
        userId: number;
        returnTo?: string;
      };
      if (decoded.userId !== auth.user.id) {
        return NextResponse.redirect(new URL(`${returnTo}?ytStatus=error`, url.origin));
      }
      if (decoded.returnTo?.startsWith("/instructor")) {
        returnTo = decoded.returnTo;
      }
    } catch {
      return NextResponse.redirect(new URL(`${returnTo}?ytStatus=error`, url.origin));
    }
  } else {
    return NextResponse.redirect(new URL(`${returnTo}?ytStatus=error`, url.origin));
  }

  if (oauthError || !code || !isGoogleOAuthConfigured() || !secret) {
    return NextResponse.redirect(new URL(`${returnTo}?ytStatus=error`, url.origin));
  }

  try {
    const redirectUri =
      process.env.GOOGLE_REDIRECT_URI?.trim() ||
      `${url.origin}/api/instructor/youtube/callback`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      return NextResponse.redirect(new URL(`${returnTo}?ytStatus=error`, url.origin));
    }

    const channelRes = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
      { headers: { Authorization: `Bearer ${tokenJson.access_token}` } },
    );
    const channelJson = await channelRes.json();
    const firstChannel = Array.isArray(channelJson.items)
      ? channelJson.items[0]
      : null;

    if (!firstChannel) {
      return NextResponse.redirect(
        new URL(`${returnTo}?ytStatus=no_channel`, url.origin),
      );
    }

    const connToken = jwt.sign(
      {
        userId: auth.user.id,
        channelId: String(firstChannel.id),
        channelTitle: String(firstChannel.snippet?.title ?? "YouTube Channel"),
      },
      secret,
      { expiresIn: "30d" },
    );

    const res = NextResponse.redirect(
      new URL(`${returnTo}?ytStatus=connected`, url.origin),
    );
    res.cookies.set(YT_COOKIE_NAME, connToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
    });
    res.cookies.set(STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      expires: new Date(0),
      path: "/",
    });
    return res;
  } catch (err) {
    console.error("YOUTUBE_CALLBACK_ERROR:", err);
    return NextResponse.redirect(new URL(`${returnTo}?ytStatus=error`, url.origin));
  }
}
