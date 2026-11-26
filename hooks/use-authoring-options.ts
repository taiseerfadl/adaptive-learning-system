"use client";

import { useState, useEffect } from "react";

export interface AuthoringConcept {
  conceptId: number;
  name: string;
}

export interface AuthoringCourse {
  courseId: number;
  title: string;
  concepts: AuthoringConcept[];
}

export interface UseAuthoringOptionsReturn {
  courses: AuthoringCourse[];
  loading: boolean;
  error: boolean;
  statusCode: number | null;
}

export function useAuthoringOptions(): UseAuthoringOptionsReturn {
  const [courses, setCourses] = useState<AuthoringCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [statusCode, setStatusCode] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchOptions() {
      setLoading(true);
      setError(false);
      setStatusCode(null);

      try {
        const res = await fetch(
          "/api/instructor/questions/authoring-options",
          { credentials: "include" },
        );

        if (cancelled) return;
        setStatusCode(res.status);

        if (!res.ok) {
          setError(true);
          setCourses([]);
          return;
        }

        const json = await res.json();
        if (cancelled) return;

        if (json?.success && Array.isArray(json?.data?.courses)) {
          setCourses(json.data.courses as AuthoringCourse[]);
        } else {
          setError(true);
          setCourses([]);
        }
      } catch {
        if (cancelled) return;
        setError(true);
        setCourses([]);
        setStatusCode(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchOptions();
    return () => { cancelled = true; };
  }, []);

  return { courses, loading, error, statusCode };
}
