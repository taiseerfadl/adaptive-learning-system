import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listEmployeeLeaves,
  createEmployeeLeave,
  updateLeaveStatus,
} from "@/services/institution-service";

export async function GET() {
  try {
    const institutionId = await getSessionInstitutionId();
    const leaves = await listEmployeeLeaves(institutionId);
    return NextResponse.json({ success: true, leaves });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load leaves" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.employeeId || !body.leaveType || !body.startDate || !body.endDate) {
      return NextResponse.json(
        { success: false, message: "employeeId, leaveType, startDate, and endDate are required" },
        { status: 400 },
      );
    }

    const leave = await createEmployeeLeave(institutionId, {
      employeeId: Number(body.employeeId),
      leaveType: body.leaveType,
      startDate: new Date(body.startDate),
      endDate: new Date(body.endDate),
      reason: body.reason,
    });

    return NextResponse.json({ success: true, leave }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create leave request" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.leaveId || !body.status) {
      return NextResponse.json(
        { success: false, message: "leaveId and status are required" },
        { status: 400 },
      );
    }

    const updated = await updateLeaveStatus(
      Number(body.leaveId),
      body.status as "approved" | "rejected",
    );

    return NextResponse.json({ success: true, leave: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update leave status" },
      { status: 500 },
    );
  }
}
