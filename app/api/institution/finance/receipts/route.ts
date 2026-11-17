import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import { recordPaymentReceipt } from "@/services/institution-service";

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.invoiceId || body.amount === undefined) {
      return NextResponse.json(
        { success: false, message: "invoiceId and amount are required" },
        { status: 400 },
      );
    }

    const receipt = await recordPaymentReceipt(institutionId, {
      invoiceId: Number(body.invoiceId),
      amount: Number(body.amount),
      paymentMethod: body.paymentMethod || "cash",
      notes: body.notes,
    });

    return NextResponse.json({ success: true, receipt }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to record receipt" },
      { status: 500 },
    );
  }
}
