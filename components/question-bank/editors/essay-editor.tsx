"use client";

import * as React from "react";
import {
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormWatch,
} from "react-hook-form";
import { Button, Input } from "@/components/ui";
import type { QuestionFormValues } from "@/components/question-bank/question-form";
import { useLanguage } from "@/context/language-context";

interface EssayEditorProps {
  control: Control<QuestionFormValues>;
  register: UseFormRegister<QuestionFormValues>;
  errors: FieldErrors<QuestionFormValues>;
  watch: UseFormWatch<QuestionFormValues>;
}

export function EssayEditor({
  control,
  register,
  errors,
  watch,
}: EssayEditorProps) {
  const { t } = useLanguage();
  const { fields, append, remove } = useFieldArray({
    control,
    name: "essayCriteria",
    keyName: "fieldKey",
  });

  const watchedCriteria = watch("essayCriteria") ?? [];
  const totalPoints = watchedCriteria.reduce((sum, item) => {
    const val = Number(item?.maxPoints);
    return sum + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);

  const handleAddCriterion = () => {
    if (fields.length >= 20) return;
    append({ name: "", maxPoints: 1, description: "" });
  };

  const handleRemoveCriterion = (index: number) => {
    if (fields.length <= 1) return;
    remove(index);
  };

  const essayErrors = errors as FieldErrors<{
    essayMaxLength: number;
    essayGuidelines: string;
    essaySampleAnswer: string;
    essayCriteria: {
      name: string;
      maxPoints: number;
      description: string;
    }[];
  }>;

  return (
    <div className="flex flex-col gap-6">
      {/* Max length & student guidelines */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="essayMaxLength"
            className="text-sm font-medium text-[var(--color-text)]"
          >
            {t(
              "questionBank.essayMaxLengthLabel",
              undefined,
              "الحد الأقصى لطول الإجابة (بالأحرف)",
            )}{" "}
            <span className="text-red-400">*</span>
          </label>
          <Input
            id="essayMaxLength"
            type="number"
            min={50}
            max={20000}
            step={1}
            {...register("essayMaxLength")}
          />
          {essayErrors.essayMaxLength && (
            <p className="text-xs text-red-400">
              {String(
                essayErrors.essayMaxLength.message ??
                  t(
                    "questionBank.essayMaxLengthErrorFallback",
                    undefined,
                    "أدخل عددًا صحيحًا بين 50 و20000",
                  ),
              )}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1 sm:col-span-2">
          <label
            htmlFor="essayGuidelines"
            className="text-sm font-medium text-[var(--color-text)]"
          >
            {t(
              "questionBank.essayGuidelinesLabel",
              undefined,
              "توجيهات الإجابة للطالب",
            )}{" "}
            <span className="text-red-400">*</span>
          </label>
          <textarea
            id="essayGuidelines"
            rows={3}
            {...register("essayGuidelines")}
            placeholder={t(
              "questionBank.essayGuidelinesPlaceholder",
              undefined,
              "اكتب الإرشادات التي تظهر للطالب قبل كتابة الإجابة…",
            )}
            className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
          {essayErrors.essayGuidelines && (
            <p className="text-xs text-red-400">
              {String(
                essayErrors.essayGuidelines.message ??
                  t(
                    "questionBank.essayGuidelinesErrorFallback",
                    undefined,
                    "يرجى إدخال توجيهات الإجابة",
                  ),
              )}
            </p>
          )}
        </div>
      </div>

      {/* Instructor-only sample answer */}
      <div className="flex flex-col gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
        <div className="flex items-center justify-between">
          <label
            htmlFor="essaySampleAnswer"
            className="text-sm font-semibold text-[var(--color-text)]"
          >
            {t(
              "questionBank.essaySampleAnswerLabel",
              undefined,
              "للمدرب فقط: الإجابة النموذجية",
            )}{" "}
            <span className="text-red-400">*</span>
          </label>
          <span className="text-xs text-amber-300">
            {t(
              "questionBank.essaySampleAnswerHint",
              undefined,
              "لا تظهر للطالب أبدًا",
            )}
          </span>
        </div>
        <textarea
          id="essaySampleAnswer"
          rows={3}
          {...register("essaySampleAnswer")}
          placeholder={t(
            "questionBank.essaySampleAnswerPlaceholder",
            undefined,
            "اكتب الإجابة النموذجية المرجعية للتصحيح…",
          )}
          className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
        />
        {essayErrors.essaySampleAnswer && (
          <p className="text-xs text-red-400">
            {String(
              essayErrors.essaySampleAnswer.message ??
                t(
                  "questionBank.essaySampleAnswerErrorFallback",
                  undefined,
                  "يرجى إدخال الإجابة النموذجية",
                ),
            )}
          </p>
        )}
      </div>

      {/* Grading rubric criteria */}
      <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label className="text-sm font-medium text-[var(--color-text)]">
              {t("questionBank.essayRubricLabel", undefined, "معايير التصحيح")}{" "}
              <span className="text-red-400">*</span>
            </label>
            <p className="text-xs text-[var(--color-text-muted)]">
              {t(
                "questionBank.essayRubricHint",
                undefined,
                "أضف من 1 إلى 20 معيارًا (إصدار المعايير: 1)",
              )}
            </p>
          </div>
          <span
            className={`text-xs font-semibold ${
              totalPoints > 1000 || totalPoints <= 0
                ? "text-red-400"
                : "text-[var(--color-text-secondary)]"
            }`}
          >
            {t(
              "questionBank.essayTotalPoints",
              { total: totalPoints },
              `مجموع النقاط الحالي: ${totalPoints} / 1000`,
            )}
          </span>
        </div>

        {totalPoints > 1000 && (
          <p className="text-xs text-red-400">
            {t(
              "questionBank.essayTotalPointsWarning",
              undefined,
              "تنبيه: مجموع درجات معايير التصحيح تجاوز الحد الأقصى المسموح (1000).",
            )}
          </p>
        )}

        {fields.map((field, index) => {
          const critErr = Array.isArray(essayErrors.essayCriteria)
            ? essayErrors.essayCriteria[index]
            : undefined;

          return (
            <div
              key={field.fieldKey}
              className="flex flex-col gap-3 rounded-lg border border-[var(--color-border)] p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  {t(
                    "questionBank.essayCriterionHeading",
                    { index: index + 1 },
                    `المعيار ${index + 1}`,
                  )}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemoveCriterion(index)}
                  disabled={fields.length <= 1}
                  aria-label={t(
                    "questionBank.essayRemoveCriterionAria",
                    { index: index + 1 },
                    `حذف المعيار ${index + 1}`,
                  )}
                >
                  ✕
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <Input
                    {...register(`essayCriteria.${index}.name`)}
                    placeholder={t(
                      "questionBank.essayCriterionNamePlaceholder",
                      undefined,
                      "اسم المعيار (مثال: وضوح الفكرة)",
                    )}
                    aria-label={t(
                      "questionBank.essayCriterionNameAria",
                      { index: index + 1 },
                      `اسم المعيار ${index + 1}`,
                    )}
                  />
                  {critErr?.name && (
                    <p className="text-xs text-red-400">
                      {String(
                        critErr.name.message ??
                          t(
                            "questionBank.essayCriterionNameError",
                            undefined,
                            "اسم المعيار مطلوب",
                          ),
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <Input
                    type="number"
                    min={0.5}
                    max={1000}
                    step={0.5}
                    {...register(`essayCriteria.${index}.maxPoints`)}
                    placeholder={t(
                      "questionBank.essayCriterionPointsPlaceholder",
                      undefined,
                      "الدرجة",
                    )}
                    aria-label={t(
                      "questionBank.essayCriterionPointsAria",
                      { index: index + 1 },
                      `درجة المعيار ${index + 1}`,
                    )}
                  />
                  {critErr?.maxPoints && (
                    <p className="text-xs text-red-400">
                      {String(
                        critErr.maxPoints.message ??
                          t(
                            "questionBank.essayCriterionPointsError",
                            undefined,
                            "أدخل درجة رقمية صالحة أكبر من 0",
                          ),
                      )}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <textarea
                  rows={2}
                  {...register(`essayCriteria.${index}.description`)}
                  placeholder={t(
                    "questionBank.essayCriterionDescPlaceholder",
                    undefined,
                    "وصف المعيار…",
                  )}
                  aria-label={t(
                    "questionBank.essayCriterionDescAria",
                    { index: index + 1 },
                    `وصف المعيار ${index + 1}`,
                  )}
                  className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
                {critErr?.description && (
                  <p className="text-xs text-red-400">
                    {String(
                      critErr.description.message ??
                        t(
                          "questionBank.essayCriterionDescError",
                          undefined,
                          "وصف المعيار مطلوب",
                        ),
                    )}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {essayErrors.essayCriteria &&
          !Array.isArray(essayErrors.essayCriteria) && (
            <p className="text-xs text-red-400">
              {String(
                (essayErrors.essayCriteria as { message?: string }).message ??
                  t(
                    "questionBank.essayCriteriaErrorFallback",
                    undefined,
                    "تحقق من معايير التصحيح",
                  ),
              )}
            </p>
          )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAddCriterion}
          disabled={fields.length >= 20}
          className="w-fit"
        >
          {t("questionBank.essayAddCriterionBtn", undefined, "+ إضافة معيار")}
        </Button>
      </div>
    </div>
  );
}
