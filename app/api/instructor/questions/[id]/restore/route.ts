import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  handleQuestionBankError,
  parseQuestionIdParam,
  requireQuestionBankActor,
} from "@/lib/question-bank/http";
import { restoreQuestion } from "@/services/question-bank-service";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requireQuestionBankActor();
    const { id: rawId } = await context.params;
    const questionId = parseQuestionIdParam(rawId);

    await restoreQuestion(actor, questionId);
    return NextResponse.json(
      { success: true, message: "تمت استعادة السؤال بنجاح" },
      { status: 200 },
    );
  } catch (error) {
    return handleQuestionBankError(error);
  }
}
