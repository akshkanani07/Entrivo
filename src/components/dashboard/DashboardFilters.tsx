"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Dialog";
import { FilterBar } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/FormControls";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const controls = (
    <FilterBar
      label={t("dashboardFilters")}
      className="w-full rounded-none border-0 bg-transparent p-0 sm:gap-4 sm:p-0"
    >
      <div className="grid gap-1.5">
        <span id="dashboard-date-range-label" className="text-sm font-medium leading-5 text-text">
          {t("dateRange")}
        </span>
        <div
          role="group"
          aria-labelledby="dashboard-date-range-label"
          className="flex flex-wrap gap-1 rounded-control bg-surface-secondary/45 p-1"
        >
          {(["today", "7d", "30d", "custom"] as const).map((option) => (
            <Button
              key={option}
              type="button"
              variant={range === option ? "primary" : "ghost"}
              size="sm"
              aria-pressed={range === option}
              onClick={() => onRangeChange(option)}
              className={
                range === option
                  ? "min-h-9 rounded-control px-3 text-sm font-medium"
                  : "min-h-9 rounded-control px-3 text-sm font-medium text-text-muted hover:text-text"
              }
            >
              {rangeLabels[option]}
            </Button>
          ))}
        </div>
      </div>
      {range === "custom" && (
        <div className="grid min-w-0 flex-1 grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <Input
            type="date"
            label={t("startDate")}
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => onStartDateChange(event.target.value)}
            className="min-w-0"
          />
          <span className="hidden pb-2 text-sm text-text-muted sm:block">{t("to")}</span>
          <Input
            type="date"
            label={t("endDate")}
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => onEndDateChange(event.target.value)}
            className="min-w-0"
          />
        </div>
      )}
      {branches.length > 0 && (
        <div className="grid min-w-48 gap-1.5">
          <span className="text-sm font-medium leading-5 text-text">{t("branch")}</span>
          <Select value={selectedBranch} onValueChange={onBranchChange}>
            <SelectTrigger className="h-control w-full rounded-control border border-strong bg-surface/95 px-3 text-sm text-text">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t("allBranches")}</SelectItem>
              {branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </FilterBar>
  );

  return (
    <section
      aria-label={t("dashboardFilters")}
      className="w-full"
    >
      <div className="hidden md:block">{controls}</div>
      <div className="md:hidden">
        <Button
          type="button"
          variant="secondary"
          size="md"
          aria-expanded={mobileOpen}
          onClick={() => onMobileOpenChange(true)}
          className="w-full justify-between text-left"
        >
          <span className="min-w-0 truncate">
            {t("mobileFilterSummary", {
              range: rangeLabels[range],
              branch: selectedBranch !== "ALL" ? ` · ${t("branchSelected")}` : "",
            })}
          </span>
          <span className="shrink-0">{t("edit")}</span>
        </Button>
        <Drawer
          open={mobileOpen}
          onClose={() => onMobileOpenChange(false)}
          title={t("dashboardFilters")}
          closeLabel={t("done")}
          side="bottom"
          className="!pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        >
          {controls}
        </Drawer>
      </div>
    </section>
  );
}
