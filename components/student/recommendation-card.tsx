"use client";

import * as React from "react";
import Link from "next/link";
import { Sparkles, ArrowLeft } from "lucide-react";
import { Skeleton, Badge, Button } from "@/components/ui";
import type { StudentRecommendationItem } from "@/services/student-service";

interface RecommendationCardProps extends React.HTMLAttributes<HTMLDivElement> {
  recommendations?: StudentRecommendationItem[];
  loading?: boolean;
}

export function RecommendationCard({
  recommendations,
  loading = false,
  className,
  ...props
}: RecommendationCardProps) {
  if (loading) {
    return (
      <div className="space-y-3" {...props}>
        <Skeleton className="h-28 w-full rounded-lg" />
      </div>
    );
  }

  if (!recommendations || recommendations.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--color-border)] p-6 text-center" {...props}>
        <Sparkles className="mx-auto mb-2 h-8 w-8 text-[var(--color-text-secondary)] opacity-50" />
        <p className="text-sm font-medium text-[var(--color-text)]">
          أنت تسير في المسار الصحيح!
        </p>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          سيقوم المحرك التكيفي ومساعد Gemini بتقديم توصيات مخصصة لك وفق مستوى إتقانك.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3" {...props}>
      {recommendations.map((rec) => (
        <div
          key={rec.id}
          className="relative overflow-hidden rounded-lg border border-blue-500/20 bg-gradient-to-br from-blue-500/5 via-[var(--color-bg-surface)] to-purple-500/5 p-4 transition-all hover:border-blue-500/40"
        >
          <div className="mb-2 flex items-center justify-between">
            <Badge className="bg-blue-600 text-[10px] text-white">
              <Sparkles className="mr-1 h-3 w-3 inline" />
              {rec.badgeArabic}
            </Badge>
          </div>
          <h4 className="text-sm font-bold text-[var(--color-text)]">
            {rec.title}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            {rec.description}
          </p>
          <div className="mt-3 flex justify-end">
            <Button asChild size="sm" variant="default" className="gap-1 text-xs">
              <Link href={rec.actionHref}>
                <span>{rec.actionText}</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
