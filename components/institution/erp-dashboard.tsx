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
  Clock,
  ArrowUpRight,
  PlusCircle,
  FileText,
  CheckCircle2,
  AlertCircle,
  Building2,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui";
import type { InstitutionDashboardStatsData } from "@/types/institution";

export function InstitutionErpDashboard() {
  const [stats, setStats] = useState<InstitutionDashboardStatsData | null>(null);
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
    <div className="space-y-8 font-sans">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0f172a] via-[#1e3a8a] to-[#2563eb] p-6 sm:p-8 text-white shadow-xl">
        <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
              <Building2 className="h-4 w-4 text-blue-300" />
              <span>نظام إدارة المؤسسة التعليمية (ERP)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              أهلاً بك في لوحة القيادة الموحدة
            </h1>
            <p className="max-w-xl text-sm sm:text-base text-blue-100/90 leading-relaxed">
              إدارة شاملة ومتكاملة للشؤون الأكاديمية، الدورات، الطلاب، الكوادر البشرية، العمليات المالية وعلاقات العملاء.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/institution/courses">
              <Button className="bg-white text-blue-900 hover:bg-blue-50 font-bold shadow-md">
                <PlusCircle className="ml-2 h-4 w-4" />
                إضافة دورة جديدة
              </Button>
            </Link>
            <Link href="/institution/crm">
              <Button variant="outline" className="border-white/30 text-white hover:bg-white/10 bg-white/5">
                <UserCheck className="ml-2 h-4 w-4" />
                طلبات التسجيل ({stats?.pendingRequests ?? 0})
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Courses */}
        <Card className="border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  الدورات التدريبية
                </p>
                <h3 className="mt-2 text-3xl font-bold text-slate-900">
                  {loading ? "..." : stats?.totalCourses ?? 0}
                </h3>
                <p className="mt-1 text-xs text-blue-600 flex items-center gap-1 font-medium">
                  <span>{stats?.totalBatches ?? 0} مجموعة وشعبة نشطة</span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <BookOpen className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total Students */}
        <Card className="border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  الطلاب المسجلون
                </p>
                <h3 className="mt-2 text-3xl font-bold text-slate-900">
                  {loading ? "..." : stats?.totalStudents ?? 0}
                </h3>
                <p className="mt-1 text-xs text-emerald-600 flex items-center gap-1 font-medium">
                  <span>{stats?.activeEnrollments ?? 0} تسجيل نشط في الدورات</span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <GraduationCap className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Trainers & HR */}
        <Card className="border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  المدربون والموظفون
                </p>
                <h3 className="mt-2 text-3xl font-bold text-slate-900">
                  {loading ? "..." : (stats?.totalInstructors ?? 0) + (stats?.totalEmployees ?? 0)}
                </h3>
                <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
                  <span>{stats?.totalInstructors ?? 0} مدربين | {stats?.totalEmployees ?? 0} موظف</span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Briefcase className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Revenue */}
        <Card className="border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  إجمالي الإيرادات المحصلة
                </p>
                <h3 className="mt-2 text-3xl font-bold text-slate-900">
                  ${loading ? "..." : (stats?.monthlyRevenue ?? 0).toLocaleString()}
                </h3>
                <p className="mt-1 text-xs text-blue-600 flex items-center gap-1 font-medium">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>تحديث دوري ومباشر</span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Wallet className="h-6 w-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Middle Row: CRM Influx & Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Pending Course Registration Requests */}
        <Card className="lg:col-span-2 border-slate-200 bg-white shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-blue-600" />
                <span>أحدث طلبات التسجيل الواردة من الطلاب</span>
              </CardTitle>
              <p className="text-xs text-slate-500 mt-1">
                طلبات انضمام وردت للمؤسسة عبر المنصة وتتطلب المراجعة والاعتماد
              </p>
            </div>
            <Link href="/institution/crm">
              <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700">
                عرض الكل
                <ArrowUpRight className="mr-1 h-4 w-4" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {recentRequests.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500 mb-2 opacity-80" />
                <p className="text-sm font-medium">لا توجد طلبات تسجيل معلقة حالياً</p>
                <p className="text-xs text-slate-400 mt-1">تمت معالجة كافة الطلبات الواردة بنجاح</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentRequests.map((req) => (
                  <div key={req.id} className="flex items-center justify-between p-4 hover:bg-slate-50/70 transition-colors">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 text-sm">{req.applicantName}</span>
                        <Badge variant="outline" className="text-[11px] bg-amber-50 text-amber-700 border-amber-200">
                          قيد الانتظار
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600">
                        الدورة: <span className="font-semibold text-blue-700">{req.course?.title}</span>
                        {req.batch && <span className="text-slate-400"> ({req.batch.name})</span>}
                      </p>
                      <p className="text-[11px] text-slate-400 flex items-center gap-2">
                        <span>هاتف: {req.applicantPhone || "غير متوفر"}</span>
                        <span>•</span>
                        <span>{new Date(req.createdAt).toLocaleDateString("ar-EG")}</span>
                      </p>
                    </div>
                    <Link href={`/institution/crm?id=${req.id}`}>
                      <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold h-8">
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
        <Card className="border-slate-200 bg-white shadow-sm flex flex-col justify-between">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg font-bold text-slate-900">
              الوحدات والعمليات السريعة
            </CardTitle>
            <p className="text-xs text-slate-500">
              الوصول المباشر لوظائف إدارة المؤسسة اليومية
            </p>
          </CardHeader>
          <CardContent className="p-4 space-y-2.5">
            <Link
              href="/institution/courses"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 hover:bg-blue-50/50 hover:border-blue-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 group-hover:text-blue-700">
                    إدارة الدورات والشعب
                  </h4>
                  <p className="text-xs text-slate-500">إنشاء وتعديل ومتابعة المجموعات</p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600" />
            </Link>

            <Link
              href="/institution/students"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 hover:bg-emerald-50/50 hover:border-emerald-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 group-hover:text-emerald-700">
                    الطلاب ورصد الحضور
                  </h4>
                  <p className="text-xs text-slate-500">تسجيل الطلاب، الحضور، التقدم</p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600" />
            </Link>

            <Link
              href="/institution/instructors"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 hover:bg-indigo-50/50 hover:border-indigo-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 group-hover:text-indigo-700">
                    المدربون والجداول
                  </h4>
                  <p className="text-xs text-slate-500">توزيع الشعب والمواعيد والتقييمات</p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600" />
            </Link>

            <Link
              href="/institution/hr"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 hover:bg-amber-50/50 hover:border-amber-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 group-hover:text-amber-700">
                    الموارد البشرية والرواتب
                  </h4>
                  <p className="text-xs text-slate-500">الموظفون، الإجازات، مسيرات الرواتب</p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-amber-600" />
            </Link>

            <Link
              href="/institution/finance"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 hover:bg-sky-50/50 hover:border-sky-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 group-hover:text-sky-700">
                    الإدارة المالية والفواتير
                  </h4>
                  <p className="text-xs text-slate-500">الإيرادات، المصروفات، فواتير الطلاب</p>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-sky-600" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
