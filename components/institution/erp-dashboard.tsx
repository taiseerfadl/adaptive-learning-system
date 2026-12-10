"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Users,
  GraduationCap,
  Briefcase,
  Wallet,
  UserCheck,
  TrendingUp,
  ArrowUpRight,
  PlusCircle,
  CheckCircle2,
  Building2,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
} from "@/components/ui";
import type { InstitutionDashboardStatsData } from "@/types/institution";

export function InstitutionErpDashboard() {
  const [stats, setStats] = useState<InstitutionDashboardStatsData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [recentRequests, setRecentRequests] = useState<any[]>([]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [statsRes, reqsRes] = await Promise.all([
          fetch("/api/institution/stats"),
          fetch("/api/institution/crm/requests?status=pending"),
        ]);

        const statsData = await statsRes.json();
        const reqsData = await reqsRes.json();

        if (statsData.success) {
          setStats(statsData.stats);
        }
        if (reqsData.success) {
          setRecentRequests(reqsData.requests.slice(0, 5));
        }
      } catch (err) {
        console.error("Failed to load dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  return (
    <div className="space-y-6 font-sans">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0f172a] via-[#1e3a8a] to-[#2563eb] p-6 text-white shadow-xl sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
              <Building2 className="h-4 w-4 text-blue-300" />
              <span>نظام إدارة المؤسسة التعليمية (ERP)</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              أهلاً بك في لوحة القيادة الموحدة
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-blue-100/90 sm:text-base">
              إدارة شاملة ومتكاملة للشؤون الأكاديمية، الدورات، الطلاب، الكوادر البشرية، العمليات المالية وعلاقات العملاء.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/institution/courses?tab=create">
              <Button className="bg-white font-bold text-blue-900 shadow-md hover:bg-blue-50">
                <PlusCircle className="me-2 h-4 w-4" />
                إضافة دورة جديدة
              </Button>
            </Link>
            <Link href="/institution/crm">
              <Button
                variant="outline"
                className="border-white/30 bg-white/5 text-white hover:bg-white/10"
              >
                <UserCheck className="me-2 h-4 w-4" />
                طلبات التسجيل ({stats?.pendingRequests ?? 0})
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-primary-border)]">
          <CardContent className="p-5 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  الدورات التدريبية
                </p>
                <h3 className="mt-2 text-3xl font-bold text-[var(--color-text)]">
                  {loading ? "..." : (stats?.totalCourses ?? 0)}
                </h3>
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[var(--color-primary-500)]">
                  <span>{stats?.totalBatches ?? 0} مجموعة وشعبة نشطة</span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-500)]">
                <BookOpen className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-primary-border)]">
          <CardContent className="p-5 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  الطلاب المسجلون
                </p>
                <h3 className="mt-2 text-3xl font-bold text-[var(--color-text)]">
                  {loading ? "..." : (stats?.totalStudents ?? 0)}
                </h3>
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[var(--color-success)]">
                  <span>{stats?.activeEnrollments ?? 0} تسجيل نشط في الدورات</span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-success-soft)] text-[var(--color-success)]">
                <GraduationCap className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-primary-border)]">
          <CardContent className="p-5 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  المدربون والموظفون
                </p>
                <h3 className="mt-2 text-3xl font-bold text-[var(--color-text)]">
                  {loading
                    ? "..."
                    : (stats?.totalInstructors ?? 0) +
                      (stats?.totalEmployees ?? 0)}
                </h3>
                <p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                  <span>
                    {stats?.totalInstructors ?? 0} مدربين |{" "}
                    {stats?.totalEmployees ?? 0} موظف
                  </span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Briefcase className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-primary-border)]">
          <CardContent className="p-5 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  إجمالي الإيرادات المحصلة
                </p>
                <h3 className="mt-2 text-3xl font-bold text-[var(--color-text)]">
                  ${loading ? "..." : (stats?.monthlyRevenue ?? 0).toLocaleString()}
                </h3>
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[var(--color-info)]">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>تحديث دوري ومباشر</span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-info-soft)] text-[var(--color-info)]">
                <Wallet className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Middle Row: CRM Influx & Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="shadow-[var(--shadow-sm)] lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between p-5 sm:p-6">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg font-bold">
                <UserCheck className="h-5 w-5 text-[var(--color-primary-500)]" />
                <span>أحدث طلبات التسجيل الواردة من الطلاب</span>
              </CardTitle>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                طلبات انضمام وردت للمؤسسة عبر المنصة وتتطلب المراجعة والاعتماد
              </p>
            </div>
            <Link href="/institution/crm">
              <Button variant="ghost" size="sm" className="text-xs">
                عرض الكل
                <ArrowUpRight className="ms-1 h-4 w-4" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0 sm:p-0">
            {recentRequests.length === 0 ? (
              <div className="p-8 text-center text-[var(--color-text-muted)]">
                <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-[var(--color-success)] opacity-80" />
                <p className="text-sm font-medium text-[var(--color-text)]">
                  لا توجد طلبات تسجيل معلقة حالياً
                </p>
                <p className="mt-1 text-xs">
                  تمت معالجة كافة الطلبات الواردة بنجاح
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {recentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-[var(--color-bg-soft)]/50"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[var(--color-text)]">
                          {req.applicantName}
                        </span>
                        <Badge
                          variant="outline"
                          className="border-amber-500/30 bg-[var(--color-warning-soft)] text-[11px] text-[var(--color-warning)]"
                        >
                          قيد الانتظار
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        الدورة:{" "}
                        <span className="font-semibold text-[var(--color-primary-500)]">
                          {req.course?.title}
                        </span>
                        {req.batch && (
                          <span className="text-[var(--color-text-muted)]">
                            {" "}
                            ({req.batch.name})
                          </span>
                        )}
                      </p>
                      <p className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
                        <span>هاتف: {req.applicantPhone || "غير متوفر"}</span>
                        <span>•</span>
                        <span>
                          {new Date(req.createdAt).toLocaleDateString("ar-EG")}
                        </span>
                      </p>
                    </div>
                    <Link href={`/institution/crm?id=${req.id}`}>
                      <Button size="sm" className="h-8 text-xs font-semibold">
                        مراجعة واعتماد
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Operations & Shortcuts */}
        <Card className="flex flex-col justify-between shadow-[var(--shadow-sm)]">
          <CardHeader className="p-5 sm:p-6">
            <CardTitle className="text-lg font-bold">
              الوحدات والعمليات السريعة
            </CardTitle>
            <p className="text-xs text-[var(--color-text-muted)]">
              الوصول المباشر لوظائف إدارة المؤسسة اليومية
            </p>
          </CardHeader>
          <CardContent className="space-y-2.5 p-4 pt-4 sm:p-4 sm:pt-4">
            {[
              {
                href: "/institution/courses",
                title: "إدارة الدورات والشُعب",
                subtitle: "إنشاء وتعديل ومتابعة المجموعات",
                icon: BookOpen,
                tone: "bg-[var(--color-primary-soft)] text-[var(--color-primary-500)]",
              },
              {
                href: "/institution/students",
                title: "الطلاب ورصد الحضور",
                subtitle: "تسجيل الطلاب، الحضور، التقدم",
                icon: GraduationCap,
                tone: "bg-[var(--color-success-soft)] text-[var(--color-success)]",
              },
              {
                href: "/institution/instructors",
                title: "المدربون والجداول",
                subtitle: "توزيع الشعب والمواعيد والتقييمات",
                icon: Users,
                tone: "bg-indigo-500/15 text-indigo-400",
              },
              {
                href: "/institution/hr",
                title: "الموارد البشرية والرواتب",
                subtitle: "الموظفون، الإجازات، مسيرات الرواتب",
                icon: Briefcase,
                tone: "bg-[var(--color-warning-soft)] text-[var(--color-warning)]",
              },
              {
                href: "/institution/finance",
                title: "الإدارة المالية والفواتير",
                subtitle: "الإيرادات، المصروفات، فواتير الطلاب",
                icon: Wallet,
                tone: "bg-[var(--color-info-soft)] text-[var(--color-info)]",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)]/40 p-3 transition-all hover:border-[var(--color-primary-border)] hover:bg-[var(--color-bg-soft)]"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg ${item.tone}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[var(--color-text)] group-hover:text-[var(--color-primary-500)]">
                        {item.title}
                      </h4>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[var(--color-text-muted)] group-hover:text-[var(--color-primary-500)]" />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
