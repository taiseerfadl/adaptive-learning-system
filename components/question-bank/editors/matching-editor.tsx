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
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { randomId } from "@/lib/random-id";
import type { QuestionFormValues } from "@/components/question-bank/question-form";
import { useLanguage } from "@/context/language-context";

interface MatchingEditorProps {
  control: Control<QuestionFormValues>;
  register: UseFormRegister<QuestionFormValues>;
  errors: FieldErrors<QuestionFormValues>;
  watch: UseFormWatch<QuestionFormValues>;
  setValue: UseFormSetValue<QuestionFormValues>;
}

export function MatchingEditor({
  control,
  register,
  errors,
  watch,
  setValue,
}: MatchingEditorProps) {
  const { t } = useLanguage();
  const {
    fields: leftFields,
    append: appendLeft,
    remove: removeLeft,
  } = useFieldArray({
    control,
    name: "matchingLeftItems",
    keyName: "fieldKey",
  });

  const {
    fields: rightFields,
    append: appendRight,
    remove: removeRight,
  } = useFieldArray({
    control,
    name: "matchingRightItems",
    keyName: "fieldKey",
  });

  const matchingPairs = watch("matchingPairs") ?? {};
  const watchedLeftItems = watch("matchingLeftItems") ?? [];
  const watchedRightItems = watch("matchingRightItems") ?? [];

  const handleAddLeft = () => {
    if (leftFields.length >= 15) return;
    appendLeft({ id: randomId(), label: "" });
  };

  const handleAddRight = () => {
    if (rightFields.length >= 15) return;
    appendRight({ id: randomId(), label: "" });
  };

  const handleRemoveLeft = (index: number) => {
    if (leftFields.length <= 2) return;
    const removedId = leftFields[index]?.id;
    removeLeft(index);
    if (removedId && removedId in matchingPairs) {
      const nextPairs = { ...matchingPairs };
      delete nextPairs[removedId];
      setValue("matchingPairs", nextPairs, { shouldValidate: true });
    }
  };

  const handleRemoveRight = (index: number) => {
    if (rightFields.length <= 2) return;
    const removedId = rightFields[index]?.id;
    removeRight(index);
    if (removedId) {
      const nextPairs: Record<string, string> = {};
      for (const [leftId, rightId] of Object.entries(matchingPairs)) {
        if (rightId !== removedId) {
          nextPairs[leftId] = rightId;
        }
      }
      setValue("matchingPairs", nextPairs, { shouldValidate: true });
    }
  };

  const handlePairChange = (leftId: string, rightId: string) => {
    setValue(
      "matchingPairs",
      {
        ...matchingPairs,
        [leftId]: rightId,
      },
      { shouldValidate: true },
    );
  };

  const matchingErrors = errors as FieldErrors<{
    matchingLeftItems: { id: string; label: string }[];
    matchingRightItems: { id: string; label: string }[];
    matchingPairs: Record<string, string>;
  }>;

  const usedRightIds = new Set(Object.values(matchingPairs));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Left column */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-[var(--color-text)]">
            {t("questionBank.matchLeftColLabel", undefined, "عناصر العمود الأول")}{" "}
            <span className="text-red-400">*</span>
          </label>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t("questionBank.matchColHint", undefined, "أضف من 2 إلى 15 عنصرًا")}
          </p>

          {leftFields.map((field, index) => (
            <div key={field.fieldKey} className="flex items-center gap-2">
              <span className="w-6 text-center text-xs font-medium text-[var(--color-text-muted)]">
                {index + 1}
              </span>
              <Input
                {...register(`matchingLeftItems.${index}.label`)}
                placeholder={t(
                  "questionBank.matchLeftPlaceholder",
                  { index: index + 1 },
                  `العنصر الأول ${index + 1}`,
                )}
                className="flex-1"
                aria-label={t(
                  "questionBank.matchLeftAria",
                  { index: index + 1 },
                  `نص العنصر الأول ${index + 1}`,
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRemoveLeft(index)}
                disabled={leftFields.length <= 2}
                aria-label={t(
                  "questionBank.matchLeftRemoveAria",
                  { index: index + 1 },
                  `حذف العنصر الأول ${index + 1}`,
                )}
              >
                ✕
              </Button>
            </div>
          ))}

          {matchingErrors.matchingLeftItems &&
            !Array.isArray(matchingErrors.matchingLeftItems) && (
              <p className="text-xs text-red-400">
                {String(
                  (matchingErrors.matchingLeftItems as { message?: string })
                    .message ?? "",
                )}
              </p>
            )}
          {Array.isArray(matchingErrors.matchingLeftItems) &&
            matchingErrors.matchingLeftItems.map(
              (itemErr, i) =>
                itemErr?.label && (
                  <p key={i} className="text-xs text-red-400">
                    {t(
                      "questionBank.ordErrorPrefix",
                      { index: i + 1, message: String(itemErr.label.message ?? "") },
                      `العنصر ${i + 1}: ${String(itemErr.label.message ?? "")}`,
                    )}
                  </p>
                ),
            )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddLeft}
            disabled={leftFields.length >= 15}
            className="mt-1 w-fit"
          >
            {t("questionBank.ordAddItemBtn", undefined, "+ إضافة عنصر")}
          </Button>
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-[var(--color-text)]">
            {t("questionBank.matchRightColLabel", undefined, "عناصر العمود الثاني")}{" "}
            <span className="text-red-400">*</span>
          </label>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t("questionBank.matchColHint", undefined, "أضف من 2 إلى 15 عنصرًا")}
          </p>

          {rightFields.map((field, index) => (
            <div key={field.fieldKey} className="flex items-center gap-2">
              <span className="w-6 text-center text-xs font-medium text-[var(--color-text-muted)]">
                {index + 1}
              </span>
              <Input
                {...register(`matchingRightItems.${index}.label`)}
                placeholder={t(
                  "questionBank.matchRightPlaceholder",
                  { index: index + 1 },
                  `العنصر الثاني ${index + 1}`,
                )}
                className="flex-1"
                aria-label={t(
                  "questionBank.matchRightAria",
                  { index: index + 1 },
                  `نص العنصر الثاني ${index + 1}`,
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRemoveRight(index)}
                disabled={rightFields.length <= 2}
                aria-label={t(
                  "questionBank.matchRightRemoveAria",
                  { index: index + 1 },
                  `حذف العنصر الثاني ${index + 1}`,
                )}
              >
                ✕
              </Button>
            </div>
          ))}

          {matchingErrors.matchingRightItems &&
            !Array.isArray(matchingErrors.matchingRightItems) && (
              <p className="text-xs text-red-400">
                {String(
                  (matchingErrors.matchingRightItems as { message?: string })
                    .message ?? "",
                )}
              </p>
            )}
          {Array.isArray(matchingErrors.matchingRightItems) &&
            matchingErrors.matchingRightItems.map(
              (itemErr, i) =>
                itemErr?.label && (
                  <p key={i} className="text-xs text-red-400">
                    {t(
                      "questionBank.ordErrorPrefix",
                      { index: i + 1, message: String(itemErr.label.message ?? "") },
                      `العنصر ${i + 1}: ${String(itemErr.label.message ?? "")}`,
                    )}
                  </p>
                ),
            )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddRight}
            disabled={rightFields.length >= 15}
            className="mt-1 w-fit"
          >
            {t("questionBank.ordAddItemBtn", undefined, "+ إضافة عنصر")}
          </Button>
        </div>
      </div>

      {/* Pairs mapping */}
      <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-4">
        <div>
          <label className="text-sm font-medium text-[var(--color-text)]">
            {t("questionBank.matchPairsLabel", undefined, "ربط الأزواج")}{" "}
            <span className="text-red-400">*</span>
          </label>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t(
              "questionBank.matchPairsHint",
              undefined,
              "حدّد لكل عنصر في العمود الأول العنصر المطابق له من العمود الثاني (دون تكرار)",
            )}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          {leftFields.map((leftField, index) => {
            const leftLabel =
              watchedLeftItems[index]?.label?.trim() ||
              t(
                "questionBank.matchLeftPlaceholder",
                { index: index + 1 },
                `العنصر الأول ${index + 1}`,
              );
            const selectedRightId = matchingPairs[leftField.id] ?? "";
            const pairError =
              matchingErrors.matchingPairs &&
              typeof matchingErrors.matchingPairs === "object" &&
              leftField.id in matchingErrors.matchingPairs
                ? (
                    matchingErrors.matchingPairs[leftField.id] as {
                      message?: string;
                    }
                  )?.message
                : undefined;

            return (
              <div key={leftField.fieldKey} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-36 flex-1 text-sm text-[var(--color-text)]">
                    {leftLabel}
                  </span>
                  <Select
                    value={selectedRightId}
                    onValueChange={(val) => handlePairChange(leftField.id, val)}
                  >
                    <SelectTrigger className="w-64">
                      <SelectValue
                        placeholder={t(
                          "questionBank.matchSelectPlaceholder",
                          undefined,
                          "اختر العنصر المطابق",
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {rightFields.map((rightField, rIndex) => {
                        const rightLabel =
                          watchedRightItems[rIndex]?.label?.trim() ||
                          t(
                            "questionBank.matchRightPlaceholder",
                            { index: rIndex + 1 },
                            `العنصر الثاني ${rIndex + 1}`,
                          );
                        const isUsedElsewhere =
                          usedRightIds.has(rightField.id) &&
                          selectedRightId !== rightField.id;

                        return (
                          <SelectItem
                            key={rightField.fieldKey}
                            value={rightField.id}
                            disabled={isUsedElsewhere}
                          >
                            {rightLabel}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
                {pairError && (
                  <p className="text-xs text-red-400">
                    {t(
                      "questionBank.matchPairRequiredError",
                      undefined,
                      "يجب اختيار العنصر المطابق لهذا العنصر",
                    )}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {matchingErrors.matchingPairs &&
          "message" in matchingErrors.matchingPairs &&
          matchingErrors.matchingPairs.message && (
            <p className="text-xs text-red-400">
              {String(matchingErrors.matchingPairs.message)}
            </p>
          )}
      </div>
    </div>
  );
}
