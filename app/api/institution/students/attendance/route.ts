import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listStudentAttendances,
  recordStudentAttendance,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get("batchId") ? Number(searchParams.get("batchId")) : undefined;
    const studentId = searchParams.get("studentId") ? Number(searchParams.get("studentId")) : undefined;

    const attendances = await listStudentAttendances(institutionId, {
      batchId,
      studentId,
    });

    return NextResponse.json({ success: true, attendances });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load attendance" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.studentId || !body.date || !body.status) {
      return NextResponse.json(
        { success: false, message: "studentId, date, and status are required" },
        { status: 400 },
      );
    }

    const attendance = await recordStudentAttendance(institutionId, {
      studentId: Number(body.studentId),
      batchId: body.batchId ? Number(body.batchId) : undefined,
      enrollmentId: body.enrollmentId ? Number(body.enrollmentId) : undefined,
      date: new Date(body.date),
      status: body.status,
      notes: body.notes,
    });

    return NextResponse.json({ success: true, attendance }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to record attendance" },
      { status: 500 },
    );
  }
}
