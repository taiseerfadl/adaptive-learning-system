"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";
import { formatCourseDate } from "@/stores/instructor-store";

interface NotificationItem {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  href: string;
  createdAt: string;
  type: "enrollment" | "course";
}

const READ_STORAGE_KEY = "instructor_read_notifications_v1";

export default function InstructorNotificationsPage() {
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(READ_STORAGE_KEY);
      if (saved) setReadIds(JSON.parse(saved));
    } catch {
      // Ignore invalid localStorage
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await instructorFetch("/api/notifications");
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(
            data.message ||
              (isEn ? "Unable to load notifications." : "تعذر تحميل الإشعارات."),
          );
        }

        if (!cancelled) {
          setItems(data.data?.notifications ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isEn
                ? "Unable to load notifications."
                : "تعذر تحميل الإشعارات.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [isEn]);

  function handleMarkAllRead() {
    const allIds = items.map((item) => item.id);
    setReadIds(allIds);
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(allIds));
    } catch {
      // Ignore storage error
    }
  }

  function handleMarkOneRead(id: string) {
    if (readIds.includes(id)) return;
    const next = [...readIds, id];
    setReadIds(next);
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Notifications" : "الإشعارات"}
        description={
          isEn
            ? "Alerts for student enrollments, pending requests, and course activity."
            : "تنبيهات تسجيل الطلاب وطلبات الالتحاق وحالة الدورات التعليمية."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Notifications" : "الإشعارات" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <InstructorBackButton fallbackHref="/instructor" />
            <Button
              type="button"
              variant="outline"
              onClick={handleMarkAllRead}
              disabled={items.length === 0}
              className="gap-2"
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Mark All as Read" : "تحديد الكل كمقروء"}</span>
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500"
        >
          {error}
        </div>
      )}

      {loading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={isEn ? "No notifications right now" : "لا توجد إشعارات حاليًا"}
          description={
            isEn
              ? "Notifications will appear here automatically when students enroll or submit requests."
              : "ستظهر الإشعارات هنا تلقائيًا عند تسجيل الطلاب أو وصول طلبات التحاق جديدة."
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="divide-y divide-[var(--color-border)] p-0">
            {items.map((item) => {
              const isRead = readIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center ${
                    isRead
                      ? "opacity-75"
                      : "bg-[var(--color-primary)]/5"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--color-text)]">
                        {isEn ? item.titleEn : item.titleAr}
                      </span>
                      {!isRead && (
                        <Badge variant="default">
                          {isEn ? "New" : "جديد"}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-[var(--color-text-secondary)]">
                      {isEn ? item.bodyEn : item.bodyAr}
                    </p>
                    <p className="text-xs tabular-nums text-[var(--color-text-muted)]">
                      {formatCourseDate(item.createdAt, locale)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      onClick={() => handleMarkOneRead(item.id)}
                    >
                      <Link href={item.href}>
                        {isEn ? "View" : "عرض"}
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
