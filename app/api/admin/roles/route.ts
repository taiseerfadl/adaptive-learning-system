import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { success: false, message: "هذه الخدمة قيد التطوير" },
    { status: 501 },
  );
}
