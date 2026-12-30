"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/context/language-context";

export interface SectionTab {
  label: string;
  href: string;
  icon?: LucideIcon;
  /** إذا كان true، يطابق المسار تمامًا فقط (مع غياب معامل tab) */
  exact?: boolean;
  /** مسارات إضافية تُبقي هذا التبويب نشطًا (مثل صفحات التفاصيل والتعديل) */
  matchPrefixes?: string[];
}

interface SectionNavProps {
  /** عنوان القسم الظاهر أعلى شريط التنقل الداخلي */
  title: string;
  /** وصف موجز لوظيفة القسم */
  description?: string;
  /** تبويبات التنقل الخاصة بالقسم */
  tabs: SectionTab[];
  /** إجراءات اختيارية تظهر في نهاية ترويسة القسم */
  actions?: React.ReactNode;
  className?: string;
}

function isSectionTabActive(
  pathname: string,
  currentTab: string | null,
  tab: SectionTab,
): boolean {
  const [basePath, queryString] = tab.href.split("?");
  const targetTab = queryString ? new URLSearchParams(queryString).get("tab") : null;

  if (targetTab) {
    return pathname === basePath && currentTab === targetTab;
  }

  if (tab.exact) {
    if (pathname === basePath && !currentTab) return true;
  } else if (
    (pathname === basePath && !currentTab) ||
    pathname.startsWith(`${basePath}/`)
  ) {
    return true;
  }

  if (tab.matchPrefixes?.length) {
    return tab.matchPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
  }

  return false;
}

function SectionNavTabsList({ tabs }: { tabs: SectionTab[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab");

  return (
    <nav
      className="flex gap-1 border-b border-[var(--color-border)] pb-0"
      role="tablist"
    >
      {tabs.map((tab) => {
        const active = isSectionTabActive(pathname, currentTab, tab);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            role="tab"
            aria-selected={active}
            className={cn(
              "relative flex items-center gap-2 whitespace-nowrap rounded-t-xl px-4 py-3 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
              active
                ? "bg-[var(--color-primary-soft)]/70 font-semibold text-[var(--color-primary-500)] after:absolute after:bottom-0 after:start-2 after:end-2 after:h-0.5 after:rounded-full after:bg-[var(--color-primary-500)] after:content-['']"
                : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]",
            )}
          >
            {Icon && (
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-[var(--color-primary-500)]" : "text-current",
                )}
                aria-hidden="true"
              />
            )}
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * SectionNav — شريط التنقل الداخلي الموحد لكل قسم من أقسام المؤسسة.
 * يجمع عنوان القسم، وصفه، الإجراءات، والتبويبات المرتبطة به في حاوية واحدة متناسقة.
 */
function SectionNav({
  title,
  description,
  tabs,
  actions,
  className,
}: SectionNavProps) {
  const { dir } = useLanguage();

  return (
    <section
      dir={dir}
      className={cn(
        "overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]",
        className,
      )}
    >
      <div className="flex flex-col gap-3 px-5 pt-5 pb-0 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-xl font-bold leading-tight text-[var(--color-text)] sm:text-2xl">
            {title}
          </h1>
          {description && (
            <p className="max-w-3xl text-sm leading-relaxed text-[var(--color-text-muted)]">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="mt-1 flex shrink-0 items-center gap-2.5">{actions}</div>
        )}
      </div>

      {tabs.length > 0 && (
        <div className="mt-4 overflow-x-auto px-5 sm:px-6">
          <React.Suspense
            fallback={
              <div className="flex gap-2 border-b border-[var(--color-border)] pb-3">
                {tabs.map((tab) => (
                  <span
                    key={tab.href}
                    className="px-4 py-1.5 text-sm font-medium text-[var(--color-text-muted)]"
                  >
                    {tab.label}
                  </span>
                ))}
              </div>
            }
          >
            <SectionNavTabsList tabs={tabs} />
          </React.Suspense>
        </div>
      )}
    </section>
  );
}

export { SectionNav };
