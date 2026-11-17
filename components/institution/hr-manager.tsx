"use client";

import React, { useState, useEffect } from "react";
import {
  Briefcase,
  Users,
  Search,
  Plus,
  Calendar,
  DollarSign,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  BadgeAlert,
  ArrowUpRight,
  X,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Input } from "@/components/ui";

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

export function HrManager() {
  const [activeTab, setActiveTab] = useState<"employees" | "leaves" | "payroll">("employees");
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Modals state
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [employeeForm, setEmployeeForm] = useState({
    fullName: "",
    email: "",
    phoneNumber: "",
    nationalId: "",
    jobTitle: "",
    department: "الشؤون الأكاديمية",
    employmentType: "full_time",
    basicSalary: 700,
  });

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
        setIsEmployeeModalOpen(false);
        setEmployeeForm({
          fullName: "",
          email: "",
          phoneNumber: "",
          nationalId: "",
          jobTitle: "",
          department: "الشؤون الأكاديمية",
          employmentType: "full_time",
          basicSalary: 700,
        });
        fetchEmployees();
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

  async function handleUpdateLeaveStatus(leaveId: number, status: "approved" | "rejected") {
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
    if (!confirm("هل تريد تأكيد صرف الراتب وقيد المعاملة المالية في المصروفات؟")) return;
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
      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("employees")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "employees"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="h-4 w-4" />
          الموظفون والكوادر ({employees.length})
        </button>
        <button
          onClick={() => setActiveTab("leaves")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "leaves"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Calendar className="h-4 w-4" />
          طلبات الإجازات ({leaves.filter((l) => l.status === "pending").length} معلق)
        </button>
        <button
          onClick={() => setActiveTab("payroll")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "payroll"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <DollarSign className="h-4 w-4" />
          مسيرات الرواتب والمستحقات
        </button>
      </div>

      {/* Employees Tab */}
      {activeTab === "employees" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="ابحث بالاسم أو المسمى الوظيفي أو القسم..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9 bg-slate-50 border-slate-200"
              />
            </div>
            <Button
              onClick={() => setIsEmployeeModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              <Plus className="ml-1 h-3.5 w-3.5" />
              إضافة موظف جديد
            </Button>
          </div>

          <Card className="border-slate-200 bg-white overflow-hidden shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">اسم الموظف</th>
                  <th className="p-3">المسمى الوظيفي</th>
                  <th className="p-3">القسم الإداري</th>
                  <th className="p-3">نوع العقد</th>
                  <th className="p-3">الراتب الأساسي</th>
                  <th className="p-3">تاريخ التعيين</th>
                  <th className="p-3">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredEmployees.length > 0 ? (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-bold text-slate-900">
                        {emp.fullName}
                        {emp.phoneNumber && (
                          <div className="text-[11px] font-normal text-slate-400">
                            {emp.phoneNumber}
                          </div>
                        )}
                      </td>
                      <td className="p-3 font-medium text-slate-800">{emp.jobTitle}</td>
                      <td className="p-3">{emp.department || "—"}</td>
                      <td className="p-3">
                        {emp.employmentType === "full_time" ? "دوام كامل" : "دوام جزئي / عقد"}
                      </td>
                      <td className="p-3 font-bold text-slate-900">
                        ${emp.basicSalary.toLocaleString()}
                      </td>
                      <td className="p-3 text-slate-500">
                        {new Date(emp.hireDate).toLocaleDateString("ar-EG")}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs"
                        >
                          {emp.status === "active" ? "على رأس العمل" : emp.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      لا يوجد موظفون مسجلون.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Leaves Tab */}
      {activeTab === "leaves" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">سجل طلبات الإجازات</h3>
              <p className="text-xs text-slate-500">متابعة إجازات الموظفين واعتمادها</p>
            </div>
            <Button
              onClick={() => setIsLeaveModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              <Plus className="ml-1 h-3.5 w-3.5" />
              طلب إجازة جديد
            </Button>
          </div>

          <Card className="border-slate-200 bg-white overflow-hidden shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">الموظف</th>
                  <th className="p-3">نوع الإجازة</th>
                  <th className="p-3">من تاريخ</th>
                  <th className="p-3">إلى تاريخ</th>
                  <th className="p-3">السبب / التبرير</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {leaves.length > 0 ? (
                  leaves.map((leave) => (
                    <tr key={leave.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-bold text-slate-900">
                        {leave.employee?.fullName}
                        <div className="text-[11px] font-normal text-slate-400">
                          {leave.employee?.jobTitle}
                        </div>
                      </td>
                      <td className="p-3 font-medium">
                        {leave.leaveType === "annual" ? "سنوية اعتيادية" : leave.leaveType === "sick" ? "مرضية" : "طارئة"}
                      </td>
                      <td className="p-3">{new Date(leave.startDate).toLocaleDateString("ar-EG")}</td>
                      <td className="p-3">{new Date(leave.endDate).toLocaleDateString("ar-EG")}</td>
                      <td className="p-3 text-slate-500">{leave.reason || "—"}</td>
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={`text-xs ${
                            leave.status === "approved"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : leave.status === "rejected"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {leave.status === "approved" ? "معتمدة" : leave.status === "rejected" ? "مرفوضة" : "قيد المراجعة"}
                        </Badge>
                      </td>
                      <td className="p-3">
                        {leave.status === "pending" && (
                          <div className="flex items-center gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => handleUpdateLeaveStatus(leave.id, "approved")}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 px-2 text-xs"
                            >
                              قبول
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleUpdateLeaveStatus(leave.id, "rejected")}
                              className="text-rose-600 hover:bg-rose-50 h-7 px-2 text-xs"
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
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      لا توجد طلبات إجازة مسجلة.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Payroll Tab */}
      {activeTab === "payroll" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">مسيرات الرواتب والمستحقات المالية</h3>
              <p className="text-xs text-slate-500">إعداد كشوف الرواتب، البدلات، الخصميات، وصرف المستحقات</p>
            </div>
            <Button
              onClick={() => setIsPayrollModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              <Plus className="ml-1 h-3.5 w-3.5" />
              إدراج مسير راتب
            </Button>
          </div>

          <Card className="border-slate-200 bg-white overflow-hidden shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">الموظف</th>
                  <th className="p-3">الشهر / السنة</th>
                  <th className="p-3">الراتب الأساسي</th>
                  <th className="p-3">البدلات</th>
                  <th className="p-3">الخصميات</th>
                  <th className="p-3">صافي الراتب</th>
                  <th className="p-3">حالة الصرف</th>
                  <th className="p-3">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {payrolls.length > 0 ? (
                  payrolls.map((pay) => (
                    <tr key={pay.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-bold text-slate-900">
                        {pay.employee?.fullName}
                        <div className="text-[11px] font-normal text-slate-400">
                          {pay.employee?.jobTitle}
                        </div>
                      </td>
                      <td className="p-3 font-semibold text-slate-800">
                        {pay.month} / {pay.year}
                      </td>
                      <td className="p-3 font-medium text-slate-700">${pay.basicSalary}</td>
                      <td className="p-3 text-emerald-600">+${pay.allowances}</td>
                      <td className="p-3 text-rose-600">-${pay.deductions}</td>
                      <td className="p-3 font-extrabold text-blue-900">${pay.netSalary}</td>
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={`text-xs ${
                            pay.paymentStatus === "paid"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {pay.paymentStatus === "paid" ? "تم الصرف" : "قيد المراجعة"}
                        </Badge>
                      </td>
                      <td className="p-3">
                        {pay.paymentStatus !== "paid" ? (
                          <Button
                            size="sm"
                            onClick={() => handlePaySalary(pay.id)}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold h-7 px-3 text-xs"
                          >
                            صرف الراتب
                          </Button>
                        ) : (
                          <span className="text-[11px] text-slate-400 flex items-center gap-1">
                            <CheckCircle className="h-3 w-3 text-emerald-600" />
                            تم التحويل
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      لا توجد مسيرات رواتب مضافة.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Modal: Create Employee */}
      {isEmployeeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">إضافة موظف جديد</h3>
              <button onClick={() => setIsEmployeeModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEmployee} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الاسم الكامل *</label>
                <Input
                  required
                  placeholder="الاسم الرباعي للموظف"
                  value={employeeForm.fullName}
                  onChange={(e) => setEmployeeForm({ ...employeeForm, fullName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">المسمى الوظيفي *</label>
                  <Input
                    required
                    placeholder="مثال: منسق تدريب"
                    value={employeeForm.jobTitle}
                    onChange={(e) => setEmployeeForm({ ...employeeForm, jobTitle: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">القسم الإداري</label>
                  <Input
                    value={employeeForm.department}
                    onChange={(e) => setEmployeeForm({ ...employeeForm, department: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">رقم الهاتف</label>
                  <Input
                    value={employeeForm.phoneNumber}
                    onChange={(e) => setEmployeeForm({ ...employeeForm, phoneNumber: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">الراتب الأساسي ($)</label>
                  <Input
                    type="number"
                    value={employeeForm.basicSalary}
                    onChange={(e) => setEmployeeForm({ ...employeeForm, basicSalary: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsEmployeeModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  حفظ الموظف
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Leave */}
      {isLeaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">تسجيل طلب إجازة</h3>
              <button onClick={() => setIsLeaveModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLeave} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الموظف *</label>
                <select
                  required
                  value={leaveForm.employeeId}
                  onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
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
                <label className="text-xs font-semibold text-slate-700">نوع الإجازة</label>
                <select
                  value={leaveForm.leaveType}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                >
                  <option value="annual">إجازة اعتيادية سنوية</option>
                  <option value="sick">إجازة مرضية</option>
                  <option value="emergency">إجازة اضطرارية / طارئة</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">من تاريخ *</label>
                  <Input
                    type="date"
                    required
                    value={leaveForm.startDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">إلى تاريخ *</label>
                  <Input
                    type="date"
                    required
                    value={leaveForm.endDate}
                    onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">سبب الإجازة</label>
                <Input
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  placeholder="سبب أو مبرر الإجازة..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsLeaveModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  إرسال الطلب
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Payroll */}
      {isPayrollModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">إدراج مسير راتب</h3>
              <button onClick={() => setIsPayrollModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePayroll} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الموظف *</label>
                <select
                  required
                  value={payrollForm.employeeId}
                  onChange={(e) => {
                    const empId = e.target.value;
                    const emp = employees.find((x) => String(x.id) === empId);
                    setPayrollForm({
                      ...payrollForm,
                      employeeId: empId,
                      basicSalary: emp ? emp.basicSalary : payrollForm.basicSalary,
                    });
                  }}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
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
                  <label className="text-xs font-semibold text-slate-700">الشهر *</label>
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    value={payrollForm.month}
                    onChange={(e) => setPayrollForm({ ...payrollForm, month: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">السنة *</label>
                  <Input
                    type="number"
                    value={payrollForm.year}
                    onChange={(e) => setPayrollForm({ ...payrollForm, year: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">الأساسي ($)</label>
                  <Input
                    type="number"
                    value={payrollForm.basicSalary}
                    onChange={(e) => setPayrollForm({ ...payrollForm, basicSalary: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">البدلات (+)</label>
                  <Input
                    type="number"
                    value={payrollForm.allowances}
                    onChange={(e) => setPayrollForm({ ...payrollForm, allowances: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">الخصميات (-)</label>
                  <Input
                    type="number"
                    value={payrollForm.deductions}
                    onChange={(e) => setPayrollForm({ ...payrollForm, deductions: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsPayrollModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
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
