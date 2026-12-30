"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  FileText,
  Plus,
  ArrowUpRight,
  X,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  Badge,
  Input,
} from "@/components/ui";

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

const fieldClass =
  "w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-2 text-xs text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-primary-500)]";

function TransactionsTable({
  items,
  emptyMessage,
}: {
  items: TransactionItem[];
  emptyMessage: string;
}) {
  return (
    <Card className="overflow-hidden shadow-[var(--shadow-sm)]">
      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
            <tr>
              <th className="p-3.5">نوع الحركة</th>
              <th className="p-3.5">البند / التصنيف</th>
              <th className="p-3.5">المبلغ ($)</th>
              <th className="p-3.5">طريقة الدفع</th>
              <th className="p-3.5">الرقم المرجعي</th>
              <th className="p-3.5">البيان / الوصف</th>
              <th className="p-3.5">التاريخ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
            {items.length > 0 ? (
              items.map((tx) => (
                <tr key={tx.id} className="hover:bg-[var(--color-bg-soft)]/50">
                  <td className="p-3.5">
                    <Badge
                      variant="outline"
                      className={`text-xs ${
                        tx.type === "revenue"
                          ? "border-emerald-500/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                          : "border-rose-500/30 bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                      }`}
                    >
                      {tx.type === "revenue" ? "سند قبض (+)" : "سند صرف (-)"}
                    </Badge>
                  </td>
                  <td className="p-3.5 font-bold text-[var(--color-text)]">
                    {tx.category}
                  </td>
                  <td
                    className={`p-3.5 text-sm font-extrabold ${
                      tx.type === "revenue"
                        ? "text-[var(--color-success)]"
                        : "text-[var(--color-danger)]"
                    }`}
                  >
                    {tx.type === "revenue" ? "+" : "-"}$
                    {tx.amount.toLocaleString()}
                  </td>
                  <td className="p-3.5 font-medium">
                    {tx.paymentMethod === "cash"
                      ? "نقداً"
                      : tx.paymentMethod === "bank_transfer"
                        ? "تحويل بنكي"
                        : "بطاقة / إلكتروني"}
                  </td>
                  <td className="p-3.5 font-mono text-[11px] text-[var(--color-text-muted)]">
                    {tx.reference || "—"}
                  </td>
                  <td className="p-3.5">{tx.description || "—"}</td>
                  <td className="p-3.5 text-[var(--color-text-muted)]">
                    {new Date(tx.transactionDate).toLocaleDateString("ar-EG")}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={7}
                  className="p-8 text-center text-[var(--color-text-muted)]"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function FinanceManagerInner() {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "summary";

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalExpense: 0,
    netIncome: 0,
    totalReceivables: 0,
  });
  const [loading, setLoading] = useState(true);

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
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceItem | null>(
    null,
  );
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

  function openTxModal(defaultType: "revenue" | "expense") {
    setTxForm({
      type: defaultType,
      category:
        defaultType === "revenue" ? "رسوم دورات تدريبية" : "مصروفات تشغيلية",
      amount: 100,
      paymentMethod: "bank_transfer",
      reference: "",
      description: "",
    });
    setIsTxModalOpen(true);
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

  const revenues = transactions.filter((t) => t.type === "revenue");
  const expenses = transactions.filter((t) => t.type !== "revenue");

  return (
    <div className="space-y-6">
      {/* Financial Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-[var(--shadow-sm)]">
          <CardContent className="p-5 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  إجمالي الإيرادات
                </p>
                <h3 className="mt-1 text-2xl font-extrabold text-[var(--color-success)]">
                  ${loading ? "..." : summary.totalRevenue.toLocaleString()}
                </h3>
                <span className="mt-1 flex items-center gap-1 text-[11px] text-[var(--color-success)]">
                  <TrendingUp className="h-3 w-3" />
                  مقبوضات ومتحصلات
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-success-soft)] text-[var(--color-success)]">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-sm)]">
          <CardContent className="p-5 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  إجمالي المصروفات
                </p>
                <h3 className="mt-1 text-2xl font-extrabold text-[var(--color-danger)]">
                  ${loading ? "..." : summary.totalExpense.toLocaleString()}
                </h3>
                <span className="mt-1 flex items-center gap-1 text-[11px] text-[var(--color-danger)]">
                  <TrendingDown className="h-3 w-3" />
                  رواتب وتشغيل
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
                <TrendingDown className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-sm)]">
          <CardContent className="p-5 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  صافي الدخل / الفائض
                </p>
                <h3
                  className={`mt-1 text-2xl font-extrabold ${
                    summary.netIncome >= 0
                      ? "text-[var(--color-primary-500)]"
                      : "text-[var(--color-warning)]"
                  }`}
                >
                  ${loading ? "..." : summary.netIncome.toLocaleString()}
                </h3>
                <span className="mt-1 block text-[11px] text-[var(--color-text-muted)]">
                  الفارق بين الإيراد والمصروف
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-500)]">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-[var(--shadow-sm)]">
          <CardContent className="p-5 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-muted)]">
                  الرسوم المستحقة (الديون)
                </p>
                <h3 className="mt-1 text-2xl font-extrabold text-[var(--color-warning)]">
                  ${loading ? "..." : summary.totalReceivables.toLocaleString()}
                </h3>
                <span className="mt-1 block text-[11px] text-[var(--color-warning)]">
                  متبقي ذمة الطلاب
                </span>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-warning-soft)] text-[var(--color-warning)]">
                <FileText className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TAB 1: Financial Summary */}
      {activeTab === "summary" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                سجل المعاملات المالية الشامل ({transactions.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                تسجيل وتتبع كافة التدفقات المالية من إيرادات ومصروفات
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => openTxModal("revenue")}
                size="sm"
                className="text-xs font-bold"
              >
                <Plus className="me-1 h-3.5 w-3.5" />
                تسجيل معاملة مالية
              </Button>
              <Link href="/institution/reports">
                <Button variant="outline" size="sm" className="text-xs">
                  التقارير المالية
                  <ArrowUpRight className="ms-1 h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>

          <TransactionsTable
            items={transactions}
            emptyMessage="لا توجد معاملات مالية مسجلة بعد."
          />
        </div>
      )}

      {/* TAB 2: Revenues */}
      {activeTab === "revenue" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                سجل الإيرادات وسندات القبض ({revenues.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                كافة المتحصلات ورسوم الدورات والإيرادات المعتمدة
              </p>
            </div>
            <Button
              onClick={() => openTxModal("revenue")}
              size="sm"
              className="text-xs font-bold"
            >
              <Plus className="me-1 h-3.5 w-3.5" />
              إضافة سند قبض / إيراد
            </Button>
          </div>

          <TransactionsTable
            items={revenues}
            emptyMessage="لا توجد إيرادات مسجلة بعد."
          />
        </div>
      )}

      {/* TAB 3: Expenses */}
      {activeTab === "expense" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                سجل المصروفات وسندات الصرف ({expenses.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                الرواتب والمستحقات والمصروفات التشغيلية والإدارية
              </p>
            </div>
            <Button
              onClick={() => openTxModal("expense")}
              size="sm"
              variant="danger"
              className="text-xs font-bold"
            >
              <Plus className="me-1 h-3.5 w-3.5" />
              إضافة سند صرف / مصروف
            </Button>
          </div>

          <TransactionsTable
            items={expenses}
            emptyMessage="لا توجد مصروفات مسجلة بعد."
          />
        </div>
      )}

      {/* TAB 4: Invoices */}
      {activeTab === "invoices" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]">
            <div>
              <h3 className="text-base font-bold text-[var(--color-text)]">
                فواتير ورسوم دورات الطلاب ({invoices.length})
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">
                متابعة الفواتير المصدرة والمدفوعات والمتبقي وتحصيل الدفعات
              </p>
            </div>
          </div>

          <Card className="overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] font-semibold text-[var(--color-text-secondary)]">
                  <tr>
                    <th className="p-3.5">رقم الفاتورة</th>
                    <th className="p-3.5">الطالب</th>
                    <th className="p-3.5">بيان الفاتورة</th>
                    <th className="p-3.5">الإجمالي ($)</th>
                    <th className="p-3.5">المسدد ($)</th>
                    <th className="p-3.5">المتبقي ($)</th>
                    <th className="p-3.5">الحالة</th>
                    <th className="p-3.5">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                  {invoices.length > 0 ? (
                    invoices.map((inv) => {
                      const balance = inv.total - inv.paidAmount;
                      return (
                        <tr
                          key={inv.id}
                          className="hover:bg-[var(--color-bg-soft)]/50"
                        >
                          <td className="p-3.5 font-mono font-bold text-[var(--color-primary-500)]">
                            {inv.invoiceNumber}
                          </td>
                          <td className="p-3.5 font-bold text-[var(--color-text)]">
                            {inv.studentName || "—"}
                          </td>
                          <td className="p-3.5">{inv.title}</td>
                          <td className="p-3.5 font-semibold text-[var(--color-text)]">
                            ${inv.total}
                          </td>
                          <td className="p-3.5 font-semibold text-[var(--color-success)]">
                            ${inv.paidAmount}
                          </td>
                          <td className="p-3.5 font-extrabold text-[var(--color-warning)]">
                            ${balance}
                          </td>
                          <td className="p-3.5">
                            <Badge
                              variant="outline"
                              className={`text-xs ${
                                inv.status === "paid"
                                  ? "border-emerald-500/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                                  : inv.status === "partial"
                                    ? "border-amber-500/30 bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
                                    : "border-rose-500/30 bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                              }`}
                            >
                              {inv.status === "paid"
                                ? "مدفوعة بالكامل"
                                : inv.status === "partial"
                                  ? "مدفوعة جزئياً"
                                  : "غير مدفوعة"}
                            </Badge>
                          </td>
                          <td className="p-3.5">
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
                                className="h-7 px-3 text-xs font-semibold"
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
                      <td
                        colSpan={8}
                        className="p-8 text-center text-[var(--color-text-muted)]"
                      >
                        لا توجد فواتير منشأة حالياً.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Modal: Create Transaction */}
      {isTxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                تسجيل حركة مالية جديدة
              </h3>
              <button
                onClick={() => setIsTxModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTx} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    نوع المعاملة *
                  </label>
                  <select
                    value={txForm.type}
                    onChange={(e) =>
                      setTxForm({ ...txForm, type: e.target.value })
                    }
                    className={fieldClass}
                  >
                    <option value="revenue">إيراد / سند قبض (+)</option>
                    <option value="expense">مصروف / سند صرف (-)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    المبلغ ($) *
                  </label>
                  <Input
                    type="number"
                    required
                    value={txForm.amount}
                    onChange={(e) =>
                      setTxForm({ ...txForm, amount: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  البند / التصنيف *
                </label>
                <Input
                  required
                  placeholder="مثال: رسوم دورات، إيجار، تجديد تراخيص..."
                  value={txForm.category}
                  onChange={(e) =>
                    setTxForm({ ...txForm, category: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    طريقة الدفع
                  </label>
                  <select
                    value={txForm.paymentMethod}
                    onChange={(e) =>
                      setTxForm({ ...txForm, paymentMethod: e.target.value })
                    }
                    className={fieldClass}
                  >
                    <option value="cash">نقداً (Cash)</option>
                    <option value="bank_transfer">تحويل بنكي</option>
                    <option value="card">بطاقة ائتمانية</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    الرقم المرجعي
                  </label>
                  <Input
                    placeholder="TXN-001"
                    value={txForm.reference}
                    onChange={(e) =>
                      setTxForm({ ...txForm, reference: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  البيان / الوصف
                </label>
                <textarea
                  rows={2}
                  placeholder="شرح تفاصيل المعاملة..."
                  value={txForm.description}
                  onChange={(e) =>
                    setTxForm({ ...txForm, description: e.target.value })
                  }
                  className={fieldClass}
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsTxModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
                  حفظ المعاملة
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Payment Receipt */}
      {isReceiptModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--color-text)]">
                سداد وتحصيل دفعة
              </h3>
              <button
                onClick={() => setIsReceiptModalOpen(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordReceipt} className="space-y-3.5">
              <div className="space-y-1 rounded-xl bg-[var(--color-primary-soft)] p-3 text-xs text-[var(--color-text)]">
                <div>
                  الفاتورة: <strong>{selectedInvoice.invoiceNumber}</strong>
                </div>
                <div>
                  الطالب: <strong>{selectedInvoice.studentName}</strong>
                </div>
                <div>
                  المتبقي للدفع:{" "}
                  <strong className="text-[var(--color-warning)]">
                    ${selectedInvoice.total - selectedInvoice.paidAmount}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    المبلغ المحصل ($) *
                  </label>
                  <Input
                    type="number"
                    max={selectedInvoice.total - selectedInvoice.paidAmount}
                    required
                    value={receiptForm.amount}
                    onChange={(e) =>
                      setReceiptForm({
                        ...receiptForm,
                        amount: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    طريقة الدفع
                  </label>
                  <select
                    value={receiptForm.paymentMethod}
                    onChange={(e) =>
                      setReceiptForm({
                        ...receiptForm,
                        paymentMethod: e.target.value,
                      })
                    }
                    className={fieldClass}
                  >
                    <option value="cash">نقداً</option>
                    <option value="bank_transfer">تحويل بنكي</option>
                    <option value="card">بطاقة</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                  ملاحظات سند القبض
                </label>
                <Input
                  value={receiptForm.notes}
                  onChange={(e) =>
                    setReceiptForm({ ...receiptForm, notes: e.target.value })
                  }
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsReceiptModalOpen(false)}
                >
                  إلغاء
                </Button>
                <Button type="submit" size="sm">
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

export function FinanceManager() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-sm text-[var(--color-text-muted)]">
          جاري تحميل الإدارة المالية...
        </div>
      }
    >
      <FinanceManagerInner />
    </Suspense>
  );
}
