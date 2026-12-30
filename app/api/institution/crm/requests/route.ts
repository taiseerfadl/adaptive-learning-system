import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listRegistrationRequests,
  updateRegistrationRequestStatus,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;

    const requests = await listRegistrationRequests(institutionId, status);
    return NextResponse.json({ success: true, requests });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load requests" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.requestId || !body.status) {
      return NextResponse.json(
        { success: false, message: "requestId and status are required" },
        { status: 400 },
      );
    }

    const updated = await updateRegistrationRequestStatus(
      institutionId,
      Number(body.requestId),
      {
        status: body.status,
        notes: body.notes,
        rejectionReason: body.rejectionReason,
        batchId: body.batchId ? Number(body.batchId) : undefined,
      },
    );

    return NextResponse.json({
      success: true,
      message:
        body.status === "approved"
          ? "تم قبول طلب التسجيل وتثبيت الطالب في الدورة بنجاح"
          : "تم تحديث حالة الطلب بنجاح",
      request: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update request status" },
      { status: 500 },
    );
  }
}
