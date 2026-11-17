import { NextRequest, NextResponse } from "next/server";
import { listBatches, createBatch } from "@/services/course-service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const courseId = parseInt(id, 10);
    const batches = await listBatches(courseId);
    return NextResponse.json({ success: true, batches });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load batches" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const courseId = parseInt(id, 10);
    const body = await request.json();

    if (!body.name) {
      return NextResponse.json(
        { success: false, message: "Batch name is required" },
        { status: 400 },
      );
    }

    const batch = await createBatch({
      courseId,
      ...body,
      startDate: body.startDate ? new Date(body.startDate) : undefined,
      endDate: body.endDate ? new Date(body.endDate) : undefined,
    });

    return NextResponse.json({ success: true, batch }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create batch" },
      { status: 500 },
    );
  }
}
