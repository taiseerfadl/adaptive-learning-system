"use client";

import * as React from "react";
import { useCallback, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui";
import { useQuestionBank } from "@/hooks/use-question-bank";
import type { QuestionSummary } from "@/types/question-bank";

// ─── Label maps ──────────────────────────────────────────────────────────────

const TYPE_LABELS: Record<string, string> = {
  multiple_choice: "اختيار متعدد",
  true_false: "صح/خطأ",
  fill_blank: "ملء الفراغ",
  matching: "مطابقة",
  ordering: "ترتيب",
  essay: "مقال",
};

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "سهل",
  medium: "متوسط",
  hard: "صعب",
};

const BLOOM_LABELS: Record<string, string> = {
  remember: "تذكّر",
  understand: "فهم",
  apply: "تطبيق",
  analyze: "تحليل",
  evaluate: "تقييم",
  create: "إبداع",
};

function statusLabel(
  item: QuestionSummary,
): { text: string; variant: "success" | "secondary" | "outline" } {
  if (item.deletedAt !== null) return { text: "محذوف", variant: "outline" };
  if (!item.isActive) return { text: "معطّل", variant: "secondary" };
  return { text: "نشط", variant: "success" };
}

function truncatePrompt(prompt: string, max = 80): string {
  if (prompt.length <= max) return prompt;
  return prompt.slice(0, max) + "…";
}

function getActionErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return "يجب تسجيل الدخول للقيام بهذا الإجراء";
    case 403:
      return "ليس لديك صلاحية تنفيذ هذا الإجراء";
    case 404:
      return "السؤال المطلوب غير موجود";
    case 409:
      return "تعذّر تنفيذ الإجراء على السؤال في حالته الحالية";
    default:
      return "حدث خطأ أثناء تنفيذ العملية، يرجى المحاولة مرة أخرى";
  }
}

// ─── Skeleton rows ───────────────────────────────────────────────────────────

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 6 }).map((__, j) => (
            <TableCell key={j}>
              <Skeleton className="h-4 w-full" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function QuestionList() {
  const router = useRouter();
  const pathname = usePathname();
  const basePath = pathname?.startsWith("/institution/questions")
    ? "/institution/questions"
    : "/instructor/questions";

  const [typeFilter, setTypeFilter] = useState<string>("");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("");
  const [bloomFilter, setBloomFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [searchInput, setSearchInput] = useState<string>("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  // Toast state
  const [toastOpen, setToastOpen] = useState(false);
  const [toastVariant, setToastVariant] = useState<"success" | "destructive">(
    "destructive",
  );
  const [toastTitle, setToastTitle] = useState("خطأ في التحميل");
  const [toastDescription, setToastDescription] = useState(
    "حدث خطأ أثناء تحميل الأسئلة. يرجى المحاولة مرة أخرى.",
  );

  // Action state & double-submit lock
  const actionLockRef = useRef(false);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [actingQuestionId, setActingQuestionId] = useState<number | null>(null);

  const showToast = useCallback(
    (
      variant: "success" | "destructive",
      title: string,
      description: string,
    ) => {
      setToastVariant(variant);
      setToastTitle(title);
      setToastDescription(description);
      setToastOpen(true);
    },
    [],
  );

  const { data, loading, error, statusCode, refetch } = useQuestionBank({
    type: typeFilter || undefined,
    difficulty: difficultyFilter || undefined,
    bloomLevel: bloomFilter || undefined,
    search: search || undefined,
    includeArchived,
    page,
    pageSize: PAGE_SIZE,
  });

  // Show toast on generic fetch error
  const prevError = useRef(false);
  React.useEffect(() => {
    if (error && !prevError.current) {
      showToast(
        "destructive",
        "خطأ في التحميل",
        "حدث خطأ أثناء تحميل الأسئلة. يرجى المحاولة مرة أخرى.",
      );
    }
    prevError.current = error;
  }, [error, showToast]);

  const handleSearch = useCallback(() => {
    setSearch(searchInput);
    setPage(1);
  }, [searchInput]);

  const handleFilterChange = useCallback(() => {
    setPage(1);
  }, []);

  const handleConfirmDelete = async () => {
    if (actionLockRef.current || deleteTargetId === null) return;
    const targetId = deleteTargetId;
    actionLockRef.current = true;
    setActingQuestionId(targetId);

    try {
      const res = await fetch(`/api/instructor/questions/${targetId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        showToast("destructive", "تعذّر الحذف", getActionErrorMessage(res.status));
        return;
      }

      setDeleteTargetId(null);
      showToast("success", "تم الحذف", "تم نقل السؤال إلى المؤرشف بنجاح");

      if (!includeArchived && (data?.items.length ?? 0) <= 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      } else {
        refetch();
      }
    } catch {
      showToast(
        "destructive",
        "تعذّر الحذف",
        "حدث خطأ أثناء تنفيذ العملية، يرجى المحاولة مرة أخرى",
      );
    } finally {
      actionLockRef.current = false;
      setActingQuestionId(null);
    }
  };

  const handleRestore = async (questionId: number) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setActingQuestionId(questionId);

    try {
      const res = await fetch(`/api/instructor/questions/${questionId}/restore`, {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        showToast(
          "destructive",
          "تعذّر الاستعادة",
          getActionErrorMessage(res.status),
        );
        return;
      }

      showToast("success", "تمت الاستعادة", "تمت استعادة السؤال بنجاح");
      refetch();
    } catch {
      showToast(
        "destructive",
        "تعذّر الاستعادة",
        "حدث خطأ أثناء تنفيذ العملية، يرجى المحاولة مرة أخرى",
      );
    } finally {
      actionLockRef.current = false;
      setActingQuestionId(null);
    }
  };

  // ── Render ──

  // 401 / 403 static messages — no server text shown
  if (statusCode === 401) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          يجب تسجيل الدخول للوصول إلى هذه الصفحة
        </p>
      </div>
    );
  }
  if (statusCode === 403) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <p className="text-lg font-semibold text-[var(--color-text)]">
          ليس لديك صلاحية الوصول إلى هذه الصفحة
        </p>
      </div>
    );
  }

  const totalPages = data?.totalPages ?? 1;

  return (
    <ToastProvider>
      <div className="flex flex-col gap-6 p-6">
        {/* Page header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-[var(--color-text)]">
            بنك الأسئلة
          </h1>
          <Button onClick={() => router.push(`${basePath}/new`)}>
            سؤال جديد
          </Button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-end gap-3">
          {/* Text search */}
          <div className="flex flex-1 min-w-48 gap-2">
            <Input
              placeholder="بحث في نص السؤال…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
              className="flex-1"
            />
            <Button variant="outline" size="sm" onClick={handleSearch}>
              بحث
            </Button>
          </div>

          {/* Type filter */}
          <Select
            value={typeFilter}
            onValueChange={(v) => {
              setTypeFilter(v === "all" ? "" : v);
              handleFilterChange();
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="النوع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              {Object.entries(TYPE_LABELS).map(([k, label]) => (
                <SelectItem key={k} value={k}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Difficulty filter */}
          <Select
            value={difficultyFilter}
            onValueChange={(v) => {
              setDifficultyFilter(v === "all" ? "" : v);
              handleFilterChange();
            }}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="الصعوبة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              {Object.entries(DIFFICULTY_LABELS).map(([k, label]) => (
                <SelectItem key={k} value={k}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Bloom filter */}
          <Select
            value={bloomFilter}
            onValueChange={(v) => {
              setBloomFilter(v === "all" ? "" : v);
              handleFilterChange();
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="مستوى Bloom" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              {Object.entries(BLOOM_LABELS).map(([k, label]) => (
                <SelectItem key={k} value={k}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Include archived */}
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Checkbox
              checked={includeArchived}
              onCheckedChange={(checked) => {
                setIncludeArchived(!!checked);
                handleFilterChange();
              }}
            />
            عرض المؤرشف
          </label>
        </div>

        {/* Table / states */}
        {loading ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>السؤال</TableHead>
                <TableHead>النوع</TableHead>
                <TableHead>الصعوبة</TableHead>
                <TableHead>Bloom</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <SkeletonRows />
            </TableBody>
          </Table>
        ) : error ? (
          /* Generic error — static message, no server text */
          <div className="flex flex-col items-center gap-4 py-16">
            <p className="text-[var(--color-text-secondary)]">
              حدث خطأ أثناء تحميل الأسئلة. يرجى المحاولة مرة أخرى.
            </p>
            <Button variant="outline" size="sm" onClick={refetch}>
              إعادة المحاولة
            </Button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title="لا توجد أسئلة"
            description="لم يتم العثور على أي أسئلة تطابق الفلاتر المحددة."
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>السؤال</TableHead>
                  <TableHead>النوع</TableHead>
                  <TableHead>الصعوبة</TableHead>
                  <TableHead>Bloom</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => {
                  const { text: stText, variant: stVariant } =
                    statusLabel(item);
                  const isBusy = actingQuestionId !== null;
                  const isThisActing = actingQuestionId === item.id;
                  return (
                    <TableRow key={item.id}>
                      {/* Plain text — no dangerouslySetInnerHTML */}
                      <TableCell className="max-w-xs truncate text-sm text-[var(--color-text)]">
                        {truncatePrompt(item.prompt)}
                      </TableCell>
                      <TableCell className="text-sm">
                        {TYPE_LABELS[item.type] ?? item.type}
                      </TableCell>
                      <TableCell className="text-sm">
                        {DIFFICULTY_LABELS[item.difficulty] ?? item.difficulty}
                      </TableCell>
                      <TableCell className="text-sm">
                        {item.bloomLevel
                          ? (BLOOM_LABELS[item.bloomLevel] ?? item.bloomLevel)
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={stVariant}>{stText}</Badge>
                      </TableCell>
                      <TableCell>
                        {item.deletedAt === null ? (
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                router.push(`${basePath}/${item.id}/edit`)
                              }
                            >
                              تعديل
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => setDeleteTargetId(item.id)}
                            >
                              حذف
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleRestore(item.id)}
                          >
                            {isThisActing ? "جارٍ الاستعادة…" : "استعادة"}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <Pagination className="mt-2">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1}
                    />
                  </PaginationItem>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (p) => (
                      <PaginationItem key={p}>
                        <PaginationLink
                          isActive={p === page}
                          onClick={() => setPage(p)}
                        >
                          {p}
                        </PaginationLink>
                      </PaginationItem>
                    ),
                  )}
                  <PaginationItem>
                    <PaginationNext
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={page >= totalPages}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            )}
          </>
        )}

        {/* Soft delete confirmation dialog */}
        <Dialog
          open={deleteTargetId !== null}
          onOpenChange={(open) => {
            if (!open && actingQuestionId === null) {
              setDeleteTargetId(null);
            }
          }}
        >
          <DialogContent
            onInteractOutside={(e) => {
              if (actingQuestionId !== null) e.preventDefault();
            }}
            onEscapeKeyDown={(e) => {
              if (actingQuestionId !== null) e.preventDefault();
            }}
          >
            <DialogHeader>
              <DialogTitle>تأكيد حذف السؤال</DialogTitle>
              <DialogDescription>
                سيُنقل السؤال إلى المؤرشف ويمكن استعادته
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={actingQuestionId !== null}
                onClick={() => setDeleteTargetId(null)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={actingQuestionId !== null}
                onClick={() => void handleConfirmDelete()}
              >
                {actingQuestionId !== null ? "جارٍ الحذف…" : "تأكيد الحذف"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Toast */}
        <Toast
          variant={toastVariant}
          open={toastOpen}
          onOpenChange={setToastOpen}
        >
          <div className="flex flex-col gap-1">
            <ToastTitle>{toastTitle}</ToastTitle>
            <ToastDescription>{toastDescription}</ToastDescription>
          </div>
          <ToastClose />
        </Toast>
        <ToastViewport />
      </div>
    </ToastProvider>
  );
}
