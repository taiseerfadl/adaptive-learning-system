"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  Route,
  ClipboardCheck,
  Award,
  Wallet,
  Radio,
  MessageSquare,
  Users,
  Building2,
  FileBarChart,
  AlertCircle,
  CreditCard,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Database,
  GraduationCap,
  UserCheck,
  Briefcase,
  ChevronDown,
  FolderKanban,
  PenLine,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea, Separator, TooltipProvider } from "@/components/ui";
import { SidebarItem, isNavItemActive, type NavItem } from "./sidebar-item";
import type { AccountType } from "@/types";
import { useLanguage } from "@/context/language-context";

export interface NavSection {
  id?: string;
  title?: string;
  items: NavItem[];
}

/**
 * خرائط التنقّل حسب نوع الحساب — مصدر واحد يُعاد استخدامه في MobileNav أيضًا
 * حتى لا تتكرر قائمة الروابط في مكانين.
 */
function getNavSections(
  accountType: AccountType,
  t: (key: string, vars?: Record<string, string | number>, fallback?: string) => string = (_, __, f) => f || "",
): NavSection[] {
  switch (accountType) {
    case "student":
      return [
        {
          items: [
            {
              label: t("nav.dashboard", undefined, "لوحة التحكم"),
              href: "/student",
              icon: LayoutDashboard,
              exact: true,
            },
          ],
        },
        {
          title: t("nav.learning", undefined, "التعلّم"),
          items: [
            { label: t("nav.myCourses", undefined, "دوراتي"), href: "/student/courses", icon: BookOpen },
            { label: t("nav.learningPath", undefined, "التقدم والمسار"), href: "/student/progress", icon: Route },
            {
              label: t("nav.myAssessments", undefined, "اختباراتي"),
              href: "/student/assessments",
              icon: ClipboardCheck,
            },
            { label: t("nav.liveSessions", undefined, "الجلسات المباشرة"), href: "/student/live", icon: Radio },
          ],
        },
        {
          title: t("nav.communicationAndAccount", undefined, "التواصل والحساب"),
          items: [
            { label: t("nav.chats", undefined, "المحادثات"), href: "/student/chat", icon: MessageSquare },
            {
              label: t("nav.notifications", undefined, "الإشعارات"),
              href: "/student/notifications",
              icon: AlertCircle,
            },
            { label: t("nav.profile", undefined, "الملف الشخصي"), href: "/student/profile", icon: Award },
          ],
        },
      ];

    case "trainer":
      return [
        {
          items: [
            {
              label: t("nav.dashboard", undefined, "لوحة التحكم"),
              href: "/instructor",
              icon: LayoutDashboard,
              exact: true,
            },
          ],
        },
        {
          title: t("nav.educationManagement", undefined, "إدارة التعليم"),
          items: [
            { label: t("nav.myCourses", undefined, "دوراتي"), href: "/instructor/my-courses", icon: BookOpen },
            {
              label: t("nav.contentAndLessons", undefined, "المحتوى والدروس"),
              href: "/instructor/content",
              icon: Route,
            },
            { label: t("nav.students", undefined, "الطلاب"), href: "/instructor/students", icon: Users },
            {
              label: t("nav.questionBank", undefined, "بنك الأسئلة"),
              href: "/instructor/questions",
              icon: Database,
            },
            {
              label: t("nav.assessments", undefined, "الاختبارات"),
              href: "/instructor/assessments",
              icon: ClipboardCheck,
            },
            {
              label: t("nav.essayGrading", undefined, "تصحيح الأسئلة المقالية"),
              href: "/instructor/grading",
              icon: PenLine,
            },
            {
              label: t("nav.liveSessions", undefined, "الجلسات المباشرة"),
              href: "/instructor/live",
              icon: Radio,
            },
          ],
        },
        {
          title: t("nav.monitoring", undefined, "المتابعة"),
          items: [
            {
              label: t("nav.analytics", undefined, "التحليلات"),
              href: "/instructor/analytics",
              icon: FileBarChart,
            },
            {
              label: t("nav.chats", undefined, "المحادثات"),
              href: "/instructor/chat",
              icon: MessageSquare,
            },
            { label: t("nav.profile", undefined, "الملف الشخصي"), href: "/instructor/profile", icon: Award },
          ],
        },
      ];

    case "institution":
      return [
        {
          id: "home",
          items: [
            {
              label: t("nav.dashboard", undefined, "لوحة التحكم"),
              href: "/institution",
              icon: LayoutDashboard,
              exact: true,
            },
          ],
        },
        {
          id: "academic",
          title: t("nav.academicManagement", undefined, "الإدارة الأكاديمية"),
          items: [
            {
              label: t("nav.courses", undefined, "الدورات والشُعب"),
              href: "/institution/courses",
              icon: BookOpen,
            },
            {
              label: t("nav.students", undefined, "الطلاب والحضور"),
              href: "/institution/students",
              icon: GraduationCap,
            },
            {
              label: t("nav.questionBank", undefined, "بنك الأسئلة"),
              href: "/institution/questions",
              icon: Database,
            },
            {
              label: t("nav.assessments", undefined, "الاختبارات"),
              href: "/institution/assessments",
              icon: ClipboardCheck,
            },
            {
              label: t("nav.trainers", undefined, "المدربون والجداول"),
              href: "/institution/instructors",
              icon: Users,
            },
            {
              label: t("nav.departmentsAndPrograms", undefined, "الأقسام والبرامج"),
              href: "/institution/departments",
              icon: FolderKanban,
              matchPrefixes: ["/institution/departments", "/institution/programs"],
            },
          ],
        },
        {
          id: "operations",
          title: t("nav.operationsAndManagement", undefined, "العمليات والإدارة"),
          items: [
            {
              label: t("nav.crm", undefined, "علاقات العملاء والطلبات"),
              href: "/institution/crm",
              icon: UserCheck,
            },
            {
              label: t("nav.hr", undefined, "الموارد البشرية والموظفون"),
              href: "/institution/hr",
              icon: Briefcase,
            },
            {
              label: t("nav.finance", undefined, "الإدارة المالية والفواتير"),
              href: "/institution/finance",
              icon: Wallet,
            },
            {
              label: t("nav.analyticsAndReports", undefined, "التحليلات والتقارير"),
              href: "/institution/analytics",
              icon: FileBarChart,
              matchPrefixes: ["/institution/analytics", "/institution/reports"],
            },
          ],
        },
        {
          id: "engagement",
          title: t("nav.engagementAndMonitor", undefined, "المتابعة والتواصل"),
          items: [
            {
              label: t("nav.liveMonitoring", undefined, "الجلسات المباشرة"),
              href: "/institution/live-monitor",
              icon: Radio,
            },
            {
              label: t("nav.chatsAndAnnouncements", undefined, "المحادثات والإعلانات"),
              href: "/institution/chat",
              icon: MessageSquare,
            },
          ],
        },
        {
          id: "institution",
          title: t("nav.institution", undefined, "المؤسسة"),
          items: [
            {
              label: t("nav.profile", undefined, "الملف الشخصي"),
              href: "/institution/profile",
              icon: Building2,
            },
            {
              label: t("nav.settings", undefined, "إعدادات المؤسسة"),
              href: "/institution/settings",
              icon: Settings,
            },
          ],
        },
      ];

    case "admin":
      return [
        {
          items: [
            {
              label: t("nav.dashboard", undefined, "لوحة التحكم"),
              href: "/admin",
              icon: LayoutDashboard,
              exact: true,
            },
          ],
        },
        {
          title: t("nav.platformManagement", undefined, "إدارة المنصة"),
          items: [
            { label: t("nav.users", undefined, "المستخدمون"), href: "/admin/users", icon: Users },
            { label: t("nav.institutions", undefined, "المؤسسات"), href: "/admin/institutions", icon: Building2 },
            { label: t("nav.rolesAndPermissions", undefined, "الأدوار والصلاحيات"), href: "/admin/roles", icon: Award },
            {
              label: t("nav.liveMonitoring", undefined, "الجلسات المباشرة"),
              href: "/admin/live-overview",
              icon: Radio,
            },
            { label: t("nav.chats", undefined, "المحادثات"), href: "/admin/chat", icon: MessageSquare },
          ],
        },
        {
          title: t("nav.operationsAndReports", undefined, "العمليات والتقارير"),
          items: [
            { label: t("nav.billing", undefined, "الفوترة"), href: "/admin/billing", icon: CreditCard },
            {
              label: t("nav.announcements", undefined, "الإعلانات"),
              href: "/admin/announcements",
              icon: AlertCircle,
            },
            {
              label: t("nav.analytics", undefined, "التحليلات"),
              href: "/admin/analytics",
              icon: FileBarChart,
            },
            { label: t("nav.support", undefined, "الدعم الفني"), href: "/admin/support", icon: Wallet },
            {
              label: t("nav.auditLog", undefined, "سجل التدقيق"),
              href: "/admin/audit",
              icon: ClipboardCheck,
            },
            {
              label: t("nav.profile", undefined, "الملف الشخصي"),
              href: "/admin/profile",
              icon: Award,
            },
            { label: t("nav.systemSettings", undefined, "إعدادات النظام"), href: "/admin/system", icon: Settings },
          ],
        },
      ];

    default:
      return [];
  }
}

interface SidebarNavGroupsProps {
  sections: NavSection[];
  collapsed?: boolean;
  onNavigate?: () => void;
}

/**
 * SidebarNavGroups — يعرض مجموعات التنقل الجانبية بشكل منظم داخل صناديق مرئية
 * مع إمكانية طي وفتح كل مجموعة بشكل مستقل وتفتّح تلقائي للمجموعة النشطة.
 */
function SidebarNavGroups({
  sections,
  collapsed = false,
  onNavigate,
}: SidebarNavGroupsProps) {
  const pathname = usePathname();
  const [closedGroups, setClosedGroups] = React.useState<Record<string, boolean>>({});

  // التأكد من بقاء المجموعة التي تحتوي المسار النشط مفتوحة عند التنقل
  React.useEffect(() => {
    setClosedGroups((prev) => {
      let changed = false;
      const next = { ...prev };
      sections.forEach((section, index) => {
        const key = section.id ?? section.title ?? String(index);
        if (next[key] && section.items.some((item) => isNavItemActive(pathname, item))) {
          next[key] = false;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [pathname, sections]);

  const toggleGroup = (key: string) => {
    setClosedGroups((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <nav className="flex flex-col gap-3">
      {sections.map((section, index) => {
        const groupKey = section.id ?? section.title ?? String(index);
        const hasTitle = Boolean(section.title);
        const isOpen = !closedGroups[groupKey];
        const hasActiveChild = section.items.some((item) =>
          isNavItemActive(pathname, item),
        );

        if (!hasTitle) {
          return (
            <div key={groupKey} className="flex flex-col gap-1">
              {section.items.map((item) => (
                <SidebarItem
                  key={item.href}
                  item={item}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          );
        }

        if (collapsed) {
          return (
            <div key={groupKey} className="flex flex-col gap-1">
              {index > 0 && <Separator className="my-1.5 opacity-50" />}
              {section.items.map((item) => (
                <SidebarItem
                  key={item.href}
                  item={item}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          );
        }

        return (
          <div
            key={groupKey}
            className={cn(
              "rounded-xl border transition-colors",
              hasActiveChild
                ? "border-[var(--color-primary-border)]/70 bg-[var(--color-bg-soft)]/70"
                : "border-[var(--color-border)]/60 bg-[var(--color-bg-soft)]/40",
            )}
          >
            <button
              type="button"
              onClick={() => toggleGroup(groupKey)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] text-start"
            >
              <span className="truncate tracking-wide">{section.title}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                  !isOpen && "-rotate-90 rtl:rotate-90",
                )}
                aria-hidden="true"
              />
            </button>

            {isOpen && (
              <div className="flex flex-col gap-0.5 px-1.5 pb-1.5 pt-0.5">
                {section.items.map((item) => (
                  <SidebarItem
                    key={item.href}
                    item={item}
                    collapsed={false}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

interface SidebarProps {
  accountType: AccountType;
  className?: string;
}

/**
 * Sidebar — شريط تنقّل عائم داخل حاوية مستقلة للشاشات المتوسطة فأكبر (md+)،
 * يدعم طي وفتح المجموعات وكذلك طي القائمة إلى وضع الأيقونات فقط.
 */
function Sidebar({ accountType, className }: SidebarProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const { t, dir } = useLanguage();
  const homeHref =
    accountType === "trainer" ? "/instructor" : `/${accountType}`;
  const sections = React.useMemo(
    () => getNavSections(accountType, t),
    [accountType, t],
  );

  return (
    <TooltipProvider>
      <aside
        dir={dir}
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col transition-[width] duration-200 md:flex text-start p-3 bg-[var(--color-bg)]",
          collapsed ? "w-[86px]" : "w-[280px]",
          className,
        )}
      >
        {/* Floating Sidebar Container */}
        <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-md)]">
          {/* Logo / Brand */}
          <div
            className={cn(
              "flex h-16 shrink-0 items-center gap-2.5 border-b border-[var(--color-border)] px-4",
              collapsed && "justify-center px-2",
            )}
          >
            <Link
              href={homeHref}
              className="flex items-center gap-2.5 overflow-hidden"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-sm font-bold text-white shadow-sm">
                {t("common.appNameShort", undefined, "م")}
              </span>
              {!collapsed && (
                <div className="flex flex-col overflow-hidden">
                  <span className="truncate text-sm font-bold text-[var(--color-text)]">
                    {t("common.appName", undefined, "منصة التعلّم التكيفي")}
                  </span>
                  {accountType === "institution" && (
                    <span className="truncate text-[11px] font-medium text-[var(--color-text-muted)]">
                      بوابة إدارة المؤسسة
                    </span>
                  )}
                </div>
              )}
            </Link>
          </div>

          {/* Nav Sections */}
          <ScrollArea dir={dir} className="flex-1 px-2.5 py-3">
            <SidebarNavGroups sections={sections} collapsed={collapsed} />
          </ScrollArea>

          {/* Collapse Button */}
          <div className="shrink-0 border-t border-[var(--color-border)] p-2.5">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] text-start",
                collapsed && "justify-center px-2",
              )}
              aria-label={
                collapsed
                  ? t("nav.expandSidebar", undefined, "توسيع الشريط الجانبي")
                  : t("nav.collapseSidebar", undefined, "طي القائمة")
              }
            >
              {collapsed ? (
                <PanelLeftOpen className="icon-directional h-4 w-4" />
              ) : (
                <PanelLeftClose className="icon-directional h-4 w-4" />
              )}
              {!collapsed && (
                <span>{t("nav.collapseSidebar", undefined, "طي القائمة")}</span>
              )}
            </button>
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}

export { Sidebar, SidebarNavGroups, getNavSections };
