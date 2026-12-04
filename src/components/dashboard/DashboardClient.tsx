"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { Pause, Play, RefreshCw } from "lucide-react";
import { DashboardFilters } from "@/components/dashboard/DashboardFilters";
import { DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton";
import {
  DashboardFreshness,
} from "@/components/dashboard/DashboardSections";
import { RoleDashboard } from "@/components/dashboard/DashboardRoleViews";
import { dashboardRangeSchema } from "@/components/dashboard/dashboard-types";
import { useDashboardData } from "@/components/dashboard/useDashboardData";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";
import { PageShell } from "@/components/ui/PageShell";
import type { DashboardClientProps, DashboardRange } from "@/components/dashboard/dashboard-types";

type Range = DashboardRange;

const savedFiltersSchema = z.object({
  range: dashboardRangeSchema,
  branchId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export function DashboardClient({ branches, userRole, userId, userName }: DashboardClientProps) {
  const t = useTranslations("dashboard");
  const reduceMotion = useReducedMotion();
  const isAdmin = userRole === "ORG_ADMIN" || userRole === "SUPER_ADMIN";
  const [selectedBranch, setSelectedBranch] = useState("ALL");
  const [range, setRange] = useState<Range>("7d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filtersReady, setFiltersReady] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [filterStorageError, setFilterStorageError] = useState("");

  const storageKey = `entrivo-dashboard-filters:${userId}`;
  const customRangeReady = range !== "custom" || Boolean(startDate && endDate && startDate <= endDate);
  const dashboardData = useDashboardData({
    enabled: filtersReady && customRangeReady,
    isAdmin,
    autoRefresh,
    branchId: selectedBranch === "ALL" ? undefined : selectedBranch,
    range,
    startDate,
    endDate,
  });
  const {
    overview,
    stats,
    analytics,
    previousAnalytics,
    analyticsRange,
    isInitialLoading,
    isRefreshing,
    hasRefreshError,
    hasAnalyticsError,
    lastUpdatedAt,
    refresh,
  } = dashboardData;

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        const parsed = savedFiltersSchema.safeParse(JSON.parse(stored));
        if (parsed.success) {
          setRange(parsed.data.range);
          setSelectedBranch(
            parsed.data.branchId && branches.some((branch) => branch.id === parsed.data.branchId)
              ? parsed.data.branchId
              : "ALL"
          );
          setStartDate(parsed.data.startDate || "");
          setEndDate(parsed.data.endDate || "");
        } else {
          window.localStorage.removeItem(storageKey);
        }
      }
    } catch {
      setFilterStorageError(t("filtersRestoreFailed"));
    }
    setFiltersReady(true);
  }, [branches, storageKey, t]);

  useEffect(() => {
    if (!filtersReady) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({
        range,
        branchId: selectedBranch === "ALL" ? "" : selectedBranch,
        startDate,
        endDate,
      }));
      setFilterStorageError("");
    } catch {
      setFilterStorageError(t("filtersSaveFailed"));
    }
  }, [endDate, filtersReady, range, selectedBranch, startDate, storageKey, t]);

  const dashboardTitles: Record<string, string> = {
    SECURITY_GUARD: t("securityDashboard"),
    RECEPTIONIST: t("receptionDashboard"),
    EMPLOYEE: t("myVisitors"),
    default: t("workplaceDashboard"),
  };
  const firstName = userName?.trim().split(/\s+/)[0];

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.3, ease: "easeOut" }}
    >
      <PageShell
        title={
          firstName
            ? t("greeting", { name: firstName })
            : dashboardTitles[userRole] || dashboardTitles.default
        }
        description={t("subtitle")}
        className="space-y-5"
        actions={
          <>
            <DashboardFreshness
              lastUpdatedAt={lastUpdatedAt}
              hasRefreshError={hasRefreshError}
              isPaused={!autoRefresh}
            />
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setAutoRefresh((enabled) => !enabled)}
              aria-pressed={autoRefresh}
            >
              {autoRefresh ? <Pause aria-hidden="true" className="h-4 w-4" /> : <Play aria-hidden="true" className="h-4 w-4" />}
              {autoRefresh ? t("pauseRefresh") : t("resumeRefresh")}
            </Button>
            <IconButton
              type="button"
              onClick={refresh}
              disabled={isRefreshing}
              label={t("refreshDashboard")}
              variant="secondary"
              size="touch"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-5 w-5 ${isRefreshing && !reduceMotion ? "motion-safe:animate-spin" : ""}`}
              />
            </IconButton>
          </>
        }
      >
        <DashboardFilters
          branches={branches}
          selectedBranch={selectedBranch}
          range={range}
          startDate={startDate}
          endDate={endDate}
          mobileOpen={mobileFiltersOpen}
          onMobileOpenChange={setMobileFiltersOpen}
          onBranchChange={setSelectedBranch}
          onRangeChange={setRange}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
        />

        {filterStorageError && <p role="status" className="text-sm text-warning-fg">{filterStorageError}</p>}
        {range === "custom" && !customRangeReady && (
          <p role="alert" className="text-sm text-warning-fg">{t("chooseValidRange")}</p>
        )}

        {!overview && hasRefreshError ? (
          <Card variant="bordered" role="alert">
            <EmptyState
              title={t("loadFailedTitle")}
              description={t("loadFailedDescription")}
              actions={
                <Button type="button" onClick={refresh} variant="primary">
                  {t("retry")}
                </Button>
              }
            />
          </Card>
        ) : isInitialLoading && !overview ? (
          <DashboardSkeleton userRole={userRole} />
        ) : overview ? (
          <RoleDashboard
            userRole={userRole}
            overview={overview}
            stats={stats}
            analytics={analytics}
            previousAnalytics={previousAnalytics}
            analyticsRange={analyticsRange}
            isLoading={isInitialLoading}
            hasAnalyticsError={hasAnalyticsError}
          />
        ) : null}
      </PageShell>
    </motion.div>
  );
}
