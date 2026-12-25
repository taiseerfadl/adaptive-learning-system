import { z } from "zod";

export const createModuleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "عنوان الوحدة يجب ألا يقل عن حرفين")
    .max(200, "عنوان الوحدة طويل جدًا"),
  level: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  order: z.coerce.number().int().min(1).optional(),
  quizAfterEveryNLessons: z.coerce.number().int().min(0).max(50).default(0),
});

export const updateModuleSchema = createModuleSchema.partial();

export const createLessonSchema = z.object({
  moduleId: z.coerce.number().int().positive("يرجى اختيار الوحدة"),
  title: z
    .string()
    .trim()
    .min(2, "عنوان الدرس يجب ألا يقل عن حرفين")
    .max(200, "عنوان الدرس طويل جدًا"),
  topic: z.string().trim().max(200, "موضوع الدرس طويل جدًا").optional().nullable(),
  contentType: z.enum(["text", "video", "file"]).default("text"),
  textContent: z.string().optional().nullable(),
  videoUrl: z.string().trim().max(500).optional().nullable(),
  cloudflareVideoUid: z.string().trim().max(128).optional().nullable(),
  attachmentUrl: z.string().trim().max(500).optional().nullable(),
  attachmentName: z.string().trim().max(255).optional().nullable(),
  durationMinutes: z.coerce.number().int().min(0).max(1000).optional().nullable(),
  isFreePreview: z.boolean().optional().default(false),
  levelType: z.enum(["basic", "advanced"]).optional().default("basic"),
  order: z.coerce.number().int().min(1).optional(),
});

export const updateLessonSchema = createLessonSchema.partial();

export type CreateModuleInput = z.infer<typeof createModuleSchema>;
export type UpdateModuleInput = z.infer<typeof updateModuleSchema>;
export type CreateLessonInput = z.infer<typeof createLessonSchema>;
export type UpdateLessonInput = z.infer<typeof updateLessonSchema>;
