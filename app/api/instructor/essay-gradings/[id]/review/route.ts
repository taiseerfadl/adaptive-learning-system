import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  handleQuestionBankError,
  parseJsonObjectBody,
  parseQuestionIdParam,
  requireQuestionBankActor,
} from "@/lib/question-bank/http";
import { reviewEssayGrading } from "@/services/essay-grading-service";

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

    const body = await parseJsonObjectBody(request);
    const result = await reviewEssayGrading(actor.userId, essayGradingId, {
      score: body.score as number,
      feedback: (body.feedback as string | null | undefined) ?? null,
    });

    return NextResponse.json(
      { success: true, data: result },
      { status: 200 },
    );
  } catch (error) {
    return handleQuestionBankError(error);
  }
}
