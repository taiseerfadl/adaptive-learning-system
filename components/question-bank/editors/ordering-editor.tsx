"use client";

import * as React from "react";
import {
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { randomId } from "@/lib/random-id";
import type { QuestionFormValues } from "@/components/question-bank/question-form";
import { useLanguage } from "@/context/language-context";

interface OrderingEditorProps {
  control: Control<QuestionFormValues>;
  register: UseFormRegister<QuestionFormValues>;
  errors: FieldErrors<QuestionFormValues>;
}

export function OrderingEditor({
  control,
  register,
  errors,
}: OrderingEditorProps) {
  const { t } = useLanguage();
  const { fields, append, remove, swap } = useFieldArray({
    control,
    name: "orderingItems",
    keyName: "fieldKey",
  });

  const handleAddItem = () => {
    if (fields.length >= 15) return;
    append({ id: randomId(), label: "" });
  };

  const handleRemoveItem = (index: number) => {
    if (fields.length <= 2) return;
    remove(index);
  };

  const orderingErrors = errors as FieldErrors<{
    orderingItems: { id: string; label: string }[];
  }>;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-[var(--color-text)]">
          {t("questionBank.ordItemsLabel", undefined, "عناصر الترتيب")}{" "}
          <span className="text-red-400">*</span>
        </label>
        <p className="text-xs text-[var(--color-text-muted)]">
          {t(
            "questionBank.ordHint",
            undefined,
            "رتّب العناصر من الأعلى إلى الأسفل بالترتيب الصحيح (2 إلى 15 عنصرًا)",
          )}
        </p>

        {fields.map((field, index) => (
          <div key={field.fieldKey} className="flex items-center gap-2">
            <span className="w-6 text-center text-xs font-medium text-[var(--color-text-muted)]">
              {index + 1}
            </span>

            <Input
              {...register(`orderingItems.${index}.label`)}
              placeholder={t(
                "questionBank.ordItemPlaceholder",
                { index: index + 1 },
                `العنصر ${index + 1}`,
              )}
              className="flex-1"
              aria-label={t(
                "questionBank.ordItemAria",
                { index: index + 1 },
                `نص العنصر ${index + 1}`,
              )}
            />

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => swap(index, index - 1)}
              disabled={index === 0}
              aria-label={t(
                "questionBank.ordMoveUpAria",
                { index: index + 1 },
                `نقل العنصر ${index + 1} لأعلى`,
              )}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => swap(index, index + 1)}
              disabled={index === fields.length - 1}
              aria-label={t(
                "questionBank.ordMoveDownAria",
                { index: index + 1 },
                `نقل العنصر ${index + 1} لأسفل`,
              )}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleRemoveItem(index)}
              disabled={fields.length <= 2}
              aria-label={t(
                "questionBank.ordRemoveAria",
                { index: index + 1 },
                `حذف العنصر ${index + 1}`,
              )}
            >
              ✕
            </Button>
          </div>
        ))}

        {orderingErrors.orderingItems &&
          !Array.isArray(orderingErrors.orderingItems) && (
            <p className="text-xs text-red-400">
              {String(
                (orderingErrors.orderingItems as { message?: string })
                  .message ?? "",
              )}
            </p>
          )}
        {Array.isArray(orderingErrors.orderingItems) &&
          orderingErrors.orderingItems.map(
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
          onClick={handleAddItem}
          disabled={fields.length >= 15}
          className="mt-1 w-fit"
        >
          {t("questionBank.ordAddItemBtn", undefined, "+ إضافة عنصر")}
        </Button>
      </div>
    </div>
  );
}
