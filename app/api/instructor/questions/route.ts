import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  handleQuestionBankError,
  parseJsonObjectBody,
  requireQuestionBankActor,
  stripForgedActorFields,
} from "@/lib/question-bank/http";
import {
  createQuestion,
  listQuestions,
} from "@/services/question-bank-service";
import type { CreateQuestionInput, QuestionListFilters } from "@/types/question-bank";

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
    const type = searchParams.get("type");
    const difficulty = searchParams.get("difficulty");
    const bloomLevel = searchParams.get("bloomLevel");
    const conceptId = parseOptionalInt(searchParams.get("conceptId"));
    const courseId = parseOptionalInt(searchParams.get("courseId"));
    const isActive = parseOptionalBool(searchParams.get("isActive"));
    const includeArchived = parseOptionalBool(
      searchParams.get("includeArchived"),
    );
    const search = searchParams.get("search");
    const page = parseOptionalInt(searchParams.get("page"));
    const pageSize = parseOptionalInt(searchParams.get("pageSize"));

    if (type) filters.type = type;
    if (difficulty) filters.difficulty = difficulty;
    if (bloomLevel) filters.bloomLevel = bloomLevel;
    if (conceptId !== undefined) filters.conceptId = conceptId;
    if (courseId !== undefined) filters.courseId = courseId;
    if (isActive !== undefined) filters.isActive = isActive;
    if (includeArchived !== undefined) filters.includeArchived = includeArchived;
    if (search) filters.search = search;
    if (page !== undefined) filters.page = page;
    if (pageSize !== undefined) filters.pageSize = pageSize;

    const result = await listQuestions(
      actor,
      filters as QuestionListFilters,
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

    const created = await createQuestion(
      actor,
      sanitizedBody as CreateQuestionInput,
    );

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    return handleQuestionBankError(error);
  }
}
