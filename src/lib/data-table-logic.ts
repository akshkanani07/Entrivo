export type TableSortDirection = "asc" | "desc";

export function sortTableRows<T>(rows: T[], valueFor: (row: T) => string | number | null | undefined, direction: TableSortDirection): T[] {
  return [...rows].sort((left, right) => {
    const a = valueFor(left);
    const b = valueFor(right);
    const result = typeof a === "number" && typeof b === "number" ? a - b : String(a ?? "").localeCompare(String(b ?? ""));
    return direction === "asc" ? result : -result;
  });
}

export function paginateTableRows<T>(rows: T[], page: number, pageSize: number): T[] {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const safePage = Math.max(1, Math.floor(page));
  return rows.slice((safePage - 1) * safePageSize, safePage * safePageSize);
}
