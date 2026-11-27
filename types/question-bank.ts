import type { z } from "zod";
import {
  actorRoleSchema,
  actorSchema,
  bloomLevelSchema,
  createQuestionInputSchema,
  essayAnswerKeySchema,
  essayDisplayDataSchema,
  essayGradingConfigSchema,
  essayRubricCriterionSchema,
  fillBlankAnswerItemSchema,
  fillBlankAnswerKeySchema,
  fillBlankDisplayDataSchema,
  fillBlankGradingConfigSchema,
  matchingAnswerKeySchema,
  matchingDisplayDataSchema,
  multipleChoiceAnswerKeySchema,
  multipleChoiceDisplayDataSchema,
  orderingAnswerKeySchema,
  orderingDisplayDataSchema,
  questionAnswerKeySchema,
  questionDifficultySchema,
  questionDisplayDataSchema,
  questionGradingConfigSchema,
  questionListFiltersSchema,
  questionOptionSchema,
  questionTypeSchema,
  trueFalseAnswerKeySchema,
  trueFalseDisplayDataSchema,
  typedQuestionContentSchema,
  updateQuestionInputSchema,
} from "@/lib/validators/question-bank-schema";

// ============================================================================
// Inferred Core Enums & Actor
// ============================================================================

export type QuestionBankType = z.infer<typeof questionTypeSchema>;
export type QuestionDifficulty = z.infer<typeof questionDifficultySchema>;
export type BloomLevel = z.infer<typeof bloomLevelSchema>;
export type ActorRole = z.infer<typeof actorRoleSchema>;
export type Actor = z.infer<typeof actorSchema>;
export type QuestionOptionItem = z.infer<typeof questionOptionSchema>;

// ============================================================================
// Per-Type Display Data, Answer Key & Grading Config (from Zod schemas)
// ============================================================================

export type MultipleChoiceDisplayData = z.infer<
  typeof multipleChoiceDisplayDataSchema
>;
export type MultipleChoiceAnswerKey = z.infer<
  typeof multipleChoiceAnswerKeySchema
>;

export type TrueFalseDisplayData = z.infer<typeof trueFalseDisplayDataSchema>;
export type TrueFalseAnswerKey = z.infer<typeof trueFalseAnswerKeySchema>;

export type FillBlankDisplayData = z.infer<typeof fillBlankDisplayDataSchema>;
export type FillBlankAnswerItem = z.infer<typeof fillBlankAnswerItemSchema>;
export type FillBlankAnswerKey = z.infer<typeof fillBlankAnswerKeySchema>;
export type FillBlankGradingConfig = z.infer<
  typeof fillBlankGradingConfigSchema
>;

export type MatchingDisplayData = z.infer<typeof matchingDisplayDataSchema>;
export type MatchingAnswerKey = z.infer<typeof matchingAnswerKeySchema>;

export type OrderingDisplayData = z.infer<typeof orderingDisplayDataSchema>;
export type OrderingAnswerKey = z.infer<typeof orderingAnswerKeySchema>;

export type EssayDisplayData = z.infer<typeof essayDisplayDataSchema>;
export type EssayAnswerKey = z.infer<typeof essayAnswerKeySchema>;
export type EssayRubricCriterion = z.infer<typeof essayRubricCriterionSchema>;
export type EssayGradingConfig = z.infer<typeof essayGradingConfigSchema>;

export type QuestionDisplayData = z.infer<typeof questionDisplayDataSchema>;
export type QuestionAnswerKey = z.infer<typeof questionAnswerKeySchema>;
export type QuestionGradingConfig = z.infer<typeof questionGradingConfigSchema>;
export type TypedQuestionContent = z.infer<typeof typedQuestionContentSchema>;

// ============================================================================
// Create, Update & Filter Inputs
// ============================================================================

export type CreateQuestionInput = z.input<typeof createQuestionInputSchema>;
export type ParsedCreateQuestionInput = z.infer<
  typeof createQuestionInputSchema
>;

export type UpdateQuestionInput = z.input<typeof updateQuestionInputSchema>;
export type ParsedUpdateQuestionInput = z.infer<
  typeof updateQuestionInputSchema
>;

export type QuestionListFilters = z.input<typeof questionListFiltersSchema>;
export type ParsedQuestionListFilters = z.infer<
  typeof questionListFiltersSchema
>;

// ============================================================================
// Question Views (Summary, Author View, Student-Safe View)
// ============================================================================

export interface QuestionConceptLink {
  conceptId: number;
  isPrimary: boolean;
}

export interface QuestionSummary {
  id: number;
  type: QuestionBankType;
  difficulty: QuestionDifficulty;
  bloomLevel: BloomLevel | null;
  defaultPoints: number;
  currentVersionId: number | null;
  versionNumber: number | null;
  prompt: string;
  isActive: boolean;
  deletedAt: string | null;
  concepts: QuestionConceptLink[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface AuthorQuestionView {
  id: number;
  ownerUserId: number;
  createdByUserId: number;
  type: QuestionBankType;
  difficulty: QuestionDifficulty;
  bloomLevel: BloomLevel | null;
  defaultPoints: number;
  isActive: boolean;
  versionId: number;
  versionNumber: number;
  prompt: string;
  displayData: QuestionDisplayData;
  explanation: string | null;
  answerKey: QuestionAnswerKey;
  gradingConfig: QuestionGradingConfig | null;
  concepts: QuestionConceptLink[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface StudentSafeQuestion {
  type: QuestionBankType;
  prompt: string;
  displayData: QuestionDisplayData;
}
