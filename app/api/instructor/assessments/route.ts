import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  handleQuestionBankError,
  parseJsonObjectBody,
  requireQuestionBankActor,
  stripForgedActorFields,
} from "@/lib/question-bank/http";
import type {
  AssessmentListFilters,
  CreateAssessmentInput,
} from "@/lib/validators/assessment-schema";
import {
  createAssessment,
  listAssessments,
} from "@/services/assessment-service";

export const runtime = "nodejs";

function parseOptionalInt(value: string | null): number | undefined {
  if (value === null || value === "") return undefined;
  const num = Number(value);
  return Number.isInteger(num) ? num : Number.NaN;
}

function parseOptionalBool(value: string | null): boolean | undefined {
  if (value === null || value === "") return undefined;
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

export async function GET(request: Request) {
  try {
    const actor = await requireQuestionBankActor();
    const { searchParams } = new URL(request.url);

    const filters: Record<string, unknown> = {};
    const courseId = parseOptionalInt(searchParams.get("courseId"));
    const type = searchParams.get("type");
    const isPublished = parseOptionalBool(searchParams.get("isPublished"));
    const includeDeleted = parseOptionalBool(
      searchParams.get("includeDeleted"),
    );
    const page = parseOptionalInt(searchParams.get("page"));
    const pageSize = parseOptionalInt(searchParams.get("pageSize"));

    if (courseId !== undefined) filters.courseId = courseId;
    if (type) filters.type = type;
    if (isPublished !== undefined) filters.isPublished = isPublished;
    if (includeDeleted !== undefined) filters.includeDeleted = includeDeleted;
    if (page !== undefined) filters.page = page;
    if (pageSize !== undefined) filters.pageSize = pageSize;

    const result = await listAssessments(
      actor,
      filters as AssessmentListFilters,
    );

    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (error) {
    return handleQuestionBankError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireQuestionBankActor();
    const rawBody = await parseJsonObjectBody(request);
    const sanitizedBody = stripForgedActorFields(rawBody);

    const created = await createAssessment(
      actor,
      sanitizedBody as CreateAssessmentInput,
    );

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    return handleQuestionBankError(error);
  }
}
