import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  getTrainerEvaluations,
  createTrainerEvaluation,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const trainerId = searchParams.get("trainerId") ? Number(searchParams.get("trainerId")) : undefined;

    const evaluations = await getTrainerEvaluations(institutionId, trainerId);
    return NextResponse.json({ success: true, evaluations });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load evaluations" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.trainerId || !body.period || body.rating === undefined) {
      return NextResponse.json(
        { success: false, message: "trainerId, period, and rating are required" },
        { status: 400 },
      );
    }

    const evaluation = await createTrainerEvaluation(institutionId, {
      trainerId: Number(body.trainerId),
      period: body.period,
      rating: Number(body.rating),
      feedback: body.feedback,
      evaluatedBy: body.evaluatedBy,
    });

    return NextResponse.json({ success: true, evaluation }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create evaluation" },
      { status: 500 },
    );
  }
}
