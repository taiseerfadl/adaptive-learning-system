import { NextResponse, after } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import {
    assertSameOrigin,
    handleQuestionBankError,
    UnauthenticatedError,
} from "@/lib/question-bank/http";
import { ForbiddenError, ValidationError } from "@/lib/question-bank/errors";
import { submitAttempt } from "@/services/student-assessment-service";
import { gradeAttemptPendingEssaysWithAI } from "@/services/essay-grading-service";

export const runtime = "nodejs";

export async function POST(
    request: Request,
    context: { params: Promise<{ attemptId: string }> },
) {
    try {
        assertSameOrigin(request);

        let auth: Awaited<ReturnType<typeof requireAuth>>;
        try {
            auth = await requireAuth();
        } catch {
            throw new UnauthenticatedError();
        }
        if (String(auth.user.role).toUpperCase() !== "STUDENT") {
            throw new ForbiddenError("هذا الإجراء مخصص للطلاب فقط");
        }

        const { attemptId } = await context.params;
        if (!/^\d+$/.test(attemptId)) {
            throw new ValidationError("معرّف المحاولة غير صالح");
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            throw new ValidationError("بيانات الطلب غير صالحة");
        }

        if (
            !body ||
            typeof body !== "object" ||
            !Array.isArray((body as { answers?: unknown }).answers)
        ) {
            throw new ValidationError("يجب إرسال مصفوفة الإجابات");
        }

        const result = await submitAttempt({
            studentUserId: auth.user.id,
            attemptId: Number.parseInt(attemptId, 10),
            answers: (body as { answers: unknown[] }).answers as Parameters<
                typeof submitAttempt
            >[0]["answers"],
        });

        if (result.hasPendingEssay) {
            after(async () => {
                try {
                    await gradeAttemptPendingEssaysWithAI(result.attemptId);
                } catch (error) {
                    console.error("Background AI essay grading failed:", error);
                }
            });
        }

        const { conceptOutcomes: _conceptOutcomes, ...publicResult } = result;
        void _conceptOutcomes;

        return NextResponse.json(
            { success: true, data: publicResult },
            { status: 200 },
        );
    } catch (error) {
        return handleQuestionBankError(error);
    }
}
