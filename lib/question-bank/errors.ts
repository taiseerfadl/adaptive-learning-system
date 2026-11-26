export type QuestionBankErrorCode =
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT";

const STATUS_BY_CODE: Record<QuestionBankErrorCode, number> = {
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 400,
  CONFLICT: 409,
};

export class QuestionBankError extends Error {
  readonly code: QuestionBankErrorCode;
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(
    code: QuestionBankErrorCode,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "QuestionBankError";
    this.code = code;
    this.statusCode = STATUS_BY_CODE[code];
    this.details = details;
  }
}

export class ForbiddenError extends QuestionBankError {
  constructor(message = "غير مصرح لك بتنفيذ هذا الإجراء") {
    super("FORBIDDEN", message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends QuestionBankError {
  constructor(message = "العنصر المطلوب غير موجود") {
    super("NOT_FOUND", message);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends QuestionBankError {
  constructor(message = "بيانات غير صالحة", details?: unknown) {
    super("VALIDATION_ERROR", message, details);
    this.name = "ValidationError";
  }
}
