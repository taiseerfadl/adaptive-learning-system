import { NextRequest, NextResponse } from "next/server";
import { getSessionInstitutionId } from "@/lib/institution-auth";
import {
  listCrmInquiries,
  replyToCrmInquiry,
  submitPublicInquiry,
} from "@/services/institution-service";

export async function GET(request: NextRequest) {
  try {
    const institutionId = await getSessionInstitutionId();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;

    const inquiries = await listCrmInquiries(institutionId, status);
    return NextResponse.json({ success: true, inquiries });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to load inquiries" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // If it's a reply from institution
    if (body.inquiryId && body.response) {
      const institutionId = await getSessionInstitutionId();
      const inquiry = await replyToCrmInquiry(
        institutionId,
        Number(body.inquiryId),
        {
          response: body.response,
          status: body.status,
        },
      );
      return NextResponse.json({ success: true, inquiry });
    }

    // Otherwise it's a new inquiry from a student / visitor
    if (!body.institutionId || !body.name || !body.subject || !body.message) {
      return NextResponse.json(
        { success: false, message: "institutionId, name, subject, and message are required" },
        { status: 400 },
      );
    }

    const newInquiry = await submitPublicInquiry({
      institutionId: Number(body.institutionId),
      name: body.name,
      email: body.email,
      phone: body.phone,
      subject: body.subject,
      message: body.message,
      studentId: body.studentId ? Number(body.studentId) : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        message: "تم إرسال استفسارك إلى المؤسسة بنجاح",
        inquiry: newInquiry,
      },
      { status: 201 },
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to process inquiry" },
      { status: 500 },
    );
  }
}
