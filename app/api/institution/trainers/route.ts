import { NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import { listInstitutionTrainers } from "@/services/institution-service";

export async function GET() {
  try {
    const institutionId = await getSessionInstitutionId();
    const trainers = await listInstitutionTrainers(institutionId);
    return NextResponse.json({ success: true, trainers });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load trainers" },
      { status: 500 },
    );
  }
}
