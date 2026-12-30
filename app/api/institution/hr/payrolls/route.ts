import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listPayrolls,
  createPayroll,
  updatePayrollStatus,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") ? Number(searchParams.get("month")) : undefined;
    const year = searchParams.get("year") ? Number(searchParams.get("year")) : undefined;

    const payrolls = await listPayrolls(institutionId, { month, year });
    return NextResponse.json({ success: true, payrolls });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load payroll records" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.employeeId || !body.month || !body.year || body.basicSalary === undefined) {
      return NextResponse.json(
        { success: false, message: "employeeId, month, year, and basicSalary are required" },
        { status: 400 },
      );
    }

    const payroll = await createPayroll(institutionId, {
      employeeId: Number(body.employeeId),
      month: Number(body.month),
      year: Number(body.year),
      basicSalary: Number(body.basicSalary),
      allowances: body.allowances ? Number(body.allowances) : 0,
      deductions: body.deductions ? Number(body.deductions) : 0,
      notes: body.notes,
    });

    return NextResponse.json({ success: true, payroll }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create payroll record" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.payrollId || !body.paymentStatus) {
      return NextResponse.json(
        { success: false, message: "payrollId and paymentStatus are required" },
        { status: 400 },
      );
    }

    const updated = await updatePayrollStatus(
      Number(body.payrollId),
      body.paymentStatus as "paid" | "pending",
    );

    return NextResponse.json({ success: true, payroll: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update payroll status" },
      { status: 500 },
    );
  }
}
