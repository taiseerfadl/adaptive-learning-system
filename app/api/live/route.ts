import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import { getAvailableLiveSessions } from "@/lib/live/live-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const auth = await requireAuth();
    const sessions = await getAvailableLiveSessions(auth.user.id, auth.user.role as any);
    return NextResponse.json({ success: true, sessions });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}
