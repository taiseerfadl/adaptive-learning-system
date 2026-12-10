"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { Breadcrumbs, PageHeader } from "@/components/layout";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
} from "@/components/ui";

export default function StudentProgressPage() {
  const [journey, setJourney] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/student/progress", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setJourney(json.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 font-sans">
      <Breadcrumbs
        items={[
          { label: "الطالب", href: "/student" },
          { label: "سجل الرحلة التعليمية" },
        ]}
      />
      <PageHeader
        title="سجل الرحلة التعليمية والتكيف"
        description="تتبع تقدمك التراكمي، المهارات المتقنة، نتائج الاختبارات، وقرارات التكيف الذكي."
      />

      {loading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm">
            جاري تحميل سجل الرحلة التعليمية...
          </CardContent>
        </Card>
      ) : !journey ? (
        <Card>
          <CardContent className="p-8 text-center text-sm">
            لا توجد بيانات رحلة تعليمية مسجلة حتى الآن.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">الدورات المسجلة</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">
                {journey.enrollments?.length ?? 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">الدروس المكتملة</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">
                {journey.lessonProgresses?.filter((l: any) => l.status === "COMPLETED").length ?? 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">المهارات المتقنة</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">
                {journey.masteries?.filter((m: any) => m.pKnown >= 0.8).length ?? 0}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">الوقت المستغرق</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-bold">
                {Math.round((journey.totalTimeSpentSeconds ?? 0) / 60)} دقيقة
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">تطور إتقان المهارات (BKT)</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {(journey.masteries || []).map((m: any) => (
                <Badge key={m.conceptId} variant="outline">
                  {m.conceptName}: {m.masteryPercentage}% ({m.status})
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">سجل قرارات التكيف وتوصيات Gemini</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(journey.adaptiveEvents || []).map((ev: any) => (
                <div key={ev.id} className="rounded-md border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {ev.course?.title} — {ev.lesson?.title || "نشاط"}
                    </span>
                    <div className="flex gap-2">
                      <Badge>{ev.ruleAction}</Badge>
                      <Badge variant="secondary">{ev.geminiStatus}</Badge>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                    {ev.ruleReason}
                  </p>
                  {ev.geminiContent?.nextStepRecommendation && (
                    <p className="mt-1 text-xs">
                      <strong>توصية Gemini:</strong>{" "}
                      {ev.geminiContent.nextStepRecommendation}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
