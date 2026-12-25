import { z } from "zod";

function parseDateInput(value?: string | null): Date | null {
  if (!value || !value.trim()) return null;
  const parsed = new Date(value.trim());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export const createCourseSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "عنوان الدورة يجب ألا يقل عن 3 أحرف")
      .max(200, "عنوان الدورة يجب ألا يتجاوز 200 حرف"),
    description: z
      .string()
      .trim()
      .min(10, "وصف الدورة يجب ألا يقل عن 10 أحرف"),
    category: z
      .string()
      .trim()
      .min(2, "يرجى اختيار تصنيف الدورة")
      .max(100, "تصنيف الدورة طويل جدًا"),
    thumbnailUrl: z
      .string()
      .trim()
      .max(255, "رابط الصورة طويل جدًا")
      .optional()
      .nullable(),
    pricingType: z.enum(["free", "paid"]),
    price: z.coerce.number().min(0, "السعر لا يمكن أن يكون سالبًا").default(0),
    currency: z.enum(["YER", "SAR", "USD"]).optional().nullable(),
    discountPrice: z.coerce
      .number()
      .positive("السعر بعد الخصم يجب أن يكون أكبر من صفر")
      .optional()
      .nullable(),
    discountStartsAt: z.string().trim().optional().nullable(),
    discountEndsAt: z.string().trim().optional().nullable(),
    isFreeOffer: z.boolean().optional().default(false),
    freeOfferStartsAt: z.string().trim().optional().nullable(),
    freeOfferEndsAt: z.string().trim().optional().nullable(),
    enrollmentOpen: z.boolean().optional().default(true),
    maxStudents: z.coerce
      .number()
      .int("الحد الأقصى للطلاب يجب أن يكون رقمًا صحيحًا")
      .positive("الحد الأقصى للطلاب يجب أن يكون أكبر من صفر")
      .optional()
      .nullable(),
    enrollmentStartsAt: z.string().trim().optional().nullable(),
    enrollmentEndsAt: z.string().trim().optional().nullable(),
    enrollmentMode: z.enum(["auto", "manual"]).optional().default("auto"),
  })
  .superRefine((data, ctx) => {
    if (data.pricingType === "paid") {
      if (!Number.isFinite(data.price) || data.price <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["price"],
          message: "يجب أن يكون سعر الدورة المدفوعة أكبر من صفر",
        });
      }

      if (!data.currency) {
        ctx.addIssue({
          code: "custom",
          path: ["currency"],
          message: "يرجى اختيار عملة التسعير (YER أو SAR أو USD)",
        });
      }

      if (data.discountPrice !== null && data.discountPrice !== undefined) {
        if (data.discountPrice >= data.price) {
          ctx.addIssue({
            code: "custom",
            path: ["discountPrice"],
            message: "السعر بعد الخصم يجب أن يكون أقل من السعر الأصلي",
          });
        }

        const dStart = parseDateInput(data.discountStartsAt);
        const dEnd = parseDateInput(data.discountEndsAt);
        if (!dStart || !dEnd) {
          ctx.addIssue({
            code: "custom",
            path: ["discountStartsAt"],
            message: "يرجى تحديد تاريخ بداية الخصم ونهايته",
          });
        } else if (dEnd.getTime() < dStart.getTime()) {
          ctx.addIssue({
            code: "custom",
            path: ["discountEndsAt"],
            message: "تاريخ نهاية الخصم يجب أن يكون بعد أو مساويًا لتاريخ البداية",
          });
        }
      }

      if (data.isFreeOffer) {
        const fStart = parseDateInput(data.freeOfferStartsAt);
        const fEnd = parseDateInput(data.freeOfferEndsAt);
        if (!fStart || !fEnd) {
          ctx.addIssue({
            code: "custom",
            path: ["freeOfferStartsAt"],
            message: "يرجى تحديد تاريخ بداية العرض المجاني ونهايته",
          });
        } else if (fEnd.getTime() < fStart.getTime()) {
          ctx.addIssue({
            code: "custom",
            path: ["freeOfferEndsAt"],
            message: "تاريخ نهاية العرض المجاني يجب أن يكون بعد أو مساويًا لتاريخ البداية",
          });
        }
      }
    }

    const eStart = parseDateInput(data.enrollmentStartsAt);
    const eEnd = parseDateInput(data.enrollmentEndsAt);
    if (data.enrollmentStartsAt && !eStart) {
      ctx.addIssue({
        code: "custom",
        path: ["enrollmentStartsAt"],
        message: "تاريخ بداية التسجيل غير صالح",
      });
    }
    if (data.enrollmentEndsAt && !eEnd) {
      ctx.addIssue({
        code: "custom",
        path: ["enrollmentEndsAt"],
        message: "تاريخ نهاية التسجيل غير صالح",
      });
    }
    if (eStart && eEnd && eEnd.getTime() < eStart.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["enrollmentEndsAt"],
        message: "تاريخ نهاية التسجيل يجب أن يكون بعد أو مساويًا لتاريخ البداية",
      });
    }
  });

export type CreateCourseInput = z.infer<typeof createCourseSchema>;

export const updateCourseSchema = createCourseSchema;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;

export const updateCourseStatusSchema = z.object({
  status: z.enum(["draft", "published", "paused"]),
});
export type UpdateCourseStatusInput = z.infer<typeof updateCourseStatusSchema>;
