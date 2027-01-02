"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Input,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@/components/ui";
import { useQuestionBank } from "@/hooks/use-question-bank";
import { DIFFICULTY_LABELS, TYPE_LABELS } from "@/lib/question-bank/form-schema";
import type { FixedQuestionItemInput } from "@/lib/validators/assessment-schema";
import type {
  AuthorQuestionView,
  QuestionBankType,
  QuestionDifficulty,
} from "@/types/question-bank";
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

interface QuestionMeta {
  id: number;
  prompt: string;
  type: QuestionBankType;
  difficulty: QuestionDifficulty;
  defaultPoints: number;
}

interface FixedQuestionsPickerProps {
  courseId: number;
  value: FixedQuestionItemInput[];
  onChange: (next: FixedQuestionItemInput[]) => void;
  disabled?: boolean;
  error?: string;
}

function reindexFixedQuestions(
  items: FixedQuestionItemInput[],
): FixedQuestionItemInput[] {
  return items.map((item, idx) => ({
    ...item,
    orderIndex: idx + 1,
  }));
}

export function FixedQuestionsPicker({
  courseId,
  value,
  onChange,
  disabled = false,
  error,
}: FixedQuestionsPickerProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("");
  const [page, setPage] = useState(1);

  const [detailsById, setDetailsById] = useState<Record<number, QuestionMeta>>(
    {},
  );
  const attemptedFetchRef = useRef<Set<number>>(new Set());

  const {
    data,
    loading,
    error: fetchError,
    refetch,
  } = useQuestionBank({
    courseId: courseId > 0 ? courseId : undefined,
    isActive: true,
    type: typeFilter || undefined,
    difficulty: difficultyFilter || undefined,
    search: search.trim() || undefined,
    page,
    pageSize: 10,
  });

  // Cache question metadata from the current page
  useEffect(() => {
    if (!data?.items?.length) return;
    setDetailsById((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const q of data.items) {
        if (!next[q.id]) {
          next[q.id] = {
            id: q.id,
            prompt: q.prompt,
            type: q.type,
            difficulty: q.difficulty,
            defaultPoints: q.defaultPoints,
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [data]);

  // Fetch metadata for any selected fixedQuestions not in cache
  useEffect(() => {
    const missingIds = value
      .map((item) => item.questionId)
      .filter(
        (id) => !detailsById[id] && !attemptedFetchRef.current.has(id),
      );

    if (missingIds.length === 0) return;

    let cancelled = false;
    for (const id of missingIds) {
      attemptedFetchRef.current.add(id);
    }

    async function fetchMissing() {
      const results = await Promise.all(
        missingIds.map(async (id) => {
          try {
            const res = await fetch(`/api/instructor/questions/${id}`, {
              credentials: "include",
            });
            if (!res.ok) return null;
            const json = await res.json();
            if (json?.success && json?.data) {
              const q = json.data as AuthorQuestionView;
              return {
                id: q.id,
                prompt: q.prompt,
                type: q.type,
                difficulty: q.difficulty,
                defaultPoints: q.defaultPoints,
              } satisfies QuestionMeta;
            }
            return null;
          } catch {
            return null;
          }
        }),
      );

      if (cancelled) return;
      setDetailsById((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const meta of results) {
          if (meta && !next[meta.id]) {
            next[meta.id] = meta;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }

    void fetchMissing();
    return () => {
      cancelled = true;
    };
  }, [value, detailsById]);

  const selectedIds = useMemo(
    () => new Set(value.map((item) => item.questionId)),
    [value],
  );

  const handleAdd = (q: QuestionMeta) => {
    if (disabled || selectedIds.has(q.id)) return;
    const next = reindexFixedQuestions([
      ...value,
      {
        questionId: q.id,
        orderIndex: value.length + 1,
        points: q.defaultPoints > 0 ? q.defaultPoints : 1,
      },
    ]);
    onChange(next);
  };

  const handleRemove = (questionId: number) => {
    if (disabled) return;
    const next = reindexFixedQuestions(
      value.filter((item) => item.questionId !== questionId),
    );
    onChange(next);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    if (disabled) return;
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const copy = [...value];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(reindexFixedQuestions(copy));
  };

  const handlePointsChange = (questionId: number, raw: string) => {
    if (disabled) return;
    const parsed = raw.trim() === "" ? 0 : Number(raw);
    const nextPoints = Number.isFinite(parsed) ? parsed : 0;
    onChange(
      value.map((item) =>
        item.questionId === questionId ? { ...item, points: nextPoints } : item,
      ),
    );
  };

  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="flex flex-col gap-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            {t("assessmentBuilder.fixedTitle", undefined, "الأسئلة الثابتة")}
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t(
              "assessmentBuilder.fixedSubtitle",
              undefined,
              "اختر الأسئلة النشطة من بنك أسئلة الدورة وحدد ترتيبها ودرجة كل سؤال",
            )}
          </p>
        </div>
        <Badge variant="secondary">
          {t(
            "assessmentBuilder.fixedSelectedBadge",
            { count: value.length },
            `المختارة: ${value.length}`,
          )}
        </Badge>
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {/* ── Selected questions ── */}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-[var(--color-text)]">
          {t(
            "assessmentBuilder.fixedSelectedHeading",
            { count: value.length },
            `الأسئلة المختارة (${value.length})`,
          )}
        </h3>
        {value.length === 0 ? (
          <p className="rounded-md border border-dashed border-[var(--color-border)] p-3 text-center text-xs text-[var(--color-text-muted)]">
            {t(
              "assessmentBuilder.fixedEmptySelected",
              undefined,
              "لم تتم إضافة أسئلة ثابتة بعد.",
            )}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {value.map((item, idx) => {
              const meta = detailsById[item.questionId];
              const pointsInvalid =
                !Number.isFinite(item.points) ||
                item.points <= 0 ||
                item.points > 1000;

              return (
                <div
                  key={item.questionId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <span className="mt-0.5 text-xs font-semibold text-[var(--color-text-muted)]">
                      {item.orderIndex}.
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--color-text)]">
                        {meta
                          ? meta.prompt
                          : t(
                              "assessmentBuilder.fixedFallbackPrompt",
                              { id: item.questionId },
                              `سؤال #${item.questionId}`,
                            )}
                      </p>
                      {meta && (
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                          <span>{getQuestionTypeLabel(meta.type, t)}</span>
                          <span>•</span>
                          <span>{getDifficultyLabel(meta.difficulty, t)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                      {t("assessmentBuilder.fixedPointsLabel", undefined, "الدرجة")}
                      <Input
                        type="number"
                        min={0.5}
                        max={1000}
                        step={0.5}
                        disabled={disabled}
                        value={item.points > 0 ? item.points : ""}
                        onChange={(e) =>
                          handlePointsChange(item.questionId, e.target.value)
                        }
                        className={`h-8 w-20 text-xs ${pointsInvalid ? "border-red-500" : ""}`}
                      />
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={disabled || idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      aria-label={t(
                        "assessmentBuilder.fixedMoveUpAria",
                        undefined,
                        "تحريك للأعلى",
                      )}
                    >
                      ↑
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={disabled || idx === value.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      aria-label={t(
                        "assessmentBuilder.fixedMoveDownAria",
                        undefined,
                        "تحريك للأسفل",
                      )}
                    >
                      ↓
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={disabled}
                      onClick={() => handleRemove(item.questionId)}
                    >
                      {t("assessmentBuilder.fixedRemoveBtn", undefined, "إزالة")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Available course questions ── */}
      <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-4">
        <h3 className="text-sm font-medium text-[var(--color-text)]">
          {t(
            "assessmentBuilder.fixedBankHeading",
            undefined,
            "بنك أسئلة الدورة (النشطة)",
          )}
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="text"
            placeholder={t(
              "assessmentBuilder.fixedSearchPlaceholder",
              undefined,
              "بحث في نص السؤال…",
            )}
            value={search}
            disabled={disabled}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="h-9 w-56"
          />
          <Select
            value={typeFilter || "all"}
            disabled={disabled}
            onValueChange={(v) => {
              setTypeFilter(v === "all" ? "" : v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-40">
              <SelectValue
                placeholder={t(
                  "assessmentBuilder.fixedTypePlaceholder",
                  undefined,
                  "النوع",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t("assessmentBuilder.fixedAllTypes", undefined, "كل الأنواع")}
              </SelectItem>
              {(Object.keys(TYPE_LABELS) as QuestionBankType[]).map((k) => (
                <SelectItem key={k} value={k}>
                  {getQuestionTypeLabel(k, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={difficultyFilter || "all"}
            disabled={disabled}
            onValueChange={(v) => {
              setDifficultyFilter(v === "all" ? "" : v);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-36">
              <SelectValue
                placeholder={t(
                  "assessmentBuilder.fixedDifficultyPlaceholder",
                  undefined,
                  "الصعوبة",
                )}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t(
                  "assessmentBuilder.fixedAllDifficulties",
                  undefined,
                  "كل المستويات",
                )}
              </SelectItem>
              {(Object.keys(DIFFICULTY_LABELS) as QuestionDifficulty[]).map(
                (k) => (
                  <SelectItem key={k} value={k}>
                    {getDifficultyLabel(k, t)}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : fetchError ? (
          <div className="flex items-center justify-between rounded-md border border-red-500/30 bg-red-500/5 p-3">
            <span className="text-xs text-red-400">
              {t(
                "assessmentBuilder.fixedLoadError",
                undefined,
                "تعذّر تحميل أسئلة الدورة",
              )}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={refetch}>
              {t("assessmentBuilder.retry", undefined, "إعادة المحاولة")}
            </Button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">
            {t(
              "assessmentBuilder.fixedEmptyBank",
              undefined,
              "لا توجد أسئلة نشطة مطابقة في هذه الدورة.",
            )}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {data.items.map((q) => {
              const isSelected = selectedIds.has(q.id);
              return (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-[var(--color-border)] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-[var(--color-text)]">
                      {q.prompt}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                      <span>{getQuestionTypeLabel(q.type, t)}</span>
                      <span>•</span>
                      <span>{getDifficultyLabel(q.difficulty, t)}</span>
                      <span>•</span>
                      <span>
                        {t(
                          "assessmentBuilder.fixedDefaultPoints",
                          { points: q.defaultPoints },
                          `الدرجة الافتراضية: ${q.defaultPoints}`,
                        )}
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant={isSelected ? "danger" : "outline"}
                    size="sm"
                    disabled={disabled}
                    onClick={() =>
                      isSelected
                        ? handleRemove(q.id)
                        : handleAdd({
                            id: q.id,
                            prompt: q.prompt,
                            type: q.type,
                            difficulty: q.difficulty,
                            defaultPoints: q.defaultPoints,
                          })
                    }
                  >
                    {isSelected
                      ? t("assessmentBuilder.fixedRemoveBtn", undefined, "إزالة")
                      : t("assessmentBuilder.fixedAddBtn", undefined, "إضافة")}
                  </Button>
                </div>
              );
            })}

            {totalPages > 1 && (
              <Pagination className="mt-2">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1}
                    />
                  </PaginationItem>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (p) => (
                      <PaginationItem key={p}>
                        <PaginationLink
                          isActive={p === page}
                          onClick={() => setPage(p)}
                        >
                          {p}
                        </PaginationLink>
                      </PaginationItem>
                    ),
                  )}
                  <PaginationItem>
                    <PaginationNext
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={page >= totalPages}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
