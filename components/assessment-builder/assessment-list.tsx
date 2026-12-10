"use client";

import * as React from "react";
import { useCallback, useMemo, useRef, useState } from "react";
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
import { useAssessments } from "@/hooks/use-assessments";
import { useAuthoringOptions } from "@/hooks/use-authoring-options";
import type { AssessmentSummary } from "@/services/assessment-service";

// ─── Label maps ──────────────────────────────────────────────────────────────

const ASSESSMENT_TYPE_LABELS: Record<string, string> = {
  placement_test: "اختبار تحديد مستوى",
  short_quiz: "اختبار قصير",
  exam: "اختبار شامل",
  adaptive_test: "اختبار تكيّفي",
};

function statusLabel(
  item: AssessmentSummary,
): { text: string; variant: "success" | "secondary" | "outline" } {
  if (item.deletedAt !== null) return { text: "محذوف", variant: "outline" };
  if (item.isPublished) return { text: "منشور", variant: "success" };
  return { text: "مسودة", variant: "secondary" };
}

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ar-SA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getUpdateErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "الاختبار غير مكتمل، راجع الأسئلة والقواعد";
    case 401:
      return "يجب تسجيل الدخول للقيام بهذا الإجراء";
    case 403:
      return "ليس لديك صلاحية تنفيذ هذا الإجراء";
    case 404:
      return "الاختبار المطلوب غير موجود";
    case 409:
      return "لا يمكن تنفيذ الإجراء على الاختبار في حالته الحالية";
    default:
      return "حدث خطأ أثناء تنفيذ العملية، يرجى المحاولة مرة أخرى";
  }
}

function getDeleteErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return "يجب تسجيل الدخول للقيام بهذا الإجراء";
    case 403:
      return "ليس لديك صلاحية تنفيذ هذا الإجراء";
    case 404:
      return "الاختبار المطلوب غير موجود";
    case 409:
      return "لا يمكن حذف اختبار منشور له محاولات، ألغِ نشره أولًا";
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
          {Array.from({ length: 7 }).map((__, j) => (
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

export function AssessmentList() {
  const router = useRouter();
  const pathname = usePathname();
  const basePath = pathname?.startsWith("/institution/assessments")
    ? "/institution/assessments"
    : "/instructor/assessments";

  const [courseFilter, setCourseFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [publishedFilter, setPublishedFilter] = useState<string>("");
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  // Toast state
  const [toastOpen, setToastOpen] = useState(false);
  const [toastVariant, setToastVariant] = useState<"success" | "destructive">(
    "destructive",
  );
  const [toastTitle, setToastTitle] = useState("خطأ في التحميل");
  const [toastDescription, setToastDescription] = useState(
    "حدث خطأ أثناء تحميل الاختبارات. يرجى المحاولة مرة أخرى.",
  );

  // Action state & double-submit lock
  const actionLockRef = useRef(false);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);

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

  const {
    courses,
    loading: coursesLoading,
    error: coursesError,
  } = useAuthoringOptions();

  const courseTitleById = useMemo(
    () => new Map(courses.map((c) => [c.courseId, c.title])),
    [courses],
  );

  const parsedCourseId = courseFilter ? Number(courseFilter) : undefined;
  const parsedIsPublished =
    publishedFilter === "published"
      ? true
      : publishedFilter === "draft"
        ? false
        : undefined;

  const { data, loading, error, statusCode, refetch } = useAssessments({
    courseId:
      parsedCourseId && Number.isInteger(parsedCourseId)
        ? parsedCourseId
        : undefined,
    type: typeFilter || undefined,
    isPublished: parsedIsPublished,
    includeDeleted,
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
        "حدث خطأ أثناء تحميل الاختبارات. يرجى المحاولة مرة أخرى.",
      );
    }
    prevError.current = error;
  }, [error, showToast]);

  const handleFilterChange = useCallback(() => {
    setPage(1);
  }, []);

  const handleTogglePublish = async (
    assessmentId: number,
    nextPublished: boolean,
  ) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setActingId(assessmentId);

    try {
      const res = await fetch(`/api/instructor/assessments/${assessmentId}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ isPublished: nextPublished }),
      });

      if (!res.ok) {
        showToast(
          "destructive",
          nextPublished ? "تعذّر النشر" : "تعذّر إلغاء النشر",
          getUpdateErrorMessage(res.status),
        );
        return;
      }

      showToast(
        "success",
        nextPublished ? "تم النشر" : "تم إلغاء النشر",
        nextPublished
          ? "تم نشر الاختبار بنجاح"
          : "تم إلغاء نشر الاختبار بنجاح",
      );
      refetch();
    } catch {
      showToast(
        "destructive",
        nextPublished ? "تعذّر النشر" : "تعذّر إلغاء النشر",
        "حدث خطأ أثناء تنفيذ العملية، يرجى المحاولة مرة أخرى",
      );
    } finally {
      actionLockRef.current = false;
      setActingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (actionLockRef.current || deleteTargetId === null) return;
    const targetId = deleteTargetId;
    actionLockRef.current = true;
    setActingId(targetId);

    try {
      const res = await fetch(`/api/instructor/assessments/${targetId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        showToast(
          "destructive",
          "تعذّر الحذف",
          getDeleteErrorMessage(res.status),
        );
        return;
      }

      setDeleteTargetId(null);
      showToast("success", "تم الحذف", "تم نقل الاختبار إلى المحذوفات بنجاح");

      if (!includeDeleted && (data?.items.length ?? 0) <= 1 && page > 1) {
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
      setActingId(null);
    }
  };

  // ── 401 / 403 static messages — no server text shown ──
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
            الاختبارات
          </h1>
          <Button onClick={() => router.push(`${basePath}/create`)}>
            اختبار جديد
          </Button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-end gap-3">
          {/* Course filter */}
          <Select
            value={courseFilter}
            disabled={coursesLoading || coursesError}
            onValueChange={(v) => {
              setCourseFilter(v === "all" ? "" : v);
              handleFilterChange();
            }}
          >
            <SelectTrigger className="w-52">
              <SelectValue
                placeholder={
                  coursesError ? "تعذّر تحميل الدورات" : "الدورة"
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الدورات</SelectItem>
              {courses.map((course) => (
                <SelectItem
                  key={course.courseId}
                  value={String(course.courseId)}
                >
                  {course.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Type filter */}
          <Select
            value={typeFilter}
            onValueChange={(v) => {
              setTypeFilter(v === "all" ? "" : v);
              handleFilterChange();
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="النوع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الأنواع</SelectItem>
              {Object.entries(ASSESSMENT_TYPE_LABELS).map(([k, label]) => (
                <SelectItem key={k} value={k}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Status filter */}
          <Select
            value={publishedFilter}
            onValueChange={(v) => {
              setPublishedFilter(v === "all" ? "" : v);
              handleFilterChange();
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="الحالة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              <SelectItem value="published">منشور</SelectItem>
              <SelectItem value="draft">مسودة</SelectItem>
            </SelectContent>
          </Select>

          {/* Include deleted */}
          <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Checkbox
              checked={includeDeleted}
              onCheckedChange={(checked) => {
                setIncludeDeleted(!!checked);
                handleFilterChange();
              }}
            />
            عرض المحذوف
          </label>
        </div>

        {/* Table / states */}
        {loading ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>العنوان</TableHead>
                <TableHead>النوع</TableHead>
                <TableHead>الدورة</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>المحاولات</TableHead>
                <TableHead>تاريخ التعديل</TableHead>
                <TableHead>الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <SkeletonRows />
            </TableBody>
          </Table>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 py-16">
            <p className="text-[var(--color-text-secondary)]">
              حدث خطأ أثناء تحميل الاختبارات. يرجى المحاولة مرة أخرى.
            </p>
            <Button variant="outline" size="sm" onClick={refetch}>
              إعادة المحاولة
            </Button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title="لا توجد اختبارات"
            description="لم يتم العثور على أي اختبارات تطابق الفلاتر المحددة."
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>العنوان</TableHead>
                  <TableHead>النوع</TableHead>
                  <TableHead>الدورة</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>المحاولات</TableHead>
                  <TableHead>تاريخ التعديل</TableHead>
                  <TableHead>الإجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => {
                  const { text: stText, variant: stVariant } =
                    statusLabel(item);
                  const isBusy = actingId !== null;
                  const isThisActing = actingId === item.id;
                  const courseName =
                    courseTitleById.get(item.courseId) ?? `#${item.courseId}`;

                  return (
                    <TableRow key={item.id}>
                      <TableCell className="max-w-xs truncate text-sm font-medium text-[var(--color-text)]">
                        {item.title}
                      </TableCell>
                      <TableCell className="text-sm">
                        {ASSESSMENT_TYPE_LABELS[item.type] ?? item.type}
                      </TableCell>
                      <TableCell className="max-w-[12rem] truncate text-sm text-[var(--color-text-secondary)]">
                        {courseName}
                      </TableCell>
                      <TableCell>
                        <Badge variant={stVariant}>{stText}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {item.attemptsCount}
                      </TableCell>
                      <TableCell className="text-sm text-[var(--color-text-secondary)]">
                        {formatDate(item.updatedAt)}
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
                              variant={item.isPublished ? "outline" : "default"}
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                void handleTogglePublish(
                                  item.id,
                                  !item.isPublished,
                                )
                              }
                            >
                              {isThisActing
                                ? "جارٍ التنفيذ…"
                                : item.isPublished
                                  ? "إلغاء النشر"
                                  : "نشر"}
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
                          <span className="text-xs text-[var(--color-text-muted)]">
                            —
                          </span>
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
            if (!open && actingId === null) {
              setDeleteTargetId(null);
            }
          }}
        >
          <DialogContent
            onInteractOutside={(e) => {
              if (actingId !== null) e.preventDefault();
            }}
            onEscapeKeyDown={(e) => {
              if (actingId !== null) e.preventDefault();
            }}
          >
            <DialogHeader>
              <DialogTitle>تأكيد حذف الاختبار</DialogTitle>
              <DialogDescription>
                سيُنقل الاختبار إلى المحذوفات ويمكن مراجعته لاحقًا
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={actingId !== null}
                onClick={() => setDeleteTargetId(null)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={actingId !== null}
                onClick={() => void handleConfirmDelete()}
              >
                {actingId !== null ? "جارٍ الحذف…" : "تأكيد الحذف"}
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
