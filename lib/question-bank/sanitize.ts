import type {
  QuestionBankType,
  QuestionDisplayData,
  StudentSafeQuestion,
} from "@/types/question-bank";

export interface QuestionVersionSource {
  type: QuestionBankType;
  prompt: string;
  displayData: QuestionDisplayData;
}

/**
 * Pure whitelist mapper that constructs a brand-new student-safe question
 * object containing only `type`, `prompt`, and `displayData`.
 * Never mutates or clones-and-deletes from the input object.
 */
export function toStudentSafeQuestion(
  version: QuestionVersionSource,
): StudentSafeQuestion {
  return {
    type: version.type,
    prompt: version.prompt,
    displayData: version.displayData,
  };
}
