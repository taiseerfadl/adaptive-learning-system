import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import { generateLiveKitToken } from "@/lib/live/live-service";
import { LiveParticipantRole } from "@/generated/prisma/client";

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

    const body = await req.json().catch(() => ({}));
    const requestedRole = body.role as LiveParticipantRole | undefined;

    const tokenData = await generateLiveKitToken(sessionId, auth.user.id, requestedRole);
    return NextResponse.json({ success: true, ...tokenData });
  } catch (err: any) {
    let status = 400;
    if (err.message.startsWith("ACCESS_DENIED") || err.message.startsWith("FORBIDDEN")) {
      status = 403;
    } else if (err.message === "AUTHENTICATION_REQUIRED") {
      status = 401;
    }
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}
