import { z } from "zod";

export const createAssessmentSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  levelId: z.coerce.number().int().positive().optional().nullable(),
  lessonId: z.coerce.number().int().positive().optional().nullable(),
  type: z
    .enum(["PLACEMENT", "LESSON_QUIZ", "LEVEL_FINAL", "PRACTICE", "REMEDIAL"])
    .default("LESSON_QUIZ"),
  title: z.string().min(2).max(200),
  description: z.string().max(3000).optional().nullable(),
  passingScore: z.coerce.number().min(0).max(1).default(0.7),
  timeLimitMinutes: z.coerce.number().int().min(1).max(300).default(30),
  maxAttempts: z.coerce.number().int().min(1).max(20).default(3),
});

export const createQuestionSchema = z.object({
  assessmentId: z.coerce.number().int().positive(),
  conceptId: z.coerce.number().int().positive().optional().nullable(),
  questionType: z.enum(["MCQ", "TRUE_FALSE", "SHORT_ANSWER"]).default("MCQ"),
  questionText: z.string().min(2),
  codeSnippet: z.string().optional().nullable(),
  expectedAnswer: z.string().optional().nullable(),
  explanation: z.string().optional().nullable(),
  points: z.coerce.number().min(0.5).max(100).default(1),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  orderIndex: z.coerce.number().int().min(1).optional(),
  options: z
    .array(
      z.object({
        optionText: z.string().min(1),
        isCorrect: z.boolean(),
      }),
    )
    .optional(),
});

export const submitAssessmentSchema = z.object({
  assessmentId: z.coerce.number().int().positive(),
  timeSpentSeconds: z.coerce.number().int().min(0).optional(),
  answers: z.array(
    z.object({
      questionId: z.coerce.number().int().positive(),
      selectedOptionId: z.coerce.number().int().positive().optional().nullable(),
      textAnswer: z.string().optional().nullable(),
      responseTimeSeconds: z.coerce.number().int().min(0).optional(),
    }),
  ),
});

export const remedialCheckSchema = z.object({
  eventId: z.coerce.number().int().positive(),
  answers: z.array(
    z.object({
      questionIndex: z.coerce.number().int().min(0),
      selectedAnswer: z.string().min(1),
    }),
  ),
});
