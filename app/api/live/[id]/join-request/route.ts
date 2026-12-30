import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import {
  requestJoinPrivateSession,
  getSessionJoinRequests,
  reviewJoinRequest,
} from "@/lib/live/live-service";
import { reviewJoinRequestSchema } from "@/lib/validators/live-schema";
import { JoinRequestStatus } from "@/generated/prisma/client";

export const runtime = "nodejs";

// Student requests to join private stream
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

    const result = await requestJoinPrivateSession(sessionId, auth.user.id);
    return NextResponse.json({ success: true, result });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

// Instructor gets list of join requests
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

    const requests = await getSessionJoinRequests(sessionId, auth.user.id);
    return NextResponse.json({ success: true, requests });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

// Instructor reviews join request
export async function PUT(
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

    const body = await req.json();
    const parsed = reviewJoinRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const updated = await reviewJoinRequest(
      sessionId,
      auth.user.id,
      parsed.data.requestId,
      parsed.data.status as JoinRequestStatus
    );

    return NextResponse.json({ success: true, request: updated });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}
