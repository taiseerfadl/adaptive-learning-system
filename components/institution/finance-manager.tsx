"use client";

import React, { useState, useEffect } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  FileText,
  DollarSign,
  Receipt,
  Search,
  Plus,
  CheckCircle,
  AlertCircle,
  CreditCard,
  Building2,
  Calendar,
  X,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Input } from "@/components/ui";

interface TransactionItem {
  id: number;
  type: string;
  category: string;
  amount: number;
  paymentMethod: string;
  reference: string | null;
  description: string | null;
  transactionDate: string;
}

interface InvoiceItem {
  id: number;
  invoiceNumber: string;
  studentName: string | null;
  title: string;
  amount: number;
  tax: number;
  discount: number;
  total: number;
  paidAmount: number;
  status: string;
  dueDate: string | null;
  issuedAt: string;
}

export function FinanceManager() {
  const [activeTab, setActiveTab] = useState<"transactions" | "invoices">("transactions");
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalExpense: 0,
    netIncome: 0,
    totalReceivables: 0,
  });
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [txForm, setTxForm] = useState({
    type: "revenue",
    category: "رسوم دورات تدريبية",
    amount: 100,
    paymentMethod: "bank_transfer",
    reference: "",
    description: "",
  });

  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceItem | null>(null);
  const [receiptForm, setReceiptForm] = useState({
    amount: 100,
    paymentMethod: "cash",
    notes: "",
  });

  useEffect(() => {
    fetchFinancialData();
  }, []);

  async function fetchFinancialData() {
    try {
      setLoading(true);
      const [txRes, invRes, sumRes] = await Promise.all([
        fetch("/api/institution/finance/transactions"),
        fetch("/api/institution/finance/invoices"),
        fetch("/api/institution/finance/transactions?summary=true"),
      ]);

      const txData = await txRes.json();
      const invData = await invRes.json();
      const sumData = await sumRes.json();

      if (txData.success) setTransactions(txData.transactions);
      if (invData.success) setInvoices(invData.invoices);
      if (sumData.success) setSummary(sumData.summary);
    } catch (err) {
      console.error("Finance load error:", err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateTx(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/institution/finance/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...txForm,
          amount: Number(txForm.amount),
        }),
      });

      if (res.ok) {
        setIsTxModalOpen(false);
        setTxForm({
          type: "revenue",
          category: "رسوم دورات تدريبية",
          amount: 100,
          paymentMethod: "bank_transfer",
          reference: "",
          description: "",
        });
        fetchFinancialData();
      }
    } catch (err) {
      console.error("Transaction error:", err);
    }
  }

  async function handleRecordReceipt(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedInvoice) return;

    try {
      const res = await fetch("/api/institution/finance/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: selectedInvoice.id,
          amount: Number(receiptForm.amount),
          paymentMethod: receiptForm.paymentMethod,
          notes: receiptForm.notes,
        }),
      });

      if (res.ok) {
        setIsReceiptModalOpen(false);
        setSelectedInvoice(null);
        fetchFinancialData();
      }
    } catch (err) {
      console.error("Receipt error:", err);
    }
  }

  return (
    <div className="space-y-6">
      {/* Financial Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Revenues */}
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500">إجمالي الإيرادات</p>
                <h3 className="text-2xl font-extrabold text-emerald-600 mt-1">
                  ${summary.totalRevenue.toLocaleString()}
                </h3>
                <span className="text-[11px] text-emerald-700 flex items-center gap-1 mt-1">
                  <TrendingUp className="h-3 w-3" />
                  مقبوضات ومتحصلات
                </span>
              </div>
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total Expenses */}
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500">إجمالي المصروفات</p>
                <h3 className="text-2xl font-extrabold text-rose-600 mt-1">
                  ${summary.totalExpense.toLocaleString()}
                </h3>
                <span className="text-[11px] text-rose-700 flex items-center gap-1 mt-1">
                  <TrendingDown className="h-3 w-3" />
                  رواتب وتشغيل
                </span>
              </div>
              <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <TrendingDown className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Net Income */}
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500">صافي الدخل / الفائض</p>
                <h3
                  className={`text-2xl font-extrabold mt-1 ${
                    summary.netIncome >= 0 ? "text-blue-700" : "text-amber-600"
                  }`}
                >
                  ${summary.netIncome.toLocaleString()}
                </h3>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  الفارق بين الإيراد والمصروف
                </span>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total Receivables */}
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500">الرسوم المستحقة (الديون)</p>
                <h3 className="text-2xl font-extrabold text-amber-600 mt-1">
                  ${summary.totalReceivables.toLocaleString()}
                </h3>
                <span className="text-[11px] text-amber-700 mt-1 block">
                  متبقي ذمة الطلاب
                </span>
              </div>
              <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <FileText className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab("transactions")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "transactions"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <DollarSign className="h-4 w-4" />
          سجل المعاملات المالية (إيرادات ومصروفات)
        </button>
        <button
          onClick={() => setActiveTab("invoices")}
          className={`pb-3 px-4 text-sm font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === "invoices"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Receipt className="h-4 w-4" />
          الفواتير ومستحقات الدورات ({invoices.length})
        </button>
      </div>

      {/* Transactions Tab */}
      {activeTab === "transactions" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">سندات القبض والصرف</h3>
              <p className="text-xs text-slate-500">تسجيل وتتبع كافة التدفقات المالية للمؤسسة</p>
            </div>
            <Button
              onClick={() => setIsTxModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              <Plus className="ml-1 h-3.5 w-3.5" />
              تسجيل معاملة مالية
            </Button>
          </div>

          <Card className="border-slate-200 bg-white overflow-hidden shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">نوع الحركة</th>
                  <th className="p-3">البند / التصنيف</th>
                  <th className="p-3">المبلغ ($)</th>
                  <th className="p-3">طريقة الدفع</th>
                  <th className="p-3">الرقم المرجعي</th>
                  <th className="p-3">البيان / الوصف</th>
                  <th className="p-3">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {transactions.length > 0 ? (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/50">
                      <td className="p-3">
                        <Badge
                          variant="outline"
                          className={`text-xs ${
                            tx.type === "revenue"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {tx.type === "revenue" ? "سند قبض (+)" : "سند صرف (-)"}
                        </Badge>
                      </td>
                      <td className="p-3 font-bold text-slate-900">{tx.category}</td>
                      <td
                        className={`p-3 font-extrabold text-sm ${
                          tx.type === "revenue" ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {tx.type === "revenue" ? "+" : "-"}${tx.amount.toLocaleString()}
                      </td>
                      <td className="p-3 font-medium text-slate-600">
                        {tx.paymentMethod === "cash"
                          ? "نقداً"
                          : tx.paymentMethod === "bank_transfer"
                          ? "تحويل بنكي"
                          : "بطاقة / إلكتروني"}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-400">
                        {tx.reference || "—"}
                      </td>
                      <td className="p-3 text-slate-600">{tx.description || "—"}</td>
                      <td className="p-3 text-slate-500">
                        {new Date(tx.transactionDate).toLocaleDateString("ar-EG")}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      لا توجد معاملات مالية مسجلة بعد.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Invoices Tab */}
      {activeTab === "invoices" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="text-base font-bold text-slate-900">فواتير ورسوم دورات الطلاب</h3>
              <p className="text-xs text-slate-500">متابعة الفواتير المصدرة والمدفوعات والمتبقي</p>
            </div>
          </div>

          <Card className="border-slate-200 bg-white overflow-hidden shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3">رقم الفاتورة</th>
                  <th className="p-3">الطالب</th>
                  <th className="p-3">بيان الفاتورة</th>
                  <th className="p-3">الإجمالي ($)</th>
                  <th className="p-3">المسدد ($)</th>
                  <th className="p-3">المتبقي ($)</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {invoices.length > 0 ? (
                  invoices.map((inv) => {
                    const balance = inv.total - inv.paidAmount;
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/50">
                        <td className="p-3 font-mono font-bold text-blue-700">
                          {inv.invoiceNumber}
                        </td>
                        <td className="p-3 font-bold text-slate-900">{inv.studentName || "—"}</td>
                        <td className="p-3 text-slate-700">{inv.title}</td>
                        <td className="p-3 font-semibold text-slate-900">${inv.total}</td>
                        <td className="p-3 text-emerald-600 font-semibold">${inv.paidAmount}</td>
                        <td className="p-3 font-extrabold text-amber-700">${balance}</td>
                        <td className="p-3">
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              inv.status === "paid"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : inv.status === "partial"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {inv.status === "paid"
                              ? "مدفوعة بالكامل"
                              : inv.status === "partial"
                              ? "مدفوعة جزئياً"
                              : "غير مدفوعة"}
                          </Badge>
                        </td>
                        <td className="p-3">
                          {balance > 0 && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedInvoice(inv);
                                setReceiptForm({
                                  amount: balance,
                                  paymentMethod: "cash",
                                  notes: `سداد دفعة من فاتورة ${inv.invoiceNumber}`,
                                });
                                setIsReceiptModalOpen(true);
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold h-7 px-3 text-xs"
                            >
                              تحصيل دفعة
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      لا توجد فواتير منشأة حالياً.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Modal: Create Transaction */}
      {isTxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">تسجيل حركة مالية جديدة</h3>
              <button onClick={() => setIsTxModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTx} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">نوع المعاملة *</label>
                  <select
                    value={txForm.type}
                    onChange={(e) => setTxForm({ ...txForm, type: e.target.value })}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                  >
                    <option value="revenue">إيراد / سند قبض (+)</option>
                    <option value="expense">مصروف / سند صرف (-)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">المبلغ ($) *</label>
                  <Input
                    type="number"
                    required
                    value={txForm.amount}
                    onChange={(e) => setTxForm({ ...txForm, amount: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">البند / التصنيف *</label>
                <Input
                  required
                  placeholder="مثال: رسوم دورات، إيجار، تجديد تراخيص..."
                  value={txForm.category}
                  onChange={(e) => setTxForm({ ...txForm, category: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">طريقة الدفع</label>
                  <select
                    value={txForm.paymentMethod}
                    onChange={(e) => setTxForm({ ...txForm, paymentMethod: e.target.value })}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                  >
                    <option value="cash">نقداً (Cash)</option>
                    <option value="bank_transfer">تحويل بنكي</option>
                    <option value="card">بطاقة ائتمانية</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">الرقم المرجعي</label>
                  <Input
                    placeholder="TXN-001"
                    value={txForm.reference}
                    onChange={(e) => setTxForm({ ...txForm, reference: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">البيان / الوصف</label>
                <textarea
                  rows={2}
                  placeholder="شرح تفاصيل المعاملة..."
                  value={txForm.description}
                  onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
                  className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsTxModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  حفظ المعاملة
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Payment Receipt */}
      {isReceiptModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">سداد وتحصيل دفعة</h3>
              <button onClick={() => setIsReceiptModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordReceipt} className="space-y-3.5">
              <div className="bg-blue-50 p-3 rounded-lg text-xs space-y-1 text-blue-900">
                <div>الفاتورة: <strong>{selectedInvoice.invoiceNumber}</strong></div>
                <div>الطالب: <strong>{selectedInvoice.studentName}</strong></div>
                <div>المتبقي للدفع: <strong className="text-amber-700">${selectedInvoice.total - selectedInvoice.paidAmount}</strong></div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">المبلغ المحصل ($) *</label>
                  <Input
                    type="number"
                    max={selectedInvoice.total - selectedInvoice.paidAmount}
                    required
                    value={receiptForm.amount}
                    onChange={(e) => setReceiptForm({ ...receiptForm, amount: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">طريقة الدفع</label>
                  <select
                    value={receiptForm.paymentMethod}
                    onChange={(e) => setReceiptForm({ ...receiptForm, paymentMethod: e.target.value })}
                    className="w-full rounded-md border border-slate-200 p-2 text-xs text-slate-800"
                  >
                    <option value="cash">نقداً</option>
                    <option value="bank_transfer">تحويل بنكي</option>
                    <option value="card">بطاقة</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">ملاحظات سند القبض</label>
                <Input
                  value={receiptForm.notes}
                  onChange={(e) => setReceiptForm({ ...receiptForm, notes: e.target.value })}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsReceiptModalOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  إصدار الإيصال وتأكيد السداد
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
