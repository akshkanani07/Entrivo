"use client";

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { paginateTableRows, sortTableRows } from "@/lib/data-table-logic";

export interface DataTableColumn<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  className?: string;
  sortValue?: (row: T) => string | number | null | undefined;
  defaultHidden?: boolean;
}

type SortState = { key: string; direction: "asc" | "desc" } | null;

export function DataTable<T>({
  rows,
  columns,
  getRowKey,
  renderMobileCard,
  searchValue,
  onSearchChange,
  resetKey,
  filters,
  searchPlaceholder,
  emptyTitle,
  emptyDescription,
  noResultsTitle,
  noResultsDescription,
  pageSize: initialPageSize = 25,
  onRowOpen,
  caption,
  loading = false,
  error,
  onRetry,
  selectable = false,
  renderBulkActions,
  urlState = false,
  hasActiveFilters = false,
  onClearFilters,
  totalRows,
  manualPagination = false,
  manualSorting = false,
  onPageChange,
  onPageSizeChange,
  onSortChange,
  secondaryToolbar,
}: {
  rows: T[];
  columns: DataTableColumn<T>[];
  getRowKey: (row: T) => string;
  renderMobileCard: (row: T) => ReactNode;
  searchValue: string;
  onSearchChange: (value: string) => void;
  resetKey?: string;
  searchPlaceholder?: string;
  filters?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  noResultsTitle?: string;
  noResultsDescription?: string;
  pageSize?: number;
  onRowOpen?: (row: T) => void;
  caption?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  selectable?: boolean;
  renderBulkActions?: (selectedRows: T[]) => ReactNode;
  urlState?: boolean;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  totalRows?: number;
  manualPagination?: boolean;
  manualSorting?: boolean;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  onSortChange?: (sort: SortState) => void;
  secondaryToolbar?: ReactNode;
}) {
  const t = useTranslations("dataTable");
  const searchId = useId();
  const tableId = useId();
  const resolvedSearchPlaceholder = searchPlaceholder ?? t("search");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [urlStateReady, setUrlStateReady] = useState(!urlState);
  const [sort, setSort] = useState<SortState>(null);
  const [compact, setCompact] = useState(false);
  const [visibleKeys, setVisibleKeys] = useState<string[]>(() => columns.filter((column) => !column.defaultHidden).map((column) => column.key));
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const resultCount = totalRows ?? rows.length;
  const pageCount = Math.max(1, Math.ceil(resultCount / pageSize));
  const sortedRows = useMemo(() => {
    if (manualSorting) return rows;
    if (!sort) return rows;
    const column = columns.find((item) => item.key === sort.key);
    if (!column?.sortValue) return rows;
    return sortTableRows(rows, (row) => column.sortValue?.(row), sort.direction);
  }, [columns, manualSorting, rows, sort]);
  const visibleRows = manualPagination ? rows : paginateTableRows(sortedRows, page, pageSize);
  const visibleColumns = columns.filter((column) => visibleKeys.includes(column.key));
  const selectedRows = rows.filter((row) => selectedKeys.includes(getRowKey(row)));

  useEffect(() => { setPage(1); setSelectedKeys([]); }, [rows.length, searchValue, resetKey]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);
  useEffect(() => {
    if (!urlState) return;
    const restoreFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const nextPage = Number(params.get("page"));
      const nextSize = Number(params.get("pageSize"));
      if (Number.isInteger(nextPage) && nextPage > 0) setPage(nextPage);
      if ([10, 25, 50, 100].includes(nextSize)) setPageSize(nextSize);
      const [key, direction] = (params.get("sort") ?? "").split(":");
      setSort(key && (direction === "asc" || direction === "desc") ? { key, direction } : null);
      setUrlStateReady(true);
    };
    restoreFromUrl();
    window.addEventListener("popstate", restoreFromUrl);
    return () => window.removeEventListener("popstate", restoreFromUrl);
  }, [urlState]);
  useEffect(() => {
    if (!urlState || !urlStateReady) return;
    const params = new URLSearchParams(window.location.search);
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    if (sort) params.set("sort", `${sort.key}:${sort.direction}`); else params.delete("sort");
    const query = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }, [page, pageSize, sort, urlState, urlStateReady]);
  useEffect(() => {
    const saved = window.localStorage.getItem("entrivo:data-table-density");
    if (saved === "compact") setCompact(true);
  }, []);
  const setDensity = () => {
    setCompact((current) => {
      window.localStorage.setItem("entrivo:data-table-density", current ? "comfortable" : "compact");
      return !current;
    });
  };
  const changePage = (nextPage: number) => { setPage(nextPage); onPageChange?.(nextPage); };
  const changePageSize = (nextSize: number) => { setPageSize(nextSize); setPage(1); onPageSizeChange?.(nextSize); onPageChange?.(1); };
  const changeSort = (nextSort: SortState) => { setSort(nextSort); onSortChange?.(nextSort); };
  const openRow = (row: T) => onRowOpen?.(row);
  const rowKeyDown = (event: React.KeyboardEvent<HTMLTableRowElement>, index: number) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter") { event.preventDefault(); openRow(visibleRows[index]); }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const nextIndex = Math.max(0, Math.min(visibleRows.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)));
      document.getElementById(tableId)?.querySelector<HTMLTableRowElement>(`[data-row-index="${nextIndex}"]`)?.focus();
    }
  };
  const toggleSelected = (key: string) => setSelectedKeys((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
        <label htmlFor={searchId} className="relative min-w-0 flex-1">
          <span className="sr-only">{resolvedSearchPlaceholder}</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input id={searchId} type="search" value={searchValue} onChange={(event) => onSearchChange(event.target.value)} placeholder={resolvedSearchPlaceholder} className="h-11 bg-background pl-10 text-sm" />
        </label>
        {filters && <div className="flex min-w-0 flex-wrap items-center gap-2">{filters}</div>}
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={setDensity} aria-pressed={compact}>{compact ? t("comfortable") : t("compact")}</Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" className="min-h-10 min-w-10" aria-label={t("columns")}><SlidersHorizontal aria-hidden="true" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">{columns.map((column) => <DropdownMenuCheckboxItem key={column.key} checked={visibleKeys.includes(column.key)} onCheckedChange={(checked) => setVisibleKeys((current) => checked ? [...current, column.key] : current.filter((key) => key !== column.key))}>{column.label}</DropdownMenuCheckboxItem>)}</DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {secondaryToolbar && <div className="border-b border-border px-4 py-2">{secondaryToolbar}</div>}

      {selectable && selectedRows.length > 0 && renderBulkActions && <div className="flex items-center gap-3 border-b border-border bg-muted/40 p-3" role="toolbar" aria-label={t("selectedRows", { count: selectedRows.length })}><span className="text-sm">{t("selectedRows", { count: selectedRows.length })}</span>{renderBulkActions(selectedRows)}</div>}
      {loading ? <div role="status" aria-label={t("loading")}><div className="space-y-2 p-4 md:hidden">{Array.from({ length: 5 }, (_, row) => <div key={row} className="rounded-lg border border-border p-4"><Skeleton className="h-5 w-2/3"/><Skeleton className="mt-3 h-4 w-1/2"/><Skeleton className="mt-3 h-10 w-full"/></div>)}</div><div className="hidden space-y-3 p-4 md:block">{Array.from({ length: 5 }, (_, row) => <div key={row} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${visibleColumns.length + (selectable ? 1 : 0)}, minmax(0, 1fr))` }}>{visibleColumns.map((column) => <Skeleton key={column.key} className="h-8 w-full"/>)}{selectable && <Skeleton className="h-8 w-8"/>}</div>)}</div></div>
        : error ? <div className="space-y-3 p-6 text-center" role="alert"><p>{error}</p>{onRetry && <Button variant="outline" onClick={onRetry}>{t("retry")}</Button>}</div>
        : rows.length === 0 ? <div><EmptyState role="status" title={searchValue || hasActiveFilters ? noResultsTitle ?? t("noResultsTitle") : emptyTitle ?? t("emptyTitle")} description={searchValue || hasActiveFilters ? noResultsDescription ?? t("noResultsDescription") : emptyDescription ?? t("emptyDescription")} />{(searchValue || hasActiveFilters) && onClearFilters && <div className="flex justify-center pb-5"><Button variant="outline" onClick={onClearFilters}>{t("clearFilters")}</Button></div>}</div>
        : <>
          <div className="divide-y divide-border md:hidden">
            {visibleRows.map((row, index) => <article key={getRowKey(row)} tabIndex={onRowOpen ? 0 : undefined} aria-label={onRowOpen ? t("openRow", { index: (page - 1) * pageSize + index + 1 }) : undefined} onClick={onRowOpen ? (event) => { if (event.target instanceof HTMLElement && event.target.closest("button, a, input, [role=menuitem]")) return; event.currentTarget.focus(); openRow(row); } : undefined} onKeyDown={onRowOpen ? (event) => { if (event.target === event.currentTarget && event.key === "Enter") { event.preventDefault(); openRow(row); } } : undefined} className={`${compact ? "p-2" : "p-4"} ${onRowOpen ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" : ""}`}>{renderMobileCard(row)}</article>)}
          </div>
          <div id={tableId} className="hidden max-w-full overflow-x-auto md:block">
            <Table className={`w-full text-left text-sm ${compact ? "[&_td]:py-1 [&_th]:h-9" : ""}`}>
              <TableCaption className="sr-only">{caption ?? t("caption")}</TableCaption>
              <TableHeader className="sticky top-0 z-10 bg-muted/95 text-xs uppercase tracking-wide text-muted-foreground backdrop-blur"><TableRow>
                {selectable && <TableHead scope="col" className="w-10 px-3"><span className="sr-only">{t("selectRows")}</span></TableHead>}
                {visibleColumns.map((column) => <TableHead key={column.key} scope="col" aria-sort={column.sortValue ? sort?.key === column.key ? (sort.direction === "asc" ? "ascending" : "descending") : "none" : undefined} className={`sticky top-0 h-12 px-4 py-0 font-semibold ${column.className || ""}`}>
                  {column.sortValue ? <button type="button" className="rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => changeSort(sort?.key === column.key ? { key: column.key, direction: sort.direction === "asc" ? "desc" : "asc" } : { key: column.key, direction: "asc" })}>{column.label}{sort?.key === column.key ? sort.direction === "asc" ? " ↑" : " ↓" : ""}</button> : column.label}
                </TableHead>)}
              </TableRow></TableHeader>
              <TableBody>{visibleRows.map((row, index) => { const key = getRowKey(row); const selected = selectedKeys.includes(key); return <TableRow key={key} data-row-index={index} tabIndex={onRowOpen ? 0 : undefined} aria-selected={selectable ? selected : undefined} onClick={onRowOpen ? (event) => { event.currentTarget.focus(); openRow(row); } : undefined} onKeyDown={onRowOpen ? (event) => rowKeyDown(event, index) : undefined} className={`motion-safe:transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${onRowOpen ? "cursor-pointer" : ""}`}>
                {selectable && <TableCell className="px-3"><Checkbox aria-label={t("selectRow", { index: (page - 1) * pageSize + index + 1 })} checked={selected} onClick={(event) => event.stopPropagation()} onCheckedChange={() => toggleSelected(key)} /></TableCell>}
                {visibleColumns.map((column) => <TableCell key={column.key} className={`px-4 align-middle ${column.className || ""}`} onClick={column.key === "actions" ? (event) => event.stopPropagation() : undefined}>{column.render(row)}</TableCell>)}
              </TableRow>; })}</TableBody>
            </Table>
          </div>
        </>}

      {!loading && !error && rows.length > 0 && <nav aria-label={t("pagination")} className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">{t("showingRange", { start: resultCount === 0 ? 0 : (page - 1) * pageSize + 1, end: Math.min((page - 1) * pageSize + visibleRows.length, resultCount), total: resultCount })}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Select value={String(pageSize)} onValueChange={(value) => changePageSize(Number(value))}><SelectTrigger className="h-10 w-[5.5rem]" aria-label={t("pageSize")}><SelectValue /></SelectTrigger><SelectContent>{[10, 25, 50, 100].map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}</SelectContent></Select>
          <Button variant="outline" size="icon" className="min-h-10 min-w-10" aria-label={t("first")} onClick={() => changePage(1)} disabled={page === 1}><ChevronsLeft aria-hidden="true" /></Button>
          <Button variant="outline" size="icon" className="min-h-10 min-w-10" aria-label={t("previous")} onClick={() => changePage(Math.max(1, page - 1))} disabled={page === 1}><ChevronLeft aria-hidden="true" /></Button>
          <span className="px-2 text-sm text-muted-foreground" aria-label={t("pageOf", { page, pageCount })}>{page} / {pageCount}</span>
          <Button variant="outline" size="icon" className="min-h-10 min-w-10" aria-label={t("next")} onClick={() => changePage(Math.min(pageCount, page + 1))} disabled={page === pageCount}><ChevronRight aria-hidden="true" /></Button>
          <Button variant="outline" size="icon" className="min-h-10 min-w-10" aria-label={t("last")} onClick={() => changePage(pageCount)} disabled={page === pageCount}><ChevronsRight aria-hidden="true" /></Button>
        </div>
      </nav>}
    </section>
  );
}
