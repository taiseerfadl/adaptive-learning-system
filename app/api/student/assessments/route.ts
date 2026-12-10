import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import {
    handleQuestionBankError,
    UnauthenticatedError,
} from "@/lib/question-bank/http";
import { ForbiddenError } from "@/lib/question-bank/errors";
import { listStudentAssessments } from "@/services/student-assessment-service";

export const runtime = "nodejs";

export async function GET() {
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

        const result = await listStudentAssessments(auth.user.id);
        return NextResponse.json(
            { success: true, data: result },
            { status: 200 },
        );
    } catch (error) {
        return handleQuestionBankError(error);
    }
}
