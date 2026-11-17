import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import { getLiveSessionDetails } from "@/lib/live/live-service";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    const resolvedParams = await params;
    const sessionId = parseInt(resolvedParams.id, 10);

    if (isNaN(sessionId)) {
      return NextResponse.json({ success: false, error: "معرف بث غير صالح" }, { status: 400 });
    }

    const session = await getLiveSessionDetails(sessionId, auth.user.id);
    if (!session) {
      return NextResponse.json({ success: false, error: "البث المباشر غير موجود" }, { status: 404 });
    }

    return NextResponse.json({ success: true, session });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}
