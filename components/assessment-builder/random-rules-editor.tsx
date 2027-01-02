"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import type { AuthoringConcept } from "@/hooks/use-authoring-options";
import { DIFFICULTY_LABELS, TYPE_LABELS } from "@/lib/question-bank/form-schema";
import type { RandomRuleInput } from "@/lib/validators/assessment-schema";
import type { QuestionBankType, QuestionDifficulty } from "@/types/question-bank";
import { useLanguage } from "@/context/language-context";

type TranslateFn = (
  key: string,
  vars?: Record<string, string | number>,
  fallback?: string,
) => string;

const QUESTION_TYPE_KEYS: Record<QuestionBankType, string> = {
  multiple_choice: "assessmentBuilder.qTypeMultipleChoice",
  true_false: "assessmentBuilder.qTypeTrueFalse",
  fill_blank: "assessmentBuilder.qTypeFillBlank",
  matching: "assessmentBuilder.qTypeMatching",
  ordering: "assessmentBuilder.qTypeOrdering",
  essay: "assessmentBuilder.qTypeEssay",
};

const DIFFICULTY_KEYS: Record<QuestionDifficulty, string> = {
  easy: "assessmentBuilder.qDiffEasy",
  medium: "assessmentBuilder.qDiffMedium",
  hard: "assessmentBuilder.qDiffHard",
};

function getQuestionTypeLabel(type: QuestionBankType, t: TranslateFn): string {
  return t(QUESTION_TYPE_KEYS[type], undefined, TYPE_LABELS[type] ?? type);
}

function getDifficultyLabel(difficulty: QuestionDifficulty, t: TranslateFn): string {
  return t(
    DIFFICULTY_KEYS[difficulty],
    undefined,
    DIFFICULTY_LABELS[difficulty] ?? difficulty,
  );
}

const MAX_RANDOM_RULES = 15;

interface RandomRulesEditorProps {
  courseId: number;
  concepts: AuthoringConcept[];
  value: RandomRuleInput[];
  onChange: (next: RandomRuleInput[]) => void;
  disabled?: boolean;
  error?: string;
}

function getRuleSignature(rule: RandomRuleInput): string {
  return `${rule.conceptId ?? "all"}::${rule.difficulty ?? "all"}::${rule.questionType ?? "all"}`;
}

export function RandomRulesEditor({
  courseId,
  concepts,
  value,
  onChange,
  disabled = false,
  error,
}: RandomRulesEditorProps) {
  const { t } = useLanguage();
  const [availableCounts, setAvailableCounts] = useState<
    Record<string, number | null>
  >({});

  // Fetch available active question counts per distinct rule filter using existing API
  useEffect(() => {
    if (courseId <= 0 || value.length === 0) return;

    const uniqueSignatures = new Map<string, RandomRuleInput>();
    for (const rule of value) {
      const sig = getRuleSignature(rule);
      if (!uniqueSignatures.has(sig)) {
        uniqueSignatures.set(sig, rule);
      }
    }

    let cancelled = false;

    async function fetchCounts() {
      const entries = await Promise.all(
        Array.from(uniqueSignatures.entries()).map(async ([sig, rule]) => {
          try {
            const params = new URLSearchParams({
              courseId: String(courseId),
              isActive: "true",
              page: "1",
              pageSize: "1",
            });
            if (rule.conceptId != null) {
              params.set("conceptId", String(rule.conceptId));
            }
            if (rule.difficulty) {
              params.set("difficulty", rule.difficulty);
            }
            if (rule.questionType) {
              params.set("type", rule.questionType);
            }
            const res = await fetch(
              `/api/instructor/questions?${params.toString()}`,
              { credentials: "include" },
            );
            if (!res.ok) return [sig, null] as const;
            const json = await res.json();
            const total =
              json?.success && typeof json?.data?.total === "number"
                ? (json.data.total as number)
                : null;
            return [sig, total] as const;
          } catch {
            return [sig, null] as const;
          }
        }),
      );

      if (cancelled) return;
      setAvailableCounts((prev) => {
        const next = { ...prev };
        for (const [sig, total] of entries) {
          next[sig] = total;
        }
        return next;
      });
    }

    void fetchCounts();
    return () => {
      cancelled = true;
    };
  }, [courseId, value]);

  const signatureCounts = new Map<string, number>();
  for (const rule of value) {
    const sig = getRuleSignature(rule);
    signatureCounts.set(sig, (signatureCounts.get(sig) ?? 0) + 1);
  }

  const handleAddRule = () => {
    if (disabled || value.length >= MAX_RANDOM_RULES) return;
    onChange([
      ...value,
      {
        conceptId: null,
        difficulty: null,
        questionType: null,
        questionCount: 5,
        pointsPerQuestion: 1,
      },
    ]);
  };

  const handleRemoveRule = (index: number) => {
    if (disabled) return;
    onChange(value.filter((_, idx) => idx !== index));
  };

  const handleUpdateRule = (index: number, patch: Partial<RandomRuleInput>) => {
    if (disabled) return;
    onChange(
      value.map((rule, idx) => (idx === index ? { ...rule, ...patch } : rule)),
    );
  };

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            {t("assessmentBuilder.randomTitle", undefined, "قواعد الاختيار العشوائي")}
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t(
              "assessmentBuilder.randomSubtitle",
              { max: MAX_RANDOM_RULES },
              `حدّد قواعد السحب العشوائي من مفاهيم الدورة (الحد الأقصى ${MAX_RANDOM_RULES} قاعدة)`,
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            {t(
              "assessmentBuilder.randomRulesBadge",
              { count: value.length, max: MAX_RANDOM_RULES },
              `القواعد: ${value.length}/${MAX_RANDOM_RULES}`,
            )}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || value.length >= MAX_RANDOM_RULES}
            onClick={handleAddRule}
          >
            {t("assessmentBuilder.randomAddRuleBtn", undefined, "إضافة قاعدة")}
          </Button>
        </div>
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {value.length === 0 ? (
        <p className="rounded-md border border-dashed border-[var(--color-border)] p-4 text-center text-xs text-[var(--color-text-muted)]">
          {t(
            "assessmentBuilder.randomEmptyRules",
            undefined,
            'لا توجد قواعد اختيار عشوائي بعد. اضغط "إضافة قاعدة" للبدء.',
          )}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {value.map((rule, idx) => {
            const sig = getRuleSignature(rule);
            const isDuplicate = (signatureCounts.get(sig) ?? 0) > 1;
            const available = availableCounts[sig];
            const countInvalid =
              !Number.isInteger(rule.questionCount) ||
              rule.questionCount < 1 ||
              rule.questionCount > 200;
            const pointsInvalid =
              !Number.isFinite(rule.pointsPerQuestion) ||
              rule.pointsPerQuestion <= 0 ||
              rule.pointsPerQuestion > 1000;
            const poolInsufficient =
              typeof available === "number" && available < rule.questionCount;

            return (
              <div
                key={idx}
                className={`flex flex-col gap-3 rounded-md border p-3 ${
                  isDuplicate
                    ? "border-red-500/60 bg-red-500/5"
                    : "border-[var(--color-border)] bg-[var(--color-bg)]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--color-text-muted)]">
                      {t(
                        "assessmentBuilder.randomRuleLabel",
                        { index: idx + 1 },
                        `قاعدة #${idx + 1}`,
                      )}
                    </span>
                    {typeof available === "number" && (
                      <Badge
                        variant={poolInsufficient ? "destructive" : "outline"}
                      >
                        {t(
                          "assessmentBuilder.randomAvailableBadge",
                          { count: available },
                          `المتاح: ${available}`,
                        )}
                      </Badge>
                    )}
                    {isDuplicate && (
                      <span className="text-xs text-red-400">
                        {t(
                          "assessmentBuilder.randomDuplicateWarning",
                          undefined,
                          "قاعدة مكررة بنفس المفهوم والفلاتر",
                        )}
                      </span>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={disabled}
                    onClick={() => handleRemoveRule(idx)}
                  >
                    {t("assessmentBuilder.randomDeleteBtn", undefined, "حذف")}
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {/* Concept */}
                  <div className="flex flex-col gap-1 lg:col-span-2">
                    <label className="text-xs font-medium text-[var(--color-text-secondary)]">
                      {t("assessmentBuilder.randomConceptLabel", undefined, "المفهوم")}
                    </label>
                    <Select
                      value={
                        rule.conceptId != null ? String(rule.conceptId) : "all"
                      }
                      disabled={disabled}
                      onValueChange={(v) =>
                        handleUpdateRule(idx, {
                          conceptId: v === "all" ? null : Number(v),
                        })
                      }
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          {t(
                            "assessmentBuilder.randomAllConcepts",
                            undefined,
                            "كل مفاهيم الدورة",
                          )}
                        </SelectItem>
                        {concepts.map((cn) => (
                          <SelectItem
                            key={cn.conceptId}
                            value={String(cn.conceptId)}
                          >
                            {cn.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Difficulty */}
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium text-[var(--color-text-secondary)]">
                      {t(
                        "assessmentBuilder.randomDifficultyLabel",
                        undefined,
                        "الصعوبة (اختياري)",
                      )}
                    </label>
                    <Select
                      value={rule.difficulty ?? "all"}
                      disabled={disabled}
                      onValueChange={(v) =>
                        handleUpdateRule(idx, {
                          difficulty:
                            v === "all" ? null : (v as QuestionDifficulty),
                        })
                      }
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          {t(
                            "assessmentBuilder.fixedAllDifficulties",
                            undefined,
                            "كل المستويات",
                          )}
                        </SelectItem>
                        {(
                          Object.keys(DIFFICULTY_LABELS) as QuestionDifficulty[]
                        ).map((k) => (
                          <SelectItem key={k} value={k}>
                            {getDifficultyLabel(k, t)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Question Type */}
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium text-[var(--color-text-secondary)]">
                      {t(
                        "assessmentBuilder.randomTypeLabel",
                        undefined,
                        "النوع (اختياري)",
                      )}
                    </label>
                    <Select
                      value={rule.questionType ?? "all"}
                      disabled={disabled}
                      onValueChange={(v) =>
                        handleUpdateRule(idx, {
                          questionType:
                            v === "all" ? null : (v as QuestionBankType),
                        })
                      }
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          {t(
                            "assessmentBuilder.fixedAllTypes",
                            undefined,
                            "كل الأنواع",
                          )}
                        </SelectItem>
                        {(Object.keys(TYPE_LABELS) as QuestionBankType[]).map(
                          (k) => (
                            <SelectItem key={k} value={k}>
                              {getQuestionTypeLabel(k, t)}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Question Count & Points per question */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-medium text-[var(--color-text-secondary)]">
                        {t("assessmentBuilder.randomCountLabel", undefined, "العدد")}
                      </label>
                      <Input
                        type="number"
                        min={1}
                        max={200}
                        step={1}
                        disabled={disabled}
                        value={rule.questionCount > 0 ? rule.questionCount : ""}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          const num = raw === "" ? 0 : Number(raw);
                          handleUpdateRule(idx, {
                            questionCount: Number.isFinite(num) ? num : 0,
                          });
                        }}
                        className={`h-9 text-xs ${countInvalid ? "border-red-500" : ""}`}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-medium text-[var(--color-text-secondary)]">
                        {t("assessmentBuilder.randomPointsLabel", undefined, "الدرجة")}
                      </label>
                      <Input
                        type="number"
                        min={0.5}
                        max={1000}
                        step={0.5}
                        disabled={disabled}
                        value={
                          rule.pointsPerQuestion > 0
                            ? rule.pointsPerQuestion
                            : ""
                        }
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          const num = raw === "" ? 0 : Number(raw);
                          handleUpdateRule(idx, {
                            pointsPerQuestion: Number.isFinite(num) ? num : 0,
                          });
                        }}
                        className={`h-9 text-xs ${pointsInvalid ? "border-red-500" : ""}`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
