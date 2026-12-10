import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  handleQuestionBankError,
  parseQuestionIdParam,
  requireQuestionBankActor,
} from "@/lib/question-bank/http";
import { gradeEssayWithAI } from "@/services/essay-grading-service";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requireQuestionBankActor();
    const { id: rawId } = await context.params;
    const essayGradingId = parseQuestionIdParam(rawId);

    const result = await gradeEssayWithAI(actor.userId, essayGradingId);
    return NextResponse.json(
      { success: true, data: result },
      { status: 200 },
    );
  } catch (error) {
    return handleQuestionBankError(error);
  }
}
