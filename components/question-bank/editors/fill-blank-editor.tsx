"use client";

import * as React from "react";
import type {
  FieldErrors,
  UseFormSetValue,
  UseFormWatch,
} from "react-hook-form";
import { Button, Checkbox, Input } from "@/components/ui";
import type { QuestionFormValues } from "@/components/question-bank/question-form";
import { useLanguage } from "@/context/language-context";

const BLANK_PLACEHOLDER_REGEX = /\{\{blank_(\d+)\}\}/g;

export function extractUniqueBlankIndices(template: string): number[] {
  const indices = new Set<number>();
  for (const match of template.matchAll(BLANK_PLACEHOLDER_REGEX)) {
    const idx = Number.parseInt(match[1], 10);
    if (Number.isSafeInteger(idx) && idx >= 1 && idx <= 20) {
      indices.add(idx);
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

interface FillBlankEditorProps {
  errors: FieldErrors<QuestionFormValues>;
  watch: UseFormWatch<QuestionFormValues>;
  setValue: UseFormSetValue<QuestionFormValues>;
}

export function FillBlankEditor({
  errors,
  watch,
  setValue,
}: FillBlankEditorProps) {
  const { t } = useLanguage();
  const template = watch("fillBlankTemplate") ?? "";
  const blanks = watch("fillBlankBlanks") ?? [];

  const uniqueIndices = extractUniqueBlankIndices(template);
  const blanksCount = uniqueIndices.length;

  const hasSequenceGap = uniqueIndices.some((idx, pos) => idx !== pos + 1);

  const syncTemplateAndBlanks = (nextTemplate: string) => {
    setValue("fillBlankTemplate", nextTemplate, { shouldValidate: true });

    const nextIndices = extractUniqueBlankIndices(nextTemplate);
    const currentIndicesKey = blanks.map((b) => b.index).join(",");
    const nextIndicesKey = nextIndices.join(",");

    if (currentIndicesKey !== nextIndicesKey) {
      const existingByIndex = new Map(blanks.map((b) => [b.index, b]));
      const nextBlanks = nextIndices.map(
        (idx) =>
          existingByIndex.get(idx) ?? {
            index: idx,
            accepted: [""],
            caseSensitive: false,
          },
      );
      setValue("fillBlankBlanks", nextBlanks, { shouldValidate: true });
    }
  };

  const handleInsertBlank = () => {
    if (blanksCount >= 20) return;
    const usedSet = new Set(uniqueIndices);
    let nextIdx = 1;
    while (usedSet.has(nextIdx) && nextIdx <= 20) {
      nextIdx += 1;
    }
    if (nextIdx > 20) return;

    const marker = `{{blank_${nextIdx}}}`;
    const separator =
      template.length === 0 || /\s$/.test(template) ? "" : " ";
    syncTemplateAndBlanks(`${template}${separator}${marker}`);
  };

  const handleAcceptedChange = (
    blankPos: number,
    ansPos: number,
    value: string,
  ) => {
    const nextBlanks = blanks.map((b, i) => {
      if (i !== blankPos) return b;
      const nextAccepted = b.accepted.map((a, j) => (j === ansPos ? value : a));
      return { ...b, accepted: nextAccepted };
    });
    setValue("fillBlankBlanks", nextBlanks, { shouldValidate: true });
  };

  const handleAddAccepted = (blankPos: number) => {
    const target = blanks[blankPos];
    if (!target || target.accepted.length >= 20) return;
    const nextBlanks = blanks.map((b, i) =>
      i === blankPos ? { ...b, accepted: [...b.accepted, ""] } : b,
    );
    setValue("fillBlankBlanks", nextBlanks, { shouldValidate: true });
  };

  const handleRemoveAccepted = (blankPos: number, ansPos: number) => {
    const target = blanks[blankPos];
    if (!target || target.accepted.length <= 1) return;
    const nextBlanks = blanks.map((b, i) =>
      i === blankPos
        ? { ...b, accepted: b.accepted.filter((_, j) => j !== ansPos) }
        : b,
    );
    setValue("fillBlankBlanks", nextBlanks, { shouldValidate: true });
  };

  const handleCaseSensitiveChange = (blankPos: number, checked: boolean) => {
    const nextBlanks = blanks.map((b, i) =>
      i === blankPos ? { ...b, caseSensitive: checked } : b,
    );
    setValue("fillBlankBlanks", nextBlanks, { shouldValidate: true });
  };

  const fbErrors = errors as FieldErrors<{
    fillBlankTemplate: string;
    fillBlankBlanks: {
      index: number;
      accepted: string[];
      caseSensitive: boolean;
    }[];
  }>;

  return (
    <div className="flex flex-col gap-5">
      {/* Template input */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="fillBlankTemplate"
            className="text-sm font-medium text-[var(--color-text)]"
          >
            {t("questionBank.fbTemplateLabel", undefined, "قالب السؤال")}{" "}
            <span className="text-red-400">*</span>
          </label>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--color-text-muted)]">
              {t(
                "questionBank.fbBlanksCount",
                { count: blanksCount },
                `عدد الفراغات: ${blanksCount} / 20`,
              )}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleInsertBlank}
              disabled={blanksCount >= 20}
            >
              {t("questionBank.fbInsertBlankBtn", undefined, "+ إدراج فراغ")}
            </Button>
          </div>
        </div>

        <p className="text-xs text-[var(--color-text-muted)]">
          {t(
            "questionBank.fbTemplateHint",
            undefined,
            "استخدم الصيغة {{blank_1}} و{{blank_2}} بالتسلسل لإضافة الفراغات داخل النص.",
          )}
        </p>

        <textarea
          id="fillBlankTemplate"
          rows={3}
          value={template}
          onChange={(e) => syncTemplateAndBlanks(e.target.value)}
          placeholder={t(
            "questionBank.fbTemplatePlaceholder",
            undefined,
            "مثال: عاصمة المملكة العربية السعودية هي {{blank_1}}.",
          )}
          className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
        />

        {hasSequenceGap && (
          <p className="text-xs text-red-400">
            {t(
              "questionBank.fbSequenceGapError",
              undefined,
              "أرقام الفراغات في القالب يجب أن تكون متسلسلة بدءًا من 1 دون فجوات.",
            )}
          </p>
        )}

        {fbErrors.fillBlankTemplate && (
          <p className="text-xs text-red-400">
            {String(
              fbErrors.fillBlankTemplate.message ??
                t(
                  "questionBank.fbTemplateErrorFallback",
                  undefined,
                  "تحقق من قالب السؤال",
                ),
            )}
          </p>
        )}
      </div>

      {/* Blanks list */}
      {blanks.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-4">
          <label className="text-sm font-medium text-[var(--color-text)]">
            {t(
              "questionBank.fbAcceptedAnswersLabel",
              undefined,
              "الإجابات المقبولة لكل فراغ",
            )}{" "}
            <span className="text-red-400">*</span>
          </label>

          {blanks.map((blank, blankPos) => {
            const blankErr = Array.isArray(fbErrors.fillBlankBlanks)
              ? fbErrors.fillBlankBlanks[blankPos]
              : undefined;

            return (
              <div
                key={blank.index}
                className="flex flex-col gap-3 rounded-lg border border-[var(--color-border)] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--color-text)]">
                    {t(
                      "questionBank.fbBlankHeading",
                      { index: blank.index },
                      `الفراغ ${blank.index} ({{blank_${blank.index}}})`,
                    )}
                  </span>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-text-secondary)]">
                    <Checkbox
                      checked={blank.caseSensitive}
                      onCheckedChange={(checked) =>
                        handleCaseSensitiveChange(blankPos, !!checked)
                      }
                    />
                    {t("questionBank.fbCaseSensitive", undefined, "حسّاس لحالة الأحرف")}
                  </label>
                </div>

                <div className="flex flex-col gap-2">
                  {blank.accepted.map((ans, ansPos) => (
                    <div key={ansPos} className="flex items-center gap-2">
                      <Input
                        value={ans}
                        onChange={(e) =>
                          handleAcceptedChange(blankPos, ansPos, e.target.value)
                        }
                        placeholder={t(
                          "questionBank.fbAcceptedPlaceholder",
                          { index: ansPos + 1 },
                          `إجابة مقبولة ${ansPos + 1}`,
                        )}
                        className="flex-1"
                        aria-label={t(
                          "questionBank.fbAcceptedAria",
                          { ansIndex: ansPos + 1, blankIndex: blank.index },
                          `إجابة مقبولة ${ansPos + 1} للفراغ ${blank.index}`,
                        )}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveAccepted(blankPos, ansPos)}
                        disabled={blank.accepted.length <= 1}
                        aria-label={t(
                          "questionBank.fbRemoveAcceptedAria",
                          { ansIndex: ansPos + 1, blankIndex: blank.index },
                          `حذف الإجابة ${ansPos + 1} للفراغ ${blank.index}`,
                        )}
                      >
                        ✕
                      </Button>
                    </div>
                  ))}
                </div>

                {blankErr?.accepted && (
                  <p className="text-xs text-red-400">
                    {String(
                      (blankErr.accepted as { message?: string }).message ??
                        t(
                          "questionBank.fbAcceptedErrorFallback",
                          undefined,
                          "تحقق من الإجابات المقبولة لهذا الفراغ",
                        ),
                    )}
                  </p>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleAddAccepted(blankPos)}
                  disabled={blank.accepted.length >= 20}
                  className="w-fit"
                >
                  {t(
                    "questionBank.fbAddAcceptedBtn",
                    undefined,
                    "+ إضافة إجابة بديلة",
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {fbErrors.fillBlankBlanks &&
        !Array.isArray(fbErrors.fillBlankBlanks) && (
          <p className="text-xs text-red-400">
            {String(
              (fbErrors.fillBlankBlanks as { message?: string }).message ??
                t(
                  "questionBank.fbBlanksErrorFallback",
                  undefined,
                  "تحقق من بيانات الفراغات",
                ),
            )}
          </p>
        )}
    </div>
  );
}
