import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  getInstitutionProfile,
  updateInstitutionProfile,
} from "@/services/institution-service";

export async function GET() {
  try {
    const institutionId = await getSessionInstitutionId();
    const profile = await getInstitutionProfile(institutionId);
    return NextResponse.json({ success: true, profile });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load profile" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();
    const updated = await updateInstitutionProfile(institutionId, body);
    return NextResponse.json({ success: true, profile: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update profile" },
      { status: 500 },
    );
  }
}
