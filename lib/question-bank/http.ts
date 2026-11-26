import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAuth } from "@/lib/auth/authorization";
import {
  ForbiddenError,
  QuestionBankError,
  ValidationError,
} from "@/lib/question-bank/errors";
import type { Actor } from "@/types/question-bank";

export class UnauthenticatedError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}

export async function requireQuestionBankActor(): Promise<Actor> {
  try {
    const auth = await requireAuth();
    return {
      userId: auth.user.id,
      role: auth.user.role as Actor["role"],
    };
  } catch {
    throw new UnauthenticatedError();
  }
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ForbiddenError("ترويسة Origin غير صالحة");
  }

  let requestHost = request.headers.get("host");
  if (!requestHost) {
    try {
      requestHost = new URL(request.url).host;
    } catch {
      requestHost = null;
    }
  }

  if (!requestHost || originHost !== requestHost) {
    throw new ForbiddenError("طلب غير مصرح به من مصدر مختلف");
  }
}

export function parseQuestionIdParam(rawId: string): number {
  if (!/^\d+$/.test(rawId)) {
    throw new ValidationError("معرّف السؤال غير صالح");
  }
  const id = Number.parseInt(rawId, 10);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new ValidationError("معرّف السؤال غير صالح");
  }
  return id;
}

export async function parseJsonObjectBody(
  request: Request,
): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ValidationError("تنسيق JSON غير صالح");
  }

  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new ValidationError("جسم الطلب يجب أن يكون كائن JSON");
  }

  return body as Record<string, unknown>;
}

const FORGED_ACTOR_TOP_LEVEL_KEYS = new Set([
  "ownerUserId",
  "createdByUserId",
  "userId",
  "role",
]);

/**
 * Strips forged identity/ownership keys from the top level of the request body
 * so they are silently ignored while ownership is derived strictly from the server session.
 */
export function stripForgedActorFields(
  body: Record<string, unknown>,
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (!FORGED_ACTOR_TOP_LEVEL_KEYS.has(key)) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export function handleQuestionBankError(error: unknown): NextResponse {
  if (error instanceof UnauthenticatedError) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 401 },
    );
  }

  if (error instanceof QuestionBankError) {
    if (error.code === "VALIDATION_ERROR" && error.details instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
          errors: error.details.flatten().fieldErrors,
        },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { success: false, message: error.message },
      { status: error.statusCode },
    );
  }

  return NextResponse.json(
    { success: false, message: "Internal server error" },
    { status: 500 },
  );
}
