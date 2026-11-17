"use client";

import React, { useState, useEffect } from "react";
import {
  UserCheck,
  MessageSquare,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  PhoneCall,
  Mail,
  UserPlus,
  BookOpen,
  Calendar,
  Layers,
  ArrowRight,
  Send,
  X,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Input } from "@/components/ui";

interface RegistrationRequest {
  id: number;
  courseId: number;
  course: {
    id: number;
    title: string;
    code: string | null;
    price: number;
  };
  batchId: number | null;
  batch: {
    id: number;
    name: string;
    scheduleDays: string | null;
    scheduleTime: string | null;
  } | null;
  studentId: number | null;
  applicantName: string;
  applicantEmail: string | null;
  applicantPhone: string | null;
  status: "pending" | "contacted" | "under_review" | "approved" | "rejected";
  notes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  activityLogs: Array<{
    id: number;
    type: string;
    details: string;
    performedBy: string | null;
    createdAt: string;
  }>;
}

interface InquiryItem {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  subject: string;
  message: string;
  status: "new" | "in_progress" | "resolved" | "closed";
  response: string | null;
  createdAt: string;
}

export function CrmManager() {
  const [activeTab, setActiveTab] = useState<"requests" | "inquiries">("requests");
  const [requests, setRequests] = useState<RegistrationRequest[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Reply Modal
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryItem | null>(null);
  const [responseText, setResponseText] = useState("");

  // Review / Status Modal
  const [selectedRequest, setSelectedRequest] = useState<RegistrationRequest | null>(null);
  const [modalStatus, setModalStatus] = useState<RegistrationRequest["status"]>("approved");
  const [actionNotes, setActionNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchCrmData();
  }, [statusFilter]);

  async function fetchCrmData() {
    try {
      setLoading(true);
      const reqUrl = statusFilter !== "all"
        ? `/api/institution/crm/requests?status=${statusFilter}`
        : `/api/institution/crm/requests`;

      const [reqRes, inqRes] = await Promise.all([
        fetch(reqUrl),
        fetch("/api/institution/crm/inquiries"),
      ]);

      const reqData = await reqRes.json();
      const inqData = await inqRes.json();

      if (reqData.success) setRequests(reqData.requests);
      if (inqData.success) setInquiries(inqData.inquiries);
    } catch (err) {
      console.error("CRM fetch error:", err);
    } finally {
      setLoading(false);
    }
  }

  const filteredRequests = requests.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.applicantName.toLowerCase().includes(q) ||
      r.course.title.toLowerCase().includes(q) ||
      (r.applicantPhone && r.applicantPhone.toLowerCase().includes(q))
    );
  });

  async function handleUpdateRequestStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRequest) return;

    try {
      const res = await fetch("/api/institution/crm/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: selectedRequest.id,
          status: modalStatus,
          notes: actionNotes,
          rejectionReason: modalStatus === "rejected" ? rejectionReason : undefined,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage(data.message);
        setTimeout(() => setSuccessMessage(null), 4000);
        setSelectedRequest(null);
        setActionNotes("");
        setRejectionReason("");
        fetchCrmData();
      }
    } catch (err) {
      console.error("Update request status error:", err);
    }
  }

  async function handleReplyInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedInquiry || !responseText.trim()) return;

    try {
      const res = await fetch("/api/institution/crm/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiryId: selectedInquiry.id,
          response: responseText,
          status: "resolved",
        }),
      });

      if (res.ok) {
        setSelectedInquiry(null);
        setResponseText("");
        fetchCrmData();
      }
    } catch (err) {
      console.error("Reply inquiry error:", err);
    }
  }

  return (
    <div className="space-y-6">
      {/* Success banner */}
      {successMessage && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("requests")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "requests"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <UserCheck className="h-4 w-4" />
          طلبات التسجيل في الدورات ({requests.length})
        </button>
        <button
          onClick={() => setActiveTab("inquiries")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "inquiries"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          استفسارات الطلاب والتواصل ({inquiries.length})
        </button>
      </div>

      {/* Requests Tab */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          {/* Top Bar with Filter and Search */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="ابحث باسم الطالب أو الدورة أو رقم الهاتف..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9 bg-slate-50 border-slate-200"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="all">كافة الحالات</option>
                <option value="pending">جديد (قيد الانتظار)</option>
                <option value="under_review">قيد المراجعة والتدقيق</option>
                <option value="contacted">تم التواصل</option>
                <option value="approved">تم القبول والتسجيل</option>
                <option value="rejected">مرفوض</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-slate-500">جاري تحميل طلبات التسجيل...</div>
          ) : filteredRequests.length === 0 ? (
            <Card className="p-12 text-center text-slate-500 border-dashed">
              <UserCheck className="mx-auto h-12 w-12 text-slate-300 mb-3" />
              <h3 className="text-base font-bold text-slate-700">لا توجد طلبات تسجيل مطابقة</h3>
              <p className="text-xs text-slate-400 mt-1">طلبات الطلاب القادمة من البوابة ستصل هنا مباشرة.</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((req) => (
                <Card
                  key={req.id}
                  className="border-slate-200 bg-white shadow-sm hover:shadow transition-shadow"
                >
                  <CardContent className="p-5">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      {/* Request Details */}
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-base font-bold text-slate-900">{req.applicantName}</h3>
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              req.status === "approved"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : req.status === "rejected"
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : req.status === "contacted"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : req.status === "under_review"
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {req.status === "approved"
                              ? "مقبول ومسجل"
                              : req.status === "rejected"
                              ? "مرفوض"
                              : req.status === "contacted"
                              ? "تم التواصل"
                              : req.status === "under_review"
                              ? "قيد المراجعة"
                              : "طلب جديد"}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          <span className="flex items-center gap-1 font-semibold text-blue-800">
                            <BookOpen className="h-3.5 w-3.5" />
                            {req.course.title}
                          </span>
                          {req.batch && (
                            <span className="text-slate-500">
                              (الشعبة: {req.batch.name})
                            </span>
                          )}
                          <span>•</span>
                          <span className="flex items-center gap-1 text-slate-500">
                            <PhoneCall className="h-3 w-3" />
                            {req.applicantPhone || "لا يوجد هاتف"}
                          </span>
                          {req.applicantEmail && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1 text-slate-500">
                                <Mail className="h-3 w-3" />
                                {req.applicantEmail}
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span className="text-slate-400">
                            {new Date(req.createdAt).toLocaleDateString("ar-EG")}
                          </span>
                        </div>

                        {req.notes && (
                          <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 mt-2">
                            <span className="font-semibold text-slate-700">ملاحظة الطالب: </span>
                            {req.notes}
                          </p>
                        )}
                      </div>

                      {/* Action Button */}
                      <div className="flex items-center gap-2 shrink-0">
                        {req.status !== "approved" && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedRequest(req);
                              setModalStatus("approved");
                              setActionNotes("تم تدقيق الشروط وقبول الطالب في الدورة.");
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                          >
                            <UserCheck className="ml-1.5 h-3.5 w-3.5" />
                            قبول واعتماد التسجيل
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedRequest(req);
                            setModalStatus(req.status);
                            setActionNotes(req.notes || "");
                          }}
                          className="text-xs text-slate-700"
                        >
                          تحديث الحالة
                        </Button>
                      </div>
                    </div>

                    {/* Timeline Activity Logs */}
                    {req.activityLogs && req.activityLogs.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100 space-y-1">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">سجل الإجراءات:</span>
                        {req.activityLogs.map((log) => (
                          <p key={log.id} className="text-[11px] text-slate-500 flex items-center gap-2">
                            <span>• {log.details}</span>
                            <span className="text-slate-400">({new Date(log.createdAt).toLocaleDateString("ar-EG")})</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Inquiries Tab */}
      {activeTab === "inquiries" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">استفسارات الطلاب والعملاء المهتمين</h3>
              <p className="text-xs text-slate-500">رسائل الاستفسار حول المناهج والشعب ومواعيد الدورات</p>
            </div>
          </div>

          <div className="space-y-3">
            {inquiries.length > 0 ? (
              inquiries.map((inq) => (
                <Card key={inq.id} className="border-slate-200 bg-white shadow-sm">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{inq.name}</h4>
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              inq.status === "resolved"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {inq.status === "resolved" ? "تم الرد" : "جديد / قيد المعالجة"}
                          </Badge>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          هاتف: {inq.phone || "—"} • بريد: {inq.email || "—"} • {new Date(inq.createdAt).toLocaleDateString("ar-EG")}
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedInquiry(inq);
                          setResponseText(inq.response || "");
                        }}
                        className="text-xs bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                      >
                        <Send className="ml-1 h-3 w-3" />
                        {inq.response ? "تعديل الرد" : "الرد على الاستفسار"}
                      </Button>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs text-slate-700">
                      <strong className="block text-slate-900 mb-1">{inq.subject}</strong>
                      {inq.message}
                    </div>

                    {inq.response && (
                      <div className="bg-emerald-50/70 p-3 rounded-lg border border-emerald-200 text-xs text-emerald-900">
                        <strong className="block text-emerald-800 mb-1">رد المؤسسة:</strong>
                        {inq.response}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="p-8 text-center text-slate-400">
                لا توجد استفسارات واردة حالياً.
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Modal: Process Registration Request */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                معالجة طلب التسجيل #{selectedRequest.id}
              </h3>
              <button onClick={() => setSelectedRequest(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateRequestStatus} className="space-y-3.5">
              <div className="bg-blue-50 p-3 rounded-lg text-xs space-y-1 text-blue-900">
                <div>المتقدم: <strong>{selectedRequest.applicantName}</strong></div>
                <div>الدورة: <strong>{selectedRequest.course.title}</strong></div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">تحديث حالة الطلب إلى *</label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value as any)}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                >
                  <option value="approved">قبول واعتماد التسجيل الفعلي (Enrolled)</option>
                  <option value="under_review">قيد المراجعة والتدقيق (Under Review)</option>
                  <option value="contacted">تم التواصل والمتابعة (Contacted)</option>
                  <option value="rejected">رفض الطلب (Rejected)</option>
                </select>
              </div>

              {modalStatus === "approved" && (
                <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 border border-emerald-200 leading-relaxed">
                  ✓ سيتم ربط الطالب بالدورة والشعبة تلقائياً وتثبيت تسجيله الفعلي في قاعدة البيانات وإصدار فاتورة رسوم الدورة دون تكرار أي بيانات.
                </div>
              )}

              {modalStatus === "rejected" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">سبب الرفض</label>
                  <Input
                    required
                    placeholder="مثال: عدم استيفاء الشروط أو اكتمال سعة الشعبة..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">ملاحظات داخلية / توجيهات</label>
                <textarea
                  rows={2}
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  placeholder="ملاحظات المتابعة والتواصل..."
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedRequest(null)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  تأكيد وحفظ الإجراء
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reply to Inquiry */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">الرد على استفسار الطالب</h3>
              <button onClick={() => setSelectedInquiry(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReplyInquiry} className="space-y-3.5">
              <div className="bg-slate-50 p-3 rounded-lg text-xs space-y-1 text-slate-700 border border-slate-100">
                <div>المرسل: <strong>{selectedInquiry.name}</strong></div>
                <div>الموضوع: <strong>{selectedInquiry.subject}</strong></div>
                <div className="text-slate-500 mt-1">{selectedInquiry.message}</div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">نص الرد *</label>
                <textarea
                  required
                  rows={4}
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value)}
                  placeholder="اكتب رد المؤسسة الرسمي هنا..."
                  className="w-full rounded-md border border-slate-200 p-2.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedInquiry(null)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  إرسال الرد
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
