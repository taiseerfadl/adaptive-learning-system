"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  UserCheck,
  Filter,
  CheckCircle,
  PhoneCall,
  Mail,
  BookOpen,
  Send,
  X,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  Badge,
  Input,
  SearchInput,
} from "@/components/ui";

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

const fieldClass =
  "w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-2 text-xs text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary-500)]";

function CrmManagerInner() {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "requests";

  const [requests, setRequests] = useState<RegistrationRequest[]>([]);
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [selectedInquiry, setSelectedInquiry] = useState<InquiryItem | null>(
    null,
  );
  const [responseText, setResponseText] = useState("");

  const [selectedRequest, setSelectedRequest] =
    useState<RegistrationRequest | null>(null);
  const [modalStatus, setModalStatus] =
    useState<RegistrationRequest["status"]>("approved");
  const [actionNotes, setActionNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchCrmData();
  }, [statusFilter]);

  async function fetchCrmData() {
    try {
      setLoading(true);
      const reqUrl =
        statusFilter !== "all"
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

  const followUpRequests = requests.filter(
    (r) =>
      r.status === "pending" ||
      r.status === "contacted" ||
      r.status === "under_review",
  );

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
          rejectionReason:
            modalStatus === "rejected" ? rejectionReason : undefined,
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
      {successMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-[var(--color-success-soft)] p-4 text-sm font-bold text-[var(--color-success)]">
          <CheckCircle className="h-5 w-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* TAB 1: Registration Requests */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              placeholder="ابحث باسم الطالب أو الدورة أو رقم الهاتف..."
              value={search}
              onChange={setSearch}
              className="w-full max-w-md [&_input]:bg-[var(--color-bg-soft)]"
            />
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-[var(--color-text-muted)]" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={fieldClass}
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
            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
              جاري تحميل طلبات التسجيل...
            </div>
          ) : filteredRequests.length === 0 ? (
            <Card className="border-dashed p-12 text-center shadow-none">
              <UserCheck className="mx-auto mb-3 h-12 w-12 text-[var(--color-text-muted)] opacity-50" />
              <h3 className="text-base font-bold text-[var(--color-text)]">
                لا توجد طلبات تسجيل مطابقة
              </h3>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                طلبات الطلاب القادمة من البوابة ستصل هنا مباشرة.
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((req) => (
                <Card
                  key={req.id}
                  className="shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-primary-border)]"
                >
                  <CardContent className="p-5 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-base font-bold text-[var(--color-text)]">
                            {req.applicantName}
                          </h3>
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              req.status === "approved"
                                ? "border-emerald-500/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                                : req.status === "rejected"
                                  ? "border-rose-500/30 bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                                  : req.status === "contacted"
                                    ? "border-blue-500/30 bg-[var(--color-primary-soft)] text-[var(--color-primary-500)]"
                                    : req.status === "under_review"
                                      ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-400"
                                      : "border-amber-500/30 bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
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

                        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-secondary)]">
                          <span className="flex items-center gap-1 font-semibold text-[var(--color-primary-500)]">
                            <BookOpen className="h-3.5 w-3.5" />
                            {req.course.title}
                          </span>
                          {req.batch && (
                            <span className="text-[var(--color-text-muted)]">
                              (الشعبة: {req.batch.name})
                            </span>
                          )}
                          <span>•</span>
                          <span className="flex items-center gap-1 text-[var(--color-text-muted)]">
                            <PhoneCall className="h-3 w-3" />
                            {req.applicantPhone || "لا يوجد هاتف"}
                          </span>
                          {req.applicantEmail && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1 text-[var(--color-text-muted)]">
                                <Mail className="h-3 w-3" />
                                {req.applicantEmail}
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span className="text-[var(--color-text-muted)]">
                            {new Date(req.createdAt).toLocaleDateString("ar-EG")}
                          </span>
                        </div>

                        {req.notes && (
                          <p className="mt-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-2.5 text-xs text-[var(--color-text-secondary)]">
                            <span className="font-semibold text-[var(--color-text)]">
                              ملاحظة الطالب:{" "}
                            </span>
                            {req.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {req.status !== "approved" && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedRequest(req);
                              setModalStatus("approved");
                              setActionNotes(
                                "تم تدقيق الشروط وقبول الطالب في الدورة.",
                              );
                            }}
                            className="bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <UserCheck className="me-1.5 h-3.5 w-3.5" />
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
                          className="text-xs"
                        >
                          تحديث الحالة
                        </Button>
                      </div>
                    </div>

                    {req.activityLogs && req.activityLogs.length > 0 && (
                      <div className="mt-3 space-y-1 border-t border-[var(--color-border)] pt-3">
                        <span className="block text-[10px] font-bold uppercase text-[var(--color-text-muted)]">
                          سجل الإجراءات:
                        </span>
                        {req.activityLogs.map((log) => (
                          <p
                            key={log.id}
                            className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]"
                          >
                            <span>• {log.details}</span>
                            <span>
                              ({new Date(log.createdAt).toLocaleDateString("ar-EG")})
                            </span>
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

      {/* TAB 2: Follow-up & Communication */}
      {activeTab === "followup" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
            <h3 className="text-base font-bold text-[var(--color-text)]">
              قائمة المتابعة والتواصل ({followUpRequests.length})
            </h3>
            <p className="text-xs text-[var(--color-text-muted)]">
              الطلبات النشطة التي تحتاج متابعة تواصل أو استكمال مراجعة قبل الاعتماد
            </p>
          </div>

          {followUpRequests.length === 0 ? (
            <Card className="border-dashed p-10 text-center shadow-none">
              <PhoneCall className="mx-auto mb-3 h-10 w-10 text-[var(--color-success)] opacity-80" />
              <p className="text-sm font-bold text-[var(--color-text)]">
                لا توجد طلبات بانتظار المتابعة حالياً
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {followUpRequests.map((req) => (
                <Card key={req.id} className="shadow-[var(--shadow-sm)]">
                  <CardContent className="space-y-3 p-5 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[var(--color-text)]">
                          {req.applicantName}
                        </h4>
                        <p className="text-xs text-[var(--color-primary-500)]">
                          {req.course.title}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[11px]">
                        {req.status === "contacted"
                          ? "تم التواصل"
                          : req.status === "under_review"
                            ? "قيد المراجعة"
                            : "جديد"}
                      </Badge>
                    </div>

                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-xs text-[var(--color-text-secondary)]">
                      <div>الهاتف: {req.applicantPhone || "غير متوفر"}</div>
                      <div className="mt-1">
                        البريد: {req.applicantEmail || "غير متوفر"}
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedRequest(req);
                          setModalStatus("contacted");
                          setActionNotes("تم التواصل مع المتقدم وتوضيح التفاصيل.");
                        }}
                        className="text-xs"
                      >
                        <PhoneCall className="me-1.5 h-3.5 w-3.5" />
                        تسجيل تواصل
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedRequest(req);
                          setModalStatus("approved");
                          setActionNotes("تم التأكيد وقبول الطالب.");
                        }}
                        className="text-xs"
                      >
                        اعتماد نهائي
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Inquiries */}
      {activeTab === "inquiries" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                استفسارات الطلاب والعملاء المهتمين ({inquiries.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                رسائل الاستفسار حول المناهج والشعب ومواعيد الدورات
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {inquiries.length > 0 ? (
              inquiries.map((inq) => (
                <Card key={inq.id} className="shadow-[var(--shadow-sm)]">
                  <CardContent className="space-y-3 p-5 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-[var(--color-text)]">
                            {inq.name}
                          </h4>
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              inq.status === "resolved"
                                ? "border-emerald-500/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                                : "border-amber-500/30 bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
                            }`}
                          >
                            {inq.status === "resolved"
                              ? "تم الرد"
                              : "جديد / قيد المعالجة"}
                          </Badge>
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                          هاتف: {inq.phone || "—"} • بريد: {inq.email || "—"} •{" "}
                          {new Date(inq.createdAt).toLocaleDateString("ar-EG")}
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedInquiry(inq);
                          setResponseText(inq.response || "");
                        }}
                        className="text-xs"
                      >
                        <Send className="me-1 h-3 w-3" />
                        {inq.response ? "تعديل الرد" : "الرد على الاستفسار"}
                      </Button>
                    </div>

                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-xs text-[var(--color-text-secondary)]">
                      <strong className="mb-1 block text-[var(--color-text)]">
                        {inq.subject}
                      </strong>
                      {inq.message}
                    </div>

                    {inq.response && (
                      <div className="rounded-xl border border-emerald-500/30 bg-[var(--color-success-soft)] p-3 text-xs text-[var(--color-text)]">
                        <strong className="mb-1 block text-[var(--color-success)]">
                          رد المؤسسة:
                        </strong>
                        {inq.response}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="border-dashed p-8 text-center text-xs text-[var(--color-text-muted)] shadow-none">
                لا توجد استفسارات واردة حالياً.
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Modal: Process Registration Request */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                معالجة طلب التسجيل #{selectedRequest.id}
              </h3>
              <button
                onClick={() => setSelectedRequest(null)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateRequestStatus} className="space-y-3.5">
              <div className="space-y-1 rounded-xl bg-[var(--color-primary-soft)] p-3 text-xs text-[var(--color-text)]">
                <div>
                  المتقدم: <strong>{selectedRequest.applicantName}</strong>
                </div>
                <div>
                  الدورة: <strong>{selectedRequest.course.title}</strong>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  تحديث حالة الطلب إلى *
                </label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value as any)}
                  className={fieldClass}
                >
                  <option value="approved">
                    قبول واعتماد التسجيل الفعلي (Enrolled)
                  </option>
                  <option value="under_review">
                    قيد المراجعة والتدقيق (Under Review)
                  </option>
                  <option value="contacted">
                    تم التواصل والمتابعة (Contacted)
                  </option>
                  <option value="rejected">رفض الطلب (Rejected)</option>
                </select>
              </div>

              {modalStatus === "approved" && (
                <div className="rounded-xl border border-emerald-500/30 bg-[var(--color-success-soft)] p-3 text-xs leading-relaxed text-[var(--color-success)]">
                  ✓ سيتم ربط الطالب بالدورة والشعبة تلقائياً وتثبيت تسجيله الفعلي في قاعدة البيانات وإصدار فاتورة رسوم الدورة دون تكرار أي بيانات.
                </div>
              )}

              {modalStatus === "rejected" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    سبب الرفض
                  </label>
                  <Input
                    required
                    placeholder="مثال: عدم استيفاء الشروط أو اكتمال سعة الشعبة..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  ملاحظات داخلية / توجيهات
                </label>
                <textarea
                  rows={2}
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  placeholder="ملاحظات المتابعة والتواصل..."
                  className={fieldClass}
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedRequest(null)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  تأكيد وحفظ الإجراء
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reply to Inquiry */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                الرد على استفسار الطالب
              </h3>
              <button
                onClick={() => setSelectedInquiry(null)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReplyInquiry} className="space-y-3.5">
              <div className="space-y-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-xs text-[var(--color-text-secondary)]">
                <div>
                  المرسل: <strong>{selectedInquiry.name}</strong>
                </div>
                <div>
                  الموضوع: <strong>{selectedInquiry.subject}</strong>
                </div>
                <div className="mt-1 text-[var(--color-text-muted)]">
                  {selectedInquiry.message}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  نص الرد *
                </label>
                <textarea
                  required
                  rows={4}
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value)}
                  placeholder="اكتب رد المؤسسة الرسمي هنا..."
                  className={fieldClass}
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedInquiry(null)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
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

export function CrmManager() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
          جاري تحميل علاقات العملاء...
        </div>
      }
    >
      <CrmManagerInner />
    </Suspense>
  );
}
