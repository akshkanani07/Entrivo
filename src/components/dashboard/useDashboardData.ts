"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import type {
  AnalyticsData,
  DashboardOverview,
  DashboardRange,
  DashboardStats,
} from "@/components/dashboard/dashboard-types";

const POLL_INTERVAL_MS = 30_000;
const RETRY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000] as const;
const customDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  });

export function getDashboardRetryDelay(failureCount: number): number {
  const safeFailureCount = Number.isFinite(failureCount) ? Math.floor(failureCount) : 1;
  const index = Math.min(Math.max(safeFailureCount - 1, 0), RETRY_DELAYS_MS.length - 1);
  return RETRY_DELAYS_MS[index];
}

interface UseDashboardDataOptions {
  enabled: boolean;
  isAdmin: boolean;
  autoRefresh: boolean;
  branchId?: string;
  range: DashboardRange;
  startDate: string;
  endDate: string;
}

interface DashboardDataState {
  overview: DashboardOverview | null;
  stats: DashboardStats | null;
  analytics: AnalyticsData | null;
  previousAnalytics: AnalyticsData | null;
  analyticsRange: { start: Date; end: Date };
  isInitialLoading: boolean;
  isRefreshing: boolean;
  hasRefreshError: boolean;
  hasAnalyticsError: boolean;
  lastUpdatedAt: Date | null;
  refresh: () => void;
}

async function readApiData<T>(response: Response, fallbackError: string): Promise<T> {
  const body: unknown = await response.json().catch(() => null);
  if (
    !response.ok ||
    body === null ||
    typeof body !== "object" ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body) ||
    body.data === undefined
  ) {
    const apiError =
      body !== null && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : fallbackError;
    throw new Error(apiError);
  }
  return body.data as T;
}

function getOverviewUrl(branchId?: string): string {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  return `/api/dashboard/overview?${params.toString()}`;
}

function getStatsUrl({
  branchId,
  range,
  startDate,
  endDate,
}: Pick<UseDashboardDataOptions, "branchId" | "range" | "startDate" | "endDate">): string {
  const params = new URLSearchParams({ range });
  if (branchId) params.set("branchId", branchId);
  if (range === "custom") {
    params.set("startDate", startDate);
    params.set("endDate", endDate);
  }
  return `/api/dashboard/stats?${params.toString()}`;
}

function getAnalyticsUrl(start: Date, end: Date, branchId?: string): string {
  const params = new URLSearchParams({
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  });
  if (branchId) params.set("branchId", branchId);
  return `/api/analytics?${params.toString()}`;
}

function analyticsBounds(
  range: DashboardRange,
  startDate: string,
  endDate: string
): { start: Date; end: Date } {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const start = new Date(end);
  if (range === "custom" && startDate && endDate) {
    return {
      start: new Date(`${startDate}T00:00:00`),
      end: new Date(`${endDate}T23:59:59.999`),
    };
  }
  const days = range === "today" ? 1 : range === "30d" ? 30 : 7;
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return { start, end };
}

export function useDashboardData(options: UseDashboardDataOptions): DashboardDataState {
  const {
    enabled,
    isAdmin,
    autoRefresh,
    branchId,
    range,
    startDate,
    endDate,
  } = options;
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [previousAnalytics, setPreviousAnalytics] = useState<AnalyticsData | null>(null);
  const [hasLoadedCore, setHasLoadedCore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasRefreshError, setHasRefreshError] = useState(false);
  const [hasAnalyticsError, setHasAnalyticsError] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const coreRefreshRef = useRef<(() => void) | null>(null);
  const coreAutoRefreshRef = useRef<((enabled: boolean) => void) | null>(null);
  const autoRefreshRef = useRef(autoRefresh);
  autoRefreshRef.current = autoRefresh;

  const isCustomRangeValid =
    range !== "custom" ||
    Boolean(
      startDate &&
        endDate &&
        startDate <= endDate &&
        customDateSchema.safeParse(startDate).success &&
        customDateSchema.safeParse(endDate).success &&
        (Date.parse(`${endDate}T00:00:00.000Z`) -
          Date.parse(`${startDate}T00:00:00.000Z`)) /
          86_400_000 <=
          59
    );
  const canLoadAnalytics = Boolean(overview && !overview.isEmptyOrganization);

  useEffect(() => {
    if (!enabled || !isCustomRangeValid) {
      setIsRefreshing(false);
      return;
    }

    let active = true;
    let inFlight = false;
    let controller: AbortController | null = null;
    let timer: number | null = null;
    let timerKind: "poll" | "retry" | null = null;
    let failureCount = 0;

    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
        timerKind = null;
      }
    };

    const schedule = (delay: number, kind: "poll" | "retry") => {
      clearTimer();
      timerKind = kind;
      timer = window.setTimeout(() => {
        timer = null;
        timerKind = null;
        void run();
      }, delay);
    };

    const run = async () => {
      if (!active || inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      const requestController = new AbortController();
      controller = requestController;
      setIsRefreshing(true);

      try {
        const overviewResponse = await fetch(getOverviewUrl(branchId), {
          cache: "no-store",
          signal: requestController.signal,
        });
        const nextOverview = await readApiData<DashboardOverview>(
          overviewResponse,
          "Unable to load dashboard data."
        );
        let nextStats: DashboardStats | null = null;
        if (isAdmin && !nextOverview.isEmptyOrganization) {
          const statsResponse = await fetch(
            getStatsUrl({ branchId, range, startDate, endDate }),
            { cache: "no-store", signal: requestController.signal }
          );
          nextStats = await readApiData<DashboardStats>(
            statsResponse,
            "Unable to load dashboard data."
          );
        }

        if (!active || requestController.signal.aborted) return;
        setOverview(nextOverview);
        setStats(nextStats);
        setHasLoadedCore(true);
        setHasRefreshError(false);
        setLastUpdatedAt(new Date());
        failureCount = 0;
        if (autoRefreshRef.current) schedule(POLL_INTERVAL_MS, "poll");
      } catch (error) {
        if (
          !active ||
          requestController.signal.aborted ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          return;
        }
        setHasRefreshError(true);
        failureCount += 1;
        schedule(getDashboardRetryDelay(failureCount), "retry");
      } finally {
        if (active && controller === requestController) {
          controller = null;
          inFlight = false;
          setIsRefreshing(false);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearTimer();
        controller?.abort();
        controller = null;
        inFlight = false;
        setIsRefreshing(false);
        return;
      }
      clearTimer();
      void run();
    };

    const refresh = () => {
      clearTimer();
      void run();
    };
    const syncAutoRefresh = (refreshEnabled: boolean) => {
      if (!refreshEnabled && timerKind === "poll") {
        clearTimer();
      } else if (refreshEnabled && timerKind === null) {
        void run();
      }
    };
    coreRefreshRef.current = refresh;
    coreAutoRefreshRef.current = syncAutoRefresh;

    document.addEventListener("visibilitychange", handleVisibilityChange);
    void run();
    return () => {
      active = false;
      clearTimer();
      controller?.abort();
      controller = null;
      inFlight = false;
      if (coreRefreshRef.current === refresh) coreRefreshRef.current = null;
      if (coreAutoRefreshRef.current === syncAutoRefresh) coreAutoRefreshRef.current = null;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    branchId,
    endDate,
    enabled,
    isAdmin,
    isCustomRangeValid,
    range,
    startDate,
  ]);

  useEffect(() => {
    coreAutoRefreshRef.current?.(autoRefresh);
  }, [autoRefresh]);

  useEffect(() => {
    if (!isAdmin || !enabled || !isCustomRangeValid || !canLoadAnalytics) {
      setHasAnalyticsError(false);
      return;
    }

    setHasAnalyticsError(false);
    let active = true;
    let inFlight = false;
    let controller: AbortController | null = null;
    let timer: number | null = null;
    let failureCount = 0;
    const { start, end } = analyticsBounds(range, startDate, endDate);
    const duration = end.getTime() - start.getTime();
    const previousEnd = new Date(start.getTime() - 1);
    const previousStart = new Date(previousEnd.getTime() - duration);

    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    };

    const scheduleRetry = (delay: number) => {
      clearTimer();
      timer = window.setTimeout(() => {
        timer = null;
        void run();
      }, delay);
    };

    const run = async () => {
      if (!active || inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      const requestController = new AbortController();
      controller = requestController;
      try {
        const [currentResponse, previousResponse] = await Promise.all([
          fetch(getAnalyticsUrl(start, end, branchId), {
            cache: "no-store",
            signal: requestController.signal,
          }),
          fetch(getAnalyticsUrl(previousStart, previousEnd, branchId), {
            cache: "no-store",
            signal: requestController.signal,
          }),
        ]);
        const [current, previous] = await Promise.all([
          readApiData<AnalyticsData>(currentResponse, "Unable to load analytics."),
          readApiData<AnalyticsData>(previousResponse, "Unable to load analytics."),
        ]);
        if (!active || requestController.signal.aborted) return;
        setAnalytics(current);
        setPreviousAnalytics(previous);
        setHasAnalyticsError(false);
        failureCount = 0;
      } catch (error) {
        if (
          !active ||
          requestController.signal.aborted ||
          (error instanceof Error && error.name === "AbortError")
        ) {
          return;
        }
        setHasAnalyticsError(true);
        failureCount += 1;
        scheduleRetry(getDashboardRetryDelay(failureCount));
      } finally {
        if (active && controller === requestController) {
          controller = null;
          inFlight = false;
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        clearTimer();
        controller?.abort();
        controller = null;
        inFlight = false;
        return;
      }
      clearTimer();
      void run();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    void run();
    return () => {
      active = false;
      clearTimer();
      controller?.abort();
      controller = null;
      inFlight = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    branchId,
    enabled,
    endDate,
    isAdmin,
    isCustomRangeValid,
    canLoadAnalytics,
    range,
    startDate,
  ]);

  const refresh = useCallback(() => {
    coreRefreshRef.current?.();
  }, []);

  return {
    overview,
    stats,
    analytics,
    previousAnalytics,
    analyticsRange: analyticsBounds(range, startDate, endDate),
    isInitialLoading: !hasLoadedCore,
    isRefreshing,
    hasRefreshError,
    hasAnalyticsError,
    lastUpdatedAt,
    refresh,
  };
}
