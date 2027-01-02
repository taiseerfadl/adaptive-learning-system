"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import {
  StudentDashboardStats,
  RecentCourses,
  LearningPath,
  UpcomingAssessments,
  RecommendationCard,
  StudyPlan,
  SkillTree,
} from "@/components/student";
import { Breadcrumbs, PageHeader } from "@/components/layout";
import { Card, Button } from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { RefreshCw, AlertCircle } from "lucide-react";
import type { StudentDashboardResponse } from "@/services/student-service";

export default function StudentDashboardPage() {
  const { t } = useLanguage();
  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/student/dashboard", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });

      if (!res.ok) {
        throw new Error(`Failed to load student dashboard: ${res.statusText}`);
      }

      const json = await res.json();
      if (json.success && json.data) {
        setDashboardData(json.data);
      } else {
        throw new Error(json.message || "Invalid data format received");
      }
    } catch (err: any) {
      console.error("DASHBOARD_FETCH_ERROR:", err);
      setError(err?.message || "حدث خطأ أثناء تحميل بيانات لوحة التعلم.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDashboard();
  }, []);

  const studentName = dashboardData?.student?.name ? ` ${dashboardData.student.name}` : "";

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: t("roles.student", undefined, "الطالب"), href: "/student" },
          { label: t("nav.dashboard", undefined, "لوحة التحكم") },
        ]}
      />

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <PageHeader
          title={`مرحباً بك${studentName} 👋`}
          description={t(
            "studentDashboard.description",
            undefined,
            "تابع دوراتك وتقدمك ومسارك التعليمي التكيفي المدعوم بالذكاء الاصطناعي.",
          )}
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => void fetchDashboard()}
          disabled={loading}
          className="self-start gap-1.5 sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>تحديث البيانات</span>
        </Button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-600 dark:text-red-400 sm:text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => void fetchDashboard()}>
            إعادة المحاولة
          </Button>
        </div>
      )}

      {/* 1. Dashboard Key Statistics */}
      <StudentDashboardStats stats={dashboardData?.stats} loading={loading} />

      {/* 2. Main Grid Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Left Column (2/3 width) */}
        <div className="space-y-5 xl:col-span-2">
          {/* Recent Courses */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-lg font-bold text-[var(--color-text)]">
              {t("studentDashboard.recentCourses", undefined, "متابعة التعلم")}
            </h2>
            <RecentCourses courses={dashboardData?.recentCourses} loading={loading} />
          </Card>

          {/* Adaptive Learning Path */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-lg font-bold text-[var(--color-text)]">
              {t("studentDashboard.learningPath", undefined, "المسار التعليمي التكيفي")}
            </h2>
            <LearningPath path={dashboardData?.learningPath} loading={loading} />
          </Card>

          {/* Skill Tree / BKT Mastery */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-lg font-bold text-[var(--color-text)]">
              {t("studentDashboard.skillTree", undefined, "شجرة المفاهيم والمهارات")}
            </h2>
            <SkillTree skills={dashboardData?.skillTree} loading={loading} />
          </Card>
        </div>

        {/* Right Column (1/3 width) */}
        <div className="space-y-5">
          {/* Upcoming Assessments */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-lg font-bold text-[var(--color-text)]">
              {t("studentDashboard.upcomingAssessments", undefined, "الاختبارات القادمة")}
            </h2>
            <UpcomingAssessments
              assessments={dashboardData?.upcomingAssessments}
              loading={loading}
            />
          </Card>

          {/* Intelligent Recommendations */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-lg font-bold text-[var(--color-text)]">
              {t("studentDashboard.recommendations", undefined, "توصيات تكيفية لك")}
            </h2>
            <RecommendationCard
              recommendations={dashboardData?.recommendations}
              loading={loading}
            />
          </Card>

          {/* Structured Study Plan */}
          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-lg font-bold text-[var(--color-text)]">
              {t("studentDashboard.studyPlan", undefined, "خطة الدراسة المقترحة")}
            </h2>
            <StudyPlan tasks={dashboardData?.studyPlan} loading={loading} />
          </Card>
        </div>
      </div>
    </div>
  );
}
