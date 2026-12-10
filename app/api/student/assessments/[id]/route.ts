import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import {
    handleQuestionBankError,
    UnauthenticatedError,
} from "@/lib/question-bank/http";
import { ForbiddenError, ValidationError } from "@/lib/question-bank/errors";
import { getStudentAssessment } from "@/services/student-assessment-service";

export const runtime = "nodejs";

export async function GET(
    _request: Request,
    context: { params: Promise<{ id: string }> },
) {
    try {
        let auth: Awaited<ReturnType<typeof requireAuth>>;
        try {
            auth = await requireAuth();
        } catch {
            throw new UnauthenticatedError();
        }
        if (String(auth.user.role).toUpperCase() !== "STUDENT") {
            throw new ForbiddenError("هذا الإجراء مخصص للطلاب فقط");
        }

        const { id } = await context.params;
        if (!/^\d+$/.test(id)) {
            throw new ValidationError("معرّف الاختبار غير صالح");
        }

        const result = await getStudentAssessment(
            auth.user.id,
            Number.parseInt(id, 10),
        );
        return NextResponse.json(
            { success: true, data: result },
            { status: 200 },
        );
    } catch (error) {
        return handleQuestionBankError(error);
    }
}
