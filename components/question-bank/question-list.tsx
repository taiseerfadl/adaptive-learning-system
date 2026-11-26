"use client";

import * as React from "react";
import { useCallback, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Badge,
  Button,
  Checkbox,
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
  // QuestionSummary does not expose deletedAt; treat inactive as غير نشط.
  // The list endpoint only returns archived items when includeArchived=true,
  // and in that case isActive is false — displayed the same way.
  if (item.isActive) return { text: "نشط", variant: "success" };
  return { text: "غير نشط", variant: "secondary" };
}

function truncatePrompt(prompt: string, max = 80): string {
  if (prompt.length <= max) return prompt;
  return prompt.slice(0, max) + "…";
}

// ─── Skeleton rows ───────────────────────────────────────────────────────────

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <TableRow key={i}>
          {Array.from({ length: 5 }).map((__, j) => (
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

  const { data, loading, error, statusCode, refetch } = useQuestionBank({
    type: typeFilter || undefined,
    difficulty: difficultyFilter || undefined,
    bloomLevel: bloomFilter || undefined,
    search: search || undefined,
    includeArchived,
    page,
    pageSize: PAGE_SIZE,
  });

  // Show toast on generic error
  const prevError = React.useRef(false);
  React.useEffect(() => {
    if (error && !prevError.current) setToastOpen(true);
    prevError.current = error;
  }, [error]);

  const handleSearch = useCallback(() => {
    setSearch(searchInput);
    setPage(1);
  }, [searchInput]);

  const handleFilterChange = useCallback(() => {
    setPage(1);
  }, []);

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
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => {
                  const { text: stText, variant: stVariant } =
                    statusLabel(item);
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

        {/* Toast for generic errors */}
        <Toast
          variant="destructive"
          open={toastOpen}
          onOpenChange={setToastOpen}
        >
          <div className="flex flex-col gap-1">
            <ToastTitle>خطأ في التحميل</ToastTitle>
            <ToastDescription>
              حدث خطأ أثناء تحميل الأسئلة. يرجى المحاولة مرة أخرى.
            </ToastDescription>
          </div>
          <ToastClose />
        </Toast>
        <ToastViewport />
      </div>
    </ToastProvider>
  );
}
