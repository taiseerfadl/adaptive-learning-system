import { NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import { getInstitutionDashboardStats } from "@/services/institution-service";

export async function GET() {
  try {
    const institutionId = await getSessionInstitutionId();
    const stats = await getInstitutionDashboardStats(institutionId);
    return NextResponse.json({ success: true, stats });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load stats" },
      { status: 500 },
    );
  }
}
