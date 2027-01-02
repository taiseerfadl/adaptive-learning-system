"use client";

import * as React from "react";
import {
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
  type UseFormWatch,
} from "react-hook-form";
import { Button, Checkbox, Input } from "@/components/ui";
import { randomId } from "@/lib/random-id";
import type { QuestionFormValues } from "@/components/question-bank/question-form";
import { useLanguage } from "@/context/language-context";

interface MultipleChoiceEditorProps {
  control: Control<QuestionFormValues>;
  register: UseFormRegister<QuestionFormValues>;
  errors: FieldErrors<QuestionFormValues>;
  watch: UseFormWatch<QuestionFormValues>;
  setValue: UseFormSetValue<QuestionFormValues>;
}

export function MultipleChoiceEditor({
  control,
  register,
  errors,
  watch,
  setValue,
}: MultipleChoiceEditorProps) {
  const { t } = useLanguage();
  const { fields, append, remove } = useFieldArray({
    control,
    name: "options",
    keyName: "fieldKey",
  });

  const correctOptionId = watch("correctOptionId");
  const shuffleable = watch("shuffleable");

  const handleAddOption = () => {
    if (fields.length >= 8) return;
    append({ id: randomId(), label: "" });
  };

  const handleRemoveOption = (index: number) => {
    if (fields.length <= 2) return;
    const removedId = fields[index]?.id;
    remove(index);
    // Clear correctOptionId if the removed option was correct
    if (correctOptionId === removedId) {
      setValue("correctOptionId", "");
    }
  };

  const mcErrors = errors as FieldErrors<{
    options: { id: string; label: string }[];
    correctOptionId: string;
    shuffleable: boolean;
  }>;

  return (
    <div className="flex flex-col gap-4">
      {/* Options list */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-[var(--color-text)]">
          {t("questionBank.mcOptionsLabel", undefined, "الخيارات")}{" "}
          <span className="text-red-400">*</span>
        </label>
        <p className="text-xs text-[var(--color-text-muted)]">
          {t(
            "questionBank.mcOptionsHint",
            undefined,
            "اختر الخيار الصحيح بالنقر على الدائرة بجانبه (2 إلى 8 خيارات)",
          )}
        </p>

        {fields.map((field, index) => (
          <div key={field.fieldKey} className="flex items-center gap-2">
            {/* Radio to mark as correct */}
            <input
              type="radio"
              name="correctOption"
              aria-label={t(
                "questionBank.mcMarkCorrectAria",
                { index: index + 1 },
                `تحديد الخيار ${index + 1} صحيحًا`,
              )}
              checked={correctOptionId === field.id}
              onChange={() => setValue("correctOptionId", field.id)}
              className="h-4 w-4 cursor-pointer accent-blue-600"
            />

            {/* Option label */}
            <Input
              {...register(`options.${index}.label`)}
              placeholder={t(
                "questionBank.mcOptionPlaceholder",
                { index: index + 1 },
                `الخيار ${index + 1}`,
              )}
              className="flex-1"
              aria-label={t(
                "questionBank.mcOptionAria",
                { index: index + 1 },
                `نص الخيار ${index + 1}`,
              )}
            />

            {/* Remove button */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleRemoveOption(index)}
              disabled={fields.length <= 2}
              aria-label={t(
                "questionBank.mcRemoveOptionAria",
                { index: index + 1 },
                `حذف الخيار ${index + 1}`,
              )}
            >
              ✕
            </Button>
          </div>
        ))}

        {/* Option-level errors */}
        {mcErrors.options && !Array.isArray(mcErrors.options) && (
          <p className="text-xs text-red-400">
            {String((mcErrors.options as { message?: string }).message ?? "")}
          </p>
        )}
        {Array.isArray(mcErrors.options) &&
          mcErrors.options.map(
            (optErr, i) =>
              optErr?.label && (
                <p key={i} className="text-xs text-red-400">
                  {t(
                    "questionBank.mcOptionErrorPrefix",
                    { index: i + 1, message: String(optErr.label.message ?? "") },
                    `الخيار ${i + 1}: ${String(optErr.label.message ?? "")}`,
                  )}
                </p>
              ),
          )}

        {/* Add option */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAddOption}
          disabled={fields.length >= 8}
          className="mt-1 w-fit"
        >
          {t("questionBank.mcAddOptionBtn", undefined, "+ إضافة خيار")}
        </Button>
      </div>

      {/* Correct option validation message */}
      {mcErrors.correctOptionId && (
        <p className="text-xs text-red-400">
          {String(
            mcErrors.correctOptionId.message ??
              t(
                "questionBank.mcSelectCorrectError",
                undefined,
                "يجب تحديد الخيار الصحيح",
              ),
          )}
        </p>
      )}

      {/* Shuffleable */}
      <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text-secondary)]">
        <Checkbox
          checked={!!shuffleable}
          onCheckedChange={(checked) =>
            setValue("shuffleable", !!checked)
          }
        />
        {t("questionBank.mcShuffleLabel", undefined, "خلط الخيارات عشوائيًا")}
      </label>
    </div>
  );
}
