"use client";

import * as React from "react";
import {
  BookOpen,
  PlusCircle,
  CheckSquare,
  ClipboardList,
  BarChart2,
  GraduationCap,
  Calendar,
  UserPlus,
  Users,
  UserCheck,
  Clock,
  Star,
  Building2,
  Layers,
  Wallet,
  TrendingUp,
  TrendingDown,
  Receipt,
  Briefcase,
  DollarSign,
  MessageSquare,
  PhoneCall,
  FileText,
  Download,
  Radio,
  Megaphone,
  Settings,
  CalendarDays,
} from "lucide-react";
import { SectionNav, type SectionTab } from "@/components/layout/section-nav";

export type InstitutionSectionKey =
  | "courses"
  | "students"
  | "instructors"
  | "departments"
  | "finance"
  | "hr"
  | "crm"
  | "analytics"
  | "liveMonitor"
  | "chat"
  | "institution";

interface SectionDefinition {
  title: string;
  description: string;
  tabs: SectionTab[];
}

const INSTITUTION_SECTIONS: Record<InstitutionSectionKey, SectionDefinition> = {
  courses: {
    title: "إدارة الدورات التدريبية والشُعب",
    description:
      "إدارة جميع الدورات، إضافة دورات جديدة، متابعة الاعتماد، ومراقبة التسجيلات والإحصائيات.",
    tabs: [
      { label: "جميع الدورات", href: "/institution/courses", icon: BookOpen, exact: true },
      { label: "إضافة دورة", href: "/institution/courses?tab=create", icon: PlusCircle },
      { label: "اعتماد الدورات", href: "/institution/courses/approve", icon: CheckSquare },
      { label: "التسجيلات والطلبات", href: "/institution/courses?tab=enrollments", icon: ClipboardList },
      { label: "الإحصائيات", href: "/institution/courses?tab=stats", icon: BarChart2 },
    ],
  },
  students: {
    title: "إدارة الطلاب والحضور والتقدم",
    description:
      "قائمة الطلاب، ربطهم بالدورات والشُعب، متابعة طلبات الانضمام، ورصد الحضور والنتائج.",
    tabs: [
      { label: "قائمة الطلاب", href: "/institution/students", icon: GraduationCap, exact: true },
      { label: "تسجيل طالب بدورة", href: "/institution/students?tab=enroll", icon: UserPlus },
      { label: "الحضور والغياب", href: "/institution/students?tab=attendance", icon: Calendar },
      { label: "طلبات الانضمام", href: "/institution/students?tab=requests", icon: UserCheck },
      { label: "سجل التسجيلات", href: "/institution/students/enrollments", icon: ClipboardList },
    ],
  },
  instructors: {
    title: "إدارة الكادر التدريبي والجداول",
    description:
      "متابعة المدربين، تعيينهم للدورات، إدارة الجداول والقاعات الأسبوعية، وتقييمات الأداء.",
    tabs: [
      { label: "قائمة المدربين", href: "/institution/instructors", icon: Users, exact: true },
      { label: "تعيين مدرب", href: "/institution/instructors/assign", icon: UserCheck },
      { label: "الجداول الأسبوعية", href: "/institution/instructors?tab=schedules", icon: Clock },
      { label: "تقييمات الأداء", href: "/institution/instructors?tab=evaluations", icon: Star },
    ],
  },
  departments: {
    title: "الأقسام والبرامج الأكاديمية",
    description:
      "تنظيم الأقسام الدراسية والبرامج الأكاديمية والتخصصات المعتمدة داخل المؤسسة.",
    tabs: [
      { label: "جميع الأقسام", href: "/institution/departments", icon: Building2, exact: true },
      { label: "إنشاء قسم", href: "/institution/departments/create", icon: PlusCircle },
      { label: "البرامج الأكاديمية", href: "/institution/programs", icon: Layers, exact: true },
      { label: "إنشاء برنامج", href: "/institution/programs/create", icon: PlusCircle },
    ],
  },
  finance: {
    title: "الإدارة المالية والتدفقات النقدية",
    description:
      "متابعة الملخص المالي، الإيرادات والمصروفات، الفواتير ومستحقات الدورات، وتحصيل الدفعات.",
    tabs: [
      { label: "الملخص المالي", href: "/institution/finance", icon: Wallet, exact: true },
      { label: "الإيرادات", href: "/institution/finance?tab=revenue", icon: TrendingUp },
      { label: "المصروفات", href: "/institution/finance?tab=expense", icon: TrendingDown },
      { label: "الفواتير والتحصيل", href: "/institution/finance?tab=invoices", icon: Receipt },
    ],
  },
  hr: {
    title: "إدارة الموارد البشرية والكوادر",
    description:
      "إدارة بيانات الموظفين، إضافة كوادر جديدة، متابعة الإجازات والحضور، ومسيرات الرواتب.",
    tabs: [
      { label: "الموظفون", href: "/institution/hr", icon: Briefcase, exact: true },
      { label: "إضافة موظف", href: "/institution/hr?tab=add", icon: UserPlus },
      { label: "الإجازات والحضور", href: "/institution/hr?tab=leaves", icon: Calendar },
      { label: "مسيرات الرواتب", href: "/institution/hr?tab=payroll", icon: DollarSign },
    ],
  },
  crm: {
    title: "علاقات العملاء وطلبات التسجيل",
    description:
      "استقبال طلبات التسجيل، متابعة التواصل مع المتقدمين، والرد على الاستفسارات.",
    tabs: [
      { label: "طلبات التسجيل", href: "/institution/crm", icon: UserCheck, exact: true },
      { label: "المتابعة والتواصل", href: "/institution/crm?tab=followup", icon: PhoneCall },
      { label: "الاستفسارات والعملاء", href: "/institution/crm?tab=inquiries", icon: MessageSquare },
    ],
  },
  analytics: {
    title: "التحليلات والتقارير المؤسسية",
    description:
      "تحليل أداء الأقسام، فاعلية المدربين، استبقاء الطلاب، وتوليد التقارير الدورية.",
    tabs: [
      { label: "نظرة عامة", href: "/institution/analytics", icon: BarChart2, exact: true },
      { label: "أداء الأقسام", href: "/institution/analytics/department-performance", icon: TrendingUp },
      { label: "فاعلية المدربين", href: "/institution/analytics/instructor-effectiveness", icon: Users },
      { label: "استبقاء الطلاب", href: "/institution/analytics/student-retention", icon: GraduationCap },
      { label: "التقارير", href: "/institution/reports", icon: FileText, exact: true },
      { label: "إنشاء تقرير", href: "/institution/reports/generate", icon: Download },
    ],
  },
  liveMonitor: {
    title: "مراقبة الجلسات المباشرة",
    description:
      "متابعة الجلسات التعليمية المباشرة الجارية وحالة التفاعل والحضور داخل المؤسسة.",
    tabs: [
      { label: "الجلسات الجارية", href: "/institution/live-monitor", icon: Radio, exact: true },
    ],
  },
  chat: {
    title: "المحادثات والإعلانات",
    description:
      "التواصل المباشر مع الطلاب والمدربين وإدارة الإعلانات والتنبيهات الرسمية للمؤسسة.",
    tabs: [
      { label: "المحادثات", href: "/institution/chat", icon: MessageSquare, exact: true },
      { label: "الإعلانات", href: "/institution/chat/announcements", icon: Megaphone },
    ],
  },
  institution: {
    title: "ملف المؤسسة والإعدادات",
    description:
      "البيانات التعريفية الرسمية للمؤسسة، التراخيص، إعدادات التواصل، والتقويم الأكاديمي.",
    tabs: [
      { label: "الملف التعريفي", href: "/institution/profile", icon: Building2, exact: true },
      { label: "إعدادات المؤسسة", href: "/institution/settings", icon: Settings, exact: true },
      { label: "التقويم الأكاديمي", href: "/institution/settings/academic-calendar", icon: CalendarDays },
    ],
  },
};

interface InstitutionSectionNavProps {
  section: InstitutionSectionKey;
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * InstitutionSectionNav — موحّد التنقل الداخلي لأقسام المؤسسة؛ يمنع تكرار تعريفات
 * التبويبات عبر الصفحات الفرعية ويضمن تناسق التسلسل البصري في كل قسم.
 */
export function InstitutionSectionNav({
  section,
  title,
  description,
  actions,
  className,
}: InstitutionSectionNavProps) {
  const config = INSTITUTION_SECTIONS[section];
  return (
    <SectionNav
      title={title ?? config.title}
      description={description ?? config.description}
      tabs={config.tabs}
      actions={actions}
      className={className}
    />
  );
}
