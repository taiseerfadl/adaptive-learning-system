import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listTransactions,
  createTransaction,
  getFinancialSummary,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || undefined;
    const category = searchParams.get("category") || undefined;
    const summary = searchParams.get("summary") === "true";

    if (summary) {
      const stats = await getFinancialSummary(institutionId);
      return NextResponse.json({ success: true, summary: stats });
    }

    const transactions = await listTransactions(institutionId, { type, category });
    return NextResponse.json({ success: true, transactions });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load transactions" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.type || !body.category || body.amount === undefined) {
      return NextResponse.json(
        { success: false, message: "type, category, and amount are required" },
        { status: 400 },
      );
    }

    const transaction = await createTransaction(institutionId, {
      type: body.type,
      category: body.category,
      amount: Number(body.amount),
      paymentMethod: body.paymentMethod || "cash",
      reference: body.reference,
      description: body.description,
      transactionDate: body.transactionDate ? new Date(body.transactionDate) : new Date(),
    });

    return NextResponse.json({ success: true, transaction }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create transaction" },
      { status: 500 },
    );
  }
}
