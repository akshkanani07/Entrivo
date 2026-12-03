export type VisitorListStatus = "ALL" | "INSIDE" | "BLACKLISTED";

export interface VisitorListFilters {
  q: string;
  status: VisitorListStatus;
  type: string;
  host: string;
  from: string;
  to: string;
}

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export function parseVisitorListFilters(query: string | URLSearchParams): VisitorListFilters {
  const params = typeof query === "string" ? new URLSearchParams(query.startsWith("?") ? query.slice(1) : query) : query;
  const status = params.get("status");
  return {
    q: params.get("q") ?? "",
    status: status === "INSIDE" || status === "BLACKLISTED" ? status : "ALL",
    type: params.get("type") ?? "ALL",
    host: params.get("host") ?? "",
    from: datePattern.test(params.get("from") ?? "") ? params.get("from")! : "",
    to: datePattern.test(params.get("to") ?? "") ? params.get("to")! : "",
  };
}

export function serializeVisitorListFilters(filters: VisitorListFilters, currentQuery = ""): string {
  const params = new URLSearchParams(currentQuery.startsWith("?") ? currentQuery.slice(1) : currentQuery);
  const current = parseVisitorListFilters(params);
  const changed = Object.keys(filters).some((key) => current[key as keyof VisitorListFilters] !== filters[key as keyof VisitorListFilters]);
  for (const [key, value] of Object.entries(filters)) {
    const normalized = key === "type" && value === "ALL" || key === "status" && value === "ALL" ? "" : value;
    if (normalized) params.set(key, normalized); else params.delete(key);
  }
  if (changed) params.set("page", "1");
  return params.toString();
}
