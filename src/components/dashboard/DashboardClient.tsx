"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { z } from "zod";
import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock,
  LogOut,
  Package,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { formatDate, formatTime } from "@/lib/utils";
import { DashboardFilters } from "@/components/dashboard/DashboardFilters";
import { AnalyticsSkeleton, ChartSkeleton, DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { dashboardRangeSchema } from "@/components/dashboard/dashboard-types";
import { useDashboardData } from "@/components/dashboard/useDashboardData";
import type {
  AnalyticsData,
  DashboardClientProps,
  DashboardOverview,
  DashboardRange,
  DashboardStats,
} from "@/components/dashboard/dashboard-types";

const DashboardCharts = dynamic(
  () => import("@/components/charts/DashboardCharts").then((module) => module.DashboardCharts),
  { ssr: false, loading: () => <ChartSkeleton /> }
);

type Range = DashboardRange;

const savedFiltersSchema = z.object({
  range: dashboardRangeSchema,
  branchId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

function relativeUpdatedAt(
  updatedAt: Date | null,
  now: number,
  labels: { justNow: string; secondsAgo: (seconds: number) => string; minutesAgo: (minutes: number) => string }
) {
  if (!updatedAt) return "";
  const seconds = Math.max(0, Math.floor((now - updatedAt.getTime()) / 1000));
  if (seconds < 5) return labels.justNow;
  if (seconds < 60) return labels.secondsAgo(seconds);
  return labels.minutesAgo(Math.floor(seconds / 60));
}

export function DashboardClient({ branches, userRole, userId }: DashboardClientProps) {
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
  const [clock, setClock] = useState(Date.now());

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

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const isReconnecting = Boolean(
    hasRefreshError &&
      lastUpdatedAt &&
      clock - lastUpdatedAt.getTime() > 2 * 60 * 1000
  );
  const updatedLabel = lastUpdatedAt
    ? isReconnecting
      ? t("reconnecting")
      : relativeUpdatedAt(lastUpdatedAt, clock, {
          justNow: t("updatedJustNow"),
          secondsAgo: (seconds) => t("updatedSecondsAgo", { seconds }),
          minutesAgo: (minutes) => t("updatedMinutesAgo", { minutes }),
        })
    : "";
  const dashboardTitles: Record<string, string> = {
    SECURITY_GUARD: t("securityDashboard"),
    RECEPTIONIST: t("receptionDashboard"),
    EMPLOYEE: t("myVisitors"),
    default: t("workplaceDashboard"),
  };

  return (
    <motion.div
      className="space-y-5"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.3, ease: "easeOut" }}
    >
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-400">{t("overview")}</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">
            {dashboardTitles[userRole] || dashboardTitles.default}
          </h1>
          <p className="mt-1 text-sm text-slate-400">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {updatedLabel && (
            <span
              role="status"
              className="rounded-full border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs text-slate-300"
              aria-live="polite"
            >
              {updatedLabel}
            </span>
          )}
          <button
            type="button"
            onClick={() => setAutoRefresh((enabled) => !enabled)}
            aria-pressed={autoRefresh}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2"
          >
            {autoRefresh ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoRefresh ? t("pauseRefresh") : t("resumeRefresh")}
          </button>
          <button
            type="button"
            onClick={refresh}
            disabled={isRefreshing}
            aria-label={t("refreshDashboard")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing && !reduceMotion ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </header>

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

      {filterStorageError && <p role="status" className="text-xs text-amber-200">{filterStorageError}</p>}
      {range === "custom" && !customRangeReady && (
        <p role="alert" className="text-xs text-amber-200">{t("chooseValidRange")}</p>
      )}

      {overview && <AttentionStrip items={overview.attention} />}

      {isInitialLoading && !overview ? (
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
        />
      ) : null}
    </motion.div>
  );
}

function AttentionStrip({ items }: { items: DashboardOverview["attention"] }) {
  const t = useTranslations("dashboard");
  const attentionLabels: Record<string, string> = {
    approvals: t("attentionApprovals"),
    overstays: t("attentionOverstays"),
    documents: t("attentionDocuments"),
    notifications: t("attentionNotifications"),
    muster: t("attentionMuster"),
  };
  if (items.length === 0) return null;
  return (
    <section aria-label={t("attentionNeeded")} className="rounded-xl border border-amber-700/50 bg-amber-950/30 p-3">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-200">
        <AlertCircle className="h-4 w-4" /> {t("attentionNeeded")}
      </h2>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-amber-800/60 bg-slate-950/60 px-3 text-xs font-semibold text-amber-100 hover:bg-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2"
          >
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-black">{item.count}</span>
            {attentionLabels[item.key] || item.label}
          </Link>
        ))}
      </div>
    </section>
  );
}

function RoleDashboard({
  userRole,
  overview,
  stats,
  analytics,
  previousAnalytics,
  analyticsRange,
  isLoading,
}: {
  userRole: string;
  overview: DashboardOverview;
  stats: DashboardStats | null;
  analytics: AnalyticsData | null;
  previousAnalytics: AnalyticsData | null;
  analyticsRange: { start: Date; end: Date };
  isLoading: boolean;
}) {
  const t = useTranslations("dashboard");
  if (userRole === "SECURITY_GUARD") {
    return <GuardDashboard overview={overview} isLoading={isLoading} />;
  }
  if (userRole === "RECEPTIONIST") {
    return <ReceptionDashboard overview={overview} isLoading={isLoading} />;
  }
  if (userRole === "EMPLOYEE") {
    return <EmployeeDashboard overview={overview} />;
  }
  if (overview.isEmptyOrganization) {
    return overview.setupChecklist
      ? <SetupChecklist checklist={overview.setupChecklist} />
      : <section role="status" className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
          <EmptyMessage text={t("noVisitorActivity")} />
        </section>;
  }
  return (
    <AdminDashboard
      overview={overview}
      stats={stats}
      analytics={analytics}
      previousAnalytics={previousAnalytics}
      analyticsRange={analyticsRange}
    />
  );
}

function GuardDashboard({ overview, isLoading }: { overview: DashboardOverview; isLoading: boolean }) {
  const t = useTranslations("dashboard");
  return (
    <div className="space-y-4">
      {(overview.blacklistHits > 0 || overview.overdueVisitors > 0 || overview.activeEmergency) && (
        <section aria-label={t("securityAlerts")} className="grid gap-2 sm:grid-cols-3">
          {overview.blacklistHits > 0 && <AlertPill label={t("blacklistMatches")} count={overview.blacklistHits} tone="rose" href="/security?filter=blacklist" />}
          {overview.overdueVisitors > 0 && <AlertPill label={t("overstays")} count={overview.overdueVisitors} tone="amber" href="/visitors?status=OVERSTAYED" />}
          {overview.activeEmergency && (
            <Link href="/muster" className="flex min-h-12 items-center justify-between rounded-xl border border-rose-700 bg-rose-950/50 px-4 text-sm font-bold text-rose-100">
              <span>{t("activeEmergencyMuster")}</span>
              {overview.activeEmergency.unaccountedPersons > 0 && <span>{t("unaccountedPeople", { count: overview.activeEmergency.unaccountedPersons })}</span>}
            </Link>
          )}
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
        <section className="rounded-2xl border border-emerald-700/40 bg-emerald-950/20 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-emerald-300">{t("onPremisesNow")}</p>
          <p className="mt-2 text-5xl font-black tabular-nums text-white" aria-live="polite">
            {isLoading ? "—" : overview.activeVisitorCount}
          </p>
          <p className="mt-1 text-sm text-slate-400">{t("currentlyCheckedIn")}</p>
          <QuickActions actions={[
            { label: t("scanQr"), href: "/checkin", icon: QrCode },
            { label: t("walkin"), href: "/visitors/new", icon: UserPlus },
            { label: t("checkOut"), href: "/visitors?status=CHECKED_IN", icon: LogOut },
          ]} />
        </section>
        <VisitorList visitors={overview.activeVisitors} />
      </div>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <SectionTitle icon={Calendar} title={t("expectedNext3Hours")} href="/invitations" />
        <ArrivalList arrivals={overview.arrivalsSoon} />
      </section>
    </div>
  );
}

function ReceptionDashboard({ overview, isLoading }: { overview: DashboardOverview; isLoading: boolean }) {
  const t = useTranslations("dashboard");
  return (
    <div className="space-y-4">
      <QuickActions actions={[
        { label: t("scanQr"), href: "/checkin", icon: QrCode },
        { label: t("walkin"), href: "/visitors/new", icon: UserPlus },
        { label: t("deliveries"), href: "/deliveries", icon: Package },
      ]} />
      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">{t("queueBoard")}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <QueueCard title={t("selfCheckins")} count={overview.pendingSelfCheckIns} href="/desk/self-checkins" icon={QrCode} loading={isLoading} />
          <QueueCard title={t("pendingApprovals")} count={overview.pendingApprovalsCount} href="/approvals" icon={Clock} loading={isLoading} />
          <QueueCard title={t("arrivingSoon")} count={overview.arrivalsSoon.length} href="/invitations" icon={Calendar} loading={isLoading} />
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        <QueueCard title={t("deliveriesWaiting")} count={overview.deliveriesWaiting} href="/deliveries?status=RECEIVED" icon={Package} loading={isLoading} />
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <Car className="h-4 w-4 text-cyan-300" /> {t("parkingOccupancy")}
          </div>
          <p className="mt-2 text-3xl font-black text-white">
            {isLoading ? "—" : `${overview.parking.occupied} / ${overview.parking.total}`}
          </p>
          <p className="text-xs text-slate-500">{t("occupiedActiveSpaces")}</p>
          <Link href="/parking" className="mt-3 inline-block text-xs font-bold text-indigo-300">{t("manageParking")} →</Link>
        </section>
      </div>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <SectionTitle icon={Users} title={t("arrivingSoon")} href="/invitations" />
        <ArrivalList arrivals={overview.arrivalsSoon} />
      </section>
    </div>
  );
}

function EmployeeDashboard({ overview }: { overview: DashboardOverview }) {
  const t = useTranslations("dashboard");
  const statuses: Record<string, string> = {
    PENDING: t("status.PENDING"),
    APPROVED: t("status.APPROVED"),
    REJECTED: t("status.REJECTED"),
    CANCELLED: t("status.CANCELLED"),
    COMPLETED: t("status.COMPLETED"),
    CHECKED_IN: t("status.CHECKED_IN"),
    CHECKED_OUT: t("status.CHECKED_OUT"),
    OVERSTAYED: t("status.OVERSTAYED"),
  };
  return (
    <div className="space-y-4">
      <QuickActions actions={[{ label: t("inviteVisitor"), href: "/invitations/new", icon: UserPlus, primary: true }]} />
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <SectionTitle icon={Clock} title={t("myVisitorsToday")} href="/visitors" />
        <div className="mt-3 space-y-2">
          {overview.timeline.length === 0 ? <EmptyMessage text={t("noVisitorActivity")} /> : overview.timeline.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-950/70 px-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{item.visitor.name}</p>
                <p className="truncate text-xs text-slate-400">{item.visitor.company || t("visitor")} · {statuses[item.status] || item.status.replaceAll("_", " ")}</p>
              </div>
              <time className="shrink-0 text-xs tabular-nums text-slate-300">{formatTime(item.checkInTime)}</time>
            </div>
          ))}
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <SectionTitle icon={CheckCircle2} title={t("myPendingApprovals")} href="/approvals" />
          {overview.pendingApprovals.length === 0 ? <EmptyMessage text={t("noPendingApprovals")} /> : (
            <ul className="mt-3 space-y-2">
              {overview.pendingApprovals.map((approval) => (
                <li key={approval.id} className="rounded-lg bg-slate-950/70 p-3">
                  <Link href="/approvals" className="text-sm font-semibold text-white hover:text-indigo-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2">{approval.invitation.visitor.name}</Link>
                  <p className="mt-1 text-xs text-slate-400">Visit date {formatDate(approval.invitation.scheduledDate)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <SectionTitle icon={Calendar} title={t("myUpcomingInvitations")} href="/invitations" />
          <ArrivalList arrivals={overview.upcomingInvitations} />
        </section>
      </div>
      <section className="rounded-2xl border border-indigo-800/50 bg-indigo-950/25 p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-indigo-300">{t("myVisitFeedbackScore")}</p>
        <p className="mt-2 text-3xl font-black text-white">
          {overview.feedback ? `${overview.feedback.averageScore}/10` : t("noScoreYet")}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {overview.feedback ? t("feedbackAverage", { count: overview.feedback.responses }) : t("feedbackAppearsLater")}
        </p>
      </section>
    </div>
  );
}

function AdminDashboard({
  overview,
  stats,
  analytics,
  previousAnalytics,
  analyticsRange,
}: {
  overview: DashboardOverview;
  stats: DashboardStats | null;
  analytics: AnalyticsData | null;
  previousAnalytics: AnalyticsData | null;
  analyticsRange: { start: Date; end: Date };
}) {
  const t = useTranslations("dashboard");
  const reduceMotion = useReducedMotion();
  const checklist = overview.setupChecklist;
  const showChecklist = Boolean(checklist && (checklist.progress < 100 || overview.isEmptyOrganization));
  const kpis = [
    { title: t("kpiVisitorsToday"), metric: stats?.cards.kpis.todayVisitors, href: "/visitors?range=today", icon: Users },
    { title: t("kpiOnSiteNow"), metric: stats?.cards.kpis.checkedInNow, href: "/visitors?status=CHECKED_IN", icon: CheckCircle2 },
    { title: t("pendingApprovals"), metric: stats?.cards.kpis.pendingApprovals, href: "/approvals?status=PENDING", icon: Clock, invertTrend: true },
    { title: t("expectedNext3Hours"), metric: stats?.cards.kpis.upcomingNext3h, href: "/invitations", icon: Calendar },
    { title: t("overstays"), metric: stats?.cards.kpis.overstaying, href: "/visitors?status=OVERSTAYED", icon: AlertCircle, invertTrend: true },
    { title: t("checkOut"), metric: stats?.cards.kpis.checkedOutToday, href: "/visitors?status=CHECKED_OUT", icon: LogOut },
  ];

  return (
    <div className="space-y-4">
      {showChecklist && checklist && <SetupChecklist checklist={checklist} />}
      {!overview.isEmptyOrganization && (
        <>
          <motion.section
            aria-label={t("keyPerformanceIndicators")}
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            variants={{
              hidden: {},
              visible: {
                transition: { staggerChildren: reduceMotion ? 0 : 0.07 },
              },
            }}
            initial={reduceMotion ? "visible" : "hidden"}
            animate="visible"
          >
            {kpis.map((item) => (
              <KpiCard
                key={item.title}
                {...item}
                loading={stats === null}
              />
            ))}
          </motion.section>
          {!analytics ? (
            <AnalyticsSkeleton />
          ) : (
            <>
              <section
                aria-label={t("keyPerformanceIndicators")}
                className="grid gap-3 sm:grid-cols-2"
              >
                <AnalyticsMetric
                  title={t("kpiNoShowRate")}
                  value={`${analytics.noShow.noShowRate}%`}
                  change={
                    previousAnalytics
                      ? analytics.noShow.noShowRate - previousAnalytics.noShow.noShowRate
                      : undefined
                  }
                  invertTrend
                  changeUnit="points"
                />
                <AnalyticsMetric
                  title={t("kpiAverageWait")}
                  value={t("minutesValue", { count: analytics.waitTime.averageMinutes })}
                  change={
                    previousAnalytics
                      ? analytics.waitTime.averageMinutes -
                        previousAnalytics.waitTime.averageMinutes
                      : undefined
                  }
                  invertTrend
                  changeUnit="minutes"
                />
              </section>
              <section className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
                <PeakHours data={analytics.peakHours} />
                <NpsTrend
                  data={analytics.npsTrend}
                  current={analytics.nps.nps}
                  previous={analytics.previousNps.nps}
                  responses={analytics.nps.responses}
                />
              </section>
            </>
          )}
          {analyticsRange && stats && (
            <section aria-label={t("visitorFootfall")} className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-white">{t("visitorFootfall")}</h2>
                  <p className="text-xs text-slate-400">{t("footfallDescription")}</p>
                </div>
                <span className="text-xs text-slate-500">{formatDate(analyticsRange.start)} – {formatDate(analyticsRange.end)}</span>
              </div>
              <DashboardCharts
                dailyVisitors={stats.charts.dailyVisitors}
                byDepartment={stats.charts.byDepartment}
                visitorTypeMix={stats.charts.visitorTypeMix}
                purposeAnalysis={stats.charts.purposeAnalysis}
                hourlyFootfall={stats.charts.hourlyFootfall}
                topHosts={stats.charts.topHosts}
              />
            </section>
          )}
        </>
      )}
      {overview.expiringDocuments > 0 && (
        <Link href="/contractors?filter=expiring" className="flex min-h-12 items-center justify-between rounded-xl border border-amber-700/50 bg-amber-950/25 px-4 text-sm text-amber-100">
          <span>{t("expiringContractorDocuments")}</span><strong>{overview.expiringDocuments}</strong>
        </Link>
      )}
      {overview.systemHealth && <SystemHealth health={overview.systemHealth} />}
    </div>
  );
}

function AnalyticsMetric({
  title,
  value,
  change,
  invertTrend = false,
  changeUnit = "points",
}: {
  title: string;
  value: string;
  change?: number;
  invertTrend?: boolean;
  changeUnit?: "minutes" | "points";
}) {
  const t = useTranslations("dashboard");
  const isPositive = change !== undefined && (invertTrend ? change < 0 : change > 0);
  const tone =
    change === undefined || change === 0
      ? "text-slate-400"
      : isPositive
        ? "text-emerald-300"
        : "text-rose-300";
  return (
    <article className="glass-card rounded-xl p-4">
      <p className="text-xs font-semibold text-slate-400">{title}</p>
      <p className="mt-2 text-2xl font-black tabular-nums text-white">{value}</p>
      {change !== undefined && (
        <p className={`mt-2 text-xs font-medium ${tone}`}>
          {t("deltaPreviousPeriod", {
            delta:
              changeUnit === "minutes"
                ? t("minutesValue", { count: Math.abs(change) })
                : `${Math.abs(change)} ${t("percentagePoints")}`,
          })}
        </p>
      )}
    </article>
  );
}

function SetupChecklist({ checklist }: { checklist: NonNullable<DashboardOverview["setupChecklist"]> }) {
  const t = useTranslations("dashboard");
  return (
    <section className="rounded-2xl border border-indigo-700/40 bg-slate-900 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-indigo-300">{t("organizationSetup")}</p>
          <h2 className="mt-1 text-xl font-black text-white">{t("getWorkplaceReady")}</h2>
          <p className="mt-1 text-sm text-slate-400">{t("setupDescription")}</p>
        </div>
        <p className="text-right text-sm font-bold text-indigo-200">{checklist.completed} / {checklist.total} complete · {checklist.progress}%</p>
      </div>
      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800"
        role="progressbar"
        aria-label={t("organizationSetupProgress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={checklist.progress}
      >
        <div className="h-full rounded-full bg-indigo-500 transition-[width]" style={{ width: `${checklist.progress}%` }} />
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {checklist.steps.map((step) => (
          <li key={step.key}>
            <Link href={step.href} className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 text-sm hover:border-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2">
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${step.complete ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-800 text-slate-500"}`}>
                {step.complete ? <Check className="h-3.5 w-3.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
              </span>
              <span className={step.complete ? "text-slate-400 line-through" : "text-slate-100"}>{step.title}</span>
              {step.complete && <span className="sr-only">{t("complete")}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SystemHealth({ health }: { health: NonNullable<DashboardOverview["systemHealth"]> }) {
  const t = useTranslations("dashboard");
  const items = [
    { label: t("healthQueue"), value: health.queue },
    { label: t("healthWorkerFailures"), value: health.notificationWorkerFailures },
    { label: t("healthEmailFailures"), value: health.emailFailures },
    { label: t("healthWebhookFailures"), value: health.webhookFailures },
  ];
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="text-sm font-bold text-white">{t("systemHealth")}</h2>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="rounded-lg bg-slate-950/70 p-3">
            <dt className="text-xs text-slate-400">{item.label}</dt>
            <dd className={`mt-1 text-sm font-bold ${item.value === 0 || item.value === "Redis connected" ? "text-emerald-300" : "text-amber-200"}`}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function PeakHours({ data }: { data: AnalyticsData["peakHours"] }) {
  const t = useTranslations("dashboard");
  const weekdays = [
    t("weekdaySun"),
    t("weekdayMon"),
    t("weekdayTue"),
    t("weekdayWed"),
    t("weekdayThu"),
    t("weekdayFri"),
    t("weekdaySat"),
  ];
  const max = Math.max(1, ...data.map((item) => item.count));
  const hasFootfall = data.some((item) => item.count > 0);
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <h2 className="text-sm font-bold text-white">{t("peakHours")}</h2>
      <p className="mt-1 text-xs text-slate-400">{t("peakHoursDescription")}</p>
      {!hasFootfall ? (
        <EmptyMessage text={t("noAnalyticsData")} />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <div className="grid min-w-[740px] gap-1" style={{ gridTemplateColumns: "34px repeat(24, minmax(18px, 1fr))" }}>
            <div />
            {[...Array(24)].map((_, hour) => <span key={hour} className="text-center text-[8px] text-slate-500">{hour}</span>)}
            {weekdays.map((day, weekday) => (
              <div key={day} className="contents">
                <span className="pr-1 text-right text-[9px] text-slate-400">{day}</span>
                {[...Array(24)].map((_, hour) => {
                  const count = data.find((item) => item.weekday === weekday && item.hour === hour)?.count || 0;
                  const opacity = count === 0 ? 0.08 : 0.2 + (count / max) * 0.7;
                  return <span key={`${weekday}-${hour}`} title={t("peakHourTooltip", { day, hour, count })} className="h-5 rounded-sm" style={{ backgroundColor: `rgba(99, 102, 241, ${opacity})` }} />;
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      <table className="sr-only">
        <caption>{t("peakHoursTableCaption")}</caption>
        <thead><tr><th>{t("weekday")}</th><th>{t("hour")}</th><th>{t("checkins")}</th></tr></thead>
        <tbody>{data.map((item) => <tr key={`${item.weekday}-${item.hour}`}><td>{weekdays[item.weekday]}</td><td>{item.hour}:00</td><td>{item.count}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

function NpsTrend({ data, current, previous, responses }: { data: AnalyticsData["npsTrend"]; current: number; previous: number; responses: number }) {
  const t = useTranslations("dashboard");
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">{t("npsTrend")}</h2>
          <p className="mt-1 text-xs text-slate-400">{t("npsSummary", { responses, previous })}</p>
        </div>
        <p className="text-2xl font-black text-indigo-200">{current}</p>
      </div>
      <div className="mt-3 flex min-h-24 items-end gap-2" role="img" aria-label={t("npsTrendAccessible", { trend: data.map((item) => `${item.week} ${item.nps}`).join(", ") || t("noResponses") })}>
        {data.length === 0 ? <EmptyMessage text={t("noFeedbackThisPeriod")} /> : data.map((item) => (
          <div key={item.week} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="text-[10px] text-slate-300">{item.nps}</span>
            <span className="w-full rounded-t bg-indigo-500/80" style={{ height: `${Math.max(4, Math.min(64, (item.nps + 100) * 0.32))}px` }} />
            <span className="truncate text-[9px] text-slate-500">{item.week.slice(5)}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{t("weeklyNpsCaption")}</caption>
        <thead><tr><th>{t("week")}</th><th>NPS</th><th>{t("responses")}</th></tr></thead>
        <tbody>{data.map((item) => <tr key={item.week}><td>{item.week}</td><td>{item.nps}</td><td>{item.responses}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

function VisitorList({ visitors }: { visitors: DashboardOverview["activeVisitors"] }) {
  const t = useTranslations("dashboard");
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <SectionTitle icon={Users} title={t("onPremises")} href="/visitors?status=CHECKED_IN" />
      {visitors.length === 0 ? <EmptyMessage text={t("noVisitorsCheckedIn")} /> : (
        <ul className="mt-3 divide-y divide-slate-800">
          {visitors.map((visitor) => (
            <li key={visitor.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {visitor.visitor.name}
                  {visitor.isOverstaying && <span className="ml-2 rounded bg-rose-950 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">{t("overstay")}</span>}
                </p>
                <p className="truncate text-xs text-slate-400">{t("hostAndCompany", { host: visitor.hostName, company: visitor.visitor.company || t("guest") })}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs tabular-nums text-slate-300">{formatTime(visitor.checkInTime)}</p>
                <p className="text-[10px] text-slate-500">{t("badgeNumber", { number: visitor.badgeNumber || t("noBadge") })}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ArrivalList({ arrivals }: { arrivals: Array<{ id: string; scheduledDate: string; startTime: string; status: string; visitor: { name: string; company: string | null }; hostEmployee: { user: { name: string } } }> }) {
  const t = useTranslations("dashboard");
  const statuses: Record<string, string> = {
    PENDING: t("status.PENDING"),
    APPROVED: t("status.APPROVED"),
    REJECTED: t("status.REJECTED"),
    CANCELLED: t("status.CANCELLED"),
    COMPLETED: t("status.COMPLETED"),
    CHECKED_IN: t("status.CHECKED_IN"),
    CHECKED_OUT: t("status.CHECKED_OUT"),
    OVERSTAYED: t("status.OVERSTAYED"),
  };
  if (arrivals.length === 0) return <EmptyMessage text={t("noUpcomingVisitors")} />;
  return (
    <ul className="mt-3 divide-y divide-slate-800">
      {arrivals.map((arrival) => (
        <li key={arrival.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{arrival.visitor.name}</p>
            <p className="truncate text-xs text-slate-400">{t("arrivalHostAndCompany", { company: arrival.visitor.company || t("visitor"), host: arrival.hostEmployee.user.name })}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs font-bold text-slate-200">{arrival.startTime}</p>
            <p className="text-[10px] text-slate-500">{formatDate(arrival.scheduledDate)} · {statuses[arrival.status] || arrival.status.replaceAll("_", " ")}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function QuickActions({ actions }: { actions: Array<{ label: string; href: string; icon: typeof QrCode; primary?: boolean }> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Link key={action.label} href={action.href} className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300 focus-visible:outline-offset-2 ${action.primary ? "bg-indigo-600 text-white hover:bg-indigo-500" : "border border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"}`}>
            <Icon className="h-4 w-4" /> {action.label}
          </Link>
        );
      })}
    </div>
  );
}

function QueueCard({ title, count, href, icon: Icon, loading }: { title: string; count: number; href: string; icon: typeof QrCode; loading: boolean }) {
  const t = useTranslations("dashboard");
  return (
    <Link href={href} className="block rounded-2xl border border-slate-800 bg-slate-900 p-4 hover:border-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-400">{title}</span>
        <Icon className="h-4 w-4 text-indigo-300" />
      </div>
      <p className="mt-2 text-3xl font-black tabular-nums text-white">{loading ? "—" : count}</p>
      <span className="mt-1 inline-block text-xs font-semibold text-indigo-300">{t("openQueue")} →</span>
    </Link>
  );
}

function SectionTitle({ icon: Icon, title, href }: { icon: typeof QrCode; title: string; href: string }) {
  const t = useTranslations("dashboard");
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-sm font-bold text-white"><Icon className="h-4 w-4 text-indigo-300" />{title}</h2>
      <Link href={href} className="rounded text-xs font-semibold text-indigo-300 hover:text-indigo-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 focus-visible:outline-offset-2">{t("viewAll")} →</Link>
    </div>
  );
}

function AlertPill({ label, count, tone, href }: { label: string; count: number; tone: "rose" | "amber"; href: string }) {
  const colors = tone === "rose"
    ? "border-rose-800 bg-rose-950/50 text-rose-100"
    : "border-amber-800 bg-amber-950/40 text-amber-100";
  return (
    <Link href={href} className={`flex min-h-12 items-center justify-between rounded-xl border px-4 text-sm font-bold hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300 focus-visible:outline-offset-2 ${colors}`}>
      <span>{label}</span><span>{count}</span>
    </Link>
  );
}

function EmptyMessage({ text }: { text: string }) {
  return <p className="py-5 text-center text-sm text-slate-500">{text}</p>;
}
