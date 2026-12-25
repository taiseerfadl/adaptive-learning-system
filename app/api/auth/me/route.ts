import { NextResponse } from "next/server";
import { getAuthenticatedSessionUser } from "@/lib/auth/instructor-guard";

export const runtime = "nodejs";

export async function GET() {
  try {
    const result = await getAuthenticatedSessionUser();
    if ("error" in result && result.error) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 401 },
      );
    }

    return NextResponse.json({ authenticated: true, user: result.user });
  } catch {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 401 },
    );
  }
}
