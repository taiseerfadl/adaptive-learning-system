"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Badge,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** رقم يظهر كشارة بجانب العنصر، مثل عدد الشكاوى الجديدة */
  badge?: number;
  /** يعتبر العنصر نشطًا فقط عند تطابق كامل للمسار، لا عند كونه مسارًا أبًا */
  exact?: boolean;
  /** مسارات إضافية تُفعّل هذا العنصر في القائمة الجانبية (مثل البرامج والتقارير) */
  matchPrefixes?: string[];
}

interface SidebarItemProps {
  item: NavItem;
  /** الوضع المطوي (عرض الأيقونة فقط) المستخدم في الشريط الجانبي المصغّر على الشاشات الكبيرة */
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
    return true;
  }
  if (item.matchPrefixes?.length) {
    return item.matchPrefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
  }
  return false;
}

function SidebarItem({
  item,
  collapsed = false,
  onNavigate,
}: SidebarItemProps) {
  const pathname = usePathname();
  const { dir } = useLanguage();
  const Icon = item.icon;
  const active = isNavItemActive(pathname, item);

  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 text-start",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
        collapsed && "justify-center px-2.5 py-2.5",
        active
          ? "bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary-500)] ring-1 ring-[var(--color-primary-border)]"
          : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]",
      )}
    >
      {/* شريط تمييز جانبي أنيق للعنصر النشط */}
      {active && !collapsed && (
        <span
          aria-hidden="true"
          className="absolute start-0 top-2 bottom-2 w-1 rounded-full bg-[var(--color-primary-500)]"
        />
      )}

      {/* 1. الأيقونة: تظهر في جهة البداية (Start) */}
      <Icon
        className={cn(
          "h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105",
          active ? "text-[var(--color-primary-500)]" : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text)]",
        )}
        aria-hidden="true"
      />

      {/* 2. النص */}
      {!collapsed && (
        <span className="flex-1 truncate text-start">{item.label}</span>
      )}

      {/* 3. الشارة */}
      {!collapsed && item.badge ? (
        <Badge
          variant={active ? "default" : "secondary"}
          className="shrink-0 text-[11px]"
        >
          {item.badge > 99 ? "99+" : item.badge}
        </Badge>
      ) : null}

      {collapsed && item.badge ? (
        <span className="absolute end-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-semibold text-white">
          {item.badge > 9 ? "9+" : item.badge}
        </span>
      ) : null}
    </Link>
  );

  if (!collapsed) return link;

  const tooltipSide = dir === "rtl" ? "left" : "right";

  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side={tooltipSide}>{item.label}</TooltipContent>
    </Tooltip>
  );
}

export { SidebarItem };
