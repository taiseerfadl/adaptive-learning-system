"use client";

import * as React from "react";
import type {
  FieldErrors,
  UseFormSetValue,
  UseFormWatch,
} from "react-hook-form";
import type { QuestionFormValues } from "@/components/question-bank/question-form";
import { useLanguage } from "@/context/language-context";

interface TrueFalseEditorProps {
  errors: FieldErrors<QuestionFormValues>;
  watch: UseFormWatch<QuestionFormValues>;
  setValue: UseFormSetValue<QuestionFormValues>;
}

export function TrueFalseEditor({
  errors,
  watch,
  setValue,
}: TrueFalseEditorProps) {
  const { t } = useLanguage();
  const trueFalseCorrect = watch("trueFalseCorrect");

  return (
    <div className="flex flex-col gap-3">
      <label className="text-sm font-medium text-[var(--color-text)]">
        {t("questionBank.tfCorrectAnswerLabel", undefined, "الإجابة الصحيحة")}{" "}
        <span className="text-red-400">*</span>
      </label>
      <p className="text-xs text-[var(--color-text-muted)]">
        {t(
          "questionBank.tfHint",
          undefined,
          "اختر ما إذا كانت العبارة صحيحة أم خاطئة",
        )}
      </p>

      <div className="flex flex-wrap gap-4">
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]">
          <input
            type="radio"
            name="trueFalseCorrect"
            checked={trueFalseCorrect === true}
            onChange={() =>
              setValue("trueFalseCorrect", true, { shouldValidate: true })
            }
            className="h-4 w-4 cursor-pointer accent-blue-600"
          />
          <span>{t("questionBank.tfTrue", undefined, "صح")}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]">
          <input
            type="radio"
            name="trueFalseCorrect"
            checked={trueFalseCorrect === false}
            onChange={() =>
              setValue("trueFalseCorrect", false, { shouldValidate: true })
            }
            className="h-4 w-4 cursor-pointer accent-blue-600"
          />
          <span>{t("questionBank.tfFalse", undefined, "خطأ")}</span>
        </label>
      </div>

      {errors.trueFalseCorrect && (
        <p className="text-xs text-red-400">
          {String(
            errors.trueFalseCorrect.message ??
              t("questionBank.tfRequiredError", undefined, "يجب اختيار صح أو خطأ"),
          )}
        </p>
      )}
    </div>
  );
}
