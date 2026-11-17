"use client";

import * as React from "react";
import { BookOpen, TrendingUp, Award, CheckCircle2 } from "lucide-react";
import { Card, Progress, Skeleton } from "@/components/ui";
import type { StudentDashboardStatsData } from "@/services/student-service";

interface StudentDashboardStatsProps extends React.HTMLAttributes<HTMLDivElement> {
  stats?: StudentDashboardStatsData;
  loading?: boolean;
}

export function StudentDashboardStats({
  stats,
  loading = false,
  className,
  ...props
}: StudentDashboardStatsProps) {
  if (loading || !stats) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" {...props}>
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="p-4 sm:p-5">
            <Skeleton className="mb-2 h-4 w-24" />
            <Skeleton className="h-8 w-16" />
          </Card>
        ))}
      </div>
    );
  }

  const items = [
    {
      title: "الدورات المسجلة",
      value: stats.totalCourses,
      subtitle: `${stats.inProgressCourses} قيد التعلم`,
      icon: BookOpen,
      color: "text-blue-500 bg-blue-500/10",
    },
    {
      title: "متوسط الإنجاز",
      value: `${stats.averageCompletion}%`,
      subtitle: `${stats.completedCourses} مكتملة`,
      progress: stats.averageCompletion,
      icon: TrendingUp,
      color: "text-emerald-500 bg-emerald-500/10",
    },
    {
      title: "نقاط التعلم",
      value: stats.progressPoints,
      subtitle: "نقطة تفاعل وإنجاز",
      icon: Award,
      color: "text-amber-500 bg-amber-500/10",
    },
    {
      title: "المهارات المتقنة",
      value: stats.masteredSkillsCount,
      subtitle: "وفق معايير إتقان BKT",
      icon: CheckCircle2,
      color: "text-purple-500 bg-purple-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" {...props}>
      {items.map((item, index) => {
        const Icon = item.icon;
        return (
          <Card
            key={index}
            className="flex flex-col justify-between p-4 transition-all hover:border-[var(--color-border-strong)] sm:p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--color-text-secondary)] sm:text-sm">
                {item.title}
              </span>
              <div className={`rounded-lg p-2 ${item.color}`}>
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-xl font-bold tracking-tight text-[var(--color-text)] sm:text-2xl">
                {item.value}
              </div>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                {item.subtitle}
              </p>
              {typeof item.progress === "number" && (
                <div className="mt-3">
                  <Progress value={item.progress} className="h-1.5" />
                </div>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
