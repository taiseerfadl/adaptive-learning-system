import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import { endLiveSession } from "@/lib/live/live-service";

export const runtime = "nodejs";

export async function POST(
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

    const session = await endLiveSession(sessionId, auth.user.id);
    return NextResponse.json({ success: true, session });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}
