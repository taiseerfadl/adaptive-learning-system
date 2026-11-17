import { z } from "zod";

export const chatMessageTypeSchema = z.enum(["TEXT", "IMAGE", "FILE", "SYSTEM"]);
export const chatMessageStatusSchema = z.enum(["SENT", "DELIVERED", "READ"]);

export const sendMessageSchema = z.object({
  conversationId: z.number().int().positive().optional(),
  recipientId: z.number().int().positive().optional(),
  content: z.string().max(4000).optional().nullable(),
  messageType: chatMessageTypeSchema.default("TEXT"),
  fileUrl: z.string().url().max(500).optional().nullable(),
  fileName: z.string().max(255).optional().nullable(),
  fileSize: z.number().int().nonnegative().max(25 * 1024 * 1024).optional().nullable(), // max 25MB
  replyToId: z.number().int().positive().optional().nullable(),
}).refine(
  (data) => (data.content && data.content.trim().length > 0) || Boolean(data.fileUrl),
  { message: "يجب تقديم نص الرسالة أو ملف مرفق." }
).refine(
  (data) => Boolean(data.conversationId || data.recipientId),
  { message: "يجب تحديد المحادثة أو المستلم." }
);

export const createConversationSchema = z.object({
  recipientId: z.number().int().positive(),
  courseId: z.number().int().positive().optional().nullable(),
});

export const markAsReadSchema = z.object({
  conversationId: z.number().int().positive(),
  messageIds: z.array(z.number().int().positive()).optional(),
});

export const searchChatUsersSchema = z.object({
  query: z.string().max(100).optional().default(""),
  courseId: z.number().int().positive().optional(),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type MarkAsReadInput = z.infer<typeof markAsReadSchema>;
export type SearchChatUsersInput = z.infer<typeof searchChatUsersSchema>;
