import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  handleQuestionBankError,
  parseJsonObjectBody,
  parseQuestionIdParam,
  requireQuestionBankActor,
  stripForgedActorFields,
} from "@/lib/question-bank/http";
import type { UpdateAssessmentInput } from "@/lib/validators/assessment-schema";
import {
  getAssessmentForAuthor,
  softDeleteAssessment,
  updateAssessment,
} from "@/services/assessment-service";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const actor = await requireQuestionBankActor();
    const { id: rawId } = await context.params;
    const assessmentId = parseQuestionIdParam(rawId);

    const assessment = await getAssessmentForAuthor(actor, assessmentId);
    return NextResponse.json(
      { success: true, data: assessment },
      { status: 200 },
    );
  } catch (error) {
    return handleQuestionBankError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requireQuestionBankActor();
    const { id: rawId } = await context.params;
    const assessmentId = parseQuestionIdParam(rawId);

    const rawBody = await parseJsonObjectBody(request);
    const sanitizedBody = stripForgedActorFields(rawBody);

    const updated = await updateAssessment(
      actor,
      assessmentId,
      sanitizedBody as UpdateAssessmentInput,
    );
    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch (error) {
    return handleQuestionBankError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requireQuestionBankActor();
    const { id: rawId } = await context.params;
    const assessmentId = parseQuestionIdParam(rawId);

    const result = await softDeleteAssessment(actor, assessmentId);
    return NextResponse.json(
      { success: true, data: result, message: "تم حذف الاختبار بنجاح" },
      { status: 200 },
    );
  } catch (error) {
    return handleQuestionBankError(error);
  }
}
