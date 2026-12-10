"use client";

import { useState, useEffect, useCallback } from "react";
import type { QuestionSummary } from "@/types/question-bank";

export interface QuestionListFiltersInput {
  type?: string;
  difficulty?: string;
  bloomLevel?: string;
  courseId?: number;
  conceptId?: number;
  isActive?: boolean;
  search?: string;
  includeArchived?: boolean;
  page?: number;
  pageSize?: number;
}

export interface QuestionListResult {
  items: QuestionSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface UseQuestionBankReturn {
  data: QuestionListResult | null;
  loading: boolean;
  /** true when a network or parse error occurred (not 401/403) */
  error: boolean;
  statusCode: number | null;
  refetch: () => void;
}

export function useQuestionBank(
  filters: QuestionListFiltersInput,
): UseQuestionBankReturn {
  const [data, setData] = useState<QuestionListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [tick, setTick] = useState(0);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      setLoading(true);
      setError(false);
      setStatusCode(null);

      try {
        const params = new URLSearchParams();
        if (filters.type) params.set("type", filters.type);
        if (filters.difficulty) params.set("difficulty", filters.difficulty);
        if (filters.bloomLevel) params.set("bloomLevel", filters.bloomLevel);
        if (filters.courseId != null)
          params.set("courseId", String(filters.courseId));
        if (filters.conceptId != null)
          params.set("conceptId", String(filters.conceptId));
        if (filters.isActive !== undefined)
          params.set("isActive", String(filters.isActive));
        if (filters.search) params.set("search", filters.search);
        if (filters.includeArchived)
          params.set("includeArchived", "true");
        if (filters.page != null)
          params.set("page", String(filters.page));
        if (filters.pageSize != null)
          params.set("pageSize", String(filters.pageSize));

        const url = `/api/instructor/questions?${params.toString()}`;
        const res = await fetch(url, { credentials: "include" });

        if (cancelled) return;

        setStatusCode(res.status);

        if (res.status === 401 || res.status === 403) {
          setData(null);
          setLoading(false);
          return;
        }

        if (!res.ok) {
          // Don't expose server error text
          setError(true);
          setData(null);
          setLoading(false);
          return;
        }

        const json = await res.json();
        if (cancelled) return;

        if (json?.success && json?.data) {
          setData(json.data as QuestionListResult);
        } else {
          setError(true);
          setData(null);
        }
      } catch {
        if (cancelled) return;
        setError(true);
        setData(null);
        setStatusCode(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchData();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filters.type,
    filters.difficulty,
    filters.bloomLevel,
    filters.courseId,
    filters.conceptId,
    filters.isActive,
    filters.search,
    filters.includeArchived,
    filters.page,
    filters.pageSize,
    tick,
  ]);

  return { data, loading, error, statusCode, refetch };
}
