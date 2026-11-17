import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import {
  getLiveSessionQuestions,
  submitQuestion,
  updateQuestionStatus,
} from "@/lib/live/live-service";
import { submitQuestionSchema, updateQuestionStatusSchema } from "@/lib/validators/live-schema";
import { QuestionStatus } from "@/generated/prisma/client";

export const runtime = "nodejs";

// Get questions
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    const resolvedParams = await params;
    const sessionId = parseInt(resolvedParams.id, 10);

    if (isNaN(sessionId)) {
      return NextResponse.json({ success: false, error: "معرف بث غير صالح" }, { status: 400 });
    }

    const data = await getLiveSessionQuestions(sessionId, auth.user.id);
    return NextResponse.json({ success: true, ...data });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

// Student submits question
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    const resolvedParams = await params;
    const sessionId = parseInt(resolvedParams.id, 10);

    if (isNaN(sessionId)) {
      return NextResponse.json({ success: false, error: "معرف بث غير صالح" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = submitQuestionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const question = await submitQuestion(sessionId, auth.user.id, parsed.data.question);
    return NextResponse.json({ success: true, question });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

// Instructor updates question status (spotlights or marks answered)
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    const resolvedParams = await params;
    const sessionId = parseInt(resolvedParams.id, 10);

    if (isNaN(sessionId)) {
      return NextResponse.json({ success: false, error: "معرف بث غير صالح" }, { status: 400 });
    }

    const body = await req.json();
    const parsed = updateQuestionStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const updated = await updateQuestionStatus(
      sessionId,
      auth.user.id,
      parsed.data.questionId,
      parsed.data.status as QuestionStatus
    );

    return NextResponse.json({ success: true, question: updated });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}
