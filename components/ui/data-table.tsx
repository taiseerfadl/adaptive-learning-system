"use client";

import * as React from "react";
import { ArrowUpDown, ChevronRight, ChevronLeft } from "lucide-react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./table";
import { Button } from "./button";
import { cn } from "@/lib/utils";

export interface DataTableColumnContext<TData> {
  row: { original: TData };
  getValue: () => unknown;
}

export interface DataTableHeaderContext<TData> {
  column: {
    id: string;
    getIsSorted: () => "asc" | "desc" | false;
    toggleSorting: (desc?: boolean) => void;
  };
}

export interface ColumnDef<TData, TValue = unknown> {
  id?: string;
  accessorKey?: keyof TData & string;
  accessorFn?: (row: TData) => TValue;
  header:
    | string
    | ((ctx: DataTableHeaderContext<TData>) => React.ReactNode);
  cell?: (ctx: DataTableColumnContext<TData>) => React.ReactNode;
  enableSorting?: boolean;
}

interface DataTableProps<TData, TValue = unknown> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  emptyMessage?: string;
  pageSize?: number;
  className?: string;
}

function getColumnId<TData, TValue>(
  col: ColumnDef<TData, TValue>,
  index: number,
): string {
  return col.id ?? col.accessorKey ?? String(index);
}

function getCellValue<TData, TValue>(
  row: TData,
  col: ColumnDef<TData, TValue>,
): unknown {
  if (col.accessorFn) return col.accessorFn(row);
  if (col.accessorKey) return (row as Record<string, unknown>)[col.accessorKey];
  return undefined;
}

function DataTable<TData, TValue = unknown>({
  columns,
  data,
  emptyMessage = "لا توجد بيانات لعرضها",
  pageSize = 10,
  className,
}: DataTableProps<TData, TValue>) {
  const [sortState, setSortState] = React.useState<{
    id: string;
    desc: boolean;
  } | null>(null);
  const [pageIndex, setPageIndex] = React.useState(0);

  const sortedData = React.useMemo(() => {
    if (!sortState) return data;
    const colIndex = columns.findIndex(
      (c, idx) => getColumnId(c, idx) === sortState.id,
    );
    if (colIndex === -1) return data;
    const col = columns[colIndex];

    return [...data].sort((a, b) => {
      const av = getCellValue(a, col);
      const bv = getCellValue(b, col);
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv), "ar");
      return sortState.desc ? -cmp : cmp;
    });
  }, [data, columns, sortState]);

  const pageCount = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const pageRows = sortedData.slice(
    safePageIndex * pageSize,
    (safePageIndex + 1) * pageSize,
  );

  return (
    <div className={cn("space-y-3", className)}>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((col, idx) => {
              const colId = getColumnId(col, idx);
              const isSorted =
                sortState?.id === colId
                  ? sortState.desc
                    ? "desc"
                    : "asc"
                  : false;

              const columnApi: DataTableHeaderContext<TData>["column"] = {
                id: colId,
                getIsSorted: () => isSorted,
                toggleSorting: (desc) => {
                  setSortState((prev) => {
                    if (typeof desc === "boolean") {
                      return { id: colId, desc };
                    }
                    if (!prev || prev.id !== colId) {
                      return { id: colId, desc: false };
                    }
                    if (!prev.desc) {
                      return { id: colId, desc: true };
                    }
                    return null;
                  });
                },
              };

              return (
                <TableHead key={colId}>
                  {typeof col.header === "function"
                    ? col.header({ column: columnApi })
                    : col.header}
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {pageRows.length > 0 ? (
            pageRows.map((row, rowIdx) => (
              <TableRow key={rowIdx}>
                {columns.map((col, colIdx) => {
                  const colId = getColumnId(col, colIdx);
                  const value = getCellValue(row, col);
                  return (
                    <TableCell key={colId}>
                      {col.cell
                        ? col.cell({
                            row: { original: row },
                            getValue: () => value,
                          })
                        : value !== null && value !== undefined
                          ? String(value)
                          : "—"}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={Math.max(1, columns.length)}
                className="h-28 text-center text-[var(--color-text-muted)]"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--color-text-muted)]">
          صفحة {safePageIndex + 1} من {pageCount}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            disabled={safePageIndex <= 0}
          >
            <ChevronRight className="h-4 w-4" />
            السابق
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
            disabled={safePageIndex >= pageCount - 1}
          >
            التالي
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** رأس عمود قابل للفرز — يُستخدم داخل تعريف columns */
function DataTableSortableHeader<TData>({
  column,
  title,
}: {
  column: DataTableHeaderContext<TData>["column"];
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      className="inline-flex items-center gap-1.5 font-semibold hover:text-[var(--color-text)]"
    >
      {title}
      <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
    </button>
  );
}

export { DataTable, DataTableSortableHeader };
