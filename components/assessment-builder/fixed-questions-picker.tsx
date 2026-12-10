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
            الأسئلة الثابتة
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            اختر الأسئلة النشطة من بنك أسئلة الدورة وحدد ترتيبها ودرجة كل سؤال
          </p>
        </div>
        <Badge variant="secondary">المختارة: {value.length}</Badge>
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {/* ── Selected questions ── */}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-[var(--color-text)]">
          الأسئلة المختارة ({value.length})
        </h3>
        {value.length === 0 ? (
          <p className="rounded-md border border-dashed border-[var(--color-border)] p-3 text-center text-xs text-[var(--color-text-muted)]">
            لم تتم إضافة أسئلة ثابتة بعد.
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
                        {meta ? meta.prompt : `سؤال #${item.questionId}`}
                      </p>
                      {meta && (
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
                          <span>{TYPE_LABELS[meta.type] ?? meta.type}</span>
                          <span>•</span>
                          <span>
                            {DIFFICULTY_LABELS[meta.difficulty] ??
                              meta.difficulty}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                      الدرجة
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
                      aria-label="تحريك للأعلى"
                    >
                      ↑
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={disabled || idx === value.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      aria-label="تحريك للأسفل"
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
                      إزالة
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
          بنك أسئلة الدورة (النشطة)
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="text"
            placeholder="بحث في نص السؤال…"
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
              <SelectValue placeholder="النوع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الأنواع</SelectItem>
              {Object.entries(TYPE_LABELS).map(([k, label]) => (
                <SelectItem key={k} value={k}>
                  {label}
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
              <SelectValue placeholder="الصعوبة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل المستويات</SelectItem>
              {Object.entries(DIFFICULTY_LABELS).map(([k, label]) => (
                <SelectItem key={k} value={k}>
                  {label}
                </SelectItem>
              ))}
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
              تعذّر تحميل أسئلة الدورة
            </span>
            <Button type="button" variant="outline" size="sm" onClick={refetch}>
              إعادة المحاولة
            </Button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">
            لا توجد أسئلة نشطة مطابقة في هذه الدورة.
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
                      <span>{TYPE_LABELS[q.type] ?? q.type}</span>
                      <span>•</span>
                      <span>
                        {DIFFICULTY_LABELS[q.difficulty] ?? q.difficulty}
                      </span>
                      <span>•</span>
                      <span>الدرجة الافتراضية: {q.defaultPoints}</span>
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
                    {isSelected ? "إزالة" : "إضافة"}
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
