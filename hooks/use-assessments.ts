"use client";

import { useState, useEffect, useCallback } from "react";
import type { AssessmentSummary } from "@/services/assessment-service";

export interface AssessmentListFiltersInput {
  courseId?: number;
  type?: string;
  isPublished?: boolean;
  includeDeleted?: boolean;
  page?: number;
  pageSize?: number;
}

export interface AssessmentListResult {
  items: AssessmentSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface UseAssessmentsReturn {
  data: AssessmentListResult | null;
  loading: boolean;
  /** true when a network or non-auth error occurred */
  error: boolean;
  statusCode: number | null;
  refetch: () => void;
}

export function useAssessments(
  filters: AssessmentListFiltersInput,
): UseAssessmentsReturn {
  const [data, setData] = useState<AssessmentListResult | null>(null);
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
        if (filters.courseId != null)
          params.set("courseId", String(filters.courseId));
        if (filters.type) params.set("type", filters.type);
        if (filters.isPublished !== undefined)
          params.set("isPublished", String(filters.isPublished));
        if (filters.includeDeleted) params.set("includeDeleted", "true");
        if (filters.page != null) params.set("page", String(filters.page));
        if (filters.pageSize != null)
          params.set("pageSize", String(filters.pageSize));

        const url = `/api/instructor/assessments?${params.toString()}`;
        const res = await fetch(url, { credentials: "include" });

        if (cancelled) return;
        setStatusCode(res.status);

        if (res.status === 401 || res.status === 403) {
          setData(null);
          setLoading(false);
          return;
        }

        if (!res.ok) {
          setError(true);
          setData(null);
          setLoading(false);
          return;
        }

        const json = await res.json();
        if (cancelled) return;

        if (json?.success && json?.data) {
          setData(json.data as AssessmentListResult);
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
  }, [
    filters.courseId,
    filters.type,
    filters.isPublished,
    filters.includeDeleted,
    filters.page,
    filters.pageSize,
    tick,
  ]);

  return { data, loading, error, statusCode, refetch };
}
