import { z } from "zod";

export const createCourseSchema = z.object({
  title: z.string().min(2, "عنوان الدورة مطلوب").max(200),
  code: z.string().max(50).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  category: z.string().max(100).optional().nullable(),
  durationHours: z.coerce.number().int().min(0).optional(),
  durationWeeks: z.coerce.number().int().min(0).optional(),
  price: z.coerce.number().min(0).optional(),
  priceType: z.enum(["free", "paid"]).default("paid"),
  status: z.enum(["draft", "under_review", "published", "rejected", "archived"]).default("published"),
  level: z.string().max(50).default("all_levels"),
  completionRequirement: z
    .enum(["all_lessons", "all_lessons_and_assessments", "final_exam"])
    .default("all_lessons_and_assessments"),
  passingPercentage: z.coerce.number().min(0).max(100).default(70),
  instructorId: z.coerce.number().int().positive().optional().nullable(),
});

export const updateCourseSchema = createCourseSchema.partial();

export const createModuleSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  levelNumber: z.coerce.number().int().positive().optional(),
  title: z.string().min(2).max(200),
  description: z.string().max(3000).optional().nullable(),
  estimatedDurationMinutes: z.coerce.number().int().min(0).optional(),
  orderIndex: z.coerce.number().int().min(1).optional(),
});

export const createLessonSchema = z.object({
  levelId: z.coerce.number().int().positive(),
  title: z.string().min(2).max(200),
  description: z.string().max(3000).optional().nullable(),
  objectives: z.string().max(3000).optional().nullable(),
  content: z.string().optional().nullable(),
  youtubeUrl: z.string().max(255).optional().nullable(),
  durationMinutes: z.coerce.number().int().min(0).optional(),
  orderIndex: z.coerce.number().int().min(1).optional(),
  conceptNames: z.array(z.string().min(1).max(100)).optional(),
});

export const createMaterialSchema = z.object({
  lessonId: z.coerce.number().int().positive(),
  title: z.string().min(1).max(200),
  type: z.enum(["VIDEO", "TEXT", "PDF", "FILE", "LINK"]).default("TEXT"),
  url: z.string().max(500).optional().nullable(),
  content: z.string().optional().nullable(),
  orderIndex: z.coerce.number().int().min(1).optional(),
});

export const completeLessonSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  lessonId: z.coerce.number().int().positive(),
  timeSpentSeconds: z.coerce.number().int().min(0).max(86400).optional(),
  forceRegenerate: z.boolean().optional(),
});
