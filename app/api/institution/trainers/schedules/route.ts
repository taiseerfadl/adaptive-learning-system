import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  getTrainerSchedules,
  createTrainerSchedule,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const trainerId = searchParams.get("trainerId") ? Number(searchParams.get("trainerId")) : undefined;

    const schedules = await getTrainerSchedules(institutionId, trainerId);
    return NextResponse.json({ success: true, schedules });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load schedules" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.trainerId || !body.dayOfWeek || !body.startTime || !body.endTime) {
      return NextResponse.json(
        { success: false, message: "trainerId, dayOfWeek, startTime, and endTime are required" },
        { status: 400 },
      );
    }

    const schedule = await createTrainerSchedule(institutionId, {
      trainerId: Number(body.trainerId),
      courseId: body.courseId ? Number(body.courseId) : undefined,
      batchId: body.batchId ? Number(body.batchId) : undefined,
      dayOfWeek: body.dayOfWeek,
      startTime: body.startTime,
      endTime: body.endTime,
      location: body.location,
      notes: body.notes,
    });

    return NextResponse.json({ success: true, schedule }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create schedule" },
      { status: 500 },
    );
  }
}
