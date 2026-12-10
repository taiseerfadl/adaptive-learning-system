"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  CheckCircle,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Input,
  SearchInput,
} from "@/components/ui";

interface EmployeeItem {
  id: number;
  fullName: string;
  email: string | null;
  phoneNumber: string | null;
  nationalId: string | null;
  jobTitle: string;
  department: string | null;
  employmentType: string;
  basicSalary: number;
  status: string;
  hireDate: string;
}

interface LeaveItem {
  id: number;
  employeeId: number;
  employee: {
    fullName: string;
    jobTitle: string;
    department: string | null;
  };
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string | null;
  status: string;
  createdAt: string;
}

interface PayrollItem {
  id: number;
  employeeId: number;
  employee: {
    fullName: string;
    jobTitle: string;
    department: string | null;
  };
  month: number;
  year: number;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  paymentStatus: string;
  paidAt: string | null;
  notes: string | null;
}

const fieldClass =
  "w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-2 text-xs text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary-500)]";

const initialEmployeeForm = {
  fullName: "",
  email: "",
  phoneNumber: "",
  nationalId: "",
  jobTitle: "",
  department: "الشؤون الأكاديمية",
  employmentType: "full_time",
  basicSalary: 700,
};

function HrManagerInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "employees";

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const [employeeForm, setEmployeeForm] = useState(initialEmployeeForm);

  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    employeeId: "",
    leaveType: "annual",
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
    reason: "",
  });

  const [isPayrollModalOpen, setIsPayrollModalOpen] = useState(false);
  const [payrollForm, setPayrollForm] = useState({
    employeeId: "",
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    basicSalary: 700,
    allowances: 0,
    deductions: 0,
    notes: "",
  });

  useEffect(() => {
    fetchEmployees();
    fetchLeaves();
    fetchPayrolls();
  }, []);

  async function fetchEmployees() {
    try {
      setLoading(true);
      const res = await fetch("/api/institution/hr/employees");
      const data = await res.json();
      if (data.success) {
        setEmployees(data.employees);
      }
    } catch (err) {
      console.error("Error fetching employees:", err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchLeaves() {
    try {
      const res = await fetch("/api/institution/hr/leaves");
      const data = await res.json();
      if (data.success) {
        setLeaves(data.leaves);
      }
    } catch (err) {
      console.error("Error fetching leaves:", err);
    }
  }

  async function fetchPayrolls() {
    try {
      const res = await fetch("/api/institution/hr/payrolls");
      const data = await res.json();
      if (data.success) {
        setPayrolls(data.payrolls);
      }
    } catch (err) {
      console.error("Error fetching payrolls:", err);
    }
  }

  const filteredEmployees = employees.filter((emp) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      emp.fullName.toLowerCase().includes(q) ||
      emp.jobTitle.toLowerCase().includes(q) ||
      (emp.department && emp.department.toLowerCase().includes(q))
    );
  });

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/institution/hr/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...employeeForm,
          basicSalary: Number(employeeForm.basicSalary),
        }),
      });

      if (res.ok) {
        setEmployeeForm(initialEmployeeForm);
        setFeedback("تمت إضافة الموظف الجديد إلى كوادر المؤسسة بنجاح.");
        setTimeout(() => setFeedback(null), 3500);
        await fetchEmployees();
        router.push("/institution/hr");
      }
    } catch (err) {
      console.error("Create employee error:", err);
    }
  }

  async function handleCreateLeave(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/institution/hr/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(leaveForm),
      });

      if (res.ok) {
        setIsLeaveModalOpen(false);
        fetchLeaves();
      }
    } catch (err) {
      console.error("Leave error:", err);
    }
  }

  async function handleUpdateLeaveStatus(
    leaveId: number,
    status: "approved" | "rejected",
  ) {
    try {
      const res = await fetch("/api/institution/hr/leaves", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leaveId, status }),
      });

      if (res.ok) {
        fetchLeaves();
      }
    } catch (err) {
      console.error("Update leave error:", err);
    }
  }

  async function handleCreatePayroll(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/institution/hr/payrolls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: Number(payrollForm.employeeId),
          month: Number(payrollForm.month),
          year: Number(payrollForm.year),
          basicSalary: Number(payrollForm.basicSalary),
          allowances: Number(payrollForm.allowances),
          deductions: Number(payrollForm.deductions),
          notes: payrollForm.notes,
        }),
      });

      if (res.ok) {
        setIsPayrollModalOpen(false);
        fetchPayrolls();
      }
    } catch (err) {
      console.error("Payroll error:", err);
    }
  }

  async function handlePaySalary(payrollId: number) {
    if (
      !confirm(
        "هل تريد تأكيد صرف الراتب وقيد المعاملة المالية في المصروفات؟",
      )
    )
      return;
    try {
      const res = await fetch("/api/institution/hr/payrolls", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payrollId, paymentStatus: "paid" }),
      });

      if (res.ok) {
        fetchPayrolls();
      }
    } catch (err) {
      console.error("Pay salary error:", err);
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-[var(--color-success-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-success)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* TAB 1: Employees */}
      {activeTab === "employees" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              placeholder="ابحث بالاسم أو المسمى الوظيفي أو القسم..."
              value={search}
              onChange={setSearch}
              className="w-full max-w-md [&_input]:bg-[var(--color-bg-soft)]"
            />
            <Link href="/institution/hr?tab=add">
              <Button size="sm" className="text-xs font-bold">
                <Plus className="me-1 h-3.5 w-3.5" />
                إضافة موظف جديد
              </Button>
            </Link>
          </div>

          <Card className="overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="p-3.5">اسم الموظف</th>
                    <th className="p-3.5">المسمى الوظيفي</th>
                    <th className="p-3.5">القسم الإداري</th>
                    <th className="p-3.5">نوع العقد</th>
                    <th className="p-3.5">الراتب الأساسي</th>
                    <th className="p-3.5">تاريخ التعيين</th>
                    <th className="p-3.5">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-8 text-center text-[var(--color-text-muted)]"
                      >
                        جاري تحميل بيانات الموظفين...
                      </td>
                    </tr>
                  ) : filteredEmployees.length > 0 ? (
                    filteredEmployees.map((emp) => (
                      <tr
                        key={emp.id}
                        className="hover:bg-[var(--color-bg-soft)]/50"
                      >
                        <td className="p-3.5 font-bold text-[var(--color-text)]">
                          {emp.fullName}
                          {emp.phoneNumber && (
                            <div className="text-[11px] font-normal text-[var(--color-text-muted)]">
                              {emp.phoneNumber}
                            </div>
                          )}
                        </td>
                        <td className="p-3.5 font-medium text-[var(--color-text)]">
                          {emp.jobTitle}
                        </td>
                        <td className="p-3.5">{emp.department || "—"}</td>
                        <td className="p-3.5">
                          {emp.employmentType === "full_time"
                            ? "دوام كامل"
                            : "دوام جزئي / عقد"}
                        </td>
                        <td className="p-3.5 font-bold text-[var(--color-text)]">
                          ${emp.basicSalary.toLocaleString()}
                        </td>
                        <td className="p-3.5 text-[var(--color-text-muted)]">
                          {new Date(emp.hireDate).toLocaleDateString("ar-EG")}
                        </td>
                        <td className="p-3.5">
                          <Badge
                            variant="outline"
                            className="border-emerald-500/30 bg-[var(--color-success-soft)] text-xs text-[var(--color-success)]"
                          >
                            {emp.status === "active"
                              ? "على رأس العمل"
                              : emp.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-8 text-center text-[var(--color-text-muted)]"
                      >
                        لا يوجد موظفون مسجلون.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: Add Employee inline */}
      {activeTab === "add" && (
        <Card className="mx-auto max-w-2xl shadow-[var(--shadow-sm)]">
          <CardHeader className="p-6 sm:p-6">
            <CardTitle className="text-lg">إضافة موظف جديد</CardTitle>
            <p className="text-xs text-[var(--color-text-muted)]">
              أدخل البيانات الوظيفية والمالية الأساسية للموظف لتسجيله في سجل الكوادر.
            </p>
          </CardHeader>
          <CardContent className="p-6 pt-5 sm:p-6 sm:pt-5">
            <form onSubmit={handleCreateEmployee} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  الاسم الكامل *
                </label>
                <Input
                  required
                  placeholder="الاسم الرباعي للموظف"
                  value={employeeForm.fullName}
                  onChange={(e) =>
                    setEmployeeForm({ ...employeeForm, fullName: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    المسمى الوظيفي *
                  </label>
                  <Input
                    required
                    placeholder="مثال: منسق تدريب"
                    value={employeeForm.jobTitle}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        jobTitle: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    القسم الإداري
                  </label>
                  <Input
                    value={employeeForm.department}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        department: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    رقم الهاتف
                  </label>
                  <Input
                    value={employeeForm.phoneNumber}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        phoneNumber: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    نوع العقد
                  </label>
                  <select
                    value={employeeForm.employmentType}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        employmentType: e.target.value,
                      })
                    }
                    className={fieldClass}
                  >
                    <option value="full_time">دوام كامل</option>
                    <option value="part_time">دوام جزئي / عقد</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    الراتب الأساسي ($)
                  </label>
                  <Input
                    type="number"
                    value={employeeForm.basicSalary}
                    onChange={(e) =>
                      setEmployeeForm({
                        ...employeeForm,
                        basicSalary: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-4">
                <Link href="/institution/hr">
                  <Button type="button" variant="outline">
                    إلغاء
                  </Button>
                </Link>
                <Button type="submit">حفظ الموظف</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: Leaves */}
      {activeTab === "leaves" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                سجل طلبات الإجازات والحضور ({leaves.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                متابعة إجازات الموظفين، حالات الحضور، واعتماد الطلبات
              </p>
            </div>
            <Button
              onClick={() => setIsLeaveModalOpen(true)}
              size="sm"
              className="text-xs font-bold"
            >
              <Plus className="me-1 h-3.5 w-3.5" />
              طلب إجازة جديد
            </Button>
          </div>

          <Card className="overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="p-3.5">الموظف</th>
                    <th className="p-3.5">نوع الإجازة</th>
                    <th className="p-3.5">من تاريخ</th>
                    <th className="p-3.5">إلى تاريخ</th>
                    <th className="p-3.5">السبب / التبرير</th>
                    <th className="p-3.5">الحالة</th>
                    <th className="p-3.5">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                  {leaves.length > 0 ? (
                    leaves.map((leave) => (
                      <tr
                        key={leave.id}
                        className="hover:bg-[var(--color-bg-soft)]/50"
                      >
                        <td className="p-3.5 font-bold text-[var(--color-text)]">
                          {leave.employee?.fullName}
                          <div className="text-[11px] font-normal text-[var(--color-text-muted)]">
                            {leave.employee?.jobTitle}
                          </div>
                        </td>
                        <td className="p-3.5 font-medium">
                          {leave.leaveType === "annual"
                            ? "سنوية اعتيادية"
                            : leave.leaveType === "sick"
                              ? "مرضية"
                              : "طارئة"}
                        </td>
                        <td className="p-3.5">
                          {new Date(leave.startDate).toLocaleDateString("ar-EG")}
                        </td>
                        <td className="p-3.5">
                          {new Date(leave.endDate).toLocaleDateString("ar-EG")}
                        </td>
                        <td className="p-3.5 text-[var(--color-text-muted)]">
                          {leave.reason || "—"}
                        </td>
                        <td className="p-3.5">
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              leave.status === "approved"
                                ? "border-emerald-500/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                                : leave.status === "rejected"
                                  ? "border-rose-500/30 bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                                  : "border-amber-500/30 bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
                            }`}
                          >
                            {leave.status === "approved"
                              ? "معتمدة"
                              : leave.status === "rejected"
                                ? "مرفوضة"
                                : "قيد المراجعة"}
                          </Badge>
                        </td>
                        <td className="p-3.5">
                          {leave.status === "pending" && (
                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                onClick={() =>
                                  handleUpdateLeaveStatus(leave.id, "approved")
                                }
                                className="h-7 bg-emerald-600 px-2.5 text-xs text-white hover:bg-emerald-700"
                              >
                                قبول
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleUpdateLeaveStatus(leave.id, "rejected")
                                }
                                className="h-7 px-2.5 text-xs text-[var(--color-danger)]"
                              >
                                رفض
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-8 text-center text-[var(--color-text-muted)]"
                      >
                        لا توجد طلبات إجازة مسجلة.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: Payroll */}
      {activeTab === "payroll" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                مسيرات الرواتب والمستحقات المالية ({payrolls.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                إعداد كشوف الرواتب، البدلات، الخصميات، وصرف المستحقات
              </p>
            </div>
            <Button
              onClick={() => setIsPayrollModalOpen(true)}
              size="sm"
              className="text-xs font-bold"
            >
              <Plus className="me-1 h-3.5 w-3.5" />
              إدراج مسير راتب
            </Button>
          </div>

          <Card className="overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="p-3.5">الموظف</th>
                    <th className="p-3.5">الشهر / السنة</th>
                    <th className="p-3.5">الراتب الأساسي</th>
                    <th className="p-3.5">البدلات</th>
                    <th className="p-3.5">الخصميات</th>
                    <th className="p-3.5">صافي الراتب</th>
                    <th className="p-3.5">حالة الصرف</th>
                    <th className="p-3.5">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                  {payrolls.length > 0 ? (
                    payrolls.map((pay) => (
                      <tr
                        key={pay.id}
                        className="hover:bg-[var(--color-bg-soft)]/50"
                      >
                        <td className="p-3.5 font-bold text-[var(--color-text)]">
                          {pay.employee?.fullName}
                          <div className="text-[11px] font-normal text-[var(--color-text-muted)]">
                            {pay.employee?.jobTitle}
                          </div>
                        </td>
                        <td className="p-3.5 font-semibold text-[var(--color-text)]">
                          {pay.month} / {pay.year}
                        </td>
                        <td className="p-3.5 font-medium">${pay.basicSalary}</td>
                        <td className="p-3.5 text-[var(--color-success)]">
                          +${pay.allowances}
                        </td>
                        <td className="p-3.5 text-[var(--color-danger)]">
                          -${pay.deductions}
                        </td>
                        <td className="p-3.5 font-extrabold text-[var(--color-primary-500)]">
                          ${pay.netSalary}
                        </td>
                        <td className="p-3.5">
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              pay.paymentStatus === "paid"
                                ? "border-emerald-500/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                                : "border-amber-500/30 bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
                            }`}
                          >
                            {pay.paymentStatus === "paid"
                              ? "تم الصرف"
                              : "قيد المراجعة"}
                          </Badge>
                        </td>
                        <td className="p-3.5">
                          {pay.paymentStatus !== "paid" ? (
                            <Button
                              size="sm"
                              onClick={() => handlePaySalary(pay.id)}
                              className="h-7 px-3 text-xs font-semibold"
                            >
                              صرف الراتب
                            </Button>
                          ) : (
                            <span className="flex items-center gap-1 text-[11px] text-[var(--color-text-muted)]">
                              <CheckCircle className="h-3 w-3 text-[var(--color-success)]" />
                              تم التحويل
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={8}
                        className="p-8 text-center text-[var(--color-text-muted)]"
                      >
                        لا توجد مسيرات رواتب مضافة.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Modal: Create Leave */}
      {isLeaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                تسجيل طلب إجازة
              </h3>
              <button
                onClick={() => setIsLeaveModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLeave} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  الموظف *
                </label>
                <select
                  required
                  value={leaveForm.employeeId}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, employeeId: e.target.value })
                  }
                  className={fieldClass}
                >
                  <option value="">اختر الموظف...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.jobTitle})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  نوع الإجازة
                </label>
                <select
                  value={leaveForm.leaveType}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, leaveType: e.target.value })
                  }
                  className={fieldClass}
                >
                  <option value="annual">إجازة اعتيادية سنوية</option>
                  <option value="sick">إجازة مرضية</option>
                  <option value="emergency">إجازة اضطرارية / طارئة</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    من تاريخ *
                  </label>
                  <Input
                    type="date"
                    required
                    value={leaveForm.startDate}
                    onChange={(e) =>
                      setLeaveForm({ ...leaveForm, startDate: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    إلى تاريخ *
                  </label>
                  <Input
                    type="date"
                    required
                    value={leaveForm.endDate}
                    onChange={(e) =>
                      setLeaveForm({ ...leaveForm, endDate: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  سبب الإجازة
                </label>
                <Input
                  value={leaveForm.reason}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, reason: e.target.value })
                  }
                  placeholder="سبب أو مبرر الإجازة..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsLeaveModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  إرسال الطلب
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Payroll */}
      {isPayrollModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                إدراج مسير راتب
              </h3>
              <button
                onClick={() => setIsPayrollModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePayroll} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  الموظف *
                </label>
                <select
                  required
                  value={payrollForm.employeeId}
                  onChange={(e) => {
                    const empId = e.target.value;
                    const emp = employees.find((x) => String(x.id) === empId);
                    setPayrollForm({
                      ...payrollForm,
                      employeeId: empId,
                      basicSalary: emp
                        ? emp.basicSalary
                        : payrollForm.basicSalary,
                    });
                  }}
                  className={fieldClass}
                >
                  <option value="">اختر الموظف...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} (${emp.basicSalary})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    الشهر *
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    value={payrollForm.month}
                    onChange={(e) =>
                      setPayrollForm({
                        ...payrollForm,
                        month: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    السنة *
                  </label>
                  <Input
                    type="number"
                    value={payrollForm.year}
                    onChange={(e) =>
                      setPayrollForm({
                        ...payrollForm,
                        year: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    الأساسي ($)
                  </label>
                  <Input
                    type="number"
                    value={payrollForm.basicSalary}
                    onChange={(e) =>
                      setPayrollForm({
                        ...payrollForm,
                        basicSalary: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    البدلات (+)
                  </label>
                  <Input
                    type="number"
                    value={payrollForm.allowances}
                    onChange={(e) =>
                      setPayrollForm({
                        ...payrollForm,
                        allowances: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    الخصميات (-)
                  </label>
                  <Input
                    type="number"
                    value={payrollForm.deductions}
                    onChange={(e) =>
                      setPayrollForm({
                        ...payrollForm,
                        deductions: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsPayrollModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  حفظ المسير
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function HrManager() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
          جاري تحميل الموارد البشرية...
        </div>
      }
    >
      <HrManagerInner />
    </Suspense>
  );
}
