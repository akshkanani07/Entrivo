"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  LogOut,
  Package,
  QrCode,
  UserPlus,
  Users,
} from "lucide-react";
import { formatDate, formatTime } from "@/lib/utils";
import { AnalyticsSkeleton, ChartSkeleton } from "@/components/dashboard/DashboardSkeleton";
import { KpiCard } from "@/components/dashboard/KpiCard";
import {
  AlertPill,
  AttentionStrip,
  EmptyMessage,
  QuickActions,
  SectionTitle,
} from "@/components/dashboard/DashboardSections";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";
import { StatusPill } from "@/components/ui/StatusPill";
import { Progress } from "@/components/ui/progress";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { AnalyticsData, DashboardOverview, DashboardStats } from "@/components/dashboard/dashboard-types";

const DashboardCharts = dynamic(
  () => import("@/components/charts/DashboardCharts").then((module) => module.DashboardCharts),
  { ssr: false, loading: () => <ChartSkeleton /> }
);
export function RoleDashboard({
  userRole,
  overview,
  stats,
  analytics,
  previousAnalytics,
  analyticsRange,
  isLoading,
  hasAnalyticsError,
}: {
  userRole: string;
  overview: DashboardOverview;
  stats: DashboardStats | null;
  analytics: AnalyticsData | null;
  previousAnalytics: AnalyticsData | null;
  analyticsRange: { start: Date; end: Date };
  isLoading: boolean;
  hasAnalyticsError: boolean;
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
      ?       <SetupChecklist checklist={overview.setupChecklist} />
      : <Card variant="bordered" role="status" className="p-6 text-center">
          <EmptyState
            title={t("noVisitorActivity")}
            description={t("emptyDashboardDescription")}
          />
        </Card>;
  }
  return (
    <AdminDashboard
      overview={overview}
      stats={stats}
      analytics={analytics}
      previousAnalytics={previousAnalytics}
      analyticsRange={analyticsRange}
      hasAnalyticsError={hasAnalyticsError}
    />
  );
}

function GuardDashboard({ overview, isLoading }: { overview: DashboardOverview; isLoading: boolean }) {
  const t = useTranslations("dashboard");
  return (
    <div className="space-y-4">
      {(overview.blacklistHits > 0 || overview.overdueVisitors > 0 || overview.activeEmergency) && (
        <section aria-label={t("securityAlerts")} className="grid gap-2 sm:grid-cols-3">
          {overview.blacklistHits > 0 && <AlertPill label={t("blacklistMatches")} count={overview.blacklistHits} tone="danger" href="/security?filter=blacklist" />}
          {overview.overdueVisitors > 0 && <AlertPill label={t("overstays")} count={overview.overdueVisitors} tone="warning" href="/visitors?status=OVERSTAYED" />}
          {overview.activeEmergency && (
            <Link href="/muster" className="flex min-h-12 items-center justify-between rounded-control bg-danger-subtle px-4 text-sm font-bold text-danger-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
              <span>{t("activeEmergencyMuster")}</span>
              {overview.activeEmergency.unaccountedPersons > 0 && <span>{t("unaccountedPeople", { count: overview.activeEmergency.unaccountedPersons })}</span>}
            </Link>
          )}
        </section>
      )}
      <AttentionStrip items={overview.attention} />
      <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]">
        <section className="rounded-card bg-success-subtle/80 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-success-fg">{t("onPremisesNow")}</p>
          <p className="mt-2 text-4xl font-semibold tabular-nums text-text" aria-live="polite">
            {isLoading ? "—" : overview.activeVisitorCount}
          </p>
          <p className="mt-1 text-sm text-text-muted">{t("currentlyCheckedIn")}</p>
          <QuickActions groupId="guard-dashboard-quick-actions" actions={[
            { id: "scan-qr", label: t("scanQr"), href: "/checkin", icon: QrCode },
            { id: "walk-in", label: t("walkin"), href: "/visitors/new", icon: UserPlus },
            { id: "check-out", label: t("checkOut"), href: "/visitors?status=CHECKED_IN", icon: LogOut },
          ]} />
        </section>
        <VisitorList visitors={overview.activeVisitors} />
      </div>
      <section className="rounded-2xl border border-divider bg-card p-5 shadow-sm">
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
      <QuickActions groupId="reception-dashboard-quick-actions" actions={[
        { id: "scan-qr", label: t("scanQr"), href: "/checkin", icon: QrCode },
        { id: "walk-in", label: t("walkin"), href: "/visitors/new", icon: UserPlus },
        { id: "deliveries", label: t("deliveries"), href: "/deliveries", icon: Package },
      ]} />
      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-text-muted">{t("queueBoard")}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <QueueCard title={t("selfCheckins")} count={overview.pendingSelfCheckIns} href="/desk/self-checkins" icon={QrCode} loading={isLoading} />
          <QueueCard title={t("pendingApprovals")} count={overview.pendingApprovalsCount} href="/approvals" icon={Clock} loading={isLoading} />
          <QueueCard title={t("arrivingSoon")} count={overview.arrivalsSoon.length} href="/invitations" icon={Calendar} loading={isLoading} />
        </div>
      </section>
      <AttentionStrip items={overview.attention} />
      <div className="grid gap-3 sm:grid-cols-2">
        <QueueCard title={t("deliveriesWaiting")} count={overview.deliveriesWaiting} href="/deliveries?status=RECEIVED" icon={Package} loading={isLoading} />
        <section className="rounded-2xl border border-divider bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
            <Car className="h-4 w-4 text-info-fg" /> {t("parkingOccupancy")}
          </div>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-text">
            {isLoading ? "—" : `${overview.parking.occupied} / ${overview.parking.total}`}
          </p>
          <p className="text-xs text-text-muted">{t("occupiedActiveSpaces")}</p>
          <Link href="/parking" className="mt-3 inline-block text-xs font-bold text-brand-fg">{t("manageParking")} →</Link>
        </section>
      </div>
      <section className="rounded-2xl border border-divider bg-card p-5 shadow-sm">
        <SectionTitle icon={Users} title={t("arrivingSoon")} href="/invitations" />
        <ArrivalList arrivals={overview.arrivalsSoon} />
      </section>
    </div>
  );
}

function statusTone(status: string) {
  if (status === "APPROVED" || status === "CHECKED_IN" || status === "CHECKED_OUT" || status === "COMPLETED") {
    return "success";
  }
  if (status === "PENDING") return "warning";
  if (status === "REJECTED" || status === "OVERSTAYED") return "danger";
  return "neutral";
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
      <QuickActions
        groupId="employee-dashboard-quick-actions"
        actions={[{ id: "invite-visitor", label: t("inviteVisitor"), href: "/invitations/new", icon: UserPlus, primary: true }]}
      />
      <AttentionStrip items={overview.attention} />
      <section className="rounded-2xl border border-divider bg-card p-5 shadow-sm">
        <SectionTitle icon={Clock} title={t("myVisitorsToday")} href="/visitors" />
        <div className="mt-3 space-y-2">
          {overview.timeline.length === 0 ? <EmptyMessage text={t("noVisitorActivity")} /> : overview.timeline.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-background/70 px-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text">{item.visitor.name}</p>
                <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-text-muted">
                  <span className="truncate">{item.visitor.company || t("visitor")}</span>
                  <StatusPill tone={statusTone(item.status)}>{statuses[item.status] || t("statusUnknown")}</StatusPill>
                </p>
              </div>
              <time className="shrink-0 text-xs tabular-nums text-text">{formatTime(item.checkInTime)}</time>
            </div>
          ))}
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-divider bg-card p-5 shadow-sm">
          <SectionTitle icon={CheckCircle2} title={t("myPendingApprovals")} href="/approvals" />
          {overview.pendingApprovals.length === 0 ? <EmptyMessage text={t("noPendingApprovals")} /> : (
            <ul className="mt-3 space-y-2">
              {overview.pendingApprovals.map((approval) => (
                <li key={approval.id} className="rounded-lg bg-background/70 p-3">
                  <Link href="/approvals" className="text-sm font-semibold text-text hover:text-brand-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2">{approval.invitation.visitor.name}</Link>
                  <p className="mt-1 text-xs text-text-muted">{t("visitDate", { date: formatDate(approval.invitation.scheduledDate) })}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-2xl border border-divider bg-card p-5 shadow-sm">
          <SectionTitle icon={Calendar} title={t("myUpcomingInvitations")} href="/invitations" />
          <ArrivalList arrivals={overview.upcomingInvitations} />
        </section>
      </div>
      <section className="rounded-card bg-brand/10 p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-brand-fg">{t("myVisitFeedbackScore")}</p>
        <p className="mt-2 text-3xl font-semibold text-text">
          {overview.feedback ? `${overview.feedback.averageScore}/10` : t("noScoreYet")}
        </p>
        <p className="mt-1 text-xs text-text-muted">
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
  hasAnalyticsError,
}: {
  overview: DashboardOverview;
  stats: DashboardStats | null;
  analytics: AnalyticsData | null;
  previousAnalytics: AnalyticsData | null;
  analyticsRange: { start: Date; end: Date };
  hasAnalyticsError: boolean;
}) {
  const t = useTranslations("dashboard");
  const reduceMotion = useReducedMotion();
  const checklist = overview.setupChecklist;
  const showChecklist = Boolean(checklist && (checklist.progress < 100 || overview.isEmptyOrganization));
  const kpis = [
    { title: t("kpiVisitorsToday"), metric: stats?.cards.kpis.todayVisitors, href: "/visitors?range=today", icon: Users, tone: "primary" as const, neutralTrend: true },
    { title: t("kpiOnSiteNow"), metric: stats?.cards.kpis.checkedInNow, href: "/visitors?status=CHECKED_IN", icon: CheckCircle2, tone: "success" as const, neutralTrend: true },
    { title: t("pendingApprovals"), metric: stats?.cards.kpis.pendingApprovals, href: "/approvals?status=PENDING", icon: Clock, invertTrend: true, tone: "warning" as const },
    { title: t("expectedNext3Hours"), metric: stats?.cards.kpis.upcomingNext3h, href: "/invitations", icon: Calendar, tone: "info" as const, neutralTrend: true },
    { title: t("overstays"), metric: stats?.cards.kpis.overstaying, href: "/visitors?status=OVERSTAYED", icon: AlertCircle, invertTrend: true, tone: "danger" as const },
    { title: t("checkOut"), metric: stats?.cards.kpis.checkedOutToday, href: "/visitors?status=CHECKED_OUT", icon: LogOut, tone: "neutral" as const, neutralTrend: true },
  ];

  return (
    <div className="space-y-4">
      {!overview.isEmptyOrganization && (
        <>
          <motion.section
            aria-label={t("keyPerformanceIndicators")}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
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
          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(280px,.75fr)]">
            <div className="min-w-0 space-y-5">
              <div className="grid gap-5 lg:grid-cols-2">
                <VisitorList visitors={overview.activeVisitors} />
                <section className="rounded-2xl border border-divider bg-card p-5 shadow-sm">
                  <SectionTitle icon={Calendar} title={t("expectedNext3Hours")} href="/invitations" />
                  <ArrivalList arrivals={overview.arrivalsSoon} />
                </section>
              </div>
          {hasAnalyticsError && analytics && (
            <p role="status" className="text-sm text-warning-fg">
              {t("analyticsLoadFailedDescription")}
            </p>
          )}
          {!analytics ? (
            hasAnalyticsError ? (
              <Card variant="bordered" role="alert">
                <EmptyState
                  title={t("analyticsLoadFailedTitle")}
                  description={t("analyticsLoadFailedDescription")}
                />
              </Card>
            ) : <AnalyticsSkeleton />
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
            <section aria-label={t("visitorFootfall")} className="rounded-2xl border border-divider bg-card p-4 shadow-sm sm:p-5">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-text">{t("visitorFootfall")}</h2>
                  <p className="text-xs text-text-muted">{t("footfallDescription")}</p>
                </div>
                <span className="text-xs text-text-muted">{formatDate(analyticsRange.start)} – {formatDate(analyticsRange.end)}</span>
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
            </div>
            <aside className="min-w-0 space-y-5" aria-label={t("dashboardRightRail")}>
              <AttentionStrip items={overview.attention} />
              <section className="rounded-2xl border border-divider bg-card p-4 shadow-sm">
                <SectionTitle icon={Clock} title={t("pendingApprovals")} href="/approvals?status=PENDING" />
                {overview.pendingApprovals.length === 0 ? (
                  <EmptyMessage text={t("noPendingApprovals")} />
                ) : (
                  <ul className="mt-3 divide-y divide-border">
                    {overview.pendingApprovals.slice(0, 4).map((approval) => (
                      <li key={approval.id} className="flex min-h-12 items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{approval.invitation.visitor.name}</p>
                          <p className="text-xs text-muted-foreground">{formatDate(approval.invitation.scheduledDate)}</p>
                        </div>
                        <Link href="/approvals" className="shrink-0 text-xs font-semibold text-primary hover:underline">
                          {t("review")} →
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              {showChecklist && checklist && <SetupChecklist checklist={checklist} />}
              <section className="rounded-2xl border border-divider bg-card p-4 shadow-sm">
                <h2 className="text-sm font-bold text-foreground">{t("quickActions")}</h2>
                <QuickActions groupId="admin-dashboard-quick-actions" actions={[
                  { id: "walk-in", label: t("walkin"), href: "/visitors/new", icon: UserPlus, primary: true },
                  { id: "invite-visitor", label: t("inviteVisitor"), href: "/invitations/new", icon: Calendar },
                  { id: "checkin-desk", label: t("checkinDesk"), href: "/checkin", icon: QrCode },
                  { id: "scan-qr", label: t("scanQr"), href: "/checkin", icon: QrCode },
                ]} />
              </section>
              {overview.expiringDocuments > 0 && (
                <Link href="/contractors?filter=expiring" className="flex min-h-12 items-center justify-between rounded-[10px] border border-warning/30 bg-warning-soft px-4 text-sm text-warning-soft-fg">
                  <span>{t("expiringContractorDocuments")}</span><strong>{overview.expiringDocuments}</strong>
                </Link>
              )}
              {overview.systemHealth && <SystemHealth health={overview.systemHealth} />}
            </aside>
          </div>
        </>
      )}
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
      ? "text-text-muted"
      : isPositive
        ? "text-success-fg"
        : "text-danger-fg";
  return (
    <Card variant="bordered" role="group" aria-label={title} className="p-4">
      <p className="text-xs font-semibold text-text-muted">{title}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-text">{value}</p>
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
    </Card>
  );
}

function SetupChecklist({ checklist }: { checklist: NonNullable<DashboardOverview["setupChecklist"]> }) {
  const t = useTranslations("dashboard");
  const [showCompleted, setShowCompleted] = useState(false);
  const incompleteSteps = checklist.steps.filter((step) => !step.complete);
  const completedSteps = checklist.steps.filter((step) => step.complete);
  if (checklist.progress >= 100) return null;
  return (
    <section className="rounded-2xl border border-divider bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-text">{t("organizationSetup")}</h2>
          <p className="mt-1 text-xs text-text-muted">{t("setupDescription")}</p>
        </div>
        <p className="text-right text-sm font-semibold text-brand-fg">
          {t("setupProgress", {
            completed: checklist.completed,
            total: checklist.total,
            progress: checklist.progress,
          })}
        </p>
      </div>
      <Progress
        value={checklist.progress}
        className="mt-3 h-2 bg-muted"
        role="progressbar"
        aria-label={t("organizationSetupProgress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={checklist.progress}
      />
      <ul className="mt-3 grid gap-2">
        {incompleteSteps.map((step) => (
          <li key={step.key}>
            <Link href={step.href} className="flex min-h-12 items-center gap-3 rounded-[10px] px-3 text-sm motion-safe:transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-warning-soft text-warning-soft-fg">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 text-text">{step.title}</span>
              <span className="shrink-0 text-xs font-semibold text-primary">{t("setupOpen")} →</span>
            </Link>
          </li>
        ))}
      </ul>
      {completedSteps.length > 0 && (
        <button
          type="button"
          aria-expanded={showCompleted}
          onClick={() => setShowCompleted((value) => !value)}
          className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-[10px] px-2 text-sm font-semibold text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {showCompleted ? t("hideCompletedSetup") : t("showCompletedSetup", { count: completedSteps.length })}
          {showCompleted ? (
            <ChevronUp aria-hidden="true" className="h-4 w-4" />
          ) : (
            <ChevronDown aria-hidden="true" className="h-4 w-4" />
          )}
        </button>
      )}
      {showCompleted && (
        <ul className="mt-2 grid gap-1">
          {completedSteps.map((step) => (
            <li key={step.key} className="flex min-h-10 items-center gap-3 px-3 text-sm text-muted-foreground">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-success-soft text-success-soft-fg">
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="line-through">{step.title}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SystemHealth({ health }: { health: NonNullable<DashboardOverview["systemHealth"]> }) {
  const t = useTranslations("dashboard");
  const queueHealthy = health.queue === "Redis connected";
  const allHealthy =
    queueHealthy &&
    health.notificationWorkerFailures === 0 &&
    health.emailFailures === 0 &&
    health.webhookFailures === 0;
  const items = [
    { label: t("healthQueue"), value: queueHealthy ? t("redisConnected") : t("inProcessFallback"), healthy: queueHealthy },
    { label: t("healthWorkerFailures"), value: health.notificationWorkerFailures, healthy: health.notificationWorkerFailures === 0 },
    { label: t("healthEmailFailures"), value: health.emailFailures, healthy: health.emailFailures === 0 },
    { label: t("healthWebhookFailures"), value: health.webhookFailures, healthy: health.webhookFailures === 0 },
  ];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("systemHealth")}
          className="inline-flex min-h-9 items-center gap-2 rounded-pill border border-divider bg-card px-3 text-xs font-semibold text-foreground shadow-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className={`h-2 w-2 rounded-full ${allHealthy ? "bg-success motion-safe:animate-pulse" : "bg-warning"}`} aria-hidden="true" />
          {t("systemStatus")}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-72 rounded-xl border border-divider p-3 shadow-lg">
        <h2 className="text-sm font-semibold text-foreground">{t("systemHealth")}</h2>
        <dl className="mt-3 space-y-2">
          {items.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-3 rounded-[10px] bg-muted/60 px-3 py-2">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className={`text-xs font-semibold ${item.healthy ? "text-success" : "text-warning"}`}>{item.value}</dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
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
    <section className="rounded-2xl border border-divider bg-card p-4 shadow-sm sm:p-5">
      <h2 className="text-sm font-bold text-text">{t("peakHours")}</h2>
      <p className="mt-1 text-xs text-text-muted">{t("peakHoursDescription")}</p>
      {!hasFootfall ? (
        <EmptyMessage text={t("noAnalyticsData")} />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <div className="grid min-w-[740px] gap-1" style={{ gridTemplateColumns: "34px repeat(24, minmax(18px, 1fr))" }}>
            <div />
            {[...Array(24)].map((_, hour) => <span key={hour} className="text-center text-[8px] text-text-muted">{hour}</span>)}
            {weekdays.map((day, weekday) => (
              <div key={day} className="contents">
                <span className="pr-1 text-right text-[9px] text-text-muted">{day}</span>
                {[...Array(24)].map((_, hour) => {
                  const count = data.find((item) => item.weekday === weekday && item.hour === hour)?.count || 0;
                  const opacity = count === 0 ? 0.08 : 0.2 + (count / max) * 0.7;
                  return <span key={`${weekday}-${hour}`} title={t("peakHourTooltip", { day, hour, count })} className="h-5 rounded-sm" style={{ backgroundColor: `hsl(var(--chart-1) / ${opacity})` }} />;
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
    <section className="rounded-2xl border border-divider bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-text">{t("npsTrend")}</h2>
          <p className="mt-1 text-xs text-text-muted">{t("npsSummary", { responses, previous })}</p>
        </div>
        <p className="text-2xl font-semibold text-brand-fg">{current}</p>
      </div>
      <div className="mt-3 flex min-h-24 items-end gap-2" role="img" aria-label={t("npsTrendAccessible", { trend: data.map((item) => `${item.week} ${item.nps}`).join(", ") || t("noResponses") })}>
        {data.length === 0 ? <EmptyMessage text={t("noFeedbackThisPeriod")} /> : data.map((item) => (
          <div key={item.week} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="text-[10px] text-text">{item.nps}</span>
            <span className="w-full rounded-t bg-brand/80" style={{ height: `${Math.max(4, Math.min(64, (item.nps + 100) * 0.32))}px` }} />
            <span className="truncate text-[9px] text-text-muted">{item.week.slice(5)}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{t("weeklyNpsCaption")}</caption>
        <thead><tr><th>{t("week")}</th><th>{t("npsLabel")}</th><th>{t("responses")}</th></tr></thead>
        <tbody>{data.map((item) => <tr key={item.week}><td>{item.week}</td><td>{item.nps}</td><td>{item.responses}</td></tr>)}</tbody>
      </table>
    </section>
  );
}

function VisitorList({ visitors }: { visitors: DashboardOverview["activeVisitors"] }) {
  const t = useTranslations("dashboard");
  return (
    <section className="rounded-2xl border border-divider bg-card p-5 shadow-sm">
      <SectionTitle icon={Users} title={t("onPremises")} href="/visitors?status=CHECKED_IN" />
      {visitors.length === 0 ? <EmptyMessage text={t("noVisitorsCheckedIn")} /> : (
        <ul className="mt-3 divide-y divide-border">
          {visitors.map((visitor) => (
            <li key={visitor.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-text">
                  {visitor.visitor.name}
                  {visitor.isOverstaying && <span className="ml-2 rounded bg-danger-subtle px-1.5 py-0.5 text-[10px] font-bold text-danger-fg">{t("overstay")}</span>}
                </p>
                <p className="truncate text-xs text-text-muted">{t("hostAndCompany", { host: visitor.hostName, company: visitor.visitor.company || t("guest") })}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs tabular-nums text-text">{formatTime(visitor.checkInTime)}</p>
                <p className="text-[10px] text-text-muted">{t("badgeNumber", { number: visitor.badgeNumber || t("noBadge") })}</p>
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
    <ul className="mt-3 divide-y divide-border">
      {arrivals.map((arrival) => (
        <li key={arrival.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text">{arrival.visitor.name}</p>
            <p className="truncate text-xs text-text-muted">{t("arrivalHostAndCompany", { company: arrival.visitor.company || t("visitor"), host: arrival.hostEmployee.user.name })}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs font-bold text-text">{arrival.startTime}</p>
            <p className="flex flex-wrap items-center justify-end gap-x-1 gap-y-1 text-[10px] text-text-muted">
              <span>{formatDate(arrival.scheduledDate)}</span>
              <StatusPill tone={statusTone(arrival.status)}>{statuses[arrival.status] || t("statusUnknown")}</StatusPill>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function QueueCard({ title, count, href, icon: Icon, loading }: { title: string; count: number; href: string; icon: typeof QrCode; loading: boolean }) {
  const t = useTranslations("dashboard");
  return (
    <Link href={href} className="block rounded-2xl border border-divider bg-card p-4 shadow-sm motion-safe:transition-all duration-180 ease-premium motion-safe:hover:-translate-y-px hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text-muted">{title}</span>
        <Icon className="h-4 w-4 text-brand-fg" />
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums text-text">{loading ? "—" : count}</p>
      <span className="mt-1 inline-block text-xs font-semibold text-brand-fg">{t("openQueue")} →</span>
    </Link>
  );
}

