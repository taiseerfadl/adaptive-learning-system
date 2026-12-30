import { z } from "zod";

export const liveSessionTypeSchema = z.enum(["PUBLIC", "PRIVATE"]);
export const liveSessionStatusSchema = z.enum(["SCHEDULED", "LIVE", "ENDED"]);
export const liveParticipantRoleSchema = z.enum(["HOST", "SPEAKER", "VIEWER"]);
export const joinRequestStatusSchema = z.enum(["PENDING", "ACCEPTED", "REJECTED"]);
export const questionStatusSchema = z.enum(["NEW", "FEATURED", "ANSWERED"]);

export const createLiveSessionSchema = z.object({
  title: z.string().min(3, "عنوان البث يجب أن يتكون من 3 أحرف على الأقل").max(200),
  description: z.string().max(2000).optional().nullable(),
  courseId: z.number().int().positive().optional().nullable(),
  type: liveSessionTypeSchema.default("PUBLIC"),
  allowedStudentIds: z.array(z.number().int().positive()).optional(),
});

export const reviewJoinRequestSchema = z.object({
  requestId: z.number().int().positive(),
  status: z.enum(["ACCEPTED", "REJECTED"]),
});

export const updateParticipantRoleSchema = z.object({
  studentId: z.number().int().positive(),
  role: liveParticipantRoleSchema,
});

export const updateParticipantStateSchema = z.object({
  targetUserId: z.number().int().positive().optional(),
  isMuted: z.boolean().optional(),
  isCameraOff: z.boolean().optional(),
  isScreenSharing: z.boolean().optional(),
});

export const submitQuestionSchema = z.object({
  question: z.string().min(3, "نص السؤال قصير جداً").max(1000, "نص السؤال طويل جداً"),
});

export const updateQuestionStatusSchema = z.object({
  questionId: z.number().int().positive(),
  status: z.enum(["NEW", "FEATURED", "ANSWERED"]),
});

export type CreateLiveSessionInput = z.infer<typeof createLiveSessionSchema>;
export type ReviewJoinRequestInput = z.infer<typeof reviewJoinRequestSchema>;
export type UpdateParticipantRoleInput = z.infer<typeof updateParticipantRoleSchema>;
export type UpdateParticipantStateInput = z.infer<typeof updateParticipantStateSchema>;
export type SubmitQuestionInput = z.infer<typeof submitQuestionSchema>;
export type UpdateQuestionStatusInput = z.infer<typeof updateQuestionStatusSchema>;
