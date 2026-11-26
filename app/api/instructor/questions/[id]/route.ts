import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  handleQuestionBankError,
  parseJsonObjectBody,
  parseQuestionIdParam,
  requireQuestionBankActor,
  stripForgedActorFields,
} from "@/lib/question-bank/http";
import {
  getQuestionForAuthor,
  softDeleteQuestion,
  updateQuestion,
} from "@/services/question-bank-service";
import type { UpdateQuestionInput } from "@/types/question-bank";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const actor = await requireQuestionBankActor();
    const { id: rawId } = await context.params;
    const questionId = parseQuestionIdParam(rawId);

    const question = await getQuestionForAuthor(actor, questionId);
    return NextResponse.json(
      { success: true, data: question },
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
    const questionId = parseQuestionIdParam(rawId);

    const rawBody = await parseJsonObjectBody(request);
    const sanitizedBody = stripForgedActorFields(rawBody);

    const updated = await updateQuestion(
      actor,
      questionId,
      sanitizedBody as UpdateQuestionInput,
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
    const questionId = parseQuestionIdParam(rawId);

    await softDeleteQuestion(actor, questionId);
    return NextResponse.json(
      { success: true, message: "تم حذف السؤال بنجاح" },
      { status: 200 },
    );
  } catch (error) {
    return handleQuestionBankError(error);
  }
}
