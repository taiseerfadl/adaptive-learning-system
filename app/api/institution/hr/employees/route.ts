import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listEmployees,
  createEmployee,
  updateEmployee,
} from "@/services/institution-service";

export async function GET() {
  try {
    const institutionId = await getSessionInstitutionId();
    const employees = await listEmployees(institutionId);
    return NextResponse.json({ success: true, employees });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load employees" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const body = await request.json();

    if (!body.fullName || !body.jobTitle) {
      return NextResponse.json(
        { success: false, message: "fullName and jobTitle are required" },
        { status: 400 },
      );
    }

    const employee = await createEmployee(institutionId, {
      fullName: body.fullName,
      email: body.email,
      phoneNumber: body.phoneNumber,
      nationalId: body.nationalId,
      jobTitle: body.jobTitle,
      department: body.department,
      employmentType: body.employmentType,
      basicSalary: body.basicSalary ? Number(body.basicSalary) : 0,
      hireDate: body.hireDate ? new Date(body.hireDate) : new Date(),
    });

    return NextResponse.json({ success: true, employee }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to create employee" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json(
        { success: false, message: "Employee id is required" },
        { status: 400 },
      );
    }

    const updated = await updateEmployee(Number(body.id), {
      fullName: body.fullName,
      email: body.email,
      phoneNumber: body.phoneNumber,
      jobTitle: body.jobTitle,
      department: body.department,
      basicSalary: body.basicSalary ? Number(body.basicSalary) : undefined,
      status: body.status,
    });

    return NextResponse.json({ success: true, employee: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to update employee" },
      { status: 500 },
    );
  }
}
