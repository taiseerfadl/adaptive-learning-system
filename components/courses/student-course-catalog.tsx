"use client";

import React, { useState, useEffect } from "react";
import {
  BookOpen,
  GraduationCap,
  Clock,
  DollarSign,
  Users,
  Search,
  CheckCircle,
  AlertCircle,
  Layers,
  MessageSquare,
  Send,
  UserCheck,
  X,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Input } from "@/components/ui";

interface CourseItem {
  id: number;
  title: string;
  code?: string | null;
  description: string;
  durationHours?: number | null;
  durationWeeks?: number | null;
  price: number;
  priceType: string;
  level?: string | null;
  institutionId?: number | null;
  instructor?: {
    user?: { name?: string | null };
  } | null;
  batches?: Array<{
    id: number;
    name: string;
    scheduleDays?: string | null;
    scheduleTime?: string | null;
    room?: string | null;
  }>;
}

export function StudentCourseCatalog() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Registration Request Modal
  const [selectedCourseForReg, setSelectedCourseForReg] = useState<CourseItem | null>(null);
  const [regForm, setRegForm] = useState({
    applicantName: "",
    applicantEmail: "",
    applicantPhone: "",
    batchId: "",
    notes: "",
  });

  // Inquiry Modal
  const [selectedCourseForInquiry, setSelectedCourseForInquiry] = useState<CourseItem | null>(null);
  const [inquiryForm, setInquiryForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });

  useEffect(() => {
    fetchCourses();
  }, []);

  async function fetchCourses() {
    try {
      setLoading(true);
      const res = await fetch("/api/courses?status=published");
      const data = await res.json();
      if (data.success) {
        setCourses(data.courses);
      }
    } catch (err) {
      console.error("Failed to load catalog courses:", err);
    } finally {
      setLoading(false);
    }
  }

  const filteredCourses = courses.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      (c.code && c.code.toLowerCase().includes(q)) ||
      c.description.toLowerCase().includes(q)
    );
  });

  async function handleSendRegistration(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseForReg) return;

    try {
      const res = await fetch("/api/courses/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedCourseForReg.id,
          batchId: regForm.batchId ? Number(regForm.batchId) : undefined,
          applicantName: regForm.applicantName,
          applicantEmail: regForm.applicantEmail,
          applicantPhone: regForm.applicantPhone,
          notes: regForm.notes,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSelectedCourseForReg(null);
        setRegForm({
          applicantName: "",
          applicantEmail: "",
          applicantPhone: "",
          batchId: "",
          notes: "",
        });
        setErrorMessage(null);
        setMessage(
          data.message ||
            "تم إرسال طلب تسجيلك في الدورة إلى إدارة المؤسسة بنجاح! سيتم التواصل معك قريباً.",
        );
        setTimeout(() => setMessage(null), 5000);
      } else {
        setErrorMessage(data.message || "تعذر إتمام التسجيل في الدورة");
        setTimeout(() => setErrorMessage(null), 5000);
      }
    } catch (err) {
      console.error("Send registration error:", err);
    }
  }

  async function handleSendInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseForInquiry) return;

    try {
      const res = await fetch("/api/institution/crm/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institutionId: selectedCourseForInquiry.institutionId || 16,
          name: inquiryForm.name,
          email: inquiryForm.email,
          phone: inquiryForm.phone,
          subject: inquiryForm.subject || `استفسار حول دورة: ${selectedCourseForInquiry.title}`,
          message: inquiryForm.message,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSelectedCourseForInquiry(null);
        setInquiryForm({
          name: "",
          email: "",
          phone: "",
          subject: "",
          message: "",
        });
        setMessage("تم إرسال استفسارك بنجاح إلى إدارة المؤسسة! سنتواصل معك عبر البريد أو الهاتف.");
        setTimeout(() => setMessage(null), 5000);
      }
    } catch (err) {
      console.error("Send inquiry error:", err);
    }
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 text-sm font-bold flex items-center gap-2 shadow-sm">
          <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-red-800 text-sm font-bold flex items-center gap-2 shadow-sm">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Search Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="ابحث في دليل الدورات المتاحة..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pr-9 bg-slate-50 border-slate-200"
          />
        </div>
        <div className="text-xs text-slate-500 font-semibold">
          عدد الدورات المتاحة: <strong className="text-blue-700">{filteredCourses.length}</strong>
        </div>
      </div>

      {/* Courses Catalog Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-500">جاري تحميل الدورات التدريبية...</div>
      ) : filteredCourses.length === 0 ? (
        <Card className="p-12 text-center text-slate-500 border-dashed">
          <BookOpen className="mx-auto h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-base font-bold text-slate-700">لا توجد دورات تدريبية مطابقة للبحث</h3>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <Card
              key={course.id}
              className="border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <CardHeader className="pb-3 border-b border-slate-100">
                <div className="space-y-1">
                  {course.code && (
                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {course.code}
                    </span>
                  )}
                  <CardTitle className="text-base font-bold text-slate-900 leading-snug">
                    {course.title}
                  </CardTitle>
                </div>
              </CardHeader>

              <CardContent className="pt-3 pb-4 space-y-4 flex-1">
                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                  {course.description}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-blue-600" />
                    <span>{course.durationHours || 0} ساعة تدريبية</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="font-bold text-slate-900">
                      {course.priceType === "free" ? "مجانية" : `$${course.price}`}
                    </span>
                  </div>
                </div>

                {course.instructor?.user?.name && (
                  <p className="text-xs text-slate-500">
                    المدرب: <strong className="text-slate-800">{course.instructor.user.name}</strong>
                  </p>
                )}

                {course.batches && course.batches.length > 0 && (
                  <div className="text-xs text-slate-600">
                    <span className="text-slate-400 block text-[11px] mb-1">الشعب المتاحة:</span>
                    <div className="flex flex-wrap gap-1">
                      {course.batches.map((b) => (
                        <span key={b.id} className="inline-block bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-medium border border-slate-200">
                          {b.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>

              {/* Action buttons */}
              <div className="p-3 bg-slate-50/70 border-t border-slate-100 rounded-b-xl flex items-center gap-2">
                <Button
                  onClick={() => {
                    setSelectedCourseForReg(course);
                    setRegForm({
                      applicantName: "",
                      applicantEmail: "",
                      applicantPhone: "",
                      batchId: course.batches?.[0]?.id ? String(course.batches[0].id) : "",
                      notes: "",
                    });
                  }}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm"
                >
                  <UserCheck className="ml-1 h-3.5 w-3.5" />
                  طلب التسجيل في الدورة
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedCourseForInquiry(course);
                    setInquiryForm({
                      name: "",
                      email: "",
                      phone: "",
                      subject: `استفسار عن ${course.title}`,
                      message: "",
                    });
                  }}
                  className="text-xs text-slate-700 bg-white"
                  title="إرسال استفسار للمؤسسة"
                >
                  <MessageSquare className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal: Request Registration */}
      {selectedCourseForReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                طلب التسجيل في الدورة
              </h3>
              <button onClick={() => setSelectedCourseForReg(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendRegistration} className="space-y-3.5">
              <div className="bg-blue-50 p-3 rounded-lg text-xs space-y-1 text-blue-900">
                <div>الدورة التدريبية: <strong>{selectedCourseForReg.title}</strong></div>
                <div>الرسوم: <strong>{selectedCourseForReg.priceType === "free" ? "مجانية" : `$${selectedCourseForReg.price}`}</strong></div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الاسم الكامل للطالب *</label>
                <Input
                  required
                  placeholder="اسمك الرباعي"
                  value={regForm.applicantName}
                  onChange={(e) => setRegForm({ ...regForm, applicantName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">رقم الهاتف للتواصل *</label>
                  <Input
                    required
                    placeholder="+967 7X XXX XXX"
                    value={regForm.applicantPhone}
                    onChange={(e) => setRegForm({ ...regForm, applicantPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">البريد الإلكتروني</label>
                  <Input
                    type="email"
                    placeholder="student@example.com"
                    value={regForm.applicantEmail}
                    onChange={(e) => setRegForm({ ...regForm, applicantEmail: e.target.value })}
                  />
                </div>
              </div>

              {selectedCourseForReg.batches && selectedCourseForReg.batches.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">الشعبة / التوقيت المفضل</label>
                  <select
                    value={regForm.batchId}
                    onChange={(e) => setRegForm({ ...regForm, batchId: e.target.value })}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                  >
                    <option value="">أي شعبة مناسبة</option>
                    {selectedCourseForReg.batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.scheduleDays} - {b.scheduleTime})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  placeholder="أي استفسار أو تفضيل تود إبلاغ إدارة المؤسسة به..."
                  value={regForm.notes}
                  onChange={(e) => setRegForm({ ...regForm, notes: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedCourseForReg(null)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  إرسال طلب التسجيل
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Send Inquiry */}
      {selectedCourseForInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                استفسار حول الدورة التدريبية
              </h3>
              <button onClick={() => setSelectedCourseForInquiry(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendInquiry} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الاسم *</label>
                <Input
                  required
                  placeholder="اسمك الكريم"
                  value={inquiryForm.name}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, name: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">رقم الهاتف</label>
                  <Input
                    placeholder="رقم الهاتف..."
                    value={inquiryForm.phone}
                    onChange={(e) => setInquiryForm({ ...inquiryForm, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">البريد الإلكتروني</label>
                  <Input
                    type="email"
                    placeholder="البريد..."
                    value={inquiryForm.email}
                    onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">موضوع الاستفسار *</label>
                <Input
                  required
                  value={inquiryForm.subject}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, subject: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">نص الرسالة والاستفسار *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="اكتب استفسارك هنا وسيقوم فريق المؤسسة بالرد عليك..."
                  value={inquiryForm.message}
                  onChange={(e) => setInquiryForm({ ...inquiryForm, message: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedCourseForInquiry(null)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  إرسال الاستفسار
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
