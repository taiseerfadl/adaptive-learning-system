import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listInvoices,
  createInvoice,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;

    const invoices = await listInvoices(institutionId, status);
    return NextResponse.json({ success: true, invoices });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load invoices" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.title || body.amount === undefined) {
      return NextResponse.json(
        { success: false, message: "title and amount are required" },
        { status: 400 },
      );
    }

    const invoice = await createInvoice(institutionId, {
      title: body.title,
      amount: Number(body.amount),
      studentId: body.studentId ? Number(body.studentId) : undefined,
      enrollmentId: body.enrollmentId ? Number(body.enrollmentId) : undefined,
      tax: body.tax ? Number(body.tax) : 0,
      discount: body.discount ? Number(body.discount) : 0,
      dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
      notes: body.notes,
    });

    return NextResponse.json({ success: true, invoice }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create invoice" },
      { status: 500 },
    );
  }
}
