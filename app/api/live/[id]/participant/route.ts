import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import {
  updateParticipantRole,
  updateParticipantMedia,
  removeParticipant,
} from "@/lib/live/live-service";
import { LiveParticipantRole } from "@/generated/prisma/client";

export const runtime = "nodejs";

// Promote / demote or adjust media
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

    // If role update is requested
    if (body.role && body.studentId) {
      const updated = await updateParticipantRole(
        sessionId,
        auth.user.id,
        body.studentId,
        body.role as LiveParticipantRole
      );
      return NextResponse.json({ success: true, participant: updated });
    }

    // If media state update is requested
    if (body.isMuted !== undefined || body.isCameraOff !== undefined || body.isScreenSharing !== undefined) {
      const targetUserId = body.targetUserId ?? auth.user.id;
      const updated = await updateParticipantMedia(
        sessionId,
        auth.user.id,
        targetUserId,
        {
          isMuted: body.isMuted,
          isCameraOff: body.isCameraOff,
          isScreenSharing: body.isScreenSharing,
        }
      );
      return NextResponse.json({ success: true, participant: updated });
    }

    return NextResponse.json({ success: false, error: "لم يتم تحديد أي إجراء" }, { status: 400 });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

// Remove participant
export async function DELETE(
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

    const { searchParams } = new URL(req.url);
    const targetUserId = parseInt(searchParams.get("userId") || "", 10);

    if (isNaN(targetUserId)) {
      return NextResponse.json({ success: false, error: "معرف مستخدم غير صالح" }, { status: 400 });
    }

    await removeParticipant(sessionId, auth.user.id, targetUserId);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}
