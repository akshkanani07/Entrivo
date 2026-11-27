"use client";

import { useTranslations } from "next-intl";
import { dashboardRangeSchema } from "./dashboard-types";
import type { Branch, DashboardRange } from "./dashboard-types";

interface DashboardFiltersProps {
  branches: Branch[];
  selectedBranch: string;
  range: DashboardRange;
  startDate: string;
  endDate: string;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onBranchChange: (branchId: string) => void;
  onRangeChange: (range: DashboardRange) => void;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
}

export function DashboardFilters({
  branches,
  selectedBranch,
  range,
  startDate,
  endDate,
  mobileOpen,
  onMobileOpenChange,
  onBranchChange,
  onRangeChange,
  onStartDateChange,
  onEndDateChange,
}: DashboardFiltersProps) {
  const t = useTranslations("dashboard");
  const rangeLabels: Record<DashboardRange, string> = {
    today: t("today"),
    "7d": t("last7DaysShort"),
    "30d": t("last30DaysShort"),
    custom: t("customRange"),
  };
  const controlClassName =
    "min-h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2";
  const controls = (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <label className="flex items-center gap-2 text-xs text-slate-400">
        <span className="sr-only">{t("dateRange")}</span>
        <select
          value={range}
          onChange={(event) => {
            const parsed = dashboardRangeSchema.safeParse(event.target.value);
            if (parsed.success) onRangeChange(parsed.data);
          }}
          className={controlClassName}
        >
          <option value="today">{t("today")}</option>
          <option value="7d">{t("last7Days")}</option>
          <option value="30d">{t("last30Days")}</option>
          <option value="custom">{t("customRange")}</option>
        </select>
      </label>
      {range === "custom" && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="dashboard-start-date">
            {t("startDate")}
          </label>
          <input
            id="dashboard-start-date"
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => onStartDateChange(event.target.value)}
            className={`${controlClassName} px-2`}
          />
          <span className="text-xs text-slate-500">{t("to")}</span>
          <label className="sr-only" htmlFor="dashboard-end-date">
            {t("endDate")}
          </label>
          <input
            id="dashboard-end-date"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => onEndDateChange(event.target.value)}
            className={`${controlClassName} px-2`}
          />
        </div>
      )}
      {branches.length > 0 && (
        <label className="text-xs text-slate-400">
          <span className="sr-only">{t("branch")}</span>
          <select
            value={selectedBranch}
            onChange={(event) => onBranchChange(event.target.value)}
            className={`${controlClassName} w-full sm:w-auto`}
          >
            <option value="ALL">{t("allBranches")}</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );

  return (
    <section
      aria-label={t("dashboardFilters")}
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-3"
    >
      <div className="hidden items-center justify-between gap-3 md:flex">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
          {t("filters")}
        </span>
        {controls}
      </div>
      <div className="md:hidden">
        <button
          type="button"
          aria-expanded={mobileOpen}
          onClick={() => onMobileOpenChange(true)}
          className="flex min-h-10 w-full items-center justify-between rounded-lg text-left text-sm font-semibold text-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2"
        >
          <span>
            {t("mobileFilterSummary", {
              range: rangeLabels[range],
              branch: selectedBranch !== "ALL" ? ` · ${t("branchSelected")}` : "",
            })}
          </span>
          <span className="text-indigo-300">{t("edit")}</span>
        </button>
        {mobileOpen && (
          <div
            role="presentation"
            className="fixed inset-0 z-[80] flex items-end bg-black/60"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) onMobileOpenChange(false);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="mobile-dashboard-filters-title"
              className="w-full rounded-t-2xl border border-slate-700 bg-slate-950 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2
                  id="mobile-dashboard-filters-title"
                  className="text-base font-bold text-white"
                >
                  {t("dashboardFilters")}
                </h2>
                <button
                  type="button"
                  onClick={() => onMobileOpenChange(false)}
                  className="rounded-lg px-3 py-2 text-sm text-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2"
                >
                  {t("done")}
                </button>
              </div>
              {controls}
            </section>
          </div>
        )}
      </div>
    </section>
  );
}
